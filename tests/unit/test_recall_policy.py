"""Check the policy for changes whose resulting level is unknown beforehand."""

import json
import zlib
from pathlib import Path
from typing import Any

import pytest

from custom_components.topping_control.control import (
    LIMIT_KEYS,
    is_recall,
    mutes_first,
    validate_policy,
    validate_recall,
    validate_recalled,
)
from custom_components.topping_control.protocol import (
    CommandAcknowledgement,
    DeviceStatus,
    PersistentDecoder,
    ProtocolError,
    build_request,
    verify_control,
    verify_recall,
)

FIXTURES = Path(__file__).parent / "fixtures"
STATUS: dict[str, Any] = json.loads(
    (FIXTURES / "dx5_ii_status_wire.json").read_bytes()
)["data"]
REMAINING: dict[str, Any] = json.loads(
    (FIXTURES / "dx5_ii_remaining_settings_evidence.json").read_bytes()
)
# Awake, unmuted, -75.5 dB, USB, HPA BAL, PRE, low gain and volume memory disabled.
QUIET = {
    "is_on": 1,
    "is_mute": 0,
    "volume": 151,
    "input_type": 0,
    "output_type": 4,
    "headphone_gain": 0,
    "step": 0,
    "mode": 0,
    "balance": 0,
    "remote_mute": 0,
    "volume_memory_mode": 2,
    "input_options": 15,
    "output_options": 127,
}
ACTIONS = {302, 304, 384, 386}
MODES = ("muted", "limits", "any")
# Command, value and status in which it recalls a level from memory.
LOUD: list[tuple[int, int, dict[str, object]]] = [
    (376, 0, {}),
    (288, 0, {"mode": 1, "output_type": 6, "volume": 0}),
    (302, 0, {}),
    (304, 0, {}),
    (262, 1, {"volume_memory_mode": 0}),
    (264, 6, {"volume_memory_mode": 1}),
    (384, 0, {"remote_a_key_function": 0}),
    (386, 0, {"remote_b_key_function": 1}),
]


def supported(**changes: object) -> DeviceStatus:
    return DeviceStatus({**STATUS, **QUIET, **changes})


def decode_frame(hex_value: str) -> dict[str, Any]:
    """Decode a complete captured frame without the production decoder."""
    message: dict[str, Any] = json.loads(
        zlib.decompress(bytes.fromhex(hex_value)[6:-4], wbits=-15)
    )
    return message


def options(mode: str | None, **limits: int) -> dict[str, object]:
    values: dict[str, object] = {**dict.fromkeys(LIMIT_KEYS, 0), **limits}
    return values if mode is None else {**values, "loud_changes": mode}


def recorded() -> list[tuple[dict[str, Any], DeviceStatus, DeviceStatus]]:
    """Return every recorded recall with the complete status around it."""
    state = {**supported(volume=180, dc_detection_sensitivity=1).raw}
    state |= {"remote_a_key_function": 3}
    result = []
    for step in REMAINING["direct"]:
        if step["group"] not in ("recall", "route", "dac", "scene1", "scene2"):
            if step["group"] != "button":
                continue
            step = {"muted_after": False, **step}
        before = {name: change[0] for name, change in step["changed"].items()}
        after = {name: change[1] for name, change in step["changed"].items()}
        muted = {"is_mute": int(step["muted_after"])}
        old = {**state, **muted, **before}
        state = {**old, **after}
        result.append((step, DeviceStatus(old), DeviceStatus(state)))
    return result


def test_policy_accepts_every_recorded_recall_and_its_result() -> None:
    checked = set()
    for step, before, after in recorded():
        command = step["cmd"]
        value = next(iter(step["data"].values()), 0)
        if command in (378, 392):
            validate_policy(before, command, value, options(None))
            verify_control(before, after, command, value)
        elif is_recall(before, command, value):
            if command == 288 and value == 1 and before.raw["output_type"] == 4:
                # Fixed level is offered for the line outputs only.
                with pytest.raises(ProtocolError, match="balanced line output"):
                    validate_recall(before, command, value, options(None))
            else:
                validate_recall(before, command, value, options(None))
            verify_recall(before, after, command, value)
        else:
            continue
        checked.add(command)
        assert before.raw["is_mute"] == after.raw["is_mute"]
    assert checked == {262, 264, 288, 302, 304, 376, 378, 384, 392}


