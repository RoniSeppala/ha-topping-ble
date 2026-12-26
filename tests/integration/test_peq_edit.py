"""Exercise the actions that change a filter or the preamp of the active PEQ slot."""

import asyncio
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any
from unittest.mock import patch

import probatio
import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry
from homeassistant.util.yaml import load_yaml_dict

from custom_components.topping_control import coordinator, transport
from custom_components.topping_control.const import DOMAIN

from .conftest import (
    PEQ_PRESET,
    SetupControl,
    SimulatedGatt,
    Simulation,
    advertise,
    decode_request,
    entity_ids,
    event_frame,
    reached,
    response_frame,
    settle,
    wait_until,
)
from .test_control import select, turn
from .test_peq import MODES, PeqDevice, known_slot, set_volume, short_waits
from .test_queue import failures, later
from .test_recall import press

__all__ = ["short_waits"]

COMPONENT = Path(__file__).parents[2] / "custom_components/topping_control"
LIMITS = {"max_volume_hpa_bal": 100, "max_volume_lo_bal": 140}
CODES = {"both": 2, "left": 0, "right": 1}
SIDES = ("left", "right")
EDITS = (326, 328, 342)
# About -6 dB, but not the exact number, like those of the app.
PREAMP = 16_817_010
type Change = tuple[object, ...]


def filters() -> list[dict[str, int]]:
    """Return ten filters which all differ, and which add nothing."""
    kinds = (1, 4, 5, 1, 1, 4, 5, 1, 1, 1)
    return [
        {
            "enable": 1,
            "type": kind,
            "gain": -number,
            "frequency": 100 * number,
            "q_val": 7070 - number,
        }
        for number, kind in enumerate(kinds, 1)
    ]


class EditDevice(PeqDevice):
    """Store complete slots and change them as docs/control-protocol.md says."""

    def __init__(self, slots: int = 8) -> None:
        super().__init__()
        self.names = [f"{PEQ_PRESET} {number}" for number in range(1, slots + 1)]
        self.slots: list[dict[str, Any]] = [
            {
                "channel": 2,
                "gain": {side: {"enable": 1, "gain": PREAMP} for side in SIDES},
                "filters": {side: filters() for side in SIDES},
            }
            for _ in range(slots)
        ]
        # The single channel that the last 342 selected.
        self.selected = 2
        # Every command in its order, but no query.
        self.log: list[tuple[int, dict[str, Any]]] = []
        # Whether an edit takes effect, and what else it does then.
        self.effective = True
        self.after_edit: Callable[[SimulatedGatt], None] | None = None
        # The commands that the device receives, but does not answer.
        self.silent_to: set[int] = set()
        # The connection ends when the command arrives.
        self.lost_at: int | None = None
        # How many queries are still answered with the slot from before an edit.
        self.outdated = 0
        self.old: dict[str, Any] | None = None
        self.paused_at: int | None = None
        # How many seconds the device takes for a command.
        self.delays: dict[int, float] = {}

    @property
    def active(self) -> dict[str, Any]:
        return self.slots[self.slot - 1]

    @property
    def edits(self) -> list[tuple[int, dict[str, Any]]]:
        return [(command, data) for command, data in self.log if command in EDITS]

    def content(self) -> dict[str, object]:
        content = {
            "names": self.names,
            "peq": {
                "index": self.slot - 1 if self.readable else 100,
                "name": self.names[self.slot - 1],
                **self.active,
            },
        }
        result: dict[str, object] = json.loads(json.dumps(content))
        return result

    def snapshot(self) -> list[dict[str, Any]]:
        result: list[dict[str, Any]] = json.loads(json.dumps(self.slots))
        return result

    def change(self, command: int, data: dict[str, int]) -> None:
        """Apply an edit to the stored slot."""
        if command == 342:
            self.selected = data["channel"]
            self.active["channel"] = 2 if data["channel"] == 2 else 0
            return
        stored = self.slots[data["peq_index"]]
        # The only combinations that were tested.
        assert data["peq_index"] == self.slot - 1
        assert data["l_or_r"] == self.selected
        for side in SIDES if data["l_or_r"] == 2 else [SIDES[data["l_or_r"]]]:
            if command == 328:
                gain = {field: data[field] for field in ("enable", "gain")}
                stored["gain"][side] = gain
            else:
                stored["filters"][side][data["fir_index"]] = {
                    field: data[field]
                    for field in ("enable", "type", "gain", "frequency", "q_val")
                }

    def configure(self, gatt: SimulatedGatt) -> None:
        super().configure(gatt)
        base = gatt.client.write_gatt_char.side_effect

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            request = decode_request(payload)
            command, data = request["cmd"], request["data"]
            if command not in (278, 334):
                self.log.append((command, data))
            if command == self.lost_at:
                self.lost_at = None
                if command in EDITS:
                    gatt.expected_setters.append((command, data))
                    if self.effective:
                        self.change(command, data)
                elif command == 334:
                    gatt.peq_queries += 1
                await gatt.disconnect()
                return
            if command == self.paused_at:
                self.reached_step.set()
                await self.release.wait()
            await asyncio.sleep(self.delays.get(command, 0))
            if command == 334 and self.old is not None and self.outdated:
                self.outdated -= 1
                old = self.old
                with patch.object(self, "content", lambda: old):
                    await base(characteristic, payload, response=response)
                return
            if command not in EDITS:
                await base(characteristic, payload, response=response)
                return
            gatt.expected_setters.append((command, data))
            if command in self.interrupt:
                self.interrupt.pop(command)(gatt)
            if command != 342:
                self.old = self.content()
            if self.effective:
                self.change(command, data)
            if self.after_edit is not None and command != 342:
                self.after_edit(gatt)
            if command not in self.silent_to:
                # Recorded: the reply to an edit does not repeat it.
                reply = data if command == 342 else {}
                gatt.emit(response_frame({**request, "type": 1, "data": reply}))

        gatt.client.write_gatt_char.side_effect = transmit


def changes(before: Any, after: Any, *path: object) -> set[Change]:
    """Return the path of every value which differs, with its new value."""
    if isinstance(before, dict):
        assert before.keys() == after.keys()
        pairs = [(key, before[key], after[key]) for key in before]
    elif isinstance(before, list):
        assert len(before) == len(after)
        pairs = [
            (index, *pair) for index, pair in enumerate(zip(before, after, strict=True))
        ]
    else:
        return set() if before == after else {(*path, after)}
    return set().union(*(changes(old, new, *path, key) for key, old, new in pairs))


