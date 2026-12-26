"""Entry-owned persistent monitoring and reconciliation scheduling."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import Callable
from types import MappingProxyType
from typing import TYPE_CHECKING

from .control import depends_on_peq, is_baseline_fresh, recalls_peq
from .protocol import (
    CMD_INPUT,
    CMD_MUTE,
    CMD_OUTPUT,
    CMD_PEQ_SLOT,
    CMD_STATUS,
    CMD_VOLUME,
    CONTROL_ARGUMENTS,
    PEQ_COMMANDS,
    PEQ_FIELDS,
    PROFILE_COMMANDS,
    ROUTING_FIELDS,
    DeviceStatus,
    ProtocolError,
    StatusEvent,
    UnrecognisedEvent,
    validate_control_status,
    verify_control,
)
from .transport import (
    BACKOFF,
    BLUETOOTH_RESTART_DELAY,
    CONTROL_WAIT_TIMEOUT,
    RESPONSE_TIMEOUT,
    CommunicationError,
    ControlRejected,
    EditPlan,
    PersistentSession,
    Recall,
    async_persistent_session,
    queries_peq,
)

if TYPE_CHECKING:
    from .coordinator import ToppingCoordinator

_LOGGER = logging.getLogger(__name__)
STABLE_SECONDS = 60
INITIAL_TIMEOUT = 60
MIN_REQUEST_INTERVAL = 2
EVENT_DEBOUNCE = 0.5
MAX_EVENT_DELAY = 2
# Recorded: a wake at the device ends mute without an event, and the status reports
# that up to about a second later.
WAKE_SETTLE = 1.5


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
        self._control_reconciling = False
        self._request_events: dict[str, int] = {}
        self._routing_dirty = False
        self._routing_during_request = False
        self._control_dirty = False
        self._wake_settled_at = 0.0
        self._pending_control_baseline: DeviceStatus | None = None
        self._full_status_at: float | None = None
        self._last_retrieve_at = 0.0
        self._last_peq_at = 0.0
        self._event_during_control = False

    @property
    def _baseline_max_age(self) -> float:
        return self.interval + RESPONSE_TIMEOUT + MIN_REQUEST_INTERVAL

    def _baseline_fresh(self) -> bool:
        """Whether the last full status is clean and recent enough to act on."""
        return is_baseline_fresh(
            now=self._loop.time(),
            full_status_at=self._full_status_at,
            dirty=self._control_dirty,
            max_age=self._baseline_max_age,
        )

    async def start(self) -> DeviceStatus:
        """Require initial validation before entry setup can succeed."""
        self._task = self.coordinator.hass.async_create_background_task(
            self._run(), "TOPPING Control persistent monitoring"
        )
        try:
            result = await asyncio.wait_for(self._first, timeout=INITIAL_TIMEOUT)
        except TimeoutError:
            raise CommunicationError("status_deadline", "session", "deadline") from None
        if isinstance(result, CommunicationError):
            raise result
        if not self._ready:
            raise CommunicationError("session_lost", "session", "disconnected")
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
        self.coordinator.peq.clear()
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
            if not self._stopping and self._session is not None:
                _LOGGER.info(
                    "%s is unavailable: %s",
                    self.coordinator.name,
                    self._session.failure,
                )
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
        if self._stopping:
            return
        if (
            event.command == CMD_STATUS
            and not self._controlling
            and not self._control_reconciling
            and self._session is not None
            and self._session.awaiting_status
        ):
            # The outstanding reply follows this unsolicited status and settles it.
            # Another request could otherwise repeat the exchange indefinitely.
            return
        if not self._controlling:
            self.coordinator.invalidate_pending_volume()
        self._event_during_control |= self._controlling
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
        if event.field in PEQ_FIELDS:
            self.coordinator.peq.report(event.field, event.value)
            if self._ready:
                self.coordinator.async_update_listeners()
            if event.field == "enable":
                # Never in the full status, so a refresh could not confirm it.
                return
        if event.field == "mode" and event.value == 1:
            # The device may return to Preamp before the next full status.
            self.coordinator.note_dac_mode()
        status = self.coordinator.data
        if (
            event.field == "is_on"
            and event.value == 1
            and not self._controlling
            and (status is None or status.raw.get("is_on") == 0)
        ):
            self._wake_settled_at = self._loop.time() + WAKE_SETTLE
            self._control_dirty = True
            self._schedule_event_refresh()
        input_options = status.raw.get("input_options") if status is not None else None
        coupled_route = event.field in ROUTING_FIELDS and (
            event.field != "input_type"
            or status is None
            or status.raw.get("volume_memory_mode") not in (1, 2)
            or type(input_options) is not int
            or event.value not in range(4)
            or not input_options & (1 << event.value)
            # Recalls a volume for another reason, for example after DAC mode.
            or self.coordinator.recalls(status, CMD_INPUT, event.value)
        )
        route = {"input_type": CMD_INPUT, "output_type": CMD_OUTPUT}.get(event.field)
        recalled = (
            route is not None
            and status is not None
            and recalls_peq(status, route)
            and status.raw.get(event.field) != event.value
        )
        if recalled:
            # The device does not always report that this also changed the slot.
            self.coordinator.peq.stale = True
            if not self._controlling:
                self._schedule_event_refresh()
        if not self._controlling and (
            coupled_route
            or (
                event.field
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
            )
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
        # The status after a completed control is newer than an event before it.
        self._event_during_control |= self._controlling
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
        if status.raw.get(event.field) != event.value:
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
        recall: Recall | None = None,
        edit: EditPlan | None = None,
    ) -> DeviceStatus:
        """Operate immediately on a clean session or reconcile pending events first."""
        session = self._session
        if session is None or not self._ready:
            raise CommunicationError("no_session", "control", "not_ready")
        try:
            with self.coordinator.peq.let_pass(not depends_on_peq(command, value)):
                async with asyncio.timeout_at(
                    min(deadline, self._loop.time() + CONTROL_WAIT_TIMEOUT)
                ):
                    await self._operation.acquire()
        except TimeoutError:
            raise CommunicationError("retrieval_active", "control", "busy") from None
        was_submitted = self._event_during_control = False
        try:
            if self._stopping or self._session is not session or not self._ready:
                raise CommunicationError("session_changed", "control", "not_ready")
            session.check_live()
            if not authorised():
                raise ControlRejected("authorisation_ended", "control", "not_ready")
            reconciled = False
            if (
                self._control_dirty
                or (
                    (command != CMD_MUTE or value == 0)
                    and self._pending_control_baseline is not None
                )
                or (command == CMD_MUTE and not self._baseline_fresh())
                or (
                    depends_on_peq(command, value)
                    and self.coordinator.peq.stale
                    and queries_peq(self.coordinator.peq, self.coordinator.data)
                )
            ):
                self._control_reconciling = True
                # Mute and standby must not wait for something they do not need.
                await self._retrieve_locked(
                    session, read_peq=depends_on_peq(command, value)
                )
                reconciled = True
                if self._stopping or self._session is not session or not self._ready:
                    raise CommunicationError("session_changed", "control", "not_ready")
                session.check_live()
                if self._control_dirty:
                    session.invalidate("state_mismatch")
                    raise CommunicationError(
                        "reconciliation_pending", "control", "state_mismatch"
                    )
            # Mute and volume share the fast cached path while the full-status
            # baseline remains clean and within its monotonic freshness bound. The
            # device reports every change of what their checks need.
            reuse_clean = command in (CMD_MUTE, CMD_VOLUME) and self._baseline_fresh()
            # The status that confirmed the change before this one.
            reuse_previous = (
                self._loop.time() < reuse_until and self.coordinator.data == context
            )
            baseline = (
                self.coordinator.data
                if reconciled or reuse_clean or reuse_previous
                else None
            )
            if edit is not None and (
                command in PROFILE_COMMANDS or not session.peq_recent
            ):
                # The filters are read too, and the status must be as new.
                baseline = None
            counts_slots = (
                command == CMD_PEQ_SLOT
                and depends_on_peq(command, value)
                and not session.peq_recent
            )
            if counts_slots:
                baseline = None
            baseline_verified = reconciled or self._pending_control_baseline is None

            def authorised_at_submission() -> bool:
                return authorised() and (
                    reconciled
                    or baseline is None
                    or (reuse_clean and self._baseline_fresh())
                    # Only for the first of several writes. After it, the age of the
                    # status and the events are checked.
                    or (
                        reuse_previous
                        and (was_submitted or self._loop.time() < reuse_until)
                    )
                )

            self._controlling = True

            def mark_submitted(before: DeviceStatus) -> None:
                nonlocal was_submitted
                was_submitted = True
                submitted(before)

            if edit is not None:
                try:
                    after = await session.edit_peq(
                        edit,
                        authorised_at_submission,
                        mark_submitted,
                        baseline=baseline,
                    )
                except ControlRejected:
                    if was_submitted:
                        # Read everything again, because the result is not as planned.
                        self._control_dirty = True
                        self._pending_control_baseline = None
                        self._schedule_event_refresh()
                    raise
            elif recall is not None:
                try:
                    after = await session.recall(
                        command,
                        value,
                        authorised,
                        policy,
                        mark_submitted,
                        recall.unmute_policy,
                    )
                except ControlRejected as error:
                    if was_submitted and error.status is not None:
                        # The change was made and read back; only unmuting was refused.
                        self._settle_control()
                    raise
            else:
                after = await session.set_control(
                    command,
                    value,
                    authorised_at_submission,
                    policy,
                    mark_submitted,
                    baseline=baseline,
                    baseline_verified=baseline_verified,
                    read_peq=counts_slots,
                )
            if command in PEQ_COMMANDS:
                self.coordinator.peq.report(CONTROL_ARGUMENTS[command][0], value)
            if command == CMD_MUTE and was_submitted:
                self._pending_control_baseline = after
                self._schedule_post_control_refresh()
            elif command != CMD_MUTE:
                self._settle_control()
            return after
        finally:
            self._controlling = self._control_reconciling = False
            if self._event_during_control and not was_submitted:
                # Nothing was written, so no later status shows this event either.
                self._control_dirty = True
                self._pending_control_baseline = None
                self._schedule_event_refresh()
            self._operation.release()

    def _settle_control(self) -> None:
        """A full status followed the control, so its events are reconciled."""
        self._pending_control_baseline = None
        self._control_dirty = False
        self._routing_dirty = False
        if queries_peq(self.coordinator.peq, self.coordinator.data) and (
            self.coordinator.peq.stale
        ):
            # Another slot was reported after the filters were read.
            self._schedule_event_refresh()

    async def _retrieve(self, session: PersistentSession) -> None:
        async with self._operation:
            initial = not self._ready
            await self._retrieve_locked(session)
            if (
                initial
                and self._ready
                and queries_peq(self.coordinator.peq, self.coordinator.data)
            ):
                # After the status, so that monitoring does not depend on it.
                await self._read_peq(session)

    async def _read_peq(self, session: PersistentSession) -> None:
        if await session.read_peq():
            self._last_peq_at = self._loop.time()

    async def _retrieve_locked(
        self, session: PersistentSession, *, read_peq: bool = True
    ) -> None:
        """Preserve newer event values and reconcile the coupled routing and volume."""
        while (  # noqa: ASYNC110 - another wake can extend the time meanwhile.
            delay := self._wake_settled_at - self._loop.time()
        ) > 0:
            await asyncio.sleep(delay)
        self._requesting = True
        self._request_events.clear()
        self._routing_during_request = False
        self._manual_refresh = False
        self._event_first = self._event_due = None
        peq, known = self.coordinator.peq, self.coordinator.data_or_none
        peq_read_at = self._last_peq_at
        try:
            if (
                read_peq
                and self._ready
                and known is not None
                and (
                    peq.stale or self._loop.time() - self._last_peq_at >= self.interval
                )
                and queries_peq(peq, known)
            ):
                # The status must be the most recent of the two.
                if self._control_reconciling:
                    await session.read_peq_for_control()
                    self._last_peq_at = self._loop.time()
                else:
                    await self._read_peq(session)
            status = await session.read_status()
            if (
                known is not None
                and known.raw.get("is_on") == 0
                and status.raw.get("is_on") == 1
                and status.raw.get("is_mute") == 1
            ):
                # A wake that no event has reported yet.
                await asyncio.sleep(WAKE_SETTLE)
                status = await session.read_status()
            raw = dict(status.raw)
            if self._routing_during_request:
                # A request already in flight cannot reconcile the latest switch.
                self._schedule_event_refresh()
                if not self._ready:
                    return
                for field in (*ROUTING_FIELDS, "volume", "headphone_gain"):
                    if field in self.coordinator.data.raw:
                        raw[field] = self.coordinator.data.raw[field]
                    else:
                        raw.pop(field, None)
            for field, value in self._request_events.items():
                # Every change of the sampling rate is reported, sometimes in a
                # burst, so another read is not needed and would hold up controls.
                if raw.get(field) != value and field != "sampling":
                    self._schedule_event_refresh()
                if field not in ("volume", "headphone_gain") or not self._routing_dirty:
                    raw[field] = value
            if not self._routing_during_request:
                self._routing_dirty = False
            if not self._routing_dirty and self._event_due is None:
                self._control_dirty = False
            session.check_live()
            result = DeviceStatus(MappingProxyType(raw))
            previous = self.coordinator.data_or_none
            if previous is not None and (
                previous.raw.get("peq_memory_mode") != raw.get("peq_memory_mode")
            ):
                # The recalled slot is not reported, unlike the on/off state.
                peq.forget_slot()
                self._schedule_event_refresh()
            elif (
                previous is not None
                and self._last_peq_at == peq_read_at
                and any(
                    recalls_peq(previous, command)
                    and previous.raw.get(field) != raw.get(field)
                    for command, field in (
                        (CMD_INPUT, "input_type"),
                        (CMD_OUTPUT, "output_type"),
                    )
                )
            ):
                peq.stale = True
                self._schedule_event_refresh()
            if (
                self._pending_control_baseline is not None
                and not self._routing_during_request
            ):
                expected = self._pending_control_baseline
                self._pending_control_baseline = None
                expected_mute = expected.raw["is_mute"]
                assert type(expected_mute) is int
                try:
                    verify_control(expected, result, CMD_MUTE, expected_mute)
                except ProtocolError as error:
                    _LOGGER.debug(
                        "Mute reconciliation verification failed (%s): %s",
                        error.reason,
                        error,
                    )
                    session.invalidate(error.reason)
                    raise CommunicationError(
                        "verification_failed", "control", error.reason
                    ) from None
            now = self._loop.time()
            self._last_retrieve_at = now
            if not self._control_dirty:
                self._full_status_at = now
            if not self._ready:
                self._ready = True
                self._healthy_since = now
                _LOGGER.debug("Persistent monitoring validated and available")
            self.coordinator.note_answer()
            self.coordinator.reconcile_volume_context(result)
            self.coordinator.note_dac_route(result)
            recovered = (
                not self._control_dirty
                and self._event_due is None
                and self.coordinator.confirm_pending(result)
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
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(self._wake.wait(), timeout=delay)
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
            session.track_peq(self.coordinator.peq)
            session.levels = self.coordinator.levels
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
            except Exception as raised:
                ended_by = session.failure.reason if session.failure else None
                if isinstance(raised, CommunicationError):
                    error = raised
                else:
                    _LOGGER.exception("Unexpected error in persistent monitoring")
                    error = CommunicationError(
                        "monitoring_failed", "session", "internal_failure"
                    )
                    # Always wait, so that a lasting error cannot repeat at once.
                    ended_by = None
                self._on_lost()
                if not self._first.done():
                    # The coordinator counts this failure.
                    self._first.set_result(error)
                    return
                self.coordinator.note_failure(error)
                if ended_by == "manual_reconnect":
                    continue
                if ended_by == "bluetooth_restart":
                    # Expected, so it does not count as a failure.
                    delay = BLUETOOTH_RESTART_DELAY
                else:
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
                        not self._stopping
                        and not self._expedite
                        and (remaining := deadline - self._loop.time()) > 0
                    ):
                        await self._wait(remaining)
                finally:
                    self._retry_waiting = self._expedite = False
            finally:
                self._session = None
