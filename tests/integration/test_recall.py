"""Exercise changes that recall an unknown level, and the option that allows them."""

import asyncio
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.exceptions import HomeAssistantError

from custom_components.topping_control import coordinator, persistent, transport

from .conftest import (
    SetupControl,
    SimulatedGatt,
    Simulation,
    decode_request,
    entity_ids,
    event_frame,
    peq_content,
    reached,
    response_frame,
    wait_until,
)
from .test_control import ControlDevice, select

type Step = tuple[int, int]
FIELDS = {
    262: "input_type",
    264: "output_type",
    288: "mode",
    376: "volume_memory_mode",
}
MUTE, UNMUTE = (260, 1), (260, 0)
# -50 dB on every output, while the simulated device starts at -75.5 dB.
LIMITS = dict.fromkeys(
    (
        "max_volume_hpa_se",
        "max_volume_hpa_bal",
        "max_volume_lo_se",
        "max_volume_lo_bal",
    ),
    100,
)
LOUD, ALLOWED = 60, 120


class RecallDevice(ControlDevice):
    """Recall stored settings, and fail at a chosen step of the sequence."""

    def __init__(self) -> None:
        super().__init__()
        self.settings |= {
            "input_type": 0,
            "output_type": 4,
            "volume_memory_mode": 2,
            "input_options": 15,
            "output_options": 127,
        }
        # Settings applied together with a command, and the steps that go wrong.
        self.recalled: dict[int, dict[str, object]] = {}
        self.ignored: set[Step] = set()
        self.unanswered: set[Step] = set()
        self.unmutes: set[int] = set()
        # A reported level in the reply which differs from the later status.
        self.replied_volume: int | None = None
        # The balance changes at the device while the result is being read.
        self.balance_during_status = False
        self.held: Step | None = None
        self.release = asyncio.Event()
        self.reached_step = asyncio.Event()
        self.sent: list[Step] = []
        # Whether the device was muted when each command arrived.
        self.muted_at: list[int] = []

    def configure(self, gatt: SimulatedGatt) -> None:
        super().configure(gatt)
        base = gatt.client.write_gatt_char.side_effect

        async def transmit(
            characteristic: Any, payload: bytes, *, response: bool
        ) -> None:
            request = decode_request(payload)
            command, data = request["cmd"], request["data"]
            if command == 278:
                if self.balance_during_status and any(s[0] == 264 for s in self.sent):
                    self.balance_during_status = False
                    gatt.emit(event_frame(350, balance=40))
                await base(characteristic, payload, response=response)
                return
            if command == 334:
                gatt.peq_queries += 1
                reply = {**request, "type": 1, "data": peq_content(1)}
                gatt.emit(response_frame(reply))
                return
            step = (command, next(iter(data.values()), 0))
            self.sent.append(step)
            self.muted_at.append(self.mute)
            gatt.expected_setters.append(step)
            if step == self.held:
                self.reached_step.set()
                await self.release.wait()
            if command == 260:
                if step not in self.ignored:
                    self.mute = step[1]
                    gatt.emit(event_frame(260, is_mute=bool(self.mute)))
            elif command in FIELDS or not data:
                if step not in self.ignored:
                    self.apply(gatt, command, data)
            else:
                await base(characteristic, payload, response=response)
                return
            if step in self.unanswered:
                return
            if command in (262, 264):
                data = {
                    **data,
                    "volume": self.replied_volume or self.settings["volume"],
                    "step": self.settings["step"],
                }
            gatt.emit(response_frame({**request, "type": 1, "data": data}))

        gatt.client.write_gatt_char.side_effect = transmit

    def apply(self, gatt: SimulatedGatt, command: int, data: dict[str, object]) -> None:
        recalled = self.recalled.get(command, {})
        if command in self.unmutes:
            self.mute = 0
            gatt.emit(event_frame(260, is_mute=False))
        self.settings.update(data)
        if command not in (302, 304):
            self.settings.update(recalled)
            return

        # Recorded: a scene is applied, and reported, some time after its reply.
        def apply_later() -> None:
            self.settings.update(recalled)
            if gatt.client.is_connected:
                gatt.emit(event_frame(405, trigger_out=0))
                gatt.emit(event_frame(262, input_type=self.settings["input_type"]))
                gatt.emit(event_frame(264, output_type=self.settings["output_type"]))
                gatt.emit(event_frame(336, enable=True))

        gatt.timers.append(asyncio.get_running_loop().call_later(0.03, apply_later))


@pytest.fixture(autouse=True)
def short_waits() -> Any:
    with (
        patch.object(transport, "SCENE_SETTLE", 0.1),
        patch.object(transport, "RECALL_SETTLE", 0.01),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.3),
        patch.object(persistent, "BACKOFF", (0.05,)),
        patch.object(coordinator, "CONTROL_RECOVERY_DELAY", 0.05),
    ):
        yield


