"""Exercise the coordinator and entry lifecycle through Home Assistant."""

import asyncio
import logging
from datetime import timedelta
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import CONF_ADDRESS, EVENT_HOMEASSISTANT_STOP
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry, entity_registry
from homeassistant.helpers.update_coordinator import UpdateFailed
from homeassistant.setup import async_setup_component
from pytest_homeassistant.common import (  # type: ignore[import-untyped]
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.topping_ble import transport
from custom_components.topping_ble.const import DOMAIN
from custom_components.topping_ble.coordinator import ToppingCoordinator

from .conftest import (
    ADDRESS,
    SECOND,
    WIRE,
    WIRE_PARTS,
    SimulatedGatt,
    Simulation,
    advertise,
)
from .test_transport import status_frame

EXPECTED_STATES = {
    "power": "on",
    "mute": "off",
    "volume_raw": "100",
    "input": "USB",
    "input_code_raw": "0",
    "output_code_raw": "4",
    "headphone_gain_code_raw": "0",
}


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
    assert len(entities) == 7
    assert all(entity.device_id == device.id for entity in entities)
    return {
        entity.unique_id.removeprefix(f"{entry.unique_id}_"): entity.entity_id
        for entity in entities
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


def create_entry(
    hass: HomeAssistant, address: str = ADDRESS, *, disable_polling: bool = False
) -> MockConfigEntry:
    entry = MockConfigEntry(
        domain=DOMAIN,
        unique_id=address,
        data={CONF_ADDRESS: address},
        pref_disable_polling=disable_polling,
    )
    entry.add_to_hass(hass)
    return entry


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
            is_on=0, is_mute=1, volume=0, input_type=17, output_type=0, headphone_gain=9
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
            "volume_raw": "0",
            "input": "unknown",
            "input_code_raw": "17",
            "output_code_raw": "0",
            "headphone_gain_code_raw": "9",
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


async def test_polling_backoff_and_stale_status(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_ble")
    advertise(hass)
    entry = create_entry(hass)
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
    interval = 60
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
    await advance(hass, freezer, 61)
    assert len(simulation.clients) == 8
    assert await hass.config_entries.async_unload(entry.entry_id)
    await advance(hass, freezer, 301)
    assert len(simulation.clients) == 8
    coordinator_records = [
        record
        for record in caplog.records
        if record.name == "custom_components.topping_ble.coordinator"
    ]
    assert (
        sum(
            "Error fetching TOPPING BLE data:" in record.getMessage()
            for record in coordinator_records
        )
        == 1
    )
    assert (
        sum(
            "Fetching TOPPING BLE data recovered" in record.getMessage()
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
    await entered.wait()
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
    await write_started.wait()
    stop = asyncio.create_task(coordinator.async_shutdown())
    await cleanup_started.wait()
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
    expected = {**EXPECTED_STATES, "volume_raw": "147"}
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
