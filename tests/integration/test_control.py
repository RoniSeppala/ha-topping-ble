"""Exercise opt-in mute through real Home Assistant switch services."""

import asyncio
import logging
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry

from custom_components.topping_ble import coordinator, persistent, transport
from custom_components.topping_ble.const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    CONF_MONITORING_ENABLED,
    CONF_POLLING_MODE,
)

from .conftest import (
    UNSOLICITED,
    SimulatedGatt,
    Simulation,
    advertise,
    decode_request,
    response_frame,
)
from .test_lifecycle import create_entry
from .test_persistent import button_ids, event_frame, press, wait_until
from .test_transport import status_frame


class ControlDevice:
    """One simulated physical device whose state survives BLE disconnection."""

    def __init__(self) -> None:
        self.mute = 0
        self.fault = ""
        self.settings: dict[str, object] = {
            "step": 0,
            "volume": 151,
            "trigger_out": 0,
            "remote_mute": 0,
        }
        self.hold: asyncio.Event | None = None
        self.entered = asyncio.Event()
        self.ack_hold: asyncio.Event | None = None
        self.setter_entered = asyncio.Event()
        self.emit_mute_event = True
        self.delayed_wake = False
        self.wake_pending = False
        self.stuck_wake = False
        self.partial_after_volume = False

    def configure(self, gatt: SimulatedGatt) -> None:
        gatt.control = True
        gatt.pre_request = UNSOLICITED

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            assert characteristic is gatt.write and response is False
            request = decode_request(payload)
            if request["cmd"] == 278:
                if self.hold is not None:
                    self.entered.set()
                    await self.hold.wait()
                status = status_frame(is_mute=self.mute, **self.settings)
                if self.fault == "mute_during_status":
                    # The mute overtakes a status which still reports unmuted.
                    self.mute = 1
                    gatt.emit(event_frame(260, is_mute=True))
                gatt.emit_status(status)
                if self.partial_after_volume and self.settings["volume"] == 152:
                    self.partial_after_volume = False
                    gatt.emit(UNSOLICITED[:4])
                if self.wake_pending:
                    self.wake_pending = False
                    self.settings["is_on"] = 1
                if self.fault == "output_reconciliation":
                    gatt.emit(event_frame(264, output_type=4))
                return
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
                    if request["cmd"] == 264 or self.fault == "input_peq_event":
                        gatt.emit(event_frame(330, peq_index=1))
                if self.fault in ("wrong_volume_ack", "wrong_volume_status"):
                    self.settings["volume"] = 150
                    if self.fault == "wrong_volume_ack":
                        data = {**data, "volume": 150}
                gatt.emit(response_frame({**request, "type": 1, "data": data}))
                return
            assert request["cmd"] == 260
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


def switch_id(hass: HomeAssistant, entry_id: str) -> str:
    return next(
        entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry_id
        )
        if entity.unique_id.endswith("_mute_control")
    )


def volume_id(hass: HomeAssistant, entry_id: str) -> str:
    return next(
        entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry_id
        )
        if entity.unique_id.endswith("_volume_control")
    )


def commands(simulation: Simulation) -> list[list[int]]:
    """List the application commands written on each connection."""
    return [
        [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ]
        for gatt in simulation.clients
    ]


