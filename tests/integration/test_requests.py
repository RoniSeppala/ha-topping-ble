"""Exercise pending values, repeated requests and the reason control is unavailable."""

import asyncio
import logging
from collections.abc import Callable, Iterator
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.translation import async_get_exception_message

from custom_components.topping_control import (
    control,
    coordinator,
    persistent,
    transport,
)
from custom_components.topping_control.const import (
    CONF_CONTROL_ENABLED,
    CONF_MONITORING_ENABLED,
    DOMAIN,
)
from custom_components.topping_control.protocol import CMD_MUTE, CMD_VOLUME

from .conftest import (
    SetupControl,
    SimulatedGatt,
    Simulation,
    advertise,
    create_entry,
    entity_ids,
    event_frame,
    reached,
    settle,
    wait_until,
)
from .test_control import RANGES, ControlDevice, enable_ranges, select, turn
from .test_recall import RecallDevice, press

MODES = pytest.mark.parametrize("mode", ["fresh", "persistent"])
LOW, MEDIUM, HIGH = 0, 1, 2


@pytest.fixture(autouse=True)
def short_waits() -> Iterator[None]:
    with (
        patch.object(transport, "SCENE_SETTLE", 0.1),
        patch.object(transport, "RECALL_SETTLE", 0.01),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.3),
        patch.object(persistent, "BACKOFF", (0.05,)),
        patch.object(persistent, "EVENT_DEBOUNCE", 0.01),
        patch.object(persistent, "MIN_REQUEST_INTERVAL", 0.01),
        patch.object(coordinator, "CONTROL_RECOVERY_DELAY", 0.05),
    ):
        yield


def shown(hass: HomeAssistant, entity: str) -> tuple[str, object]:
    state = hass.states.get(entity)
    assert state is not None
    return state.state, state.attributes.get("pending")


async def hold(
    device: RecallDevice, step: tuple[int, int], request: Any
) -> asyncio.Task[None]:
    """Start a request and stop the device before it answers the given command."""
    device.held = step
    device.release.clear()
    device.reached_step.clear()
    task = asyncio.create_task(request)
    await reached(device.reached_step)
    return task


CONTROLS: list[tuple[str, int, str, str, int, Callable[..., Any]]] = [
    ("brightness_type_control", 274, "medium", "high", HIGH, select),
    ("remote_enable_control", 270, "on", "off", 0, turn),
]


