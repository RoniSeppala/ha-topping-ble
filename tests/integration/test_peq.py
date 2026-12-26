"""Exercise the PEQ query, its sensor and what may change while it is unknown."""

import asyncio
import json
import logging
from collections.abc import Callable
from typing import Any, cast
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from custom_components.topping_control import coordinator, persistent, transport
from custom_components.topping_control.diagnostics import (
    async_get_config_entry_diagnostics,
)

from .conftest import (
    PEQ_PRESET,
    SetupControl,
    SimulatedGatt,
    Simulation,
    decode_request,
    entity_ids,
    event_frame,
    peq_content,
    response_frame,
    wait_until,
)
from .test_control import enable_ranges, select, turn
from .test_recall import RecallDevice

MODES = pytest.mark.parametrize("mode", ["fresh", "persistent"])


class PeqDevice(RecallDevice):
    """Answer the PEQ query with one boosting filter for each slot."""

    def __init__(self) -> None:
        super().__init__()
        self.settings |= {"peq_options": 2047, "peq_memory_mode": 2}
        # Tenths of a decibel for each slot.
        self.boosts = dict.fromkeys(range(1, 11), 0)
        self.queries = 0
        self.answer = True
        self.readable = True
        # Whether the device follows a slot change with its filters.
        self.follow_up = True
        # The slot which a command recalls from memory.
        self.recalled_slot: dict[int, int] = {}
        # The recalled slot becomes active some time after the reply.
        self.recall_delay = 0.0
        # Called once before the device answers the given command.
        self.interrupt: dict[int, Callable[[SimulatedGatt], None]] = {}

    @property
    def slot(self) -> int:
        slot = self.peq["peq_index"]
        assert isinstance(slot, int)
        return slot

    def content(self) -> dict[str, object]:
        # An index outside the range cannot be read.
        return peq_content(self.slot if self.readable else 100, self.boosts[self.slot])

    def hold_reply(self) -> list[Callable[[SimulatedGatt], None]]:
        """Return how to send the reply to the next query, once it was received."""
        held: list[Callable[[SimulatedGatt], None]] = []

        def hold(gatt: SimulatedGatt) -> None:
            request = decode_request(gatt.client.write_gatt_char.call_args.args[1])
            reply = response_frame({**request, "type": 1, "data": self.content()})
            held.append(lambda current: current.emit(reply))

        self.interrupt[334] = hold
        return held

    def configure(self, gatt: SimulatedGatt) -> None:
        super().configure(gatt)
        base = gatt.client.write_gatt_char.side_effect

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            request = decode_request(payload)
            command, data = request["cmd"], request["data"]
            content = self.content()
            if command in self.interrupt:
                self.interrupt.pop(command)(gatt)
            if command == 334:
                assert data == {} and response is False
                self.queries += 1
                gatt.peq_queries += 1
                if self.answer:
                    reply = {**request, "type": 1, "data": content}
                    gatt.emit(response_frame(reply))
                return
            if command in (330, 336):
                gatt.expected_setters.append((command, next(iter(data.values()))))
                self.peq.update(data)
                if command == 336:
                    # Recorded: a Boolean answers the integer request.
                    data = {"enable": bool(data["enable"])}
                gatt.emit(response_frame({**request, "type": 1, "data": data}))
                if command == 330:
                    gatt.emit(event_frame(330, peq_index=self.slot))
                    if self.follow_up:
                        gatt.emit(event_frame(334, **self.content()))
                return
            if (slot := self.recalled_slot.get(command)) is not None:
                asyncio.get_running_loop().call_later(
                    self.recall_delay, self.peq.update, {"peq_index": slot}
                )
            await base(characteristic, payload, response=response)

        gatt.client.write_gatt_char.side_effect = transmit


