"""DX5 II transactions through Home Assistant Bluetooth."""

import asyncio
import contextlib
import logging
from collections.abc import AsyncIterator, Awaitable, Callable, Mapping
from contextlib import asynccontextmanager
from dataclasses import dataclass
from itertools import count
from types import MappingProxyType
from typing import Any, Literal

import bleak
from bleak import BleakClient
from bleak.backends.characteristic import BleakGATTCharacteristic
from bleak.backends.device import BLEDevice
from bleak_retry_connector import BleakOutOfConnectionSlotsError, establish_connection
from homeassistant.components import bluetooth
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.util.hass_dict import HassKey

from . import local_adapter
from .control import recalls_peq
from .errors import ErrorText
from .input_level import InputLevelHub
from .peq import PeqState, PeqTracker
from .peq_edit import Request
from .protocol import (
    ACTION_COMMANDS,
    CMD_APTX,
    CMD_BALANCE,
    CMD_INPUT,
    CMD_MUTE,
    CMD_OUTPUT,
    CMD_PEQ_ENABLE,
    CMD_PEQ_MEMORY,
    CMD_PEQ_PROFILE,
    CMD_PEQ_SLOT,
    CMD_PEQ_STATE,
    CMD_POWER,
    CMD_STATUS,
    CMD_STEP,
    CONTROL_ARGUMENTS,
    PEQ_COMMANDS,
    PEQ_FIELDS,
    PROFILE_COMMANDS,
    ROUTING_COMMANDS,
    ROUTING_FIELDS,
    SCENE_COMMANDS,
    CommandAcknowledgement,
    DeviceStatus,
    InputLevel,
    KeepAlive,
    LiveMessage,
    PeqReply,
    PersistentDecoder,
    ProtocolError,
    StatusEvent,
    UnrecognisedEvent,
    answers_peq,
    build_keepalive_answer,
    build_request,
    project_control,
    split_frames,
    verify_control,
    verify_recall,
)

_LOGGER = logging.getLogger(__name__)
_TRANSACTION_IDS = count(1)
type Purpose = Literal[
    "validation", "initial_refresh", "poll", "status", "persistent", "control"
]

SERVICE_UUID = "000090fb-0000-1000-8000-00805f9b34fb"
WRITE_UUID = "00008efa-0000-1000-8000-00805f9b34fb"
NOTIFY_UUID = "00009cf1-0000-1000-8000-00805f9b34fb"
CONNECT_TIMEOUT = 25
CAPACITY_TIMEOUT = 2
SUBSCRIBE_TIMEOUT = 5
WRITE_TIMEOUT = 5
CONTROL_WAIT_TIMEOUT = 15
CONTROL_STATUS_MAX_AGE = 2
POWER_TRANSITION_TIMEOUT = 15
RESPONSE_TIMEOUT = 10
# Settings reported by events which a recall may change.
RECALLED_FIELDS = (
    "is_on",
    "is_mute",
    "volume",
    "headphone_gain",
    "input_type",
    "output_type",
    "step",
    "mode",
    "volume_memory_mode",
)
# These setters are followed by an unsolicited message 1.3-1.8 s later: the full
# status, and the PEQ state. The contents are not used.
FOLLOW_UP_EVENTS = {
    CMD_STEP: CMD_STATUS,
    CMD_PEQ_SLOT: CMD_PEQ_STATE,
    CMD_PEQ_PROFILE: CMD_PEQ_STATE,
}
FOLLOW_UP_TIMEOUT = 3
# A scene is applied in steps, and was reported for up to 3.7 s after the reply.
# Every other recall was recorded with this pause, and reported within 0.9 s.
SCENE_SETTLE = 4.5
RECALL_SETTLE = 1.5
UNSUBSCRIBE_TIMEOUT = 5
DISCONNECT_TIMEOUT = 10
# The device needed about 11 s to answer a new connection after an aptX change.
BLUETOOTH_RESTART_DELAY = 15
# Delays between attempts to reconnect or to release a failed connection.
BACKOFF = (5, 15, 30, 60, 120, 300)


# Consecutive unanswered PEQ queries after which they stop until a reload, because
# each of them costs the connection.
PEQ_ATTEMPTS = 3
# How long a control waits for a PEQ reply which it does not need. Recorded replies
# took up to 1.2 seconds.
PEQ_HANDOVER = 2


def queries_peq(peq: PeqTracker, status: DeviceStatus) -> bool:
    """Whether the PEQ can be queried in the reported state."""
    return peq.failures < PEQ_ATTEMPTS and answers_peq(status)


class CommunicationError(Exception):
    """A sanitised transaction failure with independent cleanup information."""

    def __init__(self, message: str | ErrorText, stage: str, reason: str) -> None:
        """Take the key of a text that shows the code, or a complete text."""
        super().__init__(message, stage, reason)
        self.message = (
            ErrorText(message, {"code": f"{stage}/{reason}"})
            if isinstance(message, str)
            else message
        )
        self.stage = stage
        self.reason = reason
        self.cleanup_failed = False
        self.cleanup_resolved: bool | None = None

    def __str__(self) -> str:
        description = str(self.message)
        if "code" not in self.message.values:
            # Logs always need it.
            description += f" ({self.stage}/{self.reason})"
        if self.cleanup_failed:
            description += f"; cleanup failed (resolved={self.cleanup_resolved})"
        return description


class DeviceUnavailable(CommunicationError):
    """The selected device has no connectable advertisement."""


class ControlRejected(CommunicationError):
    """A pre-transmission decision which does not imply a failed connection."""

    def __init__(
        self,
        message: str | ErrorText,
        stage: str,
        reason: str,
        *,
        status: DeviceStatus | None = None,
    ) -> None:
        super().__init__(message, stage, reason)
        self.status = status


class IncompatibleDevice(CommunicationError):
    """The selected device lacks the verified GATT layout or model."""


@dataclass(frozen=True)
class Recall:
    """Use the path for a level that is unknown until the change was made."""

    # Checks the result before unmuting; None changes without a temporary mute.
    unmute_policy: Callable[[DeviceStatus], None] | None


@dataclass(frozen=True)
class EditPlan:
    """Change the active PEQ slot or the profiles, which only a query can confirm."""

    command: int
    # Shown at the time of the request. Decides whether the PEQ can be queried.
    context: DeviceStatus
    # Checks the present state, and returns the result and the commands.
    policy: Callable[[DeviceStatus, PeqState], tuple[PeqState, list[Request]]]


def _consume_result(task: asyncio.Future[Any]) -> None:
    """Consume late backend failures without logging private diagnostics."""
    if not task.cancelled():
        task.exception()


