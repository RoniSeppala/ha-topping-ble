"""Exercise the live input level over the WebSocket API of Home Assistant."""

import asyncio
import json
import logging
import struct
import zlib
from collections.abc import Awaitable, Callable, Iterator
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import MockUser  # type: ignore[import-untyped]
from pytest_homeassistant.typing import (  # type: ignore[import-untyped]
    WebSocketGenerator,
)

from custom_components.topping_control import (
    coordinator,
    input_level,
    persistent,
    transport,
    websocket_api,
)
from custom_components.topping_control.const import DOMAIN
from custom_components.topping_control.diagnostics import (
    async_get_config_entry_diagnostics,
)

from .conftest import (
    SetupControl,
    SimulatedGatt,
    Simulation,
    decode_request,
    entity_ids,
    event_frame,
    response_frame,
    settle,
    wait_until,
)
from .test_control import ControlDevice
from .test_recall import RecallDevice
from .test_requests import hold

EVIDENCE = json.loads(
    (
        Path(__file__).parents[1] / "unit/fixtures/dx5_ii_peq_edit_evidence.json"
    ).read_bytes()
)
COMMAND = f"{DOMAIN}/subscribe_input_level"
WAITING = {"state": "waiting", "reason": None}


def frame(number: int) -> bytes:
    """Return a recorded level frame, whose checksum the fixture leaves out."""
    body = bytes.fromhex(EVIDENCE["meter"][number]["body"])
    checksum = zlib.crc32(body).to_bytes(4, "big")
    return struct.pack(">2sHH", b"\x5e\xc7", 0xFFFD, 50) + body + checksum


SILENCE, LEFT = frame(0), frame(1)


def unavailable(reason: str) -> dict[str, str]:
    return {"state": "unavailable", "reason": reason}


def question(sequence: int) -> bytes:
    return response_frame(
        {
            "cmd": 413,
            "type": 0,
            "session_id": 40 + sequence,
            "errcode": 0,
            "errmsg": "",
            "data": {"seq": sequence},
        }
    )


class LevelDevice(RecallDevice):
    """Record the answers which keep the levels coming, and overlapping writes."""

    def __init__(self) -> None:
        super().__init__()
        self.answers: list[dict[str, Any]] = []
        self.writing = False
        self.answer_hold: asyncio.Event | None = None

    def configure(self, gatt: SimulatedGatt) -> None:
        super().configure(gatt)
        base = gatt.client.write_gatt_char.side_effect

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            assert not self.writing
            self.writing = True
            try:
                request = decode_request(payload)
                if request["cmd"] != 413:
                    await base(characteristic, payload, response=response)
                    return
                self.answers.append(request)
                gatt.expected_answers.append(request["data"]["seq"])
                if self.answer_hold is not None:
                    await self.answer_hold.wait()
            finally:
                self.writing = False

        gatt.client.write_gatt_char.side_effect = transmit


@pytest.fixture(autouse=True)
def short_waits() -> Iterator[None]:
    with (
        patch.object(transport, "RESPONSE_TIMEOUT", 0.5),
        patch.object(persistent, "BACKOFF", (0.05,)),
        patch.object(persistent, "EVENT_DEBOUNCE", 0.01),
        patch.object(persistent, "MIN_REQUEST_INTERVAL", 0.01),
        patch.object(coordinator, "CONTROL_RECOVERY_DELAY", 0.05),
    ):
        yield


class Client:
    """One dashboard with a subscription."""

    def __init__(self, socket: Any, subscription: int) -> None:
        self.socket = socket
        self.subscription = subscription

    async def event(self) -> dict[str, Any]:
        async with asyncio.timeout(3):
            message = await self.socket.receive_json()
        assert (message["type"], message["id"]) == ("event", self.subscription)
        event: dict[str, Any] = message["event"]
        return event

    async def leave(self) -> None:
        await self.socket.send_json_auto_id(
            {"type": "unsubscribe_events", "subscription": self.subscription}
        )
        async with asyncio.timeout(3):
            while (await self.socket.receive_json())["type"] == "event":
                pass


type Subscribe = Callable[[ConfigEntry], Awaitable[Client]]


