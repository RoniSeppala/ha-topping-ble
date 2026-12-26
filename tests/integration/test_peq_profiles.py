"""Exercise the actions that add, rename and export PEQ profiles."""

import asyncio
import json
import logging
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any
from unittest.mock import patch

import probatio
import pytest
from bleak.exc import BleakError
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.util.yaml import load_yaml_dict

from custom_components.topping_control import transport
from custom_components.topping_control.const import DOMAIN

from .conftest import (
    PEQ_PRESET,
    SetupControl,
    SimulatedGatt,
    Simulation,
    decode_profile,
    decode_request,
    entity_ids,
    event_frame,
    reached,
    response_frame,
    settle,
    wait_until,
)
from .test_control import select, turn
from .test_input_level import question
from .test_peq import MODES, known_slot, short_waits
from .test_peq_edit import (
    COMPONENT,
    SIDES,
    EditDevice,
    act,
    attributes,
    drop,
    pause,
    set_filter,
    setup,
)
from .test_queue import failures, later

__all__ = ["short_waits"]

ADD, RENAME, EXPORT = "add_peq_profile", "rename_peq_profile", "export_peq_profile"
EVIDENCE = json.loads(
    (
        Path(__file__).parents[1] / "unit/fixtures/dx5_ii_peq_profile_evidence.json"
    ).read_bytes()
)
RECORDED = [record["data"] for record in EVIDENCE["added"]]
NAME = "Private name"
# What the app writes for a filter that is not used, from docs/control-protocol.md.
UNUSED = {"enable": 0, "type": 1, "gain": 0, "frequency": 1000, "q_val": 10_000}
FLAT = {
    "channel": 2,
    "gain": {side: {"enable": 1, "gain": 2**25} for side in SIDES},
    "filters": {side: [UNUSED] * 10 for side in SIDES},
}


# The simulated devices of the running test.
DEVICES: list[ProfileDevice] = []


class ProfileDevice(EditDevice):
    """Also add and rename profiles as docs/control-protocol.md says."""

    def __init__(self, slots: int = 7) -> None:
        super().__init__(slots)
        self.first: bytes | None = None
        # Called with the connection once it has the first frame.
        self.between: Callable[[SimulatedGatt], None] | None = None
        # What the write of the second frame does instead of arriving.
        self.second: Callable[[SimulatedGatt], Any] | None = None
        self.capacity = 260
        self.properties = ["write-without-response", "write"]
        # The device selects a new profile by itself some time after the reply.
        self.selects = True
        self.selection_delay = 0.0
        self.reports = True
        # Checked after every test, because an error here only reaches the integration.
        self.faults: list[str] = []
        DEVICES.append(self)

    def added(self, gatt: SimulatedGatt, data: dict[str, Any]) -> None:
        index = data["index"]
        if not index == len(self.slots) < 10:
            self.faults.append(f"profile {index} of {len(self.slots)} overwritten")
        self.slots.append(
            {
                "channel": data["channel"],
                "gain": {
                    side: {key: data[f"{side}_gain"][key] for key in ("enable", "gain")}
                    for side in SIDES
                },
                "filters": {
                    side: [
                        {key: item[key] for key in UNUSED}
                        for item in data[f"{side}_filters"]
                    ]
                    for side in SIDES
                },
            }
        )
        self.names.append(data["name"])

        def select_it() -> None:
            if self.selects:
                self.peq["peq_index"] = index + 1
            if self.reports:
                gatt.emit(event_frame(334, **self.content()))

        gatt.timers.append(
            asyncio.get_running_loop().call_later(self.selection_delay, select_it)
        )

    def configure(self, gatt: SimulatedGatt) -> None:
        super().configure(gatt)
        gatt.write.max_write_without_response_size = self.capacity
        gatt.write.properties = self.properties
        # A message that is not complete does not outlive its connection.
        self.first = None
        base = gatt.client.write_gatt_char.side_effect

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            sequence = payload[2:4]
            if sequence == b"\x00\x00":
                assert response is True and self.first is None
                self.first = payload
                await asyncio.sleep(0)
                if self.between is not None:
                    self.between(gatt)
                return
            if sequence == b"\xff\xff":
                assert response is True and self.first is not None
                if self.second is not None:
                    gatt.expected_setters.append(
                        (332, decode_profile(self.first, payload)["data"])
                    )
                    await self.second(gatt)
                    return
                request = decode_profile(self.first, payload)
                self.first = None
            else:
                if self.first is not None:
                    self.faults.append("a write between the frames of a profile")
                request = decode_request(payload)
            command, data = request["cmd"], request["data"]
            if command == 413:
                gatt.expected_answers.append(data["seq"])
                return
            if command not in (332, 340):
                await base(characteristic, payload, response=response)
                return
            self.log.append((command, data))
            gatt.expected_setters.append((command, data))
            self.old = self.content()
            if command == self.paused_at:
                self.reached_step.set()
                await self.release.wait()
            if command == self.lost_at:
                self.lost_at = None
                if self.effective:
                    self.apply(gatt, command, data)
                await gatt.disconnect()
                return
            if self.effective:
                self.apply(gatt, command, data)
            if self.after_edit is not None:
                self.after_edit(gatt)
            if command not in self.silent_to:
                gatt.emit(response_frame({**request, "type": 1, "data": {}}))

        gatt.client.write_gatt_char.side_effect = transmit

    def apply(self, gatt: SimulatedGatt, command: int, data: dict[str, Any]) -> None:
        if command == 332:
            self.added(gatt, data)
        else:
            self.names[data["index"]] = data["name"]