class _Transaction:
    """Own one connection, including a client whose connect attempt failed."""

    def __init__(self, purpose: Purpose) -> None:
        self.number = next(_TRANSACTION_IDS)
        self.purpose = purpose
        self.cleanup_warned = False
        self.client: BleakClient | None = None
        self.notify: BleakGATTCharacteristic | None = None
        self.pending: asyncio.Future[Any] | None = None
        self.unsubscribe = True
        self.active = True
        self.connected = False
        self.cleanup_timer: asyncio.TimerHandle | None = None
        self.cleanup_stop: Callable[[], None] | None = None
        self.cleanup_attempts = 0
        self.cleanup_waiter: asyncio.Future[None] | None = None

    @property
    def resolved(self) -> bool:
        """A late connection or operation must settle before another transaction."""
        return self.client is None and (self.pending is None or self.pending.done())

    async def _step[T](
        self,
        stage: str,
        operation: Awaitable[T],
        timeout: float,
        disconnected: asyncio.Future[None] | None = None,
    ) -> T:
        """Bound an operation even when the backend delays cancellation."""
        start = asyncio.get_running_loop().time()
        outcome = "completed"
        _LOGGER.debug("Transaction %d: %s started", self.number, stage)
        task = asyncio.ensure_future(operation)
        self.pending = task
        task.add_done_callback(_consume_result)
        try:
            wait_for = (task, disconnected) if disconnected is not None else (task,)
            await asyncio.wait(
                wait_for, timeout=timeout, return_when=asyncio.FIRST_COMPLETED
            )
            if disconnected is not None and disconnected.done():
                raise CommunicationError("device_disconnected", stage, "disconnected")
            if not task.done():
                raise CommunicationError("transaction_failed", stage, "deadline")
            if task.cancelled():
                raise CommunicationError(
                    "operation_cancelled", stage, "backend_cancelled"
                )
            return task.result()
        except asyncio.CancelledError:
            outcome = "caller_cancelled"
            raise
        except CommunicationError as error:
            outcome = error.reason
            raise
        except Exception as error:
            if isinstance(error, BleakOutOfConnectionSlotsError):
                outcome = "connection_slots"
            elif isinstance(error, TimeoutError):
                outcome = "backend_timeout"
            else:
                outcome = "backend_failure"
            raise CommunicationError("transaction_failed", stage, outcome) from None
        finally:
            if not task.done():
                task.cancel()
            if task.done():
                self.pending = None
            _LOGGER.debug(
                "Transaction %d: %s outcome=%s elapsed=%.3fs",
                self.number,
                stage,
                outcome,
                asyncio.get_running_loop().time() - start,
            )

    async def _settle_pending(self, timeout: float) -> bool:
        """Wait for a cancelled backend operation before attempting teardown."""
        if self.pending is None:
            return True
        await asyncio.wait((self.pending,), timeout=timeout)
        if not self.pending.done():
            _LOGGER.debug(
                "Transaction %d: pending operation remains unresolved", self.number
            )
            return False
        _LOGGER.debug("Transaction %d: pending operation settled", self.number)
        self.pending = None
        return True

    def _resolve(self, hass: HomeAssistant, address: str) -> BLEDevice:
        device = bluetooth.async_ble_device_from_address(
            hass, address, connectable=True
        )
        if device is None:
            # Keep the entry ID canonical even if a scanner reports a different
            # case for the same address in Home Assistant's discovery cache.
            for info in bluetooth.async_discovered_service_info(hass, connectable=True):
                if info.address.upper() == address and info.address != address:
                    device = bluetooth.async_ble_device_from_address(
                        hass, info.address, connectable=True
                    )
                    if device is not None:
                        break
        if device is None:
            raise DeviceUnavailable(
                "device_unavailable", "resolution", "no_connectable_device"
            )
        if device.address.upper() != address:
            raise DeviceUnavailable(
                "device_unavailable", "resolution", "identity_mismatch"
            )
        return device

    async def open(
        self,
        hass: HomeAssistant,
        address: str,
        on_disconnect: Callable[[BleakClient], None],
        on_notification: Callable[[BleakGATTCharacteristic, bytearray], None],
        disconnected: asyncio.Future[None],
    ) -> tuple[BleakClient, BleakGATTCharacteristic]:
        """Establish, validate and subscribe through the shared Bluetooth path."""
        transaction = self
        stage = "resolution"

        # Resolve the current Bleak class at runtime: Home Assistant wraps it to
        # route connections through the selected local adapter or remote proxy.
        base: Any = local_adapter.client_class(hass, bleak.BleakClient, SERVICE_UUID)

        class TrackedClient(base):  # type: ignore[misc]
            def __init__(self, *args: Any, **kwargs: Any) -> None:
                super().__init__(*args, **kwargs)
                transaction.client = self

        async def connect() -> BleakClient:
            self.client = await establish_connection(
                TrackedClient,
                device,
                "TOPPING Control",
                disconnected_callback=on_disconnect,
                use_services_cache=False,
                pair=False,
            )
            return self.client

        try:
            device = self._resolve(hass, address)
            _LOGGER.debug("Transaction %d: connectable device resolved", self.number)
            stage = "connect"
            client = await self._step(stage, connect(), CONNECT_TIMEOUT)
            self.connected = True
            if not client.is_connected:
                raise CommunicationError("device_disconnected", stage, "disconnected")
            if client.address.upper() != address:
                raise DeviceUnavailable(
                    "wrong_device",
                    stage,
                    "identity_mismatch",
                )
            stage = "gatt"
            service = client.services.get_service(SERVICE_UUID)
            if service is None:
                raise IncompatibleDevice("missing_service", stage, "missing_service")
            _LOGGER.debug("Transaction %d: expected service present", self.number)
            writes = [
                char for char in service.characteristics if char.uuid == WRITE_UUID
            ]
            notifications = [
                char for char in service.characteristics if char.uuid == NOTIFY_UUID
            ]
            _LOGGER.debug(
                "Transaction %d: GATT write_matches=%d notify_matches=%d",
                self.number,
                len(writes),
                len(notifications),
            )
            if len(writes) != 1 or len(notifications) != 1:
                raise IncompatibleDevice(
                    "ambiguous_characteristics",
                    stage,
                    "characteristic_count",
                )
            write, notify = writes[0], notifications[0]
            write_supported = "write-without-response" in write.properties
            notify_supported = "notify" in notify.properties
            _LOGGER.debug(
                "Transaction %d: GATT write_supported=%s notify_supported=%s",
                self.number,
                write_supported,
                notify_supported,
            )
            if not write_supported or not notify_supported:
                raise IncompatibleDevice(
                    "characteristic_properties",
                    stage,
                    "characteristic_properties",
                )
            request = build_request(CMD_STATUS, 1, {})

            stage = "capacity"
            initial_capacity: int | None = None
            capacity: int | None = None

            async def wait_for_capacity() -> None:
                nonlocal initial_capacity, capacity
                while True:
                    capacity = write.max_write_without_response_size
                    if initial_capacity is None:
                        initial_capacity = capacity
                    if capacity >= len(request):
                        return
                    await asyncio.sleep(0.1)

            try:
                await self._step(
                    stage, wait_for_capacity(), CAPACITY_TIMEOUT, disconnected
                )
            except CommunicationError as error:
                if error.reason in ("deadline", "backend_timeout"):
                    raise IncompatibleDevice(
                        "write_capacity", stage, "insufficient_capacity"
                    ) from None
                raise
            finally:
                _LOGGER.debug(
                    "Transaction %d: write capacity initial=%s final=%s required=%d",
                    self.number,
                    initial_capacity
                    if type(initial_capacity) is int and 0 <= initial_capacity <= 65535
                    else None,
                    capacity
                    if type(capacity) is int and 0 <= capacity <= 65535
                    else None,
                    len(request),
                )

            # Track even a partially successful subscription for cleanup.
            self.notify = notify
            stage = "subscribe"
            await self._step(
                stage,
                client.start_notify(notify, on_notification),
                SUBSCRIBE_TIMEOUT,
                disconnected,
            )

            return client, write
        except CommunicationError:
            raise
        except Exception:
            raise CommunicationError(
                "transaction_failed", stage, "backend_failure"
            ) from None

    async def cleanup(self) -> bool:
        """Report cleanup independently of retrieval and caller cancellation."""
        started = asyncio.get_running_loop().time()
        try:
            cleaned = await self._cleanup()
        except Exception:
            cleaned = False
            _LOGGER.debug("Transaction %d: unexpected cleanup failure", self.number)
        resolved = self.resolved
        _LOGGER.debug(
            "Transaction %d: cleanup success=%s resolved=%s elapsed=%.3fs",
            self.number,
            cleaned,
            resolved,
            asyncio.get_running_loop().time() - started,
        )
        if not resolved and not self.cleanup_warned:
            self.cleanup_warned = True
            _LOGGER.warning(
                "Transaction %d: Bluetooth connection cleanup remains unresolved",
                self.number,
            )
        elif resolved and self.cleanup_warned:
            self.cleanup_warned = False
            _LOGGER.info(
                "Transaction %d: previously unresolved connection released", self.number
            )
        return cleaned

    async def _cleanup(self) -> bool:
        """Release resources and retain the client if disconnection is unresolved."""
        loop = asyncio.get_running_loop()
        deadline = loop.time() + UNSUBSCRIBE_TIMEOUT + DISCONNECT_TIMEOUT

        def remaining() -> float:
            return max(0, deadline - loop.time())

        if not await self._settle_pending(min(DISCONNECT_TIMEOUT, remaining())):
            return False
        client = self.client
        if client is None:
            return True
        subscribed = self.notify
        notified = True
        if subscribed is not None:
            try:
                if client.is_connected and self.unsubscribe:
                    await self._step(
                        "unsubscribe",
                        client.stop_notify(subscribed),
                        min(UNSUBSCRIBE_TIMEOUT, remaining()),
                    )
            except Exception:
                notified = False
                _LOGGER.debug(
                    "Transaction %d: notification cleanup failed", self.number
                )
            else:
                self.notify = None
                _LOGGER.debug(
                    "Transaction %d: notification cleanup resolved", self.number
                )
        if not await self._settle_pending(remaining()):
            return False
        # Read before the attempt, after which a proxy's client always reports this.
        ended = not client.is_connected
        try:
            await self._step(
                "disconnect", client.disconnect(), min(DISCONNECT_TIMEOUT, remaining())
            )
            if client.is_connected:
                _LOGGER.debug(
                    "Transaction %d: client still connected after disconnect",
                    self.number,
                )
                return False
        except Exception as error:
            _LOGGER.debug("Transaction %d: disconnect failed", self.number)
            if (
                not ended
                or client.is_connected
                or not isinstance(error, CommunicationError)
                or error.reason != "backend_failure"
            ):
                return False
            # Home Assistant has lost the proxy, so no attempt can reach it. A timeout
            # is different: the proxy is still known, and may hold the connection.
            _LOGGER.debug(
                "Transaction %d: the connection had already ended", self.number
            )
        self.client = None
        self.notify = None
        return notified


