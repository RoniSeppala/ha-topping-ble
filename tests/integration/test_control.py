"""Exercise opt-in mute through real Home Assistant switch services."""

import asyncio
import json
import logging
import struct
from collections.abc import Callable
from contextlib import nullcontext
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry

from custom_components.topping_control import coordinator, persistent, transport
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    CONF_MONITORING_ENABLED,
    CONF_POLLING_MODE,
)

from .conftest import (
    UNSOLICITED,
    SetupControl,
    SimulatedGatt,
    Simulation,
    advertise,
    create_entry,
    decode_request,
    entity_ids,
    event_frame,
    reached,
    response_frame,
    status_frame,
    wait_until,
)
from .test_persistent import press

# Frames recorded from the device, not produced by the encoder under test.
WAKE_FRAMES = [
    bytes.fromhex(event["hex"])
    for event in json.loads(
        (Path(__file__).parents[1] / "unit/fixtures/dx5_ii_wake_events.json").read_text(
            encoding="utf-8"
        )
    )["events"]
]

# Original values of the maintainer's device.
SETTING_FIELDS = {
    "brightness_type": 1,
    "filter": 0,
    "display_mode": 2,
    "theme": 6,
    "polarity": 0,
    "vu_meter_level": 0,
    "vu_display_mode": 0,
    "dim_screen_timeout": 0,
    "dim_screen_type": 0,
    "audio_bt_enable": 1,
    "usb_mode": 1,
    "power_trigger": 0,
    "trigger_out": 0,
    "language": 0,
    "input_option": 1,
    "spdif_select": 0,
    "remote_mute": 0,
    "multifunction_key": 1,
    "multifunction_double_key": 3,
    "remote_a_key_function": 6,
    "remote_b_key_function": 4,
}
# Command and full mask of each range, whose bits have their own switch.
RANGES = {
    "input_options": (364, 15),
    "output_options": (366, 127),
    "peq_options": (409, 2047),
    "pcm_options": (410, 255),
    "crossfeed_options": (411, 127),
}
SETTING_CASES = [
    ("brightness_type", 274, "low", 0),
    ("filter", 284, "f_8", 7),
    ("display_mode", 344, "vu", 1),
    ("theme", 346, "white", 8),
    ("polarity", 368, "inverted", 1),
    ("vu_meter_level", 372, "+10dBu", 1),
    ("vu_display_mode", 374, "all_off", 3),
    ("dim_screen_timeout", 403, "60_seconds", 60),
    ("dim_screen_type", 404, "completely_off", 1),
    ("audio_bt_enable", 266, "bluetooth_input_only", 2),
    ("usb_mode", 272, "UAC 1.0", 0),
    ("power_trigger", 348, "12v", 1),
    ("trigger_out", 405, "follow_line_out", 1),
    ("language", 358, "traditional_chinese", 3),
    ("input_option", 362, "auto_detect", 0),
    ("spdif_select", 390, "2", 1),
    ("remote_mute", 408, "input_based", 1),
    ("multifunction_key", 356, "previous_track", 14),
    ("multifunction_double_key", 406, "input_select", 0),
    ("remote_a_key_function", 380, "crossfeed", 11),
    ("remote_b_key_function", 382, "play_pause", 13),
]


def old_status() -> Any:
    """Make the last status too old to rely on, so that a change reads first."""
    return patch.object(persistent.PersistentMonitor, "_baseline_max_age", -1)


class ControlDevice:
    """One simulated physical device whose state survives BLE disconnection."""

    def __init__(self) -> None:
        self.mute = 0
        self.fault = ""
        self.settings: dict[str, object] = {
            "step": 0,
            "volume": 151,
            "aptx_enable": 1,
            "remote_enable": 1,
            "dc_detection_sensitivity": 1,
            **SETTING_FIELDS,
        }
        self.hold: asyncio.Event | None = None
        self.entered = asyncio.Event()
        self.ack_hold: asyncio.Event | None = None
        self.setter_entered = asyncio.Event()
        self.emit_mute_event = True
        self.delayed_wake = False
        self.wake_pending = False
        self.stuck_wake = False
        self.late_unmute = False
        # Wake events overtaking the confirming status, or following it.
        self.wake_frames_early: list[bytes] = []
        self.wake_frames_late: list[bytes] = []
        self.partial_after_volume = False
        # The device sends its full status after a step change, later than the reply.
        self.step_status_delay: float | None = 0.05
        self.late_step_status: Callable[[], None] | None = None
        self.late_gatt: SimulatedGatt | None = None
        # Never part of the full status.
        self.peq: dict[str, object] = {"enable": 1, "peq_index": 1}
        # Recorded: this link stays up but is not answered after an aptX change.
        self.silent: SimulatedGatt | None = None
        # Events which follow the reply to a command.
        self.events_after: dict[int, list[tuple[int, dict[str, object]]]] = {}
        # Settings which a command changes without reporting them.
        self.changed_after: dict[int, dict[str, object]] = {}

    def configure(self, gatt: SimulatedGatt) -> None:
        gatt.control = True
        gatt.pre_request = UNSOLICITED

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            assert characteristic is gatt.write and response is False
            request = decode_request(payload)
            if gatt is self.silent:
                return
            if self.late_step_status is not None and gatt is not self.late_gatt:
                # Recorded: the rest of a message which the disconnection cut off
                # arrives on the next connection.
                self.late_step_status = None
                gatt.emit(struct.pack(">2sHH", b"\x5e\xc7", 1, 122) + bytes(122))
            if request["cmd"] == 278:
                if self.hold is not None:
                    self.entered.set()
                    await self.hold.wait()
                status = status_frame(is_mute=self.mute, **self.settings)
                if self.fault == "mute_during_status":
                    # The mute overtakes a status which still reports unmuted.
                    self.mute = 1
                    gatt.emit(event_frame(260, is_mute=True))
                early, self.wake_frames_early = self.wake_frames_early, []
                late, self.wake_frames_late = self.wake_frames_late, []
                if self.settings.get("is_on") != 1:
                    self.wake_frames_early, self.wake_frames_late = early, late
                    early = late = []
                for frame in early:
                    gatt.emit(frame)
                gatt.emit_status(status)
                for frame in late:
                    gatt.emit(frame)
                if self.partial_after_volume and self.settings["volume"] == 152:
                    self.partial_after_volume = False
                    gatt.emit(UNSOLICITED[:4])
                if self.late_unmute and self.settings.get("is_on") == 1:
                    self.mute = 0
                if self.wake_pending:
                    self.wake_pending = False
                    self.settings["is_on"] = 1
                if self.fault == "output_reconciliation":
                    gatt.emit(event_frame(264, output_type=4))
                return
            if self.late_step_status is not None:
                # The next setter overtakes the status, which then precedes its reply.
                self.late_step_status()
            if request["cmd"] == 258 and self.fault in ("missing", "disconnect"):
                # The setter is lost, so a resend would be observable.
                if self.fault == "disconnect":
                    await gatt.disconnect()
                return
            if request["cmd"] in (256, 258, 262, 264):
                field = {
                    256: "is_on",
                    258: "volume",
                    262: "input_type",
                    264: "output_type",
                }[request["cmd"]]
                value = request["data"][field]
                if request["cmd"] == 256 and value == 1 and self.stuck_wake:
                    pass
                elif request["cmd"] == 256 and value == 1 and self.delayed_wake:
                    self.wake_pending = True
                else:
                    self.settings[field] = value
                    if request["cmd"] == 256 and value == 1 and not self.late_unmute:
                        self.mute = 0
                if self.ack_hold is not None:
                    self.setter_entered.set()
                    await self.ack_hold.wait()
                data = request["data"]
                if request["cmd"] in (262, 264):
                    data = {
                        **data,
                        "volume": self.settings["volume"],
                        "step": self.settings["step"],
                    }
                    if self.fault == "routing_volume_change":
                        self.settings["volume"] = 150
                        data["volume"] = 150
                    if self.fault == "routing_step_change":
                        data["step"] = 1
                        data["volume"] = 76
                    if self.fault == "routing_gain_change":
                        self.settings["headphone_gain"] = 1
                    gatt.emit(event_frame(request["cmd"], **{field: value}))
                    if self.fault == "routing_recalls_effects":
                        self.settings["crossfeed_type"] = 1
                        gatt.emit(event_frame(396, crossfeed_type=1))
                        gatt.emit(event_frame(336, enable=False))
                    if request["cmd"] == 264 or self.fault == "input_peq_event":
                        gatt.emit(event_frame(330, peq_index=1))
                if self.fault in ("wrong_volume_ack", "wrong_volume_status"):
                    self.settings["volume"] = 150
                    if self.fault == "wrong_volume_ack":
                        data = {**data, "volume": 150}
                gatt.emit(response_frame({**request, "type": 1, "data": data}))
                return
            if request["cmd"] in (330, 336):
                ((field, value),) = request["data"].items()
                self.peq[field] = value
                if self.fault == "peq_changes_volume":
                    self.settings["volume"] = 60
                reported = 0 if self.fault == "wrong_peq_reply" else value
                if field == "enable":
                    # Recorded: the reply holds a Boolean for the integer request.
                    data = {"enable": bool(reported)}
                    gatt.emit(response_frame({**request, "type": 1, "data": data}))
                    return
                data = {"peq_index": reported}
                gatt.emit(response_frame({**request, "type": 1, "data": data}))
                gatt.emit(event_frame(330, peq_index=value))
                if self.fault == "conflicting_peq_event":
                    gatt.emit(event_frame(330, peq_index=7))

                def emit_peq() -> None:
                    if self.late_step_status is emit_peq:
                        self.late_step_status = None
                        if gatt.client.is_connected:
                            gatt.emit(event_frame(334, peq={"index": 1, "names": []}))

                if self.step_status_delay:
                    self.late_step_status, self.late_gatt = emit_peq, gatt
                    gatt.timers.append(
                        asyncio.get_running_loop().call_later(
                            self.step_status_delay, emit_peq
                        )
                    )
                return
            if request["cmd"] in (268, 270):
                field = {268: "aptx_enable", 270: "remote_enable"}[request["cmd"]]
                value = request["data"]["enable"]
                if self.fault != "ignored_setting":
                    self.settings[field] = value
                if self.fault != "missing":
                    data = {field: value}
                    gatt.emit(response_frame({**request, "type": 1, "data": data}))
                if request["cmd"] == 268:
                    self.silent = gatt
                return
            if request["cmd"] != 260:
                ((field, value),) = request["data"].items()
                assert field in (
                    *SETTING_FIELDS,
                    "headphone_gain",
                    "step",
                    "balance",
                    "crossfeed_type",
                    "convolution",
                    "simple",
                    *RANGES,
                    "peq_memory_mode",
                    "crossfeed_memory_mode",
                )
                step = self.settings["step"]
                if self.fault != "ignored_setting":
                    self.settings[field] = value
                if field == "step" and step != value and self.fault != "step_keeps_raw":
                    # Recorded: the level is kept, so the raw volume changes.
                    volume = self.settings["volume"]
                    assert isinstance(volume, int)
                    self.settings["volume"] = volume // 2 if value else volume * 2
                if self.fault == "unsolicited_status":
                    raw = {"is_mute": self.mute, **self.settings}
                    gatt.emit(event_frame(278, **raw))
                if self.fault == "setting_changes_volume":
                    self.settings["volume"] = 60
                if self.fault == "setting_unmutes_or_mutes":
                    self.mute = 1
                if request["cmd"] == 344:
                    # Recorded: the device reports the VU level after this setter.
                    gatt.emit(
                        event_frame(372, vu_meter_level=self.settings["vu_meter_level"])
                    )
                if self.fault == "conflicting_setting_event":
                    gatt.emit(event_frame(344, display_mode=0))
                gatt.emit(response_frame({**request, "type": 1}))
                self.settings.update(self.changed_after.get(request["cmd"], {}))
                for command, data in self.events_after.get(request["cmd"], []):
                    gatt.emit(event_frame(command, **data))
                if request["data"] == {"crossfeed_type": 2}:
                    # Recorded: both presets follow when crossfeed is turned off.
                    gatt.emit(event_frame(398, convolution=0))
                    gatt.emit(event_frame(400, simple=self.settings.get("simple", 0)))
                if field == "step" and self.step_status_delay:

                    def emit_status() -> None:
                        if self.late_step_status is None:
                            return
                        self.late_step_status = None
                        if gatt.client.is_connected:
                            raw = {"is_mute": self.mute, **self.settings}
                            gatt.emit(event_frame(278, **raw))

                    self.late_step_status, self.late_gatt = emit_status, gatt
                    gatt.timers.append(
                        asyncio.get_running_loop().call_later(
                            self.step_status_delay, emit_status
                        )
                    )
                return
            value = request["data"]["is_mute"]
            if self.fault not in ("mismatch", "silent_mute_mismatch"):
                self.mute = value
            if self.fault == "missing":
                return
            if self.fault == "disconnect":
                await gatt.disconnect()
                return
            acknowledgement = {**request, "type": 1}
            if self.fault == "wrong_session":
                acknowledgement["session_id"] += 1
            if self.fault == "boolean_ack":
                acknowledgement["data"] = {"is_mute": bool(value)}
            if self.fault == "wrong_command":
                gatt.emit(response_frame({**acknowledgement, "cmd": 999}))
            if self.fault == "volume_change":
                self.settings["volume"] = 152
            if self.fault == "silent_louder_volume":
                self.settings["volume"] = 60
            if self.fault == "conflicting_volume_event":
                self.settings["volume"] = 152
                gatt.emit(event_frame(258, volume=152))
            if self.fault == "output_during_setter":
                gatt.emit(event_frame(264, output_type=4))
            if self.fault == "malformed":
                gatt.emit(b"\x00" * 6)
                return
            if self.emit_mute_event and self.fault != "silent_mute_mismatch":
                gatt.emit(event_frame(260, is_mute=bool(self.mute)))
            if self.ack_hold is not None:
                self.setter_entered.set()
                await self.ack_hold.wait()
            gatt.emit(response_frame(acknowledgement))

        gatt.client.write_gatt_char.side_effect = transmit


