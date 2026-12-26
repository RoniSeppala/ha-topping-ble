"""Exercise the coordinator and entry lifecycle through Home Assistant."""

import asyncio
import json
import logging
import re
from datetime import timedelta
from importlib import import_module
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import CONF_ADDRESS, EVENT_HOMEASSISTANT_STOP, EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.helpers import device_registry, entity_registry
from homeassistant.helpers.update_coordinator import UpdateFailed
from homeassistant.setup import async_setup_component
from pytest_homeassistant.common import (  # type: ignore[import-untyped]
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.topping_control import PLATFORMS, async_unload_entry, transport
from custom_components.topping_control.button import ToppingMonitoringButton
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    CONF_MONITORING_ENABLED,
    CONF_POLLING_MODE,
    CONNECTION_FRESH,
    DOMAIN,
)
from custom_components.topping_control.coordinator import ToppingCoordinator

from .conftest import (
    ADDRESS,
    SECOND,
    WIRE,
    WIRE_PARTS,
    SimulatedGatt,
    Simulation,
    advertise,
    create_entry,
    reached,
    settle,
    status_frame,
    wait_until,
)

# Including the code sensors, see code_sensors_enabled.
pytestmark = pytest.mark.usefixtures("code_sensors_enabled")
EXPECTED_STATES = {
    "power": "on",
    "mute": "off",
    # Unknown, as this older status has no volume step.
    "volume": "unknown",
    "headphone_gain": "low",
    "volume_raw": "100",
    "input": "USB",
    "input_code_raw": "0",
    "output": "HPA BAL",
    "output_code_raw": "4",
    "headphone_gain_code_raw": "0",
    "volume_step": "unknown",
    "volume_memory": "follow_output",
    "output_mode": "preamp",
    "enabled_inputs": "USB, OPT, BT",
    "enabled_outputs": "LO ALL, HPA BAL, LO BAL",
    "enabled_filters": "F-1, F-2, F-3, F-4, F-5, F-6, F-7, F-8",
    "enabled_peq_slots": "EQ1, EQ2, EQ3, EQ4, EQ5, EQ6, EQ7, EQ8, EQ9, EQ10",
    "enabled_crossfeed_presets": "C1, C2, S1, S2, S3, S4",
    "sampling_rate": "48.0",
    # Unknown, as the PEQ is only queried in test_peq.py.
    "peq_boost": "unknown",
}
# Every entity of the integration, by platform. Entity identifiers build on these
# keys, so renaming or removing one breaks existing automations and dashboards.
ENTITY_KEYS = {
    "binary_sensor": {
        "power",
        "mute",
    },
    "button": {
        "retrieve_status",
        "reconnect",
        "scene_c1",
        "scene_c2",
        "button_a",
        "button_b",
    },
    "number": {
        "volume_control",
        "balance_control",
    },
    "select": {
        "input_control",
        "output_control",
        "brightness_type_control",
        "filter_control",
        "display_mode_control",
        "theme_control",
        "polarity_control",
        "vu_meter_level_control",
        "vu_display_mode_control",
        "dim_screen_timeout_control",
        "dim_screen_type_control",
        "headphone_gain_control",
        "step_control",
        "peq_index_control",
        "crossfeed_type_control",
        "convolution_control",
        "simple_control",
        "audio_bt_enable_control",
        "usb_mode_control",
        "power_trigger_control",
        "trigger_out_control",
        "language_control",
        "input_option_control",
        "spdif_select_control",
        "remote_mute_control",
        "multifunction_key_control",
        "multifunction_double_key_control",
        "remote_a_key_function_control",
        "remote_b_key_function_control",
        "volume_memory_mode_control",
        "peq_memory_mode_control",
        "crossfeed_memory_mode_control",
        "mode_control",
    },
    "sensor": {
        "volume",
        "headphone_gain",
        "volume_raw",
        "input",
        "input_code_raw",
        "output",
        "output_code_raw",
        "headphone_gain_code_raw",
        "volume_step",
        "volume_memory",
        "output_mode",
        "enabled_inputs",
        "enabled_outputs",
        "enabled_filters",
        "enabled_peq_slots",
        "enabled_crossfeed_presets",
        "sampling_rate",
        "peq_boost",
        "control_state",
    },
    "switch": {
        "mute_control",
        "power_control",
        "peq_control",
        "aptx_enable_control",
        "remote_enable_control",
    },
}
DISABLED_SENSOR_KEYS = {
    "aptx_enable_raw",
    "audio_bt_enable_raw",
    "balance_raw",
    "brightness_type_raw",
    "bt_version_raw",
    "convolution_raw",
    "crossfeed_memory_mode_raw",
    "crossfeed_options_raw",
    "crossfeed_type_raw",
    "dc_detection_sensitivity_raw",
    "dim_screen_timeout_raw",
    "dim_screen_type_raw",
    "display_mode_raw",
    "filter_raw",
    "input_option_raw",
    "input_options_raw",
    "language_raw",
    "mcu_version_raw",
    "mode_raw",
    "multifunction_double_key_raw",
    "multifunction_key_raw",
    "output_options_raw",
    "pcm_options_raw",
    "peq_memory_mode_raw",
    "peq_options_raw",
    "polarity_raw",
    "power_trigger_raw",
    "remote_a_key_function_raw",
    "remote_b_key_function_raw",
    "remote_enable_raw",
    "remote_mute_raw",
    "sampling_raw",
    "simple_raw",
    "spdif_select_raw",
    "step_raw",
    "theme_raw",
    "trigger_out_raw",
    "usb_mode_raw",
    "volume_memory_mode_raw",
    "vu_display_mode_raw",
    "vu_meter_level_raw",
    "xmos_version_raw",
}
# One switch for each choice of a range, disabled by default.
RANGE_KEYS = {
    f"{field}_{bit}_control"
    for field, bits in {
        "input_options": range(4),
        "output_options": range(7),
        "peq_options": range(1, 11),
        "pcm_options": range(8),
        "crossfeed_options": range(1, 7),
    }.items()
    for bit in bits
}
SETTING_CONTROLS = (
    "brightness_type_control",
    "filter_control",
    "display_mode_control",
    "theme_control",
    "polarity_control",
    "vu_meter_level_control",
    "vu_display_mode_control",
    "dim_screen_timeout_control",
    "dim_screen_type_control",
    "headphone_gain_control",
    "step_control",
    "peq_index_control",
    "crossfeed_type_control",
    "convolution_control",
    "simple_control",
    "audio_bt_enable_control",
    "usb_mode_control",
    "power_trigger_control",
    "trigger_out_control",
    "language_control",
    "input_option_control",
    "spdif_select_control",
    "remote_mute_control",
    "multifunction_key_control",
    "multifunction_double_key_control",
    "remote_a_key_function_control",
    "remote_b_key_function_control",
    "volume_memory_mode_control",
    "peq_memory_mode_control",
    "crossfeed_memory_mode_control",
    "mode_control",
)


