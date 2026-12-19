"""Read-only DX5 II transactions through Home Assistant Bluetooth."""

import asyncio
from collections.abc import Awaitable
from typing import Any

import bleak
from bleak import BleakClient
from bleak.backends.characteristic import BleakGATTCharacteristic
from bleak_retry_connector import establish_connection
from homeassistant.components import bluetooth
from homeassistant.core import HomeAssistant
from homeassistant.util.hass_dict import HassKey

from .protocol import DeviceStatus, StatusResponseAssembler, build_status_request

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
    """A sanitised transaction failure."""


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

    def __init__(self) -> None:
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
        operation: Awaitable[T],
        timeout: float,
        disconnected: asyncio.Future[None] | None = None,
    ) -> T:
        """Bound an operation even when the backend delays cancellation."""
        task = asyncio.ensure_future(operation)
        self.pending = task
        task.add_done_callback(_consume_result)
        try:
            wait_for = (task, disconnected) if disconnected is not None else (task,)
            await asyncio.wait(
                wait_for, timeout=timeout, return_when=asyncio.FIRST_COMPLETED
            )
            if disconnected is not None and disconnected.done():
                raise CommunicationError("Device disconnected")
            if not task.done():
                raise TimeoutError
            if task.cancelled():
                raise CommunicationError("Bluetooth operation cancelled")
            return task.result()
        finally:
            if not task.done():
                task.cancel()
            if task.done():
                self.pending = None

    async def _settle_pending(self, timeout: float) -> bool:
        """Wait for a cancelled backend operation before attempting teardown."""
        if self.pending is None:
            return True
        await asyncio.wait((self.pending,), timeout=timeout)
        if not self.pending.done():
            return False
        self.pending = None
        return True

    async def retrieve(self, hass: HomeAssistant, address: str) -> DeviceStatus:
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
        if device is None or device.address.upper() != address:
            raise DeviceUnavailable("Device unavailable")

        loop = asyncio.get_running_loop()
        disconnected: asyncio.Future[None] = loop.create_future()
        response: asyncio.Future[DeviceStatus | CommunicationError] = (
            loop.create_future()
        )
        assembler = StatusResponseAssembler()
        accepting = False
        connected = False
        transaction = self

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
            if not accepting or response.done() or disconnected.done():
                return
            try:
                status = assembler.feed(data)
                if status is not None:
                    if status.raw["device_name"] != "DX5 II":
                        raise IncompatibleDevice("Unexpected device model")
                    response.set_result(status)
            except ValueError:
                response.set_result(CommunicationError("Invalid status response"))
            except IncompatibleDevice as error:
                response.set_result(error)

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
            client = await self._step(connect(), CONNECT_TIMEOUT)
            connected = True
            if not client.is_connected:
                raise CommunicationError("Device disconnected")
            if client.address.upper() != address:
                raise DeviceUnavailable("Connected device does not match the selection")
            service = client.services.get_service(SERVICE_UUID)
            if service is None:
                raise IncompatibleDevice("Missing control service")
            writes = [
                char for char in service.characteristics if char.uuid == WRITE_UUID
            ]
            notifications = [
                char for char in service.characteristics if char.uuid == NOTIFY_UUID
            ]
            if len(writes) != 1 or len(notifications) != 1:
                raise IncompatibleDevice("Missing or ambiguous control characteristics")
            write, notify = writes[0], notifications[0]
            if (
                "write-without-response" not in write.properties
                or "notify" not in notify.properties
            ):
                raise IncompatibleDevice("Unsupported characteristic properties")
            request = build_status_request()

            async def wait_for_capacity() -> None:
                while write.max_write_without_response_size < len(request):
                    await asyncio.sleep(0.1)

            try:
                await self._step(wait_for_capacity(), CAPACITY_TIMEOUT, disconnected)
            except TimeoutError:
                raise IncompatibleDevice("Insufficient write capacity") from None

            # Track even a partially successful subscription for cleanup.
            self.notify = notify
            await self._step(
                client.start_notify(notify, on_notification),
                SUBSCRIBE_TIMEOUT,
                disconnected,
            )

            async def transmit() -> None:
                nonlocal accepting
                accepting = True
                await client.write_gatt_char(write, request, response=False)

            await self._step(transmit(), WRITE_TIMEOUT, disconnected)
            result = await self._step(response, RESPONSE_TIMEOUT, disconnected)
            if isinstance(result, CommunicationError):
                raise result
            return result
        except CommunicationError:
            raise
        except Exception:
            raise CommunicationError("Bluetooth transaction failed") from None
        finally:
            accepting = connected = False
            assembler = StatusResponseAssembler()
            response.cancel()
            disconnected.cancel()

    async def cleanup(self) -> bool:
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
                        client.stop_notify(subscribed),
                        min(UNSUBSCRIBE_TIMEOUT, remaining()),
                    )
            except Exception:
                notified = False
            else:
                self.notify = None
        if not await self._settle_pending(remaining()):
            return False
        try:
            await self._step(client.disconnect(), min(DISCONNECT_TIMEOUT, remaining()))
            if client.is_connected:
                return False
        except Exception:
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


async def async_get_status(hass: HomeAssistant, address: str) -> DeviceStatus:
    """Retrieve one validated status, with one active transaction per address."""
    address = address.upper()
    transactions = hass.data.setdefault(_TRANSACTIONS, {})
    if (previous := transactions.get(address)) is not None:
        if previous.active:
            raise CommunicationError("Another transaction is active")
        previous.active = True
        try:
            if not await _finish(previous):
                raise CommunicationError("Previous connection cleanup failed")
        finally:
            previous.active = False
            if previous.resolved:
                transactions.pop(address)

    transaction = transactions[address] = _Transaction()
    try:
        status = await transaction.retrieve(hass, address)
    finally:
        try:
            cleaned = await _finish(transaction)
        finally:
            transaction.active = False
            if transaction.resolved:
                transactions.pop(address)
    if not cleaned:
        raise CommunicationError("Connection cleanup failed")
    return status


async def async_retry_cleanup(hass: HomeAssistant, address: str) -> bool:
    """Retry unresolved cleanup during unload without creating a connection."""
    transactions = hass.data.get(_TRANSACTIONS, {})
    if (transaction := transactions.get(address.upper())) is None:
        return True
    if transaction.active:
        return False
    transaction.active = True
    try:
        return await _finish(transaction)
    finally:
        transaction.active = False
        if transaction.resolved:
            transactions.pop(address.upper())