@pytest.fixture(autouse=True)
def private_names(caplog: pytest.LogCaptureFixture) -> Iterator[None]:
    """No name of a profile may reach the log, whatever happens."""
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_control")
    yield
    for record in caplog.get_records("call"):
        if record.name.startswith("custom_components.topping_control"):
            message = record.getMessage() + str(record.exc_text)
            assert NAME not in message and PEQ_PRESET not in message


@pytest.fixture(autouse=True)
def nothing_is_overwritten() -> Iterator[None]:
    """No test may end with a lost profile or a broken message."""
    DEVICES.clear()
    yield
    assert [fault for device in DEVICES for fault in device.faults] == []


async def add(hass: HomeAssistant, sensor: str, **values: object) -> None:
    await act(hass, sensor, ADD, **{"name": NAME, **values})


async def recovered(hass: HomeAssistant, sensor: str) -> None:
    """Home Assistant skips an entity that is not available without an error."""
    await wait_until(lambda: "slot" in attributes(hass, sensor))


async def rename(hass: HomeAssistant, sensor: str, **values: object) -> None:
    await act(hass, sensor, RENAME, **{"slot": "EQ2", "name": NAME, **values})


async def export(hass: HomeAssistant, sensor: str) -> dict[str, Any]:
    result = await hass.services.async_call(
        DOMAIN, EXPORT, {"entity_id": sensor}, blocking=True, return_response=True
    )
    assert result is not None
    response: Any = result[sensor]
    return dict(response)


def key_of(error: pytest.ExceptionInfo[HomeAssistantError]) -> str | None:
    assert error.value.translation_domain == DOMAIN
    return error.value.translation_key


def text_of(profile: dict[str, Any], preamp: float) -> str:
    """Write a recorded profile by hand, independently of the integration."""
    kinds = {1: "PK", 2: "LPQ", 3: "HPQ", 4: "LSC", 5: "HSC"}
    lines = [f"Preamp: {preamp} dB"]
    for number, item in enumerate(profile["left_filters"], 1):
        gain = "" if item["type"] in (2, 3) else f" Gain {item['gain'] / 10} dB"
        lines.append(
            f"Filter {number}: {'ON' if item['enable'] else 'OFF'} "
            f"{kinds[item['type']]} Fc {item['frequency']} Hz{gain} "
            f"Q {item['q_val'] / 10_000}"
        )
    return "\n".join(lines)


