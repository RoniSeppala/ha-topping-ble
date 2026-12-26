"""Connections through a Bluetooth adapter of the computer that runs Home Assistant.

The DX5 II does not answer after the GATT client of BlueZ has enabled its optional
features, and it disconnects if its connection interval is refused. These connections
therefore use the kernel client of Home Assistant's own Bluetooth library. That client
is not declared stable, so without it the connection goes through BlueZ as before.
"""

import asyncio
import logging
from functools import partial
from typing import Any

from bleak import BleakClient
from bleak.backends.device import BLEDevice
from bleak.exc import BleakError
from bleak_retry_connector import device_source
from homeassistant.components import bluetooth
from homeassistant.core import HomeAssistant

from .issues import async_note_adapter

try:
    from bleak_retry_connector.bluez import wait_for_disconnect
    from habluetooth import get_manager
    from habluetooth.channels.att import ATTClient, uuid_from_bytes
    from habluetooth.channels.l2cap import L2CAPSocket, can_use_l2cap
    from habluetooth.client_mgmt import HaMgmtClient, MgmtClientData
except ImportError:
    AVAILABLE = False
    # The classes below are then never used, but need a base.
    ATTClient = HaMgmtClient = object  # type: ignore[assignment,misc]
else:
    AVAILABLE = True

_LOGGER = logging.getLogger(__name__)

# The device asks for 90-110 ms. The kernel accepts that only below the maximum which
# was loaded before the connection. In units of 1.25 ms, and of 10 ms for the timeout.
MIN_INTERVAL = 24
MAX_INTERVAL = 100
LATENCY = 0
SUPERVISION_TIMEOUT = 1000
# What the device and the official app agree on. The first frame of a whole PEQ profile
# needs all of it.
MTU = 263
ADDRESS_TYPES = {"public": 1, "random": 2}

ATT_ERROR = 0x01
ATT_MTU_REQUEST = 0x02
ATT_MTU_RESPONSE = 0x03
ATT_CONFIRMATION = 0x1E
ATT_COMMAND_FLAG = 0x40
ATT_REQUEST_NOT_SUPPORTED = 0x06

UNAVAILABLE = (
    "Home Assistant cannot use its own Bluetooth adapter in the way that the DAC needs, "
    "so the connection may fail. An ESPHome Bluetooth proxy works. "
)
# What a private member that was renamed, removed or changed leads to.
CHANGED = (AttributeError, TypeError)

_warned: set[str] = set()


def _warn_once(message: str) -> None:
    if message not in _warned:
        _warned.add(message)
        _LOGGER.warning(message)


def _warn_unsupported(error: Exception | None = None) -> None:
    if error is not None:
        # Only the name of the member, because the text can contain private data.
        _LOGGER.debug(
            "The Bluetooth library is different: %s %s",
            type(error).__name__,
            getattr(error, "name", None),
        )
    _warn_once(UNAVAILABLE + "This version of Home Assistant is not supported")