async def act(
    hass: HomeAssistant, entity_id: str | list[str], action: str, **values: object
) -> None:
    await hass.services.async_call(
        DOMAIN, action, {"entity_id": entity_id, **values}, blocking=True
    )


async def set_filter(hass: HomeAssistant, entity_id: str, **values: object) -> None:
    await act(hass, entity_id, "set_peq_filter", **{"filter": 3, **values})


async def set_preamp(hass: HomeAssistant, entity_id: str, **values: object) -> None:
    await act(hass, entity_id, "set_peq_preamp", **values)


def attributes(hass: HomeAssistant, entity_id: str) -> dict[str, Any]:
    state = hass.states.get(entity_id)
    assert state is not None
    return dict(state.attributes)


async def setup(
    hass: HomeAssistant,
    setup_control: SetupControl,
    device: EditDevice,
    mode: str = "fresh",
    **options: object,
) -> tuple[ConfigEntry, str]:
    """Return the entry and its sensor, once the slot is known."""
    entry = await setup_control(device.configure, mode, **{**LIMITS, **options})
    await known_slot(entry, device.slot)
    await hass.async_block_till_done()
    return entry, entity_ids(hass, entry)["peq_boost"]


def drop(gatt: SimulatedGatt) -> None:
    """End the connection from the side of the device."""
    gatt.client.is_connected = False
    for timer in gatt.timers:
        timer.cancel()
    assert gatt.disconnected is not None
    gatt.disconnected(gatt.client)


@MODES
@pytest.mark.parametrize("channel", ["both", "left", "right", None])
@pytest.mark.parametrize(
    ("values", "stored"),
    [
        ({"gain": -3.5}, {"gain": -35}),
        ({"frequency": 2500}, {"frequency": 2500}),
        ({"q": 1.41}, {"q_val": 14_100}),
        ({"enabled": False}, {"enable": 0}),
        # Another type resets the gain, if none is given.
        ({"type": "peaking"}, {"type": 1, "gain": 0}),
        ({"type": "low_pass"}, {"type": 2, "gain": 0}),
        ({"type": "high_pass"}, {"type": 3, "gain": 0}),
        ({"type": "low_shelf", "gain": -2}, {"type": 4, "gain": -20}),
        (
            {"enabled": True, "type": "peaking", "frequency": 20, "gain": -12, "q": 15},
            {"type": 1, "frequency": 20, "gain": -120, "q_val": 150_000},
        ),
    ],
)
async def test_only_the_named_filter_changes(
    hass: HomeAssistant,
    mode: str,
    channel: str | None,
    values: dict[str, object],
    stored: dict[str, int],
    setup_control: SetupControl,
) -> None:
    device = EditDevice()
    device.peq["peq_index"] = 5
    _, sensor = await setup(hass, setup_control, device, mode)
    before = device.snapshot()
    named = {} if channel is None else {"channel": channel}
    await set_filter(hass, sensor, slot="EQ5", **named, **values)
    code = CODES[channel or "both"]
    expected: set[Change] = {
        (4, "filters", side, 2, field, value)
        for side in SIDES
        if channel in (None, "both", side)
        for field, value in stored.items()
    }
    if code != 2:
        expected.add((4, "channel", 0))
    assert changes(before, device.snapshot()) == expected
    commands = [command for command, _ in device.log]
    assert commands == ([326] if code == 2 else [342, 326])
    assert (device.settings["volume"], device.mute) == (151, 0)
    # The attributes have the new values when the call returns.
    shown = attributes(hass, sensor)
    assert shown["channels"] == ("together" if code == 2 else "separate")
    for side in SIDES:
        item = device.slots[4]["filters"][side][2]
        assert shown[side]["filters"][2] == {
            "filter": 3,
            "enabled": item["enable"] == 1,
            "type": {
                1: "peaking",
                2: "low_pass",
                3: "high_pass",
                4: "low_shelf",
                5: "high_shelf",
            }[item["type"]],
            "frequency": item["frequency"],
            "gain": item["gain"] / 10,
            "q": item["q_val"] / 10_000,
        }


async def test_a_filter_and_the_preamp_can_be_written_back_as_they_were_read(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device)
    shown = attributes(hass, sensor)
    slot, item, preamp = (
        shown["slot"],
        shown["left"]["filters"][2],
        shown["left"]["preamp"],
    )
    before = device.snapshot()
    await set_filter(hass, sensor, slot=slot, **{**item, "gain": -5})
    await set_preamp(hass, sensor, slot=slot, **{**preamp, "gain": -9})
    # The action keeps two decimals of Q.
    written = {**item, "gain": -5, "q": round(item["q"], 2)}
    assert attributes(hass, sensor)["left"]["filters"][2] == written
    assert attributes(hass, sensor)["left"]["preamp"] == {**preamp, "gain": -9}
    await set_filter(hass, sensor, slot=slot, **item)
    await set_preamp(hass, sensor, slot=slot, **preamp)
    # Q goes back with two decimals and the preamp in the steps of the action.
    for _, kind, _, *field, value in changes(before, device.snapshot()):
        if kind == "filters":
            assert field[-1] == "q_val"
            assert abs(value - round(item["q"] * 10_000)) <= 50
        else:
            assert (kind, field) == ("gain", ["gain"])
    assert attributes(hass, sensor)["left"]["preamp"] == preamp


@MODES
@pytest.mark.parametrize("channel", ["both", "left", "right"])
@pytest.mark.parametrize(
    ("values", "gain", "enable"),
    [
        # Captured from the app for these values, which differ by up to 24.
        ({"gain": -12}, 8_428_493, 1),
        ({"gain": -2.5}, 25_162_267, 1),
        ({"gain": -2, "enabled": True}, 26_653_224, 1),
        # A preamp that is not named goes back exactly.
        ({"enabled": False}, PREAMP, 0),
    ],
)
async def test_only_the_preamp_changes(
    hass: HomeAssistant,
    mode: str,
    channel: str,
    values: dict[str, object],
    gain: int,
    enable: int,
    setup_control: SetupControl,
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode, max_peq_boost=6)
    before = device.snapshot()
    await set_preamp(hass, sensor, channel=channel, **values)
    for side in SIDES:
        stored = device.slots[0]["gain"][side]
        if channel not in ("both", side):
            assert stored == {"enable": 1, "gain": PREAMP}
            continue
        assert stored["enable"] == enable
        assert abs(stored["gain"] - gain) <= (0 if "gain" not in values else 24)
        assert attributes(hass, sensor)[side]["preamp"]["enabled"] is (enable == 1)
    paths = {change[:3] for change in changes(before, device.snapshot())}
    edited = SIDES if channel == "both" else (channel,)
    expected: set[Change] = {(0, "gain", side) for side in edited}
    if channel != "both":
        expected.add((0, "channel", 0))
    assert paths == expected