# Status fields whose entities are not named after the field.
SENSOR_NAMES = {
    "is_on": "power",
    "is_mute": "mute",
    "input_type": "input_code_raw",
    "output_type": "output_code_raw",
    "headphone_gain": "headphone_gain_code_raw",
}
CONTROL_NAMES = {
    "is_on": "power",
    "is_mute": "mute",
    "input_type": "input",
    "output_type": "output",
}
# Fields without a control, see the inventory in docs/control-protocol.md.
READ_ONLY_FIELDS = {
    "device_name",
    "xmos_version",
    "mcu_version",
    "bt_version",
    "sampling",
    "dc_detection_sensitivity",
}


def test_every_status_field_has_a_sensor_and_a_control() -> None:
    # The complete status, recorded from the device.
    recorded = Path(__file__).parents[1] / "unit/fixtures/dx5_ii_status_wire.json"
    fields = set(json.loads(recorded.read_text(encoding="utf-8"))["data"])
    assert len(fields) == 49
    sensors = {
        *ENTITY_KEYS["sensor"],
        *ENTITY_KEYS["binary_sensor"],
        *DISABLED_SENSOR_KEYS,
    }
    # The name of the model is an identifier.
    assert {
        field
        for field in fields
        if SENSOR_NAMES.get(field, f"{field}_raw") not in sensors
    } == {"device_name"}
    controls = {
        *ENTITY_KEYS["switch"],
        *ENTITY_KEYS["select"],
        *ENTITY_KEYS["number"],
        # The switches of a range, such as input_options_0_control.
        *(re.sub(r"_\d+_control$", "_control", key) for key in RANGE_KEYS),
    }
    assert {
        field
        for field in fields
        if f"{CONTROL_NAMES.get(field, field)}_control" not in controls
    } == READ_ONLY_FIELDS