class PeerClient(ATTClient):
    """Answer the requests of the device, which is a GATT client as well."""

    def __init__(self, service: str, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._service = service

    async def read_by_group_type(
        self, start: int, end: int, group_uuid: bytes
    ) -> list[tuple[int, int, bytes]]:
        """Find only the service in use. Discovering all of them took 6 seconds."""
        return [
            found
            for found in await super().read_by_group_type(start, end, group_uuid)
            if uuid_from_bytes(found[2]) == self._service
        ]

    def data_received(self, data: bytes) -> None:
        """Keep the device's requests apart from the responses to ours."""
        # Only a client sends even opcodes.
        if self._closed or not data or data[0] & 1:
            super().data_received(data)
            return
        opcode = data[0]
        if opcode & ATT_COMMAND_FLAG or opcode == ATT_CONFIRMATION:
            return
        if opcode == ATT_MTU_REQUEST:
            reply = bytes([ATT_MTU_RESPONSE]) + MTU.to_bytes(2, "little")
        else:
            reply = bytes([ATT_ERROR, opcode, 0, 0, ATT_REQUEST_NOT_SUPPORTED])
        task = asyncio.ensure_future(self._send(reply))
        self._background_tasks.add(task)
        task.add_done_callback(self._on_confirm_done)


class KernelClient(HaMgmtClient):
    """A connection that the GATT client of BlueZ does not take part in."""

    def __init__(self, device: BLEDevice, *, service: str, **kwargs: Any) -> None:
        super().__init__(device, **kwargs)
        self._device = device
        self._service = service
        self._address_type = address_type(device)

    async def connect(self, pair: bool, **kwargs: Any) -> None:
        """Connect without pairing, which the device does not need."""
        if self._connected:
            raise BleakError("already connected")
        client = PeerClient(
            self._service,
            send=self._send_pdu,
            on_disconnect=self._handle_disconnect,
        )
        self._att = client
        try:
            with self._scanner.connecting():
                self._sock = await L2CAPSocket.create_connection(
                    source=self._adapter_address,
                    address=self.address,
                    address_type=self._address_type,
                    on_data=client.data_received,
                    on_close=client.connection_lost,
                    timeout=kwargs.get("timeout", self._timeout),
                )
                await client.exchange_mtu(MTU)
                services = await client.discover()
            self.services = self._build_services(services)
        except BaseException as error:
            self._handle_disconnect(None)
            if isinstance(error, OSError) and not isinstance(error, TimeoutError):
                # Only a Bleak error is tried again.
                raise BleakError(f"connection failed: {error.strerror}") from error
            raise
        self._connected = True

    async def disconnect(self) -> None:
        """Close the channel, and wait up to 5 seconds until the connection has ended.

        The kernel keeps it for about 2 seconds, and a new channel would reuse it.
        """
        await super().disconnect()
        await wait_for_disconnect(self._device, 0)


def address_type(device: BLEDevice) -> int:
    """Return the kernel's number for the address type which BlueZ reports."""
    return ADDRESS_TYPES.get(device.details.get("props", {}).get("AddressType"), 1)


class KernelRoute:
    """Extend Home Assistant's client: change only connections of a local adapter.

    Home Assistant still chooses the path, counts the connections and ends them when
    the adapter is removed.
    """

    _service: str
    _hass: HomeAssistant
    _kernel = False
    # Set on the class, which is made for one connection and its repeated attempts.
    _unsupported = False

    def _give_up(self, error: Exception) -> None:
        """Use the normal connection for the attempts that follow."""
        type(self)._unsupported = True
        _warn_unsupported(error)

    async def connect(self, **kwargs: Any) -> None:
        """Let the next attempt take the normal way if the library has changed."""
        parent: Any = super()
        try:
            await parent.connect(**kwargs)
        except CHANGED as error:
            if not self._kernel:
                raise
            self._give_up(error)
            # Only a Bleak error is tried again.
            raise BleakError("the Bluetooth library is not supported") from error

    def _async_get_backend_for_ble_device(self, *args: Any) -> Any:
        parent: Any = super()
        route = parent._async_get_backend_for_ble_device(*args)
        self._kernel = False
        if route is None or self._unsupported:
            return route
        try:
            return self._kernel_route(route)
        except CHANGED as error:
            self._give_up(error)
            return route

    def _kernel_route(self, route: Any) -> Any:
        """Replace the client of a local adapter, as the last step."""
        if device_source(route.device) is not None:
            return route
        if not can_use_l2cap():
            _warn_once(UNAVAILABLE + "Give it the NET_ADMIN and NET_RAW permissions")
            async_note_adapter(self._hass, permitted=False)
            return route
        data = MgmtClientData(
            adapter_address=route.scanner.source, scanner=route.scanner
        )
        route.backend_name = "kernel"
        route.client = partial(KernelClient, client_data=data, service=self._service)
        self._kernel = True
        return route

    def _load_conn_params(self, *args: Any) -> None:
        """Replace the short intervals that are loaded before and after connecting."""
        if not self._kernel:
            parent: Any = super()
            parent._load_conn_params(*args)
            return
        scanner, device = args[:2]
        control = get_manager().get_bluez_mgmt_ctl()
        loaded = control is not None and control.load_conn_params_explicit(
            scanner.adapter_idx,
            device.address,
            address_type(device),
            MIN_INTERVAL,
            MAX_INTERVAL,
            LATENCY,
            SUPERVISION_TIMEOUT,
        )
        if not loaded:
            _warn_once(
                "The Bluetooth adapter does not accept the connection interval of the "
                "DAC, which will disconnect after about 50 seconds. Home Assistant "
                "needs the NET_ADMIN and NET_RAW permissions"
            )
        # With the permissions there is a control, which can still fail for a moment.
        if loaded or control is None:
            async_note_adapter(self._hass, permitted=loaded)


def client_class(
    hass: HomeAssistant, base: type[BleakClient], service: str
) -> type[BleakClient]:
    """Return the client to connect with, which is the given one without an adapter.

    Whether the adapter sees the device is not known yet: the first advertisement
    arrives here before the adapter lists the device.
    """
    scanners = bluetooth.async_current_scanners(hass)
    try:
        remote = all(scanner.adapter_idx is None for scanner in scanners)
    except AttributeError as error:
        _warn_unsupported(error)
        return base
    if remote:
        # Without any scanner, Bluetooth is only starting or has a problem.
        if scanners:
            async_note_adapter(hass, permitted=True)
        return base
    if not AVAILABLE or not all(
        hasattr(base, name)
        for name in ("_async_get_backend_for_ble_device", "_load_conn_params")
    ):
        _warn_unsupported()
        return base
    return type(
        "LocalClient", (KernelRoute, base), {"_service": service, "_hass": hass}
    )