async def press(hass: HomeAssistant, entity_id: str) -> None:
    await hass.services.async_call(
        "button", "press", {"entity_id": entity_id}, blocking=True
    )


# Entity, option (None for a button), step on the wire and needed settings.
CASES = [
    ("volume_memory_mode_control", "follow_input", (376, 0), {}),
    ("output_control", "LO BAL", (264, 6), {"volume_memory_mode": 1}),
    ("input_control", "OPT", (262, 1), {"volume_memory_mode": 0}),
    ("scene_c1", None, (302, 0), {}),
    ("scene_c2", None, (304, 0), {}),
    ("button_a", None, (384, 0), {"remote_a_key_function": 1}),
    ("button_b", None, (386, 0), {"remote_b_key_function": 0}),
]
MODES = pytest.mark.parametrize("mode", ["fresh", "persistent"])
EACH_CASE = pytest.mark.parametrize("key,option,step,context", CASES)


async def request(hass: HomeAssistant, entity_id: str, option: str | None) -> None:
    if option is None:
        await press(hass, entity_id)
    else:
        await select(hass, entity_id, option)


@MODES
@EACH_CASE
async def test_default_option_only_allows_loud_changes_under_mute(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    key: str,
    option: str | None,
    step: Step,
    context: dict[str, object],
) -> None:
    device = RecallDevice()
    device.settings |= context
    device.recalled[step[0]] = {"volume": LOUD}
    # The option is not stored, like in an entry of an earlier version.
    entry = await setup_control(device.configure, mode, **LIMITS)
    entities = entity_ids(hass, entry)
    with pytest.raises(HomeAssistantError, match="mute the device first"):
        await request(hass, entities[key], option)
    assert device.sent == []
    assert entry.runtime_data.control_available
    await entry.runtime_data.async_set_mute(1)
    await request(hass, entities[key], option)
    assert device.sent == [MUTE, step]
    assert device.mute == 1
    assert hass.states.is_state(entities["mute_control"], "on")
    assert hass.states.is_state(entities["volume"], str(-LOUD / 2))
    with pytest.raises(HomeAssistantError, match="exceeds the configured maximum"):
        await entry.runtime_data.async_set_mute(0)
    assert device.sent == [MUTE, step]


@MODES
@EACH_CASE
@pytest.mark.parametrize("volume", [LOUD, ALLOWED])
async def test_within_limits_the_result_decides_about_unmuting(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    key: str,
    option: str | None,
    step: Step,
    context: dict[str, object],
    volume: int,
) -> None:
    device = RecallDevice()
    device.settings |= context
    device.recalled[step[0]] = {"volume": volume}
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    entities = entity_ids(hass, entry)
    if volume == LOUD:
        with pytest.raises(HomeAssistantError, match=r"stays muted: .*maximum"):
            await request(hass, entities[key], option)
        assert device.sent == [MUTE, step]
    else:
        await request(hass, entities[key], option)
        assert device.sent == [MUTE, step, UNMUTE]
    assert device.muted_at[1] == 1
    assert device.mute == (volume == LOUD)
    # The result is shown in both cases, and control stays available.
    assert hass.states.is_state(
        entities["mute_control"], "on" if device.mute else "off"
    )
    assert hass.states.is_state(entities["volume"], str(-volume / 2))
    assert entry.runtime_data.control_available
    if volume == LOUD:
        # Mute can be ended as soon as the level is allowed again.
        device.settings["volume"] = ALLOWED
        await entry.runtime_data.async_request_refresh()
        await wait_until(lambda: entry.runtime_data.data.raw["volume"] == ALLOWED)
        await entry.runtime_data.async_set_mute(0)
        assert device.mute == 0


@MODES
@EACH_CASE
async def test_without_protection_one_command_is_sent(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    key: str,
    option: str | None,
    step: Step,
    context: dict[str, object],
) -> None:
    device = RecallDevice()
    device.settings |= context
    device.recalled[step[0]] = {"volume": LOUD}
    entry = await setup_control(device.configure, mode, loud_changes="any")
    entities = entity_ids(hass, entry)
    await request(hass, entities[key], option)
    assert device.sent == [step]
    assert device.mute == 0
    assert hass.states.is_state(entities["volume"], str(-LOUD / 2))