async def turn(hass: HomeAssistant, entity_id: str, value: int) -> None:
    await hass.services.async_call(
        "switch",
        "turn_on" if value else "turn_off",
        {"entity_id": entity_id},
        blocking=True,
    )


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_power_transition_and_volume_controls(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    device.delayed_wake = True
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = entity_registry.async_entries_for_config_entry(
        entity_registry.async_get(hass), entry.entry_id
    )
    power = next(
        entity.entity_id
        for entity in entities
        if entity.unique_id.endswith("_power_control")
    )
    volume = next(
        entity.entity_id
        for entity in entities
        if entity.unique_id.endswith("_volume_control")
    )
    await turn(hass, power, 0)
    simulation.clients[-1].expected_new_setters.append((256, 0))
    assert hass.states.is_state(power, "off")
    await turn(hass, power, 1)
    simulation.clients[-1].expected_new_setters.append((256, 1))
    assert hass.states.is_state(power, "on")
    await hass.services.async_call(
        "number", "set_value", {"entity_id": volume, "value": -76.5}, blocking=True
    )
    simulation.clients[-1].expected_new_setters.append((258, 153))
    assert hass.states.is_state(volume, "-76.5")
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_route_entities_and_one_db_volume(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    device.settings.update(
        step=1, volume=82, volume_memory_mode=2, input_options=15, output_options=127
    )
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 163,
            "max_volume_lo_bal": 164,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = {
        entity.unique_id.removeprefix(f"{entry.unique_id}_"): entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry.entry_id
        )
    }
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
    simulation.clients[-1].expected_new_setters.append((258, 83))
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
        simulation.clients[-1].expected_new_setters.append((command, value))
        assert hass.states.is_state(entity, option)
        assert device.settings["volume"] == 83
    with pytest.raises(HomeAssistantError, match="both output"):
        await entry.runtime_data.async_set_route(264, 3)
    assert device.settings["output_type"] == 6
    assert await hass.config_entries.async_unload(entry.entry_id)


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
    simulation: Simulation,
    settings: dict[str, int],
    inputs: list[str],
    outputs: list[str],
) -> None:
    device = ControlDevice()
    device.settings.update(volume_memory_mode=2, **settings)
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: "fresh",
            "max_volume_hpa_bal": 151,
            "max_volume_lo_bal": 0,
            "max_volume_lo_se": 0,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = {
        entity.unique_id.removeprefix(f"{entry.unique_id}_"): entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry.entry_id
        )
    }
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
    assert await hass.config_entries.async_unload(entry.entry_id)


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
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    fault: str,
    command: int,
    value: int,
) -> None:
    device = ControlDevice()
    device.settings["volume_memory_mode"] = 2
    device.fault = fault
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
            "max_volume_lo_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_route(command, value)
    simulation.clients[-1].expected_new_setters.append((command, value))
    assert not entry.runtime_data.control_available
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_coalescing_and_expired_volume_never_write_late(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    with patch.object(coordinator, "VOLUME_COALESCE", 0.02):
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await asyncio.sleep(0)
        last = asyncio.create_task(runtime.async_set_volume(-76.5))
        # A replaced request finishes silently; the latest reports the outcome.
        await first
        await last
    simulation.clients[-1].expected_new_setters.append((258, 153))
    device.hold = asyncio.Event()
    with patch.multiple(coordinator, CONTROL_DEADLINE=0.1, VOLUME_COALESCE=0):
        expired = asyncio.create_task(runtime.async_set_volume(-76))
        await device.entered.wait()
        await asyncio.sleep(0.15)
        device.hold.set()
        with pytest.raises(HomeAssistantError, match="authorisation ended"):
            await expired
    assert device.settings["volume"] == 153
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_volume_slider_shows_pending_target_and_limit_bounds(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    volume = next(
        entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry.entry_id
        )
        if entity.unique_id.endswith("_volume_control")
    )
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
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        request = asyncio.create_task(
            hass.services.async_call(
                "number",
                "set_value",
                {"entity_id": volume, "value": -77},
                blocking=True,
            )
        )
        await device.entered.wait()
        assert hass.states.is_state(volume, "-77.0")
        # An external change during preflight rejects the request.
        device.settings["volume"] = 152
        device.hold.set()
        with pytest.raises(HomeAssistantError):
            await request
    assert device.settings["volume"] == 152
    # The display reverts to the reported volume, not the failed target.
    assert hass.states.is_state(volume, "-76.0")
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_volume_slider_without_limit_offers_no_increase(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(hass, options={CONF_CONTROL_ENABLED: True})
    assert await hass.config_entries.async_setup(entry.entry_id)
    volume = next(
        entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry.entry_id
        )
        if entity.unique_id.endswith("_volume_control")
    )
    state = hass.states.get(volume)
    assert state is not None
    assert state.attributes["max"] == float(state.state) == -75.5
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_volume_superseded_during_preflight_finishes_silently(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    """Rapid slider movement: only the latest target is written, without errors."""
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        first = asyncio.create_task(runtime.async_set_volume(-76))
        await device.entered.wait()
        latest = asyncio.create_task(runtime.async_set_volume(-77))
        await asyncio.sleep(0)
        device.hold.set()
        await first
        await latest
    simulation.clients[-1].expected_new_setters.append((258, 154))
    assert device.settings["volume"] == 154
    assert runtime.last_update_success
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_route_waiting_for_preflight_rejects_changed_volume_context(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    device.settings["volume_memory_mode"] = 2
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
            "max_volume_lo_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    device.hold = asyncio.Event()
    operation = asyncio.create_task(entry.runtime_data.async_set_route(264, 6))
    await device.entered.wait()
    device.settings["volume"] = 153
    device.hold.set()
    with pytest.raises(HomeAssistantError, match="volume"):
        await operation
    assert entry.runtime_data.data.raw["volume"] == 153
    assert entry.runtime_data.data.raw["output_type"] == 4
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_during_unsent_volume_revokes_volume_and_mutes(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    device.hold = asyncio.Event()
    volume = asyncio.create_task(entry.runtime_data.async_set_volume(-76.0))
    await device.entered.wait()
    mute = asyncio.create_task(entry.runtime_data.async_set_mute(1))
    await asyncio.sleep(0.01)
    assert not mute.done()
    device.hold.set()
    with pytest.raises(HomeAssistantError):
        await volume
    await mute
    simulation.clients[-1].expected_setters.append(1)
    assert device.mute == 1
    assert device.settings["volume"] == 151
    assert entry.runtime_data.data.raw["is_mute"] == 1
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_after_submitted_volume_waits_for_it_to_settle(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    device.ack_hold = asyncio.Event()
    volume = asyncio.create_task(entry.runtime_data.async_set_volume(-76.0))
    await device.setter_entered.wait()
    volume_client = simulation.clients[-1]
    volume_client.expected_new_setters.append((258, 152))
    mute = asyncio.create_task(entry.runtime_data.async_set_mute(1))
    await asyncio.sleep(0.01)
    assert not mute.done()
    device.ack_hold.set()
    await volume
    await mute
    simulation.clients[-1].expected_setters.append(1)
    assert device.settings["volume"] == 152 and device.mute == 1
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_volume_event_outside_step_range_is_not_published(
    hass: HomeAssistant, simulation: Simulation, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(persistent, "MIN_REQUEST_INTERVAL", 0)
    device = ControlDevice()
    device.settings.update(step=1, volume=82)
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: "persistent"},
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    published: list[object] = []
    remove = entry.runtime_data.async_add_listener(
        lambda: published.append(entry.runtime_data.data.raw["volume"])
    )
    requests = len(simulation.clients[-1].client.write_gatt_char.call_args_list)
    # Raw 150 is valid at the half-dB step but outside the 1 dB step's range.
    # The device has actually moved to raw 81; only the full read may show it.
    device.settings["volume"] = 81
    simulation.clients[-1].emit(event_frame(258, volume=150))
    await wait_until(
        lambda: (
            len(simulation.clients[-1].client.write_gatt_char.call_args_list) > requests
        )
    )
    await wait_until(lambda: 81 in published)
    assert 150 not in published
    assert entry.runtime_data.data.raw["volume"] == 81
    remove()
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unmute_and_wake_require_configured_limit(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    device.mute = 1
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    with pytest.raises(HomeAssistantError, match="limit"):
        await entry.runtime_data.async_set_mute(0)
    await entry.runtime_data.async_set_power(0)
    simulation.clients[-1].expected_new_setters.append((256, 0))
    with pytest.raises(HomeAssistantError, match="limit"):
        await entry.runtime_data.async_set_power(1)
    assert device.settings["is_on"] == 0 and device.mute == 1
    assert await hass.config_entries.async_unload(entry.entry_id)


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
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, "max_volume_hpa_bal": 151}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    refresh = asyncio.create_task(runtime.async_request_refresh())
    await device.entered.wait()
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        control = asyncio.create_task(runtime.async_set_volume(-76))
        await asyncio.sleep(0)
        device.settings["volume"] = 153
        device.hold.set()
        await refresh
        with pytest.raises(HomeAssistantError):
            await control
    assert device.settings["volume"] == 153
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_volume_superseded_while_waiting_for_poll_finishes_silently(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """A request replaced while a fresh poll holds the connection stays silent."""
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, "max_volume_hpa_bal": 151}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    refresh = asyncio.create_task(runtime.async_request_refresh())
    await device.entered.wait()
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
    simulation.clients[-1].expected_new_setters.append((258, 154))
    assert device.settings["volume"] == 154
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    ("event", "detail"),
    [
        (event_frame(330, peq_index=1), "peq_index event 1"),
        (event_frame(394, dc_detection_sensitivity=1), "command 394"),
        # An unsolicited full status is never trusted as the preliminary read.
        (event_frame(278, volume=0), "command 278"),
    ],
)
async def test_unreconcilable_event_during_volume_preflight_fences_control(
    hass: HomeAssistant,
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    event: bytes,
    detail: str,
) -> None:
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_ble")
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: "persistent",
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    device.hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        control = asyncio.create_task(entry.runtime_data.async_set_volume(-76))
        await device.entered.wait()
        simulation.clients[-1].emit(event)
        device.hold.set()
        with pytest.raises(HomeAssistantError, match="state_mismatch"):
            await control
    assert device.settings["volume"] == 151
    # Field-level diagnosis reaches the debug log without device identifiers.
    assert detail in caplog.text
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unconfirmed_wake_remains_fenced_across_reload_until_full_status(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    device.settings["is_on"] = 0
    device.stuck_wake = True
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    power = next(
        entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry.entry_id
        )
        if entity.unique_id.endswith("_power_control")
    )
    with patch.object(transport, "POWER_TRANSITION_TIMEOUT", 0.1):
        with pytest.raises(HomeAssistantError, match="transition_timeout"):
            await entry.runtime_data.async_set_power(1)
    simulation.clients[-1].expected_new_setters.append((256, 1))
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
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unconfirmed_wake_fence_clears_on_full_status_after_window(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    device.settings["is_on"] = 0
    device.stuck_wake = True
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    with patch.object(transport, "POWER_TRANSITION_TIMEOUT", 0.1):
        with pytest.raises(HomeAssistantError, match="transition_timeout"):
            await entry.runtime_data.async_set_power(1)
    simulation.clients[-1].expected_new_setters.append((256, 1))
    pending = hass.data[coordinator._POWER_PENDING]
    assert entry.runtime_data.address in pending
    # The wake never takes effect and the knob is turned while still fenced.
    device.settings["volume"] = 160
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await wait_until(lambda: entry.runtime_data.data.raw["volume"] == 160)
    assert entry.runtime_data.address in pending
    assert not entry.runtime_data.available_for(256)
    # A full status read after the window clears the fence despite the change.
    before, value, _ = pending[entry.runtime_data.address]
    pending[entry.runtime_data.address] = (before, value, hass.loop.time() - 1)
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: entry.runtime_data.available_for(256))
    assert entry.runtime_data.address not in pending
    assert entry.runtime_data.data.raw["is_on"] == 0
    assert await hass.config_entries.async_unload(entry.entry_id)


def test_power_fence_window_exceeds_transition_wait() -> None:
    assert coordinator.POWER_FENCE_WINDOW > transport.POWER_TRANSITION_TIMEOUT


@pytest.mark.parametrize("latest_valid", [True, False])
async def test_pending_volume_after_submitted_setter_uses_only_latest_request(
    hass: HomeAssistant, simulation: Simulation, latest_valid: bool
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: "persistent",
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    device.ack_hold = asyncio.Event()
    with patch.object(coordinator, "VOLUME_COALESCE", 0):
        active = asyncio.create_task(runtime.async_set_volume(-76))
        await device.setter_entered.wait()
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
    simulation.clients[-1].expected_new_setters.append((258, 152))
    if latest_valid:
        simulation.clients[-1].expected_new_setters.append((258, 153))
        # A queued target can reuse the immediately preceding full confirmation.
        assert [
            decode_request(call.args[1])["cmd"]
            for call in simulation.clients[-1].client.write_gatt_char.call_args_list
        ] == [278, 278, 258, 278, 258, 278]
    assert device.settings["volume"] == (153 if latest_valid else 152)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_reusable_volume_status_expires_during_partial_message_wait(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    device.partial_after_volume = True
    device.ack_hold = asyncio.Event()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: "persistent",
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    monitor = runtime._persistent_monitor
    assert monitor is not None
    session = monitor._session
    assert session is not None
    gatt = simulation.clients[-1]
    with patch.multiple(coordinator, VOLUME_COALESCE=0, VOLUME_BASELINE_REUSE=0.1):
        active = asyncio.create_task(runtime.async_set_volume(-76))
        await device.setter_entered.wait()
        pending = asyncio.create_task(runtime.async_set_volume(-76.5))
        await asyncio.sleep(0)
        device.ack_hold.set()
        await active
        gatt.expected_new_setters.append((258, 152))
        await wait_until(
            lambda: session._request_active and session._partial_done is not None
        )
        await asyncio.sleep(0.15)
        gatt.emit(UNSOLICITED[4:])
        with pytest.raises(HomeAssistantError, match="authorisation ended"):
            await pending
    assert device.settings["volume"] == 152
    assert gatt.client.is_connected
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_and_unmute(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with patch.multiple(persistent, EVENT_DEBOUNCE=0.02, MIN_REQUEST_INTERVAL=0):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: mode,
                "max_volume_hpa_bal": 150,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        entity = switch_id(hass, entry.entry_id)
        assert hass.states.is_state(entity, "off")
        await entry.runtime_data.async_set_mute(0)
        for value in (1, 0):
            before = len(simulation.clients)
            persistent_writes = len(
                simulation.clients[-1].client.write_gatt_char.call_args_list
            )
            await turn(hass, entity, value)
            assert len(simulation.clients) == before + (mode == "fresh")
            gatt = simulation.clients[-1]
            gatt.expected_setters.append(value)
            assert device.mute == value
            assert hass.states.is_state(entity, "on" if value else "off")
            assert entry.runtime_data.data.raw["is_mute"] == value
            if mode == "fresh":
                assert [
                    decode_request(call.args[1])["cmd"]
                    for call in gatt.client.write_gatt_char.call_args_list
                ] == [278, 260, 278]
            else:
                assert [
                    decode_request(call.args[1])["cmd"]
                    for call in gatt.client.write_gatt_char.call_args_list[
                        persistent_writes:
                    ]
                ] == [260]
                await wait_until(
                    lambda: (
                        len(gatt.client.write_gatt_char.call_args_list)
                        == persistent_writes + 2
                    )
                )
                assert [
                    decode_request(call.args[1])["cmd"]
                    for call in gatt.client.write_gatt_char.call_args_list[
                        persistent_writes:
                    ]
                ] == [260, 278]
        if mode == "persistent":
            device.mute = 1
            simulation.clients[-1].emit(event_frame(260, is_mute=True))
            assert hass.states.is_state(entity, "on")
        assert await hass.config_entries.async_unload(entry.entry_id)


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
    hass: HomeAssistant, simulation: Simulation, mode: str, fault: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with (
        patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
        patch.object(persistent, "BACKOFF", (0.02,)),
    ):
        entry = create_entry(
            hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        entity = switch_id(hass, entry.entry_id)
        device.fault = fault
        with pytest.raises(HomeAssistantError):
            await turn(hass, entity, 1)
        next(
            gatt
            for gatt in simulation.clients
            if any(
                decode_request(call.args[1])["cmd"] == 260
                for call in gatt.client.write_gatt_char.call_args_list
            )
        ).expected_setters.append(1)
        assert hass.states.is_state(entity, "unavailable")
        device.fault = ""
        if mode == "fresh":
            await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: entry.runtime_data.control_available)
        assert hass.states.is_state(entity, "on" if device.mute else "off")
        assert await hass.config_entries.async_unload(entry.entry_id)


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
    assert hass.states.is_state(switch_id(hass, entry.entry_id), "unavailable")
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.async_set_mute(1)
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_control_waits_for_status_and_rejects_concurrent_requests(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with patch.object(persistent, "MIN_REQUEST_INTERVAL", 0):
        entry = create_entry(
            hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        device.hold = asyncio.Event()
        refresh = asyncio.create_task(entry.runtime_data.async_request_refresh())
        await device.entered.wait()
        control = asyncio.create_task(entry.runtime_data.async_set_mute(1))
        await asyncio.sleep(0)
        with pytest.raises(HomeAssistantError, match="in progress"):
            await entry.runtime_data.async_set_mute(1)
        device.hold.set()
        await refresh
        await control
        simulation.clients[-1].expected_setters.append(1)
        assert device.mute == 1
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_fresh_safety_check_rejects_stale_cached_state(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: "fresh"}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    entity = switch_id(hass, entry.entry_id)
    assert hass.states.is_state(entity, "off")
    device.settings["is_on"] = 0
    with pytest.raises(HomeAssistantError, match="unsafe_status"):
        await entry.runtime_data.async_set_mute(1)
    assert device.mute == 0
    assert entry.runtime_data.last_update_success
    assert entry.runtime_data.data.raw["is_on"] == 0
    assert hass.states.is_state(entity, "unavailable")
    assert [
        decode_request(call.args[1])["cmd"]
        for call in simulation.clients[-1].client.write_gatt_char.call_args_list
    ] == [278]
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_fresh_mute_updates_ui_at_ack_and_verifies_on_same_connection(
    hass: HomeAssistant, simulation: Simulation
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

    simulation.configure = configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: "fresh",
            "max_volume_hpa_bal": 150,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    entity = switch_id(hass, entry.entry_id)
    # Already-unmuted fresh request performs only the single pre-write status read.
    await runtime.async_set_mute(0)
    assert [
        decode_request(call.args[1])["cmd"]
        for call in simulation.clients[-1].client.write_gatt_char.call_args_list
    ] == [278]
    before_success = runtime.last_success
    assert before_success is not None
    task = asyncio.create_task(turn(hass, entity, 1))
    await post_entered.wait()
    gatt = simulation.clients[-1]
    gatt.expected_setters.append(1)
    # Entity reflects the correlated acknowledgement before post-ack status finishes,
    # while last_success waits for the confirming cmd=278 on the same connection.
    assert gatt.client.is_connected
    assert hass.states.is_state(entity, "on")
    assert runtime.last_success == before_success
    post_release.set()
    await task
    assert not gatt.client.is_connected
    assert runtime.last_success >= before_success
    assert [
        decode_request(call.args[1])["cmd"]
        for call in gatt.client.write_gatt_char.call_args_list
    ] == [278, 260, 278]
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("fault", ["silent_mute_mismatch", "volume_change"])
async def test_fresh_post_ack_mismatch_fences_and_recovers_read_only(
    hass: HomeAssistant,
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    fault: str,
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: "fresh"}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    entity = switch_id(hass, entry.entry_id)
    device.fault = fault
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_ble")
    with pytest.raises(HomeAssistantError, match="state_mismatch"):
        await turn(hass, entity, 1)
    assert "Control command 260 verification failed (state_mismatch)" in caplog.text
    assert (
        "is_mute (expected 1, reported 0)"
        if fault == "silent_mute_mismatch"
        else "Unexpected control setting: volume (expected"
    ) in caplog.text
    gatt = simulation.clients[-1]
    gatt.expected_setters.append(1)
    assert [
        decode_request(call.args[1])["cmd"]
        for call in gatt.client.write_gatt_char.call_args_list
    ] == [278, 260, 278]
    assert hass.states.is_state(entity, "unavailable")
    assert not entry.runtime_data.control_available
    device.fault = ""
    device.settings["volume"] = 151
    await entry.runtime_data.async_request_refresh()
    assert entry.runtime_data.control_available
    assert hass.states.is_state(entity, "on" if device.mute else "off")
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    "events",
    [
        [(264, {"output_type": 4})],
        [(256, {"is_on": False}), (256, {"is_on": True})],
        [(330, {"peq_index": 1})],
        [(298, {"sampling": 0})],
        [(262, {"input_type": 2})],
        [(390, {"unknown_setting": 1})],
    ],
)
async def test_persistent_dirty_session_reconciles_before_control(
    hass: HomeAssistant,
    simulation: Simulation,
    events: list[tuple[int, dict[str, object]]],
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = create_entry(
            hass,
            options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: "persistent"},
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        gatt = simulation.clients[-1]
        device.settings["step"] = 1
        for event_cmd, event_data in events:
            gatt.emit(event_frame(event_cmd, **event_data))
        with pytest.raises(HomeAssistantError, match="unsafe_status"):
            await entry.runtime_data.async_set_mute(1)
        assert device.mute == 0
        assert gatt.client.is_connected
        assert entry.runtime_data.last_update_success
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 278]
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("fault", ["volume_change", "silent_mute_mismatch"])
async def test_persistent_background_reconciliation_fences_silent_state_mismatch(
    hass: HomeAssistant, simulation: Simulation, fault: str
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    simulation.configure = device.configure
    advertise(hass)
    with patch.multiple(
        persistent, EVENT_DEBOUNCE=0.02, MIN_REQUEST_INTERVAL=0, BACKOFF=(0.02,)
    ):
        entry = create_entry(
            hass,
            options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: "persistent"},
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        entity = switch_id(hass, entry.entry_id)
        first_gatt = simulation.clients[-1]
        device.fault = fault
        await turn(hass, entity, 1)
        first_gatt.expected_setters.append(1)
        await wait_until(lambda: not first_gatt.client.is_connected)
        device.fault = ""
        device.settings["volume"] = 151
        await wait_until(
            lambda: (
                len(simulation.clients) >= 2 and entry.runtime_data.control_available
            )
        )
        assert hass.states.is_state(entity, "on" if device.mute else "off")
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_persistent_rapid_mute_toggles_reconcile_before_unmute(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    simulation.configure = device.configure
    advertise(hass)
    with patch.multiple(persistent, EVENT_DEBOUNCE=0.05, MIN_REQUEST_INTERVAL=0):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: "persistent",
                "max_volume_hpa_bal": 150,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        entity = switch_id(hass, entry.entry_id)
        gatt = simulation.clients[-1]
        await turn(hass, entity, 1)
        assert hass.states.is_state(entity, "on")
        await turn(hass, entity, 0)
        assert hass.states.is_state(entity, "off")
        gatt.expected_setters.extend([1, 0])
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 278, 260]
        await wait_until(lambda: len(gatt.client.write_gatt_char.call_args_list) == 5)
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 278, 260, 278]
        # Dirty session with safe reconciled state reads 278 first, then writes 260.
        with patch.object(persistent, "EVENT_DEBOUNCE", 5):
            gatt.emit(event_frame(330, peq_index=1))
        await turn(hass, entity, 1)
        gatt.expected_setters.append(1)
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 278, 260, 278, 278, 260]
        # Post-control physical events during debounce update or clear the baseline cleanly.
        device.settings["volume"] = 152
        gatt.emit(event_frame(258, volume=152))
        await wait_until(lambda: len(gatt.client.write_gatt_char.call_args_list) == 8)
        assert gatt.client.is_connected
        assert entry.runtime_data.data.raw["volume"] == 152
        await turn(hass, entity, 0)
        gatt.expected_setters.append(0)
        device.settings["input_type"] = 1
        gatt.emit(event_frame(262, input_type=1))
        await wait_until(lambda: len(gatt.client.write_gatt_char.call_args_list) == 10)
        assert gatt.client.is_connected
        assert hass.states.is_state(entity, "off")
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_pending_mute_cannot_unmute_after_silent_louder_volume(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    device.settings["volume"] = 164
    device.fault = "silent_louder_volume"
    simulation.configure = device.configure
    advertise(hass)
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: "persistent",
                "max_volume_hpa_bal": 164,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        runtime = entry.runtime_data
        gatt = simulation.clients[-1]
        await runtime.async_set_mute(1)
        gatt.expected_setters.append(1)
        assert device.settings["volume"] == 60 and device.mute == 1
        with pytest.raises(HomeAssistantError):
            await runtime.async_set_mute(0)
        assert device.mute == 1
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 278]
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    "command,field,value,new_volume",
    [
        (370, "step", 1, 60),
        (288, "mode", 1, 0),
        (376, "volume_memory_mode", 1, 60),
    ],
)
async def test_setting_notification_reconciles_before_unmute(
    hass: HomeAssistant,
    simulation: Simulation,
    command: int,
    field: str,
    value: int,
    new_volume: int,
) -> None:
    device = ControlDevice()
    device.settings.update(volume=164, volume_memory_mode=2, output_type=6)
    device.mute = 1
    simulation.configure = device.configure
    advertise(hass)
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: "persistent",
                "max_volume_lo_bal": 164,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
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
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 278]
        assert await hass.config_entries.async_unload(entry.entry_id)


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
        gatt.expected_setters.append(1)
        # Ack-derived optimistic mute does not overwrite last_success or block repeat mute.
        assert runtime.last_success == initial_success
        await runtime.async_set_mute(1)
        gatt.expected_setters.append(1)
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 260]
        # Complete post-control confirmation, then expire the monotonic baseline
        # age while periodic polling is disabled.
        await runtime.async_request_refresh()
        await wait_until(lambda: monitor._pending_control_baseline is None)
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 260, 278]
        # Confirmed mute state now short-circuits a third mute(1) without writing.
        await runtime.async_set_mute(1)
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 260, 278]
        assert monitor._full_status_at is not None
        monitor._full_status_at -= monitor._baseline_max_age + 1
        device.settings["step"] = 1
        with pytest.raises(HomeAssistantError, match="unsafe_status"):
            await runtime.async_set_mute(0)
        assert gatt.client.is_connected
        assert runtime.last_update_success
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 260, 278, 278]
        # Restore a safe baseline, then verify benign vs unrecognised events mid-setter.
        device.settings["step"] = 0
        await runtime.async_request_refresh()
        await wait_until(lambda: runtime.control_available)
        device.ack_hold = asyncio.Event()
        task = asyncio.create_task(runtime.async_set_mute(0))
        await device.setter_entered.wait()
        gatt.emit(event_frame(344, display_mode=2))
        gatt.emit(event_frame(372, vu_meter_level=0))
        device.ack_hold.set()
        await task
        gatt.expected_setters.append(0)
        device.ack_hold = asyncio.Event()
        device.setter_entered.clear()
        fenced = asyncio.create_task(runtime.async_set_mute(1))
        await device.setter_entered.wait()
        gatt.emit(event_frame(390, unknown_setting=1))
        device.ack_hold.set()
        with pytest.raises(HomeAssistantError, match="state_mismatch"):
            await fenced
        gatt.expected_setters.append(1)
        assert not runtime.control_available
        await wait_until(lambda: not gatt.client.is_connected)
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_setter_capacity_is_checked_independently(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        gatt.write.max_write_without_response_size = 80

    simulation.configure = configure
    advertise(hass)
    entry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    with pytest.raises(HomeAssistantError, match="insufficient_capacity"):
        await entry.runtime_data.async_set_mute(1)
    assert device.mute == 0
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_bounded_wait_for_status(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with (
        patch.multiple(persistent, MIN_REQUEST_INTERVAL=0, CONTROL_WAIT_TIMEOUT=0.02),
        patch.object(coordinator, "CONTROL_WAIT_TIMEOUT", 0.02),
    ):
        entry = create_entry(
            hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        device.hold = asyncio.Event()
        refresh = asyncio.create_task(entry.runtime_data.async_request_refresh())
        await device.entered.wait()
        with pytest.raises(HomeAssistantError, match="still active"):
            await entry.runtime_data.async_set_mute(1)
        device.hold.set()
        await refresh
        assert device.mute == 0
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_reload_and_options_generate_no_setters(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: mode})
    assert await hass.config_entries.async_setup(entry.entry_id)
    entity = switch_id(hass, entry.entry_id)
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
        assert switch_id(hass, entry.entry_id) == entity
        assert hass.states.is_state(entity, "off" if enabled else "unavailable")
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert hass.states.is_state(entity, "off")
    assert device.mute == 0
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_unload_fences_pending_control_before_setter(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with patch.multiple(persistent, EVENT_DEBOUNCE=5, MIN_REQUEST_INTERVAL=0):
        entry = create_entry(
            hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        if mode == "persistent":
            simulation.clients[-1].emit(event_frame(330, peq_index=1))
        device.hold = asyncio.Event()
        control = asyncio.create_task(entry.runtime_data.async_set_mute(1))
        await device.entered.wait()
        assert await hass.config_entries.async_unload(entry.entry_id)
        with pytest.raises(asyncio.CancelledError):
            await control
        assert device.mute == 0


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("command", [260, 258])
async def test_cancellation_resistant_setter_fences_replacement_connection(
    hass: HomeAssistant, simulation: Simulation, mode: str, command: int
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

    simulation.configure = configure
    advertise(hass)
    with patch.multiple(transport, DISCONNECT_TIMEOUT=0.02, UNSUBSCRIBE_TIMEOUT=0.02):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: mode,
                "max_volume_hpa_bal": 151,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        old = entry.runtime_data
        control = asyncio.create_task(
            old.async_set_mute(1) if command == 260 else old.async_set_volume(-76)
        )
        await entered.wait()
        gatt = simulation.clients[-1]
        pending = None
        if command == 260:
            gatt.expected_setters.append(1)
        else:
            gatt.expected_new_setters.append((258, 152))
            pending = asyncio.create_task(old.async_set_volume(-76.5))
            await asyncio.sleep(0)
        assert await hass.config_entries.async_unload(entry.entry_id)
        with pytest.raises(asyncio.CancelledError):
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
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_output_event_fences_control_even_if_output_code_matches(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with patch.object(persistent, "EVENT_DEBOUNCE", 5):
        entry = create_entry(
            hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        device.fault = "output_reconciliation"
        if mode == "persistent":
            simulation.clients[-1].emit(event_frame(264, output_type=4))
        with pytest.raises(HomeAssistantError, match="state_mismatch"):
            await entry.runtime_data.async_set_mute(1)
        assert device.mute == 0
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_event_does_not_replace_ack_and_full_verification(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    entity = switch_id(hass, entry.entry_id)
    device.ack_hold = asyncio.Event()
    operation = asyncio.create_task(turn(hass, entity, 1))
    await device.setter_entered.wait()
    simulation.clients[-1].expected_setters.append(1)
    assert device.mute == 1
    assert hass.states.is_state(entity, "off")
    device.ack_hold.set()
    await operation
    assert hass.states.is_state(entity, "on")
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("trigger", ["disconnect", "reconnect_button"])
async def test_connection_change_revokes_coalescing_volume(
    hass: HomeAssistant, simulation: Simulation, trigger: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0.2),
        patch.object(persistent, "BACKOFF", (0.01,)),
    ):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: "persistent",
                "max_volume_hpa_bal": 151,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        runtime = entry.runtime_data
        entity = volume_id(hass, entry.entry_id)
        request = asyncio.create_task(runtime.async_set_volume(-76))
        await asyncio.sleep(0)
        assert hass.states.is_state(entity, "-76.0")
        if trigger == "disconnect":
            await simulation.clients[0].disconnect()
        else:
            await press(hass, button_ids(hass, entry.entry_id)["reconnect"])
        # The replacement connection is normally ready before the window closes.
        await wait_until(
            lambda: len(simulation.clients) == 2 and runtime.last_update_success
        )
        with pytest.raises(HomeAssistantError, match="invalidated"):
            await request
        assert commands(simulation) == [[278], [278]]
        assert device.settings["volume"] == 151
        assert hass.states.is_state(entity, "-75.5")
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_volume_while_muted_is_rejected_without_requests(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    device.mute = 1
    simulation.configure = device.configure
    advertise(hass)
    entry = create_entry(
        hass,
        options={
            CONF_CONTROL_ENABLED: True,
            CONF_CONNECTION_MODE: mode,
            "max_volume_hpa_bal": 151,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    with pytest.raises(HomeAssistantError, match="unavailable"):
        await entry.runtime_data.async_set_volume(-76)
    assert commands(simulation) == [[278]]
    assert device.mute == 1 and device.settings["volume"] == 151
    assert hass.states.is_state(volume_id(hass, entry.entry_id), "unavailable")
    assert hass.states.is_state(switch_id(hass, entry.entry_id), "on")
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize("source", ["status", "event"])
async def test_mute_during_volume_preflight_prevents_volume_write(
    hass: HomeAssistant, simulation: Simulation, mode: str, source: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0),
        patch.object(persistent, "BACKOFF", (0.02,)),
    ):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: mode,
                "max_volume_hpa_bal": 151,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        runtime = entry.runtime_data
        mute, volume = (
            switch_id(hass, entry.entry_id),
            volume_id(hass, entry.entry_id),
        )
        assert hass.states.is_state(mute, "off")
        if source == "status":
            device.mute = 1
        else:
            device.fault = "mute_during_status"
        with pytest.raises(
            HomeAssistantError,
            match="under mute" if source == "status" else "state_mismatch",
        ):
            await runtime.async_set_volume(-76)
        device.fault = ""
        expected = [[278], [278]] if mode == "fresh" else [[278, 278]]
        assert commands(simulation) == expected
        if source == "event":
            # Conflicting evidence ends the session until a new status succeeds.
            assert hass.states.is_state(mute, "unavailable")
            if mode == "fresh":
                await runtime.async_request_refresh()
            await wait_until(lambda: runtime.last_update_success)
            expected.append([278])
        assert commands(simulation) == expected
        assert hass.states.is_state(mute, "on")
        assert hass.states.is_state(volume, "unavailable")
        assert device.mute == 1 and device.settings["volume"] == 151
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
@pytest.mark.parametrize(
    "fault", ["missing", "disconnect", "wrong_volume_ack", "wrong_volume_status"]
)
async def test_uncertain_volume_is_never_resent(
    hass: HomeAssistant, simulation: Simulation, mode: str, fault: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
        patch.multiple(persistent, BACKOFF=(0.02,), MIN_REQUEST_INTERVAL=0),
    ):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: mode,
                "max_volume_hpa_bal": 151,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        runtime = entry.runtime_data
        entity = volume_id(hass, entry.entry_id)
        device.fault = fault
        with pytest.raises(HomeAssistantError):
            await hass.services.async_call(
                "number",
                "set_value",
                {"entity_id": entity, "value": -76},
                blocking=True,
            )
        simulation.clients[-1].expected_new_setters.append((258, 152))
        assert hass.states.is_state(entity, "unavailable")
        device.fault = ""
        operation = [278, 258]
        if fault == "wrong_volume_status":
            operation.append(278)
        expected = [[278], operation] if mode == "fresh" else [[278, *operation]]
        assert commands(simulation) == expected
        if mode == "fresh":
            await runtime.async_request_refresh()
        await wait_until(lambda: runtime.last_update_success)
        # Let anything queued behind the recovery run before a further read.
        await asyncio.sleep(0.02)
        await runtime.async_request_refresh()
        expected += [[278], [278]] if mode == "fresh" else [[278, 278]]
        await wait_until(
            lambda: sum(map(len, commands(simulation))) >= sum(map(len, expected))
        )
        await hass.async_block_till_done()
        assert commands(simulation) == expected
        reported = 150 if fault.startswith("wrong") else 151
        assert device.settings["volume"] == reported
        assert hass.states.is_state(entity, str(-reported / 2))
        assert await hass.config_entries.async_unload(entry.entry_id)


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
    hass: HomeAssistant, simulation: Simulation, mode: str, command: int, stage: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with (
        patch.object(coordinator, "VOLUME_COALESCE", 0.1 if stage == "window" else 0),
        patch.multiple(
            persistent, BACKOFF=(0.02,), EVENT_DEBOUNCE=5, MIN_REQUEST_INTERVAL=0
        ),
    ):
        entry = create_entry(
            hass,
            options={
                CONF_CONTROL_ENABLED: True,
                CONF_CONNECTION_MODE: mode,
                "max_volume_hpa_bal": 151,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        runtime = entry.runtime_data
        volume = volume_id(hass, entry.entry_id)
        if command == 260 and stage == "preflight" and mode == "persistent":
            # Require a status read before the otherwise cached mute path.
            simulation.clients[-1].emit(event_frame(330, peq_index=1))
        release = asyncio.Event()
        if stage == "preflight":
            device.hold = release
        elif stage == "written":
            device.ack_hold = release
        call = asyncio.create_task(
            turn(hass, switch_id(hass, entry.entry_id), 1)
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
            await device.entered.wait()
        else:
            await device.setter_entered.wait()
            if command == 260:
                simulation.clients[-1].expected_setters.append(1)
            else:
                simulation.clients[-1].expected_new_setters.append((258, 152))
        call.cancel()
        with pytest.raises(asyncio.CancelledError):
            await call
        release.set()
        # Give any request which survived cancellation time to write its setter
        # while the device state still permits it.
        settled = max(hass.loop.time(), runtime._volume_due) + 0.02
        await wait_until(lambda: hass.loop.time() > settled)
        expected = [command] if stage == "written" else []
        assert [
            c for sent in commands(simulation) for c in sent if c != 278
        ] == expected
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
        assert hass.states.is_state(switch_id(hass, entry.entry_id), "off")
        assert hass.states.is_state(volume, "-80.0")
        await asyncio.sleep(0.02)
        # Requesting the reported state proves that control is free without a write.
        async with asyncio.timeout(3):
            await runtime.async_set_mute(0)
        if mode == "fresh":
            assert not hass.data.get(transport._TRANSACTIONS)
        assert [
            c for sent in commands(simulation) for c in sent if c != 278
        ] == expected
        assert await hass.config_entries.async_unload(entry.entry_id)
