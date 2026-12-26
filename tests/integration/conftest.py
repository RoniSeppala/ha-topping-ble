"""Fixtures using Home Assistant's synthetic Bluetooth infrastructure."""

import asyncio
import json
import re
import struct
import zlib
from collections.abc import AsyncIterator, Callable, Iterator
from contextlib import ExitStack
from pathlib import Path
from typing import Any, Protocol
from unittest.mock import DEFAULT, AsyncMock, MagicMock, patch

import pytest
from bleak import BleakClient
from homeassistant.components import bluetooth
from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL, UrlManager
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import CONF_ADDRESS
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry, entity_registry
from homeassistant.setup import async_setup_component
from pytest_homeassistant.common import MockConfigEntry  # type: ignore[import-untyped]
from pytest_homeassistant.components.bluetooth import (  # type: ignore[import-untyped]
    FakeRemoteScanner,
    generate_advertisement_data,
    generate_ble_device,
)

from custom_components.topping_control import coordinator, transport
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    DOMAIN,
)
from custom_components.topping_control.sensor import ToppingCodeSensor

ADDRESS = "AA:BB:CC:DD:EE:01"
SECOND = "AA:BB:CC:DD:EE:02"
# Literals from docs/protocol.md, deliberately independent of production code.
SERVICE_UUID = "000090fb-0000-1000-8000-00805f9b34fb"
WRITE_UUID = "00008efa-0000-1000-8000-00805f9b34fb"
NOTIFY_UUID = "00009cf1-0000-1000-8000-00805f9b34fb"
KEY_FUNCTIONS = (*range(10), 11, 13, 14)
# All fields of the PEQ edits in their order, from docs/control-protocol.md.
EDITS: dict[int, dict[str, range]] = {
    326: {
        "peq_index": range(10),
        "fir_index": range(10),
        "l_or_r": range(3),
        "enable": range(2),
        "type": range(1, 6),
        "frequency": range(20, 20_001),
        "gain": range(-120, 121),
        "q_val": range(1_000, 150_001),
    },
    328: {
        "peq_index": range(10),
        "l_or_r": range(3),
        "enable": range(2),
        "gain": range(8_428_400, 133_584_000),
    },
    342: {"channel": range(3)},
}
PROFILE_NAME = re.compile(r"[ -~\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f]{1,14}")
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
METER = bytes.fromhex(
    json.loads(
        (
            Path(__file__).parents[1] / "unit/fixtures/dx5_ii_setter_evidence.json"
        ).read_bytes()
    )["meter_frames"][0]
)
REQUEST = bytes.fromhex(
    "5ec7fffe0044ab564ace4d51b23232b7d0512aa92c4855b232d0512a4e2d2ececccf8bcf04ca18ea28a5161525e7a740a480ecdce274252b25251da594c4924425abeada5a00336b2895"
)


# Shown only as an attribute. Must never be logged, recorded or in diagnostics.
PEQ_PRESET = "Private preset name"


def decode_request(payload: bytes) -> dict[str, Any]:
    """Independently audit the framing and outgoing envelope."""
    assert payload[:4] == b"\x5e\xc7\xff\xfe"
    assert int.from_bytes(payload[4:6], "big") == len(payload) - 6
    return decode_body(payload[6:])


def decode_profile(first: bytes, second: bytes) -> dict[str, Any]:
    """Independently audit the only request with two frames, a whole PEQ profile."""
    assert first[:6] == b"\x5e\xc7\x00\x00\x00\xfe" and len(first) == 260
    assert second[:4] == b"\x5e\xc7\xff\xff"
    assert int.from_bytes(second[4:6], "big") == len(second) - 6
    assert 0 < len(second) - 6 <= 254
    message = decode_body(first[6:] + second[6:])
    assert message["cmd"] == 332
    data = message["data"]
    assert list(data) == [
        *("index", "name", "channel", "filter_num"),
        *("left_gain", "right_gain", "left_filters", "right_filters"),
    ]
    assert type(data["index"]) is int and data["index"] in range(10)
    assert PROFILE_NAME.fullmatch(data["name"])
    assert (data["channel"], data["filter_num"]) == (2, 10)
    for side, name in enumerate(("left", "right")):
        assert len(data[f"{name}_filters"]) == 10
        for number, item in enumerate([data[f"{name}_gain"], *data[f"{name}_filters"]]):
            fields = EDITS[326 if number else 328]
            assert list(item) == list(fields)
            for field, values in fields.items():
                assert type(item[field]) is int and item[field] in values
            assert (item["peq_index"], item["l_or_r"]) == (data["index"], side)
            assert item.get("fir_index", -1) == number - 1
    return message