@MODES
@pytest.mark.parametrize(
    "ignored,unanswered,unmutes,sent,muted",
    [
        # The temporary mute has no effect: the loud command is never sent.
        ({MUTE}, set(), set(), [MUTE], 0),
        ({MUTE}, {MUTE}, set(), [MUTE], 0),
        # The mute took effect, but its reply was lost.
        (set(), {MUTE}, set(), [MUTE], 1),
        # The change is ignored, or its reply is lost.
        ({(376, 0)}, set(), set(), [MUTE, (376, 0)], 1),
        (set(), {(376, 0)}, set(), [MUTE, (376, 0)], 1),
        # The device unexpectedly cancels the mute during the change.
        (set(), set(), {376}, [MUTE, (376, 0)], 0),
        # Unmuting has no effect, or its reply is lost.
        ({UNMUTE}, set(), set(), [MUTE, (376, 0), UNMUTE], 1),
        (set(), {UNMUTE}, set(), [MUTE, (376, 0), UNMUTE], 0),
    ],
)
async def test_a_failed_step_stops_the_sequence_and_is_never_repeated(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
    ignored: set[Step],
    unanswered: set[Step],
    unmutes: set[int],
    sent: list[Step],
    muted: int,
) -> None:
    device = RecallDevice()
    device.recalled[376] = {"volume": ALLOWED}
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    device.ignored, device.unanswered, device.unmutes = ignored, unanswered, unmutes
    entity = entity_ids(hass, entry)["volume_memory_mode_control"]
    failed = simulation.clients[-1]
    with pytest.raises(HomeAssistantError, match="may still be muted"):
        await select(hass, entity, "follow_input")
    assert not entry.runtime_data.control_available
    assert device.sent == sent
    # Only a new status opens control again. Nothing is sent to the device before.
    await wait_until(
        lambda: (
            simulation.clients[-1] is not failed
            and entry.runtime_data.control_available
        )
    )
    assert device.sent == sent
    assert device.mute == muted
    assert entry.runtime_data.data.raw["is_mute"] == muted


@MODES
@pytest.mark.parametrize("held", [MUTE, (376, 0)])
@pytest.mark.parametrize("stop", ["cancel", "unload"])
async def test_an_interrupted_sequence_never_unmutes(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    held: Step,
    stop: str,
) -> None:
    device = RecallDevice()
    device.recalled[376] = {"volume": ALLOWED}
    device.held = held
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    call = hass.async_create_task(
        entry.runtime_data.async_set_setting(376, 0), eager_start=True
    )
    await reached(device.reached_step)
    if stop == "cancel":
        call.cancel()
    unload = (
        hass.async_create_task(hass.config_entries.async_unload(entry.entry_id))
        if stop == "unload"
        else None
    )
    await asyncio.sleep(0)
    device.release.set()
    with pytest.raises((asyncio.CancelledError, HomeAssistantError)):
        await call
    if unload is not None:
        assert await unload
    await asyncio.sleep(0.05)
    assert device.sent == ([MUTE] if held == MUTE else [MUTE, (376, 0)])


@MODES
@pytest.mark.parametrize("loud", ["muted", "limits", "any"])
@pytest.mark.parametrize(
    # Brightness, Output Select and Mute need different protection.
    "shown,actual",
    [(3, 1), (3, 5), (1, 5), (1, 3)],
)
async def test_a_button_reassigned_on_the_device_is_refused(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    loud: str,
    shown: int,
    actual: int,
) -> None:
    device = RecallDevice()
    device.settings["remote_a_key_function"] = shown
    device.mute = int(loud == "muted")
    entry = await setup_control(device.configure, mode, loud_changes=loud, **LIMITS)
    entity = entity_ids(hass, entry)["button_a"]
    device.settings["remote_a_key_function"] = actual
    with pytest.raises(HomeAssistantError, match="changed"):
        await press(hass, entity)
    assert device.sent == []


@MODES
@pytest.mark.parametrize("loud,muted", [("limits", 1), ("any", 0)])
async def test_a_mute_request_during_the_sequence_wins(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    loud: str,
    muted: int,
) -> None:
    device = RecallDevice()
    device.recalled[376] = {"volume": ALLOWED}
    device.held = (376, 0)
    entry = await setup_control(device.configure, mode, loud_changes=loud, **LIMITS)
    change = hass.async_create_task(
        entry.runtime_data.async_set_setting(376, 0), eager_start=True
    )
    await reached(device.reached_step)
    mute = hass.async_create_task(
        entry.runtime_data.async_set_mute(1), eager_start=True
    )
    await asyncio.sleep(0)
    device.release.set()
    if muted:
        with pytest.raises(HomeAssistantError, match="stays muted: Mute was requested"):
            await change
    else:
        await change
    await mute
    # Already muted by the sequence, or muted right after the change.
    assert device.sent == ([MUTE, (376, 0)] if muted else [(376, 0), MUTE])
    assert device.mute == 1
    assert hass.states.is_state(entity_ids(hass, entry)["mute_control"], "on")