@pytest.fixture(autouse=True)
def short_waits() -> Any:
    with (
        patch.object(transport, "SCENE_SETTLE", 0.1),
        patch.object(transport, "RECALL_SETTLE", 0.05),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.3),
        patch.object(transport, "FOLLOW_UP_TIMEOUT", 0.05),
        patch.object(persistent, "BACKOFF", (0.05,)),
        patch.object(persistent, "EVENT_DEBOUNCE", 0.01),
        patch.object(persistent, "MIN_REQUEST_INTERVAL", 0.01),
        patch.object(coordinator, "CONTROL_RECOVERY_DELAY", 0.05),
    ):
        yield


async def known_slot(entry: ConfigEntry, slot: int) -> None:
    def matches() -> bool:
        shown = entry.runtime_data.peq.shown
        return shown is not None and shown.slot == slot

    await wait_until(matches)


async def set_volume(hass: HomeAssistant, entity_id: str, value: float) -> None:
    await hass.services.async_call(
        "number", "set_value", {"entity_id": entity_id, "value": value}, blocking=True
    )


@MODES
async def test_slot_boost_and_filters_are_read_without_any_setter(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.DEBUG)
    device = PeqDevice()
    device.peq["peq_index"] = 4
    device.boosts[4] = 65
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    entities = entity_ids(hass, entry)
    await known_slot(entry, 4)
    await hass.async_block_till_done()
    state = hass.states.get(entities["peq_boost"])
    assert state is not None
    assert state.state == "6.5"
    assert state.attributes["unit_of_measurement"] == "dB"
    assert state.attributes["slot"] == 4
    left = state.attributes["left"]
    assert left == state.attributes["right"]
    assert (left["gain_enabled"], left["gain_db"]) == (True, 0)
    assert len(left["filters"]) == 10
    assert left["filters"][0] == {
        "enabled": True,
        "type": "Peaking",
        "type_code": 1,
        "gain_db": 6.5,
        "frequency_hz": 1000,
        "q": 0.7071,
    }
    assert hass.states.is_state(entities["peq_index_control"], "EQ4")
    # On/off is not part of the reply, and reading it would take a setter.
    assert hass.states.is_state(entities["peq_control"], "unknown")
    assert simulation.commands == [[278, 334]]
    # The limit applies to the displayed volume, whatever the slot adds.
    volume = hass.states.get(entities["volume_control"])
    assert volume is not None and volume.attributes["max"] == -50
    assert await hass.config_entries.async_reload(entry.entry_id)
    await known_slot(entry, 4)
    assert simulation.commands == [[278, 334]] * 2
    diagnostics = await async_get_config_entry_diagnostics(hass, entry)
    # Home Assistant itself logs every state at this level, for all integrations.
    log = "\n".join(
        logging.Formatter().format(record)
        for record in caplog.records
        if record.name != "homeassistant.core"
    )
    assert "custom_components.topping_control" in {
        record.name.rpartition(".")[0] for record in caplog.records
    }
    for text in (log, json.dumps(diagnostics)):
        assert PEQ_PRESET not in text
    # The names are in one attribute, which is not recorded in the history.
    for state in hass.states.async_all():
        content = state.as_dict()
        attributes = dict(state.attributes)
        if state.entity_id == entities["peq_boost"]:
            assert attributes.pop("names") == {
                f"EQ{number}": f"{PEQ_PRESET} {number}" for number in range(1, 8)
            }
            assert state.state_info is not None
            assert "names" in state.state_info["unrecorded_attributes"]
        assert PEQ_PRESET not in json.dumps(
            {**content, "attributes": attributes}, default=str
        )
    # The options stay as they are, so that a new name breaks no automation.
    selector = hass.states.get(entities["peq_index_control"])
    assert selector is not None
    assert selector.attributes["options"] == [f"EQ{number}" for number in range(1, 8)]