def registered_entities(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, str]:
    registry = entity_registry.async_get(hass)
    devices = device_registry.async_entries_for_config_entry(
        device_registry.async_get(hass), entry.entry_id
    )
    assert len(devices) == 1
    device = devices[0]
    assert device.identifiers == {(DOMAIN, entry.unique_id)}
    assert device.manufacturer == "TOPPING"
    assert device.model == "DX5 II"
    entities = entity_registry.async_entries_for_config_entry(registry, entry.entry_id)
    keys = [
        (entity.domain, entity.unique_id.removeprefix(f"{entry.unique_id}_"))
        for entity in entities
    ]
    assert sorted(keys) == sorted(
        [
            *(
                (domain, key)
                for domain, values in ENTITY_KEYS.items()
                for key in values
            ),
            *(("sensor", key) for key in DISABLED_SENSOR_KEYS),
            *(("switch", key) for key in RANGE_KEYS),
        ]
    )
    assert {
        entity.unique_id.removeprefix(f"{entry.unique_id}_")
        for entity in entities
        if entity.disabled_by is not None
    } == DISABLED_SENSOR_KEYS | RANGE_KEYS
    assert {
        entity.unique_id.removeprefix(f"{entry.unique_id}_")
        for entity in entities
        if entity.entity_category is EntityCategory.CONFIG
    } == {
        "balance_control",
        "aptx_enable_control",
        "remote_enable_control",
        *RANGE_KEYS,
        *SETTING_CONTROLS,
    } - {
        "peq_index_control",
        "crossfeed_type_control",
        "convolution_control",
        "simple_control",
    }
    assert all(entity.device_id == device.id for entity in entities)
    return {
        entity.unique_id.removeprefix(f"{entry.unique_id}_"): entity.entity_id
        for entity in entities
        if entity.domain not in ("button", "switch", "number", "select")
        and entity.disabled_by is None
        # Available without a status, unlike the measurements; see test_requests.py.
        and entity.translation_key != "control_state"
    }


def assert_states(
    hass: HomeAssistant, entities: dict[str, str], expected: dict[str, str]
) -> None:
    assert set(entities) == set(expected)
    for key, entity_id in entities.items():
        state = hass.states.get(entity_id)
        assert state is not None
        assert state.state == expected[key]


def assert_entry_state(entry: ConfigEntry, expected: ConfigEntryState) -> None:
    assert entry.state is expected


@pytest.mark.parametrize("platform", PLATFORMS)
def test_home_assistant_sets_no_limit_for_requests(platform: str) -> None:
    """Anything but 0 would make Home Assistant itself queue changes."""
    module = import_module(f"custom_components.topping_control.{platform}")
    assert module.PARALLEL_UPDATES == 0


async def test_button_of_the_other_connection_mode_does_nothing(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    button = ToppingMonitoringButton(entry.runtime_data, "reconnect", persistent=True)
    assert not button.available
    await button.async_press()
    await settle()
    assert len(simulation.clients) == 1
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_entry_lifecycle(hass: HomeAssistant, simulation: Simulation) -> None:
    advertise(hass)
    entry = create_entry(hass)
    entries = hass.config_entries
    assert await entries.async_setup(entry.entry_id)
    assert_entry_state(entry, ConfigEntryState.LOADED)
    coordinator: ToppingCoordinator = entry.runtime_data
    assert coordinator.data.raw["volume"] == 100
    assert coordinator.last_update_success
    assert coordinator.last_success is not None
    entity_ids = registered_entities(hass, entry)
    assert_states(hass, entity_ids, EXPECTED_STATES)
    device_id = device_registry.async_entries_for_config_entry(
        device_registry.async_get(hass), entry.entry_id
    )[0].id
    assert await entries.async_reload(entry.entry_id)
    assert_entry_state(entry, ConfigEntryState.LOADED)
    assert entry.runtime_data is not coordinator
    assert registered_entities(hass, entry) == entity_ids
    assert device_registry.async_get(hass).async_get(device_id) is not None
    assert await entries.async_unload(entry.entry_id)
    assert_entry_state(entry, ConfigEntryState.NOT_LOADED)
    assert registered_entities(hass, entry) == entity_ids
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(volume=110)
    )
    assert await entries.async_setup(entry.entry_id)
    assert_states(hass, entity_ids, {**EXPECTED_STATES, "volume_raw": "110"})
    assert await entries.async_remove(entry.entry_id) == {"require_restart": False}
    assert not entries.async_entries(DOMAIN)
    assert not device_registry.async_get(hass).devices
    assert not entity_registry.async_get(hass).entities
    assert len(simulation.clients) == 3
    for client in simulation.clients:
        client.assert_released()


