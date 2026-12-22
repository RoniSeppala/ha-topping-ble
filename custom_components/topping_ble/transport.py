"""DX5 II transactions through Home Assistant Bluetooth."""

import asyncio
import logging
from collections.abc import AsyncIterator, Awaitable, Callable, Mapping
from contextlib import asynccontextmanager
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

from .control import BENIGN_UNSOLICITED_COMMANDS
from .protocol import (
    CONTROL_ARGUMENTS,
    ROUTING_COMMANDS,
    CommandAcknowledgement,
    DeviceStatus,
    PersistentDecoder,
    ProtocolError,
    StatusEvent,
    StatusResponseAssembler,
    UnrecognisedEvent,
    build_request,
    build_status_request,
    verify_control,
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
UNSUBSCRIBE_TIMEOUT = 5
DISCONNECT_TIMEOUT = 10


class CommunicationError(Exception):
    """A sanitised transaction failure with independent cleanup information."""

    def __init__(self, message: str, stage: str, reason: str) -> None:
        super().__init__(message)
        self.stage = stage
        self.reason = reason
        self.cleanup_failed = False
        self.cleanup_resolved: bool | None = None

    def __str__(self) -> str:
        description = f"{super().__str__()} ({self.stage}/{self.reason})"
        if self.cleanup_failed:
            description += f"; cleanup failed (resolved={self.cleanup_resolved})"
        return description


class DeviceUnavailable(CommunicationError):
    """The selected device has no connectable advertisement."""


class ControlRejected(CommunicationError):
    """A pre-transmission decision which does not imply a failed connection."""

    def __init__(
        self,
        message: str,
        stage: str,
        reason: str,
        *,
        status: DeviceStatus | None = None,
    ) -> None:
        super().__init__(message, stage, reason)
        self.status = status


class IncompatibleDevice(CommunicationError):
    """The selected device lacks the verified GATT layout or model."""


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
                raise CommunicationError("Device disconnected", stage, "disconnected")
            if not task.done():
                raise CommunicationError(
                    "Bluetooth transaction failed", stage, "deadline"
                )
            if task.cancelled():
                raise CommunicationError(
                    "Bluetooth operation cancelled", stage, "backend_cancelled"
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
            raise CommunicationError(
                "Bluetooth transaction failed", stage, outcome
            ) from None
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
                "Device unavailable", "resolution", "no_connectable_device"
            )
        if device.address.upper() != address:
            raise DeviceUnavailable(
                "Device unavailable", "resolution", "identity_mismatch"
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
        class TrackedClient(bleak.BleakClient):
            def __init__(self, *args: Any, **kwargs: Any) -> None:
                super().__init__(*args, **kwargs)
                transaction.client = self

        async def connect() -> BleakClient:
            self.client = await establish_connection(
                TrackedClient,
                device,
                "TOPPING BLE",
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
                raise CommunicationError("Device disconnected", stage, "disconnected")
            if client.address.upper() != address:
                raise DeviceUnavailable(
                    "Connected device does not match the selection",
                    stage,
                    "identity_mismatch",
                )
            stage = "gatt"
            service = client.services.get_service(SERVICE_UUID)
            if service is None:
                raise IncompatibleDevice(
                    "Missing control service", stage, "missing_service"
                )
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
                    "Missing or ambiguous control characteristics",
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
                    "Unsupported characteristic properties",
                    stage,
                    "characteristic_properties",
                )
            request = build_status_request()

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
                        "Insufficient write capacity", stage, "insufficient_capacity"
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
                "Bluetooth transaction failed", stage, "backend_failure"
            ) from None

    async def retrieve(self, hass: HomeAssistant, address: str) -> DeviceStatus:
        loop = asyncio.get_running_loop()
        disconnected: asyncio.Future[None] = loop.create_future()
        response: asyncio.Future[DeviceStatus | CommunicationError] = (
            loop.create_future()
        )
        assembler = StatusResponseAssembler()
        accepting = False
        stage = "resolution"
        observed = "no_response"
        request_start: float | None = None
        first_notification: float | None = None
        started = loop.time()
        _LOGGER.debug("Transaction %d [%s]: started", self.number, self.purpose)

        def on_disconnect(_: BleakClient) -> None:
            if self.connected and not disconnected.done():
                disconnected.set_result(None)

        def on_notification(_: BleakGATTCharacteristic, data: bytearray) -> None:
            nonlocal observed, first_notification
            if not accepting or response.done() or disconnected.done():
                return
            if first_notification is None and request_start is not None:
                first_notification = loop.time() - request_start
            try:
                status = assembler.feed(data)
                if status is not None:
                    if status.raw["device_name"] != "DX5 II":
                        raise IncompatibleDevice(
                            "Unexpected device model", "response", "model_mismatch"
                        )
                    observed = "validated"
                    response.set_result(status)
            except ProtocolError as error:
                observed = error.reason
                response.set_result(
                    CommunicationError(
                        "Invalid status response", "response", error.reason
                    )
                )
            except IncompatibleDevice as error:
                observed = error.reason
                response.set_result(error)
            except ValueError:
                observed = "invalid_response"
                response.set_result(
                    CommunicationError("Invalid status response", "response", observed)
                )

        try:
            client, write = await self.open(
                hass, address, on_disconnect, on_notification, disconnected
            )
            request = build_status_request()

            async def transmit() -> None:
                nonlocal accepting, request_start
                request_start = loop.time()
                accepting = True
                await client.write_gatt_char(write, request, response=False)

            stage = "write_status"
            await self._step(stage, transmit(), WRITE_TIMEOUT, disconnected)
            stage = "response"
            try:
                result = await self._step(
                    stage, response, RESPONSE_TIMEOUT, disconnected
                )
            except CommunicationError as error:
                if error.reason == "deadline":
                    raise CommunicationError(
                        "Status response timeout", stage, assembler.incomplete
                    ) from None
                raise
            if isinstance(result, CommunicationError):
                raise result
            _LOGGER.debug("Transaction %d: correlated status validated", self.number)
            return result
        except CommunicationError as error:
            _LOGGER.debug(
                "Transaction %d: retrieval failed stage=%s reason=%s",
                self.number,
                error.stage,
                error.reason,
            )
            raise
        except asyncio.CancelledError:
            _LOGGER.debug(
                "Transaction %d: retrieval cancelled stage=%s", self.number, stage
            )
            raise
        except Exception:
            _LOGGER.debug(
                "Transaction %d: retrieval failed stage=%s reason=backend_failure",
                self.number,
                stage,
            )
            raise CommunicationError(
                "Bluetooth transaction failed", stage, "backend_failure"
            ) from None
        finally:
            accepting = self.connected = False
            response.cancel()
            disconnected.cancel()
            if request_start is not None and _LOGGER.isEnabledFor(logging.DEBUG):
                if observed == "no_response":
                    observed = assembler.incomplete
                _LOGGER.debug(
                    "Transaction %d: reception outcome=%s first_notification_seconds=%s metadata=%s",
                    self.number,
                    observed,
                    round(first_notification, 3)
                    if first_notification is not None
                    else None,
                    assembler.diagnostic_metadata(),
                )
            _LOGGER.debug(
                "Transaction %d: retrieval elapsed=%.3fs",
                self.number,
                loop.time() - started,
            )
            assembler = StatusResponseAssembler()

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
                if client.is_connected:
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
        except Exception:
            _LOGGER.debug("Transaction %d: disconnect failed", self.number)
            return False
        self.client = None
        self.notify = None
        return notified


_TRANSACTIONS: HassKey[dict[str, _Transaction]] = HassKey("topping_ble_transactions")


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
    delays = (5, 15, 30, 60, 120, 300)
    delay = delays[transaction.cleanup_attempts]
    transaction.cleanup_attempts = min(
        transaction.cleanup_attempts + 1, len(delays) - 1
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
                retry_owner(), "TOPPING BLE connection cleanup"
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
                "Another transaction is active", "resolution", "active_transaction"
            )
        previous.active = True
        _LOGGER.debug("Transaction %d: retrying previous cleanup", previous.number)
        try:
            if not await _finish(previous):
                error = CommunicationError(
                    "Previous connection cleanup failed", "cleanup", "previous_cleanup"
                )
                error.cleanup_failed = True
                error.cleanup_resolved = previous.resolved
                raise error
        finally:
            previous.active = False
            if previous.resolved:
                _forget(transactions, address)

    transactions[address] = transaction


async def async_get_status(
    hass: HomeAssistant, address: str, *, purpose: Purpose = "status"
) -> DeviceStatus:
    """Retrieve one validated status, with one active transaction per address."""
    address = address.upper()
    transaction = _Transaction(purpose)
    await _claim(hass, address, transaction)
    transactions = hass.data[_TRANSACTIONS]
    primary: CommunicationError | None = None
    try:
        status = await transaction.retrieve(hass, address)
    except CommunicationError as retrieval_error:
        primary = retrieval_error
        raise
    finally:
        try:
            cleaned = await _finish(transaction)
            if primary is not None and not cleaned:
                primary.cleanup_failed = True
                primary.cleanup_resolved = transaction.resolved
        finally:
            transaction.active = False
            if transaction.resolved:
                _forget(transactions, address)
    if not cleaned:
        error = CommunicationError(
            "Connection cleanup failed", "cleanup", "cleanup_failed"
        )
        error.cleanup_failed = True
        error.cleanup_resolved = transaction.resolved
        raise error
    return status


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
        self._response: asyncio.Future[DeviceStatus | CommandAcknowledgement] | None = (
            None
        )
        self._next_session_id = 1
        self._session_id = 1
        self._command = 278
        self._arguments: Mapping[str, object] | None = None
        self._control_events: list[StatusEvent | UnrecognisedEvent] | None = None
        self._request_active = False
        self._write: BleakGATTCharacteristic | None = None
        self._accepting = True

    def invalidate(self, reason: str) -> None:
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
        self.failure = CommunicationError("Persistent session ended", "session", reason)
        self.lost.set_result(None)
        self._on_lost()

    @property
    def awaiting_response(self) -> bool:
        """Whether the outstanding request has not been answered yet."""
        return self._response is not None and not self._response.done()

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

    def _on_notification(self, _: BleakGATTCharacteristic, data: bytearray) -> None:
        if not self._accepting:
            return
        try:
            generation = self._decoder.assembly_generation
            messages = self._decoder.feed_messages(
                data,
                session_id=self._session_id,
                command=self._command,
                arguments=self._arguments,
                strict=self._control_events is not None,
            )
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
                raise ProtocolError("model_mismatch", "Unexpected device model")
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
                    RESPONSE_TIMEOUT, self.invalidate, "incomplete_message"
                )
            if self._control_events is not None:
                self._control_events.extend(
                    message
                    for message in messages
                    if isinstance(message, StatusEvent)
                    or (
                        isinstance(message, UnrecognisedEvent)
                        and message.command not in BENIGN_UNSOLICITED_COMMANDS
                    )
                )
                if len(self._control_events) > 128:
                    raise ProtocolError(
                        "event_limit", "Excessive state events during control"
                    )
            # A routing switch anywhere in this batch fences coupled volume updates
            # before dispatching independent events in their received order.
            for message in messages:
                if isinstance(message, StatusEvent) and message.field in (
                    "input_type",
                    "output_type",
                    "step",
                    "mode",
                    "volume_memory_mode",
                ):
                    self._on_event(message)
            for message in messages:
                if isinstance(message, StatusEvent):
                    if message.field not in (
                        "input_type",
                        "output_type",
                        "step",
                        "mode",
                        "volume_memory_mode",
                    ):
                        self._on_event(message)
                elif isinstance(message, UnrecognisedEvent):
                    if self._on_unrecognised is not None:
                        self._on_unrecognised(message)
                else:
                    assert response is not None
                    response.set_result(message)
        except ProtocolError as error:
            self.invalidate(error.reason)

    async def connect(self, hass: HomeAssistant, address: str) -> None:
        """Validate the GATT route before any application request."""
        _, self._write = await self.open(
            hass, address, self._on_disconnect, self._on_notification, self.lost
        )
        self.check_live()

    async def read_status(self) -> DeviceStatus:
        """Retrieve a complete status correlated to this request."""
        status = await self._exchange(278, {})
        assert isinstance(status, DeviceStatus)
        return status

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
    ) -> DeviceStatus:
        """Perform one absolute command on a validated connection."""
        # Validate before reading or writing anything on behalf of this request.
        field = CONTROL_ARGUMENTS[command][0]
        arguments = {field: value}
        build_request(command, 1, arguments)
        if self._control_events is not None:
            raise CommunicationError("Another control is active", "control", "busy")
        self._control_events = []
        try:
            before = await self.read_status() if baseline is None else baseline
            fresh_status = before if baseline is None else None
            prepared_at = self._loop.time()
            self._check_control_events(before)

            def check_before_write() -> None:
                if not authorised():
                    raise ControlRejected(
                        "Control authorisation ended",
                        "control",
                        "not_ready",
                        status=fresh_status,
                    )
                if (
                    command != 260 or value == 0
                ) and self._loop.time() - prepared_at > CONTROL_STATUS_MAX_AGE:
                    raise ControlRejected(
                        "Control safety status expired", "control", "not_ready"
                    )
                try:
                    policy(before)
                except ProtocolError as error:
                    raise ControlRejected(
                        str(error), "control", error.reason, status=fresh_status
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
                        str(error), "control", error.reason
                    ) from None

            check_before_write()
            if (baseline is None or baseline_verified) and before.raw[field] == value:
                return before

            def mark_submitted() -> None:
                assert self._control_events is not None
                self._control_events.clear()
                submitted(before)

            result = await self._exchange(
                command, arguments, check_before_write, mark_submitted
            )
            assert isinstance(result, CommandAcknowledgement)
            expected = DeviceStatus(MappingProxyType({**before.raw, field: value}))
            if command in ROUTING_COMMANDS and (
                result.volume != before.raw["volume"]
                or result.step != before.raw["step"]
            ):
                raise ProtocolError(
                    "state_mismatch", "Routing acknowledgement changed volume or step"
                )
            self._check_control_events(expected, command=command)
            if command == 260 and not verify_on_session:
                # Persistent mode reconciles full status in the background after ack.
                return expected
            if on_acknowledged is not None:
                on_acknowledged(expected)
            if command == 256:
                try:
                    async with asyncio.timeout(POWER_TRANSITION_TIMEOUT):
                        while True:
                            after = await self.read_status()
                            if after.raw["is_on"] == value:
                                break
                            old_power = before.raw["is_on"]
                            assert type(old_power) is int
                            verify_control(before, after, command, old_power)
                            self._check_control_events(expected)
                            await asyncio.sleep(0.25)
                except TimeoutError:
                    self.invalidate("transition_timeout")
                    raise CommunicationError(
                        "Power transition not confirmed",
                        "control",
                        "transition_timeout",
                    ) from None
            else:
                after = await self.read_status()
            verify_control(before, after, command, value)
            self._check_control_events(after, command=command)
            return after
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
                "Control verification failed", "control", error.reason
            ) from None
        except asyncio.CancelledError:
            self.invalidate("control_cancelled")
            raise
        finally:
            self._control_events = None

    def _check_control_events(
        self, status: DeviceStatus, *, command: int | None = None
    ) -> None:
        assert self._control_events is not None
        for event in self._control_events:
            if isinstance(event, UnrecognisedEvent):
                if event.command not in BENIGN_UNSOLICITED_COMMANDS:
                    raise ProtocolError(
                        "state_mismatch",
                        "Unrecognised state event during control: "
                        f"command {event.command}",
                    )
                continue
            if event.field == "peq_index" and command == 264:
                # The verified routing transition may select the corresponding PEQ memory.
                continue
            if event.field == "output_type" and command == 264:
                if status.raw[event.field] != event.value:
                    raise ProtocolError(
                        "state_mismatch",
                        f"Unexpected output during routing: event {event.value!r}, "
                        f"status {status.raw[event.field]!r}",
                    )
                continue
            if (
                event.field == "input_type"
                and command != 262
                and status.raw.get("volume_memory_mode") == 0
            ):
                raise ProtocolError(
                    "state_mismatch", "Input volume memory reconciliation required"
                )
            if event.field in (
                "output_type",
                "peq_index",
                "step",
                "mode",
                "volume_memory_mode",
            ):
                # Output events can restore an unseen volume; PEQ index is not
                # present in full status. Neither can be reconciled in flight.
                raise ProtocolError(
                    "state_mismatch",
                    "Routing or PEQ reconciliation required: "
                    f"{event.field} event {event.value!r}",
                )
            if event.field in (
                "is_on",
                "is_mute",
                "volume",
                "input_type",
                "headphone_gain",
            ):
                if status.raw[event.field] != event.value:
                    raise ProtocolError(
                        "state_mismatch",
                        f"Conflicting state event during control: {event.field} "
                        f"event {event.value!r}, status {status.raw[event.field]!r}",
                    )

    async def _exchange(
        self,
        command: int,
        arguments: Mapping[str, object],
        before_write: Callable[[], None] | None = None,
        on_submit: Callable[[], None] | None = None,
    ) -> DeviceStatus | CommandAcknowledgement:
        """Send a single correlated request using the bounded transport steps."""
        self.check_live()
        assert self.client is not None and self._write is not None
        if self._request_active:
            raise CommunicationError(
                "Another status request is active", "session", "active_request"
            )
        self._request_active = True
        client, write = self.client, self._write
        response: asyncio.Future[DeviceStatus | CommandAcknowledgement] = (
            self._loop.create_future()
        )

        async def transmit() -> None:
            while self._partial_done is not None:
                await asyncio.wait(
                    (self._partial_done, self.lost), return_when=asyncio.FIRST_COMPLETED
                )
                self.check_live()
            self.check_live()
            session_id = self._next_session_id
            if session_id > 65535:
                self.invalidate("session_ids_exhausted")
                self.check_live()
            request = build_request(command, session_id, arguments)
            if write.max_write_without_response_size < len(request):
                self.invalidate("insufficient_capacity")
                self.check_live()
            if before_write is not None:
                before_write()
            self._session_id = session_id
            self._next_session_id += 1
            self._command = command
            self._arguments = arguments
            self._response = response
            if on_submit is not None:
                on_submit()
            await client.write_gatt_char(write, request, response=False)

        try:
            await self._step(
                "write_status" if command == 278 else "write_control",
                transmit(),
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
            self.invalidate(error.reason)
            assert self.failure is not None
            raise self.failure from None
        except asyncio.CancelledError:
            self.invalidate("request_cancelled")
            raise
        finally:
            self._request_active = False
            self._response = None
            self._command = 278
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
    """Hold the same exclusion and cleanup guarantees as fresh retrieval."""
    address = address.upper()
    await _claim(hass, address, session)
    primary: CommunicationError | None = None
    completed = False
    try:
        await session.connect(hass, address)
        yield session
        completed = True
    except CommunicationError as error:
        primary = error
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
                    "Connection cleanup failed", "cleanup", "cleanup_failed"
                )
                cleanup_error.cleanup_failed = True
                cleanup_error.cleanup_resolved = session.resolved
                raise cleanup_error
        finally:
            session.active = False
            if session.resolved:
                _forget(hass.data[_TRANSACTIONS], address)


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
) -> DeviceStatus:
    """Complete an entire control operation on a single temporary connection."""
    session = PersistentSession(lambda _: None, lambda: None)
    session.purpose = "control"
    async with async_persistent_session(hass, address, session, strict_cleanup=True):
        return await session.set_control(
            command,
            value,
            authorised,
            policy,
            submitted,
            verify_on_session=True,
            on_acknowledged=on_acknowledged,
        )
