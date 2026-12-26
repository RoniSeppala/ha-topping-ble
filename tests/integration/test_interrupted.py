"""Exercise changes that the end of the entry interrupts."""

import asyncio
from collections.abc import Callable
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.setup import async_setup_component

from custom_components.topping_control import transport

from .conftest import (
    SetupControl,
    SimulatedGatt,
    Simulation,
    entity_ids,
    reached,
    settle,
)
from .test_peq_edit import EditDevice, pause, set_filter, setup
from .test_queue import LIMITS, failures, later
from .test_recall import RecallDevice
from .test_requests import HIGH, MODES, hold, short_waits

__all__ = ["short_waits"]

STOPPING = "Device entry is stopping"
type Client = Any


@pytest.fixture
async def client(hass: HomeAssistant, hass_ws_client: Callable[..., Any]) -> Client:
    """Return a WebSocket client, whose missing answers are what a user notices."""
    assert await async_setup_component(hass, "websocket_api", {})
    return await hass_ws_client(hass)


async def request(client: Client, domain: str, service: str, **data: object) -> None:
    await client.send_json_auto_id(
        {
            "type": "call_service",
            "domain": domain,
            "service": service,
            "service_data": data,
        }
    )


async def refusal(client: Client) -> dict[str, Any]:
    async with asyncio.timeout(3):
        answer = await client.receive_json()
    assert answer["success"] is False
    error: dict[str, Any] = answer["error"]
    return error


async def end(hass: HomeAssistant, entry: ConfigEntry, how: str) -> None:
    async with asyncio.timeout(5):
        if how == "reload":
            assert await hass.config_entries.async_reload(entry.entry_id)
            assert entry.state is ConfigEntryState.LOADED
            assert entry.runtime_data.last_update_success
        else:
            assert await hass.config_entries.async_unload(entry.entry_id)


@MODES
@pytest.mark.parametrize("how", ["reload", "unload"])
@pytest.mark.parametrize("step", [334, 326])
async def test_an_interrupted_edit_is_answered(
    hass: HomeAssistant,
    client: Client,
    simulation: Simulation,
    mode: str,
    how: str,
    step: int,
    setup_control: SetupControl,
) -> None:
    """Both while the filters are read, and once the command was submitted."""
    device = EditDevice()
    device.peq["peq_index"] = 5
    entry, sensor = await setup(hass, setup_control, device, mode)
    before = device.snapshot()
    device.reached_step.clear()
    device.release.clear()
    device.paused_at = step
    # Also a persistent connection reads the filters first then.
    entry.runtime_data.peq.stale = True
    await request(
        client, "topping_control", "set_peq_filter", entity_id=sensor, filter=3, gain=-3
    )
    await reached(device.reached_step)
    device.paused_at = None
    assert entry.runtime_data._intent.submitted is (step == 326)
    connections = len(simulation.clients)
    # The simulation counts a command only when it continues.
    if step == 326:
        simulation.clients[-1].expected_setters.extend(device.edits)
    else:
        simulation.clients[-1].peq_queries += 1
    await end(hass, entry, how)
    error = await refusal(client)
    assert error["message"] == STOPPING
    assert error["translation_key"] == "entry_stopping"
    # Nothing is sent afterwards, not even by the new entry.
    await settle()
    assert [command for command, _ in device.edits] == [326] * (step == 326)
    assert device.snapshot() == before
    for old in simulation.clients[:connections]:
        old.assert_released()


@MODES
@pytest.mark.parametrize("answered", [False, True])
async def test_every_other_control_is_answered_too(
    hass: HomeAssistant,
    client: Client,
    mode: str,
    answered: bool,
    setup_control: SetupControl,
) -> None:
    """Also what waits behind it, of which mute could still have been sent."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    entities = entity_ids(hass, entry)
    device.held = (274, HIGH)
    device.reached_step.clear()
    device.release.clear()
    await request(
        client,
        "select",
        "select_option",
        entity_id=entities["brightness_type_control"],
        option="high",
    )
    await reached(device.reached_step)
    if answered:
        await request(
            client,
            "number",
            "set_value",
            entity_id=entities["volume_control"],
            value=-80,
        )
        await request(client, "switch", "turn_on", entity_id=entities["mute_control"])
        await settle()
    await end(hass, entry, "unload")
    errors = [await refusal(client) for _ in range(3 if answered else 1)]
    assert [error["message"] for error in errors].count(STOPPING) == 1
    assert device.sent == [(274, HIGH)]


@MODES
@pytest.mark.parametrize("first", ["caller", "shutdown"])
async def test_the_cancellation_of_the_caller_stays_one(
    hass: HomeAssistant, mode: str, first: str, setup_control: SetupControl
) -> None:
    """Even if the entry ends at the same time."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    call = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    if first == "caller":
        call.cancel()
    ending = asyncio.create_task(end(hass, entry, "unload"))
    if first == "shutdown":
        await asyncio.sleep(0)
        assert runtime.stopping and not call.done()
        call.cancel()
    with pytest.raises(asyncio.CancelledError):
        await call
    assert call.cancelled()
    await ending