@MODES
async def test_channels_are_separated_and_joined_again(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    await set_filter(hass, sensor, channel="left", gain=-4)
    assert attributes(hass, sensor)["channels"] == "separate"
    sent = len(device.log)
    with pytest.raises(HomeAssistantError, match="left and the right channel differ"):
        await set_filter(hass, sensor, channel="both", gain=-5)
    assert len(device.log) == sent
    await set_filter(hass, sensor, channel="right", gain=-4)
    assert attributes(hass, sensor)["channels"] == "separate"
    # The channels are equal now.
    await set_filter(hass, sensor, channel="both", gain=-5)
    assert attributes(hass, sensor)["channels"] == "together"
    assert [data["channel"] for command, data in device.log if command == 342] == [
        *(0, 1, 2)
    ]
    device.log.clear()
    await set_filter(hass, sensor, channel="both", gain=-6)
    assert [command for command, _ in device.log] == [326]


@MODES
async def test_the_same_values_send_nothing(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    await set_filter(hass, sensor, gain=-0.3, type="high_shelf", enabled=True)
    assert device.log == []


FILTER, GAIN = "set_peq_filter", "set_peq_preamp"


@pytest.mark.parametrize(
    ("action", "values", "key"),
    [
        (FILTER, {"filter": 1}, "peq_nothing"),
        (GAIN, {}, "peq_nothing"),
        (FILTER, {"filter": 0, "gain": 0}, "peq_range"),
        (FILTER, {"filter": 11, "gain": 0}, "peq_range"),
        (FILTER, {"filter": 1.5, "gain": 0}, "peq_range"),
        *[
            (action, {"filter": 1, "gain": gain}, "peq_range")
            for action in (FILTER, GAIN)
            for gain in (12.1, -12.1, True, "3", float("nan"), float("inf"))
        ],
        *[
            (FILTER, {"filter": 1, "frequency": value}, "peq_range")
            for value in (19, 20_001, True, "100", float("nan"), float("inf"))
        ],
        *[
            (FILTER, {"filter": 1, "q": value}, "peq_range")
            for value in (0.09, 15.01, True, "1", float("nan"), float("inf"))
        ],
        (
            FILTER,
            {"filter": 1, "type": "low_pass", "gain": -1},
            "peq_filter_gain",
        ),
        (
            FILTER,
            {"filter": 1, "type": "high_pass", "gain": 0.1},
            "peq_filter_gain",
        ),
        (FILTER, {"filter": 1, "slot": "EQ2", "gain": -1}, "peq_slot_changed"),
        (FILTER, {"filter": 1, "slot": "EQ9", "gain": -1}, "peq_slot_missing"),
        (GAIN, {"slot": "EQ2", "gain": -7}, "peq_slot_changed"),
        (FILTER, {"filter": 1, "gain": 12}, "peq_boost_exceeded"),
        (FILTER, {"filter": 2, "q": 4}, "peq_boost_exceeded"),
        (FILTER, {"filter": 1, "type": "low_pass", "q": 15}, "peq_boost_exceeded"),
        (GAIN, {"gain": 0.1}, "peq_boost_exceeded"),
        (GAIN, {"enabled": False, "gain": 6}, "peq_boost_exceeded"),
    ],
)
@MODES
async def test_refused_values_write_nothing(
    hass: HomeAssistant,
    mode: str,
    action: str,
    values: dict[str, object],
    key: str,
    setup_control: SetupControl,
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    before = device.snapshot()
    values = {"filter": 1, **values} if action == FILTER else dict(values)
    if action == GAIN:
        values.pop("filter", None)
    with pytest.raises(HomeAssistantError) as error:
        await act(hass, sensor, action, **values)
    assert error.value.translation_key == key
    assert error.value.translation_domain == DOMAIN
    assert device.log == [] and device.snapshot() == before
    if key == "peq_range":
        assert isinstance(error.value, ServiceValidationError)
        placeholders = error.value.translation_placeholders
        assert placeholders is not None
        assert placeholders.keys() == {"field", "minimum", "maximum"}


@pytest.mark.parametrize(
    "values",
    [
        {"filter": 1, "gain": 0, "slot": "EQ11"},
        {"filter": 1, "gain": 0, "slot": 1},
        {"filter": 1, "gain": 0, "channel": "centre"},
        {"filter": 1, "type": "notch"},
        {"filter": 1, "type": 1},
        {"filter": 1, "enabled": "maybe"},
        {"filter": 1, "gain": 0, "more": 1},
        {"gain": 0},
    ],
)
async def test_values_of_another_kind_are_refused_by_the_schema(
    hass: HomeAssistant, values: dict[str, object], setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device)
    with pytest.raises(probatio.Invalid):
        await act(hass, sensor, FILTER, **values)
    assert device.log == []


async def test_the_limits_of_the_ranges_are_accepted(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, "persistent", max_peq_boost=24)
    for number, field, value, stored, raw in (
        (1, "gain", 12, "gain", 120),
        (1, "gain", -12, "gain", -120),
        (10, "frequency", 20, "frequency", 20),
        (10, "frequency", 20_000, "frequency", 20_000),
        (1, "q", 0.1, "q_val", 1_000),
        (1, "q", 15, "q_val", 150_000),
    ):
        await set_filter(hass, sensor, filter=number, **{field: value})
        assert device.edits[-1][1][stored] == raw
    await set_preamp(hass, sensor, gain=12)
    assert device.edits[-1][1]["gain"] == pytest.approx(133_582_576, abs=1_500)


@MODES
async def test_the_boost_rule_holds_for_each_channel(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    for side in SIDES:
        device.slots[0]["gain"][side] = {
            "enable": 1,
            "gain": 2**25,
        }
    # 6 dB on the left and nothing on the right.
    device.slots[0]["channel"] = 0
    device.slots[0]["filters"]["left"][0]["gain"] = 60
    _, sensor = await setup(hass, setup_control, device, mode, max_peq_boost=2)
    assert hass.states.is_state(sensor, "6.0")
    with pytest.raises(HomeAssistantError) as error:
        await set_filter(hass, sensor, channel="right", filter=1, gain=4)
    assert error.value.translation_key == "peq_boost_exceeded"
    assert error.value.translation_placeholders == {"boost": "4.0", "maximum": "2"}
    assert device.log == []
    await set_filter(hass, sensor, channel="right", filter=1, gain=2)
    # Quieter than now is allowed, also above the maximum.
    await set_filter(hass, sensor, channel="left", filter=1, gain=5)
    with pytest.raises(HomeAssistantError, match=r"raise the PEQ boost to 5\.1 dB"):
        await set_filter(hass, sensor, channel="left", filter=1, gain=5.1)
    assert hass.states.is_state(sensor, "5.0")


@MODES
@pytest.mark.parametrize("command", [334, 278])
async def test_another_slot_before_the_write_is_refused(
    hass: HomeAssistant, mode: str, command: int, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    entry.runtime_data.peq.stale = True
    before = device.snapshot()

    def change_slot(gatt: SimulatedGatt) -> None:
        device.peq["peq_index"] = 2
        gatt.emit(event_frame(330, peq_index=2))

    device.interrupt[command] = change_slot
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, gain=-5)
    assert device.edits == [] and device.snapshot() == before
    if mode == "persistent":
        await known_slot(entry, 2)


@MODES
async def test_an_unnamed_slot_is_the_one_that_was_shown(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    # The device changed the slot, and Home Assistant does not know it yet.
    device.peq["peq_index"] = 2
    entry.runtime_data.peq.stale = True
    with pytest.raises(HomeAssistantError) as error:
        await set_filter(hass, sensor, gain=-5)
    assert error.value.translation_key == "peq_slot_changed"
    assert device.log == []


def replace_profile(device: EditDevice) -> None:
    """Delete the active EQ8 while EQ9 is active, which moves EQ9 to its place."""
    del device.slots[7], device.names[7]


def rename_profile(device: EditDevice) -> None:
    """Put another profile in the place of EQ8, with as many slots as before."""
    device.names[7] = "Another profile"


@MODES
@pytest.mark.parametrize("change", [replace_profile, rename_profile])
@pytest.mark.parametrize("named", [True, False])
async def test_another_profile_with_the_same_number_is_not_changed(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    change: Callable[[EditDevice], None],
    named: bool,
    setup_control: SetupControl,
) -> None:
    device = EditDevice(9)
    device.peq["peq_index"] = 8
    _, sensor = await setup(hass, setup_control, device, mode)
    values: dict[str, object] = {"slot": "EQ8"} if named else {}
    change(device)
    before = device.snapshot()
    if mode == "persistent":
        # Recorded: the device reports the numbers, but not that a profile moved.
        gatt = simulation.clients[-1]
        gatt.emit(event_frame(330, peq_index=9) + event_frame(330, peq_index=8))
    with pytest.raises(HomeAssistantError) as error:
        await set_filter(hass, sensor, gain=-5, **values)
    assert error.value.translation_key == "peq_slot_changed"
    assert device.log == [] and device.snapshot() == before
    # The profile that is there now is shown, so it can be changed.
    await hass.async_block_till_done()
    assert attributes(hass, sensor)["names"]["EQ8"] == device.names[7]
    await set_filter(hass, sensor, gain=-5, **values)
    assert [command for command, _ in device.log] == [326]


@pytest.mark.parametrize("action", ["edit", "select"])
async def test_a_reported_slot_with_the_same_number_is_read_again(
    hass: HomeAssistant,
    simulation: Simulation,
    action: str,
    setup_control: SetupControl,
) -> None:
    device = EditDevice(9)
    device.peq["peq_index"] = 8
    entry, sensor = await setup(hass, setup_control, device, "persistent")
    control = entity_ids(hass, entry)["peq_index_control"]
    await set_filter(hass, sensor, gain=-5)
    device.log.clear()
    # Only the number is reported, right after the filters were read.
    replace_profile(device)
    simulation.clients[-1].emit(event_frame(330, peq_index=8))
    with pytest.raises(HomeAssistantError) as error:
        if action == "edit":
            await set_filter(hass, sensor, slot="EQ8", gain=-6)
        else:
            await select(hass, control, "EQ9")
    expected = "peq_slot_changed" if action == "edit" else "peq_slot_missing"
    assert error.value.translation_key == expected
    assert device.log == []


@MODES
async def test_a_named_slot_after_unreadable_names(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    # The filters were shown without names, and then the slot became unknown.
    entry.runtime_data.peq.forget_names()
    entry.runtime_data.peq.forget_slot()
    with pytest.raises(HomeAssistantError) as error:
        await set_filter(hass, sensor, slot="EQ1", gain=-5)
    assert error.value.translation_key == "peq_slot_changed"
    assert device.log == []
    await set_filter(hass, sensor, slot="EQ1", gain=-5)
    assert [command for command, _ in device.log] == [326]


async def test_cancelling_a_call_whose_merged_edit_changed_nothing(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    # What the third filter has already.
    older, newer, behind = await later(
        set_filter(hass, sensor, gain=-0.3),
        set_filter(hass, sensor, frequency=300),
        set_preamp(hass, sensor, gain=-9),
    )
    await settle()
    done, release = asyncio.Event(), asyncio.Event()
    send = transport.async_set_control

    async def slow_end(*args: Any, **options: Any) -> Any:
        """Take long to end the connection, once the edit is complete."""
        status = await send(*args, **options)
        if not newer.done() and first.done() and not done.is_set():
            done.set()
            await release.wait()
        return status

    with patch.object(coordinator, "async_set_control", slow_end):
        device.release.set()
        await first
        await reached(done)
        older.cancel()
        await settle()
        release.set()
        results = await asyncio.gather(newer, behind, return_exceptions=True)
    assert failures(results) == [None, None]
    assert [command for command, _ in device.log] == [326, 328]


@MODES
async def test_a_waiting_edit_follows_the_selection_of_its_slot(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice(9)
    entry, sensor = await setup(hass, setup_control, device, mode)
    control = entity_ids(hass, entry)["peq_index_control"]
    first = await pause(device, 330, select(hass, control, "EQ9"))
    others = await later(
        set_filter(hass, sensor, slot="EQ9", gain=-5),
        set_filter(hass, sensor, slot="EQ9", filter=4, gain=-6),
    )
    device.release.set()
    await asyncio.gather(first, *others)
    assert [command for command, _ in device.log] == [330, 326, 326]
    stored = device.slots[8]["filters"]["left"]
    assert (stored[2]["gain"], stored[3]["gain"]) == (-50, -60)


@MODES
async def test_another_slot_between_both_commands_is_refused(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)

    def change_slot(gatt: SimulatedGatt) -> None:
        device.peq["peq_index"] = 2
        gatt.emit(event_frame(330, peq_index=2))

    device.interrupt[342] = change_slot
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, channel="left", gain=-5)
    assert [command for command, _ in device.log] == [342]


@MODES
async def test_an_unknown_slot_is_refused_without_a_name(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    device.readable = False
    entry = await setup_control(device.configure, mode, **LIMITS)
    await wait_until(lambda: device.queries)
    await hass.async_block_till_done()
    sensor = entity_ids(hass, entry)["peq_boost"]
    for values in ({}, {"slot": "EQ1"}):
        with pytest.raises(HomeAssistantError) as error:
            await set_filter(hass, sensor, gain=-5, **values)
        assert error.value.translation_key == "peq_unknown"
    assert device.log == []
    # The limits are there nevertheless.
    shown = attributes(hass, sensor)
    assert shown["left"] is shown["channels"] is shown["slot"] is None
    assert shown["limits"]["gain"] == {"min": -12, "max": 12, "step": 0.1}


@MODES
@pytest.mark.parametrize("lost_at", [334, 342, 326])
@pytest.mark.parametrize("effective", [True, False])
async def test_a_lost_connection_is_an_error_and_nothing_is_repeated(
    hass: HomeAssistant,
    mode: str,
    lost_at: int,
    effective: bool,
    setup_control: SetupControl,
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    entry.runtime_data.peq.stale = True
    device.effective = effective
    device.lost_at = lost_at
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, channel="left", gain=-5)
    sent = [command for command, _ in device.log]
    assert sent == {334: [], 342: [342], 326: [342, 326]}[lost_at]
    # What the device really has is read again.
    advertise(hass)
    await entry.runtime_data.async_request_refresh()
    gain = -50 if effective and lost_at == 326 else -3
    await wait_until(
        lambda: (
            (attributes(hass, sensor).get("left") or {"filters": [{}] * 3})["filters"][
                2
            ].get("gain")
            == gain / 10
        )
    )
    assert [command for command, _ in device.log] == sent


@MODES
async def test_a_connection_lost_during_the_confirmation(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)

    def lose_next_query(gatt: SimulatedGatt) -> None:
        device.interrupt[334] = drop

    device.after_edit = lose_next_query
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, gain=-5)
    device.after_edit = None
    assert [command for command, _ in device.log] == [326]
    advertise(hass)
    await entry.runtime_data.async_request_refresh()
    await known_slot(entry, 1)
    await wait_until(
        lambda: attributes(hass, sensor)["left"]["filters"][2]["gain"] == -5
    )
    assert [command for command, _ in device.log] == [326]


@MODES
@pytest.mark.parametrize("command", [342, 326])
async def test_a_missing_reply_is_an_error(
    hass: HomeAssistant, mode: str, command: int, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    device.silent_to = {command}
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, channel="left", gain=-5)
    # Nothing follows the command, and it is not repeated.
    assert device.log[-1][0] == command
    assert len(device.log) == len({command for command, _ in device.log})


@MODES
@pytest.mark.parametrize("outdated", [1, 2])
async def test_an_outdated_confirmation_is_read_once_more(
    hass: HomeAssistant, mode: str, outdated: int, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    device.outdated = outdated
    queries = device.queries
    if outdated == 1:
        await set_filter(hass, sensor, gain=-5)
        assert attributes(hass, sensor)["left"]["filters"][2]["gain"] == -5
    else:
        with pytest.raises(HomeAssistantError):
            await set_filter(hass, sensor, gain=-5)
        await wait_until(lambda: entry.runtime_data.last_update_success)
    assert device.queries - queries >= 2
    assert [command for command, _ in device.log] == [326]


@MODES
async def test_every_other_difference_is_an_error_and_is_shown(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)

    def other_filter(gatt: SimulatedGatt) -> None:
        device.active["filters"]["right"][9]["frequency"] = 4000

    device.after_edit = other_filter
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, gain=-5)
    device.after_edit = None
    await known_slot(entry, 1)
    await wait_until(
        lambda: attributes(hass, sensor)["right"]["filters"][9]["frequency"] == 4000
    )
    assert attributes(hass, sensor)["left"]["filters"][2]["gain"] == -5
    assert [command for command, _ in device.log] == [326]


@MODES
@pytest.mark.parametrize("change", [{"volume": 60}, {"headphone_gain": 1}])
async def test_a_changed_level_after_the_edit_is_an_error(
    hass: HomeAssistant,
    mode: str,
    change: dict[str, object],
    setup_control: SetupControl,
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    device.after_edit = lambda gatt: device.settings.update(change)
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, gain=-5)
    assert [command for command, _ in device.log] == [326]


@MODES
async def test_mute_stays(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    device.mute = 1
    entry, sensor = await setup(hass, setup_control, device, mode)
    await set_filter(hass, sensor, gain=-5)
    await set_preamp(hass, sensor, channel="left", gain=-7)
    assert device.mute == 1
    assert [command for command, _ in device.log] == [326, 342, 328]
    assert hass.states.is_state(entity_ids(hass, entry)["mute_control"], "on")


@MODES
@pytest.mark.parametrize(
    ("settings", "options"),
    [
        ({"is_on": 0}, {}),
        # Fixed output in DAC mode.
        ({"mode": 1, "output_type": 6}, {"max_volume_lo_bal": 0}),
        ({"mcu_version": 612}, {}),
        ({}, {"control_enabled": False}),
        # HPA SE and HPA BAL, of which only one has a limit.
        ({"output_type": 1}, {}),
        # -49.5 dB with a limit of -50 dB.
        ({"volume": 99}, {}),
    ],
)
async def test_the_rules_of_the_other_peq_controls_apply(
    hass: HomeAssistant,
    mode: str,
    settings: dict[str, object],
    options: dict[str, object],
    setup_control: SetupControl,
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    device.settings |= settings
    if options:
        # Reloads the entry.
        hass.config_entries.async_update_entry(
            entry, options={**entry.options, **options}
        )
        assert await hass.config_entries.async_reload(entry.entry_id)
    before = device.snapshot()
    for action, values in ((FILTER, {"filter": 3}), (GAIN, {})):
        with pytest.raises(HomeAssistantError):
            await act(hass, sensor, action, slot="EQ1", gain=-9, **values)
    assert device.log == [] and device.snapshot() == before
    # The limits are shown anyway.
    if options != {"control_enabled": False}:
        assert attributes(hass, sensor)["limits"]["q"]["max"] == 15


@MODES
async def test_without_any_volume_limit(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry = await setup_control(device.configure, mode)
    await known_slot(entry, 1)
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, entity_ids(hass, entry)["peq_boost"], gain=-5)
    assert device.log == []


async def pause(device: EditDevice, command: int, request: Any) -> asyncio.Task[None]:
    """Start a request, which the device answers only after its release."""
    device.paused_at = command
    task = asyncio.create_task(request)
    await reached(device.reached_step)
    device.paused_at = None
    return task


@MODES
async def test_an_edit_waits_for_a_volume_change(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    volume = entity_ids(hass, entry)["volume_control"]
    first = await pause(device, 258, set_volume(hass, volume, -80))
    others = await later(
        set_filter(hass, sensor, gain=-5),
        set_filter(hass, sensor, gain=-6, filter=4),
        set_preamp(hass, sensor, gain=-7),
        set_volume(hass, volume, -79),
    )
    await settle()
    assert [command for command, _ in device.log] == [258]
    device.release.set()
    await asyncio.gather(first, *others)
    assert [command for command, _ in device.log] == [258, 326, 326, 328, 258]
    stored = device.slots[0]["filters"]["right"]
    assert (stored[2]["gain"], stored[3]["gain"]) == (-50, -60)
    assert device.settings["volume"] == 158


@MODES
async def test_waiting_edits_of_the_same_filter_are_merged(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, frequency=150))
    others = await later(
        set_filter(hass, sensor, gain=-1, frequency=1000),
        set_filter(hass, sensor, gain=-2, q=0.5),
        set_filter(hass, sensor, gain=-3),
        # The preamp and another channel are something else.
        set_preamp(hass, sensor, enabled=True, gain=-8),
        set_preamp(hass, sensor, gain=-9),
        set_preamp(hass, sensor, gain=-10, channel="left"),
    )
    await settle()
    assert len(entry.runtime_data._waiting) == 3
    device.release.set()
    await asyncio.gather(first, *others)
    assert [command for command, _ in device.log] == [326, 326, 328, 342, 328]
    merged = device.log[1][1]
    assert (merged["frequency"], merged["gain"], merged["q_val"]) == (1000, -30, 5_000)
    left = device.slots[0]["gain"]["left"]
    assert left["gain"] == round(2**25 * 10 ** (-10 / 20))


@MODES
async def test_a_merged_edit_fails_for_every_caller(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    others = await later(
        set_filter(hass, sensor, gain=-1),
        # The result of both is above the maximum.
        set_filter(hass, sensor, gain=12),
        set_filter(hass, sensor, filter=5, gain=-9),
    )
    device.release.set()
    results = await asyncio.gather(first, *others, return_exceptions=True)
    messages = failures(results)
    assert messages[0] is None
    assert messages[1] == messages[2] is not None
    assert "raise the PEQ boost" in str(messages[1])
    assert messages[3] == str(coordinator.DROPPED)
    assert len(device.log) == 1


@MODES
async def test_an_edit_that_would_change_its_meaning_is_not_merged(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    others = await later(
        set_filter(hass, sensor, gain=-1), set_filter(hass, sensor, type="peaking")
    )
    device.release.set()
    await asyncio.gather(first, *others)
    assert [(data["type"], data["gain"]) for _, data in device.log[1:]] == [
        (5, -10),
        (1, 0),
    ]


@MODES
async def test_the_same_edit_twice_is_sent_once(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, gain=-9))
    others = await later(set_filter(hass, sensor, gain=-9))
    device.release.set()
    await asyncio.gather(first, *others)
    assert len(device.log) == 1


@MODES
async def test_mute_goes_before_a_waiting_edit(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    mute = entity_ids(hass, entry)["mute_control"]
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    others = await later(set_filter(hass, sensor, gain=-5), turn(hass, mute, 1))
    device.release.set()
    results = failures(await asyncio.gather(first, *others, return_exceptions=True))
    assert results[2] is None
    commands = [command for command, _ in device.log]
    assert commands[:2] == [326, 260]
    assert device.mute == 1
    # The waiting edit is either made under mute or reported.
    assert commands[2:] == ([326] if results[1] is None else [])


@MODES
async def test_an_edit_behind_mute(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    mute = entity_ids(hass, entry)["mute_control"]
    first = await pause(device, 260, turn(hass, mute, 1))
    others = await later(set_filter(hass, sensor, gain=-5))
    device.release.set()
    await asyncio.gather(first, *others)
    assert [command for command, _ in device.log] == [260, 326]
    assert device.mute == 1


@MODES
async def test_standby_ends_a_waiting_edit(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    power = entity_ids(hass, entry)["power_control"]
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    others = await later(set_filter(hass, sensor, gain=-5), turn(hass, power, 0))
    device.release.set()
    results = failures(await asyncio.gather(first, *others, return_exceptions=True))
    assert results[1] is not None and results[2] is None
    assert device.settings["is_on"] == 0
    assert len(device.edits) == 1


@MODES
async def test_a_cancelled_call_ends_the_merged_one_with_an_error(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    older, newer = await later(
        set_filter(hass, sensor, gain=-5), set_filter(hass, sensor, gain=-6)
    )
    await settle()
    newer.cancel()
    await settle()
    device.release.set()
    await first
    with pytest.raises(HomeAssistantError):
        await older
    assert len(device.log) == 1


@MODES
async def test_cancelling_the_older_call_drops_the_merged_edit(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    older, newer, newest, behind = await later(
        set_filter(hass, sensor, gain=-5),
        set_filter(hass, sensor, frequency=1000),
        set_filter(hass, sensor, q=0.6),
        set_preamp(hass, sensor, gain=-9),
    )
    await settle()
    older.cancel()
    await settle()
    device.release.set()
    await first
    results = await asyncio.gather(newer, newest, behind, return_exceptions=True)
    assert failures(results) == [str(coordinator.DROPPED)] * 3
    # Nothing of the cancelled call is written.
    assert len(device.log) == 1


@pytest.mark.parametrize(
    ("mode", "command"),
    # With a persistent connection, the filters were just read for the first edit.
    [("fresh", 334), ("fresh", 278), ("persistent", 278)],
)
async def test_cancelling_the_older_call_ends_the_merged_edit_that_has_started(
    hass: HomeAssistant, mode: str, command: int, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    older, newer, behind = await later(
        set_filter(hass, sensor, gain=-5),
        set_filter(hass, sensor, frequency=1000),
        set_preamp(hass, sensor, gain=-9),
    )
    await settle()
    # The merged edit has its turn, and reads before it writes.
    with patch.object(coordinator, "BASELINE_REUSE", 0):
        device.release.set()
        await first
        device.release.clear()
        device.reached_step.clear()
        device.paused_at = command
        await reached(device.reached_step)
        assert not entry.runtime_data._intent.submitted
        older.cancel()
        await settle()
        device.release.set()
        results = await asyncio.gather(newer, behind, return_exceptions=True)
    assert failures(results) == [str(coordinator.DROPPED)] * 2
    assert len(device.log) == 1
    # Control goes on.
    await set_filter(hass, sensor, gain=-7)
    assert len(device.log) == 2


@MODES
@pytest.mark.parametrize("end", ["cancel", "unload"])
async def test_an_edit_that_ends_between_both_commands(
    hass: HomeAssistant, mode: str, end: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode)
    filters = device.snapshot()[0]["filters"]
    # The device changes the channel mode, but the reply does not arrive.
    device.silent_to.add(342)
    (edit,) = await later(set_filter(hass, sensor, channel="left", gain=-5))
    await wait_until(lambda: device.log)
    if end == "cancel":
        edit.cancel()
    else:
        assert await hass.config_entries.async_unload(entry.entry_id)
    await asyncio.gather(edit, return_exceptions=True)
    await settle()
    assert device.edits == [(342, {"channel": 0})]
    assert device.active["channel"] == 0
    assert device.active["filters"] == filters


@MODES
async def test_a_channel_reply_after_the_status_expired_and_the_next_edit(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    device.delays[342] = 0.6
    _, sensor = await setup(hass, setup_control, device, mode)
    filters = device.snapshot()[0]["filters"]
    with (
        patch.object(transport, "CONTROL_STATUS_MAX_AGE", 0.3),
        pytest.raises(HomeAssistantError),
    ):
        await set_filter(hass, sensor, channel="left", gain=-5)
    assert [command for command, _ in device.log] == [342]
    assert device.active["channel"] == 0
    assert device.active["filters"] == filters
    # The next edit reads the mode and sets the one that it needs.
    device.delays.clear()
    await set_filter(hass, sensor, gain=-6)
    assert device.log[1] == (342, {"channel": 2})
    assert [command for command, _ in device.log] == [342, 342, 326]
    assert attributes(hass, sensor)["channels"] == "together"


@MODES
async def test_a_slow_channel_change_does_not_end_a_waiting_edit(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    # Only persistent mode reuses a status. Fresh mode reads it for every edit.
    device = EditDevice()
    device.delays[342] = 0.4
    _, sensor = await setup(hass, setup_control, device, mode)
    with patch.object(coordinator, "BASELINE_REUSE", 0.2):
        first = await pause(
            device, 326, set_filter(hass, sensor, filter=1, gain=-9, channel="left")
        )
        others = await later(
            set_filter(hass, sensor, filter=5, gain=-9, channel="left")
        )
        device.release.set()
        await asyncio.gather(first, *others)
    # Only the first write relies on the status after the previous edit.
    assert [command for command, _ in device.log] == [342, 326, 342, 326]


async def test_the_recent_filters_are_not_read_again(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    _, sensor = await setup(hass, setup_control, device, "persistent")
    await set_filter(hass, sensor, gain=-5)
    queries = device.queries
    await set_filter(hass, sensor, gain=-6)
    # Only the confirmation.
    assert device.queries == queries + 1
    with patch.object(transport, "CONTROL_STATUS_MAX_AGE", 0.05):
        await asyncio.sleep(0.1)
        await set_filter(hass, sensor, gain=-7)
    assert device.queries == queries + 3


async def test_every_target_is_checked_first(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device)
    other = entity_ids(hass, entry)["input"]
    for action, values in ((FILTER, {"filter": 1}), (GAIN, {})):
        with pytest.raises(ServiceValidationError) as error:
            await act(hass, [sensor, other], action, gain=-9, **values)
        assert error.value.translation_key == "no_peq"
        assert error.value.translation_placeholders == {"entity_id": other}
    assert device.log == []


@MODES
@pytest.mark.parametrize("slots", [1, 6, 8, 10])
async def test_the_slots_that_exist_are_offered(
    hass: HomeAssistant, mode: str, slots: int, setup_control: SetupControl
) -> None:
    device = EditDevice(slots)
    # The active one was renamed, and another one has no name.
    device.names[0] = "Renamed"
    if slots > 1:
        device.names[slots - 1] = " "
    entry, sensor = await setup(hass, setup_control, device, mode)
    control = entity_ids(hass, entry)["peq_index_control"]
    every = [f"EQ{number}" for number in range(1, slots + 1)]
    assert attributes(hass, control)["options"] == every
    named = every[:-1] if slots > 1 else every
    assert list(attributes(hass, sensor)["names"]) == named
    if slots < 10:
        with pytest.raises(ServiceValidationError):
            await select(hass, control, f"EQ{slots + 1}")
        with pytest.raises(HomeAssistantError) as error:
            await entry.runtime_data.async_set_setting(330, slots + 1)
        assert error.value.translation_key == "peq_slot_missing"
        assert device.log == []
    if slots > 1:
        await select(hass, control, every[-1])
        assert device.log == [(330, {"peq_index": slots})]
        assert hass.states.is_state(control, every[-1])


@MODES
async def test_a_slot_deleted_unnoticed_is_not_selected(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice(9)
    entry, _ = await setup(hass, setup_control, device, mode)
    control = entity_ids(hass, entry)["peq_index_control"]
    assert attributes(hass, control)["options"][-1] == "EQ9"
    del device.slots[8], device.names[8]
    if mode == "persistent":
        # Older than what still counts as read just now.
        session = entry.runtime_data._persistent_monitor._session
        session._peq_read_at -= transport.CONTROL_STATUS_MAX_AGE + 1
    with pytest.raises(HomeAssistantError) as error:
        await select(hass, control, "EQ9")
    assert error.value.translation_key == "peq_slot_missing"
    assert device.log == []
    # The new number was read, and the others can still be selected.
    await hass.async_block_till_done()
    assert attributes(hass, control)["options"][-1] == "EQ8"
    await select(hass, control, "EQ8")
    assert device.log == [(330, {"peq_index": 8})]


@MODES
async def test_an_added_slot_is_not_selected_after_an_unreadable_reply(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice(9)
    entry, _ = await setup(hass, setup_control, device, mode)
    control = entity_ids(hass, entry)["peq_index_control"]
    device.readable = False
    if mode == "persistent":
        session = entry.runtime_data._persistent_monitor._session
        session._peq_read_at -= transport.CONTROL_STATUS_MAX_AGE + 1
    # The old number still says that there are nine.
    with pytest.raises(HomeAssistantError) as error:
        await select(hass, control, "EQ9")
    assert error.value.translation_key == "peq_unknown"
    assert entry.runtime_data.peq.slots == 9
    assert device.log == []
    device.readable = True
    await select(hass, control, "EQ9")
    assert device.log == [(330, {"peq_index": 9})]


async def test_a_slot_deleted_in_the_app(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = EditDevice(9)
    device.peq["peq_index"] = 9
    entry, sensor = await setup(hass, setup_control, device, "persistent")
    control = entity_ids(hass, entry)["peq_index_control"]
    assert hass.states.is_state(control, "EQ9")
    # Recorded: the later slots move up, and the device reports the new number.
    del device.slots[7], device.names[7]
    device.peq["peq_index"] = 8
    entry.runtime_data._persistent_monitor.interval = 0
    simulation.clients[-1].emit(event_frame(330, peq_index=8))
    await known_slot(entry, 8)
    await hass.async_block_till_done()
    assert hass.states.is_state(control, "EQ8")
    assert attributes(hass, control)["options"][-1] == "EQ8"
    with pytest.raises(HomeAssistantError) as error:
        await set_filter(hass, sensor, slot="EQ9", gain=-5)
    assert error.value.translation_key == "peq_slot_missing"
    assert device.log == []


async def test_the_option_is_shown_stored_and_used(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device)
    # An existing entry does not have the option.
    assert "max_peq_boost" not in entry.options
    limits = attributes(hass, sensor)["limits"]
    assert limits == {
        "gain": {"min": -12, "max": 12, "step": 0.1},
        "frequency": {"min": 20, "max": 20000, "step": 1},
        "q": {"min": 0.1, "max": 15, "step": 0.01},
        "types": ["peaking", "low_pass", "high_pass", "low_shelf", "high_shelf"],
        "maximum_boost": 0.0,
        "profiles": 10,
        "name_length": 14,
    }
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    schema: Any = flow["data_schema"]
    (marker,) = (key for key in schema.schema if str(key) == "max_peq_boost")
    # Home Assistant adds a mark to the label of a required field.
    assert isinstance(marker, probatio.Optional)
    assert marker.description == {"suggested_value": 0}
    assert schema.schema[marker].config | {"mode": "box"} == {
        "min": 0,
        "max": 24,
        "step": 0.5,
        "mode": "box",
        "unit_of_measurement": "dB",
    }
    for wrong in (24.5, -0.5, "loud"):
        with pytest.raises(probatio.Invalid):
            schema({"max_peq_boost": wrong})
    # The form takes the volume limits as text, and they are stored as raw values.
    values = {
        key: str(-value / 2) if key.startswith("max_volume") else value
        for key, value in entry.options.items()
    }
    result = await hass.config_entries.options.async_configure(
        flow["flow_id"], {**values, "max_peq_boost": 2.5}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    await known_slot(entry, 1)
    await hass.async_block_till_done()
    assert entry.options["max_peq_boost"] == 2.5
    assert attributes(hass, sensor)["limits"]["maximum_boost"] == 2.5
    await set_preamp(hass, sensor, gain=2.5)
    with pytest.raises(HomeAssistantError, match=r"at most 2\.5 dB"):
        await set_preamp(hass, sensor, gain=2.6)
    # A cleared field allows no boost, and does not keep the old value.
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    schema = flow["data_schema"]
    (marker,) = (key for key in schema.schema if str(key) == "max_peq_boost")
    assert marker.description == {"suggested_value": 2.5}
    await hass.config_entries.options.async_configure(flow["flow_id"], values)
    await hass.async_block_till_done()
    await known_slot(entry, 1)
    assert entry.options["max_peq_boost"] == 0


async def test_the_details_are_not_recorded(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    _, sensor = await setup(hass, setup_control, EditDevice())
    state = hass.states.get(sensor)
    assert state is not None and state.state_info is not None
    assert state.state_info["unrecorded_attributes"] >= {
        *("limits", "channels", "left", "right", "names")
    }


async def test_a_disabled_sensor_cannot_be_used(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device)
    entity_registry.async_get(hass).async_update_entity(
        sensor, disabled_by=entity_registry.RegistryEntryDisabler.USER
    )
    assert await hass.config_entries.async_reload(entry.entry_id)
    await set_filter(hass, sensor, gain=-5)
    assert device.log == []


def test_the_forms_of_the_actions_match_the_limits() -> None:
    from custom_components.topping_control.peq_edit import CHANNELS, RANGES, TYPES

    actions = load_yaml_dict(str(COMPONENT / "services.yaml"))
    texts = json.loads((COMPONENT / "translations/en.json").read_bytes())
    fields = actions[FILTER]["fields"]
    for name in ("slot", "channel", "enabled", "gain"):
        assert actions[GAIN]["fields"][name] == fields[name]
    for name, (low, high, step) in RANGES.items():
        number = fields[name]["selector"]["number"]
        assert (number["min"], number["max"], number["step"]) == (low, high, step)
    slots = fields["slot"]["selector"]["select"]["options"]
    assert slots == [f"EQ{number}" for number in range(1, 11)]
    for name, key, values in (
        ("channel", "peq_channel", CHANNELS),
        ("type", "peq_filter_type", TYPES),
    ):
        selector = fields[name]["selector"]["select"]
        assert selector["translation_key"] == key
        assert selector["options"] == list(values)
        assert list(texts["selector"][key]["options"]) == list(values)
    for action in (FILTER, GAIN):
        assert (
            texts["services"][action]["fields"].keys()
            == actions[action]["fields"].keys()
        )


@MODES
async def test_buttons_and_edits_do_not_wait_for_each_other(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """A scene can select another slot, so nothing may wait behind it."""
    device = EditDevice()
    entry, sensor = await setup(hass, setup_control, device, mode, loud_changes="any")
    scene = entity_ids(hass, entry)["scene_c1"]
    first = await pause(device, 326, set_filter(hass, sensor, gain=-9))
    with pytest.raises(HomeAssistantError):
        await press(hass, scene)
    device.release.set()
    await first
    assert [command for command, _ in device.log] == [326]


@MODES
async def test_an_edit_does_not_follow_a_scene_into_its_slot(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
) -> None:
    device = EditDevice()
    device.recalled_slot[302] = 4
    entry, sensor = await setup(hass, setup_control, device, mode, loud_changes="any")
    await press(hass, entity_ids(hass, entry)["scene_c1"])
    before = device.snapshot()
    with pytest.raises(HomeAssistantError):
        await set_filter(hass, sensor, slot="EQ1", gain=-9)
    assert device.edits == [] and device.snapshot() == before