@MODES
async def test_a_flat_profile_goes_to_the_next_free_slot(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    before = device.snapshot()
    assert attributes(hass, sensor)["profiles"] == 7
    await add(hass, sensor)
    assert device.snapshot() == [*before, FLAT]
    # No command selects the slot.
    assert [command for command, _ in device.log] == [332]
    shown = attributes(hass, sensor)
    assert (shown["slot"], shown["profiles"]) == ("EQ8", 8)
    assert shown["names"]["EQ8"] == NAME
    assert shown["left"]["filters"][0]["enabled"] is False
    slot = entity_ids(hass, entry)["peq_index_control"]
    assert hass.states.is_state(slot, "EQ8")
    assert (device.settings["volume"], device.mute) == (151, 0)
    # The slots were read directly before the profile was written.
    commands = next(
        gatt.commands for gatt in simulation.clients if 332 in gatt.commands
    )
    index = commands.index(332)
    assert commands[index - 2 : index] == [278, 334]
    assert 334 in commands[index:] and 278 in commands[index:]
    # Everything goes on as usual.
    await set_filter(hass, sensor, slot="EQ8", filter=1, gain=-3)
    assert device.active["filters"]["left"][0]["gain"] == -30


@MODES
@pytest.mark.parametrize("number", [0, 1, 2])
async def test_an_imported_profile_equals_the_recorded_one(
    hass: HomeAssistant, mode: str, number: int, setup_control: SetupControl
) -> None:
    recorded = RECORDED[number]
    device = ProfileDevice(recorded["index"])
    _, sensor = await setup(hass, setup_control, device, mode, max_peq_boost=6)
    preamp = -6.0 if number else 0.0
    text = text_of(recorded, preamp)
    await add(hass, sensor, name=recorded["name"], text=text)
    ((command, sent),) = device.log
    assert command == 332
    for side in SIDES:
        gain = sent[f"{side}_gain"]
        # The app calculates with less precision.
        assert gain["gain"] == pytest.approx(recorded[f"{side}_gain"]["gain"], abs=24)
        gain["gain"] = recorded[f"{side}_gain"]["gain"]
    assert sent == recorded
    exported = await export(hass, sensor)
    assert exported == {
        "slot": f"EQ{recorded['index'] + 1}",
        "name": recorded["name"],
        "text": text,
    }


@MODES
@pytest.mark.parametrize("slot", ["EQ1", "EQ5"])
async def test_only_the_name_changes(
    hass: HomeAssistant, mode: str, slot: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    before, names = device.snapshot(), list(device.names)
    # The recorded name has a letter outside ASCII.
    name = next(
        record["data"]["name"]
        for record in EVIDENCE["renamed"]
        if not record["data"]["name"].isascii()
    )
    await rename(hass, sensor, slot=slot, name=name)
    index = int(slot[2:]) - 1
    names[index] = name
    assert device.log == [(340, {"index": index, "name": name})]
    assert (device.names, device.snapshot(), device.slot) == (names, before, 1)
    assert attributes(hass, sensor)["names"][slot] == name
    # The same name again needs no command.
    await rename(hass, sensor, slot=slot, name=name)
    assert len(device.log) == 1


@MODES
async def test_nothing_is_overwritten_after_an_unnoticed_change(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    # Something else added a profile, and the filters count as recent.
    await set_filter(hass, sensor, gain=-5)
    device.slots.append(json.loads(json.dumps(FLAT)))
    device.names.append("From the app")
    before = device.snapshot()
    await add(hass, sensor)
    assert device.log[-1][1]["index"] == 8
    assert device.snapshot() == [*before, FLAT]
    assert device.names[7:] == ["From the app", NAME]
    assert entry.runtime_data.peq.slots == 9


@MODES
async def test_a_profile_that_was_deleted_leaves_its_place(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice(10)
    _, sensor = await setup(hass, setup_control, device, mode)
    del device.slots[8:], device.names[8:]
    await add(hass, sensor)
    assert device.log[-1][1]["index"] == 8


@MODES
async def test_ten_profiles_are_the_most(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice(9)
    _, sensor = await setup(hass, setup_control, device, mode)
    await add(hass, sensor)
    assert attributes(hass, sensor)["profiles"] == 10
    with pytest.raises(HomeAssistantError) as error:
        await add(hass, sensor)
    assert key_of(error) == "peq_slots_full"
    assert len(device.log) == 1 and len(device.slots) == 10


@MODES
@pytest.mark.parametrize("action", [add, rename])
@pytest.mark.parametrize(
    "doubt",
    [
        # Fewer than the active second slot needs.
        lambda names: names[:1],
        # The second one is not the name of the active slot.
        lambda names: [names[0], "Another one", *names[2:]],
        lambda names: [*names[:3], 5, *names[4:]],
        lambda names: [*names, *names],
        lambda names: None,
    ],
    ids=["short", "other", "number", "many", "none"],
)
async def test_doubtful_names_are_refused(
    hass: HomeAssistant,
    mode: str,
    action: Any,
    doubt: Callable[[list[str]], object],
    setup_control: SetupControl,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    device = ProfileDevice()
    device.peq["peq_index"] = 2
    _, sensor = await setup(hass, setup_control, device, mode)
    content = {**device.content(), "names": doubt(device.names)}
    monkeypatch.setattr(device, "content", lambda: content)
    with pytest.raises(HomeAssistantError) as error:
        await action(hass, sensor)
    assert key_of(error) == "peq_unknown"
    assert device.log == []


@MODES
async def test_unreadable_slots_are_refused(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    device.readable = False
    for action in (add, rename):
        with pytest.raises(HomeAssistantError):
            await action(hass, sensor)
    assert device.log == []


@MODES
@pytest.mark.parametrize("on", [0, 1])
async def test_the_maximum_boost_applies_to_a_new_profile(
    hass: HomeAssistant, mode: str, on: int, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    device.peq["enable"] = on
    _, sensor = await setup(hass, setup_control, device, mode, max_peq_boost=2)
    loud = "Filter 1: ON PK Fc 1000 Hz Gain {} dB Q 1"
    with pytest.raises(HomeAssistantError) as error:
        await add(hass, sensor, text=loud.format(2.1))
    assert key_of(error) == "peq_boost_exceeded"
    assert error.value.translation_placeholders == {"boost": "2.1", "maximum": "2"}
    with pytest.raises(HomeAssistantError) as error:
        await add(hass, sensor, text="Preamp: 2.1 dB\n" + loud.format(0))
    assert key_of(error) == "peq_boost_exceeded"
    assert device.log == []
    await add(hass, sensor, text=loud.format(2))
    assert device.active["filters"]["right"][0]["gain"] == 20


@MODES
@pytest.mark.parametrize(
    ("status", "options", "both"),
    [
        # The volume limit of the active output applies to a new profile only.
        ({}, {"max_volume_hpa_bal": None}, False),
        ({"volume": 60}, {}, False),
        ({"mcu_version": 610}, {}, True),
        ({"xmos_version": 612}, {}, True),
        # The fixed level of the DAC mode was never tested with control.
        ({"mode": 1}, {}, True),
        ({"is_on": 0}, {}, True),
    ],
)
async def test_the_rules_for_control_apply(
    hass: HomeAssistant,
    mode: str,
    status: dict[str, object],
    options: dict[str, object],
    both: bool,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode, **options)
    device.settings.update(status)
    if mode == "persistent":
        await entry.runtime_data.async_refresh()
    with pytest.raises(HomeAssistantError):
        await add(hass, sensor)
    assert device.log == []
    if both:
        with pytest.raises(HomeAssistantError):
            await rename(hass, sensor)
        assert device.log == []


@pytest.mark.parametrize("action", [ADD, RENAME])
async def test_device_control_is_needed(
    hass: HomeAssistant, action: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, control_enabled=False)
    values = {"slot": "EQ2"} if action == RENAME else {}
    with pytest.raises(HomeAssistantError):
        await act(hass, sensor, action, name=NAME, **values)
    assert device.log == []
    # Reading is always possible.
    assert (await export(hass, sensor))["slot"] == "EQ1"


@pytest.mark.parametrize(
    "name",
    [
        "",
        " ",
        " a",
        "a ",
        "a" * 15,
        "a\nb",
        "a\u200db",
        "🎧",
        "Имя",
        "a\u00d7b",
        "\x7f",
    ],
)
@pytest.mark.parametrize("action", [ADD, RENAME])
async def test_other_names_are_refused(
    hass: HomeAssistant, action: str, name: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device)
    values = {"slot": "EQ2"} if action == RENAME else {}
    with pytest.raises(ServiceValidationError) as error:
        await act(hass, sensor, action, name=name, **values)
    assert key_of(error) == "peq_name"
    assert error.value.translation_placeholders == {"maximum": "14"}
    assert device.log == []


async def test_a_text_that_is_not_clear_is_refused_with_its_line(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device)
    text = "Preamp: -6 dB\nFilter 1: ON PK Fc 100 Hz Gain 1 dB Q 1\nFilter 2: ON {}"
    for line, key in (
        ("NO Fc 100 Hz Q 1", "peq_import_line"),
        ("PK Fc 100 Hz Gain 13 dB Q 1", "peq_import_range"),
    ):
        with pytest.raises(ServiceValidationError) as error:
            await add(hass, sensor, text=text.format(line))
        assert key_of(error) == key
        placeholders = error.value.translation_placeholders
        assert placeholders is not None and placeholders["line"] == "3"
    assert device.log == []


@pytest.mark.parametrize(
    ("action", "values"),
    [
        (ADD, {}),
        (ADD, {"name": "A", "slot": "EQ1"}),
        (RENAME, {"name": "A"}),
        (RENAME, {"slot": "EQ1"}),
        (RENAME, {"slot": "EQ11", "name": "A"}),
        (RENAME, {"slot": 1, "name": "A"}),
    ],
)
async def test_other_fields_are_refused_by_the_schema(
    hass: HomeAssistant,
    action: str,
    values: dict[str, object],
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device)
    with pytest.raises(probatio.Invalid):
        await act(hass, sensor, action, **values)
    assert device.log == []


@MODES
@pytest.mark.parametrize(
    ("capacity", "properties"),
    [
        (259, ["write-without-response", "write"]),
        (244, ["write-without-response", "write"]),
        (260, ["write-without-response"]),
    ],
)
async def test_a_connection_that_cannot_carry_a_profile(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    capacity: int,
    properties: list[str],
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    device.capacity, device.properties = capacity, properties
    _, sensor = await setup(hass, setup_control, device, mode)
    connections = len(simulation.clients)
    with pytest.raises(HomeAssistantError) as error:
        await add(hass, sensor)
    assert key_of(error) == "peq_profile_capacity"
    assert device.log == [] and device.first is None
    # Everything shorter still works, on the same connection if it stays open.
    await rename(hass, sensor)
    await set_filter(hass, sensor, gain=-5)
    assert [command for command, _ in device.log] == [340, 326]
    if mode == "persistent":
        assert len(simulation.clients) == connections


async def fail(gatt: SimulatedGatt) -> None:
    raise BleakError("synthetic")


async def hang(gatt: SimulatedGatt) -> None:
    await asyncio.Event().wait()


async def lose(gatt: SimulatedGatt) -> None:
    await gatt.disconnect()


@MODES
@pytest.mark.parametrize("second", [fail, hang, lose])
async def test_a_failed_second_frame_ends_the_connection(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    second: Any,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    before = device.snapshot()
    device.second = second
    with (
        patch.object(transport, "WRITE_TIMEOUT", 0.1),
        pytest.raises(HomeAssistantError) as error,
    ):
        await add(hass, sensor)
    assert key_of(error) == "maybe_added"
    device.second = None
    (used,) = (gatt for gatt in simulation.clients if 332 in gatt.commands)
    # Nothing follows on this connection, not even the end of the subscription.
    await wait_until(lambda: not used.client.is_connected)
    assert used.commands[-1] == 332
    used.client.stop_notify.assert_not_awaited()
    await known_slot(entry, 1)
    assert device.snapshot() == before and device.log == []
    # The next connection is clean, and nothing was repeated.
    await recovered(hass, sensor)
    await add(hass, sensor)
    assert simulation.clients[-1] is not used
    assert [command for command, _ in device.log] == [332]
    assert len(device.slots) == 8


@MODES
@pytest.mark.parametrize("end", ["cancel", "unload", "drop"])
async def test_an_end_between_both_frames(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    end: str,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    before = device.snapshot()
    held, never = asyncio.Event(), asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        write = gatt.client.write_gatt_char.side_effect

        async def hold(characteristic: Any, payload: bytes, *, response: bool) -> None:
            await write(characteristic, payload, response=response)
            if payload[2:4] == b"\x00\x00":
                # The device has it, but the confirmation of the write is missing.
                gatt.incomplete_profile = gatt.control = True
                held.set()
                await never.wait()

        gatt.client.write_gatt_char.side_effect = hold

    simulation.configure = configure
    if mode == "persistent":
        configure(simulation.clients[-1])
    (request,) = await later(add(hass, sensor))
    await reached(held)
    used = simulation.clients[-1]
    if end == "cancel":
        request.cancel()
    elif end == "drop":
        drop(used)
    else:
        assert await hass.config_entries.async_unload(entry.entry_id)
    (result,) = await asyncio.gather(request, return_exceptions=True)
    if end == "cancel":
        assert isinstance(result, asyncio.CancelledError)
    else:
        assert isinstance(result, HomeAssistantError)
        assert result.translation_key == "maybe_added"
    await wait_until(lambda: not used.client.is_connected)
    last = used.client.write_gatt_char.call_args.args[1]
    assert last[2:4] == b"\x00\x00"
    used.client.stop_notify.assert_not_awaited()
    assert device.snapshot() == before and device.log == []
    if end != "unload":
        simulation.configure = device.configure
        await known_slot(entry, 1)
        await recovered(hass, sensor)
        await add(hass, sensor)
        assert [command for command, _ in device.log] == [332]


@pytest.mark.parametrize("fails", [False, True])
async def test_no_answer_goes_between_the_frames(
    hass: HomeAssistant,
    simulation: Simulation,
    fails: bool,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, "persistent")
    leave = entry.runtime_data.levels.subscribe(lambda _: None)
    try:
        used = simulation.clients[-1]
        used.emit(question(1))
        await wait_until(lambda: used.expected_answers == [1])
        # The device asks after the first frame, whose answer has to wait.
        device.between = lambda gatt: gatt.emit(question(2))
        if fails:

            async def slow(gatt: SimulatedGatt) -> None:
                await settle()
                raise BleakError("synthetic")

            device.second = slow
            with pytest.raises(HomeAssistantError) as error:
                await add(hass, sensor)
            assert key_of(error) == "maybe_added"
            await settle()
            assert used.commands[-1] == 332
            assert used.expected_answers == [1]
            device.second = None
            await known_slot(entry, 1)
        else:
            await add(hass, sensor)
            await wait_until(lambda: used.expected_answers == [1, 2])
            commands = used.commands
            assert commands[commands.index(332) + 1] == 413
    finally:
        leave()


@MODES
@pytest.mark.parametrize("effective", [True, False])
@pytest.mark.parametrize("command", [332, 340])
@pytest.mark.parametrize("problem", ["lost", "silent"])
async def test_a_missing_reply_is_uncertain_and_nothing_is_repeated(
    hass: HomeAssistant,
    mode: str,
    effective: bool,
    command: int,
    problem: str,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    device.effective = effective
    if problem == "lost":
        device.lost_at = command
    else:
        device.silent_to.add(command)
    with pytest.raises(HomeAssistantError) as error:
        await (add if command == 332 else rename)(hass, sensor)
    assert key_of(error) == ("maybe_added" if command == 332 else "maybe_renamed")
    placeholders = error.value.translation_placeholders
    assert placeholders is not None and placeholders["error"]
    assert NAME not in str(error.value)
    await known_slot(entry, device.slot)
    assert [number for number, _ in device.log] == [command]
    if mode == "persistent":
        names = device.names
        await wait_until(
            lambda: (
                list(attributes(hass, sensor)["names"].values()) == names
                and attributes(hass, sensor)["profiles"] == len(names)
            )
        )


@MODES
@pytest.mark.parametrize("reports", [True, False])
async def test_a_late_selection(
    hass: HomeAssistant, mode: str, reports: bool, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    # Recorded: 1.3 to 1.7 s after the first frame.
    device.selection_delay, device.reports = 0.2, reports
    _, sensor = await setup(hass, setup_control, device, mode)
    with patch.object(transport, "FOLLOW_UP_TIMEOUT", 0.4):
        await add(hass, sensor)
    assert attributes(hass, sensor)["slot"] == "EQ8"


@MODES
async def test_a_profile_that_is_not_selected_is_an_error(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    device.selects = device.reports = False
    entry, sensor = await setup(hass, setup_control, device, mode)
    with pytest.raises(HomeAssistantError) as error:
        await add(hass, sensor)
    assert key_of(error) == "maybe_added"
    assert "It has 8 PEQ profiles, and EQ1 is active" in str(error.value)
    assert [command for command, _ in device.log] == [332]
    # What was read is shown.
    await known_slot(entry, 1)
    await wait_until(lambda: attributes(hass, sensor)["profiles"] == 8)


def other_filter(device: ProfileDevice) -> None:
    device.slots[-1]["filters"]["right"][9]["gain"] = 1


def other_preamp(device: ProfileDevice) -> None:
    device.slots[-1]["gain"]["left"]["gain"] -= 1


def other_channel(device: ProfileDevice) -> None:
    device.slots[-1]["channel"] = 0


def other_name(device: ProfileDevice) -> None:
    device.names[-1] = "Cut off"


def neighbour(device: ProfileDevice) -> None:
    device.names[3] = "Another one"


def one_more(device: ProfileDevice) -> None:
    device.slots.append(json.loads(json.dumps(FLAT)))
    device.names.append("One more")


@MODES
@pytest.mark.parametrize(
    "difference",
    [other_filter, other_preamp, other_channel, other_name, neighbour, one_more],
)
async def test_every_difference_of_a_new_profile_is_an_error(
    hass: HomeAssistant,
    mode: str,
    difference: Callable[[ProfileDevice], None],
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    device.after_edit = lambda gatt: difference(device)
    with pytest.raises(HomeAssistantError) as error:
        await add(hass, sensor)
    assert key_of(error) == "maybe_added"
    count = 9 if difference is one_more else 8
    assert f"It has {count} PEQ profiles, and EQ8 is active" in str(error.value)
    assert [command for command, _ in device.log] == [332]


@MODES
@pytest.mark.parametrize("change", [{"volume": 60}, {"headphone_gain": 1}])
@pytest.mark.parametrize("action", [add, rename])
async def test_another_change_at_the_same_time_is_an_error(
    hass: HomeAssistant,
    mode: str,
    change: dict[str, object],
    action: Any,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    device.after_edit = lambda gatt: device.settings.update(change)
    with pytest.raises(HomeAssistantError):
        await action(hass, sensor)
    assert len(device.log) == 1


@MODES
async def test_an_outdated_answer_is_read_once_more(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    device.outdated = 1
    await rename(hass, sensor)
    assert attributes(hass, sensor)["names"]["EQ2"] == NAME
    device.after_edit = lambda gatt: setattr(device, "outdated", 1)
    await add(hass, sensor, name="Next")
    assert attributes(hass, sensor)["names"]["EQ8"] == "Next"


@MODES
@pytest.mark.parametrize("index", [0, 1, 4])
async def test_a_rename_needs_the_names_that_were_shown(
    hass: HomeAssistant, mode: str, index: int, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    # Only the raw names differ, because the shown ones have no hidden characters.
    device.names[index] += "\u200b"
    with pytest.raises(HomeAssistantError) as error:
        await rename(hass, sensor)
    assert key_of(error) == "peq_profile_changed"
    assert device.log == []


@MODES
async def test_a_slot_that_does_not_exist_is_not_renamed(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    with pytest.raises(HomeAssistantError) as error:
        await rename(hass, sensor, slot="EQ8")
    assert key_of(error) == "peq_slot_missing"
    # Without names, nobody knows which profile was meant.
    entry.runtime_data.peq.forget_names()
    with pytest.raises(HomeAssistantError) as error:
        await rename(hass, sensor)
    assert key_of(error) == "peq_unknown"
    assert device.log == []


@MODES
async def test_the_order_with_other_requests(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    mute = entity_ids(hass, entry)["mute_control"]
    first = await pause(device, 332, add(hass, sensor))
    others = await later(
        set_filter(hass, sensor, slot="EQ1", gain=-5),
        turn(hass, mute, 1),
    )
    await settle()
    device.release.set()
    results = await asyncio.gather(first, *others, return_exceptions=True)
    # Mute goes first, and the edit is meant for the profile from before.
    assert results[0] is None and results[2] is None
    assert isinstance(results[1], HomeAssistantError)
    assert [command for command, _ in device.log] == [332, 260]
    assert device.mute == 1


@MODES
async def test_only_the_same_request_in_a_row_counts_once(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice(8)
    _, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 332, add(hass, sensor))
    # A second click, two other profiles, and one of which there is no space for.
    others = await later(
        add(hass, sensor), add(hass, sensor, name="B"), add(hass, sensor, name="C")
    )
    device.release.set()
    results = await asyncio.gather(first, *others, return_exceptions=True)
    assert results[:3] == [None] * 3
    assert isinstance(results[3], HomeAssistantError)
    assert results[3].translation_key == "peq_slots_full"
    assert [(data["index"], data["name"]) for _, data in device.log] == [
        (8, NAME),
        (9, "B"),
    ]


@MODES
@pytest.mark.parametrize(("command", "action"), [(332, add), (340, rename)])
async def test_mute_in_between_does_not_repeat_the_same_request(
    hass: HomeAssistant,
    mode: str,
    command: int,
    action: Any,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    mute = entity_ids(hass, entry)["mute_control"]
    first = await pause(device, command, action(hass, sensor))
    others = await later(
        action(hass, sensor), turn(hass, mute, 1), action(hass, sensor)
    )
    await settle()
    device.reached_step.clear()
    device.paused_at = 260
    device.release.set()
    await first
    device.release.clear()
    await reached(device.reached_step)
    # They have their result already, so a failure of mute cannot change it.
    assert others[0].done() and others[2].done()
    device.paused_at = None
    device.release.set()
    assert await asyncio.gather(*others) == [None] * 3
    assert [sent for sent, _ in device.log] == [command, 260]
    assert device.mute == 1


@MODES
@pytest.mark.parametrize("action", [add, rename])
@pytest.mark.parametrize("end", ["running", "newest", "unload", "standby"])
async def test_every_same_request_hears_that_it_may_have_been_sent(
    hass: HomeAssistant,
    mode: str,
    action: Any,
    end: str,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    command = 332 if action is add else 340
    text = "maybe_added" if action is add else "maybe_renamed"
    others = []
    if end == "newest":
        # Two of them wait for something else, and the later one is sent for both.
        blocker = await pause(device, 326, set_filter(hass, sensor, gain=-5))
        same, sent = await later(action(hass, sensor), action(hass, sensor))
        await settle()
        device.reached_step.clear()
        device.paused_at = command
        device.release.set()
        await blocker
        device.release.clear()
        await reached(device.reached_step)
        device.paused_at = None
    else:
        sent = await pause(device, command, action(hass, sensor))
        (same,) = await later(action(hass, sensor))
        await settle()
    if end == "unload":
        assert await hass.config_entries.async_unload(entry.entry_id)
    elif end == "standby":
        others = await later(turn(hass, entity_ids(hass, entry)["power_control"], 0))
        await settle()
        assert same.done()
    else:
        sent.cancel()
    device.release.set()
    results = await asyncio.gather(sent, same, *others, return_exceptions=True)
    if end == "unload":
        assert isinstance(results[0], HomeAssistantError)
        assert results[0].translation_key == text
    elif end != "standby":
        assert isinstance(results[0], asyncio.CancelledError)
    assert isinstance(results[1], HomeAssistantError)
    assert results[1].translation_key == text
    # The change was written once.
    assert [item for item, _ in device.log].count(command) == 1


@pytest.mark.parametrize("action", [add, rename])
async def test_a_message_that_begins_while_the_write_waits(
    hass: HomeAssistant,
    simulation: Simulation,
    action: Any,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, "persistent")
    leave = entry.runtime_data.levels.subscribe(lambda _: None)
    used = simulation.clients[-1]
    write = used.client.write_gatt_char.side_effect
    answering, release = asyncio.Event(), asyncio.Event()

    async def slow(characteristic: Any, payload: bytes, *, response: bool) -> None:
        whole = payload[2:4] == b"\xff\xff" or decode_request(payload)
        if isinstance(whole, dict) and whole["cmd"] == 413:
            answering.set()
            await release.wait()
        await write(characteristic, payload, response=response)
        if isinstance(whole, dict) and whole["cmd"] == 334:
            # Its answer takes the lock before the change does.
            used.emit(question(1))

    used.client.write_gatt_char.side_effect = slow
    try:
        (request,) = await later(action(hass, sensor))
        await reached(answering)
        await settle()
        # Something else added a profile. Its report arrives in two parts.
        device.slots.append(device.slots[0])
        device.names.append("Other")
        report = event_frame(334, **device.content())
        used.emit(report[:200])
        release.set()
        await settle()
        assert device.log == [] and not request.done()
        used.emit(report[200:])
        with pytest.raises(HomeAssistantError) as error:
            await request
        assert key_of(error) == "peq_unknown"
        assert device.log == [] and len(device.slots) == 8
    finally:
        release.set()
        leave()


@MODES
@pytest.mark.parametrize("action", [add, rename])
async def test_a_slow_answer_does_not_outdate_the_status(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    action: Any,
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    loop = asyncio.get_running_loop()
    now = loop.time
    passed = 0.0

    def slow(_: SimulatedGatt) -> None:
        nonlocal passed
        passed = 1.5

    device.interrupt[334] = slow
    with patch.object(loop, "time", lambda: now() + passed):
        await action(hass, sensor)
    command = 332 if action is add else 340
    assert [item for item, _ in device.log] == [command]
    commands = next(
        gatt.commands for gatt in simulation.clients if command in gatt.commands
    )
    index = commands.index(command)
    assert commands[index - 3 : index] == [278, 334, 278]


@MODES
async def test_a_newer_name_replaces_one_that_waits(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    control = entity_ids(hass, entry)["peq_index_control"]
    first = await pause(device, 330, select(hass, control, "EQ3"))
    others = await later(
        rename(hass, sensor, name="Older"), rename(hass, sensor, name="Newer")
    )
    device.release.set()
    results = await asyncio.gather(first, *others, return_exceptions=True)
    assert failures(results) == [None] * 3
    assert device.log[1:] == [(340, {"index": 1, "name": "Newer"})]


async def test_export_sends_nothing(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device, "persistent")
    writes = [gatt.commands for gatt in simulation.clients]
    result = await export(hass, sensor)
    assert result.keys() == {"slot", "name", "text"}
    assert (result["slot"], result["name"]) == ("EQ1", f"{PEQ_PRESET} 1")
    lines = result["text"].splitlines()
    assert lines[:3] == [
        "Preamp: -6.0 dB",
        "Filter 1: ON PK Fc 100 Hz Gain -0.1 dB Q 0.7069",
        "Filter 2: ON LSC Fc 200 Hz Gain -0.2 dB Q 0.7068",
    ]
    assert len(lines) == 11
    assert [gatt.commands for gatt in simulation.clients] == writes
    # Both channels have to be equal.
    device.slots[0]["channel"] = 0
    device.slots[0]["filters"]["left"][0]["gain"] = -50
    entry.runtime_data.peq.stale = True
    await set_filter(hass, sensor, channel="left", filter=2, gain=-1)
    with pytest.raises(HomeAssistantError) as error:
        await export(hass, sensor)
    assert key_of(error) == "peq_export_unsupported"
    entry.runtime_data.peq.forget_slot()
    with pytest.raises(HomeAssistantError) as error:
        await export(hass, sensor)
    assert key_of(error) == "peq_unknown"


@pytest.mark.parametrize(
    ("action", "values"),
    [(ADD, {"name": "A"}), (RENAME, {"name": "A", "slot": "EQ1"}), (EXPORT, {})],
)
async def test_every_target_is_checked_first(
    hass: HomeAssistant,
    action: str,
    values: dict[str, object],
    setup_control: SetupControl,
) -> None:
    device = ProfileDevice()
    entry, sensor = await setup(hass, setup_control, device)
    other = entity_ids(hass, entry)["input"]
    with pytest.raises(ServiceValidationError) as error:
        await hass.services.async_call(
            DOMAIN,
            action,
            {"entity_id": [sensor, other], **values},
            blocking=True,
            return_response=action == EXPORT,
        )
    assert key_of(error) == "no_peq"
    assert device.log == []


def test_the_forms_match_the_actions() -> None:
    actions = load_yaml_dict(str(COMPONENT / "services.yaml"))
    texts = json.loads((COMPONENT / "translations/en.json").read_bytes())["services"]
    icons = json.loads((COMPONENT / "icons.json").read_bytes())["services"]
    assert actions.keys() == texts.keys() == icons.keys()
    for action, required in (
        (ADD, {"name": True, "text": False}),
        (RENAME, {"slot": True, "name": True}),
        (EXPORT, {}),
    ):
        fields = actions[action].get("fields", {})
        assert {
            name: field.get("required", False) for name, field in fields.items()
        } == required
        assert texts[action].get("fields", {}).keys() == required.keys()
    slots = actions[RENAME]["fields"]["slot"]["selector"]["select"]["options"]
    assert slots == [f"EQ{number}" for number in range(1, 11)]
