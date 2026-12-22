"""Entry-owned persistent monitoring and reconciliation scheduling."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable
from datetime import UTC, datetime
from types import MappingProxyType
from typing import TYPE_CHECKING

from .control import BENIGN_UNSOLICITED_COMMANDS, is_baseline_fresh
from .protocol import (
    DeviceStatus,
    ProtocolError,
    StatusEvent,
    UnrecognisedEvent,
    validate_control_status,
    verify_mute,
)
from .transport import (
    CONTROL_WAIT_TIMEOUT,
    RESPONSE_TIMEOUT,
    CommunicationError,
    ControlRejected,
    PersistentSession,
    async_persistent_session,
)

if TYPE_CHECKING:
    from .coordinator import ToppingCoordinator

_LOGGER = logging.getLogger(__name__)
BACKOFF = (5, 15, 30, 60, 120, 300)
STABLE_SECONDS = 60
INITIAL_TIMEOUT = 60
MIN_REQUEST_INTERVAL = 2
EVENT_DEBOUNCE = 0.5
MAX_EVENT_DELAY = 2


class PersistentMonitor:
    """Keep one connection alive and reconcile independently of push traffic."""

    def __init__(self, coordinator: ToppingCoordinator, interval: int) -> None:
        self.coordinator = coordinator
        self.interval = interval
        self._loop = asyncio.get_running_loop()
        self._wake = asyncio.Event()
        self._first: asyncio.Future[DeviceStatus | CommunicationError] = (
            self._loop.create_future()
        )
        self._task: asyncio.Task[None] | None = None
        self._session: PersistentSession | None = None
        self._ready = False
        self._stopping = False
        self._manual_used = False
        self._expedite = False
        self._retry_waiting = False
        self._failures = 0
        self._healthy_since: float | None = None
        self._manual_refresh = False
        self._event_first: float | None = None
        self._event_due: float | None = None
        self._requesting = False
        self._operation = asyncio.Lock()
        self._controlling = False
        self._request_events: dict[str, int] = {}
        self._routing_dirty = False
        self._routing_during_request = False
        self._control_dirty = False
        self._pending_control_baseline: DeviceStatus | None = None
        self._full_status_at: float | None = None
        self._last_retrieve_at = 0.0

    @property
    def _baseline_max_age(self) -> float:
        return self.interval + RESPONSE_TIMEOUT + MIN_REQUEST_INTERVAL

    async def start(self) -> DeviceStatus:
        """Require initial validation before entry setup can succeed."""
        self._task = self.coordinator.hass.async_create_background_task(
            self._run(), "TOPPING BLE persistent monitoring"
        )
        try:
            result = await asyncio.wait_for(self._first, timeout=INITIAL_TIMEOUT)
        except TimeoutError:
            raise CommunicationError(
                "Initial status deadline exceeded", "session", "deadline"
            ) from None
        if isinstance(result, CommunicationError):
            raise result
        if not self._ready:
            raise CommunicationError("Initial session lost", "session", "disconnected")
        return self.coordinator.data

    def request_refresh(self) -> None:
        """Coalesce native update requests with any outstanding status request."""
        if self._ready and not self._stopping and not self._requesting:
            self._manual_refresh = True
            self._wake.set()

    def reconnect(self) -> None:
        """Release a healthy session or expedite one attempt during recovery."""
        if self._stopping:
            return
        if self._ready and self._session is not None:
            self._session.invalidate("manual_reconnect")
            self._manual_used = True
        elif not self._manual_used and self._retry_waiting:
            self._manual_used = True
            self._expedite = True
            self._wake.set()

    async def stop(self) -> None:
        """Fence notifications, then cancel and settle the session owner."""
        self._stopping = True
        if self._session is not None:
            self._session.invalidate("stopping")
        if self._task is not None:
            self._task.cancel()
            await asyncio.gather(self._task, return_exceptions=True)

    def _on_lost(self) -> None:
        self.coordinator.invalidate_pending_volume()
        if self._pending_control_baseline is not None:
            _LOGGER.debug(
                "Session lost before post-control status verification completed"
            )
            self._pending_control_baseline = None
        self._full_status_at = None
        if (
            self._ready
            and self._healthy_since is not None
            and self._loop.time() - self._healthy_since >= STABLE_SECONDS
        ):
            self._failures = 0
            self._manual_used = False
        self._ready = False
        self._wake.set()
        if self.coordinator.last_update_success and self.coordinator.data is not None:
            self.coordinator.last_update_success = False
            self.coordinator.async_update_listeners()

    def _publish(self, status: DeviceStatus) -> None:
        if not self._ready or self._stopping:
            return
        coordinator = self.coordinator
        if not coordinator.last_update_success or coordinator.data != status:
            coordinator.async_set_updated_data(status)

    def _schedule_event_refresh(self) -> None:
        now = self._loop.time()
        if self._event_first is None:
            self._event_first = now
        self._event_due = min(now + EVENT_DEBOUNCE, self._event_first + MAX_EVENT_DELAY)
        self._wake.set()

    def _schedule_post_control_refresh(self) -> None:
        now = self._loop.time()
        if self._control_dirty and self._event_due is not None:
            self._wake.set()
            return
        self._event_first = now
        self._event_due = now + EVENT_DEBOUNCE
        self._wake.set()

    def _update_pending_control_baseline(self, field: str, value: int) -> None:
        if self._pending_control_baseline is None:
            return
        updated = DeviceStatus(
            MappingProxyType({**self._pending_control_baseline.raw, field: value})
        )
        try:
            validate_control_status(updated)
        except ProtocolError:
            self._pending_control_baseline = None
        else:
            self._pending_control_baseline = updated

    def _on_unrecognised(self, event: UnrecognisedEvent) -> None:
        if self._stopping or event.command in BENIGN_UNSOLICITED_COMMANDS:
            return
        if (
            event.command == 278
            and not self._controlling
            and self._session is not None
            and self._session.awaiting_response
        ):
            # The outstanding reply follows this unsolicited status and settles it.
            # Another request could otherwise repeat the exchange indefinitely.
            return
        if not self._controlling:
            self.coordinator.invalidate_pending_volume()
        self._control_dirty = True
        self._routing_dirty = True
        if self._requesting:
            self._routing_during_request = True
        self._pending_control_baseline = None
        if not self._controlling or self._requesting:
            self._schedule_event_refresh()

    def _on_event(self, event: StatusEvent) -> None:
        if self._stopping:
            return
        status = self.coordinator.data
        input_options = status.raw.get("input_options") if status is not None else None
        coupled_route = event.field in (
            "output_type",
            "step",
            "mode",
            "volume_memory_mode",
        ) or (
            event.field == "input_type"
            and (
                status is None
                or status.raw.get("volume_memory_mode") not in (1, 2)
                or type(input_options) is not int
                or event.value not in range(4)
                or not input_options & (1 << event.value)
            )
        )
        if not self._controlling and (
            coupled_route
            or event.field
            in (
                "is_on",
                "is_mute",
                "volume",
                "input_type",
                "headphone_gain",
                "peq_index",
            )
            and self.coordinator.data is not None
            and self.coordinator.data.raw.get(event.field) != event.value
        ):
            self.coordinator.invalidate_pending_volume()
        if coupled_route:
            self._routing_dirty = True
            if self._requesting:
                self._routing_during_request = True
        # The decoder bounds volume to 0-198; at the 1 dB step the verified
        # range is 0-99, so a larger value is never published.
        invalid_volume = (
            event.field == "volume"
            and status is not None
            and status.raw.get("step") == 1
            and event.value > 99
        )
        if event.reconcile or coupled_route or invalid_volume:
            self._control_dirty = True
            self._pending_control_baseline = None
            if not self._controlling:
                self._request_events.pop(event.field, None)
                self._schedule_event_refresh()
            return
        if self._controlling:
            return
        if self._requesting:
            self._request_events[event.field] = event.value
        if not self._ready or (
            event.field in ("volume", "headphone_gain") and self._routing_dirty
        ):
            return
        status = self.coordinator.data
        if status.raw[event.field] != event.value:
            if event.field == "is_on":
                self._control_dirty = True
                self._pending_control_baseline = None
            else:
                self._update_pending_control_baseline(event.field, event.value)
            self._publish(
                DeviceStatus(MappingProxyType({**status.raw, event.field: event.value}))
            )
            if event.field == "is_on":
                self._schedule_event_refresh()

    async def set_control(
        self,
        command: int,
        value: int,
        authorised: Callable[[], bool],
        policy: Callable[[DeviceStatus], None],
        submitted: Callable[[DeviceStatus], None],
        deadline: float,
        context: DeviceStatus,
        reuse_until: float,
    ) -> DeviceStatus:
        """Operate immediately on a clean session or reconcile pending events first."""
        session = self._session
        if session is None or not self._ready:
            raise CommunicationError("No ready session", "control", "not_ready")
        try:
            async with asyncio.timeout_at(
                min(deadline, self._loop.time() + CONTROL_WAIT_TIMEOUT)
            ):
                await self._operation.acquire()
        except TimeoutError:
            raise CommunicationError(
                "Status retrieval still active", "control", "busy"
            ) from None
        try:
            if self._stopping or self._session is not session or not self._ready:
                raise CommunicationError("Session changed", "control", "not_ready")
            session.check_live()
            if not authorised():
                raise ControlRejected(
                    "Control authorisation ended", "control", "not_ready"
                )
            max_age = self._baseline_max_age
            reconciled = False
            if (
                self._control_dirty
                or (
                    (command != 260 or value == 0)
                    and self._pending_control_baseline is not None
                )
                or (
                    command == 260
                    and not is_baseline_fresh(
                        now=self._loop.time(),
                        full_status_at=self._full_status_at,
                        dirty=self._control_dirty,
                        max_age=max_age,
                    )
                )
            ):
                await self._retrieve_locked(session)
                reconciled = True
                if self._stopping or self._session is not session or not self._ready:
                    raise CommunicationError("Session changed", "control", "not_ready")
                session.check_live()
                if self._control_dirty:
                    session.invalidate("state_mismatch")
                    raise CommunicationError(
                        "State reconciliation pending", "control", "state_mismatch"
                    )
            # Mute and unmute share the fast cached path while the full-status
            # baseline remains clean and within its monotonic freshness bound.
            reuse_mute = command == 260 and is_baseline_fresh(
                now=self._loop.time(),
                full_status_at=self._full_status_at,
                dirty=self._control_dirty,
                max_age=max_age,
            )
            reuse_volume = (
                command == 258
                and self._loop.time() < reuse_until
                and self.coordinator.data == context
            )
            baseline = (
                self.coordinator.data
                if reconciled or reuse_mute or reuse_volume
                else None
            )
            baseline_verified = reconciled or self._pending_control_baseline is None

            def authorised_at_submission() -> bool:
                now = self._loop.time()
                return (
                    authorised()
                    and (not reuse_volume or reconciled or now < reuse_until)
                    and (
                        command != 260
                        or reconciled
                        or is_baseline_fresh(
                            now=now,
                            full_status_at=self._full_status_at,
                            dirty=self._control_dirty,
                            max_age=max_age,
                        )
                    )
                )

            self._controlling = True
            was_submitted = False

            def mark_submitted(before: DeviceStatus) -> None:
                nonlocal was_submitted
                was_submitted = True
                submitted(before)

            after = await session.set_control(
                command,
                value,
                authorised_at_submission,
                policy,
                mark_submitted,
                baseline=baseline,
                baseline_verified=baseline_verified,
            )
            if command == 260 and was_submitted:
                self._pending_control_baseline = after
                self._schedule_post_control_refresh()
            elif command != 260:
                self._pending_control_baseline = None
                self._control_dirty = False
                self._routing_dirty = False
            return after
        finally:
            self._controlling = False
            self._operation.release()

    async def _retrieve(self, session: PersistentSession) -> None:
        async with self._operation:
            await self._retrieve_locked(session)

    async def _retrieve_locked(self, session: PersistentSession) -> None:
        """Preserve newer event values and reconcile the coupled routing and volume."""
        self._requesting = True
        self._request_events.clear()
        self._routing_during_request = False
        self._manual_refresh = False
        self._event_first = self._event_due = None
        try:
            status = await session.read_status()
            raw = dict(status.raw)
            if self._routing_during_request:
                # A request already in flight cannot reconcile the latest switch.
                self._schedule_event_refresh()
                if not self._ready:
                    return
                for field in (
                    "input_type",
                    "output_type",
                    "volume",
                    "headphone_gain",
                    "step",
                    "mode",
                    "volume_memory_mode",
                ):
                    if field in self.coordinator.data.raw:
                        raw[field] = self.coordinator.data.raw[field]
                    else:
                        raw.pop(field, None)
            for field, value in self._request_events.items():
                if raw[field] != value:
                    self._schedule_event_refresh()
                if field not in ("volume", "headphone_gain") or not self._routing_dirty:
                    raw[field] = value
            if not self._routing_during_request:
                self._routing_dirty = False
            if not self._routing_dirty and self._event_due is None:
                self._control_dirty = False
            session.check_live()
            result = DeviceStatus(MappingProxyType(raw))
            if (
                self._pending_control_baseline is not None
                and not self._routing_during_request
            ):
                expected = self._pending_control_baseline
                self._pending_control_baseline = None
                expected_mute = expected.raw["is_mute"]
                assert type(expected_mute) is int
                try:
                    verify_mute(expected, result, expected_mute)
                except ProtocolError as error:
                    _LOGGER.debug(
                        "Mute reconciliation verification failed (%s): %s",
                        error.reason,
                        error,
                    )
                    session.invalidate(error.reason)
                    raise CommunicationError(
                        "Control verification failed", "control", error.reason
                    ) from None
            now = self._loop.time()
            self._last_retrieve_at = now
            if not self._control_dirty:
                self._full_status_at = now
            if not self._ready:
                self._ready = True
                self._healthy_since = now
                _LOGGER.debug("Persistent monitoring validated and available")
            self.coordinator.last_success = datetime.now(UTC)
            self.coordinator.reconcile_volume_context(result)
            recovered = (
                not self._control_dirty
                and self._event_due is None
                and self.coordinator.confirm_power_recovery(result)
            )
            if recovered:
                self.coordinator.async_set_updated_data(result)
            else:
                self._publish(result)
            if not self._first.done():
                self._first.set_result(result)
        finally:
            self._requesting = False

    async def _wait(self, delay: float) -> None:
        """Wake early on a notification, manual request or session loss."""
        try:
            await asyncio.wait_for(self._wake.wait(), timeout=delay)
        except TimeoutError:
            pass
        self._wake.clear()

    async def _monitor(self, session: PersistentSession) -> None:
        await self._retrieve(session)
        while True:
            session.check_live()
            now = self._loop.time()
            if (
                self._healthy_since is not None
                and now - self._healthy_since >= STABLE_SECONDS
            ):
                self._failures = 0
                self._manual_used = False
            deadlines: list[float] = []
            entry = self.coordinator.config_entry
            assert entry is not None
            if not entry.pref_disable_polling:
                deadlines.append(self._last_retrieve_at + self.interval)
            if self._manual_refresh:
                deadlines.append(now)
            if self._event_due is not None:
                deadlines.append(self._event_due)
            if not deadlines:
                # Recheck the system preference without sending a BLE request.
                await self._wait(self.interval)
                continue
            due = max(min(deadlines), self._last_retrieve_at + MIN_REQUEST_INTERVAL)
            if due > now:
                await self._wait(due - now)
                continue
            await self._retrieve(session)

    async def _run(self) -> None:
        """Own connection generations and bounded automatic recovery."""
        while not self._stopping:
            self._event_first = self._event_due = None
            self._manual_refresh = self._routing_dirty = self._control_dirty = False
            self._pending_control_baseline = None
            self._full_status_at = None
            self._healthy_since = None
            self._session = session = PersistentSession(
                self._on_event,
                self._on_lost,
                on_unrecognised=self._on_unrecognised,
            )
            try:
                async with async_persistent_session(
                    self.coordinator.hass, self.coordinator.address, session
                ):
                    try:
                        await self._monitor(session)
                    finally:
                        session.invalidate("monitor_ended")
                        async with self._operation:
                            pass
            except CommunicationError as error:
                self._on_lost()
                if not self._first.done():
                    self._first.set_result(error)
                    return
                if (
                    session.failure is not None
                    and session.failure.reason == "manual_reconnect"
                ):
                    continue
                delay = BACKOFF[self._failures]
                self._failures = min(self._failures + 1, len(BACKOFF) - 1)
                _LOGGER.debug(
                    "Persistent monitoring failed (%s); retry in %ds",
                    error.reason,
                    delay,
                )
                # Ignore wakeups from invalidation or obsolete refresh requests.
                self._wake.clear()
                deadline = self._loop.time() + delay
                self._retry_waiting = True
                try:
                    while (
                        not self._expedite
                        and (remaining := deadline - self._loop.time()) > 0
                    ):
                        await self._wait(remaining)
                finally:
                    self._retry_waiting = self._expedite = False
            except Exception:
                self._on_lost()
                if not self._first.done():
                    self._first.set_result(
                        CommunicationError(
                            "Persistent monitoring failed",
                            "session",
                            "internal_failure",
                        )
                    )
                raise
            finally:
                self._session = None
