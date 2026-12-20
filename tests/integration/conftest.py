"""Fixtures using Home Assistant's synthetic Bluetooth infrastructure."""

from collections.abc import AsyncIterator, Callable
from contextlib import ExitStack
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from bleak import BleakClient
from homeassistant.components import bluetooth
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry, entity_registry
from homeassistant.setup import async_setup_component
from pytest_homeassistant.components.bluetooth import (  # type: ignore[import-untyped]
    FakeRemoteScanner,
    generate_advertisement_data,
    generate_ble_device,
)

from custom_components.topping_ble import transport
from custom_components.topping_ble.const import DOMAIN

ADDRESS = "AA:BB:CC:DD:EE:01"
SECOND = "AA:BB:CC:DD:EE:02"
SCANNERS = {
    "local": "AA:BB:CC:DD:00:01",
    "proxy": "AA:BB:CC:DD:00:02",
    "passive": "AA:BB:CC:DD:00:03",
}
FRAME = bytes.fromhex(
    (Path(__file__).parents[1] / "unit/fixtures/dx5_ii_status_frame.hex").read_text()
)
WIRE_PARTS = [
    bytes.fromhex(line)
    for line in (
        Path(__file__).parents[1] / "unit/fixtures/dx5_ii_status_wire_notifications.hex"
    )
    .read_text(encoding="ascii")
    .splitlines()
]
WIRE = b"".join(WIRE_PARTS)
UNSOLICITED = bytes.fromhex(
    (
        Path(__file__).parents[1] / "unit/fixtures/dx5_ii_cmd_413_synthetic.hex"
    ).read_text(encoding="ascii")
)
REQUEST = bytes.fromhex(
    "5ec7fffe0044ab564ace4d51b23232b7d0512aa92c4855b232d0512a4e2d2ececccf8bcf04ca18ea28a5161525e7a740a480ecdce274252b25251da594c4924425abeada5a00336b2895"
)


def advertise(
    hass: HomeAssistant,
    address: str = ADDRESS,
    name: str = "TOPPING-DX5-II",
    *,
    connectable: bool = True,
    source: str = "local",
) -> None:
    """Inject a synthetic device into the real Home Assistant discovery cache."""
    device = generate_ble_device(address=address, name=name)
    adv = generate_advertisement_data(local_name=name, rssi=-50)
    scanner_source = SCANNERS[source if connectable else "passive"]
    scanner = next(
        scanner
        for scanner in bluetooth.async_current_scanners(hass)
        if scanner.source == scanner_source
    )
    assert isinstance(scanner, FakeRemoteScanner)
    scanner.inject_advertisement(device, adv)


