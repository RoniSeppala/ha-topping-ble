"""Read-only DX5 II transactions through Home Assistant Bluetooth."""

import asyncio
import logging
from collections.abc import Awaitable
from itertools import count
from typing import Any, Literal

import bleak
from bleak import BleakClient
from bleak.backends.characteristic import BleakGATTCharacteristic
from bleak.backends.device import BLEDevice
from bleak_retry_connector import BleakOutOfConnectionSlotsError, establish_connection
from homeassistant.components import bluetooth
from homeassistant.core import HomeAssistant
from homeassistant.util.hass_dict import HassKey

from .protocol import (
    DeviceStatus,
    ProtocolError,
    StatusResponseAssembler,
    build_status_request,
)

_LOGGER = logging.getLogger(__name__)
_TRANSACTION_IDS = count(1)
type Purpose = Literal["validation", "initial_refresh", "poll", "status"]

SERVICE_UUID = "000090fb-0000-1000-8000-00805f9b34fb"
WRITE_UUID = "00008efa-0000-1000-8000-00805f9b34fb"
NOTIFY_UUID = "00009cf1-0000-1000-8000-00805f9b34fb"
CONNECT_TIMEOUT = 25
CAPACITY_TIMEOUT = 2
SUBSCRIBE_TIMEOUT = 5
WRITE_TIMEOUT = 5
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

    async def retrieve(self, hass: HomeAssistant, address: str) -> DeviceStatus:
        loop = asyncio.get_running_loop()
        disconnected: asyncio.Future[None] = loop.create_future()
        response: asyncio.Future[DeviceStatus | CommunicationError] = (
            loop.create_future()
        )
        assembler = StatusResponseAssembler()
        accepting = False
        connected = False
        transaction = self
        stage = "resolution"
        observed = "no_response"
        request_start: float | None = None
        first_notification: float | None = None
        started = loop.time()
        _LOGGER.debug("Transaction %d [%s]: started", self.number, self.purpose)

        # Resolve the current Bleak class at runtime: Home Assistant wraps it to
        # route connections through the selected local adapter or remote proxy.
        class TrackedClient(bleak.BleakClient):
            def __init__(self, *args: Any, **kwargs: Any) -> None:
                super().__init__(*args, **kwargs)
                transaction.client = self

        def on_disconnect(_: BleakClient) -> None:
            if connected and not disconnected.done():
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
            connected = True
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
            accepting = connected = False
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


async def async_get_status(
    hass: HomeAssistant, address: str, *, purpose: Purpose = "status"
) -> DeviceStatus:
    """Retrieve one validated status, with one active transaction per address."""
    address = address.upper()
    transactions = hass.data.setdefault(_TRANSACTIONS, {})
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
                transactions.pop(address)

    transaction = transactions[address] = _Transaction(purpose)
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
                transactions.pop(address)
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
        return False
    _LOGGER.debug(
        "Transaction %d: retrying cleanup during teardown", transaction.number
    )
    transaction.active = True
    try:
        return await _finish(transaction)
    finally:
        transaction.active = False
        if transaction.resolved:
            transactions.pop(address.upper())