def decode_body(body: bytes) -> dict[str, Any]:
    assert zlib.crc32(body[:-4]) == int.from_bytes(body[-4:], "big")
    message: dict[str, Any] = json.loads(zlib.decompress(body[:-4], wbits=-15))
    # Only the question whether to continue the input levels gets an answer.
    assert message["type"] == int(message["cmd"] == 413)
    assert message["errcode"] == 0
    assert message["errmsg"] == ""
    assert type(message["session_id"]) is int and message["session_id"] > 0
    return message


def response_frame(message: dict[str, Any]) -> bytes:
    compressed = zlib.compress(json.dumps(message).encode(), wbits=-15)
    return (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )


def event_frame(cmd: int, **data: object) -> bytes:
    return response_frame(
        {
            "cmd": cmd,
            "type": 1,
            "session_id": 0,
            "errcode": 0,
            "errmsg": "",
            "data": data,
        }
    )


def peq_content(slot: int, boost: int = 0) -> dict[str, object]:
    """Return PEQ data with one filter that boosts by tenths of a decibel."""
    quiet = {"enable": 1, "type": 1, "gain": 0, "frequency": 1000, "q_val": 7071}
    filters = [{**quiet, "gain": boost}, *[quiet] * 9]
    gain = {"enable": 1, "gain": 2**25}
    names = [f"{PEQ_PRESET} {number}" for number in range(1, 8)]
    return {
        "names": names,
        "peq": {
            "index": slot - 1,
            "channel": 0,
            "name": names[slot - 1] if slot <= len(names) else "",
            "gain": {"left": gain, "right": gain},
            "filters": {"left": filters, "right": filters},
        },
    }


def status_frame(**settings: object) -> bytes:
    message = json.loads(zlib.decompress(FRAME[6:-4], wbits=-15))
    message["data"].update(settings)
    return response_frame(message)


def with_session(frame: bytes, session_id: int) -> bytes:
    """Rebuild a single-framed message for another session."""
    message = json.loads(zlib.decompress(frame[6:-4], wbits=-15))
    return response_frame({**message, "session_id": session_id})


def invalid_errmsg_frame(errmsg: dict[str, object]) -> bytes:
    message = json.loads(zlib.decompress(FRAME[6:-4], wbits=-15))
    del message["errmsg"]
    message.update(errmsg)
    return response_frame(message)


async def wait_until(predicate: Callable[[], object]) -> None:
    """Allow the integration's background task to complete mocked operations."""
    async with asyncio.timeout(3):
        while not predicate():  # noqa: ASYNC110 - any observable state can end it.
            await asyncio.sleep(0.001)


async def reached(event: asyncio.Event) -> None:
    """Wait for a simulated operation without hanging the suite if it is lost."""
    async with asyncio.timeout(3):
        await event.wait()


async def settle() -> None:
    """Let mocked backend futures and the monitor task advance without wall-clock delay."""
    for _ in range(50):
        await asyncio.sleep(0)


def create_entry(
    hass: HomeAssistant,
    address: str = ADDRESS,
    *,
    disable_polling: bool = False,
    options: dict[str, object] | None = None,
) -> ConfigEntry:
    mock_entry = MockConfigEntry(
        domain=DOMAIN,
        unique_id=address,
        data={CONF_ADDRESS: address},
        pref_disable_polling=disable_polling,
        options=options or {},
    )
    mock_entry.add_to_hass(hass)
    entry: ConfigEntry = mock_entry
    return entry


@pytest.fixture
def code_sensors_enabled() -> Iterator[None]:
    """Enable the code sensors, like in an installation from before v0.5.0."""
    with patch.object(ToppingCodeSensor, "_attr_entity_registry_enabled_default", True):
        yield


