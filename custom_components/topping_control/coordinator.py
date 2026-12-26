"""Entry-owned polling and validated runtime status."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.translation import async_get_cached_translations
from homeassistant.helpers.update_coordinator import (
    DataUpdateCoordinator,
    UpdateFailed,
    UpdateFailedUnreachable,
)
from homeassistant.util.hass_dict import HassKey

from .const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    CONF_MONITORING_ENABLED,
    CONF_POLLING_MODE,
    CONNECTION_PERSISTENT,
    DEFAULT_CONNECTION_MODE,
    DEFAULT_CONTROL_ENABLED,
    DEFAULT_MONITORING_ENABLED,
    DEFAULT_POLLING_MODE,
    DOMAIN,
    POLLING_INTERVALS,
)
from .control import (
    balance_offset,
    depends_on_peq,
    effective_limit,
    is_recall,
    mutes_first,
    recalls_peq,
    validate_policy,
    validate_recall,
    validate_recalled,
    validate_request,
    validate_setting_context,
    volume_in_half_db,
    volume_to_raw,
)
from .errors import ErrorText, translated
from .input_level import InputLevelHub
from .issues import async_note_answer, async_note_failure
from .peq import PeqState, PeqTracker
from .peq_edit import (
    PeqChange,
    Request,
    maximum_boost,
    merge_changes,
    validate_change,
)
from .persistent import PersistentMonitor
from .protocol import (
    ACTION_COMMANDS,
    BALANCE_VALUES,
    CMD_APTX,
    CMD_BALANCE,
    CMD_GAIN,
    CMD_MUTE,
    CMD_PEQ_ENABLE,
    CMD_PEQ_PROFILE,
    CMD_PEQ_RENAME,
    CMD_PEQ_SLOT,
    CMD_POWER,
    CMD_STEP,
    CMD_VOLUME,
    CONTROL_ARGUMENTS,
    EFFECT_COMMANDS,
    KEY_MUTE,
    LEVEL_OPTIONS,
    PEQ_COMMANDS,
    PEQ_EDIT_COMMANDS,
    PLAIN_COMMANDS,
    RANGE_OPTIONS,
    RECALL_OPTIONS,
    ROUTING_COMMANDS,
    DeviceStatus,
    ProtocolError,
    button_function,
    known_firmware,
    project_control,
    validate_control_status,
    verify_control,
)
from .transport import (
    BLUETOOTH_RESTART_DELAY,
    POWER_TRANSITION_TIMEOUT,
    CommunicationError,
    ControlRejected,
    EditPlan,
    Recall,
    async_get_status,
    async_retry_cleanup,
    async_set_control,
    queries_peq,
)

_LOGGER = logging.getLogger(__name__)
_FAILURE_BACKOFF = (60, 120, 240, 300)
CONTROL_DEADLINE = 10
# Includes a poll in progress, a new connection and the reads before the change.
# Connecting alone has taken longer than 10 s.
FRESH_DEADLINE = 30
# Muting, a scene, unmuting and a full status after each take about 12 s.
RECALL_DEADLINE = 30
# Delay before one read-only status after a temporary control connection failed.
CONTROL_RECOVERY_DELAY = 5
VOLUME_COALESCE = 0.15
BASELINE_REUSE = 0.5
# Requests that wait at the same time. More than a user makes, and few enough that
# a runaway automation is noticed.
MAX_WAITING = 8
DROPPED = ErrorText("dropped")
MUTE_REQUESTED = ErrorText("mute_requested")
STANDBY_REQUESTED = ErrorText("standby_requested")
# Which text says that a command was sent, but that its result is not known.
UNCERTAIN = {CMD_PEQ_PROFILE: "maybe_added", CMD_PEQ_RENAME: "maybe_renamed"}
# An unconfirmed power or aptX command fences control until a full status read either
# confirms the target with unchanged settings or is taken after this window.
# The window is a design bound (twice the transition wait), not a measured
# device limit; a wake completing later than this remains unverified.
CONFIRMATION_WINDOW = 2 * POWER_TRANSITION_TIMEOUT
_PENDING: HassKey[dict[str, tuple[DeviceStatus, int, int, float]]] = HassKey(
    "topping_control_pending"
)
# Devices that were seen in DAC mode, with the input and output of the first Preamp status
# after it. Recorded: the level then belongs to that output, and the next input or output
# change recalls another one, even with volume memory disabled. Outlives a reload, but
# not a restart.
_DAC_ROUTE: HassKey[dict[str, tuple[object, object] | None]] = HassKey(
    "topping_control_dac_route"
)


def _again(error: HomeAssistantError) -> HomeAssistantError:
    """Copy an error for another request that ends for the same reason."""
    return HomeAssistantError(
        str(error),
        translation_domain=error.translation_domain,
        translation_key=error.translation_key,
        translation_placeholders=error.translation_placeholders,
    )


@dataclass
class ControlIntent:
    command: int
    value: int
    deadline: float
    context: DeviceStatus
    # The resulting level cannot be known before the command is sent.
    recalls: bool
    cancelled: bool = False
    # Cancelled from outside, which already dropped the requests that relied on it.
    revoked: bool = False
    # Cancelled only because a newer volume request replaced it before any
    # setter was written: the newer request reports the outcome instead.
    superseded: bool = False
    submitted: bool = False
    # Cancelled by the end of the entry, and not by its caller.
    interrupted: bool = False
    # Sent while the device was muted for this request, which may not have ended.
    temporary_mute: bool = False
    # The device has the requested values already, so nothing is sent.
    unchanged: bool = False
    # The bit of a range which this request changes; the value is the whole mask.
    choice: int | None = None
    # Mute was requested meanwhile, so a temporary mute must not end.
    keep_muted: bool = False
    # The time ran out before the command could be sent.
    expired: bool = False
    reuse_until: float = 0.0
    # The value was fixed after the preliminary status on a fresh connection.
    bound: bool = False
    # The value now belongs to a newer request, which reports the outcome.
    adopted: bool = False
    # The request whose fresh connection writes this one, and how that ended.
    carrier: ControlIntent | None = None
    error: HomeAssistantError | None = None
    # The change of the PEQ filters, preamp or profiles, which has no value of its own.
    edit: PeqChange | None = None


@dataclass
class WaitingRequest:
    """A change that is sent after the ones before it."""

    command: int
    # For a volume, half decibels below 0 dB, because the step may change meanwhile.
    value: int
    choice: int | None
    # The status shown at the time of the request, with only the changes that were
    # requested before it.
    context: DeviceStatus
    # Replaced by a newer value, which reports the outcome instead.
    superseded: bool = False
    # The same change was just made for an earlier request.
    done: bool = False
    # Why it is not sent any more.
    error: HomeAssistantError | None = None
    # Until then the status after the previous change needs no second reading.
    reuse_until: float = 0.0
    # A newer edit of the same filter is added to this one, and this one ends as it.
    edit: PeqChange | None = None
    successor: WaitingRequest | None = None
    outcome: asyncio.Future[HomeAssistantError | None] | None = None
    # The control that carries it out, once it has its turn.
    intent: ControlIntent | None = None

    @property
    def key(self) -> tuple[object, ...]:
        return self.command, self.choice, None if self.edit is None else self.edit.key

    @property
    def mutes(self) -> bool:
        return (self.command, self.value) == (CMD_MUTE, 1)


class ToppingCoordinator(DataUpdateCoordinator[DeviceStatus]):
    """Poll one device and retain its last validated status on failure."""

    def __init__(
        self, hass: HomeAssistant, entry: ToppingConfigEntry, address: str
    ) -> None:
        self._options = dict(entry.options)
        self.control_enabled = entry.options.get(
            CONF_CONTROL_ENABLED, DEFAULT_CONTROL_ENABLED
        )
        self.monitoring_enabled = entry.options.get(
            CONF_MONITORING_ENABLED, DEFAULT_MONITORING_ENABLED
        )
        mode = entry.options.get(CONF_POLLING_MODE, DEFAULT_POLLING_MODE)
        self.persistent = (
            entry.options.get(CONF_CONNECTION_MODE, DEFAULT_CONNECTION_MODE)
            == CONNECTION_PERSISTENT
        )
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name="TOPPING Control",
            update_interval=(
                timedelta(seconds=POLLING_INTERVALS[mode])
                if self.monitoring_enabled and not self.persistent
                else None
            ),
        )
        self.last_update_success = self.monitoring_enabled
        self.address = address
        self.last_success: datetime | None = None
        self._failures = 0
        self._active: asyncio.Task[Any] | None = None
        self._active_finished = asyncio.Event()
        # The task whose read was cancelled by the shutdown.
        self._interrupted: asyncio.Task[Any] | None = None
        self._operation = asyncio.Lock()
        self._control_task: asyncio.Task[Any] | None = None
        self._control_finished = asyncio.Event()
        self._control_finished.set()
        self._intent: ControlIntent | None = None
        self._pending_volume: ControlIntent | None = None
        # In the order in which they are sent.
        self._waiting: list[WaitingRequest] = []
        # Set, and replaced, whenever a waiting request may have got its turn.
        self._turn = asyncio.Event()
        self._volume_due = 0.0
        self._shutdown_lock = asyncio.Lock()
        self._shutdown_complete = False
        self._stopping = False
        self.peq = PeqTracker(self._on_peq_change)
        self.levels = InputLevelHub(self._level_obstacle, self._level_permitted)
        self._recovery: asyncio.TimerHandle | None = None
        self._persistent_monitor = (
            PersistentMonitor(self, POLLING_INTERVALS[mode])
            if self.persistent and self.monitoring_enabled
            else None
        )

    @callback
    def async_set_updated_data(self, data: DeviceStatus) -> None:
        """Also log a recovery, which Home Assistant does only for its own polling."""
        if not self.last_update_success:
            _LOGGER.info("Fetching %s data recovered", self.name)
        super().async_set_updated_data(data)

    @callback
    def async_update_listeners(self) -> None:
        """Also tell those who look at the input level why it may have ended."""
        super().async_update_listeners()
        self.levels.refresh()

    def _level_obstacle(self) -> str | None:
        """Return why the device cannot send the input level, if it cannot."""
        if not self.persistent:
            return "fresh_connection"
        status = self.data_or_none
        if not self.manual_available or not self.last_update_success or status is None:
            return "no_connection"
        return None if status.raw["is_on"] == 1 else "standby"

    def _level_permitted(self) -> bool:
        """Whether the evidence for the answer comes from this firmware."""
        status = self.data_or_none
        return status is not None and known_firmware(status)

    def _on_peq_change(self) -> None:
        if self.last_update_success and not self._stopping:
            self.async_update_listeners()

    @property
    def stopping(self) -> bool:
        """Whether another lifecycle path already owns shutdown."""
        return self._stopping

    @property
    def manual_available(self) -> bool:
        """Connection management remains usable while measurements are unavailable."""
        return self.monitoring_enabled and not self._stopping

    @property
    def control_available(self) -> bool:
        """Only validated, awake devices in the supported configuration permit control."""
        return self.available_for(CMD_MUTE)

    def available_for(self, command: int) -> bool:
        """Availability depends on the command and validated device context."""
        if not (
            self._control_authorised(require_loaded=False)
            and self.manual_available
            and self.last_update_success
            and self.last_success is not None
            and self.data is not None
            and self.address not in self.hass.data.get(_PENDING, {})
        ):
            return False
        try:
            validate_control_status(self.data, power=command == CMD_POWER)
            validate_setting_context(self.data, command)
        except ProtocolError:
            return False
        return command != CMD_VOLUME or (
            self.data.raw["is_mute"] == 0 and self.data.raw["mode"] == 0
        )

    @property
    def control_state(self) -> tuple[str, str | None]:
        """Why device control is unavailable, with the key of an unsupported setting."""
        if not self.control_enabled:
            return "disabled", None
        status = self.data_or_none
        if status is None or not self.last_update_success:
            return "no_connection", None
        if self.address in self.hass.data.get(_PENDING, {}):
            return "confirming", None
        try:
            validate_control_status(status, power=True)
        except ProtocolError as error:
            if not known_firmware(status):
                return "unsupported_firmware", None
            # The message is a text, and this only names the setting.
            field = error.message.values.get("field")
            return "unsupported_setting", field or "volume"
        return "available" if status.raw["is_on"] == 1 else "standby", None

    @property
    def effective_volume_limit(self) -> float | None:
        """Current output's maximum in decibels, less the balance offset."""
        if self.data is None:
            return None
        gain = self.data.raw["headphone_gain"]
        if type(gain) is not int:
            return None
        limit = effective_limit(self._options, self.data.output_name, gain)
        if limit is None:
            return None
        balance = self.data.raw.get("balance")
        # Other types can equal a valid value, for example 0.0 or False.
        if type(balance) is int and balance in BALANCE_VALUES:
            limit = min(198, limit + balance_offset(self.data))
        return -limit / 2

    @property
    def maximum_peq_boost(self) -> float:
        """The most that a change of the PEQ may add, in decibels."""
        return float(maximum_boost(self._options))

    @property
    def volume_target(self) -> float | None:
        """Newest live volume request in displayed decibels, if any."""
        if waiting := self._newest_waiting(CMD_VOLUME, None):
            return -waiting.value / 2
        for request in (self._pending_volume, self._intent):
            if (
                request is not None
                and request.command == CMD_VOLUME
                and not request.cancelled
            ):
                try:
                    return (
                        -volume_in_half_db(
                            request.value, request.context.raw.get("step")
                        )
                        / 2
                    )
                except ProtocolError:
                    return None
        return None

    def requested(self, command: int, choice: int | None = None) -> int | None:
        """Newest unconfirmed value of a setting, or of one choice of a range."""
        if waiting := self._newest_waiting(command, choice):
            if waiting.choice == choice:
                return waiting.value
            return waiting.value >> (choice or 0) & 1
        intent = self._intent
        if intent is None or not self._covers(intent, command, choice):
            return None
        return intent.value if choice is None else intent.value >> choice & 1

    @staticmethod
    def _covers(
        request: ControlIntent | WaitingRequest, command: int, choice: int | None
    ) -> bool:
        """Whether a request sets this value, alone or with the whole range."""
        return request.command == command and request.choice in (None, choice)

    def _newest_waiting(
        self, command: int, choice: int | None
    ) -> WaitingRequest | None:
        for waiting in reversed(self._waiting):
            if self._covers(waiting, command, choice):
                return waiting
        return None

    def _control_authorised(self, *, require_loaded: bool = True) -> bool:
        entry = self.config_entry
        return (
            self.control_enabled is True
            and self.monitoring_enabled
            and not self._stopping
            and not self.hass.is_stopping
            and entry is not None
            and (not require_loaded or entry.state is ConfigEntryState.LOADED)
            and entry.options == self._options
        )

    async def async_set_mute(self, value: int) -> None:
        """Issue an explicit mute request."""
        await self._set_non_volume(CMD_MUTE, value)

    async def async_set_power(self, value: int) -> None:
        """Issue an explicit awake or standby request."""
        await self._set_non_volume(CMD_POWER, value)

    async def async_set_route(self, command: int, value: int) -> None:
        """Issue an explicit input or output selection."""
        if command not in ROUTING_COMMANDS:
            raise HomeAssistantError("Unsupported routing command")
        await self._set_non_volume(command, value)

    async def async_set_setting(self, command: int, value: int) -> None:
        """Issue an explicit change of one of the additional settings."""
        if command not in (
            *PLAIN_COMMANDS,
            *LEVEL_OPTIONS,
            *EFFECT_COMMANDS,
            *RECALL_OPTIONS,
            CMD_BALANCE,
        ):
            raise HomeAssistantError("Unsupported setting command")
        await self._set_non_volume(command, value)

    async def async_run_action(self, command: int) -> None:
        """Recall a scene or press a custom button."""
        if command not in ACTION_COMMANDS:
            raise HomeAssistantError("Unsupported action command")
        await self._set_non_volume(command, 0)

    async def async_set_range(self, command: int, bit: int, enabled: bool) -> None:
        """Enable or disable one choice of a range, keeping the others."""
        if command not in RANGE_OPTIONS:
            raise HomeAssistantError("Unsupported range command")
        await self._set_non_volume(command, int(enabled), bit)

    async def async_set_enabled(self, command: int, mask: int) -> None:
        """Set all enabled choices of a range at once."""
        if command not in RANGE_OPTIONS:
            raise HomeAssistantError("Unsupported range command")
        await self._set_non_volume(command, mask)

    async def async_change_peq(self, edit: PeqChange) -> None:
        """Change the active slot or the profiles after earlier changes."""
        waiting = WaitingRequest(edit.command, 0, None, self.data, edit=edit)
        outcome = waiting.outcome = asyncio.get_running_loop().create_future()
        error: HomeAssistantError | None = translated(
            HomeAssistantError, ErrorText("control_cancelled")
        )
        try:
            waited: WaitingRequest | None = None
            if self._busy:
                waited = await self._await_turn(waiting)
                if waiting.successor is not None:
                    newer = waiting.successor.outcome
                    assert newer is not None
                    if (failure := await asyncio.shield(newer)) is not None:
                        raise _again(failure)
                if waited is None:
                    error = None
                    return
            with self._dropping_on_failure():
                request = self._new_intent(edit.command, 0, waiting.edit)
            waiting.intent = request
            await self._execute_after(waited, request)
            error = None
        except HomeAssistantError as raised:
            error = raised
            if waiting.error is not None and raised is not waiting.error:
                # Revoked while it was running, which has a reason of its own.
                error = _again(waiting.error)
                raise error from None
            raise
        except asyncio.CancelledError:
            self._drop_successor(waiting)
            if waiting.intent is not None and waiting.intent.error is not None:
                # It may have been sent, which a request that joined it must say.
                error = _again(waiting.intent.error)
            raise
        finally:
            outcome.set_result(error)
            if not self._stopping:
                self.async_update_listeners()

    def _drop_successor(self, cancelled: WaitingRequest) -> None:
        """Drop the edit that holds the values of a cancelled one, and what follows.

        This is the same as for a waiting change that was not merged. Once a command
        was sent, the edit is completed.
        """
        last = cancelled
        while last.successor is not None:
            last = last.successor
        if (
            last is cancelled
            or (last.outcome is not None and last.outcome.done())
            or (last.intent is not None and last.intent.unchanged)
        ):
            return
        if last.intent is not None and self._revoke(last.intent):
            last.error = translated(HomeAssistantError, DROPPED)
            self._drop_waiting()
            return
        if last not in self._waiting:
            return
        first = self._waiting.index(last)
        for item in self._waiting[first:]:
            item.error = translated(HomeAssistantError, DROPPED)
        del self._waiting[first:]
        self._wake_waiting()

    def reported(self, field: str) -> object:
        """Return the last reported setting, or None while it is unknown."""
        status = self.data_or_none
        if status is None:
            return None
        return status.raw.get(field, self.peq.reported.get(field))

    def _localised(self, message: ErrorText) -> str:
        """Translate a text that is part of another one, in the language of the server."""
        text = async_get_cached_translations(
            self.hass, self.hass.config.language, "exceptions", DOMAIN
        ).get(f"component.{DOMAIN}.exceptions.{message.key}.message")
        return str(message) if text is None else text.format(**message.values)

    def _connection_error[E: HomeAssistantError](
        self,
        error: CommunicationError,
        error_type: Callable[..., E],
        prefix: str | None = None,
        **options: object,
    ) -> E:
        """Translate an error of the connection; a prefix says what it means."""
        text, message = str(error), error.message
        if error.cleanup_failed:
            message = ErrorText(
                "also_cleanup_failed",
                {
                    "error": self._localised(message),
                    "resolved": str(error.cleanup_resolved),
                },
            )
        if prefix is not None:
            detail = self._localised(message)
            text = str(ErrorText(prefix, {"error": text}))
            message = ErrorText(prefix, {"error": detail})
        return translated(error_type, message, text=text, **options)

    def invalidate_pending_volume(self) -> None:
        """Revoke volume requests which have not reached Bluetooth."""
        revoked = False
        for request in (self._pending_volume, self._intent):
            if request is not None and request.command == CMD_VOLUME:
                revoked |= self._revoke(request)
        self._pending_volume = None
        if revoked:
            # At once, because the revoked request ends only later.
            self._drop_waiting()

    @staticmethod
    def _revoke(request: ControlIntent) -> bool:
        """Cancel a request unless it was sent, and return whether that is new."""
        if request.submitted or request.cancelled:
            return False
        request.cancelled = request.revoked = True
        return True

    def _supersede_volume(self) -> None:
        """Replace unsent volume requests with a newer volume request."""
        for request in (self._pending_volume, self._intent):
            if (
                request is not None
                and request.command == CMD_VOLUME
                and not request.submitted
                and not request.cancelled
            ):
                request.superseded = True
        intent = self._intent
        if self._persistent_monitor is None and intent is not None and not intent.bound:
            # Keep the connection being opened: it writes only the newest value.
            if self._pending_volume is not None:
                self._revoke(self._pending_volume)
                self._pending_volume = None
            return
        self.invalidate_pending_volume()

    def _bind_volume(self, request: ControlIntent) -> int:
        """Fix the value for an open fresh connection to the newest request."""
        request.bound = True
        if request.superseded and not request.cancelled:
            latest = self._pending_volume
            if latest is None:
                request.cancelled = True
            else:
                self._pending_volume = None
                latest.carrier = request
                request.adopted = True
                request.superseded = False
                request.value = latest.value
                request.deadline = latest.deadline
                request.context = latest.context
        return request.value

    def _schedule_recovery(self, delay: float | None = None) -> None:
        """Confirm the device state once after an uncertain fresh control."""
        if self._persistent_monitor is not None or self._stopping:
            return
        self._cancel_recovery()

        def recover() -> None:
            self._recovery = None
            if self._active is not None:
                # Read again if the poll in progress fails; its success cancels this.
                self._schedule_recovery()
                return
            entry = self.config_entry
            if entry is not None and not self._stopping:
                entry.async_create_background_task(
                    self.hass, self.async_refresh(), "topping_control control recovery"
                )

        self._recovery = self.hass.loop.call_later(
            CONTROL_RECOVERY_DELAY if delay is None else delay, recover
        )

    def _cancel_recovery(self) -> None:
        if self._recovery is not None:
            self._recovery.cancel()
            self._recovery = None

    def reconcile_volume_context(self, status: DeviceStatus) -> None:
        """Revoke an unsent volume request when monitoring observes a change."""
        request = self._pending_volume or self._intent
        if request is not None and request.command == CMD_VOLUME:
            previous = request.context.raw["volume"]
            assert type(previous) is int
            try:
                verify_control(request.context, status, CMD_VOLUME, previous)
            except ProtocolError as error:
                _LOGGER.debug("Unsent volume request revoked: %s", error)
                self.invalidate_pending_volume()

    def _new_intent(
        self, command: int, value: int, edit: PeqChange | None = None
    ) -> ControlIntent:
        if edit is None:
            try:
                validate_request(command, value)
            except ProtocolError as error:
                raise translated(HomeAssistantError, error.message) from None
        if not self.available_for(command) or not self._control_authorised():
            raise translated(HomeAssistantError, ErrorText("control_unavailable"))
        recalls = self.recalls(self.data, command, value)
        if recalls:
            allowed = RECALL_DEADLINE
        elif self._persistent_monitor is None:
            allowed = FRESH_DEADLINE
        else:
            allowed = CONTROL_DEADLINE
        return ControlIntent(
            command,
            value,
            asyncio.get_running_loop().time() + allowed,
            self.data,
            recalls,
            edit=edit,
        )

    def recalls(self, status: DeviceStatus, command: int, value: int) -> bool:
        """Whether the level after a change cannot be known before it is made."""
        left_dac = self._left_dac(status)
        return is_recall(status, command, value, left_dac=left_dac)

    def _left_dac(self, status: DeviceStatus) -> bool:
        """Whether the next input or output change recalls a level because of DAC mode."""
        routes = self.hass.data.get(_DAC_ROUTE, {})
        route = (status.raw["input_type"], status.raw["output_type"])
        return (
            status.raw.get("mode") == 0
            and self.address in routes
            and routes[self.address] in (None, route)
        )

    def note_dac_mode(self) -> None:
        """Remember that the device was in DAC mode, however briefly."""
        self.hass.data.setdefault(_DAC_ROUTE, {})[self.address] = None

    def note_dac_route(self, status: DeviceStatus) -> None:
        """Forget DAC mode once a full status shows a later input or output change."""
        routes = self.hass.data.get(_DAC_ROUTE, {})
        route = (status.raw["input_type"], status.raw["output_type"])
        # Unlike the input and output, not every status needs to have it.
        if status.raw.get("mode") == 1:
            self.note_dac_mode()
        elif self.address not in routes:
            return
        elif routes[self.address] is None:
            # A change before this status cannot be ordered, so it does not count.
            routes[self.address] = route
        elif routes[self.address] != route:
            del routes[self.address]

    async def _set_non_volume(
        self, command: int, value: int, choice: int | None = None
    ) -> None:
        """Change one setting, or one choice of a range, after the changes before it."""
        if (command, value) == (CMD_MUTE, 1):
            self._make_way_for_mute()
        elif (command, value) == (CMD_POWER, 0):
            self._drop_waiting(reason=STANDBY_REQUESTED)
            # Before standby waits, so that nothing louder is sent first and a failure
            # cannot drop it.
            self.invalidate_pending_volume()
        waited: WaitingRequest | None = None
        try:
            if self._busy:
                waited = await self._await_turn(
                    WaitingRequest(command, value, choice, self.data)
                )
                if waited is None:
                    return
            with self._dropping_on_failure():
                if choice is not None:
                    # The mask is written as a whole, so it must be the present one.
                    mask = self.reported(RANGE_OPTIONS[command][0])
                    if type(mask) is not int:
                        raise translated(
                            HomeAssistantError, ErrorText("enabled_choices_unknown")
                        )
                    bit = 1 << choice
                    value = mask | bit if value else mask & ~bit
                request = self._new_intent(command, value)
            request.choice = choice
            await self._execute_after(waited, request)
        finally:
            if not self._stopping:
                # A failed request returns to the reported value.
                self.async_update_listeners()

    @contextmanager
    def _dropping_on_failure(self) -> Iterator[None]:
        """Drop the waiting requests if the one before them cannot even start."""
        try:
            yield
        except HomeAssistantError:
            self._drop_waiting()
            raise

    async def _execute_after(
        self, waited: WaitingRequest | None, request: ControlIntent
    ) -> None:
        """Run a control, relying on what was shown at the time of its request."""
        if waited is not None:
            # Not what the device reports now, which the user has not seen yet.
            request.context = waited.context
            request.recalls = self.recalls(
                request.context, request.command, request.value
            )
            request.reuse_until = waited.reuse_until
        await self._execute(request)

    @property
    def _busy(self) -> bool:
        """Whether a new request has to wait for an earlier one."""
        return bool(
            self._intent is not None
            or self._pending_volume is not None
            or self._waiting
        )

    def _wake_waiting(self) -> None:
        self._turn.set()
        self._turn = asyncio.Event()

    def _make_way_for_mute(self) -> None:
        """Revoke every request that mute contradicts, unless it was already sent.

        Changing the volume or waking the device would unmute it again. What was
        requested after such a change may rely on it, and ends as well.
        """
        contradicted = False
        for request in (self._pending_volume, self._intent):
            if request is not None:
                # Also ends a temporary mute without unmuting.
                request.keep_muted = True
                if self._unmutes(request):
                    contradicted |= self._revoke(request)
        self._pending_volume = None
        for waiting in list(self._waiting):
            contradicted |= waiting.command != CMD_MUTE and self._unmutes(waiting)
            if waiting.command == CMD_MUTE:
                waiting.superseded = True
            elif contradicted:
                waiting.error = translated(HomeAssistantError, MUTE_REQUESTED)
            else:
                continue
            self._waiting.remove(waiting)
        self._wake_waiting()

    @staticmethod
    def _unmutes(request: ControlIntent | WaitingRequest) -> bool:
        return (
            request.command == CMD_VOLUME
            or (request.command, request.value) in ((CMD_MUTE, 0), (CMD_POWER, 1))
            # A button with this function toggles mute.
            or button_function(request.context, request.command) == KEY_MUTE
        )

    def _drop_waiting(
        self, finished: ControlIntent | None = None, reason: ErrorText = DROPPED
    ) -> None:
        """Give up what was requested after a change that failed.

        It may have relied on that change, for example on a lower volume. Mute never
        does. A repetition of the failed change reports the same error.
        """
        for waiting in [item for item in self._waiting if not item.mutes]:
            message = reason
            if self._intent is not None and self._repeats(waiting, self._intent):
                # The same change is still running, and may have been sent.
                message = self._doubtful(self._intent, reason)
            waiting.error = translated(HomeAssistantError, message)
            if (
                finished is not None
                and finished.error is not None
                and self._repeats(waiting, finished)
            ):
                waiting.error = finished.error
            self._waiting.remove(waiting)
        self._wake_waiting()

    @staticmethod
    def _repeats(waiting: WaitingRequest, finished: ControlIntent) -> bool:
        value = finished.value
        if finished.choice is not None:
            value = value >> finished.choice & 1
        elif finished.command == CMD_VOLUME:
            # Recorded in half decibels while it waits.
            value *= int(finished.context.raw["step"] == 1) + 1
        return (finished.command, finished.choice, value, finished.edit) == (
            waiting.command,
            waiting.choice,
            waiting.value,
            waiting.edit,
        )

    def _settle_waiting(self, finished: ControlIntent) -> None:
        """Let the requests that wait for a finished change follow it, or drop them."""
        if finished.error is not None:
            if finished.revoked:
                # Waiting requests that remain, for example mute, do not rely on it.
                self._wake_waiting()
            else:
                self._drop_waiting(finished)
            return
        for waiting in self._waiting:
            waiting.context = self._after(finished, waiting.context)
            waiting.reuse_until = 0.0
        if self._waiting and finished.error is None and not finished.superseded:
            if (
                finished.edit is not None
                and self._waiting[0].mutes
                and len(self._waiting) > 1
                and self._repeats(self._waiting[1], finished)
            ):
                # Mute went ahead of it, but does not change what an edit has done.
                self._waiting.pop(1).done = True
            following = self._waiting[0]
            following.done = self._repeats(following, finished)
            following.reuse_until = asyncio.get_running_loop().time() + BASELINE_REUSE
        self._wake_waiting()

    async def _await_turn(self, waiting: WaitingRequest) -> WaitingRequest | None:
        """Wait for the changes before this one, or return None if nothing is left.

        Changes are sent in the order in which they were requested. A newer value
        replaces an older one only if nothing else was requested in between. Mute
        reduces output, so it goes before every other waiting request.
        """
        command, value, choice = waiting.command, waiting.value, waiting.choice
        mute = waiting.mutes
        if not mute and (
            command in ACTION_COMMANDS
            # Its result is not known, so nothing can rely on it.
            or (self._intent is not None and self._intent.command in ACTION_COMMANDS)
        ):
            raise translated(HomeAssistantError, ErrorText("control_in_progress"))
        if waiting.edit is not None:
            pass
        elif command != CMD_VOLUME:
            try:
                validate_request(command, value if choice is None else 1 << choice)
            except ProtocolError as error:
                raise translated(HomeAssistantError, error.message) from None
        elif self.requested(CMD_MUTE) == 1:
            raise translated(HomeAssistantError, ErrorText("mute_blocks_volume"))
        if mute:
            self._waiting.insert(0, waiting)
        else:
            last = self._waiting[-1] if self._waiting else None
            if last is not None and self._replaces(waiting, last):
                last.superseded = True
                self._waiting.pop()
            elif len(self._waiting) >= MAX_WAITING:
                raise translated(HomeAssistantError, ErrorText("too_many_waiting"))
            self._waiting.append(waiting)
        self._wake_waiting()
        self.async_update_listeners()
        # The running control may take as long as a recall, which mute must outlast.
        allowed = RECALL_DEADLINE + (CONTROL_DEADLINE if mute else 0)
        if self._persistent_monitor is None:
            # It can be sent this much later, and is confirmed after that.
            allowed += FRESH_DEADLINE - CONTROL_DEADLINE
        try:
            # Do not let mute wait for a PEQ query that is not answered.
            with self.peq.let_pass(mute):
                async with asyncio.timeout(allowed):
                    while waiting in self._waiting and not (
                        self._waiting[0] is waiting
                        and self._intent is None
                        and self._pending_volume is None
                    ):
                        await self._turn.wait()
        except BaseException as error:
            if waiting in self._waiting:
                behind = self._waiting.index(waiting)
                later, self._waiting = (
                    self._waiting[behind + 1 :],
                    self._waiting[:behind],
                )
                for item in later:
                    item.error = translated(HomeAssistantError, DROPPED)
                self._wake_waiting()
            if isinstance(error, TimeoutError):
                raise translated(
                    HomeAssistantError, ErrorText("control_expired")
                ) from None
            raise
        if waiting in self._waiting:
            self._waiting.remove(waiting)
        if waiting.error is not None:
            raise _again(waiting.error)
        if waiting.superseded or waiting.done:
            self._wake_waiting()
            return None
        return waiting

    @staticmethod
    def _replaces(newer: WaitingRequest, last: WaitingRequest) -> bool:
        """Whether a request takes the place of the last one, with all of its values."""
        if newer.key != last.key:
            return False
        if newer.edit is not None and last.edit is not None:
            # Unlike a value, an edit keeps what only the older one changes.
            if (merged := merge_changes(last.edit, newer.edit)) is None:
                return False
            newer.edit = merged
            last.successor = newer
        return True

    def _after(self, finished: ControlIntent, shown: DeviceStatus) -> DeviceStatus:
        """Return the shown status with the change that has just been made."""
        if (
            finished.error is not None
            or finished.command in (*PEQ_COMMANDS, *PEQ_EDIT_COMMANDS)
            or (finished.superseded and not finished.submitted)
        ):
            return shown
        if finished.recalls:
            # Its result cannot be known beforehand, and has been checked and shown.
            return self.data
        if (confirmed := self.data_or_none) is not None:
            try:
                verify_control(shown, confirmed, finished.command, finished.value)
            except ProtocolError:
                # Something else changed, which the check before sending has to notice.
                pass
            else:
                # Includes accepted side effects, for example that waking also unmutes.
                return confirmed
        try:
            return project_control(shown, finished.command, finished.value)
        except ProtocolError:
            return shown

    async def async_set_volume(self, value: float) -> None:
        """Keep only the latest unsubmitted absolute volume request."""
        # Behind another setting, it takes its turn. Otherwise only the newest counts.
        queues = bool(self._waiting) or (
            self._intent is not None and self._intent.command != CMD_VOLUME
        )
        had_pending = self._pending_volume is not None
        if not queues:
            self._supersede_volume()
        try:
            if type(value) not in (int, float):
                raise ProtocolError("invalid_volume", ErrorText("volume_not_numeric"))
            attenuation = volume_to_raw(value)
            if queues:
                # The step may change before its turn.
                raw = 0
            else:
                step = self.data.raw.get("step") if self.data is not None else None
                raw = self._volume_for_step(attenuation, step)
        except ProtocolError as error:
            if self._waiting and self._waiting[-1].command == CMD_VOLUME:
                # The value that it was meant to replace is not wanted any more.
                self._waiting.pop().error = translated(
                    HomeAssistantError, ErrorText("volume_invalidated")
                )
                self._wake_waiting()
            raise translated(HomeAssistantError, error.message) from None
        if queues:
            await self._set_waiting_volume(attenuation)
            return
        request = self._new_intent(CMD_VOLUME, raw)
        self._pending_volume = request
        if not had_pending:
            self._volume_due = asyncio.get_running_loop().time() + VOLUME_COALESCE
        # Show the requested target while it is pending; the final listener
        # update reverts to the reported volume if the request fails.
        self.async_update_listeners()
        try:
            await self._await_volume_turn(request)
        except BaseException:
            if not request.revoked and request.carrier is None:
                self._drop_waiting()
            raise
        finally:
            self._wake_waiting()
            if not self._stopping:
                self.async_update_listeners()

    @staticmethod
    def _volume_for_step(attenuation: int, step: object) -> int:
        """Express half decibels in the volume step of the device, without rounding."""
        if type(step) is not int or step not in (0, 1):
            raise ProtocolError("invalid_volume", ErrorText("unknown_volume_step"))
        if attenuation % (step + 1):
            raise ProtocolError("invalid_volume", ErrorText("volume_step_mismatch"))
        return attenuation // (step + 1)

    async def _set_waiting_volume(self, attenuation: int) -> None:
        """Set the volume after the changes that were requested before it."""
        try:
            waited = await self._await_turn(
                WaitingRequest(CMD_VOLUME, attenuation, None, self.data)
            )
            if waited is None:
                return
            with self._dropping_on_failure():
                try:
                    raw = self._volume_for_step(
                        attenuation, waited.context.raw.get("step")
                    )
                except ProtocolError as error:
                    raise translated(HomeAssistantError, error.message) from None
                request = self._new_intent(CMD_VOLUME, raw)
            await self._execute_after(waited, request)
        finally:
            if not self._stopping:
                self.async_update_listeners()

    async def _await_volume_turn(self, request: ControlIntent) -> None:
        loop = asyncio.get_running_loop()
        try:
            async with asyncio.timeout_at(request.deadline):
                await asyncio.sleep(max(0, self._volume_due - loop.time()))
                while self._control_task is not None and not request.cancelled:
                    await self._control_finished.wait()
                    if request.carrier is not None:
                        break
        except TimeoutError:
            if request.carrier is None:
                raise translated(
                    HomeAssistantError, ErrorText("volume_expired")
                ) from None
            # The write itself is bounded by the same deadline.
            await self._control_finished.wait()
        except asyncio.CancelledError:
            if request.carrier is not None and not request.carrier.submitted:
                request.carrier.cancelled = True
            raise
        finally:
            if self._pending_volume is request:
                self._pending_volume = None
        if request.carrier is not None:
            if request.carrier.error is not None:
                raise _again(request.carrier.error)
            return
        if request.cancelled:
            if request.superseded:
                _LOGGER.debug("Volume request superseded by a newer request")
                return
            raise translated(
                HomeAssistantError,
                MUTE_REQUESTED
                if request.keep_muted
                else ErrorText("volume_invalidated"),
            )
        await self._execute(request)

    def confirm_pending(self, status: DeviceStatus) -> bool:
        """Settle an unconfirmed power or aptX command from a full status read.

        The fence clears on confirmed target status with unchanged settings, or
        on any full status read taken after the fence window, so a changed
        setting or a wake that never took effect cannot block control
        indefinitely. Later commands always validate against fresh status.
        """
        pending = self.hass.data.get(_PENDING, {})
        if self.address in pending:
            before, command, value, expires = pending[self.address]
            if self.hass.loop.time() < expires:
                try:
                    verify_control(before, status, command, value)
                except ProtocolError as error:
                    _LOGGER.debug("Confirmation still pending: %s", error)
                    return False
            pending.pop(self.address)
            return True
        return False

    def note_failure(self, error: CommunicationError) -> None:
        """Count a failed attempt of either connection mode for Repairs."""
        assert self.config_entry is not None
        if not self._stopping:
            async_note_failure(self.hass, self.config_entry, error)

    def note_answer(self) -> None:
        """Record that the device sent a status."""
        assert self.config_entry is not None
        self.last_success = datetime.now(UTC)
        async_note_answer(self.hass, self.config_entry.entry_id)

    def _accept_status(self, status: DeviceStatus) -> None:
        """Record a full status read and settle what depended on it."""
        self._cancel_recovery()
        self._failures = 0
        self.note_answer()
        self.reconcile_volume_context(status)
        self.confirm_pending(status)
        self.note_dac_route(status)

    async def _execute(self, request: ControlIntent) -> None:
        """Run one control, reporting failure through the request that owns it."""
        try:
            await self._execute_until_shutdown(request)
        except HomeAssistantError as error:
            request.error = error
            if not request.adopted:
                raise
            _LOGGER.debug("Newest volume request failed: %s", error)
        except BaseException:
            request.error = translated(
                HomeAssistantError,
                self._doubtful(request, ErrorText("control_cancelled")),
            )
            raise
        finally:
            self._settle_waiting(request)

    async def _execute_until_shutdown(self, request: ControlIntent) -> None:
        """Tell the caller about a shutdown, which cancels the task of the caller.

        Home Assistant answers a call over the WebSocket only if it returns or raises
        an error. A cancellation that comes from the caller itself is passed on.
        """
        task = asyncio.current_task()
        assert task is not None
        earlier = task.cancelling()
        try:
            await self._execute_control(request)
        except asyncio.CancelledError:
            if not request.interrupted or task.cancelling() > earlier + 1:
                raise
            stopping = ErrorText("entry_stopping")
            if request.temporary_mute:
                stopping = ErrorText(
                    "maybe_still_muted", {"error": self._localised(stopping)}
                )
            else:
                stopping = self._doubtful(request, stopping)
            raise translated(HomeAssistantError, stopping) from None
        finally:
            if request.interrupted:
                task.uncancel()

    @staticmethod
    def _uncertain(request: ControlIntent) -> str | None:
        """Return what an error has to add if a profile may have been written."""
        return UNCERTAIN.get(request.command) if request.submitted else None

    def _doubtful(self, request: ControlIntent, message: ErrorText) -> ErrorText:
        """Add to a message that a profile may have been written, if that is so."""
        if (prefix := self._uncertain(request)) is None:
            return message
        return ErrorText(prefix, {"error": self._localised(message)})

    async def _execute_control(self, request: ControlIntent) -> None:
        """Serialise explicit control with entry-owned monitoring."""
        if self._control_task is not None or not self.available_for(request.command):
            raise translated(HomeAssistantError, ErrorText("control_busy"))
        self._cancel_recovery()
        self._intent = request
        self._control_task = asyncio.current_task()
        self._control_finished.clear()
        self.async_update_listeners()
        acquired = False

        def authorised() -> bool:
            if not self._control_authorised() or request.cancelled:
                return False
            request.expired = asyncio.get_running_loop().time() >= request.deadline
            return not request.expired

        def unmute_policy(status: DeviceStatus) -> None:
            if request.keep_muted:
                raise ProtocolError("policy_rejected", ErrorText("keeps_mute"))
            validate_recalled(status, self._options, left_dac=self._left_dac(status))

        recall: Recall | None = None
        if request.recalls:
            recall = Recall(
                unmute_policy
                if mutes_first(request.context, request.command, self._options)
                else None
            )
        muting = recall is not None and recall.unmute_policy is not None
        cleanup_failed = False

        def policy(status: DeviceStatus) -> None:
            if recall is not None:
                function = button_function(status, request.command)
                if function != button_function(request.context, request.command):
                    raise ProtocolError("state_mismatch", ErrorText("button_changed"))
                validate_recall(status, request.command, request.value, self._options)
                # The path was chosen for the shown state, so that must still hold.
                mute = request.context.raw["is_mute"]
                assert type(mute) is int
                verify_control(request.context, status, CMD_MUTE, mute)
                return
            if self.recalls(status, request.command, request.value):
                raise ProtocolError("state_mismatch", ErrorText("device_changed"))
            if (
                request.command == CMD_PEQ_SLOT
                and depends_on_peq(request.command, request.value)
                and not self.peq.counted
            ):
                # Only the number of an earlier reading is known.
                raise ProtocolError("policy_rejected", ErrorText("peq_unknown"))
            validate_policy(
                status,
                request.command,
                request.value,
                self._options,
                peq_index=self.peq.reported.get("peq_index"),
                peq_slots=self.peq.slots,
                left_dac=self._left_dac(status),
            )
            if request.command in (
                CMD_VOLUME,
                CMD_STEP,
                CMD_BALANCE,
                *EFFECT_COMMANDS,
                *ROUTING_COMMANDS,
                # A mask is written as a whole and must not undo another change.
                *RANGE_OPTIONS,
            ) or (
                (request.command == CMD_POWER and request.value == 1)
                or (request.command == CMD_MUTE and request.value == 0)
                or (request.command == CMD_GAIN and request.value == 1)
            ):
                # Never apply an intent that depends on the shown state to another one.
                field = CONTROL_ARGUMENTS[request.command][0]
                # PEQ settings are not in the status, so only their context counts.
                previous = request.context.raw.get(field, request.value)
                assert type(previous) is int
                verify_control(request.context, status, request.command, previous)

        edit = request.edit
        plan: EditPlan | None = None
        if edit is not None:

            def edit_policy(
                status: DeviceStatus, state: PeqState
            ) -> tuple[PeqState, list[Request]]:
                planned = validate_change(status, state, edit, self._options)
                verify_control(request.context, status, CMD_PEQ_ENABLE, 1)
                request.unchanged = not planned[1]
                return planned

            plan = EditPlan(request.command, request.context, edit_policy)

        def submitted(before: DeviceStatus) -> None:
            request.submitted = True
            request.temporary_mute = muting
            if edit is not None:
                self.peq.stale = True
            if recalls_peq(before, request.command):
                self.peq.forget_slot()
            elif request.command == CMD_PEQ_SLOT:
                # The device normally sends the new filters after the reply.
                self.peq.stale = True
            if request.command in (CMD_POWER, CMD_APTX):
                self.hass.data.setdefault(_PENDING, {})[self.address] = (
                    before,
                    request.command,
                    request.value,
                    asyncio.get_running_loop().time() + CONFIRMATION_WINDOW,
                )

        def acknowledged(projected: DeviceStatus) -> None:
            if not self._stopping and request.command == CMD_MUTE:
                self.data = projected
                self.async_update_listeners()

        try:
            if self._persistent_monitor is not None:
                status = await self._persistent_monitor.set_control(
                    request.command,
                    request.value,
                    authorised,
                    policy,
                    submitted,
                    request.deadline,
                    request.context,
                    request.reuse_until,
                    recall,
                    plan,
                )
            else:
                try:
                    with self.peq.let_pass(
                        not depends_on_peq(request.command, request.value)
                    ):
                        async with asyncio.timeout_at(request.deadline):
                            await self._operation.acquire()
                    acquired = True
                except TimeoutError:
                    pass
                if request.superseded:
                    # Replaced while a poll held the connection; never written.
                    _LOGGER.debug("Volume request superseded while waiting")
                    return
                if not acquired:
                    raise translated(
                        HomeAssistantError, ErrorText("status_retrieval_active")
                    )
                if not self.available_for(request.command) or not authorised():
                    raise translated(
                        HomeAssistantError, ErrorText("control_unavailable")
                    )
                status = await async_set_control(
                    self.hass,
                    self.address,
                    request.command,
                    request.value,
                    authorised,
                    policy,
                    submitted,
                    on_acknowledged=acknowledged,
                    resolve=(
                        (lambda: self._bind_volume(request))
                        if request.command == CMD_VOLUME
                        else None
                    ),
                    recall=recall,
                    peq=self.peq,
                    read_peq=depends_on_peq(request.command, request.value)
                    and queries_peq(self.peq, request.context),
                    edit=plan,
                )
            if self._stopping:
                raise translated(HomeAssistantError, ErrorText("entry_stopping"))
            if request.command == CMD_APTX and request.submitted:
                # Acknowledged, and confirmed by the first status after the restart.
                self._schedule_recovery(BLUETOOTH_RESTART_DELAY)
                self.async_update_listeners()
                return
            if not (
                self._persistent_monitor is not None and request.command == CMD_MUTE
            ):
                # Only a full status read may advance success or clear the
                # power fence; a persistent mute result is projected state.
                if self._persistent_monitor is None or request.submitted:
                    # A repeated volume may have needed no reading.
                    self.last_success = datetime.now(UTC)
                self.confirm_pending(status)
                self.note_dac_route(status)
            if request.command == CMD_VOLUME and self._pending_volume is not None:
                pending = self._pending_volume
                try:
                    verify_control(pending.context, status, CMD_VOLUME, request.value)
                except ProtocolError as error:
                    _LOGGER.debug("Queued volume request revoked: %s", error)
                    self.invalidate_pending_volume()
                else:
                    # A queued absolute target may follow our own verified write.
                    # Read-only monitoring never advances an intent's baseline.
                    pending.context = status
                    pending.reuse_until = (
                        asyncio.get_running_loop().time() + BASELINE_REUSE
                    )
            self.async_set_updated_data(status)
        except ControlRejected as error:
            cleanup_failed = error.cleanup_failed
            if error.cleanup_failed:
                self.invalidate_pending_volume()
                self.async_set_update_error(self._connection_error(error, UpdateFailed))
            elif not self._stopping and error.status is not None:
                self._accept_status(error.status)
                self.async_set_updated_data(error.status)
            if request.superseded and not error.cleanup_failed:
                _LOGGER.debug("Volume request superseded before write: %s", error)
                return
            if muting and request.submitted:
                raise self._connection_error(
                    error, HomeAssistantError, "stays_muted"
                ) from None
            if request.cancelled and request.keep_muted and not request.submitted:
                raise translated(HomeAssistantError, MUTE_REQUESTED) from None
            if request.expired and not request.submitted:
                raise translated(
                    HomeAssistantError, ErrorText("expired_before_sending")
                ) from None
            raise self._connection_error(
                error, HomeAssistantError, self._uncertain(request)
            ) from None
        except CommunicationError as error:
            cleanup_failed = error.cleanup_failed
            if error.reason not in ("busy", "not_ready"):
                self.invalidate_pending_volume()
                if request.submitted:
                    # Also what was reported since the write may not be the result.
                    self.peq.clear()
                self.async_set_update_error(self._connection_error(error, UpdateFailed))
                if not error.cleanup_failed:
                    self._schedule_recovery()
            elif request.superseded:
                _LOGGER.debug("Volume request superseded before write: %s", error)
                return
            if muting and request.submitted:
                raise self._connection_error(
                    error, HomeAssistantError, "maybe_still_muted"
                ) from None
            raise self._connection_error(
                error, HomeAssistantError, self._uncertain(request)
            ) from None
        except asyncio.CancelledError:
            self.invalidate_pending_volume()
            if request.submitted:
                self.peq.clear()
            if not self._stopping:
                self.async_set_update_error(
                    translated(UpdateFailed, ErrorText("control_cancelled"))
                )
                self._schedule_recovery()
            raise
        finally:
            if acquired:
                self._operation.release()
            known = self.data_or_none
            if (
                request.submitted
                and not cleanup_failed
                and self._recovery is None
                and known is not None
                and self.peq.stale
                and queries_peq(self.peq, known)
            ):
                # Another slot was reported after the filters were read.
                self._schedule_recovery()
            self._control_task = None
            self._intent = None
            self._control_finished.set()

    def reconnect(self) -> None:
        """Request a safely replaced persistent connection."""
        if self.manual_available and self._persistent_monitor is not None:
            self.invalidate_pending_volume()
            self._persistent_monitor.reconnect()

    async def async_request_refresh(self) -> None:
        """Refresh immediately when idle, without accumulating refresh requests."""
        task = asyncio.current_task()
        assert task is not None
        earlier = task.cancelling()
        try:
            await self.async_refresh()
        except asyncio.CancelledError:
            # A shutdown cancels the task of the caller, who needs an answer. A
            # cancellation that comes from the caller itself is passed on.
            if self._interrupted is not task or task.cancelling() > earlier + 1:
                raise
            raise translated(HomeAssistantError, ErrorText("entry_stopping")) from None
        finally:
            if self._interrupted is task:
                task.uncancel()

    async def async_refresh(self) -> None:
        """Discard manual refreshes while paused, stopping or communicating."""
        if (
            self.manual_available
            and self._active is None
            and self._control_task is None
        ):
            if self._persistent_monitor is not None:
                self._persistent_monitor.request_refresh()
            else:
                await super().async_refresh()

    async def _async_update_data(self) -> DeviceStatus:
        self._active = asyncio.current_task()
        self._active_finished.clear()
        try:
            if self._persistent_monitor is not None:
                status = await self._persistent_monitor.start()
            else:
                async with self._operation:
                    status = await async_get_status(
                        self.hass,
                        self.address,
                        purpose="initial_refresh"
                        if self.last_success is None
                        else "poll",
                        peq=self.peq,
                    )
        except CommunicationError as error:
            self.invalidate_pending_volume()
            self.note_failure(error)
            delay = _FAILURE_BACKOFF[self._failures]
            self._failures = min(self._failures + 1, len(_FAILURE_BACKOFF) - 1)
            error_type = UpdateFailed
            if not error.cleanup_failed and error.reason in (
                "no_connectable_device",
                "disconnected",
                "connection_slots",
            ):
                error_type = UpdateFailedUnreachable
            raise self._connection_error(error, error_type, retry_after=delay) from None
        finally:
            self._active = None
            self._active_finished.set()
        self._accept_status(status)
        return status

    async def async_shutdown(self) -> None:
        """Cancel polling, wait for the in-flight transaction and retry cleanup."""
        async with self._shutdown_lock:
            if self._shutdown_complete:
                return
            self._stopping = True
            self._cancel_recovery()
            self.invalidate_pending_volume()
            self._drop_waiting()
            # The native refresh finally block can run while cancellation settles.
            self.update_interval = None
            if (
                control := self._control_task
            ) is not None and control is not asyncio.current_task():
                assert self._intent is not None
                if not self._intent.interrupted:
                    self._intent.interrupted = True
                    control.cancel()
                await self._control_finished.wait()
            if self._persistent_monitor is not None:
                await self._persistent_monitor.stop()
            if (
                task := self._active
            ) is not None and task is not asyncio.current_task():
                if self._interrupted is not task:
                    self._interrupted = task
                    task.cancel()
                # Wait for the operation and its cleanup, without waiting for
                # the enclosing Core setup task's on-unload callbacks.
                await self._active_finished.wait()
            await super().async_shutdown()
            await async_retry_cleanup(self.hass, self.address)
            self.last_update_success = False
            self.async_update_listeners()
            _LOGGER.debug("Coordinator shutdown complete")
            self._shutdown_complete = True


type ToppingConfigEntry = ConfigEntry[ToppingCoordinator]
