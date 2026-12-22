"""Exercise persistent GATT monitoring through the Home Assistant lifecycle."""

import asyncio
import json
import struct
import zlib
from collections.abc import Callable
from datetime import timedelta
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry
from pytest_homeassistant.common import async_fire_time_changed_exact  # type: ignore[import-untyped]

from custom_components.topping_ble import persistent, transport
from custom_components.topping_ble.const import (
    CONF_CONNECTION_MODE,
    CONF_POLLING_MODE,
    CONNECTION_PERSISTENT,
)
from custom_components.topping_ble.protocol import StatusEvent

from .conftest import (
    ADDRESS,
    FRAME,
    UNSOLICITED,
    WIRE,
    WIRE_PARTS,
    SimulatedGatt,
    Simulation,
    advertise,
    response_frame,
)
from .test_lifecycle import (
    EXPECTED_STATES,
    assert_states,
    change_options,
    create_entry,
    registered_entities,
)
from .test_transport import invalid_errmsg_frame, status_frame


def configure(gatt: SimulatedGatt) -> None:
    gatt.persistent = True
    gatt.pre_request = UNSOLICITED


def event_frame(cmd: int, **data: object) -> bytes:
    message = {
        "cmd": cmd,
        "type": 1,
        "session_id": 0,
        "errcode": 0,
        "errmsg": "",
        "data": data,
    }
    compressed = zlib.compress(json.dumps(message).encode(), wbits=-15)
    return (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )


async def wait_until(predicate: Callable[[], bool]) -> None:
    """Allow the integration's background task to complete mocked operations."""
    async with asyncio.timeout(3):
        while not predicate():
            await asyncio.sleep(0.001)


async def setup_persistent(
    hass: HomeAssistant, simulation: Simulation, *, disable_polling: bool = False
) -> str:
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
    return str(entry.entry_id)


def button_ids(hass: HomeAssistant, entry_id: str) -> dict[str, str]:
    return {
        entity.unique_id.removeprefix(f"{ADDRESS}_"): entity.entity_id
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry_id
        )
        if entity.domain == "button"
    }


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
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
        assert await hass.config_entries.async_unload(entry_id)
        client.assert_released()


async def test_output_change_during_status_request(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
        await entered.wait()
        client.emit(event_frame(264, output_type=6))
        client.emit(event_frame(258, volume=80))
        client.emit(event_frame(260, is_mute=True))
        assert coordinator.data.raw["volume"] == 100
        assert coordinator.data.raw["output_type"] == 4
        assert coordinator.data.raw["is_mute"] == 1
        client.response = status_frame(volume=80, output_type=6, is_mute=1)
        release.set()
        await second_entered.wait()
        assert coordinator.data.raw["volume"] == 100
        assert coordinator.data.raw["output_type"] == 4
        assert coordinator.data.raw["is_mute"] == 1
        second_release.set()
        await wait_until(lambda: coordinator.data.raw["output_type"] == 6)
        assert coordinator.data.raw["volume"] == 80
        assert client.client.write_gatt_char.await_count == 3
        assert await hass.config_entries.async_unload(entry_id)


async def test_power_events_and_reconciliation(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
            await wait_until(lambda: coordinator.data.raw["volume"] == volume)
            client.emit(event)
            await asyncio.sleep(0.05)
            assert client.client.write_gatt_char.await_count == count
        assert len(simulation.clients) == 1
        assert await hass.config_entries.async_unload(entry_id)
        client.assert_released()


async def test_standby_lifecycle(hass: HomeAssistant, simulation: Simulation) -> None:
    entry_id = await setup_persistent(hass, simulation, disable_polling=True)
    entry = hass.config_entries.async_get_entry(entry_id)
    assert entry is not None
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
    assert await hass.config_entries.async_reload(entry_id)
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
    assert await hass.config_entries.async_unload(entry_id)


@pytest.mark.parametrize("silent", [False, True])
async def test_standby_connection_failure_recovery(
    hass: HomeAssistant, simulation: Simulation, silent: bool
) -> None:
    with (
        patch.multiple(persistent, MIN_REQUEST_INTERVAL=0.01, BACKOFF=(0.05,)),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.03),
    ):
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
        assert await hass.config_entries.async_unload(entry_id)


@pytest.mark.parametrize("power", [False, True])
async def test_power_event_during_status_request(
    hass: HomeAssistant, simulation: Simulation, power: bool
) -> None:
    with patch.multiple(
        persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01, MAX_EVENT_DELAY=0.03
    ):
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
        await entered.wait()
        client.emit(event_frame(256, is_on=power))
        assert coordinator.data.raw["is_on"] == int(power)
        release.set()
        await second_entered.wait()
        assert coordinator.data.raw["is_on"] == int(power)
        second_release.set()
        await wait_until(lambda: coordinator.data.raw["volume"] == 151)
        assert coordinator.data.raw["is_on"] == int(power)
        assert len(simulation.clients) == 1
        assert await hass.config_entries.async_unload(entry_id)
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
        entry_id = await setup_persistent(hass, simulation)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
        assert await hass.config_entries.async_unload(entry_id)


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
    entry_id = await setup_persistent(hass, simulation)
    entry = hass.config_entries.async_get_entry(entry_id)
    assert entry is not None
    buttons = button_ids(hass, entry_id)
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
    assert button_ids(hass, entry_id) == buttons
    assert hass.states.get(buttons["reconnect"]).state == "unavailable"  # type: ignore[union-attr]
    assert hass.states.get(buttons["retrieve_status"]).state != "unavailable"  # type: ignore[union-attr]
    await press(hass, buttons["retrieve_status"])
    assert len(simulation.clients) == 4
    simulation.clients[-1].assert_released()
    assert await hass.config_entries.async_unload(entry_id)


async def test_disconnect_backoff_and_manual_expedite(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    with patch.object(persistent, "BACKOFF", (0.05, 0.3, 0.5)):
        entry_id = await setup_persistent(hass, simulation)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
        client = simulation.clients[0]
        simulation.connect.side_effect = BleakError("unreachable")
        await client.disconnect()
        assert not entry.runtime_data.last_update_success
        await wait_until(lambda: simulation.connect.await_count == 2)
        await wait_until(lambda: entry.runtime_data._persistent_monitor._failures == 2)
        buttons = button_ids(hass, entry_id)
        await press(hass, buttons["reconnect"])
        await wait_until(lambda: simulation.connect.await_count == 3)
        await press(hass, buttons["reconnect"])
        await asyncio.sleep(0.04)
        assert simulation.connect.await_count == 3
        simulation.connect.side_effect = simulation.establish
        await wait_until(lambda: entry.runtime_data.last_update_success)
        assert len(simulation.clients) == 2
        assert await hass.config_entries.async_unload(entry_id)


async def settle() -> None:
    """Let mocked backend futures and the monitor task advance without wall-clock delay."""
    for _ in range(50):
        await asyncio.sleep(0)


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
    entry_id = await setup_persistent(hass, simulation, disable_polling=True)
    entry = hass.config_entries.async_get_entry(entry_id)
    assert entry is not None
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
    assert await hass.config_entries.async_unload(entry_id)


async def test_reconnect_backoff_sequence_and_stability(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    entry_id = await setup_persistent(hass, simulation, disable_polling=True)
    entry = hass.config_entries.async_get_entry(entry_id)
    assert entry is not None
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
    assert await hass.config_entries.async_unload(entry_id)


@pytest.mark.parametrize("fault", ["silent", "duplicate", "partial"])
async def test_invalid_or_missing_status_recovery(
    hass: HomeAssistant, simulation: Simulation, fault: str
) -> None:
    with (
        patch.multiple(persistent, MIN_REQUEST_INTERVAL=0.01, BACKOFF=(0.03,)),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.03),
    ):
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
        client = simulation.clients[0]
        if fault == "partial":
            client.emit(WIRE_PARTS[0])
        else:
            client.response = b"" if fault == "silent" else FRAME + FRAME
            await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: not entry.runtime_data.last_update_success)
        await wait_until(
            lambda: (
                len(simulation.clients) == 2 and entry.runtime_data.last_update_success
            )
        )
        client.assert_released()
        assert await hass.config_entries.async_unload(entry_id)


@pytest.mark.parametrize("errmsg", [{"errmsg": "error"}, {}, {"errmsg": 0}])
async def test_invalid_status_error_message_recovery(
    hass: HomeAssistant, simulation: Simulation, errmsg: dict[str, object]
) -> None:
    with patch.multiple(persistent, MIN_REQUEST_INTERVAL=0.01, BACKOFF=(0.03,)):
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
        client = simulation.clients[0]
        client.response = invalid_errmsg_frame(errmsg)
        await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: not entry.runtime_data.last_update_success)
        await wait_until(
            lambda: (
                len(simulation.clients) == 2 and entry.runtime_data.last_update_success
            )
        )
        client.assert_released()
        assert await hass.config_entries.async_unload(entry_id)
        simulation.clients[1].assert_released()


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
    await entered.wait()
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    async with asyncio.timeout(3):
        await asyncio.gather(setup, return_exceptions=True)
        await hass.async_block_till_done()
    simulation.clients[0].assert_released()
    assert not hass.data.get(transport._TRANSACTIONS)