def entity_ids(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, str]:
    """Map the entity key, the unique ID without its address, to the entity ID."""
    return {
        entity.unique_id.removeprefix(f"{entry.unique_id}_"): entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry.entry_id
        )
    }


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
            uuid=WRITE_UUID,
            properties=["write-without-response", "write"],
            max_write_without_response_size=260,
        )
        self.notify = MagicMock(uuid=NOTIFY_UUID, properties=["notify"])
        self.service = MagicMock(characteristics=[self.write, self.notify])
        self.client.services.get_service.return_value = self.service
        self.client.services.get_service.side_effect = lambda uuid: (
            DEFAULT if uuid == SERVICE_UUID else None
        )
        self.callback: Callable[[Any, bytearray], None] | None = None
        self.disconnected: Callable[[Any], None] | None = None
        self.persistent = False
        # Pending simulated messages, which end with the connection.
        self.timers: list[asyncio.TimerHandle] = []
        self.expected_setters: list[tuple[int, object]] = []
        # The numbers of the questions that the test expects an answer to.
        self.expected_answers: list[int] = []
        self.control = False
        # Whether the test ends the connection before the second frame of a profile.
        self.incomplete_profile = False
        # PEQ queries that the test expects.
        self.peq_queries = 0
        self.pre_request = FRAME
        self.response = FRAME
        self.chunks = [1, 3, 5, 15]
        self.client.start_notify.side_effect = self.subscribe
        self.client.write_gatt_char.side_effect = self.transmit
        self.client.disconnect.side_effect = self.disconnect

    @property
    def commands(self) -> list[int]:
        """List the application commands written on this connection."""
        return [request["cmd"] for request, _ in self.requests]

    @property
    def requests(self) -> list[tuple[dict[str, Any], Any]]:
        """List the complete requests, each with the call that wrote it.

        Nothing may be written between the two frames of a profile, or after the first
        one if the second one is missing.
        """
        result = []
        calls = list(self.client.write_gatt_char.call_args_list)
        while calls:
            call = calls.pop(0)
            if call.args[1][2:4] != b"\x00\x00":
                result.append((decode_request(call.args[1]), call))
                continue
            assert call.args[0] is self.write and call.kwargs == {"response": True}
            if not calls:
                assert self.incomplete_profile
                break
            second = calls.pop(0)
            assert second.args[0] is self.write and second.kwargs == {"response": True}
            result.append((decode_profile(call.args[1], second.args[1]), second))
        return result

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
        request = decode_request(payload)
        assert request["cmd"] == 278 and request["data"] == {}
        assert response is False
        start = 0
        data = self.correlate(self.response)
        for end in [*self.chunks, len(data)]:
            self.emit(data[start:end])
            start = end

    def correlate(self, frame: bytes) -> bytes:
        """Adapt synthetic status responses to the actual query session."""
        call = self.client.write_gatt_char.call_args
        session_id = decode_request(call.args[1])["session_id"]
        if session_id == 1 or not frame:
            return frame
        if frame == WIRE:
            # Preserve the recorded first request and independently construct
            # numbered fragments for subsequent synthetic session identifiers.
            message = json.loads(
                (
                    Path(__file__).parents[1] / "unit/fixtures/dx5_ii_status_wire.json"
                ).read_text()
            )
            message["session_id"] = session_id
            compressed = zlib.compress(json.dumps(message).encode(), wbits=-15)
            body = compressed + zlib.crc32(compressed).to_bytes(4, "big")
            parts = [body[offset : offset + 122] for offset in range(0, len(body), 122)]
            return b"".join(
                struct.pack(
                    ">2sHH",
                    b"\x5e\xc7",
                    0xFFFF if index == len(parts) - 1 else index,
                    len(part),
                )
                + part
                for index, part in enumerate(parts)
            )
        elif frame[:4] == b"\x5e\xc7\xff\xfe" and int.from_bytes(
            frame[4:6], "big"
        ) + 6 == len(frame):
            return with_session(frame, session_id)
        return frame

    def emit_status(self, frame: bytes) -> None:
        self.emit(self.correlate(frame))

    def emit(self, data: bytes) -> None:
        assert self.callback is not None
        self.callback(self.notify, bytearray(data))

    async def disconnect(self) -> None:
        self.client.is_connected = False
        for timer in self.timers:
            timer.cancel()
        if self.disconnected is not None:
            self.disconnected(self.client)

    def assert_released(self, *, disconnected_early: bool = False) -> None:
        self.client.disconnect.assert_awaited()
        assert not self.client.is_connected
        if disconnected_early:
            self.client.stop_notify.assert_not_awaited()
        elif self.client.start_notify.await_count:
            self.client.stop_notify.assert_awaited_with(self.notify)

    def assert_application_writes(self) -> None:
        """Audit all calls, including those with overridden side effects."""
        self.client.pair.assert_not_called()
        self.client.unpair.assert_not_called()
        self.client.write_gatt_descriptor.assert_not_called()
        writes = self.requests
        if not self.persistent and not self.control:
            assert len(writes) <= 1
        setters: list[tuple[int, object]] = []
        answers = []
        sessions = []
        peq_sessions = set()
        queries = 0
        for request, write in writes:
            assert write.args[0] is self.write
            if request["cmd"] == 413:
                assert write.kwargs == {"response": False}
                assert request["data"].keys() == {"seq"}
                answers.append(request["data"]["seq"])
                continue
            sessions.append(request["session_id"])
            if request["cmd"] == 334:
                assert request["data"] == {}
                assert write.kwargs == {"response": False}
                queries += 1
                peq_sessions.add(request["session_id"])
                continue
            if request["cmd"] != 278:
                assert self.control
                if request["cmd"] in (302, 304, 384, 386):
                    assert request["data"] == {}
                    setters.append((request["cmd"], 0))
                    assert write.kwargs == {"response": False}
                    continue
                if request["cmd"] == 332:
                    # Its content and both writes are audited by requests.
                    setters.append((332, request["data"]))
                    continue
                if request["cmd"] == 340:
                    data = request["data"]
                    assert list(data) == ["index", "name"]
                    assert type(data["index"]) is int and data["index"] in range(10)
                    assert PROFILE_NAME.fullmatch(data["name"])
                    setters.append((340, data))
                    assert write.kwargs == {"response": False}
                    continue
                if (fields := EDITS.get(request["cmd"])) is not None:
                    data = request["data"]
                    assert list(data) == list(fields)
                    for name, values in fields.items():
                        assert type(data[name]) is int and data[name] in values
                    setters.append((request["cmd"], data))
                    assert write.kwargs == {"response": False}
                    continue
                field, allowed = {
                    256: ("is_on", range(2)),
                    258: ("volume", range(199)),
                    260: ("is_mute", range(2)),
                    262: ("input_type", range(4)),
                    264: ("output_type", range(7)),
                    266: ("audio_bt_enable", range(3)),
                    268: ("enable", range(2)),
                    270: ("enable", range(2)),
                    272: ("usb_mode", range(2)),
                    274: ("brightness_type", range(3)),
                    284: ("filter", range(8)),
                    330: ("peq_index", range(1, 11)),
                    336: ("enable", range(2)),
                    288: ("mode", range(2)),
                    344: ("display_mode", range(3)),
                    376: ("volume_memory_mode", range(3)),
                    378: ("peq_memory_mode", range(3)),
                    392: ("crossfeed_memory_mode", range(3)),
                    396: ("crossfeed_type", range(3)),
                    398: ("convolution", range(2)),
                    400: ("simple", range(4)),
                    350: ("balance", range(-95, 96, 5)),
                    354: ("headphone_gain", range(2)),
                    370: ("step", range(2)),
                    346: ("theme", range(9)),
                    348: ("power_trigger", range(3)),
                    356: ("multifunction_key", KEY_FUNCTIONS),
                    358: ("language", range(4)),
                    362: ("input_option", range(2)),
                    364: ("input_options", range(1, 16)),
                    366: ("output_options", range(1, 128)),
                    368: ("polarity", range(2)),
                    372: ("vu_meter_level", range(2)),
                    374: ("vu_display_mode", range(4)),
                    380: ("remote_a_key_function", KEY_FUNCTIONS),
                    382: ("remote_b_key_function", KEY_FUNCTIONS),
                    390: ("spdif_select", range(2)),
                    405: ("trigger_out", range(2)),
                    406: ("multifunction_double_key", KEY_FUNCTIONS),
                    408: ("remote_mute", range(2)),
                    409: ("peq_options", range(1, 2048, 2)),
                    410: ("pcm_options", range(1, 256)),
                    411: ("crossfeed_options", range(1, 128, 2)),
                    403: ("dim_screen_timeout", (0, 10, 30, 60)),
                    404: ("dim_screen_type", range(2)),
                }[request["cmd"]]
                assert request["data"].keys() == {field}
                value = request["data"][field]
                assert type(value) is int and value in allowed
                setters.append((request["cmd"], value))
            else:
                assert request["cmd"] == 278 and request["data"] == {}
                if request["session_id"] == 1:
                    assert write.args[1] == REQUEST
            assert write.kwargs == {"response": False}
            assert self.client.start_notify.await_count == 1
            operations = [call[0] for call in self.client.method_calls]
            assert operations.index("start_notify") < operations.index(
                "write_gatt_char"
            )
        # Only a PEQ query skips the numbers of earlier ones that may be answered late.
        for previous, session in zip([0, *sessions], sessions, strict=False):
            assert session == previous + 1 or (
                session > previous and session in peq_sessions
            )
        assert setters == self.expected_setters
        assert queries == self.peq_queries
        assert answers == self.expected_answers