async def test_entity_states_availability_and_refresh(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    assert await async_setup_component(hass, "homeassistant", {})
    advertise(hass, source="proxy")
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = registered_entities(hass, entry)
    assert_states(hass, entities, EXPECTED_STATES)
    simulation.configure = lambda gatt: setattr(
        gatt,
        "response",
        status_frame(
            is_on=0,
            is_mute=1,
            volume=0,
            input_type=17,
            output_type=17,
            headphone_gain=9,
        ),
    )
    await hass.services.async_call(
        "homeassistant",
        "update_entity",
        {"entity_id": entities["volume_raw"]},
        blocking=True,
    )
    await hass.async_block_till_done()
    assert len(simulation.clients) == 2
    assert_states(
        hass,
        entities,
        {
            "power": "off",
            "mute": "on",
            "volume": "unknown",
            "headphone_gain": "unknown",
            "volume_raw": "0",
            "input": "unknown",
            "input_code_raw": "17",
            "output": "unknown",
            "output_code_raw": "17",
            "headphone_gain_code_raw": "9",
            "volume_step": "unknown",
            "volume_memory": "follow_output",
            "output_mode": "preamp",
            "enabled_inputs": "USB, OPT, BT",
            "enabled_outputs": "LO ALL, HPA BAL, LO BAL",
            "enabled_filters": "F-1, F-2, F-3, F-4, F-5, F-6, F-7, F-8",
            "enabled_peq_slots": "EQ1, EQ2, EQ3, EQ4, EQ5, EQ6, EQ7, EQ8, EQ9, EQ10",
            "enabled_crossfeed_presets": "C1, C2, S1, S2, S3, S4",
            "sampling_rate": "48.0",
            "peq_boost": "unknown",
        },
    )
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(is_on=2, is_mute=-1)
    )
    await advance(hass, freezer, 61)
    assert_states(
        hass, entities, {**EXPECTED_STATES, "power": "unknown", "mute": "unknown"}
    )
    simulation.configure = lambda gatt: setattr(gatt, "response", b"invalid")
    await advance(hass, freezer, 61)
    assert_states(hass, entities, dict.fromkeys(entities, "unavailable"))
    simulation.configure = lambda _: None
    await advance(hass, freezer, 61)
    assert_states(hass, entities, EXPECTED_STATES)
    with patch(
        "homeassistant.components.bluetooth.async_ble_device_from_address",
        return_value=None,
    ):
        await advance(hass, freezer, 61)
    assert_states(hass, entities, dict.fromkeys(entities, "unavailable"))
    await advance(hass, freezer, 61)
    assert_states(hass, entities, EXPECTED_STATES)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_initial_failure_retries(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    entry = create_entry(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert_entry_state(entry, ConfigEntryState.SETUP_RETRY)
    await advance(hass, freezer, 61)
    assert_entry_state(entry, ConfigEntryState.LOADED)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_inconsistent_entry_identity(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entry = MockConfigEntry(
        domain=DOMAIN, unique_id=SECOND, data={CONF_ADDRESS: ADDRESS}
    )
    entry.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert_entry_state(entry, ConfigEntryState.SETUP_ERROR)
    assert entry.error_reason_translation_key == "inconsistent_identity"
    assert not simulation.clients


async def test_independent_entries(hass: HomeAssistant, simulation: Simulation) -> None:
    advertise(hass)
    advertise(hass, SECOND)
    first = create_entry(hass)
    second = create_entry(hass, SECOND)
    assert await hass.config_entries.async_setup(first.entry_id)
    await hass.async_block_till_done()
    assert first.state is ConfigEntryState.LOADED
    assert second.state is ConfigEntryState.LOADED
    assert first.runtime_data is not second.runtime_data
    assert set(simulation.addresses) == {ADDRESS, SECOND}
    assert await hass.config_entries.async_unload(first.entry_id)
    assert second.state is ConfigEntryState.LOADED
    assert await hass.config_entries.async_unload(second.entry_id)


async def advance(
    hass: HomeAssistant,
    freezer: FrozenDateTimeFactory,
    seconds: int,
    *,
    source: str = "local",
) -> None:
    freezer.tick(timedelta(seconds=seconds))
    advertise(hass, source=source)
    async_fire_time_changed(hass)
    await hass.async_block_till_done(wait_background_tasks=True)


@pytest.mark.parametrize("seconds", [15, 30, 60])
async def test_polling_backoff_and_stale_status(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
    caplog: pytest.LogCaptureFixture,
    seconds: int,
) -> None:
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_control")
    advertise(hass)
    entry = create_entry(hass, options={CONF_POLLING_MODE: f"{seconds}_seconds"})
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    first = coordinator.data
    retrieved = coordinator.last_success
    assert retrieved is not None
    simulation.configure = lambda gatt: setattr(
        gatt.client.write_gatt_char,
        "side_effect",
        BleakError("private-backend-canary " + ADDRESS),
    )
    interval = seconds
    for count, delay in enumerate((60, 120, 240, 300, 300), start=1):
        await advance(hass, freezer, interval - 2)
        assert len(simulation.clients) == count
        await advance(hass, freezer, 3)
        assert len(simulation.clients) == count + 1
        assert not coordinator.last_update_success
        assert coordinator.data is first
        assert coordinator.last_success == retrieved
        assert isinstance(coordinator.last_exception, UpdateFailed)
        assert coordinator.last_exception.retry_after == delay
        interval = delay
    simulation.configure = lambda _: None
    await advance(hass, freezer, 301)
    assert coordinator.last_update_success
    assert coordinator.last_success is not None
    assert coordinator.last_success > retrieved
    assert len(simulation.clients) == 7
    await advance(hass, freezer, seconds + 1)
    assert len(simulation.clients) == 8
    assert await hass.config_entries.async_unload(entry.entry_id)
    await advance(hass, freezer, 301)
    assert len(simulation.clients) == 8
    coordinator_records = [
        record
        for record in caplog.records
        if record.name == "custom_components.topping_control.coordinator"
    ]
    assert (
        sum(
            "Error fetching TOPPING Control data:" in record.getMessage()
            for record in coordinator_records
        )
        == 1
    )
    assert (
        sum(
            "Fetching TOPPING Control data recovered" in record.getMessage()
            for record in coordinator_records
        )
        == 1
    )

    for record in coordinator_records:
        formatted = logging.Formatter().format(record)
        assert "private-backend-canary" not in formatted
        assert ADDRESS not in formatted


async def test_polling_preference(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    advertise(hass)
    entry = create_entry(hass, disable_polling=True)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await advance(hass, freezer, 301)
    assert len(simulation.clients) == 1
    await change_options(hass, entry, 15)
    assert len(simulation.clients) == 2
    await advance(hass, freezer, 301)
    assert len(simulation.clients) == 2
    await entry.runtime_data.async_request_refresh()
    assert len(simulation.clients) == 3
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_unload_during_transaction(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    first = coordinator.data
    entered = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def wait(*args: object, **kwargs: object) -> None:
            gatt.emit(WIRE_PARTS[0])
            entered.set()
            await asyncio.Future[None]()

        gatt.client.write_gatt_char.side_effect = wait

    simulation.configure = configure
    task = asyncio.create_task(coordinator.async_refresh())
    await reached(entered)
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert task.cancelled()
    assert coordinator.data is first
    simulation.clients[-1].assert_released()


async def test_shutdown(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    # Dispatch the registered stop handler without stopping the test instance.
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    await hass.async_block_till_done()
    await coordinator.async_refresh()
    assert len(simulation.clients) == 1
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_concurrent_shutdown_waits_for_cleanup(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    write_started = asyncio.Event()
    cleanup_started = asyncio.Event()
    release = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def write(*args: object, **kwargs: object) -> None:
            write_started.set()
            await asyncio.Future[None]()

        async def disconnect() -> None:
            cleanup_started.set()
            await release.wait()
            await gatt.disconnect()

        gatt.client.write_gatt_char.side_effect = write
        gatt.client.disconnect.side_effect = disconnect

    simulation.configure = configure
    refresh = asyncio.create_task(coordinator.async_refresh())
    await reached(write_started)
    stop = asyncio.create_task(coordinator.async_shutdown())
    await reached(cleanup_started)
    unload = asyncio.create_task(hass.config_entries.async_unload(entry.entry_id))
    await asyncio.sleep(0)
    assert not unload.done()
    release.set()
    await stop
    assert await unload
    assert refresh.cancelled()
    simulation.clients[-1].assert_released()


async def test_100_scheduled_polls(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    for count in range(1, 101):
        if count == 51:
            previous = coordinator.data
            simulation.configure = lambda gatt: setattr(
                gatt.client.write_gatt_char, "side_effect", BleakError("interrupted")
            )
            await advance(hass, freezer, 61)
            assert not coordinator.last_update_success
            assert coordinator.data is previous
            simulation.clients[-1].assert_released()
            simulation.configure = lambda _: None
        await advance(hass, freezer, 61)
        assert len(simulation.clients) == count + 1 + (count >= 51)
        assert coordinator.last_update_success
        assert coordinator.data.raw["volume"] == 100
        simulation.clients[-1].assert_released()
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_removal_retries_unresolved_connection(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    simulation.configure = lambda gatt: setattr(
        gatt.client.disconnect, "side_effect", BleakError("interrupted")
    )
    await coordinator.async_refresh()
    assert not coordinator.last_update_success
    gatt = simulation.clients[-1]
    assert gatt.client.is_connected
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert gatt.client.is_connected
    gatt.client.disconnect.side_effect = gatt.disconnect
    assert await hass.config_entries.async_remove(entry.entry_id) == {
        "require_restart": False
    }
    gatt.assert_released()


@pytest.mark.parametrize("source", ["local", "proxy"])
async def test_recorded_status_polling(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
    source: str,
) -> None:
    advertise(hass, source=source)
    simulation.configure = lambda gatt: setattr(gatt, "response", WIRE)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    snapshot = coordinator.data
    assert len(snapshot.raw) == 49
    entities = registered_entities(hass, entry)
    expected = {
        **EXPECTED_STATES,
        "volume": "-73.5",
        "volume_raw": "147",
        "volume_step": "0.5 dB",
    }
    assert_states(hass, entities, expected)

    def configure(gatt: SimulatedGatt) -> None:
        async def transmit(*args: object, **kwargs: object) -> None:
            gatt.emit(WIRE_PARTS[0])
            await gatt.disconnect()

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    await advance(hass, freezer, 61, source=source)
    assert not coordinator.last_update_success
    assert coordinator.data is snapshot
    assert_states(hass, entities, dict.fromkeys(entities, "unavailable"))
    simulation.configure = lambda gatt: setattr(gatt, "response", WIRE)
    await advance(hass, freezer, 61, source=source)
    assert coordinator.last_update_success
    assert_states(hass, entities, expected)
    assert len(simulation.clients) == 3
    for index, gatt in enumerate(simulation.clients):
        gatt.client.write_gatt_char.assert_awaited_once()
        gatt.assert_released(disconnected_early=index == 1)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_partial_status_timeout_preserves_snapshot(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    snapshot = coordinator.data
    simulation.configure = lambda gatt: setattr(gatt, "response", WIRE_PARTS[0])
    with patch.object(transport, "RESPONSE_TIMEOUT", 0.01):
        await coordinator.async_refresh()
    assert not coordinator.last_update_success
    assert coordinator.data is snapshot
    simulation.clients[-1].assert_released()
    simulation.configure = lambda gatt: setattr(gatt, "response", WIRE)
    await coordinator.async_refresh()
    assert coordinator.last_update_success
    assert coordinator.data.raw["volume"] == 147
    simulation.clients[-1].assert_released()
    assert await hass.config_entries.async_unload(entry.entry_id)


async def change_options(
    hass: HomeAssistant,
    entry: ConfigEntry,
    seconds: int,
    enabled: bool = True,
    connection_mode: str = CONNECTION_FRESH,
) -> None:
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    assert flow["type"] is FlowResultType.FORM
    result = await hass.config_entries.options.async_configure(
        flow["flow_id"],
        {
            CONF_POLLING_MODE: f"{seconds}_seconds",
            CONF_MONITORING_ENABLED: enabled,
            CONF_CONNECTION_MODE: connection_mode,
            CONF_CONTROL_ENABLED: False,
        },
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()


@pytest.mark.parametrize(
    ("before", "after"),
    [(15, 30), (15, 60), (30, 15), (30, 60), (60, 15), (60, 30)],
)
async def test_interval_changes(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
    before: int,
    after: int,
) -> None:
    advertise(hass)
    entry = create_entry(hass, options={CONF_POLLING_MODE: f"{before}_seconds"})
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = registered_entities(hass, entry)
    old: ToppingCoordinator = entry.runtime_data
    await change_options(hass, entry, after)
    assert entry.runtime_data is not old
    assert registered_entities(hass, entry) == entities
    assert len(simulation.clients) == 2
    await old.async_refresh()
    await advance(hass, freezer, after - 2)
    assert len(simulation.clients) == 2
    await advance(hass, freezer, 3)
    assert len(simulation.clients) == 3
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_pause_resume_and_persistence(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
) -> None:
    assert await async_setup_component(hass, "homeassistant", {})
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = registered_entities(hass, entry)
    assert entry.runtime_data.update_interval == timedelta(seconds=60)
    await change_options(hass, entry, 15, False)
    assert registered_entities(hass, entry) == entities
    assert_states(hass, entities, dict.fromkeys(entities, "unavailable"))
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert_states(hass, entities, dict.fromkeys(entities, "unavailable"))
    await hass.services.async_call(
        "homeassistant",
        "update_entity",
        {"entity_id": entities["volume_raw"]},
        blocking=True,
    )
    await entry.runtime_data.async_refresh()
    await advance(hass, freezer, 301)
    assert len(simulation.clients) == 1
    await change_options(hass, entry, 15)
    assert_states(hass, entities, EXPECTED_STATES)
    assert len(simulation.clients) == 2
    await advance(hass, freezer, 16)
    assert len(simulation.clients) == 3
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_unchanged_and_invalid_options(
    hass: HomeAssistant,
    simulation: Simulation,
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    old = entry.runtime_data
    await change_options(hass, entry, 60)
    assert entry.runtime_data is old
    assert not entry.options
    for invalid in (
        {CONF_POLLING_MODE: "5_seconds", CONF_MONITORING_ENABLED: True},
        {CONF_POLLING_MODE: "15_seconds", CONF_MONITORING_ENABLED: "invalid"},
    ):
        flow = await hass.config_entries.options.async_init(entry.entry_id)
        with pytest.raises(InvalidData):
            await hass.config_entries.options.async_configure(flow["flow_id"], invalid)
        hass.config_entries.options.async_abort(flow["flow_id"])
    assert entry.runtime_data is old
    assert len(simulation.clients) == 1
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("stage", ["connection", "response", "cleanup"])
@pytest.mark.parametrize("pause", [True, False])
async def test_options_during_communication(
    hass: HomeAssistant,
    simulation: Simulation,
    stage: str,
    pause: bool,
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    old: ToppingCoordinator = entry.runtime_data
    entered = asyncio.Event()
    release = asyncio.Event()

    async def hold(*args: object, **kwargs: object) -> None:
        entered.set()
        await release.wait()

    if stage == "connection":
        simulation.connect.side_effect = hold
    else:

        def configure(gatt: SimulatedGatt) -> None:
            if stage == "response":
                gatt.client.write_gatt_char.side_effect = hold
            else:

                async def disconnect() -> None:
                    await hold()
                    await gatt.disconnect()

                gatt.client.disconnect.side_effect = disconnect

        simulation.configure = configure
    refresh = asyncio.create_task(old.async_refresh())
    await reached(entered)
    # Requests received during active communication are discarded.
    await asyncio.gather(old.async_request_refresh(), old.async_refresh())
    simulation.connect.side_effect = simulation.establish
    simulation.configure = lambda _: None
    change = asyncio.create_task(change_options(hass, entry, 30, not pause))
    # Allow reload to reach cancellation before releasing a held cleanup.
    await wait_until(refresh.cancelling)
    release.set()
    await change
    assert refresh.cancelled()
    assert entry.runtime_data is not old
    if stage != "connection":
        simulation.clients[1].assert_released()
    assert len(simulation.clients) == (1 if stage == "connection" else 2) + (not pause)
    assert_states(
        hass,
        registered_entities(hass, entry),
        dict.fromkeys(EXPECTED_STATES, "unavailable") if pause else EXPECTED_STATES,
    )
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("seconds", [15, 30, 60])
async def test_slow_transaction_completion_schedule(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
    seconds: int,
) -> None:
    advertise(hass)
    entry = create_entry(hass, options={CONF_POLLING_MODE: f"{seconds}_seconds"})
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator: ToppingCoordinator = entry.runtime_data
    entered = asyncio.Event()
    release = asyncio.Event()

    async def connect(*args: Any, **kwargs: Any) -> Any:
        entered.set()
        await release.wait()
        return await simulation.establish(*args, **kwargs)

    simulation.connect.side_effect = connect
    freezer.tick(timedelta(seconds=seconds + 1))
    advertise(hass)
    async_fire_time_changed(hass)
    await reached(entered)
    # Advance only the simulated clock while keeping the transaction in flight.
    freezer.tick(timedelta(seconds=10))
    async_fire_time_changed(hass)
    await asyncio.gather(*(coordinator.async_request_refresh() for _ in range(5)))
    assert simulation.connect.await_count == 2
    simulation.connect.side_effect = simulation.establish
    release.set()
    await hass.async_block_till_done(wait_background_tasks=True)
    await advance(hass, freezer, seconds - 2)
    assert len(simulation.clients) == 2
    await advance(hass, freezer, 3)
    assert len(simulation.clients) == 3
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_offline_resume(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    advertise(hass)
    entry = create_entry(hass, options={CONF_MONITORING_ENABLED: False})
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = registered_entities(hass, entry)
    assert not simulation.clients
    with patch(
        "homeassistant.components.bluetooth.async_ble_device_from_address",
        return_value=None,
    ):
        await change_options(hass, entry, 15)
        assert_entry_state(entry, ConfigEntryState.SETUP_RETRY)
        assert not simulation.clients
        assert_states(hass, entities, dict.fromkeys(entities, "unavailable"))
    await advance(hass, freezer, 61)
    assert_entry_state(entry, ConfigEntryState.LOADED)
    assert_states(hass, entities, EXPECTED_STATES)
    assert len(simulation.clients) == 1
    await advance(hass, freezer, 16)
    assert len(simulation.clients) == 2
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_pause_retains_unresolved_cleanup(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    simulation.configure = lambda gatt: setattr(
        gatt.client.disconnect, "side_effect", BleakError("interrupted")
    )
    await entry.runtime_data.async_refresh()
    gatt = simulation.clients[-1]
    assert gatt.client.is_connected
    await change_options(hass, entry, 15, False)
    assert gatt.client.is_connected
    assert_states(
        hass,
        registered_entities(hass, entry),
        dict.fromkeys(EXPECTED_STATES, "unavailable"),
    )
    await advance(hass, freezer, 301)
    assert len(simulation.clients) == 2
    await change_options(hass, entry, 15)
    assert_entry_state(entry, ConfigEntryState.SETUP_RETRY)
    assert len(simulation.clients) == 2
    gatt.client.disconnect.side_effect = gatt.disconnect
    simulation.configure = lambda _: None
    await advance(hass, freezer, 61)
    gatt.assert_released()
    assert_entry_state(entry, ConfigEntryState.LOADED)
    assert len(simulation.clients) == 3
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_rapid_options_changes(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = registered_entities(hass, entry)
    entered = asyncio.Event()
    release = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def disconnect() -> None:
            entered.set()
            await release.wait()
            await gatt.disconnect()

        gatt.client.disconnect.side_effect = disconnect

    simulation.configure = configure
    refresh = asyncio.create_task(entry.runtime_data.async_refresh())
    await reached(entered)
    first = asyncio.create_task(change_options(hass, entry, 15, False))
    await settle()
    assert refresh.cancelling()
    second = asyncio.create_task(change_options(hass, entry, 30))
    await settle()
    assert entry.options.get(CONF_POLLING_MODE) == "30_seconds"
    assert len(simulation.clients) == 2
    simulation.configure = lambda _: None
    release.set()
    await asyncio.gather(first, second)
    assert refresh.cancelled()
    assert entry.runtime_data.update_interval == timedelta(seconds=30)
    assert registered_entities(hass, entry) == entities
    assert_states(hass, entities, EXPECTED_STATES)
    for client in simulation.clients:
        client.assert_released()
    count = len(simulation.clients)
    await advance(hass, freezer, 28)
    assert len(simulation.clients) == count
    await advance(hass, freezer, 3)
    assert len(simulation.clients) == count + 1
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_failed_platform_unload_stops_monitoring(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    advertise(hass)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = registered_entities(hass, entry)
    with patch.object(
        hass.config_entries, "async_unload_platforms", return_value=False
    ):
        assert not await async_unload_entry(hass, entry)
    assert_states(hass, entities, dict.fromkeys(entities, "unavailable"))
    await entry.runtime_data.async_request_refresh()
    await advance(hass, freezer, 301)
    assert len(simulation.clients) == 1
    assert await hass.config_entries.async_unload(entry.entry_id)