@MODES
async def test_names_follow_the_last_read(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, mode)
    boost = entity_ids(hass, entry)["peq_boost"]
    await known_slot(entry, 1)

    def names() -> object:
        state = hass.states.get(boost)
        assert state is not None
        return state.attributes.get("names", "absent")

    async def refresh(
        expected: object,
        *,
        slot: int = 1,
        renamed: object = None,
        active: str | None = None,
    ) -> None:
        content = peq_content(slot, 10)
        if renamed is not None:
            content["names"] = renamed
        if active is not None:
            content["peq"] = {**cast(dict[str, object], content["peq"]), "name": active}
        device.peq["peq_index"] = slot
        with patch.object(device, "content", lambda: content):
            if mode == "persistent":
                # The regular interval has passed.
                entry.runtime_data._persistent_monitor.interval = 0
            await entry.runtime_data.async_request_refresh()
            await known_slot(entry, slot)
            await wait_until(lambda: names() == expected)

    # A new name, an unnamed slot and one that cannot be read.
    known = {"EQ1": "New", "EQ4": "Four"}
    await refresh(known, renamed=["New", "", 5, "Four", "", "", ""], active="New")
    # The names belong to all slots, so an unknown slot does not hide them.
    entry.runtime_data.peq.forget_slot()
    entry.runtime_data.async_update_listeners()
    assert hass.states.is_state(boost, "unknown")
    assert names() == known
    # A reply that cannot be read does not hide them either.
    device.readable = False
    queries = device.queries
    if mode == "persistent":
        entry.runtime_data._persistent_monitor.interval = 0
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: device.queries > queries)
    await hass.async_block_till_done()
    assert hass.states.is_state(boost, "unknown")
    assert names() == known
    device.readable = True
    # The order is in doubt, but the filters are still shown.
    other = ["Other", "New", "", "", "", "", ""]
    await refresh("absent", renamed=other, active="New")
    assert hass.states.is_state(boost, "1.0")
    # These slots have no name in the reply that could confirm the order.
    await refresh("absent", slot=8)
    assert hass.states.is_state(boost, "1.0")
    every = {f"EQ{number}": f"{PEQ_PRESET} {number}" for number in range(1, 8)}
    await refresh(every, slot=2)


@MODES
async def test_every_refresh_reads_the_slot_again(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, mode)
    await known_slot(entry, 1)
    device.peq["peq_index"] = 7
    if mode == "persistent":
        # The regular interval has passed.
        entry.runtime_data._persistent_monitor.interval = 0
    await entry.runtime_data.async_request_refresh()
    await known_slot(entry, 7)
    assert hass.states.is_state(entity_ids(hass, entry)["peq_index_control"], "EQ7")