class Simulation:
    """Create a fresh GATT client on each mocked connection."""

    def __init__(self) -> None:
        self.clients: list[SimulatedGatt] = []
        self.addresses: list[str] = []
        self.devices: list[Any] = []
        self.unregister: dict[str, Callable[[], None]] = {}
        self.configure: Callable[[SimulatedGatt], None] = lambda _: None
        self.connect = AsyncMock(side_effect=self.establish)

    @property
    def commands(self) -> list[list[int]]:
        return [gatt.commands for gatt in self.clients]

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
def frontend(hass: HomeAssistant) -> None:
    """Stand in for the frontend, whose large package the tests do not need."""
    hass.config.components.add("frontend")
    hass.data[DATA_EXTRA_MODULE_URL] = UrlManager(lambda change, url: None, [])


@pytest.fixture(autouse=True)
def peq_queries(request: pytest.FixtureRequest) -> Iterator[None]:
    """Query the PEQ only where the simulated device answers; others count requests."""
    module = request.module.__name__.rpartition(".")[2]
    answering = (
        "test_interrupted",
        "test_peq",
        "test_peq_edit",
        "test_peq_profiles",
        "test_recall",
        "test_requests",
    )
    attempts = 3 if module in answering else 0
    with patch.object(transport, "PEQ_ATTEMPTS", attempts):
        yield