@MODES
@pytest.mark.parametrize("fault", ["replied_volume", "balance_during_status"])
async def test_a_result_that_is_still_changing_is_not_unmuted(
    hass: HomeAssistant, mode: str, setup_control: SetupControl, fault: str
) -> None:
    device = RecallDevice()
    device.settings["volume_memory_mode"] = 1
    device.recalled[264] = {"volume": ALLOWED}
    setattr(device, fault, LOUD if fault == "replied_volume" else True)
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    with pytest.raises(HomeAssistantError, match="may still be muted"):
        await select(hass, entity_ids(hass, entry)["output_control"], "LO BAL")
    assert device.sent == [MUTE, (264, 6)]
    assert device.mute == 1


@MODES
async def test_a_scene_that_can_recall_a_level_by_itself_stays_muted(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.recalled[302] = {"volume_memory_mode": 0, "input_option": 0}
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    with pytest.raises(HomeAssistantError, match=r"stays muted: .*automatically"):
        await press(hass, entity_ids(hass, entry)["scene_c1"])
    assert device.sent == [MUTE, (302, 0)]


# At high gain, an input change counts as a recall with volume memory on Output too.
AUTOMATIC = {"input_option": 0, "headphone_gain": 1, "volume_memory_mode": 1}
HIGH_LIMITS = {**LIMITS, "max_volume_hpa_se_high": 100, "max_volume_hpa_bal_high": 100}


@MODES
@pytest.mark.parametrize(
    "key,field,harmless,option",
    [
        ("input_option_control", "input_option", 1, "auto_detect"),
        ("headphone_gain_control", "headphone_gain", 0, "high"),
        ("volume_memory_mode_control", "volume_memory_mode", 2, "follow_output"),
    ],
)
async def test_automatic_inputs_at_high_gain_are_refused_with_memory_on_output(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    key: str,
    field: str,
    harmless: int,
    option: str,
) -> None:
    device = RecallDevice()
    device.settings |= {**AUTOMATIC, field: harmless}
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", **HIGH_LIMITS
    )
    with pytest.raises(HomeAssistantError, match="follows the output at high gain"):
        await select(hass, entity_ids(hass, entry)[key], option)
    assert device.sent == []


@MODES
async def test_a_scene_ending_with_automatic_inputs_at_high_gain_stays_muted(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.recalled[302] = dict(AUTOMATIC)
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", **HIGH_LIMITS
    )
    with pytest.raises(HomeAssistantError, match=r"stays muted: .*at high gain"):
        await press(hass, entity_ids(hass, entry)["scene_c1"])
    assert device.sent == [MUTE, (302, 0)]
    # The user can still decide to unmute it.
    await entry.runtime_data.async_set_mute(0)
    assert device.sent[2:] == [UNMUTE]


@MODES
@pytest.mark.parametrize(
    "key,option,sent",
    [
        ("input_option_control", "manual_selection", [(362, 1)]),
        ("headphone_gain_control", "low", [(354, 0)]),
        ("volume_memory_mode_control", "disabled", [MUTE, (376, 2), UNMUTE]),
    ],
)
async def test_a_device_with_automatic_inputs_at_high_gain_stays_controllable(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    key: str,
    option: str,
    sent: list[Step],
) -> None:
    device = RecallDevice()
    device.settings |= AUTOMATIC
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", **HIGH_LIMITS
    )
    entities, runtime = entity_ids(hass, entry), entry.runtime_data
    with pytest.raises(HomeAssistantError, match="follows the output at high gain"):
        await select(hass, entities["input_control"], "OPT")
    # It was not muted for a change that would have left it muted.
    assert device.sent == []
    await runtime.async_set_volume(-60)
    await runtime.async_set_mute(1)
    await runtime.async_set_mute(0)
    assert device.sent == [(258, 120), MUTE, UNMUTE]
    await select(hass, entities[key], option)
    assert device.sent[3:] == sent


