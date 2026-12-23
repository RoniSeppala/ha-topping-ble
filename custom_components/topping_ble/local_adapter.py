"""Connections through a Bluetooth adapter of the computer that runs Home Assistant.

The DX5 II does not answer after the GATT client of BlueZ has enabled its optional
features, and it disconnects if its connection interval is refused. These connections
therefore use the kernel client of Home Assistant's own Bluetooth library. That client
is not declared stable, so without it the connection goes through BlueZ as before.
"""

import asyncio
import contextlib
import logging
from functools import partial
from typing import Any

from bleak import BleakClient
from bleak.backends.device import BLEDevice
from bleak.exc import BleakError
from bleak_retry_connector import device_source
from bleak_retry_connector.bluez import wait_for_disconnect
from homeassistant.components import bluetooth
from homeassistant.core import HomeAssistant

try:
    from habluetooth import get_manager
    from habluetooth.channels.att import ATTClient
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
MTU = 247
ADDRESS_TYPES = {"public": 1, "random": 2}

ATT_ERROR = 0x01
ATT_MTU_REQUEST = 0x02
ATT_MTU_RESPONSE = 0x03
ATT_CONFIRMATION = 0x1E
ATT_COMMAND_FLAG = 0x40
ATT_REQUEST_NOT_SUPPORTED = 0x06

_warned: set[str] = set()


def _warn_once(message: str) -> None:
    if message not in _warned:
        _warned.add(message)
        _LOGGER.warning(message)


class PeerClient(ATTClient):
    """Answer the requests of the device, which is a GATT client as well."""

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

    def __init__(self, device: BLEDevice, **kwargs: Any) -> None:
        super().__init__(device, **kwargs)
        self._device = device
        self._address_type = address_type(device)

    async def connect(self, pair: bool, **kwargs: Any) -> None:
        """Connect without pairing, which the device does not need."""
        if self._connected:
            raise BleakError("already connected")
        client = PeerClient(self._send_pdu, self._handle_disconnect)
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
        except BaseException as error:
            self._handle_disconnect(None)
            if isinstance(error, OSError) and not isinstance(error, TimeoutError):
                # Only a Bleak error is tried again.
                raise BleakError(f"connection failed: {error.strerror}") from error
            raise
        self.services = self._build_services(services)
        self._connected = True

    async def disconnect(self) -> None:
        """Close the channel, and wait until the kernel has ended the connection."""
        await super().disconnect()
        with contextlib.suppress(TimeoutError):
            await wait_for_disconnect(self._device, 0)


def address_type(device: BLEDevice) -> int:
    """Return the kernel's number for the address type which BlueZ reports."""
    return ADDRESS_TYPES.get(device.details["props"].get("AddressType"), 1)


class KernelRoute:
    """Extend Home Assistant's client: change only connections of a local adapter.

    Home Assistant still chooses the path, counts the connections and ends them when
    the adapter is removed.
    """

    _kernel = False

    def _async_get_backend_for_ble_device(
        self, manager: Any, scanner: Any, device: BLEDevice
    ) -> Any:
        parent: Any = super()
        route = parent._async_get_backend_for_ble_device(manager, scanner, device)
        self._kernel = (
            route is not None and device_source(device) is None and can_use_l2cap()
        )
        if self._kernel:
            data = MgmtClientData(adapter_address=scanner.source, scanner=scanner)
            route.client = partial(KernelClient, client_data=data)
            route.backend_name = "kernel"
        return route

    def _load_conn_params(self, scanner: Any, device: BLEDevice, *args: Any) -> None:
        """Replace the short intervals that are loaded before and after connecting."""
        if not self._kernel:
            parent: Any = super()
            parent._load_conn_params(scanner, device, *args)
            return
        control = get_manager().get_bluez_mgmt_ctl()
        if control is None or not control.load_conn_params_explicit(
            scanner.adapter_idx,
            device.address,
            address_type(device),
            MIN_INTERVAL,
            MAX_INTERVAL,
            LATENCY,
            SUPERVISION_TIMEOUT,
        ):
            _warn_once(
                "The Bluetooth adapter does not accept the connection interval of the "
                "DAC, which will disconnect after about 50 seconds. Home Assistant "
                "needs the NET_ADMIN and NET_RAW permissions"
            )


def client_class(
    hass: HomeAssistant, address: str, base: type[BleakClient]
) -> type[BleakClient]:
    """Return the client for the address; proxies alone keep the given one."""
    if not any(
        found.scanner.adapter_idx is not None
        for found in bluetooth.async_scanner_devices_by_address(
            hass, address, connectable=True
        )
    ):
        return base
    if not AVAILABLE or not can_use_l2cap():
        _warn_once(
            "This Home Assistant cannot connect to the DAC through its own Bluetooth "
            "adapter in the way that the DAC needs. The setup may fail. Give Home "
            "Assistant the NET_ADMIN and NET_RAW permissions, or use an ESPHome "
            "Bluetooth proxy"
        )
        return base
    return type("LocalClient", (KernelRoute, base), {})