@MODES
async def test_the_caller_can_continue_after_the_interruption(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """A script goes on after an error, so no cancellation may be left behind."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    left: list[int] = []

    async def script() -> None:
        task = asyncio.current_task()
        assert task is not None
        with pytest.raises(HomeAssistantError, match=STOPPING):
            await entry.runtime_data.async_set_setting(274, HIGH)
        left.append(task.cancelling())
        await asyncio.sleep(0)
        left.append(task.cancelling())

    call = await hold(device, (274, HIGH), script())
    await end(hass, entry, "unload")
    await call
    assert left == [0, 0]


@MODES
async def test_a_temporary_mute_is_mentioned(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """The change that mutes first may leave the device muted."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    runtime = entry.runtime_data
    call = await hold(device, (260, 1), runtime.async_set_setting(376, 0))
    await end(hass, entry, "unload")
    with pytest.raises(HomeAssistantError) as raised:
        await call
    assert raised.value.translation_key == "maybe_still_muted"
    assert str(raised.value) == f"The device may still be muted: {STOPPING}"


async def test_merged_edits_are_all_answered(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = EditDevice()
    device.peq["peq_index"] = 5
    entry, sensor = await setup(hass, setup_control, device, "persistent")
    first = await hold(
        device, (274, HIGH), entry.runtime_data.async_set_setting(274, HIGH)
    )
    others = await later(
        set_filter(hass, sensor, gain=-3), set_filter(hass, sensor, q=2)
    )
    await settle()
    await end(hass, entry, "unload")
    async with asyncio.timeout(3):
        results = await asyncio.gather(first, *others, return_exceptions=True)
    assert all(isinstance(item, HomeAssistantError) for item in results)
    assert device.edits == []


@MODES
async def test_a_merged_edit_that_was_sent_answers_both_calls(
    hass: HomeAssistant, simulation: Simulation, mode: str, setup_control: SetupControl
) -> None:
    device = EditDevice()
    device.peq["peq_index"] = 5
    entry, sensor = await setup(hass, setup_control, device, mode)
    first = await pause(device, 326, set_filter(hass, sensor, filter=1, gain=-9))
    calls = await later(
        set_filter(hass, sensor, gain=-5), set_filter(hass, sensor, frequency=1000)
    )
    await settle()
    device.reached_step.clear()
    device.paused_at = 326
    device.release.set()
    device.release.clear()
    await first
    await reached(device.reached_step)
    assert entry.runtime_data._intent.submitted
    simulation.clients[-1].expected_setters.append(device.edits[-1])
    await end(hass, entry, "unload")
    async with asyncio.timeout(3):
        results = await asyncio.gather(*calls, return_exceptions=True)
    assert failures(results) == [STOPPING] * 2
    assert len(device.edits) == 2


@MODES
async def test_a_repeated_shutdown_does_not_cancel_the_caller_again(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """The first one can be cancelled while the connection is still being released."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    left: list[int] = []

    async def script() -> None:
        task = asyncio.current_task()
        assert task is not None
        with pytest.raises(HomeAssistantError, match=STOPPING):
            await runtime.async_set_setting(274, HIGH)
        left.append(task.cancelling())

    call = await hold(device, (274, HIGH), script())
    first = asyncio.create_task(runtime.async_shutdown())
    await asyncio.sleep(0)
    assert not call.done()
    first.cancel()
    second = asyncio.create_task(runtime.async_shutdown())
    with pytest.raises(asyncio.CancelledError):
        await first
    async with asyncio.timeout(3):
        await second
        await call
    assert left == [0]


async def test_a_volume_on_the_connection_of_an_older_one_is_answered(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    """The older request was replaced, so only the newer one reports the outcome."""
    device = RecallDevice()
    entry = await setup_control(device.configure, "fresh", **LIMITS)
    runtime = entry.runtime_data
    with patch.object(runtime, "_bind_volume", wraps=runtime._bind_volume) as bind:
        connecting = asyncio.Event()
        go_on = asyncio.Event()
        original = transport._claim

        async def claim(*args: Any) -> None:
            connecting.set()
            await go_on.wait()
            await original(*args)

        with patch.object(transport, "_claim", claim):
            older = asyncio.create_task(runtime.async_set_volume(-80))
            await reached(connecting)
            device.held = (258, 162)
            (newer,) = await later(runtime.async_set_volume(-81))
            go_on.set()
            await reached(device.reached_step)
        assert bind.call_count == 1
    await end(hass, entry, "unload")
    async with asyncio.timeout(3):
        results = await asyncio.gather(older, newer, return_exceptions=True)
    assert failures(results) == [None, STOPPING]
    assert device.sent == [(258, 162)]


@MODES
@pytest.mark.parametrize("expired", [False, True])
async def test_a_time_limit_of_the_caller_keeps_its_meaning(
    hass: HomeAssistant, mode: str, expired: bool, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    limits: list[asyncio.Timeout] = []

    async def script() -> None:
        async with asyncio.timeout(60) as limit:
            limits.append(limit)
            await entry.runtime_data.async_set_setting(274, HIGH)

    call = await hold(device, (274, HIGH), script())
    ending = asyncio.create_task(end(hass, entry, "unload"))
    if expired:
        limits[0].reschedule(asyncio.get_running_loop().time())
    await asyncio.sleep(0)
    assert entry.runtime_data.stopping and not call.done()
    with pytest.raises(TimeoutError if expired else HomeAssistantError):
        await call
    await ending


async def hold_read(
    simulation: Simulation, device: RecallDevice, start: Callable[[], Any]
) -> Any:
    """Start a read of the status, and stop the device before it answers."""
    held = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        # A connection of the new entry, after a reload, is answered as usual.
        simulation.configure = device.configure

        async def wait(*_: object, **__: object) -> None:
            held.set()
            await asyncio.Event().wait()

        gatt.client.write_gatt_char.side_effect = wait

    simulation.configure = configure
    result = await start()
    await reached(held)
    return result


@pytest.mark.parametrize("how", ["reload", "unload"])
@pytest.mark.parametrize("action", ["update_entity", "press"])
async def test_an_interrupted_read_is_answered(
    hass: HomeAssistant,
    client: Client,
    simulation: Simulation,
    how: str,
    action: str,
    setup_control: SetupControl,
) -> None:
    """Home Assistant itself logs an error of update_entity, and answers a success."""
    assert await async_setup_component(hass, "homeassistant", {})
    device = RecallDevice()
    entry = await setup_control(device.configure, "fresh", **LIMITS)
    entity = entity_ids(hass, entry)["retrieve_status"]
    domain = "homeassistant" if action == "update_entity" else "button"
    connections = len(simulation.clients)
    await hold_read(
        simulation,
        device,
        lambda: request(client, domain, action, entity_id=entity),
    )
    await end(hass, entry, how)
    if action == "press":
        error = await refusal(client)
        assert error["message"] == STOPPING
        assert error["translation_key"] == "entry_stopping"
    else:
        async with asyncio.timeout(3):
            assert (await client.receive_json())["success"] is True
    await settle()
    assert device.sent == []
    assert len(simulation.clients) == connections + (2 if how == "reload" else 1)
    simulation.clients[connections].assert_released()


@pytest.mark.parametrize("first", ["caller", "shutdown", None])
async def test_a_cancelled_read_stays_cancelled_only_for_its_caller(
    hass: HomeAssistant,
    simulation: Simulation,
    first: str | None,
    setup_control: SetupControl,
) -> None:
    """A script goes on after the error, so no cancellation may be left behind."""
    device = RecallDevice()
    entry = await setup_control(device.configure, "fresh", **LIMITS)
    runtime = entry.runtime_data
    left: list[int] = []

    async def script() -> None:
        task = asyncio.current_task()
        assert task is not None
        with pytest.raises(HomeAssistantError, match=STOPPING):
            await runtime.async_request_refresh()
        left.append(task.cancelling())

    async def start() -> asyncio.Task[None]:
        return asyncio.create_task(script())

    call = await hold_read(simulation, device, start)
    if first == "caller":
        call.cancel()
    ending = asyncio.create_task(end(hass, entry, "unload"))
    if first == "shutdown":
        await asyncio.sleep(0)
        assert runtime.stopping and not call.done()
        call.cancel()
    if first is None:
        await call
        assert left == [0]
    else:
        with pytest.raises(asyncio.CancelledError):
            await call
        assert call.cancelled()
    await ending


async def test_a_repeated_shutdown_does_not_cancel_a_read_again(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, "fresh", **LIMITS)
    runtime = entry.runtime_data

    async def start() -> asyncio.Task[None]:
        return asyncio.create_task(runtime.async_request_refresh())

    call = await hold_read(simulation, device, start)
    first = asyncio.create_task(runtime.async_shutdown())
    await asyncio.sleep(0)
    assert not call.done()
    first.cancel()
    second = asyncio.create_task(runtime.async_shutdown())
    with pytest.raises(asyncio.CancelledError):
        await first
    async with asyncio.timeout(3):
        await second
        with pytest.raises(HomeAssistantError, match=STOPPING):
            await call