@MODES
@pytest.mark.parametrize("succeeds", [True, False])
@pytest.mark.parametrize("key,command,before,after,value,act", CONTROLS)
async def test_the_requested_value_is_shown_until_it_is_confirmed(
    hass: HomeAssistant,
    mode: str,
    succeeds: bool,
    key: str,
    command: int,
    before: str,
    after: str,
    value: int,
    act: Callable[..., Any],
    setup_control: SetupControl,
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    entity = entity_ids(hass, entry)[key]
    assert shown(hass, entity) == (before, False)
    if not succeeds:
        # The device acknowledges it, but its status still shows the old value.
        device.fault = "ignored_setting"
    task = await hold(
        device, (command, value), act(hass, entity, value if act is turn else after)
    )
    assert shown(hass, entity) == (after, True)
    device.release.set()
    if succeeds:
        await task
        assert shown(hass, entity) == (after, False)
        return
    with pytest.raises(HomeAssistantError):
        await task
    await wait_until(lambda: entry.runtime_data.last_update_success)
    await hass.async_block_till_done()
    assert shown(hass, entity) == (before, False)
    assert [step[0] for step in device.sent] == [command]


@MODES
async def test_balance_shows_the_requested_value(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    entity = entity_ids(hass, entry)["balance_control"]
    task = await hold(device, (350, 20), entry.runtime_data.async_set_setting(350, 20))
    assert shown(hass, entity) == ("2.0", True)
    device.release.set()
    await task
    assert shown(hass, entity) == ("2.0", False)


@MODES
async def test_only_the_newest_waiting_value_is_sent(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    entity = entity_ids(hass, entry)["brightness_type_control"]
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    second = asyncio.create_task(runtime.async_set_setting(274, MEDIUM))
    await asyncio.sleep(0)
    assert shown(hass, entity) == ("medium", True)
    third = asyncio.create_task(runtime.async_set_setting(274, LOW))
    await asyncio.sleep(0)
    assert shown(hass, entity) == ("low", True)
    device.release.set()
    await asyncio.gather(first, second, third)
    assert device.sent == [(274, HIGH), (274, LOW)]
    assert shown(hass, entity) == ("low", False)


@MODES
@pytest.mark.parametrize("succeeds", [True, False])
async def test_a_repeated_request_shares_the_result(
    mode: str, succeeds: bool, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    if not succeeds:
        device.fault = "missing"
    first = await hold(device, (270, 0), runtime.async_set_setting(270, 0))
    second = asyncio.create_task(runtime.async_set_setting(270, 0))
    await asyncio.sleep(0)
    device.release.set()
    results = await asyncio.gather(first, second, return_exceptions=True)
    if succeeds:
        assert not any(results)
    else:
        assert all(isinstance(result, HomeAssistantError) for result in results)
        assert str(results[0]) == str(results[1])
    assert device.sent == [(270, 0)]


@MODES
async def test_waiting_choices_of_a_range_keep_each_other(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings |= {field: mask for field, (_, mask) in RANGES.items()}
    entry = await setup_control(device.configure, mode)
    keys = [f"pcm_options_{bit}_control" for bit in (1, 2, 3)]
    entities = await enable_ranges(hass, entry, *keys)
    first = await hold(device, (410, 0b11111101), turn(hass, entities[0], 0))
    others = [
        asyncio.create_task(turn(hass, entities[1], 0)),
        asyncio.create_task(turn(hass, entities[2], 0)),
    ]
    await settle()
    assert [shown(hass, entity) for entity in entities] == [("off", True)] * 3
    codes = [hass.states.get(entity) for entity in entities]
    assert [state and state.attributes["code"] for state in codes] == [1, 2, 3]
    device.release.set()
    await asyncio.gather(first, *others)
    assert device.settings["pcm_options"] == 0b11110001
    assert len(device.sent) == 3
    assert [shown(hass, entity) for entity in entities] == [("off", False)] * 3


@MODES
async def test_other_requests_are_rejected_while_one_is_running(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.mute = 1
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (302, 0), runtime.async_run_action(302))
    for request in (
        runtime.async_set_setting(274, LOW),
        runtime.async_set_mute(0),
        runtime.async_run_action(302),
        runtime.async_run_action(304),
    ):
        with pytest.raises(HomeAssistantError, match="in progress"):
            await request
    device.release.set()
    await first
    assert device.sent == [(302, 0)]


@MODES
async def test_mute_waits_for_another_setting(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    mute = asyncio.create_task(runtime.async_set_mute(1))
    await asyncio.sleep(0)
    assert shown(hass, entity_ids(hass, entry)["mute_control"]) == ("on", True)
    device.release.set()
    await asyncio.gather(first, mute)
    assert device.sent == [(274, HIGH), (260, 1)]
    assert device.mute == 1


@MODES
async def test_mute_replaces_a_waiting_unmute(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    runtime = entry.runtime_data
    first = await hold(device, (260, 1), runtime.async_set_mute(1))
    unmute = asyncio.create_task(runtime.async_set_mute(0))
    await asyncio.sleep(0)
    mute = asyncio.create_task(runtime.async_set_mute(1))
    await asyncio.sleep(0)
    device.release.set()
    await asyncio.gather(first, unmute, mute)
    assert device.sent == [(260, 1)]
    assert device.mute == 1


@MODES
async def test_mute_during_a_scene_prevents_the_unmute(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", max_volume_hpa_bal=100
    )
    runtime = entry.runtime_data
    scene = await hold(device, (302, 0), runtime.async_run_action(302))
    mute = asyncio.create_task(runtime.async_set_mute(1))
    await asyncio.sleep(0)
    device.release.set()
    results = await asyncio.gather(scene, mute, return_exceptions=True)
    assert isinstance(results[0], HomeAssistantError) and results[1] is None
    assert (260, 0) not in device.sent
    assert device.mute == 1


async def test_a_waiting_request_expires(setup_control: SetupControl) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure)
    runtime = entry.runtime_data
    with patch.multiple(
        coordinator,
        RECALL_DEADLINE=0.02,
        FRESH_DEADLINE=coordinator.CONTROL_DEADLINE,
    ):
        first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
        with pytest.raises(HomeAssistantError, match="expired"):
            await runtime.async_set_setting(274, LOW)
    assert runtime.requested(274) == HIGH
    device.release.set()
    await first
    assert device.sent == [(274, HIGH)]


@MODES
async def test_an_invalid_waiting_value_is_rejected_at_once(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    with pytest.raises(HomeAssistantError):
        await runtime.async_set_setting(274, 9)
    assert runtime.requested(274) == HIGH
    device.release.set()
    await first


@MODES
@pytest.mark.parametrize("end", ["unload", "disconnect", "cancel"])
async def test_a_waiting_request_is_not_sent_after_an_interruption(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    end: str,
    setup_control: SetupControl,
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    second = asyncio.create_task(runtime.async_set_setting(274, LOW))
    await asyncio.sleep(0)
    if end == "unload":
        assert await hass.config_entries.async_unload(entry.entry_id)
    elif end == "disconnect":
        await simulation.clients[-1].disconnect()
    else:
        second.cancel()
    device.release.set()
    results = await asyncio.gather(first, second, return_exceptions=True)
    assert isinstance(results[1], HomeAssistantError | asyncio.CancelledError)
    assert device.sent == [(274, HIGH)]
    assert not runtime._waiting
    assert runtime.requested(274) is None


STATES: list[tuple[dict[str, object], dict[str, object], str]] = [
    ({}, {}, "available"),
    ({CONF_CONTROL_ENABLED: False}, {}, "disabled"),
    ({}, {"is_on": 0}, "standby"),
    ({}, {"bt_version": 261}, "unsupported_firmware"),
    # The firmware matters more, because it does not change on waking the device.
    ({}, {"bt_version": 261, "is_on": 0}, "unsupported_firmware"),
    ({}, {"headphone_gain": 2}, "unsupported_setting"),
    # Not even waking is possible.
    ({}, {"headphone_gain": 2, "is_on": 0}, "unsupported_setting"),
]


@MODES
@pytest.mark.parametrize("options,settings,expected", STATES)
async def test_control_state_says_why_control_is_unavailable(
    hass: HomeAssistant,
    mode: str,
    options: dict[str, object],
    settings: dict[str, object],
    expected: str,
    setup_control: SetupControl,
) -> None:
    device = RecallDevice()
    device.settings.update(settings)
    entry = await setup_control(device.configure, mode, **options)
    entities = entity_ids(hass, entry)
    state = hass.states.get(entities["control_state"])
    assert state is not None and state.state == expected
    # Only the key of the setting, which a card can translate.
    assert state.attributes["detail"] == (
        "headphone_gain" if expected == "unsupported_setting" else None
    )
    assert shown(hass, entities["mute_control"])[0] == (
        "off" if expected == "available" else "unavailable"
    )


async def test_control_state_without_a_connection(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent")
    entity = entity_ids(hass, entry)["control_state"]
    with patch.object(persistent, "BACKOFF", (0.3,)):
        await simulation.clients[-1].disconnect()
        await wait_until(lambda: hass.states.is_state(entity, "no_connection"))
    await wait_until(lambda: hass.states.is_state(entity, "available"))


@pytest.mark.usefixtures("without_peq_queries")
async def test_control_state_while_a_wake_is_not_confirmed(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["is_on"] = 0
    device.stuck_wake = True
    with patch.object(transport, "POWER_TRANSITION_TIMEOUT", 0.05):
        entry = await setup_control(device.configure, max_volume_hpa_bal=151)
        entity = entity_ids(hass, entry)["control_state"]
        with pytest.raises(HomeAssistantError):
            await entry.runtime_data.async_set_power(1)
        simulation.clients[-1].expected_setters.append((256, 1))
        await wait_until(lambda: hass.states.is_state(entity, "confirming"))
    device.settings["is_on"] = 1
    await entry.runtime_data.async_refresh()
    assert hass.states.is_state(entity, "available")


async def test_control_state_is_unavailable_while_monitoring_is_paused(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    simulation.configure = RecallDevice().configure
    advertise(hass)
    entry: ConfigEntry = create_entry(
        hass, options={CONF_CONTROL_ENABLED: True, CONF_MONITORING_ENABLED: False}
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert hass.states.is_state(entity_ids(hass, entry)["control_state"], "unavailable")
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("event", [(258, "volume", 160), (298, "sampling", 5)])
async def test_an_event_during_a_refused_request_is_not_lost(
    event: tuple[int, str, int], simulation: Simulation, setup_control: SetupControl
) -> None:
    command, field, value = event
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", max_volume_hpa_bal=151)
    runtime = entry.runtime_data
    gatt = simulation.clients[-1]
    permitted = [True]

    def late(_: SimulatedGatt, frame: bytes) -> None:
        # The status that is being sent still holds the old value.
        gatt.emit(gatt.correlate(frame))
        gatt.emit(event_frame(command, **{field: value}))
        device.settings[field] = value
        permitted[0] = False

    with (
        patch.object(SimulatedGatt, "emit_status", late),
        patch.object(
            coordinator.ToppingCoordinator,
            "_control_authorised",
            lambda *_, **__: permitted[0],
        ),
        pytest.raises(HomeAssistantError),
    ):
        await runtime.async_set_setting(274, HIGH)
    await wait_until(lambda: runtime.data.raw[field] == value)
    assert device.sent == []


async def test_reconnect_while_a_request_waits_sends_nothing_more(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent")
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    second = asyncio.create_task(runtime.async_set_setting(274, LOW))
    await asyncio.sleep(0)
    await press(hass, entity_ids(hass, entry)["reconnect"])
    device.release.set()
    results = await asyncio.gather(first, second, return_exceptions=True)
    assert all(isinstance(result, HomeAssistantError) for result in results)
    assert device.sent == [(274, HIGH)]


@MODES
async def test_mute_goes_before_a_waiting_request(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    second = asyncio.create_task(runtime.async_set_setting(274, LOW))
    await asyncio.sleep(0)
    mute = asyncio.create_task(runtime.async_set_mute(1))
    await asyncio.sleep(0)
    device.release.set()
    await asyncio.gather(first, second, mute)
    assert device.sent == [(274, HIGH), (260, 1), (274, LOW)]
    assert device.mute == 1


@MODES
async def test_home_assistant_does_not_hold_mute_back(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """A limit in PARALLEL_UPDATES would queue mute behind the other switches."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    ids = entity_ids(hass, entry)
    first = await hold(device, (270, 0), turn(hass, ids["remote_enable_control"], 0))
    second = asyncio.create_task(turn(hass, ids["peq_control"], 1))
    await settle()
    mute = asyncio.create_task(turn(hass, ids["mute_control"], 1))
    await settle()
    device.release.set()
    await asyncio.gather(first, second, mute)
    assert [command for command, _ in device.sent][:2] == [270, 260]
    assert len(device.sent) == 3
    assert device.mute == 1


@pytest.mark.parametrize(
    "mode,changed", [("fresh", False), ("persistent", False), ("fresh", True)]
)
async def test_a_waiting_unmute_relies_on_what_was_shown(
    mode: str, changed: bool, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    runtime = entry.runtime_data
    if changed:
        # The knob was turned up, still within the limit. Home Assistant shows the
        # old level until the mute is confirmed.
        device.settings["volume"] = 110
    first = await hold(device, (260, 1), runtime.async_set_mute(1))
    unmute = asyncio.create_task(runtime.async_set_mute(0))
    await asyncio.sleep(0)
    device.release.set()
    results = await asyncio.gather(first, unmute, return_exceptions=True)
    assert results[0] is None
    if changed:
        assert isinstance(results[1], HomeAssistantError)
        assert device.sent == [(260, 1)] and device.mute == 1
    else:
        assert results[1] is None
        assert device.sent == [(260, 1), (260, 0)] and device.mute == 0


@MODES
async def test_a_waiting_step_change_follows_the_first_one(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings["volume"] = 150
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (370, 1), runtime.async_set_setting(370, 1))
    second = asyncio.create_task(runtime.async_set_setting(370, 0))
    await asyncio.sleep(0)
    device.release.set()
    await asyncio.gather(first, second)
    assert device.sent == [(370, 1), (370, 0)]
    assert device.settings["volume"] == 150


@MODES
async def test_a_waiting_request_survives_a_cancelled_one_only_if_control_does(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    second = asyncio.create_task(runtime.async_set_setting(274, LOW))
    await asyncio.sleep(0)
    first.cancel()
    device.release.set()
    results = await asyncio.gather(first, second, return_exceptions=True)
    assert isinstance(results[0], asyncio.CancelledError)
    # The result of the first is uncertain, so nothing follows it.
    assert isinstance(results[1], HomeAssistantError)
    assert device.sent == [(274, HIGH)]


@MODES
async def test_changed_options_end_a_waiting_request(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    second = asyncio.create_task(runtime.async_set_setting(274, LOW))
    await asyncio.sleep(0)
    hass.config_entries.async_update_entry(
        entry, options={**entry.options, "max_volume_hpa_bal": 120}
    )
    device.release.set()
    results = await asyncio.gather(first, second, return_exceptions=True)
    assert isinstance(results[1], HomeAssistantError)
    await hass.async_block_till_done()
    assert device.sent == [(274, HIGH)]


@MODES
async def test_mute_waits_for_a_volume_and_ends_later_ones(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    runtime = entry.runtime_data
    first = await hold(device, (258, 160), runtime.async_set_volume(-80))
    mute = asyncio.create_task(runtime.async_set_mute(1))
    await asyncio.sleep(0)
    later = asyncio.create_task(runtime.async_set_volume(-70))
    await asyncio.sleep(0)
    device.release.set()
    results = await asyncio.gather(first, mute, later, return_exceptions=True)
    assert results[1] is None
    assert isinstance(results[2], HomeAssistantError)
    assert device.sent == [(258, 160), (260, 1)]
    assert device.mute == 1


@pytest.mark.usefixtures("without_peq_queries")
@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_connection_error_is_translated(
    mode: str, setup_control: SetupControl
) -> None:
    device = ControlDevice()

    def configure(gatt: SimulatedGatt) -> None:
        device.configure(gatt)
        gatt.write.max_write_without_response_size = 80

    entry = await setup_control(configure, mode)
    with pytest.raises(HomeAssistantError) as failure:
        await entry.runtime_data.async_set_mute(1)
    error = failure.value
    assert error.translation_domain == DOMAIN
    assert error.translation_key is not None
    assert error.translation_placeholders is not None
    assert error.translation_placeholders["code"].endswith("/insufficient_capacity")
    # What Home Assistant itself makes of the key and the values.
    assert str(error) == async_get_exception_message(
        DOMAIN, error.translation_key, error.translation_placeholders
    )


@MODES
@pytest.mark.usefixtures("without_peq_queries")
async def test_refused_control_is_translated(
    mode: str, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=151)
    volume = device.settings["volume"]
    for value, key, code in (
        (0, "limit_exceeded", " (control/policy_rejected)"),
        (-76.3, "volume_range", ""),
    ):
        with pytest.raises(HomeAssistantError) as failure:
            await entry.runtime_data.async_set_volume(value)
        error = failure.value
        assert (error.translation_domain, error.translation_key) == (DOMAIN, key)
        # The log also gets the code, which the user does not need here.
        assert str(error) == async_get_exception_message(DOMAIN, key) + code
    assert not any(CMD_VOLUME in commands for commands in simulation.commands)
    assert device.settings["volume"] == volume


@MODES
@pytest.mark.usefixtures("without_peq_queries")
async def test_change_just_before_the_write_is_translated(
    mode: str,
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    setup_control: SetupControl,
) -> None:
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_control")
    entry = await setup_control(ControlDevice().configure, mode)
    check = control.validate_policy

    def changing(*args: Any, **options: Any) -> None:
        check(*args, **options)
        simulation.clients[-1].emit(event_frame(390, unmapped=1))

    with (
        patch.object(coordinator, "validate_policy", changing),
        pytest.raises(HomeAssistantError) as failure,
    ):
        await entry.runtime_data.async_set_mute(1)
    assert failure.value.translation_key == "device_changed"
    assert str(failure.value) == (
        "The device has changed since the request (control/state_mismatch)"
    )
    # The details stay in the log.
    assert "Unrecognised state event during control: command 390" in caplog.text
    assert not any(CMD_MUTE in commands for commands in simulation.commands)


@pytest.mark.usefixtures("without_peq_queries")
async def test_error_within_another_error_uses_the_server_language(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    entry = await setup_control(ControlDevice().configure)
    error = transport.CommunicationError("response_timeout", "response", "no_response")
    error.cleanup_failed = True
    key = f"component.{DOMAIN}.exceptions"
    texts = {
        f"{key}.response_timeout.message": "Ei vastausta ({code})",
        f"{key}.also_cleanup_failed.message": "{error}, {resolved}",
    }
    hass.config.language = "fi"
    with patch.object(
        coordinator, "async_get_cached_translations", return_value=texts
    ) as cached:
        result = entry.runtime_data._connection_error(
            error, HomeAssistantError, "maybe_still_muted"
        )
    cached.assert_called_with(hass, "fi", "exceptions", DOMAIN)
    assert result.translation_key == "maybe_still_muted"
    assert result.translation_placeholders == {
        "error": "Ei vastausta (response/no_response), None"
    }
    assert str(result) == (
        "The device may still be muted: Device response timeout "
        "(response/no_response); cleanup failed (resolved=None)"
    )


async def test_failed_setup_is_translated(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    entry = create_entry(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    assert entry.error_reason_translation_key == "device_unavailable"
    assert entry.error_reason_translation_placeholders == {
        "code": "resolution/no_connectable_device"
    }
    assert await hass.config_entries.async_unload(entry.entry_id)