async def turn(hass: HomeAssistant, entity_id: str, value: int) -> None:
    await hass.services.async_call(
        "switch",
        "turn_on" if value else "turn_off",
        {"entity_id": entity_id},
        blocking=True,
    )


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_power_transition_and_volume_controls(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.delayed_wake = True
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    entities = entity_ids(hass, entry)
    power = entities["power_control"]
    volume = entities["volume_control"]
    await turn(hass, power, 0)
    simulation.clients[-1].expected_setters.append((256, 0))
    assert hass.states.is_state(power, "off")
    await turn(hass, power, 1)
    simulation.clients[-1].expected_setters.append((256, 1))
    assert hass.states.is_state(power, "on")
    await hass.services.async_call(
        "number", "set_value", {"entity_id": volume, "value": -76.5}, blocking=True
    )
    simulation.clients[-1].expected_setters.append((258, 153))
    assert hass.states.is_state(volume, "-76.5")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_route_entities_and_one_db_volume(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings.update(
        step=1, volume=82, volume_memory_mode=2, input_options=15, output_options=127
    )
    entry = await setup_control(
        device.configure, mode, max_volume_hpa_bal=163, max_volume_lo_bal=164
    )
    entities = entity_ids(hass, entry)
    volume = entities["volume_control"]
    input_control = entities["input_control"]
    output_control = entities["output_control"]
    state = hass.states.get(volume)
    assert state is not None and float(state.state) == -82
    assert state.attributes["step"] == 1
    assert hass.states.is_state(input_control, "USB")
    assert hass.states.is_state(output_control, "HPA BAL")
    await hass.services.async_call(
        "number", "set_value", {"entity_id": volume, "value": -83}, blocking=True
    )
    simulation.clients[-1].expected_setters.append((258, 83))
    with pytest.raises(HomeAssistantError, match="step"):
        await entry.runtime_data.async_set_volume(-82.5)
    for entity, option, command, value in (
        (input_control, "COAX", 262, 2),
        (output_control, "LO BAL", 264, 6),
    ):
        await hass.services.async_call(
            "select",
            "select_option",
            {"entity_id": entity, "option": option},
            blocking=True,
        )
        simulation.clients[-1].expected_setters.append((command, value))
        assert hass.states.is_state(entity, option)
        assert device.settings["volume"] == 83
    with pytest.raises(HomeAssistantError, match="both output"):
        await entry.runtime_data.async_set_route(264, 3)
    assert device.settings["output_type"] == 6


@pytest.mark.parametrize(
    "settings,inputs,outputs",
    [
        (
            {"input_options": 11, "output_options": 84},
            ["USB", "OPT", "BT"],
            ["LO ALL", "HPA BAL", "LO BAL"],
        ),
        (
            {
                "input_options": 15,
                "output_options": 127,
                "mode": 1,
                "output_type": 6,
                "volume": 0,
            },
            ["USB", "OPT"],
            ["LO ALL", "LO BAL"],
        ),
    ],
)
async def test_route_options_follow_enabled_masks_and_fixed_dac(
    hass: HomeAssistant,
    settings: dict[str, int],
    inputs: list[str],
    outputs: list[str],
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.settings.update(volume_memory_mode=2, **settings)
    entry = await setup_control(
        device.configure,
        max_volume_hpa_bal=151,
        max_volume_lo_bal=0,
        max_volume_lo_se=0,
    )
    entities = entity_ids(hass, entry)
    for key, expected in (("input_control", inputs), ("output_control", outputs)):
        state = hass.states.get(entities[key])
        assert state is not None and state.attributes["options"] == expected
    with pytest.raises(HomeAssistantError):
        await hass.services.async_call(
            "select",
            "select_option",
            {"entity_id": entities["input_control"], "option": "COAX"},
            blocking=True,
        )
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_route(262, 2)
    assert device.settings.get("input_type", 0) == 0


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "fault,command,value",
    [
        ("routing_volume_change", 264, 6),
        ("routing_step_change", 264, 6),
        ("routing_gain_change", 264, 6),
        ("input_peq_event", 262, 1),
    ],
)
async def test_routing_unexpected_result_stops_control(
    simulation: Simulation,
    mode: str,
    fault: str,
    command: int,
    value: int,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.settings["volume_memory_mode"] = 2
    device.fault = fault
    entry = await setup_control(
        device.configure, mode, max_volume_hpa_bal=151, max_volume_lo_bal=151
    )
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_route(command, value)
    simulation.clients[-1].expected_setters.append((command, value))
    assert not entry.runtime_data.control_available


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_coalescing_and_expired_volume_never_write_late(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    with patch.object(coordinator, "VOLUME_COALESCE", 0.02):
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await asyncio.sleep(0)
        last = asyncio.create_task(runtime.async_set_volume(-76.5))
        # A replaced request finishes silently; the latest reports the outcome.
        await first
        await last
    simulation.clients[-1].expected_setters.append((258, 153))
    device.hold = asyncio.Event()
    deadline = "FRESH_DEADLINE" if mode == "fresh" else "CONTROL_DEADLINE"
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0),
        patch.object(coordinator, deadline, 0.1),
        old_status(),
    ):
        expired = asyncio.create_task(runtime.async_set_volume(-76))
        await reached(device.entered)
        await asyncio.sleep(0.15)
        device.hold.set()
        with pytest.raises(HomeAssistantError, match="expired before it was sent"):
            await expired
    assert device.settings["volume"] == 153


@pytest.mark.parametrize(
    "command,value,field",
    [(258, 153, "volume"), (260, 1, "is_mute"), (262, 1, "input_type")],
    ids=["volume", "mute", "input"],
)
async def test_fresh_mode_allows_for_a_slow_connection(
    simulation: Simulation,
    setup_control: SetupControl,
    command: int,
    value: int,
    field: str,
) -> None:
    """Opening a connection through a proxy can take longer than a persistent write."""
    device = ControlDevice()
    entry = await setup_control(
        device.configure, max_volume_hpa_bal=151, max_volume_lo_bal=151
    )
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    with patch.multiple(coordinator, CONTROL_DEADLINE=0.1, VOLUME_COALESCE=0):
        if command == 258:
            request = asyncio.create_task(runtime.async_set_volume(-value / 2))
        elif command == 260:
            request = asyncio.create_task(runtime.async_set_mute(value))
        else:
            request = asyncio.create_task(runtime.async_set_route(command, value))
        await reached(device.entered)
        await asyncio.sleep(0.15)
        device.hold.set()
        await request
    simulation.clients[-1].expected_setters.append((command, value))
    assert entry.runtime_data.data.raw[field] == value


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_volume_slider_shows_pending_target_and_limit_bounds(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    volume = entity_ids(hass, entry)["volume_control"]
    state = hass.states.get(volume)
    assert state is not None
    assert state.state == "-75.5"
    assert state.attributes["max"] == -75.5
    assert state.attributes["min"] == -99
    # Home Assistant rejects a value above the offered maximum before control.
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(
            "number", "set_value", {"entity_id": volume, "value": -75}, blocking=True
        )
    device.hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0), old_status():
        request = asyncio.create_task(
            hass.services.async_call(
                "number",
                "set_value",
                {"entity_id": volume, "value": -77},
                blocking=True,
            )
        )
        await reached(device.entered)
        assert hass.states.is_state(volume, "-77.0")
        # An external change during preflight rejects the request.
        device.settings["volume"] = 152
        device.hold.set()
        with pytest.raises(HomeAssistantError):
            await request
    assert device.settings["volume"] == 152
    # The display reverts to the reported volume, not the failed target.
    assert hass.states.is_state(volume, "-76.0")


async def test_volume_slider_without_limit_offers_no_increase(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure)
    volume = entity_ids(hass, entry)["volume_control"]
    state = hass.states.get(volume)
    assert state is not None
    assert state.attributes["max"] == float(state.state) == -75.5


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_volume_superseded_during_preflight_finishes_silently(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    """Rapid slider movement: only the latest target is written, without errors."""
    device = ControlDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0), old_status():
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await reached(device.entered)
        latest = asyncio.create_task(runtime.async_set_volume(-77))
        await asyncio.sleep(0)
        device.hold.set()
        await first
        await latest
    simulation.clients[-1].expected_setters.append((258, 154))
    assert device.settings["volume"] == 154
    assert runtime.last_update_success
    if mode == "fresh":
        # The connection opened for the replaced value writes the newest one.
        assert simulation.commands == [[278], [278, 258, 278]]


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_route_waiting_for_preflight_rejects_changed_volume_context(
    mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume_memory_mode"] = 2
    entry = await setup_control(
        device.configure, mode, max_volume_hpa_bal=151, max_volume_lo_bal=151
    )
    device.hold = asyncio.Event()
    operation = asyncio.create_task(entry.runtime_data.async_set_route(264, 6))
    await reached(device.entered)
    device.settings["volume"] = 153
    device.hold.set()
    with pytest.raises(HomeAssistantError, match="volume"):
        await operation
    assert entry.runtime_data.data.raw["volume"] == 153
    assert entry.runtime_data.data.raw["output_type"] == 4


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_during_unsent_volume_revokes_volume_and_mutes(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    device.hold = asyncio.Event()
    with old_status():
        volume = asyncio.create_task(entry.runtime_data.async_set_volume(-76.0))
        await reached(device.entered)
    mute = asyncio.create_task(entry.runtime_data.async_set_mute(1))
    await asyncio.sleep(0.01)
    assert not mute.done()
    device.hold.set()
    with pytest.raises(HomeAssistantError):
        await volume
    await mute
    simulation.clients[-1].expected_setters.append((260, 1))
    assert device.mute == 1
    assert device.settings["volume"] == 151
    assert entry.runtime_data.data.raw["is_mute"] == 1


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_after_submitted_volume_waits_for_it_to_settle(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    device.ack_hold = asyncio.Event()
    volume = asyncio.create_task(entry.runtime_data.async_set_volume(-76.0))
    await reached(device.setter_entered)
    volume_client = simulation.clients[-1]
    volume_client.expected_setters.append((258, 152))
    mute = asyncio.create_task(entry.runtime_data.async_set_mute(1))
    await asyncio.sleep(0.01)
    assert not mute.done()
    device.ack_hold.set()
    await volume
    await mute
    simulation.clients[-1].expected_setters.append((260, 1))
    assert device.settings["volume"] == 152 and device.mute == 1


async def test_volume_event_outside_step_range_is_not_published(
    simulation: Simulation, monkeypatch: pytest.MonkeyPatch, setup_control: SetupControl
) -> None:
    monkeypatch.setattr(persistent, "MIN_REQUEST_INTERVAL", 0)
    device = ControlDevice()
    device.settings.update(step=1, volume=82)
    entry = await setup_control(device.configure, "persistent")
    published: list[object] = []
    remove = entry.runtime_data.async_add_listener(
        lambda: published.append(entry.runtime_data.data.raw["volume"])
    )
    requests = len(simulation.clients[-1].commands)
    # Raw 150 is valid at the half-dB step but outside the 1 dB step's range.
    # The device has actually moved to raw 81; only the full read may show it.
    device.settings["volume"] = 81
    simulation.clients[-1].emit(event_frame(258, volume=150))
    await wait_until(lambda: len(simulation.clients[-1].commands) > requests)
    await wait_until(lambda: 81 in published)
    assert 150 not in published
    assert entry.runtime_data.data.raw["volume"] == 81
    remove()


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unmute_and_wake_require_configured_limit(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.mute = 1
    entry = await setup_control(device.configure, mode)
    with pytest.raises(HomeAssistantError, match="limit"):
        await entry.runtime_data.async_set_mute(0)
    await entry.runtime_data.async_set_power(0)
    simulation.clients[-1].expected_setters.append((256, 0))
    with pytest.raises(HomeAssistantError, match="limit"):
        await entry.runtime_data.async_set_power(1)
    assert device.settings["is_on"] == 0 and device.mute == 1


async def test_options_validate_and_clear_volume_limits_without_setters(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    options = {
        CONF_CONNECTION_MODE: "fresh",
        CONF_CONTROL_ENABLED: True,
        CONF_MONITORING_ENABLED: True,
        CONF_POLLING_MODE: "60_seconds",
    }
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    invalid = await hass.config_entries.options.async_configure(
        flow["flow_id"], {**options, "max_volume_hpa_bal": "-75.25"}
    )
    assert invalid["type"] is FlowResultType.FORM
    assert invalid["errors"] == {"max_volume_hpa_bal": "invalid_volume_limit"}
    result = await hass.config_entries.options.async_configure(
        flow["flow_id"],
        {**options, "max_volume_hpa_bal": "-76.5", "max_volume_lo_bal": "0"},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["max_volume_hpa_bal"] == 153
    assert entry.options["max_volume_lo_bal"] == 0
    assert entry.runtime_data.effective_volume_limit == -76.5
    assert device.settings["volume"] == 151
    with pytest.raises(HomeAssistantError, match="maximum"):
        await entry.runtime_data.async_set_volume(-76)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        flow["flow_id"], {**options, "max_volume_hpa_bal": "", "max_volume_lo_bal": "0"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert "max_volume_hpa_bal" not in entry.options
    assert entry.runtime_data.effective_volume_limit is None
    assert device.settings["volume"] == 151
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_options_show_stored_limits_and_omitted_field_clears_limit(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """The frontend omits a cleared optional field; that must unset the limit."""
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    options = {
        CONF_CONNECTION_MODE: "fresh",
        CONF_CONTROL_ENABLED: True,
        CONF_MONITORING_ENABLED: True,
        CONF_POLLING_MODE: "60_seconds",
    }
    entry = create_entry(
        hass, options={**options, "max_volume_hpa_bal": 151, "max_volume_lo_se": 100}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    schema = flow["data_schema"]
    assert schema is not None
    suggested = {
        str(key): (key.description or {}).get("suggested_value")
        for key in schema.schema
    }
    assert suggested["max_volume_hpa_bal"] == "-75.5"
    assert suggested["max_volume_lo_se"] == "-50.0"
    assert suggested["max_volume_lo_bal"] is None
    result = await hass.config_entries.options.async_configure(
        flow["flow_id"], {**options, "max_volume_hpa_bal": "-75.5"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["max_volume_hpa_bal"] == 151
    assert "max_volume_lo_se" not in entry.options
    assert device.settings["volume"] == 151
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_volume_request_waiting_for_poll_cannot_use_changed_volume(
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    refresh = asyncio.create_task(runtime.async_request_refresh())
    await reached(device.entered)
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        control = asyncio.create_task(runtime.async_set_volume(-76))
        await asyncio.sleep(0)
        device.settings["volume"] = 153
        device.hold.set()
        await refresh
        with pytest.raises(HomeAssistantError):
            await control
    assert device.settings["volume"] == 153


async def test_volume_superseded_while_waiting_for_poll_finishes_silently(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    """A request replaced while a fresh poll holds the connection stays silent."""
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    refresh = asyncio.create_task(runtime.async_request_refresh())
    await reached(device.entered)
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await wait_until(lambda: runtime.volume_target == -76)
        await asyncio.sleep(0)
        latest = asyncio.create_task(runtime.async_set_volume(-77))
        await asyncio.sleep(0)
        device.hold.set()
        await refresh
        await first
        await latest
    simulation.clients[-1].expected_setters.append((258, 154))
    assert device.settings["volume"] == 154


@pytest.mark.parametrize(
    ("event", "detail"),
    [
        (event_frame(330, peq_index=1), "peq_index event 1"),
        (event_frame(390, unmapped=1), "command 390"),
        (event_frame(394, dc_detection_sensitivity=2), "event 2, status 1"),
        # An unsolicited full status is never trusted as the preliminary read.
        (event_frame(278, volume=0), "command 278"),
    ],
)
async def test_unreconcilable_event_during_volume_preflight_fences_control(
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    event: bytes,
    detail: str,
    setup_control: SetupControl,
) -> None:
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_control")
    device = ControlDevice()
    entry = await setup_control(device.configure, "persistent", max_volume_hpa_bal=151)
    device.hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0), old_status():
        control = asyncio.create_task(entry.runtime_data.async_set_volume(-76))
        await reached(device.entered)
        simulation.clients[-1].emit(event)
        device.hold.set()
        with pytest.raises(HomeAssistantError, match="state_mismatch"):
            await control
    assert device.settings["volume"] == 151
    # Field-level diagnosis reaches the debug log without device identifiers.
    assert detail in caplog.text


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unconfirmed_wake_remains_fenced_across_reload_until_full_status(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["is_on"] = 0
    device.stuck_wake = True
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    power = entity_ids(hass, entry)["power_control"]
    with (
        patch.object(transport, "POWER_TRANSITION_TIMEOUT", 0.1),
        pytest.raises(HomeAssistantError, match="transition_timeout"),
    ):
        await entry.runtime_data.async_set_power(1)
    simulation.clients[-1].expected_setters.append((256, 1))
    assert not entry.runtime_data.available_for(256)
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert not entry.runtime_data.available_for(256)
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_power(1)
    device.settings["is_on"] = 1
    if mode == "persistent":
        simulation.clients[-1].emit(event_frame(256, is_on=True))
        assert not entry.runtime_data.available_for(256)
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: entry.runtime_data.available_for(256))
    assert hass.states.is_state(power, "on")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unconfirmed_wake_fence_clears_on_full_status_after_window(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["is_on"] = 0
    device.stuck_wake = True
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    with (
        patch.object(transport, "POWER_TRANSITION_TIMEOUT", 0.1),
        pytest.raises(HomeAssistantError, match="transition_timeout"),
    ):
        await entry.runtime_data.async_set_power(1)
    simulation.clients[-1].expected_setters.append((256, 1))
    pending = hass.data[coordinator._PENDING]
    assert entry.runtime_data.address in pending
    # The wake never takes effect and the knob is turned while still fenced.
    device.settings["volume"] = 160
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await wait_until(lambda: entry.runtime_data.data.raw["volume"] == 160)
    assert entry.runtime_data.address in pending
    assert not entry.runtime_data.available_for(256)
    # A full status read after the window clears the fence despite the change.
    before, command, value, _ = pending[entry.runtime_data.address]
    pending[entry.runtime_data.address] = (before, command, value, hass.loop.time() - 1)
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: entry.runtime_data.available_for(256))
    assert entry.runtime_data.address not in pending
    assert entry.runtime_data.data.raw["is_on"] == 0


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("muted", [0, 1])
@pytest.mark.parametrize("split", range(6))
async def test_recorded_wake_events_do_not_fail_a_confirmed_wake(
    simulation: Simulation,
    mode: str,
    muted: int,
    split: int,
    setup_control: SetupControl,
) -> None:
    """The events may arrive on either side of the confirming status."""
    device = ControlDevice()
    device.mute = muted
    device.settings.update(is_on=0, volume=180)
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=180)
    runtime = entry.runtime_data
    device.wake_frames_early = WAKE_FRAMES[:split]
    device.wake_frames_late = WAKE_FRAMES[split:]
    await runtime.async_set_power(1)
    client = simulation.clients[-1]
    client.expected_setters.append((256, 1))
    assert runtime.last_update_success
    assert (runtime.data.raw["is_on"], runtime.data.raw["is_mute"]) == (1, 0)
    assert runtime.available_for(256)
    if mode == "persistent":
        assert simulation.clients == [client]


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_muted_wake_waits_for_the_reported_unmute(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    """The first awake status may still report mute; it must not be published."""
    device = ControlDevice()
    device.mute = 1
    device.late_unmute = True
    device.settings["is_on"] = 0
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    await runtime.async_set_power(1)
    simulation.clients[-1].expected_setters.append((256, 1))
    assert (runtime.data.raw["is_on"], runtime.data.raw["is_mute"]) == (1, 0)


async def test_muted_wake_with_louder_volume_is_reported_as_mismatch(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.mute = 1
    device.settings.update(is_on=0, volume=180)
    entry = await setup_control(device.configure, "fresh", max_volume_hpa_bal=151)

    def louder(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        transmit = gatt.client.write_gatt_char.side_effect

        async def wake(characteristic: Any, payload: bytes, *, response: bool) -> None:
            if decode_request(payload)["cmd"] == 256:
                device.settings["volume"] = 160
            await transmit(characteristic, payload, response=response)

        gatt.client.write_gatt_char.side_effect = wake

    simulation.configure = louder
    with pytest.raises(HomeAssistantError, match="state_mismatch"):
        await entry.runtime_data.async_set_power(1)
    simulation.clients[-1].expected_setters.append((256, 1))
    runtime = entry.runtime_data
    assert not runtime.available_for(256)
    await runtime.async_request_refresh()
    assert not runtime.available_for(256)
    before, command, value, _ = hass.data[coordinator._PENDING][runtime.address]
    hass.data[coordinator._PENDING][runtime.address] = (before, command, value, 0)
    await runtime.async_request_refresh()
    assert runtime.available_for(256)


async def test_fresh_burst_outlives_the_replaced_request_deadline(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    """A slow connection must not expire the newest request behind an old one."""
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    with patch.multiple(coordinator, FRESH_DEADLINE=0.3, VOLUME_COALESCE=0):
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await reached(device.entered)
        await asyncio.sleep(0.2)
        middle = asyncio.create_task(runtime.async_set_volume(-76.5))
        await asyncio.sleep(0)
        latest = asyncio.create_task(runtime.async_set_volume(-77))
        await asyncio.sleep(0.2)
        device.hold.set()
        await asyncio.gather(first, middle, latest)
    simulation.clients[-1].expected_setters.append((258, 154))
    assert device.settings["volume"] == 154
    assert runtime.volume_target is None
    # The first deadline passed, yet its connection carried the newest value.
    assert simulation.commands == [[278], [278, 258, 278]]


async def test_fresh_burst_failure_is_reported_only_by_the_newest_request(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    device.fault = "wrong_volume_ack"
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await reached(device.entered)
        latest = asyncio.create_task(runtime.async_set_volume(-77))
        await asyncio.sleep(0)
        device.hold.set()
        await first
        with pytest.raises(HomeAssistantError):
            await latest
    simulation.clients[-1].expected_setters.append((258, 154))


@pytest.mark.parametrize("stop", ["mute", "invalid", "cancel"])
async def test_replaced_fresh_volume_is_never_written(
    simulation: Simulation, stop: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await reached(device.entered)
        second = asyncio.create_task(
            runtime.async_set_volume(-99.5 if stop == "invalid" else -77)
        )
        await asyncio.sleep(0)
        mute = None
        if stop == "mute":
            mute = asyncio.create_task(runtime.async_set_mute(1))
            await asyncio.sleep(0)
        elif stop == "cancel":
            second.cancel()
            await asyncio.sleep(0)
        device.hold.set()
        results = await asyncio.gather(first, second, return_exceptions=True)
        if mute is not None:
            await mute
            simulation.clients[-1].expected_setters.append((260, 1))
    assert isinstance(results[1], (HomeAssistantError, asyncio.CancelledError))
    assert device.settings["volume"] == 151


async def test_failed_fresh_control_recovers_with_one_read(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.fault = "disconnect"
    with patch.multiple(coordinator, VOLUME_COALESCE=0, CONTROL_RECOVERY_DELAY=0.05):
        with pytest.raises(HomeAssistantError):
            await runtime.async_set_volume(-76)
        simulation.clients[-1].expected_setters.append((258, 152))
        assert not runtime.last_update_success
        await wait_until(lambda: runtime.last_update_success)
        await asyncio.sleep(0.15)
    assert simulation.commands == [[278], [278, 258], [278]]


async def test_unload_cancels_the_pending_recovery_read(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=151)
    device.fault = "disconnect"
    with patch.multiple(coordinator, VOLUME_COALESCE=0, CONTROL_RECOVERY_DELAY=0.05):
        with pytest.raises(HomeAssistantError):
            await entry.runtime_data.async_set_volume(-76)
        simulation.clients[-1].expected_setters.append((258, 152))
        assert await hass.config_entries.async_unload(entry.entry_id)
        await asyncio.sleep(0.15)
    assert simulation.commands == [[278], [278, 258]]


def test_power_fence_window_exceeds_transition_wait() -> None:
    assert coordinator.CONFIRMATION_WINDOW > transport.POWER_TRANSITION_TIMEOUT


@pytest.mark.parametrize("latest_valid", [True, False])
async def test_pending_volume_after_submitted_setter_uses_only_latest_request(
    simulation: Simulation, latest_valid: bool, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, "persistent", max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    device.ack_hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        active = asyncio.create_task(runtime.async_set_volume(-76))
        await reached(device.setter_entered)
        pending = asyncio.create_task(runtime.async_set_volume(-75.5))
        await asyncio.sleep(0)
        latest = asyncio.create_task(
            runtime.async_set_volume(-76.5 if latest_valid else -75)
        )
        await asyncio.sleep(0)
        device.ack_hold.set()
        await active
        await pending
        if latest_valid:
            await latest
        else:
            with pytest.raises(HomeAssistantError, match="maximum"):
                await latest
    simulation.clients[-1].expected_setters.append((258, 152))
    if latest_valid:
        simulation.clients[-1].expected_setters.append((258, 153))
        # A recent full status needs no second reading, and each change is confirmed.
        assert simulation.clients[-1].commands == [278, 258, 278, 258, 278]
    assert device.settings["volume"] == (153 if latest_valid else 152)


async def test_reusable_volume_status_expires_during_partial_message_wait(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.partial_after_volume = True
    device.ack_hold = asyncio.Event()
    entry = await setup_control(device.configure, "persistent", max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    monitor = runtime._persistent_monitor
    assert monitor is not None
    session = monitor._session
    assert session is not None
    gatt = simulation.clients[-1]
    with (
        patch.multiple(coordinator, VOLUME_COALESCE=0, BASELINE_REUSE=0.1),
        old_status(),
    ):
        active = asyncio.create_task(runtime.async_set_volume(-76))
        await reached(device.setter_entered)
        pending = asyncio.create_task(runtime.async_set_volume(-76.5))
        await asyncio.sleep(0)
        device.ack_hold.set()
        await active
        gatt.expected_setters.append((258, 152))
        await wait_until(
            lambda: session._request_active and session._partial_done is not None
        )
        await asyncio.sleep(0.15)
        gatt.emit(UNSOLICITED[4:])
        with pytest.raises(HomeAssistantError, match="authorisation ended"):
            await pending
    assert device.settings["volume"] == 152
    assert gatt.client.is_connected


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_and_unmute(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    with patch.multiple(persistent, EVENT_DEBOUNCE=0.02, MIN_REQUEST_INTERVAL=0):
        entry = await setup_control(device.configure, mode, max_volume_hpa_bal=150)
        entity = entity_ids(hass, entry)["mute_control"]
        assert hass.states.is_state(entity, "off")
        await entry.runtime_data.async_set_mute(0)
        for value in (1, 0):
            before = len(simulation.clients)
            earlier = simulation.clients[-1].commands
            await turn(hass, entity, value)
            assert len(simulation.clients) == before + (mode == "fresh")
            gatt = simulation.clients[-1]
            gatt.expected_setters.append((260, value))
            assert device.mute == value
            assert hass.states.is_state(entity, "on" if value else "off")
            assert entry.runtime_data.data.raw["is_mute"] == value
            if mode == "fresh":
                assert gatt.commands == [278, 260, 278]
            else:
                assert gatt.commands == [*earlier, 260]
                await wait_until(
                    lambda: len(gatt.commands) == len(earlier) + 2  # noqa: B023 - ends within this iteration.
                )
                assert gatt.commands == [*earlier, 260, 278]
        if mode == "persistent":
            device.mute = 1
            simulation.clients[-1].emit(event_frame(260, is_mute=True))
            assert hass.states.is_state(entity, "on")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "fault",
    [
        "missing",
        "mismatch",
        "wrong_session",
        "disconnect",
        "boolean_ack",
        "wrong_command",
        "conflicting_volume_event",
        "output_during_setter",
        "malformed",
    ],
)
async def test_uncertain_control_recovers_read_only(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    fault: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    with (
        patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
        patch.object(persistent, "BACKOFF", (0.02,)),
    ):
        entry = await setup_control(device.configure, mode)
        entity = entity_ids(hass, entry)["mute_control"]
        device.fault = fault
        with pytest.raises(HomeAssistantError) as failure:
            await turn(hass, entity, 1)
        if fault == "missing":
            # The status read before the setter must not colour the reason.
            assert str(failure.value) == (
                "Device response timeout (response/no_response)"
            )
        next(
            gatt for gatt in simulation.clients if 260 in gatt.commands
        ).expected_setters.append((260, 1))
        assert hass.states.is_state(entity, "unavailable")
        device.fault = ""
        if mode == "fresh":
            await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: entry.runtime_data.control_available)
        assert hass.states.is_state(entity, "on" if device.mute else "off")


@pytest.mark.parametrize(
    "options,settings",
    [
        ({}, {}),
        ({CONF_CONTROL_ENABLED: True, CONF_MONITORING_ENABLED: False}, {}),
        ({CONF_CONTROL_ENABLED: True}, {"is_on": 0}),
        ({CONF_CONTROL_ENABLED: True}, {"bt_version": 261}),
        ({CONF_CONTROL_ENABLED: True}, {"step": None}),
        ({CONF_CONTROL_ENABLED: True}, {"volume": 199}),
        ({CONF_CONTROL_ENABLED: True}, {"headphone_gain": 2}),
    ],
)
async def test_unsafe_control_unavailable(
    hass: HomeAssistant,
    simulation: Simulation,
    options: dict[str, object],
    settings: dict[str, object],
) -> None:
    device = ControlDevice()
    device.settings.update(settings)
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(hass, options=options)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert hass.states.is_state(entity_ids(hass, entry)["mute_control"], "unavailable")
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_mute(1)
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_control_waits_for_status_and_other_changes_wait_for_it(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    with patch.object(persistent, "MIN_REQUEST_INTERVAL", 0):
        entry = await setup_control(device.configure, mode)
        runtime = entry.runtime_data
        device.hold = asyncio.Event()
        refresh = asyncio.create_task(runtime.async_request_refresh())
        await reached(device.entered)
        control = asyncio.create_task(runtime.async_set_mute(1))
        await asyncio.sleep(0)
        setting = asyncio.create_task(runtime.async_set_setting(274, 0))
        await asyncio.sleep(0)
        # Its result is unknown, so nothing can be planned around it.
        with pytest.raises(HomeAssistantError, match="in progress"):
            await runtime.async_run_action(302)
        # A volume change would end the requested mute.
        with pytest.raises(HomeAssistantError, match="Mute was requested"):
            await runtime.async_set_volume(-80)
        assert not control.done() and not setting.done()
        device.hold.set()
        await refresh
        await control
        await setting
        for gatt in simulation.clients:
            gatt.expected_setters = [
                (command, value)
                for command, value in ((260, 1), (274, 0))
                if command in gatt.commands
            ]
        assert device.mute == 1
        sent = [c for one in simulation.commands for c in one if c != 278]
        assert sent == [260, 274]


async def test_fresh_safety_check_rejects_stale_cached_state(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure)
    entity = entity_ids(hass, entry)["mute_control"]
    assert hass.states.is_state(entity, "off")
    device.settings["is_on"] = 0
    with pytest.raises(HomeAssistantError, match="unsafe_status"):
        await entry.runtime_data.async_set_mute(1)
    assert device.mute == 0
    assert entry.runtime_data.last_update_success
    assert entry.runtime_data.data.raw["is_on"] == 0
    assert hass.states.is_state(entity, "unavailable")
    assert simulation.clients[-1].commands == [278]


async def test_fresh_mute_updates_ui_at_ack_and_verifies_on_same_connection(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    post_entered = asyncio.Event()
    post_release = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        original = gatt.client.write_gatt_char.side_effect
        reads = 0

        async def gated(characteristic: Any, payload: bytes, *, response: bool) -> None:
            nonlocal reads
            if decode_request(payload)["cmd"] == 278:
                reads += 1
                if reads == 2:
                    post_entered.set()
                    await post_release.wait()
            await original(characteristic, payload, response=response)

        gatt.client.write_gatt_char.side_effect = gated

    entry = await setup_control(configure, max_volume_hpa_bal=150)
    runtime = entry.runtime_data
    entity = entity_ids(hass, entry)["mute_control"]
    # Already-unmuted fresh request performs only the single pre-write status read.
    await runtime.async_set_mute(0)
    assert simulation.clients[-1].commands == [278]
    before_success = runtime.last_success
    assert before_success is not None
    task = asyncio.create_task(turn(hass, entity, 1))
    await reached(post_entered)
    gatt = simulation.clients[-1]
    gatt.expected_setters.append((260, 1))
    # Entity reflects the correlated acknowledgement before post-ack status finishes,
    # while last_success waits for the confirming cmd=278 on the same connection.
    assert gatt.client.is_connected
    assert hass.states.is_state(entity, "on")
    assert runtime.last_success == before_success
    post_release.set()
    await task
    assert not gatt.client.is_connected
    assert runtime.last_success >= before_success
    assert gatt.commands == [278, 260, 278]


@pytest.mark.parametrize("fault", ["silent_mute_mismatch", "volume_change"])
async def test_fresh_post_ack_mismatch_fences_and_recovers_read_only(
    hass: HomeAssistant,
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    fault: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    entry = await setup_control(device.configure)
    entity = entity_ids(hass, entry)["mute_control"]
    device.fault = fault
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_control")
    with pytest.raises(HomeAssistantError, match="state_mismatch"):
        await turn(hass, entity, 1)
    assert "Control command 260 verification failed (state_mismatch)" in caplog.text
    assert (
        "is_mute (expected 1, reported 0)"
        if fault == "silent_mute_mismatch"
        else "Unexpected control setting: volume (expected"
    ) in caplog.text
    gatt = simulation.clients[-1]
    gatt.expected_setters.append((260, 1))
    assert gatt.commands == [278, 260, 278]
    assert hass.states.is_state(entity, "unavailable")
    assert not entry.runtime_data.control_available
    device.fault = ""
    device.settings["volume"] = 151
    await entry.runtime_data.async_request_refresh()
    assert entry.runtime_data.control_available
    assert hass.states.is_state(entity, "on" if device.mute else "off")


@pytest.mark.parametrize(
    "events",
    [
        [(264, {"output_type": 4})],
        [(256, {"is_on": False}), (256, {"is_on": True})],
        [(330, {"peq_index": 1})],
        [(262, {"input_type": 2})],
        [(390, {"unknown_setting": 1})],
        [(278, {"volume": 0})],
    ],
)
async def test_persistent_dirty_session_reconciles_before_control(
    simulation: Simulation,
    events: list[tuple[int, dict[str, object]]],
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = await setup_control(device.configure, "persistent")
        gatt = simulation.clients[-1]
        device.settings["step"] = 1
        for event_cmd, event_data in events:
            gatt.emit(event_frame(event_cmd, **event_data))
        with pytest.raises(HomeAssistantError, match="unsafe_status"):
            await entry.runtime_data.async_set_mute(1)
        assert device.mute == 0
        assert gatt.client.is_connected
        assert entry.runtime_data.last_update_success
        assert gatt.commands == [278, 278]


@pytest.mark.parametrize("dirty", [False, True])
async def test_sampling_reports_do_not_block_control(
    dirty: bool, simulation: Simulation, setup_control: SetupControl
) -> None:
    """Recorded: the device repeats its sampling rate for seconds after a USB change."""
    device = ControlDevice()
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = await setup_control(device.configure, "persistent")
        gatt = simulation.clients[-1]
        if dirty:
            gatt.emit(event_frame(330, peq_index=1))
        device.entered.clear()
        device.hold = asyncio.Event()
        # Without a pending check, this setting still reads the full status first.
        gatt.expected_setters.append((274, 2))
        control = asyncio.create_task(entry.runtime_data.async_set_setting(274, 2))
        await reached(device.entered)
        for code in (0, 1):
            gatt.emit(event_frame(298, sampling=code))
        device.hold.set()
        await control
    assert device.settings["brightness_type"] == 2
    assert len(simulation.clients) == 1
    assert gatt.client.is_connected


async def test_sampling_report_updates_the_sensor_without_a_refresh(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    entry = await setup_control(ControlDevice().configure, "persistent")
    gatt = simulation.clients[-1]
    sent = list(gatt.commands)
    gatt.emit(event_frame(298, sampling=5))
    await asyncio.sleep(0)
    assert entry.runtime_data.data.raw["sampling"] == 5
    assert entry.runtime_data._persistent_monitor is not None
    assert entry.runtime_data._persistent_monitor._event_due is None
    assert gatt.commands == sent


async def test_unsolicited_status_during_control_reconciliation_fences_control(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = await setup_control(device.configure, "persistent")
        gatt = simulation.clients[-1]
        gatt.emit(event_frame(330, peq_index=1))
        device.entered.clear()
        device.hold = asyncio.Event()
        control = asyncio.create_task(entry.runtime_data.async_set_mute(1))
        await reached(device.entered)
        gatt.emit(event_frame(278, volume=0))
        device.hold.set()
        with pytest.raises(HomeAssistantError, match="state_mismatch"):
            await control
    assert device.mute == 0
    assert gatt.commands == [278, 278]


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unsolicited_status_before_acknowledgement_fences_control(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode)
    device.ack_hold = asyncio.Event()
    control = asyncio.create_task(entry.runtime_data.async_set_mute(1))
    await reached(device.setter_entered)
    gatt = simulation.clients[-1]
    gatt.expected_setters.append((260, 1))
    gatt.emit(event_frame(278, volume=0))
    device.ack_hold.set()
    with pytest.raises(HomeAssistantError, match="state_mismatch"):
        await control
    assert gatt.commands[-1] == 260
    assert not entry.runtime_data.control_available


@pytest.mark.parametrize("fault", ["volume_change", "silent_mute_mismatch"])
async def test_persistent_background_reconciliation_fences_silent_state_mismatch(
    hass: HomeAssistant, simulation: Simulation, fault: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    with patch.multiple(
        persistent, EVENT_DEBOUNCE=0.02, MIN_REQUEST_INTERVAL=0, BACKOFF=(0.02,)
    ):
        entry = await setup_control(device.configure, "persistent")
        entity = entity_ids(hass, entry)["mute_control"]
        first_gatt = simulation.clients[-1]
        device.fault = fault
        await turn(hass, entity, 1)
        first_gatt.expected_setters.append((260, 1))
        await wait_until(lambda: not first_gatt.client.is_connected)
        device.fault = ""
        device.settings["volume"] = 151
        await wait_until(
            lambda: (
                len(simulation.clients) >= 2 and entry.runtime_data.control_available
            )
        )
        assert hass.states.is_state(entity, "on" if device.mute else "off")


async def test_persistent_rapid_mute_toggles_reconcile_before_unmute(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    with patch.multiple(persistent, EVENT_DEBOUNCE=0.05, MIN_REQUEST_INTERVAL=0):
        entry = await setup_control(
            device.configure, "persistent", max_volume_hpa_bal=150
        )
        entity = entity_ids(hass, entry)["mute_control"]
        gatt = simulation.clients[-1]
        await turn(hass, entity, 1)
        assert hass.states.is_state(entity, "on")
        await turn(hass, entity, 0)
        assert hass.states.is_state(entity, "off")
        gatt.expected_setters.extend([(260, 1), (260, 0)])
        assert gatt.commands == [278, 260, 278, 260]
        await wait_until(lambda: len(gatt.commands) == 5)
        assert gatt.commands == [278, 260, 278, 260, 278]
        # Dirty session with safe reconciled state reads 278 first, then writes 260.
        with patch.object(persistent, "EVENT_DEBOUNCE", 5):
            gatt.emit(event_frame(330, peq_index=1))
        await turn(hass, entity, 1)
        gatt.expected_setters.append((260, 1))
        assert gatt.commands == [278, 260, 278, 260, 278, 278, 260]
        # Post-control physical events during debounce update or clear the baseline cleanly.
        device.settings["volume"] = 152
        gatt.emit(event_frame(258, volume=152))
        await wait_until(lambda: len(gatt.commands) == 8)
        assert gatt.client.is_connected
        assert entry.runtime_data.data.raw["volume"] == 152
        await turn(hass, entity, 0)
        gatt.expected_setters.append((260, 0))
        device.settings["input_type"] = 1
        gatt.emit(event_frame(262, input_type=1))
        await wait_until(lambda: len(gatt.commands) == 10)
        assert gatt.client.is_connected
        assert hass.states.is_state(entity, "off")


async def test_pending_mute_cannot_unmute_after_silent_louder_volume(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 164
    device.fault = "silent_louder_volume"
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = await setup_control(
            device.configure, "persistent", max_volume_hpa_bal=164
        )
        runtime = entry.runtime_data
        gatt = simulation.clients[-1]
        await runtime.async_set_mute(1)
        gatt.expected_setters.append((260, 1))
        assert device.settings["volume"] == 60 and device.mute == 1
        with pytest.raises(HomeAssistantError):
            await runtime.async_set_mute(0)
        assert device.mute == 1
        assert gatt.commands == [278, 260, 278]


@pytest.mark.parametrize(
    "command,field,value,new_volume",
    [
        (370, "step", 1, 60),
        (288, "mode", 1, 0),
        (376, "volume_memory_mode", 1, 60),
    ],
)
async def test_setting_notification_reconciles_before_unmute(
    simulation: Simulation,
    command: int,
    field: str,
    value: int,
    new_volume: int,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.settings.update(volume=164, volume_memory_mode=2, output_type=6)
    device.mute = 1
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = await setup_control(
            device.configure, "persistent", max_volume_lo_bal=164
        )
        runtime = entry.runtime_data
        gatt = simulation.clients[-1]
        device.settings[field] = value
        device.settings["volume"] = new_volume
        gatt.emit(
            event_frame(command, **{field: value}) + event_frame(258, volume=new_volume)
        )
        assert runtime.data.raw["volume"] == 164
        with pytest.raises(HomeAssistantError):
            await runtime.async_set_mute(0)
        assert device.mute == 1
        assert gatt.commands == [278, 278]


async def test_persistent_baseline_freshness_benign_events_and_optimistic_repeat(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    simulation.configure = device.configure
    advertise(hass)
    with patch.multiple(persistent, EVENT_DEBOUNCE=5, MIN_REQUEST_INTERVAL=0):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: "persistent",
                "max_volume_hpa_bal": 150,
            },
        )
        hass.config_entries.async_update_entry(entry, pref_disable_polling=True)
        assert await hass.config_entries.async_setup(entry.entry_id)
        runtime = entry.runtime_data
        monitor = runtime._persistent_monitor
        assert monitor is not None
        gatt = simulation.clients[-1]
        initial_success = runtime.last_success
        assert initial_success is not None
        # Benign display/VU notifications do not dirty the cached baseline.
        gatt.emit(event_frame(344, display_mode=2))
        gatt.emit(event_frame(372, vu_meter_level=0))
        assert not monitor._control_dirty
        await runtime.async_set_mute(1)
        gatt.expected_setters.append((260, 1))
        # Ack-derived optimistic mute does not overwrite last_success or block repeat mute.
        assert runtime.last_success == initial_success
        await runtime.async_set_mute(1)
        gatt.expected_setters.append((260, 1))
        assert gatt.commands == [278, 260, 260]
        # Complete post-control confirmation, then expire the monotonic baseline
        # age while periodic polling is disabled.
        await runtime.async_request_refresh()
        await wait_until(lambda: monitor._pending_control_baseline is None)
        assert gatt.commands == [278, 260, 260, 278]
        # Confirmed mute state now short-circuits a third mute(1) without writing.
        await runtime.async_set_mute(1)
        assert gatt.commands == [278, 260, 260, 278]
        assert monitor._full_status_at is not None
        monitor._full_status_at -= monitor._baseline_max_age + 1
        device.settings["step"] = 1
        with pytest.raises(HomeAssistantError, match="unsafe_status"):
            await runtime.async_set_mute(0)
        assert gatt.client.is_connected
        assert runtime.last_update_success
        assert gatt.commands == [278, 260, 260, 278, 278]
        # Restore a safe baseline, then verify benign vs unrecognised events mid-setter.
        device.settings["step"] = 0
        await runtime.async_request_refresh()
        await wait_until(lambda: runtime.control_available)
        device.ack_hold = asyncio.Event()
        task = asyncio.create_task(runtime.async_set_mute(0))
        await reached(device.setter_entered)
        gatt.emit(event_frame(344, display_mode=2))
        gatt.emit(event_frame(372, vu_meter_level=0))
        device.ack_hold.set()
        await task
        gatt.expected_setters.append((260, 0))
        device.ack_hold = asyncio.Event()
        device.setter_entered.clear()
        fenced = asyncio.create_task(runtime.async_set_mute(1))
        await reached(device.setter_entered)
        gatt.emit(event_frame(390, unknown_setting=1))
        device.ack_hold.set()
        with pytest.raises(HomeAssistantError, match="state_mismatch"):
            await fenced
        gatt.expected_setters.append((260, 1))
        assert not runtime.control_available
        await wait_until(lambda: not gatt.client.is_connected)
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_setter_capacity_is_checked_independently(
    mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        gatt.write.max_write_without_response_size = 80

    entry = await setup_control(configure, mode)
    with pytest.raises(HomeAssistantError, match="insufficient_capacity"):
        await entry.runtime_data.async_set_mute(1)
    assert device.mute == 0


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_bounded_wait_for_status(mode: str, setup_control: SetupControl) -> None:
    device = ControlDevice()
    with (
        patch.multiple(persistent, MIN_REQUEST_INTERVAL=0, CONTROL_WAIT_TIMEOUT=0.02),
        patch.object(coordinator, "FRESH_DEADLINE", 0.02),
    ):
        entry = await setup_control(device.configure, mode)
        device.hold = asyncio.Event()
        refresh = asyncio.create_task(entry.runtime_data.async_request_refresh())
        await reached(device.entered)
        with pytest.raises(HomeAssistantError, match="still active"):
            await entry.runtime_data.async_set_mute(1)
        device.hold.set()
        await refresh
        assert device.mute == 0


async def test_fresh_mode_waits_for_a_long_poll(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    with patch.object(coordinator, "CONTROL_DEADLINE", 0.02):
        refresh = asyncio.create_task(runtime.async_request_refresh())
        await reached(device.entered)
        mute = asyncio.create_task(runtime.async_set_mute(1))
        await asyncio.sleep(0.05)
        assert not mute.done()
        device.hold.set()
        await asyncio.gather(refresh, mute)
    simulation.clients[-1].expected_setters.append((260, 1))
    assert device.mute == 1


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("wake", [False, True], ids=["unmute", "wake"])
async def test_mute_cancels_an_unsent_change_that_unmutes(
    mode: str, wake: bool, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.mute = 1
    device.settings["is_on"] = int(not wake)
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    if mode == "persistent":
        assert runtime._persistent_monitor is not None
        # Otherwise the last status is recent enough, and unmute is sent at once.
        runtime._persistent_monitor._control_dirty = True
    device.hold = asyncio.Event()
    device.entered.clear()
    louder = asyncio.create_task(
        runtime.async_set_power(1) if wake else runtime.async_set_mute(0)
    )
    await reached(device.entered)
    mute = asyncio.create_task(runtime.async_set_mute(1))
    await asyncio.sleep(0)
    device.hold.set()
    results = await asyncio.gather(louder, mute, return_exceptions=True)
    assert isinstance(results[0], HomeAssistantError)
    assert "Mute was requested" in str(results[0])
    assert device.mute == 1
    assert device.settings["is_on"] == int(not wake)
    # Muting is not possible in standby, where nothing can be heard anyway.
    assert isinstance(results[1], HomeAssistantError) if wake else results[1] is None


async def test_a_refusal_is_not_reported_as_an_expiry(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    """Closing the connection may outlast the deadline of a refused request."""
    device = ControlDevice()
    entry = await setup_control(device.configure, max_volume_hpa_bal=160)
    runtime = entry.runtime_data
    device.mute = 1
    device.settings["volume"] = 100

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        disconnect = gatt.client.disconnect.side_effect

        async def slow() -> None:
            await asyncio.sleep(0.3)
            await disconnect()

        gatt.client.disconnect.side_effect = slow

    await runtime.async_request_refresh()
    simulation.configure = configure
    with (
        patch.object(coordinator, "FRESH_DEADLINE", 0.2),
        pytest.raises(HomeAssistantError, match="maximum"),
    ):
        await runtime.async_set_mute(0)
    assert device.mute == 1


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_reload_and_options_generate_no_setters(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: mode})
    assert await hass.config_entries.async_setup(entry.entry_id)
    entity = entity_ids(hass, entry)["mute_control"]
    for enabled in (True, False, True):
        flow = await hass.config_entries.options.async_init(entry.entry_id)
        await hass.config_entries.options.async_configure(
            flow["flow_id"],
            {
                CONF_CONNECTION_MODE: mode,
                CONF_CONTROL_ENABLED: enabled,
                CONF_MONITORING_ENABLED: True,
                CONF_POLLING_MODE: "60_seconds",
            },
        )
        await hass.async_block_till_done()
        assert entity_ids(hass, entry)["mute_control"] == entity
        assert hass.states.is_state(entity, "off" if enabled else "unavailable")
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert hass.states.is_state(entity, "off")
    assert device.mute == 0
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unload_fences_pending_control_before_setter(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    with patch.multiple(persistent, EVENT_DEBOUNCE=5, MIN_REQUEST_INTERVAL=0):
        entry = await setup_control(device.configure, mode)
        if mode == "persistent":
            simulation.clients[-1].emit(event_frame(330, peq_index=1))
        device.hold = asyncio.Event()
        control = asyncio.create_task(entry.runtime_data.async_set_mute(1))
        await reached(device.entered)
        assert await hass.config_entries.async_unload(entry.entry_id)
        with pytest.raises(HomeAssistantError, match="entry is stopping"):
            await control
        assert device.mute == 0


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("command", [260, 258])
async def test_cancellation_resistant_setter_fences_replacement_connection(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    command: int,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    entered = asyncio.Event()
    release = asyncio.Event()
    cancelled = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        original = gatt.client.write_gatt_char.side_effect

        async def late_setter(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            if decode_request(payload)["cmd"] == command:
                entered.set()
                try:
                    await release.wait()
                except asyncio.CancelledError:
                    cancelled.set()
                    await release.wait()
            await original(characteristic, payload, response=response)

        gatt.client.write_gatt_char.side_effect = late_setter

    with patch.multiple(transport, DISCONNECT_TIMEOUT=0.02, UNSUBSCRIBE_TIMEOUT=0.02):
        entry = await setup_control(configure, mode, max_volume_hpa_bal=151)
        old = entry.runtime_data
        control = asyncio.create_task(
            old.async_set_mute(1) if command == 260 else old.async_set_volume(-76)
        )
        await reached(entered)
        gatt = simulation.clients[-1]
        pending = None
        if command == 260:
            gatt.expected_setters.append((260, 1))
        else:
            gatt.expected_setters.append((258, 152))
            pending = asyncio.create_task(old.async_set_volume(-76.5))
            await asyncio.sleep(0)
        assert await hass.config_entries.async_unload(entry.entry_id)
        with pytest.raises(HomeAssistantError, match="entry is stopping"):
            await control
        if pending is not None:
            with pytest.raises(HomeAssistantError, match="Volume request invalidated"):
                await pending
        assert cancelled.is_set()
        assert not old.control_available
        with pytest.raises(transport.CommunicationError, match="previous_cleanup"):
            await transport.async_get_status(hass, old.address)
        release.set()
        await wait_until(
            lambda: (
                device.mute == 1 if command == 260 else device.settings["volume"] == 152
            )
        )
        assert await transport.async_retry_cleanup(hass, old.address)
        field, initial, target = (
            ("is_mute", 0, 1) if command == 260 else ("volume", 151, 152)
        )
        assert old.data.raw[field] == initial
        assert await hass.config_entries.async_setup(entry.entry_id)
        assert entry.runtime_data.data.raw[field] == target


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_output_event_fences_control_even_if_output_code_matches(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = await setup_control(device.configure, mode)
        device.fault = "output_reconciliation"
        if mode == "persistent":
            simulation.clients[-1].emit(event_frame(264, output_type=4))
        with pytest.raises(HomeAssistantError, match="state_mismatch"):
            await entry.runtime_data.async_set_mute(1)
        assert device.mute == 0


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_event_does_not_replace_ack_and_full_verification(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode)
    entities = entity_ids(hass, entry)
    entity, reported = entities["mute_control"], entities["mute"]
    device.ack_hold = asyncio.Event()
    operation = asyncio.create_task(turn(hass, entity, 1))
    await reached(device.setter_entered)
    simulation.clients[-1].expected_setters.append((260, 1))
    assert device.mute == 1
    # The switch shows the request, and the sensor only what is confirmed.
    assert hass.states.is_state(reported, "off")
    state = hass.states.get(entity)
    assert state is not None and state.state == "on" and state.attributes["pending"]
    device.ack_hold.set()
    await operation
    assert hass.states.is_state(reported, "on")
    state = hass.states.get(entity)
    assert state is not None and state.state == "on"
    assert not state.attributes["pending"]


@pytest.mark.parametrize("trigger", ["disconnect", "reconnect_button"])
async def test_connection_change_revokes_coalescing_volume(
    hass: HomeAssistant,
    simulation: Simulation,
    trigger: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0.2),
        patch.object(persistent, "BACKOFF", (0.01,)),
    ):
        entry = await setup_control(
            device.configure, "persistent", max_volume_hpa_bal=151
        )
        runtime = entry.runtime_data
        entity = entity_ids(hass, entry)["volume_control"]
        request = asyncio.create_task(runtime.async_set_volume(-76))
        await asyncio.sleep(0)
        assert hass.states.is_state(entity, "-76.0")
        if trigger == "disconnect":
            await simulation.clients[0].disconnect()
        else:
            await press(hass, entity_ids(hass, entry)["reconnect"])
        # The replacement connection is normally ready before the window closes.
        await wait_until(
            lambda: len(simulation.clients) == 2 and runtime.last_update_success
        )
        with pytest.raises(HomeAssistantError, match="invalidated"):
            await request
        assert simulation.commands == [[278], [278]]
        assert device.settings["volume"] == 151
        assert hass.states.is_state(entity, "-75.5")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_volume_while_muted_is_rejected_without_requests(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.mute = 1
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    with pytest.raises(HomeAssistantError, match="unavailable"):
        await entry.runtime_data.async_set_volume(-76)
    assert simulation.commands == [[278]]
    assert device.mute == 1 and device.settings["volume"] == 151
    assert hass.states.is_state(
        entity_ids(hass, entry)["volume_control"], "unavailable"
    )
    assert hass.states.is_state(entity_ids(hass, entry)["mute_control"], "on")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("source", ["status", "event"])
async def test_mute_during_volume_preflight_prevents_volume_write(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    source: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0),
        patch.object(persistent, "BACKOFF", (0.02,)),
    ):
        entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
        runtime = entry.runtime_data
        mute, volume = (
            entity_ids(hass, entry)["mute_control"],
            entity_ids(hass, entry)["volume_control"],
        )
        assert hass.states.is_state(mute, "off")
        if source == "status":
            device.mute = 1
        else:
            device.fault = "mute_during_status"
        with (
            pytest.raises(
                HomeAssistantError,
                match="under mute" if source == "status" else "state_mismatch",
            ) as failure,
            old_status(),
        ):
            await runtime.async_set_volume(-76)
        assert failure.value.translation_key == (
            "volume_under_mute" if source == "status" else "verification_failed"
        )
        device.fault = ""
        expected = [[278], [278]] if mode == "fresh" else [[278, 278]]
        assert simulation.commands == expected
        if source == "event":
            # Conflicting evidence ends the session until a new status succeeds.
            assert hass.states.is_state(mute, "unavailable")
            if mode == "fresh":
                await runtime.async_request_refresh()
            await wait_until(lambda: runtime.last_update_success)
            expected.append([278])
        assert simulation.commands == expected
        assert hass.states.is_state(mute, "on")
        assert hass.states.is_state(volume, "unavailable")
        assert device.mute == 1 and device.settings["volume"] == 151


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "fault", ["missing", "disconnect", "wrong_volume_ack", "wrong_volume_status"]
)
async def test_uncertain_volume_is_never_resent(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    fault: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
        patch.multiple(persistent, BACKOFF=(0.02,), MIN_REQUEST_INTERVAL=0),
    ):
        entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
        runtime = entry.runtime_data
        entity = entity_ids(hass, entry)["volume_control"]
        device.fault = fault
        with pytest.raises(HomeAssistantError):
            await hass.services.async_call(
                "number",
                "set_value",
                {"entity_id": entity, "value": -76},
                blocking=True,
            )
        simulation.clients[-1].expected_setters.append((258, 152))
        assert hass.states.is_state(entity, "unavailable")
        device.fault = ""
        # Only a fresh connection reads first, because the last status is recent.
        operation = [278, 258] if mode == "fresh" else [258]
        if fault == "wrong_volume_status":
            operation.append(278)
        expected = [[278], operation] if mode == "fresh" else [[278, *operation]]
        assert simulation.commands == expected
        if mode == "fresh":
            await runtime.async_request_refresh()
        await wait_until(lambda: runtime.last_update_success)
        # Let anything queued behind the recovery run before a further read.
        await asyncio.sleep(0.02)
        await runtime.async_request_refresh()
        expected += [[278], [278]] if mode == "fresh" else [[278, 278]]
        await wait_until(
            lambda: sum(map(len, simulation.commands)) >= sum(map(len, expected))
        )
        await hass.async_block_till_done()
        assert simulation.commands == expected
        reported = 150 if fault.startswith("wrong") else 151
        assert device.settings["volume"] == reported
        assert hass.states.is_state(entity, str(-reported / 2))


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "command,stage",
    [
        (258, "window"),
        (258, "preflight"),
        (258, "written"),
        (260, "preflight"),
        (260, "written"),
    ],
)
async def test_cancelled_service_call_releases_control(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    command: int,
    stage: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0.1 if stage == "window" else 0),
        patch.multiple(
            persistent, BACKOFF=(0.02,), EVENT_DEBOUNCE=5, MIN_REQUEST_INTERVAL=0
        ),
        old_status() if (command, stage) == (258, "preflight") else nullcontext(),
    ):
        entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
        runtime = entry.runtime_data
        volume = entity_ids(hass, entry)["volume_control"]
        if command == 260 and stage == "preflight" and mode == "persistent":
            # Require a status read before the otherwise cached mute path.
            simulation.clients[-1].emit(event_frame(330, peq_index=1))
        release = asyncio.Event()
        if stage == "preflight":
            device.hold = release
        elif stage == "written":
            device.ack_hold = release
        call = asyncio.create_task(
            turn(hass, entity_ids(hass, entry)["mute_control"], 1)
            if command == 260
            else hass.services.async_call(
                "number",
                "set_value",
                {"entity_id": volume, "value": -76},
                blocking=True,
            )
        )
        if stage == "window":
            await wait_until(lambda: runtime.volume_target == -76)
        elif stage == "preflight":
            await reached(device.entered)
        else:
            await reached(device.setter_entered)
            if command == 260:
                simulation.clients[-1].expected_setters.append((260, 1))
            else:
                simulation.clients[-1].expected_setters.append((258, 152))
        call.cancel()
        with pytest.raises(asyncio.CancelledError):
            await call
        release.set()
        # Give any request which survived cancellation time to write its setter
        # while the device state still permits it.
        settled = max(hass.loop.time(), runtime._volume_due) + 0.02
        await wait_until(lambda: hass.loop.time() > settled)
        expected = [command] if stage == "written" else []
        assert [c for sent in simulation.commands for c in sent if c != 278] == expected
        if mode == "persistent":
            await wait_until(lambda: runtime.last_update_success)
        # A later read reaches the device and is published. Neither value matches a
        # cancelled target, so a delayed resend would be written.
        device.mute = 0
        device.settings["volume"] = 160
        async with asyncio.timeout(3):
            await runtime.async_request_refresh()
        await wait_until(lambda: runtime.data.raw["volume"] == 160)
        assert runtime.last_update_success
        assert hass.states.is_state(entity_ids(hass, entry)["mute_control"], "off")
        assert hass.states.is_state(volume, "-80.0")
        await asyncio.sleep(0.02)
        # Requesting the reported state proves that control is free without a write.
        async with asyncio.timeout(3):
            await runtime.async_set_mute(0)
        if mode == "fresh":
            assert not hass.data.get(transport._TRANSACTIONS)
        assert [c for sent in simulation.commands for c in sent if c != 278] == expected


async def select(hass: HomeAssistant, entity_id: str, option: str) -> None:
    await hass.services.async_call(
        "select",
        "select_option",
        {"entity_id": entity_id, "option": option},
        blocking=True,
    )


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_settings_are_confirmed_and_repeats_write_nothing(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    # No volume limit is configured: these settings cannot raise the volume.
    entry = await setup_control(device.configure, mode)
    entities = entity_ids(hass, entry)
    for client in simulation.clients:
        assert set(client.commands) == {278}
    for field, command, option, value in SETTING_CASES:
        entity = entities[f"{field}_control"]
        await select(hass, entity, option)
        simulation.clients[-1].expected_setters.append((command, value))
        assert device.settings[field] == value
        assert hass.states.is_state(entity, option)
        await select(hass, entity, option)
    assert (device.settings["volume"], device.mute) == (151, 0)
    assert entry.runtime_data.control_available
    with pytest.raises(HomeAssistantError):
        await select(hass, entities["theme_control"], "Green")
    for command, value in (
        (346, 9),
        (260, 1),
        # Refused while the device is not muted, and an invalid value.
        (376, 0),
        (376, 3),
        (330, 0),
        (398, 2),
    ):
        with pytest.raises(HomeAssistantError):
            await entry.runtime_data.async_set_setting(command, value)
    assert await hass.config_entries.async_reload(entry.entry_id)
    # Reload reads the status and never restores or repeats a setting.
    assert set(simulation.clients[-1].commands) == {278}


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "fault",
    [
        "ignored_setting",
        "setting_changes_volume",
        "setting_unmutes_or_mutes",
        "conflicting_setting_event",
    ],
)
async def test_unexpected_setting_result_stops_control(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    fault: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.fault = fault
    entry = await setup_control(device.configure, mode)
    entity = entity_ids(hass, entry)["display_mode_control"]
    with pytest.raises(HomeAssistantError):
        await select(hass, entity, "vu")
    simulation.clients[-1].expected_setters.append((344, 1))
    assert not entry.runtime_data.control_available
    assert hass.states.is_state(entity, "unavailable")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_settings_work_under_mute_but_not_in_standby(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["is_on"] = 0
    entry = await setup_control(device.configure, mode)
    entities = entity_ids(hass, entry)
    for field, command, _, value in SETTING_CASES:
        assert hass.states.is_state(entities[f"{field}_control"], "unavailable")
        with pytest.raises(HomeAssistantError, match="unavailable"):
            await entry.runtime_data.async_set_setting(command, value)
    assert set(simulation.clients[-1].commands) == {278}
    assert await hass.config_entries.async_remove(entry.entry_id)

    device = ControlDevice()
    device.mute = 1
    entry = await setup_control(device.configure, mode)
    entities = entity_ids(hass, entry)
    for field, command, option, value in SETTING_CASES:
        if command == 362:
            # Not measured under mute, so nothing is written.
            with pytest.raises(HomeAssistantError, match="under mute"):
                await select(hass, entities[f"{field}_control"], option)
            continue
        await select(hass, entities[f"{field}_control"], option)
        simulation.clients[-1].expected_setters.append((command, value))
        assert device.settings[field] == value
        assert device.mute == 1
    assert hass.states.is_state(entities["mute_control"], "on")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_remote_control_switch(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode)
    entity = entity_ids(hass, entry)["remote_enable_control"]
    assert hass.states.is_state(entity, "on")
    for value, state in ((0, "off"), (1, "on")):
        await turn(hass, entity, value)
        simulation.clients[-1].expected_setters.append((270, value))
        assert device.settings["remote_enable"] == value
        assert hass.states.is_state(entity, state)


async def enable_ranges(
    hass: HomeAssistant, entry: ConfigEntry, *keys: str
) -> list[str]:
    """Turn on range switches, which are disabled in the registry by default."""
    entities = entity_ids(hass, entry)
    for key in keys:
        assert hass.states.get(entities[key]) is None
        entity_registry.async_get(hass).async_update_entity(
            entities[key], disabled_by=None
        )
    assert await hass.config_entries.async_reload(entry.entry_id)
    return [entities[key] for key in keys]


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_ranges_change_one_choice_and_keep_the_others(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings |= {field: mask for field, (_, mask) in RANGES.items()}
    entry = await setup_control(device.configure, mode)
    # The simulated device uses USB, HPA BAL, F-1 and no crossfeed.
    choices = [
        ("input_options", 3),
        ("output_options", 0),
        ("pcm_options", 7),
        ("crossfeed_options", 6),
    ]
    switches = await enable_ranges(
        hass, entry, *(f"{field}_{bit}_control" for field, bit in choices)
    )
    for switch, (field, bit) in zip(switches, choices, strict=True):
        command, mask = RANGES[field]
        assert hass.states.is_state(switch, "on")
        for value, state in ((0, "off"), (1, "on")):
            await turn(hass, switch, value)
            expected = mask if value else mask - (1 << bit)
            simulation.clients[-1].expected_setters.append((command, expected))
            assert device.settings[field] == expected
            assert hass.states.is_state(switch, state)
            # Repeating the shown state writes nothing.
            await turn(hass, switch, value)
    assert (device.settings["volume"], device.mute) == (151, 0)
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_range(362, 0, True)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_ranges_never_disable_the_choice_in_use(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings |= {field: mask for field, (_, mask) in RANGES.items()}
    entry = await setup_control(device.configure, mode)
    used = await enable_ranges(
        hass,
        entry,
        "input_options_0_control",
        "output_options_4_control",
        "pcm_options_0_control",
    )
    for switch in used:
        with pytest.raises(HomeAssistantError, match="in use cannot be disabled"):
            await turn(hass, switch, 0)
        assert hass.states.is_state(switch, "on")
    # The status does not hold the slot, so it is unknown after connecting.
    (slot,) = await enable_ranges(hass, entry, "peq_options_7_control")
    with pytest.raises(HomeAssistantError, match="in use is unknown"):
        await turn(hass, slot, 0)
    assert set(simulation.clients[-1].commands) == {278}
    assert entry.runtime_data.control_available


async def test_peq_range_uses_the_reported_slot(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, "persistent")
    first, last = await enable_ranges(
        hass, entry, "peq_options_1_control", "peq_options_10_control"
    )
    gatt = simulation.clients[-1]
    gatt.emit(event_frame(330, peq_index=1))
    with pytest.raises(HomeAssistantError, match="in use cannot be disabled"):
        await turn(hass, first, 0)
    await turn(hass, last, 0)
    gatt.expected_setters.append((409, 1023))
    assert device.settings["peq_options"] == 1023
    assert hass.states.is_state(last, "off")


async def test_range_change_is_refused_if_the_mask_changed_meanwhile(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["pcm_options"] = 255
    entry = await setup_control(device.configure)
    (switch,) = await enable_ranges(hass, entry, "pcm_options_7_control")
    # Changed on the device since the last status, which the old mask would undo.
    device.settings["pcm_options"] = 253
    with pytest.raises(HomeAssistantError):
        await turn(hass, switch, 0)
    assert set(simulation.clients[-1].commands) == {278}
    assert device.settings["pcm_options"] == 253


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("fault", ["", "ignored_setting", "missing"])
async def test_aptx_is_confirmed_on_a_new_connection_and_never_resent(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    fault: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.fault = fault
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    entities = entity_ids(hass, entry)
    aptx = entities["aptx_enable_control"]
    assert hass.states.is_state(aptx, "on")
    with (
        patch.object(coordinator, "BLUETOOTH_RESTART_DELAY", 0.05),
        patch.object(persistent, "BLUETOOTH_RESTART_DELAY", 0.05),
        patch.object(coordinator, "CONTROL_RECOVERY_DELAY", 0.05),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
        patch.object(persistent, "BACKOFF", (0.05,)),
    ):
        if fault == "missing":
            with pytest.raises(HomeAssistantError):
                await turn(hass, aptx, 0)
        else:
            await turn(hass, aptx, 0)
        written = simulation.clients[-1]
        written.expected_setters.append((268, 0))
        # Nothing may be sent or shown as changed before a full status confirms it.
        assert hass.states.is_state(aptx, "unavailable")
        assert not runtime.control_available
        with pytest.raises(HomeAssistantError):
            await runtime.async_set_mute(1)
        await wait_until(lambda: simulation.clients[-1] is not written)
        await wait_until(lambda: runtime.last_update_success)
    if fault == "ignored_setting":
        # The old value keeps control closed until the confirmation window ends.
        assert not runtime.control_available
        pending = hass.data[coordinator._PENDING]
        pending[runtime.address] = (*pending[runtime.address][:3], hass.loop.time() - 1)
        await runtime.async_request_refresh()
    await wait_until(lambda: runtime.control_available)
    assert hass.states.is_state(aptx, "on" if fault == "ignored_setting" else "off")
    sent = [command for client in simulation.commands for command in client]
    assert sent.count(268) == 1
    assert set(sent) == {268, 278}
    assert (device.settings["volume"], device.mute) == (151, 0)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_aptx_restart_is_neither_a_failure_nor_unsubscribed(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)

        async def stop_notify(_: object) -> None:
            if gatt is device.silent:
                await asyncio.Event().wait()

        gatt.client.stop_notify.side_effect = stop_notify

    entry = await setup_control(configure, mode)
    runtime = entry.runtime_data
    aptx = entity_ids(hass, entry)["aptx_enable_control"]
    with (
        patch.object(coordinator, "BLUETOOTH_RESTART_DELAY", 0.05),
        patch.object(persistent, "BLUETOOTH_RESTART_DELAY", 0.05),
        # An ordinary failure would wait longer than the test does.
        patch.object(persistent, "BACKOFF", (300,)),
    ):
        for value, state in ((0, "off"), (1, "on")):
            await turn(hass, aptx, value)
            simulation.clients[-1].expected_setters.append((268, value))
            await wait_until(lambda: runtime.control_available)
            assert hass.states.is_state(aptx, state)


async def test_aptx_recovery_read_outlasts_a_failing_poll(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure)
    runtime = entry.runtime_data
    with (
        patch.object(coordinator, "BLUETOOTH_RESTART_DELAY", 0.05),
        patch.object(coordinator, "CONTROL_RECOVERY_DELAY", 0.05),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.15),
    ):
        await runtime.async_set_setting(268, 0)
        simulation.clients[-1].expected_setters.append((268, 0))
        # A poll overlaps the restart and is not answered.
        device.silent = None
        with patch.object(device, "hold", asyncio.Event()):
            await runtime.async_refresh()
        assert not runtime.last_update_success
        await wait_until(lambda: runtime.control_available)
    assert runtime.data.raw["aptx_enable"] == 0


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_aptx_confirmation_survives_a_reload(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode)
    await entry.runtime_data.async_set_setting(268, 0)
    simulation.clients[-1].expected_setters.append((268, 0))
    assert await hass.config_entries.async_reload(entry.entry_id)
    await wait_until(lambda: entry.runtime_data.control_available)
    sent = [command for client in simulation.commands for command in client]
    assert sent.count(268) == 1


async def test_front_panel_display_changes_update_the_controls(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, "persistent")
    entities = entity_ids(hass, entry)
    gatt = simulation.clients[-1]
    assert hass.states.is_state(entities["display_mode_control"], "fft")
    gatt.emit(event_frame(344, display_mode=0))
    gatt.emit(event_frame(372, vu_meter_level=1))
    assert hass.states.is_state(entities["display_mode_control"], "normal")
    assert hass.states.is_state(entities["vu_meter_level_control"], "+10dBu")
    # A code without a label is unknown, not guessed.
    gatt.emit(event_frame(344, display_mode=7))
    assert hass.states.is_state(entities["display_mode_control"], "unknown")
    assert gatt.commands == [278]


async def set_balance(hass: HomeAssistant, entity_id: str, value: float) -> None:
    await hass.services.async_call(
        "number", "set_value", {"entity_id": entity_id, "value": value}, blocking=True
    )


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_gain_step_and_balance_are_confirmed(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 180
    entry = await setup_control(
        device.configure, mode, max_volume_hpa_bal=160, max_volume_hpa_bal_high=170
    )
    entities = entity_ids(hass, entry)
    gain, step, balance, volume = (
        entities[f"{name}_control"]
        for name in ("headphone_gain", "step", "balance", "volume")
    )
    sent: list[tuple[int, int]] = []

    async def expect(command: int, value: int, **settings: int) -> None:
        sent.append((command, value))
        simulation.clients[-1].expected_setters.append((command, value))
        assert device.mute == 0
        assert device.settings.items() >= settings.items()

    await select(hass, step, "1 dB")
    await expect(370, 1, volume=90)
    assert hass.states.is_state(volume, "-90.0")
    await select(hass, step, "0.5 dB")
    await expect(370, 0, volume=180)
    await set_balance(hass, balance, -5)
    await expect(350, -50, volume=180)
    assert hass.states.is_state(balance, "-5.0")
    state = hass.states.get(volume)
    assert state is not None
    # The offered maximum leaves room for a 5 dB boost of one channel.
    assert state.attributes["max"] == -85
    await select(hass, gain, "high")
    await expect(354, 1, volume=180, balance=-50)
    # The high-gain limit is -85 dB: at -90 dB it leaves room for 5 dB, not 5.5 dB.
    with pytest.raises(HomeAssistantError, match="maximum"):
        await set_balance(hass, balance, 5.5)
    await select(hass, gain, "low")
    await expect(354, 0, volume=180)
    await set_balance(hass, balance, 0)
    await expect(350, 0, volume=180)
    # Repeating the current values writes nothing.
    await select(hass, gain, "low")
    await select(hass, step, "0.5 dB")
    await set_balance(hass, balance, 0)
    assert entry.runtime_data.control_available
    assert [
        command
        for client in simulation.clients
        for command in client.commands
        if command != 278
    ] == [command for command, _ in sent]
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert set(simulation.clients[-1].commands) == {278}


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_gain_and_balance_without_a_limit_write_nothing(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 180
    entry = await setup_control(device.configure, mode)
    entities = entity_ids(hass, entry)
    with pytest.raises(HomeAssistantError, match="high-gain volume limit"):
        await select(hass, entities["headphone_gain_control"], "high")
    with pytest.raises(HomeAssistantError, match="volume limit"):
        await set_balance(hass, entities["balance_control"], 0.5)
    with pytest.raises(HomeAssistantError, match="Use half-decibel values") as failure:
        await set_balance(hass, entities["balance_control"], 0.3)
    assert failure.value.translation_key == "balance_step"
    for client in simulation.clients:
        assert set(client.commands) == {278}


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "fault,entity,option,setter",
    [
        ("step_keeps_raw", "step_control", "1 dB", (370, 1)),
        ("ignored_setting", "step_control", "1 dB", (370, 1)),
        ("setting_changes_volume", "headphone_gain_control", "high", (354, 1)),
        ("setting_unmutes_or_mutes", "headphone_gain_control", "high", (354, 1)),
        # Only a step change is known to cause an unsolicited status.
        ("unsolicited_status", "headphone_gain_control", "high", (354, 1)),
    ],
)
async def test_unexpected_level_setting_result_stops_control(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    fault: str,
    entity: str,
    option: str,
    setter: tuple[int, int],
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    # Raw 98 is valid at both steps, so only the level check can notice.
    device.settings["volume"] = 98
    device.fault = fault
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal_high=0)
    with pytest.raises(HomeAssistantError):
        await select(hass, entity_ids(hass, entry)[entity], option)
    simulation.clients[-1].expected_setters.append(setter)
    assert not entry.runtime_data.control_available


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_step_change_accepts_the_recorded_unsolicited_status(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 180
    device.fault = "unsolicited_status"
    entry = await setup_control(device.configure, mode)
    await select(hass, entity_ids(hass, entry)["step_control"], "1 dB")
    simulation.clients[-1].expected_setters.append((370, 1))
    # The unsolicited contents are not published; the correlated status is.
    assert entry.runtime_data.data.raw["volume"] == 90
    assert entry.runtime_data.control_available


async def test_level_settings_are_unavailable_outside_their_measured_context(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    for changes, unavailable in (
        ({}, set()),
        ({"output_type": 6}, set()),
        (
            {"mode": 1, "output_type": 6, "volume": 0},
            {"headphone_gain", "step", "balance"},
        ),
        ({"is_on": 0}, {"headphone_gain", "step", "balance"}),
        ({"balance": 7}, {"headphone_gain", "step", "balance"}),
    ):
        device = ControlDevice()
        device.settings.update(changes)
        entry = await setup_control(device.configure)
        entities = entity_ids(hass, entry)
        assert {
            name
            for name in ("headphone_gain", "step", "balance")
            if hass.states.is_state(entities[f"{name}_control"], "unavailable")
        } == unavailable
        assert await hass.config_entries.async_remove(entry.entry_id)


@pytest.mark.parametrize("following", ["gain", "balance", "mute", "volume"])
async def test_control_right_after_a_step_change_survives_the_late_status(
    hass: HomeAssistant,
    simulation: Simulation,
    following: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 180
    device.step_status_delay = 0.3
    entry = await setup_control(
        device.configure,
        "persistent",
        max_volume_hpa_bal=160,
        max_volume_hpa_bal_high=160,
    )
    runtime = entry.runtime_data
    await runtime.async_set_setting(370, 1)
    if following == "gain":
        await runtime.async_set_setting(354, 1)
    elif following == "balance":
        await runtime.async_set_setting(350, 5)
    elif following == "mute":
        await runtime.async_set_mute(1)
    else:
        await runtime.async_set_volume(-91)
    # Outlast the unsolicited status, wherever it would have arrived.
    await asyncio.sleep(0.4)
    simulation.clients[-1].expected_setters.extend(
        [
            (370, 1),
            {"gain": (354, 1), "balance": (350, 5), "mute": (260, 1)}.get(
                following, (258, 91)
            ),
        ]
    )
    assert len(simulation.clients) == 1
    assert runtime.control_available


async def test_step_change_without_the_late_status_is_still_confirmed(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 180
    device.step_status_delay = None
    entry = await setup_control(device.configure, "persistent")
    with patch.object(transport, "FOLLOW_UP_TIMEOUT", 0.1):
        await entry.runtime_data.async_set_setting(370, 1)
    simulation.clients[-1].expected_setters.append((370, 1))
    assert entry.runtime_data.data.raw["volume"] == 90
    assert entry.runtime_data.control_available


async def test_connection_lost_while_awaiting_the_late_status_is_not_confirmed(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 180
    device.step_status_delay = None
    entry = await setup_control(device.configure, "persistent")
    gatt = simulation.clients[-1]
    request = asyncio.create_task(entry.runtime_data.async_set_setting(370, 1))
    await wait_until(lambda: 370 in gatt.commands)
    await asyncio.sleep(0.05)
    assert not request.done()
    await gatt.disconnect()
    with pytest.raises(HomeAssistantError):
        await request
    gatt.expected_setters.append((370, 1))
    assert gatt.commands.count(370) == 1
    assert not entry.runtime_data.control_available


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_peq_and_crossfeed_changes_are_confirmed(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    # The base fixture predates the complete status, which holds this field.
    device.settings.update(volume=180, simple=0, convolution=0)
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=160)
    entities = entity_ids(hass, entry)
    peq, slot = entities["peq_control"], entities["peq_index_control"]
    # Nothing has reported the PEQ settings yet, so they are not guessed.
    assert hass.states.is_state(peq, "unknown")
    assert hass.states.is_state(slot, "unknown")
    known = mode == "persistent"

    await turn(hass, peq, 0)
    simulation.clients[-1].expected_setters.append((336, 0))
    assert device.peq["enable"] == 0
    assert hass.states.is_state(peq, "off" if known else "unknown")
    await select(hass, slot, "EQ3")
    simulation.clients[-1].expected_setters.append((330, 3))
    assert device.peq["peq_index"] == 3
    assert hass.states.is_state(slot, "EQ3" if known else "unknown")
    await turn(hass, peq, 1)
    simulation.clients[-1].expected_setters.append((336, 1))
    assert hass.states.is_state(peq, "on" if known else "unknown")
    for entity, option, field, command, value in (
        ("crossfeed_type_control", "s_presets", "crossfeed_type", 396, 1),
        ("simple_control", "s4", "simple", 400, 3),
        ("crossfeed_type_control", "c_presets", "crossfeed_type", 396, 0),
        ("convolution_control", "c2", "convolution", 398, 1),
        ("crossfeed_type_control", "off", "crossfeed_type", 396, 2),
    ):
        await select(hass, entities[entity], option)
        simulation.clients[-1].expected_setters.append((command, value))
        assert device.settings[field] == value
        assert hass.states.is_state(entities[entity], option)
        # Repeating a setting that the status confirms writes nothing.
        await select(hass, entities[entity], option)
    assert (device.settings["volume"], device.mute) == (180, 0)
    assert entry.runtime_data.control_available
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert set(simulation.clients[-1].commands) == {278}
    # A new connection does not carry over what the previous one reported.
    assert hass.states.is_state(peq, "unknown")
    assert hass.states.is_state(slot, "unknown")


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("command,value", [(336, 0), (336, 1), (330, 2), (396, 1)])
async def test_effects_need_a_limit_that_the_volume_respects(
    simulation: Simulation,
    mode: str,
    command: int,
    value: int,
    setup_control: SetupControl,
) -> None:
    limits: dict[str, int]
    for limits, message in (
        ({}, "volume limit"),
        ({"max_volume_hpa_bal": 152}, "maximum"),
    ):
        device = ControlDevice()
        entry = await setup_control(device.configure, mode, **limits)
        with pytest.raises(HomeAssistantError, match=message):
            await entry.runtime_data.async_set_setting(command, value)
        assert set(simulation.clients[-1].commands) == {278}
        assert await entry.runtime_data.hass.config_entries.async_remove(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "fault,command,value",
    [
        ("peq_changes_volume", 330, 2),
        ("peq_changes_volume", 336, 1),
        ("wrong_peq_reply", 336, 1),
        ("wrong_peq_reply", 330, 2),
        ("conflicting_peq_event", 330, 2),
    ],
)
async def test_unexpected_peq_result_stops_control(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    fault: str,
    command: int,
    value: int,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.fault = fault
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_setting(command, value)
    simulation.clients[-1].expected_setters.append((command, value))
    assert not entry.runtime_data.control_available
    assert not entry.runtime_data.peq.reported


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_control_right_after_a_peq_slot_change_survives_the_late_state(
    simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.step_status_delay = 0.3
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    runtime = entry.runtime_data
    await runtime.async_set_setting(330, 2)
    await runtime.async_set_mute(1)
    clients = simulation.clients
    clients[0 if mode == "persistent" else -2].expected_setters.append((330, 2))
    clients[-1].expected_setters.append((260, 1))
    assert device.mute == 1
    assert (len(clients) == 1) == (mode == "persistent")
    assert runtime.control_available


async def test_peq_notifications_update_and_expire(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    with (
        patch.object(persistent, "EVENT_DEBOUNCE", 0.01),
        patch.object(persistent, "MIN_REQUEST_INTERVAL", 0.01),
    ):
        entry = await setup_control(device.configure, "persistent")
        entities = entity_ids(hass, entry)
        peq, slot = entities["peq_control"], entities["peq_index_control"]
        gatt = simulation.clients[-1]
        initial = entry.runtime_data.last_success
        gatt.emit(event_frame(336, enable=True))
        gatt.emit(event_frame(330, peq_index=7))
        assert hass.states.is_state(peq, "on")
        assert hass.states.is_state(slot, "EQ7")
        # The full status has neither field and does not erase them.
        await wait_until(lambda: gatt.commands.count(278) >= 2)
        # A refresh requested before this read finishes would be discarded.
        await wait_until(lambda: entry.runtime_data.last_success != initial)
        await hass.async_block_till_done()
        assert hass.states.is_state(slot, "EQ7")
        # A changed memory mode recalls a slot which the device does not report.
        device.settings["peq_memory_mode"] = 2
        gatt.emit(event_frame(336, enable=False))
        await entry.runtime_data.async_refresh()
        await wait_until(lambda: entry.runtime_data.data.raw["peq_memory_mode"] == 2)
        assert entry.runtime_data.peq.reported == {"enable": 0}
        await gatt.disconnect()
        assert entry.runtime_data.peq.reported == {}


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_routing_accepts_recalled_peq_and_crossfeed(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.fault = "routing_recalls_effects"
    device.settings.update(volume_memory_mode=2, output_options=127, volume=180)
    entry = await setup_control(
        device.configure, mode, max_volume_hpa_bal=160, max_volume_lo_bal=160
    )
    entities = entity_ids(hass, entry)
    await select(hass, entities["output_control"], "LO BAL")
    simulation.clients[-1].expected_setters.append((264, 6))
    assert entry.runtime_data.control_available
    assert hass.states.is_state(entities["crossfeed_type_control"], "s_presets")


async def test_fresh_step_change_leaves_nothing_for_the_next_connection(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 180
    device.step_status_delay = 0.3
    entry = await setup_control(device.configure, "fresh")
    await entry.runtime_data.async_set_setting(370, 1)
    await entry.runtime_data.async_set_mute(1)
    simulation.clients[-2].expected_setters.append((370, 1))
    simulation.clients[-1].expected_setters.append((260, 1))
    assert device.mute == 1
