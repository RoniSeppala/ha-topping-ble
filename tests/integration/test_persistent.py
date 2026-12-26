"""Exercise persistent GATT monitoring through the Home Assistant lifecycle."""

import asyncio
import logging
from datetime import timedelta
from typing import Any
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from pytest_homeassistant.common import async_fire_time_changed_exact  # type: ignore[import-untyped]

from custom_components.topping_control import persistent, transport
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    CONF_POLLING_MODE,
    CONNECTION_PERSISTENT,
)
from custom_components.topping_control.protocol import StatusEvent

from .conftest import (
    ADDRESS,
    FRAME,
    METER,
    UNSOLICITED,
    WIRE,
    WIRE_PARTS,
    SimulatedGatt,
    Simulation,
    advertise,
    create_entry,
    decode_request,
    entity_ids,
    event_frame,
    invalid_errmsg_frame,
    reached,
    settle,
    status_frame,
    wait_until,
    with_session,
)
from .test_lifecycle import (
    EXPECTED_STATES,
    assert_states,
    change_options,
    registered_entities,
)

pytestmark = pytest.mark.usefixtures("code_sensors_enabled")


def configure(gatt: SimulatedGatt) -> None:
    gatt.persistent = True
    gatt.pre_request = UNSOLICITED


async def setup_persistent(
    hass: HomeAssistant, simulation: Simulation, *, disable_polling: bool = False
) -> ConfigEntry:
    advertise(hass, source="proxy")
    simulation.configure = configure
    entry = create_entry(
        hass,
        disable_polling=disable_polling,
        options={
            CONF_CONNECTION_MODE: CONNECTION_PERSISTENT,
            CONF_POLLING_MODE: "15_seconds",
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.LOADED
    assert entry.runtime_data.last_update_success
    assert simulation.clients[-1].client.is_connected
    return entry


async def press(hass: HomeAssistant, entity_id: str) -> None:
    await hass.services.async_call(
        "button", "press", {"entity_id": entity_id}, blocking=True
    )


async def test_persistent_session_endurance(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = configure
    events: list[StatusEvent] = []
    session = transport.PersistentSession(events.append, lambda: None)
    async with transport.async_persistent_session(hass, ADDRESS, session):
        client = simulation.clients[0]
        client.response = WIRE
        for _ in range(300):
            assert (await session.read_status()).raw["device_name"] == "DX5 II"
            client.emit(event_frame(258, volume=151) + UNSOLICITED)
        assert len(events) == 300
        assert events[-1] == StatusEvent("volume", 151)
        assert client.client.write_gatt_char.await_count == 300
        with pytest.raises(transport.CommunicationError, match="active_transaction"):
            await transport.async_get_status(hass, ADDRESS)
    client.assert_released()
    assert len(simulation.clients) == 1


async def test_push_updates_and_output_reconciliation(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        entities = registered_entities(hass, entry)
        client = simulation.clients[0]
        client.emit(event_frame(258, volume=151))
        client.emit(event_frame(260, is_mute=True))
        client.emit(event_frame(262, input_type=3))
        client.emit(event_frame(354, headphone_gain=1))
        with patch.object(
            entry.runtime_data,
            "async_update_listeners",
            wraps=entry.runtime_data.async_update_listeners,
        ) as publish:
            client.emit(event_frame(258, volume=151))
            publish.assert_not_called()
        expected = {
            **EXPECTED_STATES,
            "volume_raw": "151",
            "mute": "on",
            "input": "BT",
            "input_code_raw": "3",
            "headphone_gain": "high",
            "headphone_gain_code_raw": "1",
        }
        assert_states(hass, entities, expected)
        assert client.client.write_gatt_char.await_count == 1
        client.response = status_frame(
            volume=80, output_type=6, is_mute=1, input_type=3, headphone_gain=1
        )
        client.emit(
            event_frame(258, volume=80)
            + event_frame(330, peq_index=7)
            + event_frame(264, output_type=6)
        )
        client.emit(event_frame(258, volume=80))
        assert_states(hass, entities, expected)
        await wait_until(lambda: entry.runtime_data.data.raw["output_type"] == 6)
        assert_states(
            hass,
            entities,
            {
                **expected,
                "output": "LO BAL",
                "output_code_raw": "6",
                "volume_raw": "80",
            },
        )
        assert client.client.write_gatt_char.await_count == 2
        assert len(simulation.clients) == 1
        assert await hass.config_entries.async_unload(entry.entry_id)
        client.assert_released()


async def test_output_change_during_status_request(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        client = simulation.clients[0]
        coordinator = entry.runtime_data
        entered = asyncio.Event()
        release = asyncio.Event()
        second_entered = asyncio.Event()
        second_release = asyncio.Event()

        async def reconcile(*args: object, **kwargs: object) -> None:
            second_entered.set()
            await second_release.wait()
            client.emit_status(client.response)

        async def transmit(*args: object, **kwargs: object) -> None:
            entered.set()
            await release.wait()
            client.emit_status(status_frame(volume=80, output_type=6, is_mute=0))
            client.client.write_gatt_char.side_effect = reconcile

        client.client.write_gatt_char.side_effect = transmit
        await coordinator.async_request_refresh()
        await reached(entered)
        client.emit(event_frame(264, output_type=6))
        client.emit(event_frame(258, volume=80))
        client.emit(event_frame(260, is_mute=True))
        assert coordinator.data.raw["volume"] == 100
        assert coordinator.data.raw["output_type"] == 4
        assert coordinator.data.raw["is_mute"] == 1
        client.response = status_frame(volume=80, output_type=6, is_mute=1)
        release.set()
        await reached(second_entered)
        assert coordinator.data.raw["volume"] == 100
        assert coordinator.data.raw["output_type"] == 4
        assert coordinator.data.raw["is_mute"] == 1
        second_release.set()
        await wait_until(lambda: coordinator.data.raw["output_type"] == 6)
        assert coordinator.data.raw["volume"] == 80
        assert client.client.write_gatt_char.await_count == 3
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_power_events_and_reconciliation(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        coordinator = entry.runtime_data
        entities = registered_entities(hass, entry)
        client = simulation.clients[0]
        for power, volume, count in ((False, 80, 2), (True, 151, 3)):
            client.response = status_frame(is_on=int(power), volume=volume)
            event = event_frame(256, is_on=power)
            client.emit(event)
            assert coordinator.data.raw["is_on"] == int(power)
            state = hass.states.get(entities["power"])
            assert state is not None
            assert state.state == ("on" if power else "off")
            assert client.client.write_gatt_char.await_count == count - 1
            with patch.object(
                coordinator,
                "async_update_listeners",
                wraps=coordinator.async_update_listeners,
            ) as publish:
                client.emit(event)
                publish.assert_not_called()
            await wait_until(
                lambda: coordinator.data.raw["volume"] == volume  # noqa: B023 - ends within this iteration.
            )
            client.emit(event)
            await asyncio.sleep(0.05)
            assert client.client.write_gatt_char.await_count == count
        assert len(simulation.clients) == 1
        assert await hass.config_entries.async_unload(entry.entry_id)
        client.assert_released()


async def test_standby_lifecycle(hass: HomeAssistant, simulation: Simulation) -> None:
    entry = await setup_persistent(hass, simulation, disable_polling=True)
    entities = registered_entities(hass, entry)
    first = simulation.clients[0]
    first.emit(event_frame(256, is_on=False))
    assert_states(hass, entities, {**EXPECTED_STATES, "power": "off"})
    await change_options(hass, entry, 15, False, CONNECTION_PERSISTENT)
    first.assert_released()
    first.emit(event_frame(256, is_on=True))
    assert_states(hass, entities, dict.fromkeys(EXPECTED_STATES, "unavailable"))
    assert len(simulation.clients) == 1

    def standby(gatt: SimulatedGatt) -> None:
        configure(gatt)
        gatt.response = status_frame(is_on=0)
        assert all(not old.client.is_connected for old in simulation.clients[:-1])

    simulation.configure = standby
    await change_options(hass, entry, 30, True, CONNECTION_PERSISTENT)
    second = simulation.clients[-1]
    assert_states(hass, entities, {**EXPECTED_STATES, "power": "off"})
    assert await hass.config_entries.async_reload(entry.entry_id)
    second.assert_released()
    third = simulation.clients[-1]
    assert_states(hass, entities, {**EXPECTED_STATES, "power": "off"})

    def fresh_standby(gatt: SimulatedGatt) -> None:
        gatt.response = status_frame(is_on=0)
        assert all(not old.client.is_connected for old in simulation.clients[:-1])

    simulation.configure = fresh_standby
    await change_options(hass, entry, 30)
    third.assert_released()
    simulation.clients[-1].assert_released()
    assert_states(hass, entities, {**EXPECTED_STATES, "power": "off"})
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("silent", [False, True])
async def test_standby_connection_failure_recovery(
    hass: HomeAssistant, simulation: Simulation, silent: bool
) -> None:
    with (
        patch.multiple(persistent, MIN_REQUEST_INTERVAL=0.01, BACKOFF=(0.05,)),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.03),
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        entities = registered_entities(hass, entry)
        first = simulation.clients[0]
        first.response = b"" if silent else status_frame(is_on=0)
        first.emit(event_frame(256, is_on=False))
        assert_states(hass, entities, {**EXPECTED_STATES, "power": "off"})
        if not silent:
            await first.disconnect()
        await wait_until(lambda: not entry.runtime_data.last_update_success)
        assert_states(hass, entities, dict.fromkeys(EXPECTED_STATES, "unavailable"))
        await wait_until(lambda: entry.runtime_data.last_update_success)
        first.assert_released(disconnected_early=not silent)
        assert len(simulation.clients) == 2
        assert_states(hass, entities, EXPECTED_STATES)
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("power", [False, True])
async def test_power_event_during_status_request(
    hass: HomeAssistant, simulation: Simulation, power: bool
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        coordinator = entry.runtime_data
        client = simulation.clients[0]
        if power:
            client.response = status_frame(is_on=0, volume=80)
            client.emit(event_frame(256, is_on=False))
            await wait_until(lambda: coordinator.data.raw["volume"] == 80)
        entered = asyncio.Event()
        release = asyncio.Event()
        second_entered = asyncio.Event()
        second_release = asyncio.Event()

        async def reconcile(*args: object, **kwargs: object) -> None:
            second_entered.set()
            await second_release.wait()
            client.emit_status(status_frame(is_on=int(power), volume=151))

        async def transmit(*args: object, **kwargs: object) -> None:
            entered.set()
            await release.wait()
            client.emit_status(status_frame(is_on=int(not power)))
            client.client.write_gatt_char.side_effect = reconcile

        client.client.write_gatt_char.side_effect = transmit
        await coordinator.async_request_refresh()
        await reached(entered)
        client.emit(event_frame(256, is_on=power))
        assert coordinator.data.raw["is_on"] == int(power)
        release.set()
        await reached(second_entered)
        assert coordinator.data.raw["is_on"] == int(power)
        second_release.set()
        await wait_until(lambda: coordinator.data.raw["volume"] == 151)
        assert coordinator.data.raw["is_on"] == int(power)
        assert len(simulation.clients) == 1
        assert await hass.config_entries.async_unload(entry.entry_id)
        client.assert_released()


@pytest.mark.parametrize(
    "bad",
    [
        FRAME,
        b"bad!!!",
        event_frame(260, is_mute=1),
        event_frame(264, output_type=True),
        event_frame(256, is_on=0),
    ],
)
async def test_invalid_unsolicited_data_reconnects(
    hass: HomeAssistant, simulation: Simulation, bad: bytes
) -> None:
    with patch.object(persistent, "BACKOFF", (0.03, 0.06)):
        entry = await setup_persistent(hass, simulation)
        client = simulation.clients[0]
        client.emit(bad)
        assert not entry.runtime_data.last_update_success
        await wait_until(
            lambda: (
                len(simulation.clients) == 2 and entry.runtime_data.last_update_success
            )
        )
        client.assert_released()
        client.emit(event_frame(258, volume=999))
        assert entry.runtime_data.data.raw["volume"] == 100
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_pre_request_status_rejected(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def pre_request(gatt: SimulatedGatt) -> None:
        configure(gatt)
        gatt.pre_request = FRAME

    simulation.configure = pre_request
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: CONNECTION_PERSISTENT})
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    simulation.clients[0].client.write_gatt_char.assert_not_called()
    simulation.clients[0].assert_released()


async def test_manual_buttons_and_mode_release(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    entry = await setup_persistent(hass, simulation)
    ids = entity_ids(hass, entry)
    buttons = {key: ids[key] for key in ("retrieve_status", "reconnect")}
    client = simulation.clients[0]
    assert hass.states.get(buttons["retrieve_status"]).state == "unavailable"  # type: ignore[union-attr]
    assert hass.states.get(buttons["reconnect"]).state != "unavailable"  # type: ignore[union-attr]
    await press(hass, buttons["reconnect"])
    await wait_until(
        lambda: len(simulation.clients) == 2 and entry.runtime_data.last_update_success
    )
    client.assert_released()
    new = simulation.clients[-1]
    await change_options(hass, entry, 15, False, CONNECTION_PERSISTENT)
    new.assert_released()
    for button in buttons.values():
        assert hass.states.get(button).state == "unavailable"  # type: ignore[union-attr]
    assert len(simulation.clients) == 2
    simulation.configure = lambda _: None
    await change_options(hass, entry, 15)
    assert entity_ids(hass, entry) == ids
    assert hass.states.get(buttons["reconnect"]).state == "unavailable"  # type: ignore[union-attr]
    assert hass.states.get(buttons["retrieve_status"]).state != "unavailable"  # type: ignore[union-attr]
    await press(hass, buttons["retrieve_status"])
    assert len(simulation.clients) == 4
    simulation.clients[-1].assert_released()
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_disconnect_backoff_and_manual_expedite(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.object(persistent, "BACKOFF", (0.05, 0.3, 0.5)):
        entry = await setup_persistent(hass, simulation)
        client = simulation.clients[0]
        simulation.connect.side_effect = BleakError("unreachable")
        await client.disconnect()
        assert not entry.runtime_data.last_update_success
        await wait_until(lambda: simulation.connect.await_count == 2)
        await settle()
        buttons = entity_ids(hass, entry)
        await press(hass, buttons["reconnect"])
        await wait_until(lambda: simulation.connect.await_count == 3)
        await press(hass, buttons["reconnect"])
        await asyncio.sleep(0.04)
        assert simulation.connect.await_count == 3
        simulation.connect.side_effect = simulation.establish
        await wait_until(lambda: entry.runtime_data.last_update_success)
        assert len(simulation.clients) == 2
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_lost_and_recovered_connections_are_logged_once(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO, logger="custom_components.topping_control")

    def logged() -> list[str]:
        return [
            record.getMessage()
            for record in caplog.records
            if record.name.startswith("custom_components.topping_control")
        ]

    lost = (
        "TOPPING Control is unavailable: Bluetooth session ended (session/disconnected)"
    )
    recovered = "Fetching TOPPING Control data recovered"
    with patch.object(persistent, "BACKOFF", (0.01,)):
        entry = await setup_persistent(hass, simulation)
        assert logged() == []
        for count in (1, 2):
            simulation.connect.side_effect = BleakError("unreachable")
            simulation.connect.reset_mock()
            await simulation.clients[-1].client.disconnect()
            await wait_until(lambda: simulation.connect.await_count >= 3)
            assert logged() == [lost, recovered] * (count - 1) + [lost]
            simulation.connect.side_effect = simulation.establish
            await wait_until(lambda: entry.runtime_data.last_update_success)
            assert logged() == [lost, recovered] * count
        # Stopping on purpose is not a lost connection.
        assert await hass.config_entries.async_unload(entry.entry_id)
        assert logged() == [lost, recovered] * 2


@pytest.mark.parametrize("seconds", [15, 30, 60])
async def test_periodic_reconciliation_with_push_traffic(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
    seconds: int,
) -> None:
    advertise(hass)
    simulation.configure = configure
    entry = create_entry(
        hass,
        options={
            CONF_CONNECTION_MODE: CONNECTION_PERSISTENT,
            CONF_POLLING_MODE: f"{seconds}_seconds",
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    client = simulation.clients[0]
    await settle()
    for index in range(seconds - 1):
        freezer.tick(timedelta(seconds=1))
        async_fire_time_changed_exact(hass)
        client.emit(event_frame(258, volume=101 + index))
        await settle()
        assert client.client.write_gatt_char.await_count == 1
    freezer.tick(timedelta(seconds=1))
    async_fire_time_changed_exact(hass)
    await settle()
    assert client.client.write_gatt_char.await_count == 2
    assert entry.runtime_data.data.raw["volume"] == 100
    assert len(simulation.clients) == 1
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_disabled_system_polling_allows_events_and_native_refresh(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    entry = await setup_persistent(hass, simulation, disable_polling=True)
    await settle()
    client = simulation.clients[0]
    freezer.tick(timedelta(seconds=60))
    async_fire_time_changed_exact(hass)
    client.emit(event_frame(258, volume=151))
    await settle()
    assert client.client.write_gatt_char.await_count == 1
    assert entry.runtime_data.data.raw["volume"] == 151
    await entry.runtime_data.async_request_refresh()
    await settle()
    assert client.client.write_gatt_char.await_count == 2
    hass.config_entries.async_update_entry(entry, pref_disable_polling=False)
    freezer.tick(timedelta(seconds=15))
    async_fire_time_changed_exact(hass)
    await settle()
    assert client.client.write_gatt_char.await_count == 3
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_reconnect_backoff_sequence_and_stability(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    entry = await setup_persistent(hass, simulation, disable_polling=True)
    simulation.connect.side_effect = BleakError("unreachable")
    await simulation.clients[0].disconnect()
    await settle()
    for attempt, delay in enumerate((5, 15, 30, 60, 120, 300, 300), 1):
        freezer.tick(timedelta(seconds=delay - 1))
        async_fire_time_changed_exact(hass)
        advertise(hass)
        await settle()
        assert simulation.connect.await_count == attempt
        freezer.tick(timedelta(seconds=1))
        async_fire_time_changed_exact(hass)
        await settle()
        assert simulation.connect.await_count == attempt + 1
    simulation.connect.side_effect = simulation.establish
    freezer.tick(timedelta(seconds=300))
    async_fire_time_changed_exact(hass)
    advertise(hass)
    await settle()
    assert entry.runtime_data.last_update_success
    # A connection which flaps before 60 seconds keeps the accumulated backoff.
    await simulation.clients[-1].disconnect()
    await settle()
    count = simulation.connect.await_count
    freezer.tick(timedelta(seconds=299))
    async_fire_time_changed_exact(hass)
    advertise(hass)
    await settle()
    assert simulation.connect.await_count == count
    freezer.tick(timedelta(seconds=1))
    async_fire_time_changed_exact(hass)
    await settle()
    assert simulation.connect.await_count == count + 1
    assert entry.runtime_data.last_update_success
    freezer.tick(timedelta(seconds=60))
    async_fire_time_changed_exact(hass)
    advertise(hass)
    await settle()
    await simulation.clients[-1].disconnect()
    await settle()
    freezer.tick(timedelta(seconds=4))
    async_fire_time_changed_exact(hass)
    await settle()
    assert simulation.connect.await_count == count + 1
    freezer.tick(timedelta(seconds=1))
    async_fire_time_changed_exact(hass)
    await settle()
    assert simulation.connect.await_count == count + 2
    assert entry.runtime_data.last_update_success
    assert await hass.config_entries.async_unload(entry.entry_id)


def internal_error() -> Any:
    """Make every status request fail in a way that no code expects."""
    return patch.object(
        transport.PersistentSession, "read_status", side_effect=RuntimeError("internal")
    )


def logged_internal_errors(caplog: pytest.LogCaptureFixture) -> int:
    """Count the logged internal errors, each of which needs its traceback."""
    records = [
        record
        for record in caplog.records
        if record.name == persistent.__name__ and record.levelno == logging.ERROR
    ]
    for record in records:
        assert record.exc_info is not None
        assert isinstance(record.exc_info[1], RuntimeError)
        assert record.exc_info[2] is not None
    return len(records)


async def test_internal_error_recovers_without_reload(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    with patch.multiple(persistent, BACKOFF=(0.05,), MIN_REQUEST_INTERVAL=0):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        entities = registered_entities(hass, entry)
        with internal_error():
            await entry.runtime_data.async_request_refresh()
            await wait_until(lambda: not entry.runtime_data.last_update_success)
        assert_states(hass, entities, dict.fromkeys(EXPECTED_STATES, "unavailable"))
        await wait_until(lambda: entry.runtime_data.last_update_success)
        assert_states(hass, entities, EXPECTED_STATES)
        assert entry.state is ConfigEntryState.LOADED
        assert logged_internal_errors(caplog) == 1
        first, second = simulation.clients
        first.assert_released()
        # The new session also receives events.
        second.emit(event_frame(258, volume=151))
        assert entry.runtime_data.data.raw["volume"] == 151
        assert await hass.config_entries.async_unload(entry.entry_id)
        second.assert_released()


async def test_repeated_internal_errors_grow_the_delay(
    hass: HomeAssistant,
    simulation: Simulation,
    freezer: FrozenDateTimeFactory,
    caplog: pytest.LogCaptureFixture,
) -> None:
    entry = await setup_persistent(hass, simulation, disable_polling=True)
    freezer.tick(timedelta(seconds=persistent.MIN_REQUEST_INTERVAL))
    async_fire_time_changed_exact(hass)
    with internal_error():
        await entry.runtime_data.async_request_refresh()
        await settle()
        for attempt, delay in enumerate((5, 15, 30, 60, 120, 300, 300), 1):
            assert not entry.runtime_data.last_update_success
            assert logged_internal_errors(caplog) == attempt
            simulation.clients[-1].assert_released()
            freezer.tick(timedelta(seconds=delay - 1))
            async_fire_time_changed_exact(hass)
            advertise(hass)
            await settle()
            assert simulation.connect.await_count == attempt
            freezer.tick(timedelta(seconds=1))
            async_fire_time_changed_exact(hass)
            await settle()
            assert simulation.connect.await_count == attempt + 1
    freezer.tick(timedelta(seconds=300))
    async_fire_time_changed_exact(hass)
    advertise(hass)
    await settle()
    assert entry.runtime_data.last_update_success
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_internal_error_during_control_never_repeats_it(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    submitted = asyncio.Event()

    def unanswered_control(gatt: SimulatedGatt) -> None:
        configure(gatt)
        gatt.control = True
        # Control needs these settings, which the older recorded status lacks.
        gatt.response = status_frame(step=0, trigger_out=0, remote_mute=0)

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            if decode_request(payload)["cmd"] == 278:
                await gatt.transmit(characteristic, payload, response=response)
            else:
                submitted.set()

        gatt.client.write_gatt_char.side_effect = transmit

    advertise(hass)
    simulation.configure = unanswered_control
    with patch.multiple(persistent, BACKOFF=(0.05,), MIN_REQUEST_INTERVAL=0):
        entry = create_entry(
            hass,
            disable_polling=True,
            options={
                CONF_CONNECTION_MODE: CONNECTION_PERSISTENT,
                CONF_CONTROL_ENABLED: True,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        coordinator = entry.runtime_data
        first = simulation.clients[0]
        first.expected_setters.append((260, 1))
        control = asyncio.create_task(coordinator.async_set_mute(1))
        await reached(submitted)
        # The monitoring loop fails while the control waits for its reply.
        with patch.object(
            persistent.PersistentMonitor,
            "_retrieve",
            side_effect=RuntimeError("internal"),
        ):
            coordinator._persistent_monitor.request_refresh()
            async with asyncio.timeout(3):
                with pytest.raises(HomeAssistantError, match="monitor_ended"):
                    await control
        assert not coordinator.last_update_success
        await wait_until(lambda: coordinator.last_update_success)
        await settle()
        assert logged_internal_errors(caplog) == 1
        first.assert_released()
        assert [gatt.commands.count(260) for gatt in simulation.clients] == [1, 0]
        assert coordinator.data.raw["is_mute"] == 0
        assert coordinator.control_available
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_reconnect_during_the_wait_after_an_internal_error(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(persistent, BACKOFF=(60,), MIN_REQUEST_INTERVAL=0):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        with internal_error():
            await entry.runtime_data.async_request_refresh()
            await wait_until(
                lambda: entry.runtime_data._persistent_monitor._retry_waiting
            )
        await settle()
        assert simulation.connect.await_count == 1
        await press(hass, entity_ids(hass, entry)["reconnect"])
        await wait_until(lambda: entry.runtime_data.last_update_success)
        assert simulation.connect.await_count == 2
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("reload", [False, True])
async def test_unload_during_the_wait_after_an_internal_error(
    hass: HomeAssistant, simulation: Simulation, reload: bool
) -> None:
    with patch.multiple(persistent, BACKOFF=(60,), MIN_REQUEST_INTERVAL=0):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        monitor = entry.runtime_data._persistent_monitor
        with internal_error():
            await entry.runtime_data.async_request_refresh()
            await wait_until(lambda: monitor._retry_waiting)
        async with asyncio.timeout(3):
            if reload:
                assert await hass.config_entries.async_reload(entry.entry_id)
                assert entry.runtime_data.last_update_success
            assert await hass.config_entries.async_unload(entry.entry_id)
        assert monitor._task.cancelled()
        assert simulation.connect.await_count == 1 + reload
        for client in simulation.clients:
            client.assert_released()


async def test_internal_error_while_reconnecting_still_waits(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    async def fail_when_lost(session: transport.PersistentSession) -> None:
        await session.lost
        raise RuntimeError("internal")

    with patch.multiple(persistent, BACKOFF=(60,), MIN_REQUEST_INTERVAL=0):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        monitor = entry.runtime_data._persistent_monitor
        with patch.object(monitor, "_retrieve", side_effect=fail_when_lost) as hold:
            await entry.runtime_data.async_request_refresh()
            await wait_until(lambda: hold.await_count)
            await press(hass, entity_ids(hass, entry)["reconnect"])
            await wait_until(lambda: monitor._retry_waiting)
            await settle()
        # Reconnect normally connects at once, which could repeat the error forever.
        assert simulation.connect.await_count == 1
        assert await hass.config_entries.async_unload(entry.entry_id)
        simulation.clients[0].assert_released()


async def test_internal_error_while_unloading_does_not_wait(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    async def fail_when_cancelled(*args: object) -> None:
        try:
            await asyncio.Event().wait()
        except asyncio.CancelledError:
            raise RuntimeError("internal") from None

    with patch.multiple(persistent, BACKOFF=(60,), MIN_REQUEST_INTERVAL=0):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        monitor = entry.runtime_data._persistent_monitor
        with patch.object(
            monitor, "_retrieve", side_effect=fail_when_cancelled
        ) as hold:
            await entry.runtime_data.async_request_refresh()
            await wait_until(lambda: hold.await_count)
            async with asyncio.timeout(3):
                assert await hass.config_entries.async_unload(entry.entry_id)
        assert monitor._task.done()
        assert logged_internal_errors(caplog) == 1
        assert simulation.connect.await_count == 1
        simulation.clients[0].assert_released()


async def test_internal_error_during_the_first_connection_fails_the_setup(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    advertise(hass)
    simulation.configure = configure
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: CONNECTION_PERSISTENT})
    with internal_error():
        assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    assert entry.reason == "Persistent monitoring failed (session/internal_failure)"
    assert logged_internal_errors(caplog) == 1
    assert simulation.connect.await_count == 1
    simulation.clients[0].assert_released()
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("fault", ["silent", "duplicate", "partial", "errmsg"])
async def test_invalid_or_missing_status_recovery(
    hass: HomeAssistant, simulation: Simulation, fault: str
) -> None:
    with (
        patch.multiple(persistent, MIN_REQUEST_INTERVAL=0.01, BACKOFF=(0.03,)),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.03),
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        client = simulation.clients[0]
        if fault == "partial":
            client.emit(WIRE_PARTS[0])
        else:
            client.response = {
                "silent": b"",
                "duplicate": FRAME + FRAME,
                "errmsg": invalid_errmsg_frame({"errmsg": "error"}),
            }[fault]
            await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: not entry.runtime_data.last_update_success)
        await wait_until(
            lambda: (
                len(simulation.clients) == 2 and entry.runtime_data.last_update_success
            )
        )
        client.assert_released()
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_partial_deadline_restarts_for_new_message(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = configure
    session = transport.PersistentSession(lambda event: None, lambda: None)
    async with transport.async_persistent_session(hass, ADDRESS, session):
        client = simulation.clients[0]
        client.emit(UNSOLICITED[:4])
        first = session._partial_timer
        assert first is not None
        client.emit(UNSOLICITED[4:] + WIRE_PARTS[0])
        second = session._partial_timer
        assert second is not None and second is not first and first.cancelled()
        client.emit(UNSOLICITED)
        # An interleaved standalone message cannot extend a numbered assembly.
        assert session._partial_timer is second
    client.assert_released()


async def test_meter_stream_keeps_the_session_and_publishes_nothing(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    events: list[StatusEvent] = []

    def stream(gatt: SimulatedGatt) -> None:
        configure(gatt)
        gatt.pre_request = METER
        gatt.response = METER + FRAME + METER
        gatt.chunks = []

    simulation.configure = stream
    session = transport.PersistentSession(events.append, lambda: None)
    async with transport.async_persistent_session(hass, ADDRESS, session):
        client = simulation.clients[0]
        assert (await session.read_status()).raw["volume"] == 100
        for _ in range(300):
            client.emit(METER)
        client.emit(event_frame(258, volume=151))
        assert events == [StatusEvent("volume", 151)]
        assert session.failure is None and session._partial_timer is None
    client.assert_released()


async def test_meter_stream_and_assembly_deadlines(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = configure
    session = transport.PersistentSession(lambda event: None, lambda: None)
    async with transport.async_persistent_session(hass, ADDRESS, session):
        client = simulation.clients[0]
        client.emit(METER[:4])
        first = session._partial_timer
        assert first is not None
        # Every notification ends inside the next frame, so each needs a new deadline.
        client.emit(METER[4:] + METER[:4])
        second = session._partial_timer
        assert second is not None and second is not first and first.cancelled()
        client.emit(METER[4:] + WIRE_PARTS[0])
        numbered = session._partial_timer
        assert numbered is not None and numbered is not second
        client.emit(METER)
        # Meter frames cannot extend an unfinished numbered message.
        assert session._partial_timer is numbered
    client.assert_released()


async def test_meter_stream_does_not_hide_a_missing_reply(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def stream(gatt: SimulatedGatt) -> None:
        configure(gatt)
        gatt.response = METER * 3
        gatt.chunks = []

    simulation.configure = stream
    session = transport.PersistentSession(lambda event: None, lambda: None)
    async with transport.async_persistent_session(hass, ADDRESS, session):
        with (
            patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
            pytest.raises(transport.CommunicationError) as failure,
        ):
            await session.read_status()
        assert failure.value.reason == "no_matching_response"
    simulation.clients[0].assert_released()


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_stop_during_initial_setup(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    advertise(hass)
    entered = asyncio.Event()

    def hold(gatt: SimulatedGatt) -> None:
        if mode == "persistent":
            configure(gatt)

        async def transmit(*args: object, **kwargs: object) -> None:
            entered.set()
            await asyncio.Event().wait()

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = hold
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: mode})
    setup = asyncio.create_task(hass.config_entries.async_setup(entry.entry_id))
    await reached(entered)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    async with asyncio.timeout(3):
        await asyncio.gather(setup, return_exceptions=True)
        await hass.async_block_till_done()
    simulation.clients[0].assert_released()
    assert not hass.data.get(transport._TRANSACTIONS)


async def test_cleanup_only_retry_while_paused(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    entry = await setup_persistent(hass, simulation)
    client = simulation.clients[0]
    client.client.disconnect.side_effect = BleakError("interrupted")
    await change_options(hass, entry, 15, False, CONNECTION_PERSISTENT)
    assert client.client.is_connected
    client.client.disconnect.side_effect = client.disconnect
    freezer.tick(timedelta(seconds=5))
    async_fire_time_changed_exact(hass)
    await settle()
    client.assert_released()
    assert len(simulation.clients) == 1
    assert client.client.write_gatt_char.await_count == 1
    assert not hass.data.get(transport._TRANSACTIONS)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_failed_platform_forwarding_releases_session(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = configure
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: CONNECTION_PERSISTENT})
    with patch.object(
        hass.config_entries,
        "async_forward_entry_setups",
        side_effect=RuntimeError("platform failed"),
    ):
        assert not await hass.config_entries.async_setup(entry.entry_id)
    simulation.clients[0].assert_released()
    assert not hass.data.get(transport._TRANSACTIONS)


async def test_unknown_later_event_supersedes_known_override(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        client = simulation.clients[0]
        coordinator = entry.runtime_data
        entered = asyncio.Event()
        release = asyncio.Event()

        async def transmit(*args: object, **kwargs: object) -> None:
            entered.set()
            await release.wait()
            client.emit_status(status_frame(input_type=17))
            client.client.write_gatt_char.side_effect = client.transmit

        client.client.write_gatt_char.side_effect = transmit
        client.response = status_frame(input_type=17)
        await coordinator.async_request_refresh()
        await reached(entered)
        client.emit(event_frame(262, input_type=3))
        assert coordinator.data.raw["input_type"] == 3
        client.emit(event_frame(262, input_type=17))
        assert coordinator.data.raw["input_type"] == 3
        release.set()
        await wait_until(lambda: coordinator.data.raw["input_type"] == 17)
        assert coordinator.data.input_name is None
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_initial_output_churn_has_bounded_setup(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def churn(gatt: SimulatedGatt) -> None:
        configure(gatt)

        async def transmit(*args: object, **kwargs: object) -> None:
            gatt.emit(event_frame(264, output_type=6) + gatt.correlate(FRAME))

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = churn
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: CONNECTION_PERSISTENT})
    with patch.multiple(
        persistent,
        INITIAL_TIMEOUT=0.2,
        MIN_REQUEST_INTERVAL=0.01,
        EVENT_DEBOUNCE=0.01,
        MAX_EVENT_DELAY=0.03,
    ):
        assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    assert simulation.clients[0].client.write_gatt_char.await_count >= 2
    simulation.clients[0].assert_released()


async def test_pause_fences_late_backend_write(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with (
        patch.multiple(persistent, MIN_REQUEST_INTERVAL=0.01),
        patch.multiple(transport, DISCONNECT_TIMEOUT=0.02, UNSUBSCRIBE_TIMEOUT=0.02),
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        client = simulation.clients[0]
        entered = asyncio.Event()
        cancelled = asyncio.Event()
        release = asyncio.Event()

        async def late_write(*args: object, **kwargs: object) -> None:
            entered.set()
            try:
                await release.wait()
            except asyncio.CancelledError:
                cancelled.set()
                await release.wait()
            client.emit_status(status_frame(volume=999))

        client.client.write_gatt_char.side_effect = late_write
        old = entry.runtime_data
        await old.async_request_refresh()
        await reached(entered)
        await change_options(hass, entry, 15, False, CONNECTION_PERSISTENT)
        assert cancelled.is_set()
        assert client.client.is_connected
        with pytest.raises(transport.CommunicationError, match="previous_cleanup"):
            await transport.async_get_status(hass, ADDRESS)
        assert len(simulation.clients) == 1
        release.set()
        await wait_until(lambda: old._persistent_monitor._task.done())
        assert await transport.async_retry_cleanup(hass, ADDRESS)
        client.assert_released()
        assert old.data.raw["volume"] == 100
        assert not old.last_update_success
        assert not entry.runtime_data.last_update_success
        assert client.client.write_gatt_char.await_count == 2
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_persistent_session_rejects_overlapping_requests(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = configure
    session = transport.PersistentSession(lambda event: None, lambda: None)
    async with transport.async_persistent_session(hass, ADDRESS, session):
        client = simulation.clients[0]
        client.response = b""
        first = asyncio.create_task(session.read_status())
        await wait_until(lambda: client.client.write_gatt_char.await_count == 1)
        with pytest.raises(transport.CommunicationError, match="active_request"):
            await session.read_status()
        client.emit(FRAME)
        assert (await first).raw["volume"] == 100
        assert client.client.write_gatt_char.await_count == 1
    client.assert_released()


async def test_timeout_reason_describes_only_the_current_request(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = configure
    session = transport.PersistentSession(lambda event: None, lambda: None)
    async with transport.async_persistent_session(hass, ADDRESS, session):
        client = simulation.clients[0]
        assert (await session.read_status()).raw["volume"] == 100
        client.response = b""
        with (
            patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
            pytest.raises(transport.CommunicationError) as failure,
        ):
            await session.read_status()
        assert (failure.value.stage, failure.value.reason) == (
            "response",
            "no_response",
        )
    client.assert_released()


async def test_unsolicited_status_before_every_reply_does_not_loop(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def broadcasting(gatt: SimulatedGatt) -> None:
        configure(gatt)

        async def transmit(*args: object, **kwargs: object) -> None:
            gatt.emit(with_session(status_frame(volume=90), 0))
            gatt.emit_status(gatt.response)

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = broadcasting
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.02
    ):
        entry = create_entry(
            hass,
            disable_polling=True,
            options={CONF_CONNECTION_MODE: CONNECTION_PERSISTENT},
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        client = simulation.clients[0]
        # Its contents are never published, only those of the correlated reply.
        assert entry.runtime_data.data.raw["volume"] == 100
        await asyncio.sleep(0.05)
        assert client.client.write_gatt_char.await_count == 1

        # Without an outstanding request it causes exactly one reconciliation.
        client.response = status_frame(volume=80)
        client.emit(with_session(status_frame(volume=90), 0))
        assert entry.runtime_data.data.raw["volume"] == 100
        await wait_until(lambda: entry.runtime_data.data.raw["volume"] == 80)
        await asyncio.sleep(0.05)
        assert client.client.write_gatt_char.await_count == 2
        assert entry.runtime_data.last_update_success
        assert len(simulation.clients) == 1
        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_unsolicited_status_after_the_reply_is_reconciled(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.02
    ):
        entry = await setup_persistent(hass, simulation, disable_polling=True)
        client = simulation.clients[0]

        async def transmit(*args: object, **kwargs: object) -> None:
            client.client.write_gatt_char.side_effect = client.transmit
            late = with_session(status_frame(volume=80), 0)
            client.emit(client.correlate(client.response) + late)
            client.response = status_frame(volume=80)

        client.client.write_gatt_char.side_effect = transmit
        await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: entry.runtime_data.data.raw["volume"] == 80)
        assert client.client.write_gatt_char.await_count == 3
        assert await hass.config_entries.async_unload(entry.entry_id)