class SimulatedGatt:
    """Record all application operations and return synthetic notifications."""

    def __init__(self) -> None:
        self.client = MagicMock(spec=BleakClient)
        self.client.is_connected = True
        self.write = MagicMock(
            uuid=transport.WRITE_UUID,
            properties=["write-without-response"],
            max_write_without_response_size=260,
        )
        self.notify = MagicMock(uuid=transport.NOTIFY_UUID, properties=["notify"])
        self.service = MagicMock(characteristics=[self.write, self.notify])
        self.client.services.get_service.return_value = self.service
        self.callback: Callable[[Any, bytearray], None] | None = None
        self.disconnected: Callable[[Any], None] | None = None
        self.persistent = False
        self.pre_request = FRAME
        self.response = FRAME
        self.chunks = [1, 3, 5, 15]
        self.client.start_notify.side_effect = self.subscribe
        self.client.write_gatt_char.side_effect = self.transmit
        self.client.disconnect.side_effect = self.disconnect

    async def subscribe(
        self, characteristic: Any, callback: Callable[[Any, bytearray], None]
    ) -> None:
        assert characteristic is self.notify
        self.callback = callback
        # An unsolicited pre-request response must never satisfy the request.
        if self.pre_request:
            self.emit(self.pre_request)

    async def transmit(
        self, characteristic: Any, payload: bytes, *, response: bool
    ) -> None:
        assert self.callback is not None
        assert characteristic is self.write
        assert payload == REQUEST
        assert response is False
        start = 0
        for end in [*self.chunks, len(self.response)]:
            self.emit(self.response[start:end])
            start = end

    def emit(self, data: bytes) -> None:
        assert self.callback is not None
        self.callback(self.notify, bytearray(data))

    async def disconnect(self) -> None:
        self.client.is_connected = False
        if self.disconnected is not None:
            self.disconnected(self.client)

    def assert_released(self, *, disconnected_early: bool = False) -> None:
        self.client.disconnect.assert_awaited()
        assert not self.client.is_connected
        if disconnected_early:
            self.client.stop_notify.assert_not_awaited()
        elif self.client.start_notify.await_count:
            self.client.stop_notify.assert_awaited_with(self.notify)

    def assert_read_only(self) -> None:
        """Audit all calls, including those with overridden side effects."""
        self.client.pair.assert_not_called()
        self.client.unpair.assert_not_called()
        self.client.write_gatt_descriptor.assert_not_called()
        writes = self.client.write_gatt_char.call_args_list
        if not self.persistent:
            assert len(writes) <= 1
        for write in writes:
            assert write.args == (self.write, REQUEST)
            assert write.kwargs == {"response": False}
            assert self.client.start_notify.await_count == 1
            operations = [call[0] for call in self.client.method_calls]
            assert operations.index("start_notify") < operations.index(
                "write_gatt_char"
            )


class Simulation:
    """Create a fresh GATT client on each mocked connection."""

    def __init__(self) -> None:
        self.clients: list[SimulatedGatt] = []
        self.addresses: list[str] = []
        self.devices: list[Any] = []
        self.unregister: dict[str, Callable[[], None]] = {}
        self.configure: Callable[[SimulatedGatt], None] = lambda _: None
        self.connect = AsyncMock(side_effect=self.establish)

    async def establish(
        self, client_class: Any, device: Any, name: str, **kwargs: Any
    ) -> Any:
        assert kwargs["pair"] is False
        assert kwargs["use_services_cache"] is False
        self.addresses.append(device.address)
        self.devices.append(device)
        gatt = SimulatedGatt()
        gatt.client.address = device.address
        gatt.disconnected = kwargs["disconnected_callback"]
        self.clients.append(gatt)
        self.configure(gatt)
        return gatt.client


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    return hass_tmp_config_dir


@pytest.fixture(autouse=True)
async def verify_isolation(hass: HomeAssistant) -> AsyncIterator[None]:
    yield
    for entry in hass.config_entries.async_entries(DOMAIN):
        assert entry.state is not ConfigEntryState.LOADED
        await hass.config_entries.async_remove(entry.entry_id)
    assert not device_registry.async_get(hass).devices
    assert not entity_registry.async_get(hass).entities
    assert not hass.states.async_all()
    assert DOMAIN not in hass.data
    assert not hass.data.get(transport._TRANSACTIONS)


@pytest.fixture
async def simulation(
    hass: HomeAssistant, mock_bluetooth: None
) -> AsyncIterator[Simulation]:
    assert await async_setup_component(hass, "bluetooth", {})
    sim = Simulation()
    with (
        ExitStack() as stack,
        patch.object(transport, "establish_connection", sim.connect),
    ):
        for label, source in SCANNERS.items():
            scanner = FakeRemoteScanner(source, source, connectable=label != "passive")
            stack.callback(scanner.async_setup())
            remove = bluetooth.async_register_scanner(hass, scanner)
            sim.unregister[label] = remove
        try:
            yield sim
        finally:
            for connection in sim.connect.call_args_list:
                assert connection.kwargs["pair"] is False
                assert connection.kwargs["use_services_cache"] is False
            for gatt in sim.clients:
                gatt.assert_read_only()
            for remove in sim.unregister.values():
                remove()