def test_actions_match_the_captured_frames() -> None:
    captured = {
        record["cmd"]: record
        for record in REMAINING["app_setters"]
        if record["cmd"] in ACTIONS
    }
    assert set(captured) == ACTIONS
    for command, record in captured.items():
        message = decode_frame(record["request"])
        request = build_request(command, 1, {})
        assert decode_frame(request.hex()) == {**message, "session_id": 1}
        assert PersistentDecoder().feed_messages(
            bytes.fromhex(record["reply"]),
            session_id=message["session_id"],
            command=command,
            arguments={},
            strict=True,
        ) == [CommandAcknowledgement(command, message["session_id"])]
        with pytest.raises(ProtocolError):
            build_request(command, 1, {"value": 0})
        for value in (1, False, None):
            with pytest.raises(ProtocolError):
                validate_recall(supported(is_mute=1), command, value, {})  # type: ignore[arg-type]


@pytest.mark.parametrize("command,value,context", LOUD)
def test_a_loud_change_needs_mute_unless_the_option_allows_it(
    command: int, value: int, context: dict[str, object]
) -> None:
    current = supported(**context)
    muted = supported(**{**context, "is_mute": 1})
    assert is_recall(current, command, value)
    # An entry from before this option, or an unknown value, needs mute.
    for mode in (None, "muted", "other"):
        with pytest.raises(ProtocolError, match="mute the device first"):
            validate_recall(current, command, value, options(mode))
        assert not mutes_first(current, command, options(mode))
    for mode in ("limits", "any"):
        validate_recall(current, command, value, options(mode))
    assert mutes_first(current, command, options("limits"))
    assert not mutes_first(current, command, options("any"))
    for mode in MODES:
        validate_recall(muted, command, value, options(mode))
        assert not mutes_first(muted, command, options(mode))
        with pytest.raises(ProtocolError, match="is_on"):
            validate_recall(
                supported(**{**context, "is_on": 0}), command, value, options(mode)
            )
    # The ordinary path must never take over such a change.
    with pytest.raises(ProtocolError):
        validate_policy(current, command, value, options("any"))


@pytest.mark.parametrize("command,value,context", LOUD[:2] + LOUD[4:6])
def test_a_known_output_needs_its_limit_before_a_temporary_mute(
    command: int, value: int, context: dict[str, object]
) -> None:
    limits = options("limits")
    destination = 6 if command in (264, 288) else 4
    del limits["max_volume_lo_bal" if destination == 6 else "max_volume_hpa_bal"]
    with pytest.raises(ProtocolError, match="Configure the volume limit of"):
        validate_recall(supported(**context), command, value, limits)
    validate_recall(
        supported(**context), command, value, {**limits, "loud_changes": "any"}
    )
    validate_recall(supported(**{**context, "is_mute": 1}), command, value, limits)


@pytest.mark.parametrize("mode", MODES)
def test_input_based_mute_does_not_change_the_rules_of_a_recall(mode: str) -> None:
    """Recorded: mute holds during every kind of recall with both settings."""
    for command, value, context in LOUD:
        for muted in (0, 1):
            status = supported(**{**context, "is_mute": muted, "remote_mute": 1})
            if not muted and mode == "muted":
                with pytest.raises(ProtocolError, match="mute the device first"):
                    validate_recall(status, command, value, options(mode))
            else:
                validate_recall(status, command, value, options(mode))


def test_memory_may_not_follow_an_input_that_changes_by_itself() -> None:
    automatic = supported(is_mute=1, input_option=0)
    for mode in ("muted", "limits"):
        with pytest.raises(ProtocolError, match="automatically"):
            validate_recall(automatic, 376, 0, options(mode))
        validate_recall(automatic, 376, 1, options(mode))
    validate_recall(automatic, 376, 0, options("any"))


# Auto Detect, high gain and volume memory on Output: an input change by the device
# itself counts as a recall. Command and value of each part, and a harmless value.
AUTOMATIC: dict[str, object] = {
    "input_option": 0,
    "headphone_gain": 1,
    "volume_memory_mode": 1,
}
PARTS = [
    ("input_option", 362, 0, 1),
    ("headphone_gain", 354, 1, 0),
    ("volume_memory_mode", 376, 1, 2),
]