_TRANSACTIONS: HassKey[dict[str, _Transaction]] = HassKey(
    "topping_control_transactions"
)


def _cancel_cleanup_retry(transaction: _Transaction) -> None:
    if transaction.cleanup_timer is not None:
        transaction.cleanup_timer.cancel()
        transaction.cleanup_timer = None
    if transaction.cleanup_stop is not None:
        transaction.cleanup_stop()
        transaction.cleanup_stop = None


def _forget(transactions: dict[str, _Transaction], address: str) -> None:
    _cancel_cleanup_retry(transactions.pop(address))


def _schedule_cleanup_retry(
    hass: HomeAssistant, address: str, transaction: _Transaction
) -> None:
    """Retain a cleanup-only owner after the associated entry has stopped."""
    if transaction.cleanup_timer is not None or hass.is_stopping:
        return
    delay = BACKOFF[transaction.cleanup_attempts]
    transaction.cleanup_attempts = min(
        transaction.cleanup_attempts + 1, len(BACKOFF) - 1
    )

    async def on_stop(_: Event) -> None:
        transaction.cleanup_stop = None
        _cancel_cleanup_retry(transaction)
        if hass.data.get(_TRANSACTIONS, {}).get(address) is transaction:
            if transaction.cleanup_waiter is not None:
                await asyncio.shield(transaction.cleanup_waiter)
            if hass.data.get(_TRANSACTIONS, {}).get(address) is transaction:
                await async_retry_cleanup(hass, address)

    async def retry_owner() -> None:
        if hass.data.get(_TRANSACTIONS, {}).get(address) is transaction:
            await async_retry_cleanup(hass, address)

    @callback
    def retry() -> None:
        transaction.cleanup_timer = None
        if (
            hass.data.get(_TRANSACTIONS, {}).get(address) is transaction
            and not hass.is_stopping
        ):
            hass.async_create_background_task(
                retry_owner(), "TOPPING Control connection cleanup"
            )

    if transaction.cleanup_stop is None:
        transaction.cleanup_stop = hass.bus.async_listen_once(
            EVENT_HOMEASSISTANT_STOP, on_stop
        )
    transaction.cleanup_timer = hass.loop.call_later(delay, retry)


async def _finish(transaction: _Transaction) -> bool:
    """Complete bounded cleanup even if the caller is cancelled again."""
    cleanup = asyncio.create_task(transaction.cleanup())
    cancelled = False
    while not cleanup.done():
        try:
            await asyncio.shield(cleanup)
        except asyncio.CancelledError:
            cancelled = True
    if cancelled:
        raise asyncio.CancelledError
    return cleanup.result()


async def _claim(hass: HomeAssistant, address: str, transaction: _Transaction) -> None:
    """Exclude competing owners, including clients awaiting late cleanup."""
    address = address.upper()
    transactions = hass.data.setdefault(_TRANSACTIONS, {})
    while (
        previous := transactions.get(address)
    ) is not None and previous.cleanup_waiter is not None:
        # A cleanup-only retry may have started just before a resumed entry.
        # Await its bounded attempt, then recheck ownership before connecting.
        await asyncio.shield(previous.cleanup_waiter)
    if (previous := transactions.get(address)) is not None:
        if previous.active:
            _LOGGER.debug(
                "Transaction %d: new retrieval blocked by active transaction",
                previous.number,
            )
            raise CommunicationError(
                "active_transaction", "resolution", "active_transaction"
            )
        previous.active = True
        _LOGGER.debug("Transaction %d: retrying previous cleanup", previous.number)
        try:
            if not await _finish(previous):
                error = CommunicationError(
                    "previous_cleanup_failed", "cleanup", "previous_cleanup"
                )
                error.cleanup_failed = True
                error.cleanup_resolved = previous.resolved
                raise error
        finally:
            previous.active = False
            if previous.resolved:
                _forget(transactions, address)

    transactions[address] = transaction