@pytest.fixture
def without_peq_queries(peq_queries: None) -> Iterator[None]:
    """For a simulated device that does not answer the PEQ query."""
    with patch.object(transport, "PEQ_ATTEMPTS", 0):
        yield


@pytest.fixture(autouse=True)
async def verify_isolation(hass: HomeAssistant) -> AsyncIterator[None]:
    yield
    for entry in hass.config_entries.async_entries(DOMAIN):
        assert entry.state is not ConfigEntryState.LOADED
        await hass.config_entries.async_remove(entry.entry_id)
    assert not device_registry.async_get(hass).devices
    assert not entity_registry.async_get(hass).entities
    assert not hass.states.async_all()
    assert not hass.data.get(coordinator._PENDING)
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
                gatt.assert_application_writes()
            for remove in sim.unregister.values():
                remove()


class SetupControl(Protocol):
    async def __call__(
        self,
        configure: Callable[[SimulatedGatt], None],
        mode: str = ...,
        **options: object,
    ) -> ConfigEntry: ...


@pytest.fixture
async def setup_control(
    hass: HomeAssistant, simulation: Simulation
) -> AsyncIterator[SetupControl]:
    """Set up an entry with control enabled and require a clean unload."""
    entries: list[ConfigEntry] = []

    async def setup(
        configure: Callable[[SimulatedGatt], None],
        mode: str = "fresh",
        **options: object,
    ) -> ConfigEntry:
        simulation.configure = configure
        advertise(hass)
        entry = create_entry(
            hass,
            options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode, **options},
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        entries.append(entry)
        return entry

    yield setup
    for entry in entries:
        if entry.state is not ConfigEntryState.NOT_LOADED:
            assert await hass.config_entries.async_unload(entry.entry_id)
