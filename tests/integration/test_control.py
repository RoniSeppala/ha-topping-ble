"""Exercise opt-in mute through real Home Assistant switch services."""

import asyncio
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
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
from .test_persistent import event_frame, wait_until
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
                gatt.emit_status(status_frame(is_mute=self.mute, **self.settings))
                if self.fault == "output_reconciliation":
                    gatt.emit(event_frame(264, output_type=4))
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
        if entity.domain == "switch"
    )


async def turn(hass: HomeAssistant, entity_id: str, value: int) -> None:
    await hass.services.async_call(
        "switch",
        "turn_on" if value else "turn_off",
        {"entity_id": entity_id},
        blocking=True,
    )


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_mute_and_unmute(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    device = ControlDevice()
    simulation.configure = device.configure
    advertise(hass)
    with patch.multiple(persistent, EVENT_DEBOUNCE=0.02, MIN_REQUEST_INTERVAL=0):
        entry = create_entry(
            hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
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
                ] == [278, 260]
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
        ({CONF_CONTROL_ENABLED: True}, {"headphone_gain": 1}),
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
    device.settings["is_on"] = 0
    with pytest.raises(HomeAssistantError, match="unsafe_status"):
        await entry.runtime_data.async_set_mute(1)
    assert device.mute == 0
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    "events",
    [
        [(264, {"output_type": 4})],
        [(256, {"is_on": False}), (256, {"is_on": True})],
        [(330, {"peq_index": 1})],
        [(298, {"sampling": 0})],
        [(262, {"input_type": 2})],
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


async def test_persistent_rapid_mute_toggles_do_not_block_on_status_read(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    device = ControlDevice()
    device.emit_mute_event = False
    simulation.configure = device.configure
    advertise(hass)
    with patch.multiple(persistent, EVENT_DEBOUNCE=0.05, MIN_REQUEST_INTERVAL=0):
        entry = create_entry(
            hass,
            options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: "persistent"},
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
        ] == [278, 260, 260]
        await wait_until(lambda: len(gatt.client.write_gatt_char.call_args_list) == 4)
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 260, 278]
        # Dirty session with safe reconciled state reads 278 first, then writes 260.
        with patch.object(persistent, "EVENT_DEBOUNCE", 5):
            gatt.emit(event_frame(330, peq_index=1))
        await turn(hass, entity, 1)
        gatt.expected_setters.append(1)
        assert [
            decode_request(call.args[1])["cmd"]
            for call in gatt.client.write_gatt_char.call_args_list
        ] == [278, 260, 260, 278, 278, 260]
        # Post-control physical events during debounce update or clear the baseline cleanly.
        device.settings["volume"] = 152
        gatt.emit(event_frame(258, volume=152))
        await wait_until(lambda: len(gatt.client.write_gatt_char.call_args_list) == 7)
        assert gatt.client.is_connected
        assert entry.runtime_data.data.raw["volume"] == 152
        await turn(hass, entity, 0)
        gatt.expected_setters.append(0)
        device.settings["input_type"] = 1
        gatt.emit(event_frame(262, input_type=1))
        await wait_until(lambda: len(gatt.client.write_gatt_char.call_args_list) == 9)
        assert gatt.client.is_connected
        assert hass.states.is_state(entity, "unavailable")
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
async def test_cancellation_resistant_setter_fences_replacement_connection(
    hass: HomeAssistant, simulation: Simulation, mode: str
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
            if decode_request(payload)["cmd"] == 260:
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
            hass, options={CONF_CONTROL_ENABLED: True, CONF_CONNECTION_MODE: mode}
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        old = entry.runtime_data
        control = asyncio.create_task(old.async_set_mute(1))
        await entered.wait()
        gatt = simulation.clients[-1]
        gatt.expected_setters.append(1)
        assert await hass.config_entries.async_unload(entry.entry_id)
        with pytest.raises(asyncio.CancelledError):
            await control
        assert cancelled.is_set()
        assert not old.control_available
        with pytest.raises(transport.CommunicationError, match="previous_cleanup"):
            await transport.async_get_status(hass, old.address)
        release.set()
        await wait_until(lambda: device.mute == 1)
        assert await transport.async_retry_cleanup(hass, old.address)
        assert old.data.raw["is_mute"] == 0
        assert await hass.config_entries.async_setup(entry.entry_id)
        assert entry.runtime_data.data.raw["is_mute"] == 1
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