async def async_retry_cleanup(hass: HomeAssistant, address: str) -> bool:
    """Retry unresolved cleanup during unload without creating a connection."""
    transactions = hass.data.get(_TRANSACTIONS, {})
    if (transaction := transactions.get(address.upper())) is None:
        return True
    if transaction.active:
        _LOGGER.debug(
            "Transaction %d: cleanup retry blocked by active transaction",
            transaction.number,
        )
        if transaction.cleanup_stop is not None:
            _schedule_cleanup_retry(hass, address.upper(), transaction)
        return False
    _LOGGER.debug(
        "Transaction %d: retrying cleanup during teardown", transaction.number
    )
    transaction.active = True
    waiter = transaction.cleanup_waiter = asyncio.get_running_loop().create_future()
    try:
        return await _finish(transaction)
    finally:
        transaction.active = False
        transaction.cleanup_waiter = None
        waiter.set_result(None)
        if transaction.resolved:
            _forget(transactions, address.upper())
        else:
            _schedule_cleanup_retry(hass, address.upper(), transaction)


# None is the result of a PEQ query which was given up for a control.
type _Result = DeviceStatus | CommandAcknowledgement | PeqReply | None


class PersistentSession(_Transaction):
    """One validated subscription, accepting at most one outstanding response."""

    def __init__(
        self,
        on_event: Callable[[StatusEvent], None],
        on_lost: Callable[[], None],
        *,
        on_unrecognised: Callable[[UnrecognisedEvent], None] | None = None,
    ) -> None:
        super().__init__("persistent")
        self._loop = asyncio.get_running_loop()
        self.lost: asyncio.Future[None] = self._loop.create_future()
        self.failure: CommunicationError | None = None
        self._on_event = on_event
        self._on_lost = on_lost
        self._on_unrecognised = on_unrecognised
        self._decoder = PersistentDecoder()
        self._partial_timer: asyncio.TimerHandle | None = None
        self._partial_done: asyncio.Future[None] | None = None
        self._response: asyncio.Future[_Result] | None = None
        self._next_session_id = 1
        self._session_id = 1
        self._command = CMD_STATUS
        self._arguments: Mapping[str, object] | None = None
        self._control_events: list[StatusEvent | UnrecognisedEvent] | None = None
        self._request_active = False
        self._request_generation = 0
        # Ignore everything except the reply to an outstanding request.
        self.single_read = False
        self._write: BleakGATTCharacteristic | None = None
        self._accepting = True
        # Receives every PEQ message. Without it, the PEQ is not queried either.
        self.peq: PeqTracker | None = None
        # When the filters were last read on this connection.
        self._peq_read_at: float | None = None
        # Receives the input levels, and decides whether they are wanted.
        self.levels: InputLevelHub | None = None
        # Answers to the device are written between the requests, never during one.
        self._write_lock = asyncio.Lock()
        self._answer: asyncio.Task[None] | None = None

    def track_peq(self, peq: PeqTracker) -> None:
        """Report to a tracker, and recognise late replies to its earlier queries."""
        self.peq = peq
        self._decoder.abandoned = peq.abandoned

    def invalidate(self, reason: str) -> None:
        """End the session for a reason outside the current operation."""
        self._fail(CommunicationError("session_ended", "session", reason))

    def _fail(self, failure: CommunicationError) -> None:
        """Fence callbacks and pending requests before starting cleanup."""
        if not self._accepting:
            return
        self._accepting = False
        self.connected = False
        if self._partial_timer is not None:
            self._partial_timer.cancel()
            self._partial_timer = None
        if self._partial_done is not None:
            self._partial_done.cancel()
            self._partial_done = None
        if self._answer is not None:
            self._answer.cancel()
        self.failure = failure
        self.lost.set_result(None)
        self._on_lost()

    @property
    def reception(self) -> str:
        """Summarise the received framing without payload contents."""
        return self._decoder.reception

    @property
    def awaiting_response(self) -> bool:
        """Whether the outstanding request has not been answered yet."""
        return self._response is not None and not self._response.done()

    @property
    def awaiting_status(self) -> bool:
        """Whether a full status is still to come."""
        return self.awaiting_response and self._command == CMD_STATUS

    def check_live(self) -> None:
        """Reject a request or result from an invalidated session."""
        if self.failure is not None:
            raise self.failure
        if self.client is not None and not self.client.is_connected:
            self.invalidate("disconnected")
            assert self.failure is not None
            raise self.failure

    def _on_disconnect(self, _: BleakClient) -> None:
        if self.connected:
            self.invalidate("disconnected")

    def _response_timeout(self) -> CommunicationError:
        return CommunicationError(
            "response_timeout",
            "response",
            self._decoder.incomplete(self._request_generation),
        )

    def _on_notification(self, _: BleakGATTCharacteristic, data: bytearray) -> None:
        if not self._accepting or (self.single_read and not self.awaiting_response):
            return
        try:
            generation = self._decoder.assembly_generation
            self._decoder.live = self.levels is not None and self.levels.wanted
            received = self._decoder.feed_messages(
                data,
                session_id=self._session_id,
                command=self._command,
                arguments=self._arguments,
                strict=self._control_events is not None,
            )
            # They are no event and no reply, so nothing below may see them.
            live = [msg for msg in received if isinstance(msg, (InputLevel, KeepAlive))]
            messages = [
                msg for msg in received if not isinstance(msg, (InputLevel, KeepAlive))
            ]
            statuses = [
                msg
                for msg in messages
                if not isinstance(msg, (StatusEvent, UnrecognisedEvent))
            ]
            response = self._response
            if statuses and (len(statuses) != 1 or response is None or response.done()):
                raise ProtocolError("unexpected_status", "Uncorrelated status response")
            if (
                statuses
                and isinstance(statuses[0], DeviceStatus)
                and statuses[0].raw["device_name"] != "DX5 II"
            ):
                raise IncompatibleDevice(
                    "unexpected_model", "response", "model_mismatch"
                )
            if self._partial_timer is not None and (
                not self._decoder.has_partial
                or generation != self._decoder.assembly_generation
            ):
                self._partial_timer.cancel()
                self._partial_timer = None
                assert self._partial_done is not None
                self._partial_done.set_result(None)
                self._partial_done = None
            if self._decoder.has_partial and self._partial_timer is None:
                self._partial_done = self._loop.create_future()
                self._partial_timer = self._loop.call_later(
                    RESPONSE_TIMEOUT, lambda: self._fail(self._response_timeout())
                )
            if self._control_events is not None:
                self._control_events.extend(
                    message
                    for message in messages
                    if isinstance(message, (StatusEvent, UnrecognisedEvent))
                )
                if len(self._control_events) > 128:
                    raise ProtocolError(
                        "event_limit", "Excessive state events during control"
                    )
            # A routing switch anywhere in this batch fences coupled volume updates
            # before dispatching independent events in their received order.
            for message in messages:
                if isinstance(message, StatusEvent) and message.field in ROUTING_FIELDS:
                    self._on_event(message)
            for message in messages:
                if isinstance(message, StatusEvent):
                    if message.field == "peq_index" and self.peq is not None:
                        self.peq.notice_slot(message.value)
                    if message.field not in ROUTING_FIELDS:
                        self._on_event(message)
                elif isinstance(message, UnrecognisedEvent):
                    if message.command == CMD_PEQ_STATE and self.peq is not None:
                        self.peq.notice(message.peq)
                    if self._on_unrecognised is not None:
                        self._on_unrecognised(message)
                else:
                    assert response is not None
                    response.set_result(message)
        except ProtocolError as error:
            self._fail(CommunicationError("invalid_response", "response", error.reason))
        except IncompatibleDevice as error:
            self._fail(error)
        else:
            self._handle_live(live)

    def _handle_live(self, messages: list[LiveMessage]) -> None:
        """Hand on the input levels, and answer the device to keep them coming."""
        if self.levels is None:
            return
        for message in messages:
            if isinstance(message, InputLevel):
                self.levels.receive(message)
            elif (
                self.levels.answers
                and self._accepting
                and (self._answer is None or self._answer.done())
            ):
                self._answer = self._loop.create_task(self._send_answer(message))

    async def _send_answer(self, message: KeepAlive) -> None:
        """Ask for more input levels. This changes no setting, and may be skipped."""
        client, write, levels = self.client, self._write, self.levels
        assert client is not None and write is not None and levels is not None
        try:
            answer = build_keepalive_answer(message)
            async with asyncio.timeout(WRITE_TIMEOUT), self._write_lock:
                if (
                    self._accepting
                    and levels.answers
                    and write.max_write_without_response_size >= len(answer)
                ):
                    await client.write_gatt_char(write, answer, response=False)
        except Exception:
            # A lost connection is noticed elsewhere, and losing an answer is harmless.
            _LOGGER.debug("Transaction %d: answer skipped", self.number)

    @property
    def resolved(self) -> bool:
        return super().resolved and (self._answer is None or self._answer.done())

    async def _settle_pending(self, timeout: float) -> bool:
        """Also wait for an answer that is still being written."""
        started = self._loop.time()
        if self._answer is not None and not self._answer.done():
            self._answer.cancel()
            await asyncio.wait((self._answer,), timeout=timeout)
            if not self._answer.done():
                return False
        return await super()._settle_pending(
            max(0, timeout - (self._loop.time() - started))
        )

    async def connect(self, hass: HomeAssistant, address: str) -> None:
        """Validate the GATT route before any application request."""
        _, self._write = await self.open(
            hass, address, self._on_disconnect, self._on_notification, self.lost
        )
        self.check_live()

    async def read_status(self) -> DeviceStatus:
        """Retrieve a complete status correlated to this request."""
        status = await self._exchange(CMD_STATUS, {})
        assert isinstance(status, DeviceStatus)
        return status

    async def read_peq(self, *, required: bool = False) -> bool:
        """Query the PEQ slot, gain and filters, which the status does not hold.

        Returns whether the device answered, or False if a control had to go first.
        A required query is sent even then, but is not waited for much longer.
        """
        assert self.peq is not None
        if self.peq.control_waiting.is_set() and not required:
            return False
        self.peq.query()
        handover = self._loop.create_task(self._hand_over(self.peq.control_waiting))
        try:
            reply = await self._exchange(CMD_PEQ_STATE, {})
        except asyncio.CancelledError:
            self.peq.abandoned.add(self._session_id)
            raise
        except CommunicationError as error:
            self.peq.abandoned.add(self._session_id)
            if error.reason != "manual_reconnect":
                self.peq.failed()
                if self.peq.failures >= PEQ_ATTEMPTS:
                    self.peq.forget_names()
            raise
        finally:
            handover.cancel()
        if reply is None:
            return False
        assert isinstance(reply, PeqReply)
        self.peq.answer(reply.state)
        self._peq_read_at = self._loop.time()
        return True

    @property
    def peq_recent(self) -> bool:
        """Whether the filters were just read on this connection, and still hold."""
        return (
            self.peq is not None
            and not self.peq.stale
            and self.peq.shown is not None
            and self._peq_read_at is not None
            and self._loop.time() - self._peq_read_at <= CONTROL_STATUS_MAX_AGE
        )

    async def read_peq_for_control(self) -> None:
        """Query the PEQ before a control whose checks need it."""
        if not await self.read_peq():
            # Only a mute or standby request can overtake a control in progress.
            raise ControlRejected("mute_or_standby_requested", "control", "not_ready")

    async def _hand_over(self, control_waiting: asyncio.Event) -> None:
        """Stop waiting for an unanswered PEQ query when a control needs the link."""
        await control_waiting.wait()
        await asyncio.sleep(PEQ_HANDOVER)
        while self._partial_done is not None:
            # The reply may be arriving. An incomplete one ends the session.
            await asyncio.wait(
                (self._partial_done, self.lost), return_when=asyncio.FIRST_COMPLETED
            )
        if self._command == CMD_PEQ_STATE and self.awaiting_response:
            assert self._response is not None
            self._decoder.abandoned.add(self._session_id)
            self._response.set_result(None)

    async def _read_recalled_peq(self, status: DeviceStatus, *, recalls: bool) -> None:
        """Read the PEQ after a control, if its slot may have changed.

        A recall is not reported, and an event may stem from the time before it.
        """
        if (
            self.peq is not None
            and (recalls or self.peq.stale)
            and queries_peq(self.peq, status)
        ):
            await self.read_peq()

    async def set_control(
        self,
        command: int,
        value: int,
        authorised: Callable[[], bool],
        policy: Callable[[DeviceStatus], None],
        submitted: Callable[[DeviceStatus], None],
        *,
        baseline: DeviceStatus | None = None,
        baseline_verified: bool = True,
        verify_on_session: bool = False,
        on_acknowledged: Callable[[DeviceStatus], None] | None = None,
        resolve: Callable[[], int] | None = None,
        read_peq: bool = False,
    ) -> DeviceStatus:
        """Perform one absolute command on a validated connection.

        A resolver may replace the value once, after the preliminary status and
        before the policy check.
        """
        # Validate before reading or writing anything on behalf of this request.
        field = CONTROL_ARGUMENTS[command][0]
        arguments = {field: value}
        build_request(command, 1, arguments)
        async with self._controlling(command):
            if read_peq:
                # Before the status, which must be recent when the command is written.
                await self.read_peq_for_control()
            before = await self.read_status() if baseline is None else baseline
            fresh_status = before if baseline is None else None
            prepared_at = self._loop.time()
            self._check_control_events(before)
            if resolve is not None:
                value = resolve()
                arguments = {field: value}
                build_request(command, 1, arguments)

            def check_before_write() -> None:
                self._check_before_write(
                    command,
                    before,
                    None if command == CMD_MUTE and value == 1 else prepared_at,
                    authorised,
                    policy,
                    fresh_status,
                )

            check_before_write()
            if (baseline is None or baseline_verified) and before.raw.get(
                field
            ) == value:
                return before

            def mark_submitted() -> None:
                assert self._control_events is not None
                self._control_events.clear()
                submitted(before)

            result = await self._exchange(
                command, arguments, check_before_write, mark_submitted
            )
            assert isinstance(result, CommandAcknowledgement)
            expected = project_control(before, command, value)
            if command in ROUTING_COMMANDS and (
                result.volume != before.raw["volume"]
                or result.step != before.raw["step"]
            ):
                raise ProtocolError(
                    "state_mismatch", "Routing acknowledgement changed volume or step"
                )
            self._check_control_events(expected, command=command)
            if command == CMD_APTX:
                # The device restarts its Bluetooth without closing this link, so
                # only a new connection can confirm the change. It would not answer
                # an unsubscription either, which the disconnection makes redundant.
                self.unsubscribe = False
                self.invalidate("bluetooth_restart")
                return expected
            if command == CMD_MUTE and not verify_on_session:
                # Persistent mode reconciles full status in the background after ack.
                return expected
            if on_acknowledged is not None:
                on_acknowledged(expected)
            if command == CMD_POWER:
                try:
                    async with asyncio.timeout(POWER_TRANSITION_TIMEOUT):
                        while True:
                            after = await self.read_status()
                            reached = after.raw["is_on"] == value
                            if reached and (value == 0 or after.raw["is_mute"] == 0):
                                break
                            # A wake from muted standby also clears mute, which
                            # the status may report slightly later.
                            power = value if reached else before.raw["is_on"]
                            assert type(power) is int
                            verify_control(before, after, command, power)
                            self._check_control_events(expected)
                            await asyncio.sleep(0.25)
                except TimeoutError:
                    self.invalidate("transition_timeout")
                    raise CommunicationError(
                        "transition_not_confirmed",
                        "control",
                        "transition_timeout",
                    ) from None
            else:
                if command in FOLLOW_UP_EVENTS:
                    # Otherwise it would arrive during, and fail, the next command.
                    # In fresh mode the device continues a message cut off by the
                    # disconnection on the next connection.
                    await self._await_follow_up(FOLLOW_UP_EVENTS[command])
                if recalls := recalls_peq(before, command):
                    # Recorded: a recall takes effect some time after its reply.
                    await asyncio.sleep(RECALL_SETTLE)
                    self.check_live()
                if recalls or command == CMD_PEQ_SLOT:
                    await self._read_recalled_peq(before, recalls=recalls)
                after = await self.read_status()
            verify_control(before, after, command, value)
            # The reply is the only confirmation of a PEQ setting.
            confirmed = (
                project_control(after, command, value)
                if command in PEQ_COMMANDS
                else after
            )
            self._check_control_events(confirmed, command=command)
            return after

    async def recall(
        self,
        command: int,
        value: int,
        authorised: Callable[[], bool],
        policy: Callable[[DeviceStatus], None],
        submitted: Callable[[DeviceStatus], None],
        unmute_policy: Callable[[DeviceStatus], None] | None,
        *,
        read_peq: bool = False,
    ) -> DeviceStatus:
        """Perform one command whose resulting level is only known afterwards.

        With an unmute policy the device is muted first, and unmuted again only if
        the policy accepts the reported result. Every other end leaves it muted.
        """
        arguments = (
            {} if command in ACTION_COMMANDS else {CONTROL_ARGUMENTS[command][0]: value}
        )
        build_request(command, 1, arguments)
        async with self._controlling(command):
            if read_peq:
                await self.read_peq_for_control()
            before = await self.read_status()
            self._check_control_events(before)
            if arguments and before.raw.get(CONTROL_ARGUMENTS[command][0]) == value:
                return before

            async def write(
                cmd: int,
                data: Mapping[str, object],
                current: DeviceStatus,
                check: Callable[[DeviceStatus], None],
            ) -> CommandAcknowledgement:
                """Send one step, based on a status that was read just before it."""
                read_at = self._loop.time()

                def mark_submitted() -> None:
                    assert self._control_events is not None
                    self._control_events.clear()
                    if data != {"is_mute": 0}:
                        # Unmuting recalls nothing, so what was read since then holds.
                        submitted(before)

                result = await self._exchange(
                    cmd,
                    data,
                    lambda: self._check_before_write(
                        cmd, current, read_at, authorised, check, current
                    ),
                    mark_submitted,
                )
                assert isinstance(result, CommandAcknowledgement)
                return result

            async def set_mute(
                mute: int, current: DeviceStatus, check: Callable[[DeviceStatus], None]
            ) -> DeviceStatus:
                await write(CMD_MUTE, {"is_mute": mute}, current, check)
                status = await self.read_status()
                verify_control(current, status, CMD_MUTE, mute)
                self._check_control_events(status, command=CMD_MUTE)
                return status

            current = before
            if unmute_policy is not None:
                current = await set_mute(1, before, policy)
                # The policy accepted the state before this mute.
                reply = await write(command, arguments, current, lambda _: None)
            else:
                reply = await write(command, arguments, current, policy)
            await asyncio.sleep(
                SCENE_SETTLE if command in SCENE_COMMANDS else RECALL_SETTLE
            )
            self.check_live()
            await self._read_recalled_peq(current, recalls=recalls_peq(before, command))
            assert self._control_events is not None
            settled = len(self._control_events)
            after = await self.read_status()
            verify_recall(current, after, command, value)
            if command in ROUTING_COMMANDS and (
                (reply.volume, reply.step) != (after.raw["volume"], after.raw["step"])
            ):
                raise ProtocolError(
                    "state_mismatch", "The recalled volume changed after the reply"
                )
            if any(
                isinstance(event, UnrecognisedEvent) and event.command == CMD_BALANCE
                for event in self._control_events[settled:]
            ):
                # It may be newer than the status, and counts against the limit.
                raise ProtocolError(
                    "state_mismatch", "The balance changed during control"
                )
            self._check_recall_events(after)
            if unmute_policy is not None:
                after = await set_mute(0, after, unmute_policy)
            return after

    async def edit_peq(
        self,
        plan: EditPlan,
        authorised: Callable[[], bool],
        submitted: Callable[[DeviceStatus], None],
        *,
        baseline: DeviceStatus | None = None,
    ) -> DeviceStatus:
        """Make one change of the PEQ, and compare the whole result with the plan."""
        peq = self.peq
        assert peq is not None
        profiles = plan.command in PROFILE_COMMANDS

        def compared(state: PeqState) -> tuple[object, ...]:
            return state.contents if profiles else state.settings

        async with self._controlling(plan.command):
            reads_peq = profiles or not self.peq_recent
            if reads_peq:
                if not queries_peq(peq, plan.context):
                    raise ControlRejected(
                        ErrorText("peq_unknown"), "control", "not_ready"
                    )
                baseline = None
            if reads_peq and not profiles:
                # Before the status, which must be recent when the command is written.
                await self.read_peq_for_control()
            before = await self.read_status() if baseline is None else baseline
            prepared_at = self._loop.time()
            if profiles:
                # Last, because the next free slot must not be taken in between.
                await self.read_peq_for_control()
                if self._loop.time() - prepared_at > CONTROL_STATUS_MAX_AGE / 2:
                    # A slow answer must not use up the time the status is valid.
                    before = await self.read_status()
                    prepared_at = self._loop.time()
            fresh_status = before if baseline is None else None
            self._check_control_events(before)
            present = peq.shown
            planned: tuple[PeqState, list[Request]] | None = None

            def policy(status: DeviceStatus) -> None:
                nonlocal planned
                reported = peq.reported.get("peq_index")
                if present is not None and reported not in (None, present.slot):
                    raise ProtocolError(
                        "policy_rejected", ErrorText("peq_slot_changed")
                    )
                if present is None or peq.shown is not present:
                    raise ProtocolError("policy_rejected", ErrorText("peq_unknown"))
                planned = plan.policy(status, present)

            def check_before_write() -> None:
                self._check_before_write(
                    plan.command,
                    before,
                    prepared_at,
                    authorised,
                    policy,
                    fresh_status,
                )

            def mark_submitted() -> None:
                assert self._control_events is not None
                self._control_events.clear()
                submitted(before)

            check_before_write()
            assert present is not None and planned is not None
            expected, requests = planned
            if not requests:
                return before
            for command, arguments in requests:
                await self._exchange(
                    command, arguments, check_before_write, mark_submitted
                )
            if plan.command in FOLLOW_UP_EVENTS:
                # The device selects a new profile only then, and reports it.
                await self._await_follow_up(FOLLOW_UP_EVENTS[plan.command])
            for _ in range(2):
                if not await self.read_peq(required=True):
                    # Mute goes first, and the filters are read again after it.
                    peq.forget_slot()
                    raise ControlRejected(
                        "mute_or_standby_requested",
                        "control",
                        "not_ready",
                        status=fresh_status,
                    )
                result = peq.shown
                if result is None or compared(result) != compared(present):
                    break
                # The reply may stem from the time before the change.
            after = await self.read_status()
            verify_control(before, after, CMD_PEQ_ENABLE, 1)
            if plan.command == CMD_PEQ_PROFILE:
                raw = {**after.raw, "peq_index": expected.slot}
                self._check_control_events(
                    DeviceStatus(MappingProxyType(raw)), command=plan.command
                )
            else:
                self._check_control_events(after)
            if result is None or compared(result) != compared(expected):
                message: str | ErrorText = "verification_failed"
                if profiles and result is not None and result.slots is not None:
                    message = ErrorText(
                        "peq_profile_differs",
                        {"slots": str(result.slots), "slot": f"EQ{result.slot}"},
                    )
                # The connection works, so what was read is shown.
                raise ControlRejected(
                    message, "control", "state_mismatch", status=after
                )
            return after

    def _check_recall_events(self, after: DeviceStatus) -> None:
        """Require the last event of every control setting to match the result."""
        assert self._control_events is not None
        latest = {
            event.field: event.value
            for event in self._control_events
            if isinstance(event, StatusEvent) and event.field not in PEQ_FIELDS
        }
        for field, value in latest.items():
            if field in RECALLED_FIELDS and after.raw.get(field) != value:
                raise ProtocolError(
                    "state_mismatch",
                    f"Conflicting state event during control: {field} "
                    f"event {value!r}, status {after.raw.get(field)!r}",
                )
        # They are settled, and must not count against the unmute that may follow.
        self._control_events.clear()

    def _check_before_write(
        self,
        command: int,
        before: DeviceStatus,
        read_at: float | None,
        authorised: Callable[[], bool],
        policy: Callable[[DeviceStatus], None],
        status: DeviceStatus | None,
    ) -> None:
        """Refuse a setter whose permission, status or context no longer holds."""
        if not authorised():
            raise ControlRejected(
                "authorisation_ended", "control", "not_ready", status=status
            )
        if read_at is not None and self._loop.time() - read_at > CONTROL_STATUS_MAX_AGE:
            raise ControlRejected(
                "safety_status_expired", "control", "not_ready", status=status
            )
        try:
            policy(before)
        except ProtocolError as error:
            raise ControlRejected(
                error.message, "control", error.reason, status=status
            ) from None
        try:
            self._check_control_events(before)
        except ProtocolError as error:
            _LOGGER.debug(
                "Control command %d rejected before write (%s): %s",
                command,
                error.reason,
                error,
            )
            self.invalidate(error.reason)
            raise CommunicationError(
                ErrorText("device_changed"), "control", error.reason
            ) from None

    @asynccontextmanager
    async def _controlling(self, command: int) -> AsyncIterator[None]:
        """Collect state events for one control, which ends the session if it fails."""
        if self._control_events is not None:
            raise CommunicationError("active_control", "control", "busy")
        self._control_events = []
        try:
            yield
        except ProtocolError as error:
            # Field-level detail for diagnosis; settings only, no identifiers.
            _LOGGER.debug(
                "Control command %d verification failed (%s): %s",
                command,
                error.reason,
                error,
            )
            self.invalidate(error.reason)
            raise CommunicationError(
                "verification_failed", "control", error.reason
            ) from None
        except asyncio.CancelledError:
            self.invalidate("control_cancelled")
            raise
        finally:
            self._control_events = None

    async def _await_follow_up(self, command: int) -> None:
        """Wait a bounded time for the message which follows some setters."""
        assert self._control_events is not None
        deadline = self._loop.time() + FOLLOW_UP_TIMEOUT
        while self._loop.time() < deadline and not any(
            isinstance(event, UnrecognisedEvent) and event.command == command
            for event in self._control_events
        ):
            await asyncio.sleep(0.05)
            self.check_live()

    def _check_control_events(
        self, status: DeviceStatus, *, command: int | None = None
    ) -> None:
        assert self._control_events is not None
        if command == CMD_PEQ_PROFILE:
            # The device may also report the slot that it selects by itself.
            changed: str | None = "peq_index"
        else:
            changed = None if command is None else CONTROL_ARGUMENTS[command][0]
        # The filters of a recalled slot may follow, and are read again anyway.
        recalls = command is not None and recalls_peq(status, command)
        for event in self._control_events:
            if isinstance(event, UnrecognisedEvent):
                if command is not None and (
                    FOLLOW_UP_EVENTS.get(command) == event.command
                    or (recalls and event.command == CMD_PEQ_STATE)
                ):
                    # The contents are not used: a correlated status follows.
                    continue
                raise ProtocolError(
                    "state_mismatch",
                    f"Unrecognised state event during control: command {event.command}",
                )
            if event.field in PEQ_FIELDS and (
                command in (CMD_OUTPUT, CMD_PEQ_MEMORY)
                or (command == CMD_INPUT and status.raw.get("peq_memory_mode") == 0)
            ):
                # The change recalls the PEQ state stored for the new memory.
                continue
            if (
                event.field in PEQ_FIELDS
                and event.field == changed
                and status.raw.get(event.field) == event.value
            ):
                continue
            if event.field == "output_type" and command == CMD_OUTPUT:
                if status.raw[event.field] != event.value:
                    raise ProtocolError(
                        "state_mismatch",
                        f"Unexpected output during routing: event {event.value!r}, "
                        f"status {status.raw[event.field]!r}",
                    )
                continue
            if (
                event.field == "input_type"
                and command != CMD_INPUT
                and status.raw.get("volume_memory_mode") == 0
            ):
                raise ProtocolError(
                    "state_mismatch", "Input volume memory reconciliation required"
                )
            if event.field in (
                "output_type",
                *PEQ_FIELDS,
                "step",
                "mode",
                "volume_memory_mode",
            ):
                # Output events can restore an unseen volume; PEQ settings are not
                # present in full status. Neither can be reconciled in flight.
                raise ProtocolError(
                    "state_mismatch",
                    "Routing or PEQ reconciliation required: "
                    f"{event.field} event {event.value!r}",
                )
            if (
                event.field
                in (
                    "is_on",
                    "is_mute",
                    "volume",
                    "input_type",
                    "headphone_gain",
                    "dc_detection_sensitivity",
                    changed,
                )
                and status.raw.get(event.field) != event.value
            ):
                raise ProtocolError(
                    "state_mismatch",
                    f"Conflicting state event during control: {event.field} "
                    f"event {event.value!r}, status {status.raw.get(event.field)!r}",
                )

    async def _exchange(
        self,
        command: int,
        arguments: Mapping[str, object],
        before_write: Callable[[], None] | None = None,
        on_submit: Callable[[], None] | None = None,
    ) -> _Result:
        """Send a single correlated request using the bounded transport steps."""
        self.check_live()
        assert self.client is not None and self._write is not None
        if self._request_active:
            raise CommunicationError("active_request", "session", "active_request")
        self._request_active = True
        client, write = self.client, self._write
        response: asyncio.Future[_Result] = self._loop.create_future()

        async def transmit() -> bool:
            """Write the request, or return False if it has to wait once more."""
            while self._partial_done is not None:
                await asyncio.wait(
                    (self._partial_done, self.lost), return_when=asyncio.FIRST_COMPLETED
                )
                self.check_live()
            self.check_live()
            session_id = self._next_session_id
            while command == CMD_PEQ_STATE and session_id in self._decoder.abandoned:
                # A late reply to an earlier query must not answer this one.
                session_id += 1
            if session_id > 65535:
                self.invalidate("session_ids_exhausted")
                self.check_live()
            request = build_request(command, session_id, arguments)
            frames = split_frames(request)
            # The MTU less 3 bytes, whichever kind of write. BlueZ and ESPHome would
            # split a longer write with a response, which the device has never seen.
            capacity = write.max_write_without_response_size
            if len(frames) == 1 and capacity < len(request):
                self.invalidate("insufficient_capacity")
                self.check_live()
            async with self._write_lock:
                self.check_live()
                if self._partial_done is not None:
                    # A message began to arrive while the lock was taken. It may
                    # change what the checks before the write rely on.
                    return False
                if len(frames) > 1 and (
                    "write" not in write.properties
                    or capacity < max(len(frame) for frame in frames)
                ):
                    raise ControlRejected(
                        ErrorText("peq_profile_capacity"),
                        "control",
                        "insufficient_capacity",
                    )
                if before_write is not None:
                    before_write()
                self._session_id = session_id
                self._next_session_id = session_id + 1
                self._command = command
                self._arguments = arguments
                self._response = response
                self._request_generation = self._decoder.assembly_generation
                if on_submit is not None:
                    on_submit()
                if len(frames) == 1:
                    await client.write_gatt_char(write, request, response=False)
                    return True
                try:
                    for frame in frames:
                        self.check_live()
                        await client.write_gatt_char(write, frame, response=True)
                except BaseException:
                    # The device may wait for the rest. End the session before the
                    # lock opens, so that nothing else can take its place, not even
                    # the end of the subscription.
                    self.unsubscribe = False
                    self.invalidate("incomplete_write")
                    raise
            return True

        async def transmit_when_quiet() -> None:
            while not await transmit():
                pass

        try:
            await self._step(
                "write_status"
                if command in (CMD_STATUS, CMD_PEQ_STATE)
                else "write_control",
                transmit_when_quiet(),
                WRITE_TIMEOUT,
                self.lost,
            )
            status = await self._step("response", response, RESPONSE_TIMEOUT, self.lost)
            self.check_live()
            _LOGGER.debug("Transaction %d: correlated response validated", self.number)
            return status
        except ControlRejected:
            raise
        except CommunicationError as error:
            timed_out = (error.stage, error.reason) == ("response", "deadline")
            self._fail(self._response_timeout() if timed_out else error)
            assert self.failure is not None
            raise self.failure from None
        except asyncio.CancelledError:
            self.invalidate("request_cancelled")
            raise
        finally:
            self._request_active = False
            self._response = None
            self._command = CMD_STATUS
            self._arguments = None
            response.cancel()