def change(status: DeviceStatus, command: int, value: int, mode: str) -> None:
    check = validate_recall if is_recall(status, command, value) else validate_policy
    check(status, command, value, options(mode))


@pytest.mark.parametrize("mode", ["muted", "limits"])
@pytest.mark.parametrize("field,command,value,harmless", PARTS)
def test_automatic_inputs_at_high_gain_need_volume_memory_off(
    mode: str, field: str, command: int, value: int, harmless: int
) -> None:
    # Auto Detect is refused under mute anyway, and memory needs mute in one mode.
    context = {**AUTOMATIC, "is_mute": int(command == 376 and mode == "muted")}
    with pytest.raises(ProtocolError, match="follows the output at high gain"):
        change(supported(**{**context, field: harmless}), command, value, mode)
    # Any two of the three are allowed.
    for other, _, _, off in PARTS:
        if other != field:
            status = supported(**{**context, field: harmless, other: off})
            change(status, command, value, mode)


@pytest.mark.parametrize("mode", MODES)
def test_a_button_cannot_select_high_gain_with_automatic_inputs(mode: str) -> None:
    status = supported(**{**AUTOMATIC, "headphone_gain": 0, "remote_a_key_function": 9})
    with pytest.raises(ProtocolError, match="follows the output at high gain"):
        validate_recall(status, 384, 0, options(mode))


def test_only_the_option_without_protection_lets_memory_follow() -> None:
    status = supported(**{**AUTOMATIC, "volume_memory_mode": 2})
    validate_recall(status, 376, 1, options("any"))


@pytest.mark.parametrize("mode", MODES)
def test_control_and_the_way_out_work_with_automatic_inputs(mode: str) -> None:
    for muted in (0, 1):
        status = supported(**AUTOMATIC, is_mute=muted)
        for command, value in ((260, 0), (260, 1), (256, 0), (354, 0), (362, 1)):
            validate_policy(status, command, value, options(mode))
        if muted or mode != "muted":
            validate_recall(status, 376, 2, options(mode))
    validate_policy(supported(**AUTOMATIC), 258, 160, options(mode))


@pytest.mark.parametrize(
    "command,value,button",
    [(262, 1, {}), (264, 6, {})]
    + [(384, 0, {"remote_a_key_function": key}) for key in (0, 1)]
    + [(386, 0, {"remote_b_key_function": key}) for key in (0, 1)],
)
@pytest.mark.parametrize("memory", [0, 1])
def test_a_route_is_not_muted_for_a_result_that_stays_muted(
    memory: int, command: int, value: int, button: dict[str, object]
) -> None:
    context = {**AUTOMATIC, **button, "volume_memory_mode": memory}
    status = supported(**context)
    assert is_recall(status, command, value)
    with pytest.raises(ProtocolError, match="inputs automatically"):
        validate_recall(status, command, value, options("limits"))
    validate_recall(status, command, value, options("any"))
    validate_recall(supported(**context, is_mute=1), command, value, options("limits"))


def test_a_recall_that_ends_with_automatic_inputs_stays_muted() -> None:
    with pytest.raises(ProtocolError, match="follows the output at high gain"):
        validate_recalled(supported(**AUTOMATIC, is_mute=1), options("limits"))
    for field, _, _, harmless in PARTS:
        status = supported(**{**AUTOMATIC, "is_mute": 1, field: harmless})
        validate_recalled(status, options("limits"))


def test_disabled_routes_and_fixed_dac_mode_reject_recalls() -> None:
    base: dict[str, object] = {"is_mute": 1}
    disabled: list[tuple[int, int, dict[str, object]]] = [
        (262, 1, {"volume_memory_mode": 0, "input_options": 1}),
        (264, 6, {"volume_memory_mode": 1, "output_options": 16}),
    ]
    for command, value, context in disabled:
        with pytest.raises(ProtocolError, match="route is disabled"):
            validate_recall(supported(**base, **context), command, value, {})
    fixed: dict[str, object] = {"mode": 1, "output_type": 6, "volume": 0}
    for command, value, context in LOUD:
        if command != 288:
            with pytest.raises(ProtocolError, match="fixed DAC"):
                validate_recall(
                    supported(**{**base, **context, **fixed}), command, value, {}
                )