async def test_cleanup_only_retry_while_paused(
    hass: HomeAssistant, simulation: Simulation, freezer: FrozenDateTimeFactory
) -> None:
    entry_id = await setup_persistent(hass, simulation)
    entry = hass.config_entries.async_get_entry(entry_id)
    assert entry is not None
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
    assert await hass.config_entries.async_unload(entry_id)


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
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
        await entered.wait()
        client.emit(event_frame(262, input_type=3))
        assert coordinator.data.raw["input_type"] == 3
        client.emit(event_frame(262, input_type=17))
        assert coordinator.data.raw["input_type"] == 3
        release.set()
        await wait_until(lambda: coordinator.data.raw["input_type"] == 17)
        assert coordinator.data.input_name is None
        assert await hass.config_entries.async_unload(entry_id)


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
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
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
        await entered.wait()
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
        assert await hass.config_entries.async_unload(entry_id)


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


def unsolicited_status(frame: bytes) -> bytes:
    """Rebuild a single-framed status as the recorded session 0 variant."""
    message = json.loads(zlib.decompress(frame[6:-4], wbits=-15))
    return response_frame({**message, "session_id": 0})


async def test_unsolicited_status_before_every_reply_does_not_loop(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def broadcasting(gatt: SimulatedGatt) -> None:
        configure(gatt)

        async def transmit(*args: object, **kwargs: object) -> None:
            gatt.emit(unsolicited_status(status_frame(volume=90)))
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
        client.emit(unsolicited_status(status_frame(volume=90)))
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
        entry_id = await setup_persistent(hass, simulation, disable_polling=True)
        entry = hass.config_entries.async_get_entry(entry_id)
        assert entry is not None
        client = simulation.clients[0]

        async def transmit(*args: object, **kwargs: object) -> None:
            client.client.write_gatt_char.side_effect = client.transmit
            late = unsolicited_status(status_frame(volume=80))
            client.emit(client.correlate(client.response) + late)
            client.response = status_frame(volume=80)

        client.client.write_gatt_char.side_effect = transmit
        await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: entry.runtime_data.data.raw["volume"] == 80)
        assert client.client.write_gatt_char.await_count == 3
        assert await hass.config_entries.async_unload(entry_id)