@MODES
@pytest.mark.parametrize("change", [{"is_on": 0}, {"mcu_version": 612}])
async def test_no_query_in_standby_or_on_other_firmware(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    change: dict[str, object],
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    device.settings |= change
    entry = await setup_control(device.configure, mode)
    await wait_until(lambda: entry.runtime_data.last_success is not None)
    await entry.runtime_data.async_request_refresh()
    await hass.async_block_till_done()
    assert device.queries == 0
    assert hass.states.is_state(entity_ids(hass, entry)["peq_boost"], "unknown")


@MODES
async def test_a_device_that_never_answers_keeps_its_monitoring(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    device.answer = False
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    runtime = entry.runtime_data
    entities = entity_ids(hass, entry)
    if mode == "fresh":
        for _ in range(4):
            await runtime.async_refresh()
            assert runtime.last_update_success
    await wait_until(lambda: runtime.peq.failures == 3 and runtime.control_available)
    connections = len(simulation.clients)
    await runtime.async_set_mute(1)
    assert device.mute == 1
    assert device.queries == 3
    if mode == "persistent":
        assert len(simulation.clients) == connections
    assert hass.states.is_state(entities["peq_boost"], "unknown")
    assert hass.states.is_state(entities["volume"], "-75.5")


@MODES
async def test_an_unreadable_reply_shows_nothing(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    device.readable = False
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    await wait_until(lambda: device.queries == 1 and not entry.runtime_data.peq.stale)
    entities = entity_ids(hass, entry)
    assert hass.states.is_state(entities["peq_boost"], "unknown")
    assert hass.states.is_state(entities["peq_index_control"], "unknown")
    await set_volume(hass, entities["volume_control"], -60)
    assert device.settings["volume"] == 120
    assert device.queries <= 2


@MODES
async def test_a_boost_does_not_lower_the_limit(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[1] = 60
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    await set_volume(hass, entities["volume_control"], -50)
    assert device.settings["volume"] == 100
    await turn(hass, entities["peq_control"], 1)
    await entry.runtime_data.async_set_mute(1)
    await entry.runtime_data.async_set_mute(0)
    assert device.mute == 0
    # The limit itself still holds.
    with pytest.raises(HomeAssistantError):
        await set_volume(hass, entities["volume_control"], -49.5)
    with pytest.raises(HomeAssistantError, match="exceeds the configured maximum"):
        await entry.runtime_data.async_set_volume(-49.5)
    assert device.settings["volume"] == 100


@MODES
async def test_only_a_peq_range_reads_the_slot_first(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    (other,) = await enable_ranges(hass, entry, "peq_options_3_control")
    await known_slot(entry, 1)
    runtime = entry.runtime_data
    queries = device.queries
    await runtime.async_set_volume(-70.0)
    await runtime.async_set_setting(336, 1)
    assert device.queries == queries
    runtime.peq.stale = True
    await turn(hass, other, 0)
    assert device.queries == queries + 1


async def test_front_panel_messages_update_the_filters(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[3] = 45
    entry = await setup_control(device.configure, "persistent")
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    device.peq["peq_index"] = 3
    gatt = simulation.clients[-1]
    gatt.emit(event_frame(330, peq_index=3))
    gatt.emit(event_frame(336, enable=True))
    gatt.emit(event_frame(334, **device.content()))
    assert hass.states.is_state(entities["peq_boost"], "4.5")
    assert hass.states.is_state(entities["peq_index_control"], "EQ3")
    assert hass.states.is_state(entities["peq_control"], "on")
    assert device.queries == 1
    # A new connection forgets on/off and reads the slot again.
    await gatt.disconnect()
    await wait_until(lambda: device.queries == 2)
    await known_slot(entry, 3)
    assert hass.states.is_state(entities["peq_control"], "unknown")


@MODES
@pytest.mark.parametrize("follow_up", [True, False])
async def test_a_selected_slot_is_confirmed_with_its_filters(
    hass: HomeAssistant, mode: str, follow_up: bool, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.follow_up = follow_up
    device.boosts |= {1: 100, 5: 20}
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=140)
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    await select(hass, entities["peq_index_control"], "EQ5")
    assert device.slot == 5
    assert entry.runtime_data.control_available
    assert hass.states.is_state(entities["peq_index_control"], "EQ5")
    assert hass.states.is_state(entities["peq_boost"], "2.0")


@MODES
@pytest.mark.parametrize(
    "command,key,option",
    [(378, "peq_memory_mode_control", "follow_input"), (302, "scene_c1", None)],
)
async def test_a_recalled_slot_is_read_and_does_not_keep_the_device_muted(
    hass: HomeAssistant,
    mode: str,
    command: int,
    key: str,
    option: str | None,
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    device.recalled_slot[command] = 6
    device.boosts[6] = 200
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", max_volume_hpa_bal=140
    )
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    if option is None:
        await hass.services.async_call(
            "button", "press", {"entity_id": entities[key]}, blocking=True
        )
    else:
        await select(hass, entities[key], option)
    assert device.mute == 0
    await known_slot(entry, 6)
    assert entry.runtime_data.control_available
    assert hass.states.is_state(entities["peq_index_control"], "EQ6")
    assert hass.states.is_state(entities["peq_boost"], "20.0")


@MODES
@pytest.mark.parametrize("reported", [False, True])
async def test_the_slot_selected_by_a_button_is_read(
    hass: HomeAssistant, mode: str, reported: bool, setup_control: SetupControl
) -> None:
    """Recorded: a button with the PEQ function selects the next slot."""
    device = PeqDevice()
    device.settings |= {"remote_a_key_function": 6, "volume": 180}
    device.recalled_slot[384] = 2
    device.boosts[2] = 100
    if reported:
        device.events_after[384] = [(330, {"peq_index": 2}), (336, {"enable": True})]
    entry = await setup_control(
        device.configure, mode, loud_changes="muted", max_volume_hpa_bal=140
    )
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    await hass.services.async_call(
        "button", "press", {"entity_id": entities["button_a"]}, blocking=True
    )
    await known_slot(entry, 2)
    assert hass.states.is_state(entities["peq_boost"], "10.0")
    volume = hass.states.get(entities["volume_control"])
    assert volume is not None and volume.attributes["max"] == -70


@MODES
async def test_the_active_slot_cannot_leave_the_range(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.peq["peq_index"] = 2
    entry = await setup_control(device.configure, mode)
    slot, other = await enable_ranges(
        hass, entry, "peq_options_2_control", "peq_options_3_control"
    )
    await known_slot(entry, 2)
    with pytest.raises(HomeAssistantError, match="in use cannot be disabled"):
        await turn(hass, slot, 0)
    assert device.settings["peq_options"] == 2047
    await turn(hass, other, 0)
    assert device.settings["peq_options"] == 2047 - 2**3


async def test_an_event_during_the_first_status_does_not_stop_the_setup(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.interrupt[278] = lambda gatt: gatt.emit(event_frame(264, output_type=4))
    entry = await setup_control(device.configure, "persistent")
    await known_slot(entry, 1)
    assert entry.runtime_data.control_available


def change_slot(device: PeqDevice, slot: int) -> Callable[[SimulatedGatt], None]:
    """Return a slot change at the front panel whose filters have not arrived yet."""

    def change(gatt: SimulatedGatt) -> None:
        device.peq["peq_index"] = slot
        gatt.emit(event_frame(330, peq_index=slot))

    return change


@MODES
async def test_mute_does_not_wait_for_the_peq(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, mode)
    await known_slot(entry, 1)
    device.answer = False
    entry.runtime_data.peq.stale = True
    if mode == "persistent":
        # The next status must be read first, because something changed.
        entry.runtime_data._persistent_monitor._control_dirty = True
    await entry.runtime_data.async_set_mute(1)
    assert device.mute == 1
    assert device.queries == 1


async def test_unanswered_queries_make_the_slot_unknown(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, "fresh")
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    device.answer = False
    await entry.runtime_data.async_refresh()
    assert entry.runtime_data.last_update_success
    assert hass.states.is_state(entities["peq_index_control"], "unknown")
    assert hass.states.is_state(entities["peq_boost"], "unknown")
    device.answer = True
    await entry.runtime_data.async_refresh()
    assert hass.states.is_state(entities["peq_boost"], "0.0")


async def test_names_are_dropped_when_the_device_is_not_asked_any_more(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, "fresh")
    boost = entity_ids(hass, entry)["peq_boost"]
    await known_slot(entry, 1)

    def has_names() -> bool:
        state = hass.states.get(boost)
        assert state is not None
        return "names" in state.attributes

    device.answer = False
    # The names are kept while the integration still asks.
    for expected in (True, True, False):
        await entry.runtime_data.async_refresh()
        assert has_names() is expected
    queries = device.queries
    await entry.runtime_data.async_refresh()
    assert device.queries == queries
    assert not has_names()


@MODES
async def test_a_slot_recalled_late_is_read_after_it_took_effect(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.recalled_slot[378] = 6
    device.recall_delay = 0.02
    device.boosts[6] = 30
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=140)
    await known_slot(entry, 1)
    await entry.runtime_data.async_set_setting(378, 0)
    shown = entry.runtime_data.peq.shown
    assert shown is not None and (shown.slot, shown.boost) == (6, 3)


async def test_a_manual_reconnect_is_no_unanswered_query(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, "persistent")
    await known_slot(entry, 1)
    monitor = entry.runtime_data
    device.interrupt[334] = lambda _: monitor.reconnect()
    monitor.reconnect()
    await wait_until(lambda: device.queries >= 3)
    await known_slot(entry, 1)
    assert monitor.peq.failures == 0


async def limited_scene(
    device: PeqDevice, setup_control: SetupControl, mode: str
) -> ConfigEntry:
    """Allow a scene at any time within limits. Slot 5 boosts far above them."""
    device.boosts[5] = 200
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", max_volume_hpa_bal=140
    )
    await known_slot(entry, 1)
    return entry


def after_scene(
    device: PeqDevice, command: int, action: Callable[[SimulatedGatt], None]
) -> None:
    """Interrupt one of the reads that follow the scene."""
    device.interrupt[302] = lambda _: device.interrupt.update({command: action})


async def run_scene(entry: ConfigEntry, device: PeqDevice) -> None:
    """The PEQ, known or not, does not decide about unmuting."""
    await entry.runtime_data.async_run_action(302)
    assert device.sent == [(260, 1), (302, 0), (260, 0)]
    assert device.mute == 0


@MODES
async def test_older_filters_do_not_hide_a_newer_slot(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await limited_scene(device, setup_control, mode)

    def change(gatt: SimulatedGatt) -> None:
        older = device.content()
        change_slot(device, 5)(gatt)
        gatt.emit(event_frame(334, **older))

    after_scene(device, 278, change)
    await run_scene(entry, device)
    await known_slot(entry, 5)


@MODES
async def test_unreadable_filters_do_not_keep_the_device_muted(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await limited_scene(device, setup_control, mode)
    device.recalled_slot[302] = 5
    device.interrupt[302] = lambda _: setattr(device, "readable", False)
    await run_scene(entry, device)


@MODES
async def test_filters_sent_before_the_recall_took_effect_are_read_again(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await limited_scene(device, setup_control, mode)
    device.recalled_slot[302] = 5
    device.recall_delay = 0.05

    def older_filters(gatt: SimulatedGatt) -> None:
        frame = event_frame(334, **device.content())
        gatt.timers.append(
            asyncio.get_running_loop().call_later(0.02, gatt.emit, frame)
        )

    device.interrupt[302] = older_filters
    await run_scene(entry, device)
    await known_slot(entry, 5)


@MODES
async def test_a_scene_does_not_need_a_reported_peq(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await limited_scene(device, setup_control, mode)
    entry.runtime_data.peq.failures = 3
    await run_scene(entry, device)


@MODES
@pytest.mark.parametrize("late", [True, False])
@pytest.mark.parametrize("command,value", [(260, 1), (256, 0)])
async def test_mute_and_standby_pass_an_unanswered_query(
    simulation: Simulation,
    mode: str,
    late: bool,
    command: int,
    value: int,
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, mode)
    await known_slot(entry, 1)
    runtime = entry.runtime_data
    failures = runtime.peq.failures
    device.answer = False
    runtime.peq.stale = True
    waiting = device.hold_reply()
    with (
        patch.object(transport, "PEQ_HANDOVER", 0.05),
        patch.object(transport, "RESPONSE_TIMEOUT", 1),
    ):
        refresh = asyncio.create_task(runtime.async_request_refresh())
        await wait_until(lambda: waiting)
        if late:
            # The reply still comes, in fresh mode on the next connection.
            device.interrupt[command] = waiting[0]
        started = asyncio.get_running_loop().time()
        if command == 260:
            await runtime.async_set_mute(value)
        else:
            await runtime.async_set_power(value)
        assert asyncio.get_running_loop().time() - started < 0.8
        await refresh
    assert device.sent == [(command, value)]
    assert runtime.peq.failures == failures
    assert runtime.last_update_success
    if mode == "persistent":
        assert len(simulation.clients) == 1
    if command == 256:
        assert device.settings["is_on"] == 0


@MODES
@pytest.mark.parametrize("late", [True, False])
async def test_mute_passes_a_control_waiting_for_an_unanswered_query(
    mode: str, late: bool, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, mode)
    await known_slot(entry, 1)
    runtime = entry.runtime_data
    device.answer = False
    runtime.peq.stale = True
    waiting = device.hold_reply()
    with (
        patch.object(transport, "PEQ_HANDOVER", 0.05),
        patch.object(transport, "RESPONSE_TIMEOUT", 1),
    ):
        change = asyncio.create_task(runtime.async_set_range(409, 3, False))
        await wait_until(lambda: waiting)
        if late:
            # In fresh mode this is another connection than that of the query.
            device.interrupt[260] = waiting[0]
        started = asyncio.get_running_loop().time()
        await runtime.async_set_mute(1)
        assert asyncio.get_running_loop().time() - started < 0.8
        # Without the present slot no choice may be disabled.
        with pytest.raises(HomeAssistantError):
            await change
    assert device.sent == [(260, 1)] and device.mute == 1
    assert device.settings["peq_options"] == 2047
    assert runtime.last_update_success


async def test_no_recovery_read_after_a_failed_cleanup(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, "fresh", max_volume_hpa_bal=100)
    await known_slot(entry, 1)
    held: list[SimulatedGatt] = []

    def fail_cleanup(gatt: SimulatedGatt) -> None:
        held.append(gatt)
        device.answer = device.follow_up = False
        gatt.client.disconnect.side_effect = BleakError("interrupted")

    device.interrupt[330] = fail_cleanup
    queries = device.queries
    runtime = entry.runtime_data
    with pytest.raises(HomeAssistantError):
        await runtime.async_set_setting(330, 2)
    try:
        assert runtime.peq.stale
        assert runtime._recovery is None
        # Only one, after the change.
        assert device.queries == queries + 1
    finally:
        held[0].client.disconnect.side_effect = held[0].disconnect
        # The removal of the entry retries the cleanup.
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_a_late_reply_does_not_answer_the_next_query(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, "fresh")
    await known_slot(entry, 1)
    runtime = entry.runtime_data
    device.answer = False
    waiting = device.hold_reply()
    await runtime.async_refresh()
    assert waiting and runtime.peq.failures == 1
    # The old reply arrives before the new one, which reports another slot.
    device.answer = True
    device.peq["peq_index"] = 2
    device.interrupt[334] = waiting[0]
    await runtime.async_refresh()
    assert runtime.peq.reported["peq_index"] == 2


@pytest.mark.parametrize("volume_memory", [0, 2])
@pytest.mark.parametrize(
    "memory,command,event",
    [(0, 262, {"input_type": 1}), (1, 264, {"output_type": 6})],
)
async def test_a_route_changed_at_the_device_can_change_the_slot(
    simulation: Simulation,
    setup_control: SetupControl,
    volume_memory: int,
    memory: int,
    command: int,
    event: dict[str, int],
) -> None:
    device = PeqDevice()
    device.settings |= {"peq_memory_mode": memory, "volume_memory_mode": volume_memory}
    entry = await setup_control(device.configure, "persistent", max_volume_hpa_bal=100)
    await known_slot(entry, 1)
    device.settings |= event
    device.peq["peq_index"] = 5
    simulation.clients[-1].emit(event_frame(command, **event))
    assert entry.runtime_data.peq.stale
    await known_slot(entry, 5)


async def test_a_route_change_seen_only_in_the_status_reads_the_slot(
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    device.settings["peq_memory_mode"] = 0
    entry = await setup_control(device.configure, "persistent")
    await known_slot(entry, 1)
    device.settings["input_type"] = 1
    device.peq["peq_index"] = 5
    await entry.runtime_data.async_request_refresh()
    await known_slot(entry, 5)


@MODES
async def test_a_control_waiting_for_a_status_skips_the_query(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await setup_control(device.configure, mode)
    await known_slot(entry, 1)
    queries = device.queries
    with entry.runtime_data.peq.let_pass(True):
        await entry.runtime_data.async_refresh()
        await asyncio.sleep(0.05)
    assert device.queries == queries