def test_dac_mode_needs_the_measured_configuration_and_a_zero_limit() -> None:
    line = {"is_mute": 1, "output_type": 6}
    for mode in MODES:
        validate_recall(supported(**line), 288, 1, options(mode))
        for changes in (
            {"output_type": 4},
            {"input_type": 2},
            {"volume_memory_mode": 1},
            {"headphone_gain": 1},
            {"step": 1, "volume": 90},
        ):
            with pytest.raises(ProtocolError, match="DAC mode needs a USB"):
                validate_recall(supported(**{**line, **changes}), 288, 1, options(mode))
    for changes, limit in (({}, 1), ({"balance": 5}, 0)):
        status = supported(**line, **changes)
        for mode in ("muted", "limits"):
            with pytest.raises(ProtocolError, match="0 dB limit"):
                validate_recall(status, 288, 1, options(mode, max_volume_lo_bal=limit))
        validate_recall(status, 288, 1, options("any", max_volume_lo_bal=limit))


def button(function: object, **changes: object) -> DeviceStatus:
    return supported(remote_a_key_function=function, **changes)


def test_a_custom_button_follows_the_rules_of_its_function() -> None:
    quiet = options("muted", max_volume_hpa_bal=151, max_volume_hpa_bal_high=160)
    # Brightness and the other functions without an effect on the sound.
    for function in (2, 3, 4, 7, 8, 13, 14):
        validate_recall(button(function), 384, 0, {})
        assert not mutes_first(button(function), 384, options("limits"))
    # Mute: muting always, unmuting only within the limit.
    validate_recall(button(5), 384, 0, {})
    validate_recall(button(5, is_mute=1), 384, 0, quiet)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_recall(button(5, is_mute=1, volume=150), 384, 0, quiet)
    # Gain: low always, high only within the high-gain limit.
    validate_recall(button(9, headphone_gain=1), 384, 0, {})
    validate_recall(button(9, volume=160), 384, 0, quiet)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_recall(button(9), 384, 0, quiet)
    # PEQ and crossfeed: like their own controls.
    for function in (6, 11):
        validate_recall(button(function), 384, 0, quiet)
        with pytest.raises(ProtocolError, match="maximum"):
            validate_recall(button(function, volume=150), 384, 0, quiet)
    for unknown in (10, 12, 15, None, True, "3"):
        with pytest.raises(ProtocolError, match="function of this button is unknown"):
            validate_recall(button(unknown), 384, 0, options("any"))


@pytest.mark.parametrize(
    "command,context,allowed",
    [
        (376, {}, {"volume", "headphone_gain"}),
        (262, {}, {"volume", "headphone_gain"}),
        (384, {"remote_a_key_function": 0}, {"volume", "headphone_gain", "input_type"}),
        (384, {"remote_a_key_function": 5}, {"is_mute"}),
        (384, {"remote_a_key_function": 3}, set()),
        (
            302,
            {},
            {
                *("volume", "headphone_gain", "input_type", "output_type", "step"),
                *("balance", "volume_memory_mode", "input_options"),
            },
        ),
    ],
)
def test_a_recall_may_only_change_what_it_is_known_to_change(
    command: int, context: dict[str, object], allowed: set[str]
) -> None:
    before = supported(**context)
    target = {262: {"input_type": 1}, 376: {"volume_memory_mode": 0}}.get(command, {})
    value = next(iter(target.values()), 0)
    after = {**before.raw, **target}
    verify_recall(before, DeviceStatus(after), command, value)
    if target:
        with pytest.raises(ProtocolError, match="Unexpected control setting"):
            verify_recall(before, before, command, value)
    for field, other in {
        "volume": 60,
        "headphone_gain": 1,
        "input_type": 2,
        "output_type": 6,
        "step": 1,
        "balance": 5,
        "is_mute": 1,
        "volume_memory_mode": 1,
        "input_options": 7,
        "is_on": 0,
        "xmos_version": 612,
    }.items():
        changed = DeviceStatus({**after, "volume": 60, field: other})
        reference = DeviceStatus({**before.raw, "volume": 60})
        if field == "volume":
            reference = before
        if field in allowed:
            verify_recall(reference, changed, command, value)
        else:
            with pytest.raises(ProtocolError):
                verify_recall(reference, changed, command, value)
