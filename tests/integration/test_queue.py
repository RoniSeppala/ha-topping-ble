"""Exercise changes that are requested while another one is running."""

import asyncio
from collections.abc import Sequence
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from custom_components.topping_control import coordinator

from .conftest import (
    SetupControl,
    Simulation,
    entity_ids,
    event_frame,
    reached,
    settle,
)
from .test_control import old_status
from .test_recall import RecallDevice
from .test_requests import HIGH, LOW, MODES, hold, short_waits, shown

__all__ = ["short_waits"]

LIMITS = {"max_volume_hpa_bal": 100, "max_volume_lo_bal": 140}
LO_BAL = 6
MUTED = (260, 1)


async def later(*requests: Any) -> list[asyncio.Task[None]]:
    """Request changes one after the other without waiting for their results."""
    tasks = []
    for request in requests:
        tasks.append(asyncio.create_task(request))
        await asyncio.sleep(0)
    return tasks


def failures(results: Sequence[object]) -> list[str | None]:
    assert all(item is None or isinstance(item, HomeAssistantError) for item in results)
    return [None if item is None else str(item) for item in results]


@MODES
async def test_changes_are_sent_in_the_order_of_their_requests(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    entities = entity_ids(hass, entry)
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(
        runtime.async_set_volume(-75.0),
        runtime.async_set_setting(346, 8),
        runtime.async_set_volume(-74.0),
        runtime.async_set_route(262, 1),
    )
    await settle()
    # Every requested value is shown at once, and the volume shows the newest one.
    assert shown(hass, entities["volume_control"]) == ("-74.0", True)
    assert shown(hass, entities["theme_control"]) == ("white", True)
    assert device.sent == [(274, HIGH)]
    device.release.set()
    await asyncio.gather(first, *others)
    assert device.sent == [(274, HIGH), (258, 150), (346, 8), (258, 148), (262, 1)]
    assert shown(hass, entities["volume_control"])[1] is False
    assert not runtime._waiting


@MODES
async def test_only_directly_following_volumes_replace_each_other(
    mode: str, setup_control: SetupControl
) -> None:
    """A slider sends many values, but only the last one matters."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(*(runtime.async_set_volume(-75 + n / 2) for n in range(12)))
    assert len(runtime._waiting) == 1
    device.release.set()
    await asyncio.gather(first, *others)
    assert device.sent == [(274, HIGH), (258, 139)]


@MODES
async def test_a_failure_drops_everything_behind_it(
    mode: str, setup_control: SetupControl
) -> None:
    """A lower volume that failed must not be followed by a louder output."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    device.unanswered.add((274, HIGH))
    device.ignored.add((274, HIGH))
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(
        runtime.async_set_volume(-80), runtime.async_set_route(264, LO_BAL)
    )
    device.fault = "ignored_setting"
    device.release.set()
    results = failures(await asyncio.gather(first, *others, return_exceptions=True))
    assert results[0] is not None
    assert results[1:] == [str(coordinator.DROPPED)] * 2
    assert device.sent == [(274, HIGH)]
    assert not runtime._waiting


@MODES
async def test_a_waiting_change_that_fails_drops_the_ones_behind_it(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    # Louder than the limit, which is refused when its turn comes.
    others = await later(
        runtime.async_set_volume(-40), runtime.async_set_setting(346, 8)
    )
    device.release.set()
    results = failures(await asyncio.gather(first, *others, return_exceptions=True))
    assert results[0] is None
    assert results[1] is not None and "maximum" in results[1]
    assert results[2] == str(coordinator.DROPPED)
    assert device.sent == [(274, HIGH)]


@MODES
async def test_mute_goes_first_and_ends_what_would_unmute(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(
        runtime.async_set_setting(368, 1),
        runtime.async_set_volume(-70),
        runtime.async_set_setting(346, 8),
        runtime.async_set_mute(1),
    )
    with pytest.raises(HomeAssistantError, match="Mute was requested"):
        await runtime.async_set_volume(-90)
    device.release.set()
    results = failures(await asyncio.gather(first, *others, return_exceptions=True))
    # What was requested after the volume may rely on it.
    assert results == [None, None, *[str(coordinator.MUTE_REQUESTED)] * 2, None]
    assert device.sent == [(274, HIGH), MUTED, (368, 1)]
    assert device.mute == 1 and device.settings["volume"] == 151


@MODES
async def test_mute_ends_a_button_that_would_unmute(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.mute = 1
    device.settings["remote_a_key_function"] = 5
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    device.hold = asyncio.Event()
    (button,) = await later(runtime.async_run_action(384))
    await reached(device.entered)
    (mute,) = await later(runtime.async_set_mute(1))
    device.hold.set()
    results = failures(await asyncio.gather(button, mute, return_exceptions=True))
    assert results[0] is not None and results[1] is None
    assert (384, 0) not in device.sent
    assert device.mute == 1


@MODES
async def test_mute_is_sent_even_if_the_running_change_fails(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    device.fault = "ignored_setting"
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(runtime.async_set_setting(346, 8), runtime.async_set_mute(1))
    device.release.set()
    results = failures(await asyncio.gather(first, *others, return_exceptions=True))
    assert results[0] is not None and results[1] == str(coordinator.DROPPED)
    assert (346, 8) not in device.sent
    # Mute may report that the connection ended, but is never dropped silently.
    assert (results[2] is None) == (device.mute == 1)


@MODES
async def test_standby_ends_the_waiting_changes(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(
        runtime.async_set_volume(-70),
        runtime.async_set_setting(346, 8),
        runtime.async_set_power(0),
    )
    device.release.set()
    results = failures(await asyncio.gather(first, *others, return_exceptions=True))
    assert results[0] is results[3] is None
    assert results[1:3] == [str(coordinator.STANDBY_REQUESTED)] * 2
    assert [step[0] for step in device.sent] == [274, 256]


@MODES
@pytest.mark.parametrize("volume,allowed", [(-70, True), (-65, False)])
async def test_a_waiting_volume_obeys_the_limit_of_the_new_output(
    mode: str, volume: float, allowed: bool, setup_control: SetupControl
) -> None:
    """The limit of the output at the time of sending counts, not of the request."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    route = await hold(device, (264, LO_BAL), runtime.async_set_route(264, LO_BAL))
    (volume_task,) = await later(runtime.async_set_volume(volume))
    device.release.set()
    results = failures(await asyncio.gather(route, volume_task, return_exceptions=True))
    assert results[0] is None and (results[1] is None) == allowed
    assert device.sent == [(264, LO_BAL)] + [(258, 140)] * allowed
    assert device.settings["volume"] == (140 if allowed else 151)


@MODES
@pytest.mark.parametrize("volume,sent", [(-70.0, (258, 70)), (-70.5, None)])
async def test_a_waiting_volume_uses_the_step_at_its_turn(
    mode: str,
    volume: float,
    sent: tuple[int, int] | None,
    setup_control: SetupControl,
) -> None:
    """The same number means half or whole decibels depending on the step."""
    device = RecallDevice()
    device.settings["volume"] = 150
    device.step_status_delay = 0.01
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    step = await hold(device, (370, 1), runtime.async_set_setting(370, 1))
    (volume_task,) = await later(runtime.async_set_volume(volume))
    device.release.set()
    results = failures(await asyncio.gather(step, volume_task, return_exceptions=True))
    assert results[0] is None and (results[1] is None) == (sent is not None)
    assert device.sent == [(370, 1), *([sent] if sent else [])]


@MODES
async def test_a_change_at_the_device_ends_the_waiting_volume(
    mode: str, simulation: Simulation, setup_control: SetupControl
) -> None:
    """The user requested it for the output that was shown."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    (volume,) = await later(runtime.async_set_volume(-70))
    device.settings["output_type"] = LO_BAL
    simulation.clients[-1].emit(
        event_frame(264, output_type=LO_BAL, volume=151, step=0)
    )
    device.release.set()
    results = failures(await asyncio.gather(first, volume, return_exceptions=True))
    assert results[1] is not None
    assert device.sent == [(274, HIGH)]
    assert device.settings["volume"] == 151


@MODES
async def test_too_many_waiting_changes_are_refused(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    with patch.object(coordinator, "MAX_WAITING", 2):
        others = await later(
            runtime.async_set_setting(346, 8), runtime.async_set_setting(368, 1)
        )
        with pytest.raises(HomeAssistantError, match="Too many"):
            await runtime.async_set_setting(274, LOW)
        # Not mute, which must always be possible.
        others += await later(runtime.async_set_mute(1))
    device.release.set()
    await asyncio.gather(first, *others)
    assert device.sent == [(274, HIGH), MUTED, (346, 8), (368, 1)]


@MODES
@pytest.mark.parametrize("position", [0, 1])
async def test_cancelling_a_waiting_change_drops_the_ones_behind_it(
    mode: str, position: int, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(
        runtime.async_set_setting(346, 8), runtime.async_set_setting(368, 1)
    )
    others[position].cancel()
    await settle()
    device.release.set()
    results = await asyncio.gather(first, *others, return_exceptions=True)
    assert results[0] is None
    assert isinstance(results[1 + position], asyncio.CancelledError)
    if position == 0:
        assert str(results[2]) == str(coordinator.DROPPED)
        assert isinstance(results[2], HomeAssistantError)
        assert results[2].translation_key == "dropped"
        assert device.sent == [(274, HIGH)]
    else:
        assert results[1] is None
        assert device.sent == [(274, HIGH), (346, 8)]


async def test_a_waiting_change_needs_no_second_reading(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    """The status that confirmed one change also precedes the next one."""
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    others = await later(
        runtime.async_set_setting(346, 8), runtime.async_set_volume(-70)
    )
    device.release.set()
    await asyncio.gather(first, *others)
    commands = simulation.clients[-1].commands
    held = commands.index(274)
    assert commands[held:] == [274, 278, 346, 278, 258, 278]


@pytest.mark.parametrize(
    "event",
    [
        event_frame(260, is_mute=True),
        event_frame(264, output_type=LO_BAL, volume=151, step=0),
        event_frame(258, volume=160),
    ],
    ids=["mute", "output", "volume"],
)
async def test_a_volume_without_reading_first_obeys_a_preceding_event(
    simulation: Simulation, event: bytes, setup_control: SetupControl
) -> None:
    """Persistent mode relies on events, so an event before the command must count."""
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    runtime = entry.runtime_data
    with patch.object(coordinator, "VOLUME_COALESCE", 0.02):
        (volume,) = await later(runtime.async_set_volume(-70))
        simulation.clients[-1].emit(event)
        (result,) = failures(await asyncio.gather(volume, return_exceptions=True))
    assert result is not None
    assert device.sent == []


async def test_a_volume_reads_first_if_the_last_status_is_old(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    before = len(simulation.clients[-1].commands)
    with old_status():
        await entry.runtime_data.async_set_volume(-70)
    assert simulation.clients[-1].commands[before:] == [278, 258, 278]


async def test_a_volume_without_reading_first_obeys_the_limit(
    setup_control: SetupControl,
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    with pytest.raises(HomeAssistantError, match="maximum"):
        await entry.runtime_data.async_set_volume(-49.5)
    await entry.runtime_data.async_set_volume(-50)
    assert device.sent == [(258, 100)]


@MODES
@pytest.mark.parametrize("volume", [-70, -40])
async def test_standby_revokes_a_volume_that_is_not_sent_yet(
    mode: str, volume: float, setup_control: SetupControl
) -> None:
    """Neither the volume nor its failure may come between."""
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    tasks = await later(runtime.async_set_volume(volume), runtime.async_set_power(0))
    results = failures(await asyncio.gather(*tasks, return_exceptions=True))
    assert results[0] is not None and results[1] is None
    assert [step[0] for step in device.sent] == [256]


async def test_a_volume_revoked_by_the_device_ends_what_relies_on_it(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    """At once, and without ending what is requested afterwards."""
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    runtime = entry.runtime_data
    before = await later(
        runtime.async_set_volume(-80), runtime.async_set_route(264, LO_BAL)
    )
    simulation.clients[-1].emit(event_frame(330, peq_index=2))
    after = await later(
        runtime.async_set_setting(274, HIGH), runtime.async_set_setting(346, 8)
    )
    results = failures(await asyncio.gather(*before, *after, return_exceptions=True))
    assert results[1] == str(coordinator.DROPPED)
    assert results[0] is not None and results[2:] == [None, None]
    assert device.sent == [(274, HIGH), (346, 8)]


@MODES
async def test_a_volume_can_follow_a_wake_that_ends_the_mute(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings["is_on"] = 0
    device.mute = 1
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    wake = await hold(device, (256, 1), runtime.async_set_power(1))
    (volume,) = await later(runtime.async_set_volume(-70))
    device.release.set()
    await asyncio.gather(wake, volume)
    assert device.sent == [(256, 1), (258, 140)]
    assert device.mute == 0


@MODES
async def test_a_volume_can_follow_a_step_change_with_a_hidden_half_decibel(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings |= {"step": 1, "volume": 75}
    device.changed_after[370] = {"volume": 151}
    device.step_status_delay = 0.01
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    step = await hold(device, (370, 0), runtime.async_set_setting(370, 0))
    (volume,) = await later(runtime.async_set_volume(-70.5))
    device.release.set()
    await asyncio.gather(step, volume)
    assert device.sent == [(370, 0), (258, 141)]


@MODES
async def test_an_invalid_volume_ends_the_waiting_one(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    runtime = entry.runtime_data
    first = await hold(device, (274, HIGH), runtime.async_set_setting(274, HIGH))
    (volume,) = await later(runtime.async_set_volume(-60))
    with pytest.raises(HomeAssistantError):
        await runtime.async_set_volume(-200)
    device.release.set()
    results = failures(await asyncio.gather(first, volume, return_exceptions=True))
    assert results == [None, "Volume request invalidated"]
    assert device.sent == [(274, HIGH)]


async def test_a_repeated_volume_does_not_count_as_a_status_read(
    simulation: Simulation, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    runtime = entry.runtime_data
    before = runtime.last_success, len(simulation.clients[-1].commands)
    await runtime.async_set_volume(-75.5)
    assert (runtime.last_success, len(simulation.clients[-1].commands)) == before
