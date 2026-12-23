"""Exercise the PEQ query, its sensor and the limits that include its boost."""

import asyncio
import json
import logging
from collections.abc import Callable
from typing import Any
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from custom_components.topping_ble import coordinator, persistent, transport
from custom_components.topping_ble.diagnostics import async_get_config_entry_diagnostics

from .conftest import (
    PEQ_PRESET,
    SetupControl,
    SimulatedGatt,
    Simulation,
    decode_request,
    entity_ids,
    event_frame,
    peq_content,
    reached,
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
    # The status limit is -50 dB and the boost 6.5 dB.
    volume = hass.states.get(entities["volume_control"])
    assert volume is not None and volume.attributes["max"] == -56.5
    assert await hass.config_entries.async_reload(entry.entry_id)
    await known_slot(entry, 4)
    assert simulation.commands == [[278, 334]] * 2
    diagnostics = await async_get_config_entry_diagnostics(hass, entry)
    states = [state.as_dict() for state in hass.states.async_all()]
    for text in (caplog.text, json.dumps(diagnostics), json.dumps(states, default=str)):
        assert PEQ_PRESET not in text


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
    assert hass.states.is_state(entities["volume_raw"], "151")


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
async def test_volume_and_unmute_respect_the_boost(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[1] = 60
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    volume = entities["volume_control"]
    with pytest.raises(HomeAssistantError):
        await set_volume(hass, volume, -55.5)
    await set_volume(hass, volume, -56)
    assert device.settings["volume"] == 112
    await entry.runtime_data.async_set_mute(1)
    # Raised at the front panel, where no limit applies.
    device.settings["volume"] = 111
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: entry.runtime_data.data.raw["volume"] == 111)
    with pytest.raises(HomeAssistantError, match="possible PEQ boost of 6 dB"):
        await entry.runtime_data.async_set_mute(0)
    assert device.mute == 1
    await turn(hass, entities["peq_control"], 0)
    if mode == "persistent":
        # Without PEQ the same level is allowed.
        await entry.runtime_data.async_set_mute(0)
        assert device.mute == 0
    else:
        # It may have been turned on again since the last connection.
        with pytest.raises(HomeAssistantError, match="possible PEQ boost"):
            await entry.runtime_data.async_set_mute(0)


@MODES
async def test_a_slot_changed_at_the_device_counts_before_the_next_change(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    device.boosts[2] = 100
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=140)
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    # Reported without the filters, or not at all when there is no connection.
    device.peq["peq_index"] = 2
    if mode == "persistent":
        simulation.clients[-1].emit(event_frame(330, peq_index=2))
        assert hass.states.is_state(entities["peq_boost"], "unknown")
        assert hass.states.is_state(entities["peq_index_control"], "EQ2")
    with pytest.raises(HomeAssistantError, match="PEQ boost of 10 dB"):
        await set_volume(hass, entities["volume_control"], -73)
    assert device.settings["volume"] == 151
    await known_slot(entry, 2)
    assert hass.states.is_state(entities["peq_boost"], "10.0")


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
    # The present boost already exceeds the limit, and must not trap the user.
    await select(hass, entities["peq_index_control"], "EQ5")
    assert device.slot == 5
    assert entry.runtime_data.control_available
    assert hass.states.is_state(entities["peq_index_control"], "EQ5")
    assert hass.states.is_state(entities["peq_boost"], "2.0")


@MODES
@pytest.mark.parametrize(
    "command,key,option",
    [(378, "peq_memory_mode_control", "Follow input"), (302, "scene_c1", None)],
)
@pytest.mark.parametrize("boost", [0, 200])
async def test_a_recalled_slot_is_read_before_unmuting(
    hass: HomeAssistant,
    mode: str,
    command: int,
    key: str,
    option: str | None,
    boost: int,
    setup_control: SetupControl,
) -> None:
    device = PeqDevice()
    device.recalled_slot[command] = 6
    device.boosts[6] = boost
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", max_volume_hpa_bal=140
    )
    entities = entity_ids(hass, entry)
    await known_slot(entry, 1)
    if option is None:
        press = hass.services.async_call(
            "button", "press", {"entity_id": entities[key]}, blocking=True
        )
        if boost:
            with pytest.raises(HomeAssistantError, match=r"stays muted: .*PEQ boost"):
                await press
        else:
            await press
        assert device.mute == bool(boost)
    else:
        await select(hass, entities[key], option)
    await known_slot(entry, 6)
    assert entry.runtime_data.control_available
    assert hass.states.is_state(entities["peq_index_control"], "EQ6")
    assert hass.states.is_state(entities["peq_boost"], f"{boost / 10}")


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
    assert volume is not None and volume.attributes["max"] == -80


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
@pytest.mark.parametrize("command", [334, 278])
async def test_a_slot_changed_during_a_recall_prevents_unmuting(
    hass: HomeAssistant, mode: str, command: int, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[5] = 200
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", max_volume_hpa_bal=140
    )
    await known_slot(entry, 1)
    # The scene is sent under mute; the interruption hits one of the reads after it.
    device.interrupt[302] = lambda _: device.interrupt.update(
        {command: change_slot(device, 5)}
    )
    with pytest.raises(HomeAssistantError, match="muted"):
        await entry.runtime_data.async_run_action(302)
    assert device.mute == 1
    assert device.sent == [(260, 1), (302, 0)]
    await known_slot(entry, 5)


@MODES
@pytest.mark.parametrize("command", [334, 278])
async def test_a_slot_changed_before_the_write_prevents_an_increase(
    hass: HomeAssistant, mode: str, command: int, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[5] = 200
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=140)
    await known_slot(entry, 1)
    entry.runtime_data.peq.stale = True
    device.interrupt[command] = change_slot(device, 5)
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_volume(-73)
    assert device.settings["volume"] == 151
    assert device.sent == []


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
    """Allow a scene at any time within limits, which slot 5 exceeds."""
    device.boosts[5] = 200
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", max_volume_hpa_bal=140
    )
    await known_slot(entry, 1)
    return entry