@MODES
async def test_a_scene_is_read_after_it_was_applied_completely(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.recalled[304] = {
        "volume": 110,
        "input_type": 1,
        "output_type": 6,
        "input_options": 11,
        "output_options": 84,
        "volume_memory_mode": 1,
        "headphone_gain": 1,
    }
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    entities = entity_ids(hass, entry)
    await press(hass, entities["scene_c2"])
    assert device.sent == [MUTE, (304, 0), UNMUTE]
    for key, state in (
        ("input_control", "OPT"),
        ("output_control", "LO BAL"),
        ("volume_memory_mode_control", "follow_output"),
        ("volume", "-55.0"),
    ):
        assert hass.states.is_state(entities[key], state)


@MODES
@pytest.mark.parametrize(
    "recalled,limits",
    [
        # The new output has no limit, or needs its high-gain limit.
        ({"output_type": 6}, {"max_volume_hpa_bal": 100}),
        ({"headphone_gain": 1}, LIMITS),
    ],
)
async def test_a_scene_without_a_matching_limit_stays_muted(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    recalled: dict[str, object],
    limits: dict[str, int],
) -> None:
    device = RecallDevice()
    device.recalled[302] = recalled
    entry = await setup_control(device.configure, mode, loud_changes="limits", **limits)
    with pytest.raises(HomeAssistantError, match=r"stays muted: .*volume limit"):
        await press(hass, entity_ids(hass, entry)["scene_c1"])
    assert device.sent == [MUTE, (302, 0)]
    assert device.mute == 1


@MODES
@pytest.mark.parametrize("loud", ["limits", "any"])
async def test_a_scene_ending_in_an_unsupported_state_stops_control(
    hass: HomeAssistant, mode: str, setup_control: SetupControl, loud: str
) -> None:
    device = RecallDevice()
    device.recalled[302] = {"is_on": 0}
    entry = await setup_control(device.configure, mode, loud_changes=loud, **LIMITS)
    with pytest.raises(HomeAssistantError):
        await press(hass, entity_ids(hass, entry)["scene_c1"])
    assert not entry.runtime_data.control_available
    assert device.sent == ([MUTE] if loud == "limits" else []) + [(302, 0)]


@MODES
async def test_line_out_mode_needs_a_zero_limit_and_returns(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings["output_type"] = 6
    device.recalled[288] = {"volume": 0}
    entry = await setup_control(
        device.configure, mode, loud_changes="limits", max_volume_lo_bal=0
    )
    entities = entity_ids(hass, entry)
    await select(hass, entities["mode_control"], "dac")
    assert device.sent == [MUTE, (288, 1), UNMUTE]
    assert hass.states.is_state(entities["output_mode"], "dac")
    device.recalled[288] = {"volume": 151}
    await select(hass, entities["mode_control"], "preamp")
    assert device.sent[3:] == [MUTE, (288, 0), UNMUTE]
    assert hass.states.is_state(entities["volume"], "-75.5")


@MODES
@pytest.mark.parametrize("loud", ["muted", "limits", "any"])
@pytest.mark.parametrize(
    "key,option,change,way_back",
    [
        ("output_control", "HPA BAL", (264, 4), ("LO BAL", (264, 6))),
        ("input_control", "OPT", (262, 1), ("USB", (262, 0))),
    ],
)
async def test_the_route_change_after_dac_mode_recalls_a_level(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    loud: str,
    key: str,
    option: str,
    change: Step,
    way_back: tuple[str, Step],
) -> None:
    """Recorded: this happens with volume memory disabled, after any volume change."""
    device = RecallDevice()
    device.settings |= {"output_type": 6, "mode": 1, "volume": 0}
    device.mute = 1
    device.recalled[288] = {"volume": 151}
    device.recalled[change[0]] = {"volume": LOUD}
    entry = await setup_control(device.configure, mode, loud_changes=loud, **LIMITS)
    entities = entity_ids(hass, entry)
    await select(hass, entities["mode_control"], "preamp")
    await entry.runtime_data.async_set_mute(0)
    await entry.runtime_data.async_set_volume(-76)
    # A reload does not change what the device recalls.
    assert await hass.config_entries.async_reload(entry.entry_id)
    await wait_until(lambda: entry.runtime_data.control_available)
    device.sent.clear()

    if loud == "any":
        await select(hass, entities[key], option)
        assert device.sent == [change]
    elif loud == "limits":
        with pytest.raises(HomeAssistantError, match="stays muted"):
            await select(hass, entities[key], option)
        assert device.sent == [MUTE, change]
        assert device.mute == 1
    else:
        with pytest.raises(HomeAssistantError, match="mute the device first"):
            await select(hass, entities[key], option)
        assert device.sent == []
        await entry.runtime_data.async_set_mute(1)
        await select(hass, entities[key], option)
        assert device.sent == [MUTE, change]
    assert hass.states.is_state(entities["volume"], str(-LOUD / 2))

    # The level is the general one again, so later changes keep it.
    device.recalled.clear()
    device.settings["volume"] = 151
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: hass.states.is_state(entities["volume"], "-75.5"))
    if device.mute:
        await entry.runtime_data.async_set_mute(0)
    device.sent.clear()
    await select(hass, entities[key], way_back[0])
    assert device.sent == [way_back[1]]


@MODES
async def test_routes_stay_available_in_dac_mode(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """Every level in DAC mode is the fixed one, so nothing unknown is recalled."""
    device = RecallDevice()
    device.settings |= {"output_type": 6, "mode": 1, "volume": 0}
    entry = await setup_control(
        device.configure, mode, max_volume_lo_se=0, max_volume_lo_bal=0
    )
    entities = entity_ids(hass, entry)
    await select(hass, entities["output_control"], "LO ALL")
    await select(hass, entities["input_control"], "OPT")
    assert device.sent == [(264, 2), (262, 1)]


@MODES
async def test_a_route_changed_before_leaving_dac_mode_does_not_end_the_protection(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """The device can be changed between two status reads."""
    device = RecallDevice()
    device.settings |= {"output_type": 6, "mode": 1, "volume": 0}
    entry = await setup_control(device.configure, mode, **LIMITS)
    entities = entity_ids(hass, entry)
    device.settings |= {"input_type": 1, "mode": 0, "volume": 151}
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: hass.states.is_state(entities["volume"], "-75.5"))
    with pytest.raises(HomeAssistantError, match="mute the device first"):
        await select(hass, entities["output_control"], "HPA BAL")
    assert device.sent == []


@pytest.mark.parametrize("requested_before", [False, True])
async def test_a_short_visit_to_dac_mode_counts(
    hass: HomeAssistant,
    simulation: Simulation,
    setup_control: SetupControl,
    requested_before: bool,
) -> None:
    """The device returns to Preamp before the status is read again."""
    device = RecallDevice()
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    entity = entity_ids(hass, entry)["output_control"]

    def visit() -> None:
        for value in (1, 0):
            simulation.clients[-1].emit(event_frame(288, mode=value))

    if requested_before:
        async with entry.runtime_data._persistent_monitor._operation:
            task = hass.async_create_task(select(hass, entity, "LO BAL"))
            await wait_until(lambda: entry.runtime_data._intent is not None)
            visit()
        with pytest.raises(HomeAssistantError, match="changed since the request"):
            await task
    else:
        visit()
        with pytest.raises(HomeAssistantError, match="mute the device first"):
            await select(hass, entity, "LO BAL")
    assert device.sent == []


async def test_line_out_mode_is_refused_without_a_zero_limit(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings["output_type"] = 6
    entry = await setup_control(
        device.configure, "fresh", loud_changes="limits", **LIMITS
    )
    with pytest.raises(HomeAssistantError, match="0 dB limit"):
        await select(hass, entity_ids(hass, entry)["mode_control"], "dac")
    assert device.sent == []


@MODES
@pytest.mark.parametrize(
    "function,field,value", [(3, None, 0), (9, "headphone_gain", 1)]
)
async def test_a_button_with_a_known_effect_needs_no_mute(
    hass: HomeAssistant,
    mode: str,
    setup_control: SetupControl,
    function: int,
    field: str | None,
    value: int,
) -> None:
    device = RecallDevice()
    device.settings["remote_a_key_function"] = function
    device.recalled[384] = {} if field is None else {field: value}
    entry = await setup_control(
        device.configure, mode, max_volume_hpa_bal=100, max_volume_hpa_bal_high=100
    )
    await press(hass, entity_ids(hass, entry)["button_a"])
    assert device.sent == [(384, 0)]
    assert device.mute == 0
    assert entry.runtime_data.control_available


async def test_a_button_without_a_known_function_is_unavailable(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings["remote_a_key_function"] = 15
    entry = await setup_control(device.configure, "fresh", loud_changes="any")
    entities = entity_ids(hass, entry)
    assert hass.states.is_state(entities["button_a"], "unavailable")
    assert not hass.states.is_state(entities["button_b"], "unavailable")
    with pytest.raises(HomeAssistantError, match="unavailable"):
        await entry.runtime_data.async_run_action(384)
    with pytest.raises(HomeAssistantError, match="Unsupported action"):
        await entry.runtime_data.async_run_action(260)
    assert device.sent == []


@pytest.mark.usefixtures("without_peq_queries")
@MODES
@pytest.mark.parametrize(
    "command,field,recalled",
    [
        (378, "peq_memory_mode", (336, {"enable": False})),
        (392, "crossfeed_memory_mode", (396, {"crossfeed_type": 1})),
    ],
)
async def test_sound_memory_modes_follow_the_rules_of_sound_effects(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
    command: int,
    field: str,
    recalled: tuple[int, dict[str, object]],
) -> None:
    device = ControlDevice()
    device.settings |= {field: 1}
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    entity = entity_ids(hass, entry)[f"{field}_control"]
    if mode == "persistent":
        entry.runtime_data.peq.reported["peq_index"] = 3
    # A recalled PEQ state is reported. A recalled crossfeed type only shows in the
    # next full status.
    if command == 378:
        device.events_after = {command: [recalled]}
    else:
        device.changed_after = {command: recalled[1]}
    await select(hass, entity, "follow_input")
    simulation.clients[-1].expected_setters.append((command, 0))
    assert hass.states.is_state(entity, "follow_input")
    assert entry.runtime_data.control_available
    if command == 392:
        assert entry.runtime_data.data.raw["crossfeed_type"] == 1
    if mode == "persistent" and command == 378:
        # On/off is reported, while the recalled slot is unknown.
        assert entry.runtime_data.peq.reported == {"enable": 0}
    device.settings["volume"] = 90
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: entry.runtime_data.data.raw["volume"] == 90)
    with pytest.raises(HomeAssistantError, match="maximum"):
        await select(hass, entity, "disabled")


@pytest.mark.usefixtures("without_peq_queries")
@MODES
async def test_an_input_change_may_recall_peq_and_crossfeed(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    setup_control: SetupControl,
) -> None:
    device = ControlDevice()
    device.settings |= {"peq_memory_mode": 0, "volume_memory_mode": 2}
    device.fault = "input_peq_event"
    entry = await setup_control(device.configure, mode, max_volume_hpa_bal=100)
    peq_state = entry.runtime_data.peq.reported
    peq_state["peq_index"] = 3
    await select(hass, entity_ids(hass, entry)["input_control"], "OPT")
    simulation.clients[-1].expected_setters.append((262, 1))
    assert entry.runtime_data.control_available
    if mode == "persistent":
        # Only the slot which the device reported for the new input counts.
        assert peq_state.get("peq_index") != 3


async def test_headphone_output_in_dac_mode_only_offers_the_way_back(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings["mode"] = 1
    entry = await setup_control(device.configure, "fresh")
    entities = entity_ids(hass, entry)
    for key in ("input_control", "output_control", "volume_control", "scene_c1"):
        assert hass.states.is_state(entities[key], "unavailable")
    await entry.runtime_data.async_set_mute(1)
    await select(hass, entities["mode_control"], "preamp")
    assert device.sent == [MUTE, (288, 0)]
    assert not hass.states.is_state(entities["output_control"], "unavailable")


async def test_the_dialog_offers_the_protected_choice_and_keeps_a_stored_one(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.recalled[376] = {"volume": LOUD}
    entry = await setup_control(device.configure, "fresh")
    assert "loud_changes" not in entry.options
    for chosen, shown in (("any", "muted"), (None, "any"), ("limits", "any")):
        flow = await hass.config_entries.options.async_init(entry.entry_id)
        schema = flow["data_schema"]
        assert schema is not None
        defaults = schema({})
        assert defaults["loud_changes"] == shown
        with pytest.raises(InvalidData):
            await hass.config_entries.options.async_configure(
                flow["flow_id"], {"loud_changes": "always"}
            )
        result = await hass.config_entries.options.async_configure(
            flow["flow_id"], {} if chosen is None else {"loud_changes": chosen}
        )
        assert result["type"] is FlowResultType.CREATE_ENTRY
        await hass.async_block_till_done()
        assert entry.options["loud_changes"] == (chosen or shown)
    # The new choice applies at once: without a limit, nothing is sent.
    assert device.sent == []
    with pytest.raises(HomeAssistantError, match="limit"):
        await select(
            hass, entity_ids(hass, entry)["volume_memory_mode_control"], "follow_input"
        )
    assert device.sent == []


@pytest.mark.parametrize("after_dac", [True, False])
@pytest.mark.parametrize("immediately", [True, False])
async def test_unmuting_after_an_input_change_at_the_device_reads_the_volume(
    simulation: Simulation,
    setup_control: SetupControl,
    after_dac: bool,
    immediately: bool,
) -> None:
    """The input recalls a level without an event for the volume."""
    device = RecallDevice()
    device.mute = 1
    if not after_dac:
        device.settings |= {"headphone_gain": 1, "volume_memory_mode": 1}
    entry = await setup_control(
        device.configure, "persistent", **LIMITS, max_volume_hpa_bal_high=100
    )
    runtime = entry.runtime_data
    if after_dac:
        runtime.note_dac_mode()
        runtime.note_dac_route(runtime.data)
    device.settings |= {"input_type": 1, "volume": 20}
    simulation.clients[-1].emit(event_frame(262, input_type=1))
    if not immediately:
        await asyncio.sleep(0.1)
    with pytest.raises(HomeAssistantError):
        await runtime.async_set_mute(0)
    assert device.sent == []
    assert device.mute == 1


@pytest.mark.parametrize("delay", [0, 0.1])
@pytest.mark.parametrize("scene", [False, True])
async def test_the_mute_shown_right_after_a_wake_at_the_device_is_not_trusted(
    simulation: Simulation,
    setup_control: SetupControl,
    delay: float,
    scene: bool,
) -> None:
    """Recorded: the wake ends mute, but the status reports that slightly later."""
    device = RecallDevice()
    device.mute = 1
    device.settings["is_on"] = 0
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    runtime = entry.runtime_data
    with (
        patch.object(persistent, "WAKE_SETTLE", 0.4),
        patch.object(persistent, "EVENT_DEBOUNCE", 0.01),
        patch.object(persistent, "MIN_REQUEST_INTERVAL", 0.01),
    ):
        device.settings["is_on"] = 1
        simulation.clients[-1].emit(event_frame(256, is_on=True))
        asyncio.get_running_loop().call_later(0.3, setattr, device, "mute", 0)
        await asyncio.sleep(delay)
        if scene:
            with pytest.raises(HomeAssistantError):
                await runtime.async_run_action(302)
            assert device.sent == []
        else:
            await runtime.async_set_mute(1)
            assert device.sent == [MUTE]
            assert device.mute == 1


@pytest.mark.parametrize("case", ["second_wake", "without_event"])
async def test_every_wake_at_the_device_is_waited_for(
    simulation: Simulation, setup_control: SetupControl, case: str
) -> None:
    device = RecallDevice()
    device.mute = 1
    device.settings["is_on"] = 0
    entry = await setup_control(device.configure, "persistent", **LIMITS)
    runtime = entry.runtime_data
    client = simulation.clients[-1]
    loop = asyncio.get_running_loop()
    with (
        patch.object(persistent, "WAKE_SETTLE", 0.4),
        patch.object(persistent, "EVENT_DEBOUNCE", 0.01),
        patch.object(persistent, "MIN_REQUEST_INTERVAL", 0.01),
    ):
        device.settings["is_on"] = 1
        if case == "second_wake":
            client.emit(event_frame(256, is_on=True))
            # The status is already waiting for the first wake.
            await asyncio.sleep(0.2)
            client.emit(event_frame(256, is_on=False))
            client.emit(event_frame(256, is_on=True))
            loop.call_later(0.3, setattr, device, "mute", 0)
        else:
            loop.call_later(0.3, setattr, device, "mute", 0)
            await runtime.async_request_refresh()
        await wait_until(lambda: runtime.data.raw["is_mute"] == 0)
        await runtime.async_set_mute(1)
    assert device.sent == [MUTE]
    assert device.mute == 1


@MODES
async def test_a_scene_with_automatic_inputs_after_dac_mode_stays_muted(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    """The next automatic input change could recall a louder level."""
    device = RecallDevice()
    device.settings |= {"output_type": 6, "mode": 1, "volume": 0, "input_option": 1}
    device.recalled[302] = {"input_option": 0}
    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    device.settings |= {"mode": 0, "volume": 151}
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: entry.runtime_data.data.raw["mode"] == 0)
    with pytest.raises(HomeAssistantError, match="stays muted: After DAC mode"):
        await press(hass, entity_ids(hass, entry)["scene_c1"])
    assert device.sent == [MUTE, (302, 0)]
    assert device.mute == 1


@MODES
async def test_automatic_inputs_are_refused_after_dac_mode(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    device.settings |= {"output_type": 6, "mode": 1, "volume": 0, "input_option": 1}
    entry = await setup_control(device.configure, mode, **LIMITS)
    device.settings |= {"mode": 0, "volume": 151}
    await entry.runtime_data.async_request_refresh()
    await wait_until(lambda: entry.runtime_data.data.raw["mode"] == 0)
    with pytest.raises(HomeAssistantError, match="After DAC mode"):
        await entry.runtime_data.async_set_setting(362, 0)
    assert device.sent == []


@MODES
async def test_an_event_that_contradicts_the_result_prevents_the_unmute(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()

    def apply(gatt: SimulatedGatt, command: int, data: dict[str, object]) -> None:
        device.settings.update(data)
        gatt.emit(event_frame(258, volume=LOUD))

    entry = await setup_control(device.configure, mode, loud_changes="limits", **LIMITS)
    with (
        patch.object(device, "apply", apply),
        pytest.raises(HomeAssistantError),
    ):
        await select(
            hass, entity_ids(hass, entry)["volume_memory_mode_control"], "follow_output"
        )
    assert device.sent == [MUTE, (376, 1)]
    assert device.mute == 1


@MODES
async def test_nothing_is_sent_with_a_status_that_became_too_old(
    mode: str, setup_control: SetupControl
) -> None:
    device = RecallDevice()
    entry = await setup_control(device.configure, mode, **LIMITS)
    with (
        patch.object(transport, "CONTROL_STATUS_MAX_AGE", -1),
        pytest.raises(HomeAssistantError),
    ):
        await entry.runtime_data.async_set_route(262, 1)
    assert device.sent == []