@pytest.fixture
def subscribe(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> Subscribe:
    async def start(entry: ConfigEntry) -> Client:
        socket = await hass_ws_client(hass)
        await socket.send_json_auto_id(
            {"type": COMMAND, "entity_id": entity_ids(hass, entry)["input"]}
        )
        result = await socket.receive_json()
        assert result["success"], result
        return Client(socket, result["id"])

    return start


def shown(event: dict[str, Any]) -> tuple[object, object, object]:
    return event["state"], event.get("left"), event.get("right")


async def test_levels_arrive_and_the_device_is_answered(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    gatt = simulation.clients[-1]
    # Nobody looks at the levels.
    gatt.emit(SILENCE + question(1))
    await settle()
    assert device.answers == []
    client = await subscribe(entry)
    assert await client.event() == WAITING
    gatt.emit(question(2))
    await wait_until(lambda: device.answers)
    asked = {"cmd": 413, "session_id": 42, "errcode": 0, "errmsg": ""}
    assert device.answers == [{**asked, "type": 1, "data": {"seq": 2}}]
    gatt.emit(LEFT)
    event = await client.event()
    assert shown(event) == ("running", -40, -60)
    assert event.keys() == {"state", "left", "right", "bands", "frequencies"}
    assert event["frequencies"] == EVIDENCE["band_hz"]
    assert len(event["bands"]) == 30
    # The loudest band is near the recorded 1 kHz.
    loudest = event["bands"].index(max(event["bands"]))
    assert event["frequencies"][loudest] == 986
    # Every frame is one event, also without a change.
    gatt.emit(LEFT + SILENCE)
    assert shown(await client.event()) == ("running", -40, -60)
    assert shown(await client.event()) == ("running", -60, -60)
    await client.leave()
    gatt.emit(question(3) + LEFT)
    await settle()
    assert len(device.answers) == 1


async def test_two_clients_share_the_stream(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    gatt = simulation.clients[-1]
    first, second = await subscribe(entry), await subscribe(entry)
    assert await first.event() == await second.event() == WAITING
    gatt.emit(question(1) + LEFT)
    assert await first.event() == await second.event()
    await wait_until(lambda: len(device.answers) == 1)
    # A later one starts with the present state.
    third = await subscribe(entry)
    assert shown(await third.event()) == ("running", -40, -60)
    await first.leave()
    # The others go on after a client has closed the page.
    await third.socket.close()
    await settle()
    gatt.emit(question(2) + SILENCE)
    assert shown(await second.event()) == ("running", -60, -60)
    await wait_until(lambda: len(device.answers) == 2)
    await second.socket.close()
    await wait_until(lambda: not entry.runtime_data.levels.wanted)
    gatt.emit(question(3))
    await settle()
    assert len(device.answers) == 2


async def test_the_subscription_survives_a_reconnection(
    hass: HomeAssistant,
    simulation: Simulation,
    setup_control: SetupControl,
    subscribe: Subscribe,
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    simulation.clients[-1].emit(LEFT)
    assert shown(await client.event())[0] == "running"
    await simulation.clients[-1].disconnect()
    assert await client.event() == unavailable("no_connection")
    assert await client.event() == WAITING
    await wait_until(lambda: len(simulation.clients) == 2)
    simulation.clients[-1].emit(question(7) + SILENCE)
    assert shown(await client.event()) == ("running", -60, -60)
    await wait_until(lambda: len(device.answers) == 1)
    assert simulation.clients[-1].expected_answers == [7]


async def test_standby(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    gatt = simulation.clients[-1]
    client = await subscribe(entry)
    assert await client.event() == WAITING
    device.settings["is_on"] = 0
    gatt.emit(event_frame(256, is_on=False))
    assert await client.event() == unavailable("standby")
    gatt.emit(question(1) + LEFT)
    await settle()
    assert device.answers == []
    device.settings["is_on"] = 1
    gatt.emit(event_frame(256, is_on=True))
    assert await client.event() == WAITING
    gatt.emit(LEFT)
    assert shown(await client.event())[0] == "running"


async def test_a_fresh_connection_has_no_levels(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "fresh")
    client = await subscribe(entry)
    assert await client.event() == unavailable("fresh_connection")
    await entry.runtime_data.async_refresh()
    assert device.answers == []


async def test_no_data(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    assert input_level.NO_DATA_TIMEOUT == 30
    with patch.object(input_level, "NO_DATA_TIMEOUT", 0.1):
        client = await subscribe(entry)
        assert await client.event() == WAITING
        assert await client.event() == unavailable("no_data")
        # The device may still ask, and is answered.
        simulation.clients[-1].emit(question(1))
        await wait_until(lambda: device.answers)
        simulation.clients[-1].emit(LEFT)
        assert shown(await client.event())[0] == "running"
        assert await client.event() == unavailable("no_data")


async def test_other_firmware_is_not_answered(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    device.settings["mcu_version"] = 612
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    simulation.clients[-1].emit(question(1))
    await settle()
    assert device.answers == []


async def test_device_control_is_not_needed(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent", control_enabled=False)
    client = await subscribe(entry)
    assert await client.event() == WAITING
    simulation.clients[-1].emit(question(1))
    await wait_until(lambda: device.answers)
    # It changes nothing.
    assert device.sent == []


async def test_controls_and_status_work_during_the_stream(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent", max_volume_hpa_bal=100)
    runtime = entry.runtime_data
    gatt = simulation.clients[-1]
    client = await subscribe(entry)
    assert await client.event() == WAITING
    commands = len(gatt.commands)
    # The device is still writing the reply when it asks.
    task = await hold(device, (274, 2), runtime.async_set_setting(274, 2))
    for number in range(20):
        gatt.emit(LEFT + question(number))
        assert shown(await client.event())[0] == "running"
    # An answer waits until the request has been written.
    assert device.answers == []
    device.release.set()
    await task
    await wait_until(lambda: device.answers)
    # One answer waits at a time.
    assert len(device.answers) == 1
    assert runtime.data.raw["brightness_type"] == 2
    assert device.sent == [(274, 2)]
    # The levels are no event, which would cause another request.
    sent = [command for command in gatt.commands[commands:] if command != 413]
    await asyncio.sleep(0.05)
    assert sent.count(274) == 1 and sent.count(278) <= 2
    assert len(gatt.commands) == commands + len(sent) + 1
    # A request also waits for an answer that is being written.
    device.answer_hold = asyncio.Event()
    gatt.emit(question(30))
    await wait_until(lambda: len(device.answers) == 2)
    volume = asyncio.create_task(runtime.async_set_volume(-76))
    await settle()
    assert device.sent == [(274, 2)]
    device.answer_hold.set()
    await volume
    assert device.sent == [(274, 2), (258, 152)]
    assert len(simulation.clients) == 1


async def test_levels_do_not_extend_a_deadline(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    gatt = simulation.clients[-1]
    device.fault = "missing"
    with patch.object(transport, "RESPONSE_TIMEOUT", 0.2):
        started = asyncio.get_running_loop().time()
        task = asyncio.create_task(entry.runtime_data.async_set_setting(270, 0))
        while not task.done() and gatt.client.is_connected:
            gatt.emit(LEFT)
            await asyncio.sleep(0.01)
        with pytest.raises(Exception, match="response"):
            await task
        assert asyncio.get_running_loop().time() - started < 1
    device.fault = ""


async def test_an_answer_that_cannot_be_written_is_skipped(
    simulation: Simulation,
    setup_control: SetupControl,
    subscribe: Subscribe,
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    gatt = simulation.clients[-1]
    assert transport.WRITE_TIMEOUT == 5
    monitor = entry.runtime_data._persistent_monitor
    assert monitor is not None and monitor._session is not None
    with patch.object(transport, "WRITE_TIMEOUT", 0.05):
        async with monitor._session._write_lock:
            gatt.emit(question(1))
            await asyncio.sleep(0.1)
    assert device.answers == []
    # A characteristic that takes too little is not written either.
    with patch.object(gatt.write, "max_write_without_response_size", 20):
        gatt.emit(question(2))
        await settle()
    assert device.answers == []
    # The next question is answered, and the connection is still the same.
    gatt.emit(question(3))
    await wait_until(lambda: device.answers)
    assert gatt.client.is_connected and len(simulation.clients) == 1


async def test_a_failed_answer_does_not_end_the_connection(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    gatt = simulation.clients[-1]
    transmit = gatt.client.write_gatt_char.side_effect
    gatt.client.write_gatt_char.side_effect = OSError
    gatt.emit(question(1))
    await settle()
    gatt.expected_answers.append(1)
    gatt.client.write_gatt_char.side_effect = transmit
    gatt.emit(LEFT)
    assert shown(await client.event())[0] == "running"
    assert len(simulation.clients) == 1


async def test_unloading_during_an_answer(
    hass: HomeAssistant,
    simulation: Simulation,
    setup_control: SetupControl,
    subscribe: Subscribe,
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    device.answer_hold = asyncio.Event()
    simulation.clients[-1].emit(question(1))
    await wait_until(lambda: device.answers)
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await client.event() == unavailable("no_connection")
    simulation.clients[-1].assert_released()


async def test_the_subscription_survives_a_reload(
    hass: HomeAssistant,
    simulation: Simulation,
    setup_control: SetupControl,
    subscribe: Subscribe,
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert await client.event() == unavailable("no_connection")
    assert await client.event() == WAITING
    simulation.clients[-1].emit(LEFT)
    assert shown(await client.event())[0] == "running"
    # With the other kind of connection.
    hass.config_entries.async_update_entry(
        entry, options={**entry.options, "connection_mode": "fresh"}
    )
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert await client.event() == unavailable("no_connection")
    assert await client.event() == unavailable("fresh_connection")
    await client.leave()
    assert not entry.runtime_data.levels.wanted


async def test_a_slow_client_misses_frames_but_no_state(
    simulation: Simulation, setup_control: SetupControl, subscribe: Subscribe
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    client = await subscribe(entry)
    assert await client.event() == WAITING
    gatt = simulation.clients[-1]
    # Nothing is sent to the client before the event loop runs again.
    gatt.emit(LEFT * 30)
    for _ in range(websocket_api.MAX_QUEUED):
        assert shown(await client.event())[0] == "running"
    device.settings["is_on"] = 0
    gatt.emit(LEFT * 30)
    gatt.emit(event_frame(256, is_on=False))
    states = [await client.event() for _ in range(websocket_api.MAX_QUEUED + 1)]
    assert states[-1] == unavailable("standby")


async def test_only_the_input_sensor_can_be_used(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    setup_control: SetupControl,
) -> None:
    entry = await setup_control(ControlDevice().configure, "persistent")
    entities = entity_ids(hass, entry)
    socket = await hass_ws_client(hass)
    for entity_id in (
        entities["output"],
        entities["input_control"],
        "sensor.missing",
    ):
        await socket.send_json_auto_id({"type": COMMAND, "entity_id": entity_id})
        result = await socket.receive_json()
        assert not result["success"] and result["error"]["code"] == "not_found"
    for message in ({}, {"entity_id": "input"}):
        await socket.send_json_auto_id({"type": COMMAND, **message})
        result = await socket.receive_json()
        assert result["error"]["code"] == "invalid_format"
    assert not entry.runtime_data.levels.wanted


async def test_read_permission_is_required(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_admin_user: MockUser,
    setup_control: SetupControl,
) -> None:
    entry = await setup_control(ControlDevice().configure, "persistent")
    hass_admin_user.groups = []
    socket = await hass_ws_client(hass)
    # Also for an entity that does not exist, which tells nothing.
    for entity_id in (entity_ids(hass, entry)["input"], "sensor.missing"):
        await socket.send_json_auto_id({"type": COMMAND, "entity_id": entity_id})
        result = await socket.receive_json()
        assert not result["success"] and result["error"]["code"] == "unauthorized"
    assert not entry.runtime_data.levels.wanted


async def test_nothing_is_stored(
    hass: HomeAssistant,
    simulation: Simulation,
    setup_control: SetupControl,
    subscribe: Subscribe,
    caplog: pytest.LogCaptureFixture,
) -> None:
    device = LevelDevice()
    entry = await setup_control(device.configure, "persistent")
    states = {state.entity_id: state for state in hass.states.async_all()}
    diagnostics = await async_get_config_entry_diagnostics(hass, entry)
    client = await subscribe(entry)
    assert await client.event() == WAITING
    caplog.set_level(logging.DEBUG)
    caplog.clear()
    simulation.clients[-1].emit(LEFT)
    assert shown(await client.event())[0] == "running"
    assert {state.entity_id: state for state in hass.states.async_all()} == states
    assert not [record for record in caplog.records if "topping_control" in record.name]
    present = await async_get_config_entry_diagnostics(hass, entry)
    assert present.keys() == diagnostics.keys()
    assert "bands" not in json.dumps(present, default=str)