@asynccontextmanager
async def async_persistent_session(
    hass: HomeAssistant,
    address: str,
    session: PersistentSession,
    *,
    strict_cleanup: bool = False,
) -> AsyncIterator[PersistentSession]:
    """Hold the only connection to an address and release it afterwards."""
    address = address.upper()
    await _claim(hass, address, session)
    _LOGGER.debug("Transaction %d [%s]: started", session.number, session.purpose)
    primary: CommunicationError | None = None
    completed = False
    try:
        await session.connect(hass, address)
        yield session
        completed = True
    except CommunicationError as error:
        primary = error
        _LOGGER.debug(
            "Transaction %d: failed stage=%s reason=%s %s",
            session.number,
            error.stage,
            error.reason,
            session.reception,
        )
        raise
    finally:
        session.invalidate("closed")
        try:
            cleaned = await _finish(session)
            if not cleaned and primary is not None:
                primary.cleanup_failed = True
                primary.cleanup_resolved = session.resolved
            if strict_cleanup and completed and not cleaned:
                cleanup_error = CommunicationError(
                    "cleanup_failed", "cleanup", "cleanup_failed"
                )
                cleanup_error.cleanup_failed = True
                cleanup_error.cleanup_resolved = session.resolved
                raise cleanup_error
        finally:
            session.active = False
            if session.resolved:
                _forget(hass.data[_TRANSACTIONS], address)
            elif session.purpose == "validation":
                # There is no entry yet whose next attempt or unload would retry it.
                _schedule_cleanup_retry(hass, address, session)