async def scene_stays_muted(entry: ConfigEntry, device: PeqDevice) -> None:
    with pytest.raises(HomeAssistantError, match="muted"):
        await entry.runtime_data.async_run_action(302)
    assert device.mute == 1
    assert device.sent == [(260, 1), (302, 0)]


def after_scene(
    device: PeqDevice, command: int, action: Callable[[SimulatedGatt], None]
) -> None:
    """Interrupt one of the reads that follow the scene."""
    device.interrupt[302] = lambda _: device.interrupt.update({command: action})


@MODES
async def test_a_scene_within_limits_unmutes_with_known_filters(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await limited_scene(device, setup_control, mode)
    await entry.runtime_data.async_run_action(302)
    assert device.sent == [(260, 1), (302, 0), (260, 0)]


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
    await scene_stays_muted(entry, device)
    await known_slot(entry, 5)


@MODES
async def test_unreadable_filters_keep_the_device_muted(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await limited_scene(device, setup_control, mode)
    device.recalled_slot[302] = 5
    device.interrupt[302] = lambda _: setattr(device, "readable", False)
    await scene_stays_muted(entry, device)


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
    await scene_stays_muted(entry, device)
    await known_slot(entry, 5)


@MODES
async def test_a_scene_is_refused_if_the_peq_is_never_reported(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    entry = await limited_scene(device, setup_control, mode)
    entry.runtime_data.peq.failures = 3
    with pytest.raises(HomeAssistantError, match="does not report its PEQ"):
        await entry.runtime_data.async_run_action(302)
    assert device.sent == [] and device.mute == 0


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
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    await known_slot(entry, 1)
    runtime = entry.runtime_data
    device.answer = False
    runtime.peq.stale = True
    waiting = device.hold_reply()
    with (
        patch.object(transport, "PEQ_HANDOVER", 0.05),
        patch.object(transport, "RESPONSE_TIMEOUT", 1),
    ):
        volume = asyncio.create_task(runtime.async_set_volume(-60.0))
        await wait_until(lambda: waiting)
        if late:
            # In fresh mode this is another connection than that of the query.
            device.interrupt[260] = waiting[0]
        started = asyncio.get_running_loop().time()
        await runtime.async_set_mute(1)
        assert asyncio.get_running_loop().time() - started < 0.8
        # Without the present boost the volume must not change.
        with pytest.raises(HomeAssistantError):
            await volume
    assert device.sent == [(260, 1)] and device.mute == 1
    assert device.settings["volume"] == 151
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
        # One before and one after the change.
        assert device.queries == queries + 2
    finally:
        held[0].client.disconnect.side_effect = held[0].disconnect
        # The removal of the entry retries the cleanup.
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    "mode,own", [("fresh", True), ("persistent", True), ("fresh", False)]
)
async def test_a_waiting_unmute_relies_on_the_slot_that_was_shown(
    mode: str, own: bool, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[2] = 100
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    await known_slot(entry, 1)
    runtime = entry.runtime_data
    device.held = (260, 1)
    muting = asyncio.create_task(runtime.async_set_mute(1))
    await reached(device.reached_step)
    unmuting = asyncio.create_task(runtime.async_set_mute(0))
    await asyncio.sleep(0)
    if not own:
        # The level stays within the limit, but the slot was not shown yet.
        device.peq["peq_index"] = 2
    device.release.set()
    await muting
    if own:
        await unmuting
        assert device.mute == 0
        return
    with pytest.raises(HomeAssistantError, match="PEQ slot or its boost"):
        await unmuting
    assert device.mute == 1
    await known_slot(entry, 2)
    # Now it is shown, so the next request may rely on it.
    await runtime.async_set_mute(0)
    assert device.mute == 0


@MODES
async def test_a_volume_relies_on_the_slot_that_was_shown(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[2] = 100
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    await known_slot(entry, 1)
    runtime = entry.runtime_data
    device.peq["peq_index"] = 2
    # The change is noticed with the next query.
    runtime.peq.stale = mode == "persistent"
    if mode == "fresh":
        with pytest.raises(HomeAssistantError, match="PEQ slot or its boost"):
            await runtime.async_set_volume(-70.0)
        assert device.sent == []
    await runtime.async_set_volume(-70.0)
    assert device.settings["volume"] == 140


async def test_a_late_reply_does_not_answer_the_next_query(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[1] = 100
    entry = await setup_control(device.configure, "fresh", max_volume_hpa_bal=100)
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
    await runtime.async_set_volume(-52.0)
    assert device.settings["volume"] == 104
    assert runtime.peq.reported["peq_index"] == 2


@MODES
async def test_unmuting_needs_an_answer_from_after_the_change(
    mode: str, setup_control: SetupControl
) -> None:
    device = PeqDevice()
    device.boosts[5] = 200
    device.settings |= {"volume_memory_mode": 1, "volume": 110}
    device.recalled[376] = {"volume": 110}
    entry = await setup_control(
        device.configure, mode, max_volume_hpa_bal=100, loud_changes="limits"
    )
    await known_slot(entry, 1)

    def select(_: SimulatedGatt) -> None:
        # Another slot is selected at the device, which does not report it.
        device.peq["peq_index"] = 5

    device.interrupt[376] = select
    with pytest.raises(HomeAssistantError, match="stays muted"):
        await entry.runtime_data.async_set_setting(376, 2)
    assert device.sent == [(260, 1), (376, 2)] and device.mute == 1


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
    assert not entry.runtime_data.peq.current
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