async def async_get_status(
    hass: HomeAssistant,
    address: str,
    *,
    purpose: Purpose = "status",
    peq: PeqTracker | None = None,
) -> DeviceStatus:
    """Retrieve one validated status on a single temporary connection.

    With a tracker the PEQ is read too. A failure of that leaves the status valid.
    """
    session = PersistentSession(lambda _: None, lambda: None)
    session.purpose = purpose
    session.single_read = True
    if peq is not None:
        session.track_peq(peq)
    async with async_persistent_session(hass, address, session, strict_cleanup=True):
        status = await session.read_status()
        if peq is not None and queries_peq(peq, status):
            with contextlib.suppress(CommunicationError):
                await session.read_peq()
        return status


async def async_set_control(
    hass: HomeAssistant,
    address: str,
    command: int,
    value: int,
    authorised: Callable[[], bool],
    policy: Callable[[DeviceStatus], None],
    submitted: Callable[[DeviceStatus], None],
    *,
    on_acknowledged: Callable[[DeviceStatus], None] | None = None,
    resolve: Callable[[], int] | None = None,
    recall: Recall | None = None,
    peq: PeqTracker | None = None,
    read_peq: bool = False,
    edit: EditPlan | None = None,
) -> DeviceStatus:
    """Complete an entire control operation on a single temporary connection."""
    session = PersistentSession(lambda _: None, lambda: None)
    session.purpose = "control"
    if peq is not None:
        session.track_peq(peq)
    async with async_persistent_session(hass, address, session, strict_cleanup=True):
        if edit is not None:
            return await session.edit_peq(edit, authorised, submitted)
        if recall is not None:
            return await session.recall(
                command,
                value,
                authorised,
                policy,
                submitted,
                recall.unmute_policy,
                read_peq=read_peq,
            )
        return await session.set_control(
            command,
            value,
            authorised,
            policy,
            submitted,
            verify_on_session=True,
            on_acknowledged=on_acknowledged,
            resolve=resolve,
            read_peq=read_peq,
        )
