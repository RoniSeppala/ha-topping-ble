"""Exercise volume ceilings and evidence-gated command policy."""

import itertools
import json
from pathlib import Path

import pytest

from custom_components.topping_control.control import (
    LIMIT_KEYS,
    effective_limit,
    is_baseline_fresh,
    validate_policy,
    volume_in_half_db,
    volume_to_raw,
)
from custom_components.topping_control.protocol import (
    DeviceStatus,
    ProtocolError,
    validate_control_status,
    verify_control,
)

# Settings the control evidence covers, as a supported and an unsupported value.
# Kept separate from the production table so that removing an entry there fails.
CONTROL_SETTINGS: dict[str, tuple[object, object]] = {
    "device_name": ("DX5 II", "DX5"),
    "xmos_version": (611, 612),
    "mcu_version": (611, 610),
    "bt_version": (260, 261),
    "is_on": (1, 0),
    "is_mute": (0, 2),
    "volume": (151, 199),
    "input_type": (0, 4),
    "output_type": (4, 7),
    "headphone_gain": (0, 2),
    "step": (0, 2),
    "mode": (0, 2),
    "balance": (0, 1),
    "power_trigger": (0, 3),
    "trigger_out": (0, 2),
    "remote_mute": (0, 2),
    "volume_memory_mode": (2, 3),
    "peq_memory_mode": (1, 3),
    "crossfeed_memory_mode": (1, 3),
    "input_options": (15, 16),
    "output_options": (127, 128),
}


def status(**changes: object) -> DeviceStatus:
    raw = json.loads(
        (Path(__file__).parent / "fixtures/dx5_ii_status_wire.json").read_bytes()
    )["data"]
    return DeviceStatus({**raw, "volume": 151, **changes})


def supported(**changes: object) -> DeviceStatus:
    """A status with a known supported value for every required setting."""
    return status(
        **{field: value for field, (value, _) in CONTROL_SETTINGS.items()} | changes
    )


@pytest.mark.parametrize("field", CONTROL_SETTINGS)
def test_control_requires_every_supported_setting(field: str) -> None:
    validate_control_status(supported())
    valid, unsupported = CONTROL_SETTINGS[field]
    # 1.0 == 1, so only the type check rejects a float.
    wrong_type = float(valid) if isinstance(valid, int) else 1
    missing = {key: value for key, value in supported().raw.items() if key != field}
    for candidate in (
        supported(**{field: unsupported}),
        supported(**{field: wrong_type}),
        DeviceStatus(missing),
    ):
        with pytest.raises(ProtocolError, match=f"control setting: {field}$") as error:
            validate_control_status(candidate)
        assert error.value.reason == "unsafe_status"


def test_control_status_checks_related_settings() -> None:
    validate_control_status(supported(is_on=0), power=True)
    validate_control_status(supported(step=1, volume=99))
    # Recorded: HPA BAL keeps its volume in fixed DAC mode.
    validate_control_status(supported(mode=1, volume=180))
    for changes, message in (
        ({"step": 1, "volume": 100}, "1 dB range"),
        ({"input_options": 14}, "disabled: input_type"),
        ({"output_options": 111}, "disabled: output_type"),
        ({"mode": 1, "output_type": 3, "volume": 0}, "fixed DAC"),
        ({"mode": 1, "output_type": 6, "volume": 1}, "fixed DAC"),
    ):
        with pytest.raises(ProtocolError, match=message):
            validate_control_status(supported(**changes))


@pytest.mark.parametrize(
    "field,value",
    [
        ("is_mute", 1),
        ("volume", 98),
        ("input_type", 1),
        ("output_type", 6),
        ("headphone_gain", 1),
        ("step", 1),
        ("balance", 5),
        ("volume_memory_mode", 0),
        ("input_options", 1),
        ("output_options", 16),
    ],
)
def test_verification_rejects_any_other_changed_setting(field: str, value: int) -> None:
    before = supported(volume=99)
    verify_control(before, before, 256, 1)
    with pytest.raises(ProtocolError, match=f"Unexpected control setting: {field} "):
        verify_control(before, DeviceStatus({**before.raw, field: value}), 256, 1)


@pytest.mark.parametrize("value,raw", [(-99, 198), (-76.5, 153), ("-35.5", 71), (0, 0)])
def test_volume_conversion(value: object, raw: int) -> None:
    assert volume_to_raw(value) == raw


@pytest.mark.parametrize(
    "raw,step,attenuation",
    [(104, 0, 104), (160, 0, 160), (81, 1, 162), (99, 1, 198), (0, 0, 0)],
)
def test_measured_volume_units(raw: int, step: int, attenuation: int) -> None:
    assert volume_in_half_db(raw, step) == attenuation


@pytest.mark.parametrize(
    "raw,step", [(100, 1), (199, 0), (-1, 0), (1, 2), (81, None), (True, 1)]
)
def test_invalid_wire_volume(raw: object, step: object) -> None:
    with pytest.raises(ProtocolError):
        volume_in_half_db(raw, step)


@pytest.mark.parametrize(
    "value",
    [
        True,
        None,
        "nan",
        "inf",
        "-99.5",
        -0.25,
        0.5,
        "-0.500000000000000000000000000001",
    ],
)
def test_invalid_volume(value: object) -> None:
    with pytest.raises(ProtocolError):
        volume_to_raw(value)


def test_combined_output_limit_and_gain() -> None:
    limits = {
        "max_volume_hpa_se": 50,
        "max_volume_hpa_bal": 70,
        "max_volume_lo_se": 30,
        "max_volume_lo_bal": 40,
        "max_volume_hpa_bal_high": 100,
    }
    assert effective_limit(limits, "ALL", 0) == 70
    assert effective_limit(limits, "LO ALL", 1) == 40
    assert effective_limit(limits, "HPA BAL", 1) == 100
    assert effective_limit(limits, "HPA ALL", 1) is None
    assert effective_limit({**limits, "max_volume_lo_bal": True}, "ALL", 0) is None


@pytest.mark.parametrize("output_type", [0, 1])
def test_missing_combined_output_limit_does_not_bypass_known_ceiling(
    output_type: int,
) -> None:
    current = status(output_type=output_type, output_options=127, volume=150)
    options = {"max_volume_hpa_bal": 164}
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(current, 258, 151, options)
    validate_policy(current, 258, 164, options)
    with pytest.raises(ProtocolError, match="limit"):
        validate_policy(
            status(output_type=output_type, output_options=127, volume=165),
            258,
            164,
            options,
        )


def test_ceiling_enforcement_and_safe_reductions() -> None:
    options = {"max_volume_hpa_bal": 152}
    validate_policy(status(), 258, 153, options)
    validate_policy(status(), 260, 1, {})
    validate_policy(status(), 256, 0, {})
    validate_policy(status(), 258, 153, {})
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(status(volume=153), 258, 151, options)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(status(is_mute=1), 260, 0, options)
    with pytest.raises(ProtocolError, match="limit"):
        validate_policy(status(volume=153), 258, 151, {})
    with pytest.raises(ProtocolError, match="under mute"):
        validate_policy(status(is_mute=1), 258, 153, options)


def test_wake_checks_retained_status() -> None:
    validate_policy(status(is_on=0), 256, 1, {"max_volume_hpa_bal": 151})
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(status(is_on=0), 256, 1, {"max_volume_hpa_bal": 152})
    with pytest.raises(ProtocolError, match="fixed DAC"):
        validate_policy(status(mode=1), 256, 1, {"max_volume_hpa_bal": 0})


def test_one_db_cap_and_high_gain() -> None:
    options = {"max_volume_hpa_bal": 153, "max_volume_hpa_bal_high": 161}
    validate_policy(status(step=1, volume=80), 258, 77, options)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(status(step=1, volume=80), 258, 76, options)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(status(step=1, volume=81, headphone_gain=1), 258, 80, options)
    validate_policy(status(step=1, volume=81, headphone_gain=1), 258, 82, options)
    with pytest.raises(ProtocolError, match="range"):
        validate_policy(status(step=1, volume=81), 258, 100, options)


def test_routing_requires_enabled_routes_and_predictable_memory() -> None:
    options = {"max_volume_hpa_bal": 150, "max_volume_lo_bal": 151}
    validate_policy(status(volume_memory_mode=1), 262, 1, options)
    validate_policy(status(volume_memory_mode=0), 264, 6, options)
    validate_policy(status(volume_memory_mode=2), 264, 6, options)
    with pytest.raises(ProtocolError, match="memory"):
        validate_policy(status(volume_memory_mode=0), 262, 1, options)
    with pytest.raises(ProtocolError, match="memory"):
        validate_policy(status(volume_memory_mode=1), 264, 6, options)
    for only in options:
        with pytest.raises(ProtocolError, match="both output"):
            validate_policy(status(volume_memory_mode=2), 264, 6, {only: 150})
    with pytest.raises(ProtocolError, match="disabled"):
        validate_policy(status(volume_memory_mode=2, input_options=1), 262, 1, options)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(
            status(volume_memory_mode=2), 264, 6, {**options, "max_volume_lo_bal": 152}
        )


def test_muted_routing_only_in_verified_context() -> None:
    options = {"max_volume_hpa_bal": 164, "max_volume_lo_bal": 164}
    muted = status(
        is_mute=1,
        volume=164,
        volume_memory_mode=2,
        input_options=15,
        output_options=127,
    )
    validate_policy(muted, 262, 1, options)
    validate_policy(muted, 264, 6, options)
    for changed in (
        {"step": 1, "volume": 82},
        {"headphone_gain": 1},
        {"balance": 5},
    ):
        with pytest.raises(ProtocolError, match="unverified"):
            validate_policy(DeviceStatus({**muted.raw, **changed}), 264, 6, options)
    for memory, command, values in (
        (2, 262, (1, 2, 3)),
        (1, 262, (1, 2, 3)),
        (2, 264, (0, 1, 2, 3, 5, 6)),
        (0, 264, (0, 1, 2, 3, 5, 6)),
    ):
        current = DeviceStatus({**muted.raw, "volume_memory_mode": memory})
        for value in values:
            validate_policy(current, command, value, dict.fromkeys(LIMIT_KEYS, 164))


def test_muted_wake_requires_the_limits_of_an_unmute() -> None:
    """Waking clears mute, so the stored volume must satisfy the ceiling."""
    standby = status(is_on=0, is_mute=1, volume=164)
    validate_policy(standby, 256, 1, {"max_volume_hpa_bal": 164})
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(standby, 256, 1, {"max_volume_hpa_bal": 165})
    with pytest.raises(ProtocolError, match="limit"):
        validate_policy(standby, 256, 1, {})
    with pytest.raises(ProtocolError, match="Wake while muted is unverified"):
        validate_policy(
            status(is_on=0, is_mute=1, volume=164, headphone_gain=1),
            256,
            1,
            {"max_volume_hpa_bal_high": 164},
        )


def test_verified_wake_may_only_clear_mute() -> None:
    muted = status(is_on=0, is_mute=1, volume=164)
    verify_control(muted, status(is_mute=0, volume=164), 256, 1)
    verify_control(muted, status(is_mute=1, volume=164), 256, 1)
    for before, after, value in (
        (muted, status(is_mute=0, volume=163), 1),
        (muted, status(is_mute=0, volume=164, headphone_gain=1), 1),
        # Mute must not appear, nor clear without a wake.
        (status(is_on=0, volume=164), status(is_mute=1, volume=164), 1),
        (muted, status(is_on=0, volume=164), 1),
        (muted, status(is_on=0, volume=164), 0),
        (status(is_mute=1, volume=164), status(volume=164), 1),
        (status(is_mute=1, volume=164), status(is_on=0, volume=164), 0),
    ):
        with pytest.raises(ProtocolError):
            verify_control(before, after, 256, value)


def test_fixed_dac_requires_explicit_zero_limits() -> None:
    fixed = status(mode=1, output_type=6, volume=0, volume_memory_mode=2)
    options = {"max_volume_lo_se": 0, "max_volume_lo_bal": 0}
    validate_policy(fixed, 256, 0, {})
    validate_policy(fixed, 260, 1, {})
    validate_policy(fixed, 264, 2, options)
    validate_policy(fixed, 262, 1, options)
    with pytest.raises(ProtocolError, match="Fixed DAC"):
        validate_policy(fixed, 258, 198, options)
    with pytest.raises(ProtocolError, match="limit"):
        validate_policy(fixed, 264, 2, {"max_volume_lo_bal": 0})
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(fixed, 264, 2, {**options, "max_volume_lo_se": 1})
    with pytest.raises(ProtocolError, match="DAC output"):
        validate_policy(fixed, 264, 4, options)


@pytest.mark.parametrize("command,value", [(256, 1), (260, 0), (262, 1), (264, 2)])
@pytest.mark.parametrize(
    "changes",
    [
        {"output_type": 5},
        {"input_type": 2},
        {"volume_memory_mode": 0},
        {"volume_memory_mode": 1},
        {"headphone_gain": 1},
        {"step": 1},
    ],
)
def test_fixed_dac_rejects_unmeasured_context(
    command: int, value: int, changes: dict[str, object]
) -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    fixed = supported(mode=1, output_type=6, volume=0)
    validate_policy(fixed, command, value, options)
    with pytest.raises(ProtocolError, match="fixed DAC control configuration"):
        validate_policy(DeviceStatus({**fixed.raw, **changes}), command, value, options)


def test_fixed_dac_rejects_routing_and_wake_under_mute() -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    muted = supported(mode=1, output_type=6, volume=0, is_mute=1)
    for command, value in ((262, 1), (264, 2)):
        with pytest.raises(ProtocolError, match="Muted routing is unverified"):
            validate_policy(muted, command, value, options)
    standby = DeviceStatus({**muted.raw, "is_on": 0})
    with pytest.raises(ProtocolError, match="Wake while muted is unverified"):
        validate_policy(standby, 256, 1, options)


def test_fixed_dac_rejects_unmeasured_input() -> None:
    fixed = supported(mode=1, output_type=6, volume=0)
    with pytest.raises(ProtocolError, match="DAC input"):
        validate_policy(fixed, 262, 2, dict.fromkeys(LIMIT_KEYS, 0))


@pytest.mark.parametrize("command,value,memory", [(262, 1, 1), (264, 6, 0)])
def test_high_gain_routing_requires_memory_to_follow_output(
    command: int, value: int, memory: int
) -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    current = supported(headphone_gain=1, volume_memory_mode=memory)
    with pytest.raises(ProtocolError, match="High-gain"):
        validate_policy(current, command, value, options)
    validate_policy(supported(headphone_gain=1), command, value, options)
    validate_policy(supported(volume_memory_mode=memory), command, value, options)


@pytest.mark.parametrize(
    "command,value,changes",
    [
        (262, 1, {"headphone_gain": 1}),
        (262, 1, {"step": 1, "volume": 82}),
        (262, 1, {"balance": 5}),
        (264, 6, {"headphone_gain": 1}),
        (264, 6, {"step": 1, "volume": 82}),
        (264, 6, {"balance": -5}),
    ],
)
def test_muted_routing_rejects_every_unmeasured_change(
    command: int, value: int, changes: dict[str, object]
) -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    with pytest.raises(ProtocolError, match="Muted routing"):
        validate_policy(supported(is_mute=1, **changes), command, value, options)
    # The same change is allowed without mute, so mute is what rejects it.
    validate_policy(supported(**changes), command, value, options)


def test_accepted_commands_never_exceed_a_configured_limit() -> None:
    """Search the setting space for a command that ends louder than a limit."""
    ports = {
        0: ("hpa_se", "hpa_bal", "lo_se", "lo_bal"),
        1: ("hpa_se", "hpa_bal"),
        2: ("lo_se", "lo_bal"),
        3: ("hpa_se",),
        4: ("hpa_bal",),
        5: ("lo_se",),
        6: ("lo_bal",),
    }
    # Every port has its own limit, so a check against the wrong port is visible.
    options = {
        "max_volume_hpa_se": 60,
        "max_volume_hpa_bal": 80,
        "max_volume_lo_se": 100,
        "max_volume_lo_bal": 120,
        "max_volume_hpa_se_high": 140,
        "max_volume_hpa_bal_high": 160,
    }
    commands = [
        (256, 1),
        (260, 0),
        *((258, value) for value in (0, 30, 40, 50, 60, 70, 80, 100, 120, 140, 160)),
        *((262, value) for value in range(4)),
        *((264, value) for value in range(7)),
        (354, 1),
        *((350, value) for value in (-95, -50, 0, 5, 95)),
    ]
    accepted: dict[int, int] = {}
    for output, gain, step, volume, mute, memory, balance in itertools.product(
        range(7), (0, 1), (0, 1), range(0, 199, 10), (0, 1), (0, 1, 2), (0, -10, 95)
    ):
        if volume * (step + 1) > 198:
            continue
        current = supported(
            output_type=output,
            headphone_gain=gain,
            step=step,
            volume=volume,
            is_mute=mute,
            volume_memory_mode=memory,
            balance=balance,
        )
        for command, value in commands:
            try:
                validate_policy(current, command, value, options)
            except ProtocolError:
                continue
            raw = value if command == 258 else volume
            if command == 258 and raw > volume:
                continue  # Reductions stay available above a limit.
            accepted[command] = accepted.get(command, 0) + 1
            # Half-decibel units by which the louder channel may exceed the volume.
            boost = abs(value if command == 350 else balance) / 5
            for port in ports[value if command == 264 else output]:
                high = (gain or command == 354) and port.startswith("hpa")
                limit = options[f"max_volume_{port}{'_high' if high else ''}"]
                assert raw * (step + 1) - boost >= limit, (
                    command,
                    value,
                    dict(current.raw),
                )
    assert set(accepted) == {command for command, _ in commands}
    assert min(accepted.values()) > 100


@pytest.mark.parametrize(
    "now,full_status_at,dirty,max_age,expected",
    [
        (25.0, 10.0, False, 27.0, True),
        (37.0, 10.0, False, 27.0, True),
        (37.001, 10.0, False, 27.0, False),
        (25.0, 10.0, True, 27.0, False),
        (25.0, None, False, 27.0, False),
        (9.0, 10.0, False, 27.0, False),
    ],
)
def test_baseline_freshness_bounds(
    now: float,
    full_status_at: float | None,
    dirty: bool,
    max_age: float,
    expected: bool,
) -> None:
    assert (
        is_baseline_fresh(
            now=now, full_status_at=full_status_at, dirty=dirty, max_age=max_age
        )
        is expected
    )


# Kept separate from the production table: command, field and one captured value.
SETTINGS = [
    (274, "brightness_type", 0),
    (284, "filter", 3),
    (344, "display_mode", 1),
    (346, "theme", 8),
    (368, "polarity", 1),
    (372, "vu_meter_level", 1),
    (374, "vu_display_mode", 3),
    (403, "dim_screen_timeout", 60),
    (404, "dim_screen_type", 1),
]


@pytest.mark.parametrize("command,field,value", SETTINGS)
def test_settings_need_no_limit_but_a_supported_status(
    command: int, field: str, value: int
) -> None:
    validate_policy(supported(), command, value, {})
    validate_policy(supported(is_mute=1), command, value, {})
    for changes in ({"is_on": 0}, {"bt_version": 261}, {"device_name": "DX5"}):
        with pytest.raises(ProtocolError) as failure:
            validate_policy(supported(**changes), command, value, {})
        assert failure.value.reason == "unsafe_status"
    for unknown in (None, True, "1", 1.0):
        with pytest.raises(ProtocolError, match="Unknown current setting"):
            validate_policy(supported(**{field: unknown}), command, value, {})


@pytest.mark.parametrize("command,field,value", SETTINGS)
def test_setting_change_is_verified_with_unchanged_safety_settings(
    command: int, field: str, value: int
) -> None:
    before = supported(**{field: 2})
    after = supported(**{field: value})
    verify_control(before, after, command, value)
    # The requested setting itself must be reported, with its exact type.
    for reported in (2, None, float(value), str(value)):
        with pytest.raises(ProtocolError, match=f"setting: {field} "):
            verify_control(before, supported(**{field: reported}), command, value)
    for safety, changed in (
        ("volume", 150),
        ("is_mute", 1),
        ("headphone_gain", 1),
        ("output_type", 6),
    ):
        with pytest.raises(ProtocolError, match=f"setting: {safety} "):
            verify_control(
                before,
                supported(**{field: value, safety: changed}),
                command,
                value,
            )


def test_gain_increase_needs_the_high_gain_limit_and_a_level_within_it() -> None:
    low_only = {"max_volume_hpa_bal": 0}
    options = {**low_only, "max_volume_hpa_bal_high": 164}
    validate_policy(supported(volume=164), 354, 1, options)
    with pytest.raises(ProtocolError, match="high-gain volume limit"):
        validate_policy(supported(volume=198), 354, 1, low_only)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(supported(volume=163), 354, 1, options)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(supported(volume=164, balance=-5), 354, 1, options)
    validate_policy(supported(volume=165, balance=-5), 354, 1, options)
    validate_policy(supported(volume=82, step=1), 354, 1, options)
    with pytest.raises(ProtocolError, match="maximum"):
        validate_policy(supported(volume=81, step=1), 354, 1, options)
    # Lowering the gain cannot be louder and needs no limit.
    validate_policy(supported(volume=0, headphone_gain=1), 354, 0, {})
    # A combined output needs the high-gain limit of both headphone ports.
    with pytest.raises(ProtocolError, match="high-gain volume limit"):
        validate_policy(supported(volume=198, output_type=1), 354, 1, options)


@pytest.mark.parametrize("output", range(7))
def test_gain_can_be_changed_with_every_output(output: int) -> None:
    current = supported(output_type=output, volume=198)
    for value in (0, 1):
        validate_policy(current, 354, value, dict.fromkeys(LIMIT_KEYS, 0))


@pytest.mark.parametrize("line,headphones", [(5, 3), (6, 4)])
def test_high_gain_set_on_a_line_output_limits_the_headphones(
    line: int, headphones: int
) -> None:
    """The gain is not heard on a line output, but counts when leaving it."""
    options: dict[str, object] = {
        **dict.fromkeys(LIMIT_KEYS, 160),
        "max_volume_hpa_se_high": 180,
        "max_volume_hpa_bal_high": 180,
    }
    validate_policy(supported(output_type=line, volume=164), 354, 1, options)
    high = supported(
        output_type=line, volume=164, headphone_gain=1, volume_memory_mode=2
    )
    for output in (headphones, 0, 1):
        with pytest.raises(ProtocolError, match="maximum"):
            validate_policy(high, 264, output, options)
    # The volume memory could recall another level for the headphones.
    memory = supported(
        output_type=line, volume=198, headphone_gain=1, volume_memory_mode=1
    )
    with pytest.raises(ProtocolError, match="restored from memory"):
        validate_policy(memory, 264, headphones, options)
    with pytest.raises(ProtocolError, match="active output's volume limit"):
        validate_policy(supported(output_type=line), 354, 1, {})


@pytest.mark.parametrize("command,value", [(354, 0), (354, 1), (370, 1), (350, 0)])
def test_level_settings_reject_standby_and_fixed_dac(command: int, value: int) -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    validate_policy(supported(volume=180), command, value, options)
    validate_policy(supported(volume=180, is_mute=1), command, value, options)
    for changes in (
        {"is_on": 0},
        {"mode": 1, "output_type": 6, "volume": 0},
    ):
        with pytest.raises(ProtocolError):
            validate_policy(
                supported(**{"volume": 180, **changes}), command, value, options
            )


@pytest.mark.parametrize(
    "step,volume,value,expected",
    [(0, 180, 1, 90), (1, 90, 0, 180), (0, 198, 1, 99), (0, 0, 1, 0), (0, 151, 0, 151)],
)
def test_step_change_keeps_the_level(
    step: int, volume: int, value: int, expected: int
) -> None:
    before = supported(step=step, volume=volume)
    validate_policy(before, 370, value, {})
    verify_control(before, supported(step=value, volume=expected), 370, value)
    # Only the return to 0.5 dB steps may reveal a hidden half decibel.
    hidden = {expected + 1} if step == 1 and value == 0 else set()
    for reported in hidden:
        verify_control(before, supported(step=value, volume=reported), 370, value)
    wrong = {expected + 1, expected + 2, max(expected - 1, 0), volume}
    for reported in wrong - {expected} - hidden:
        with pytest.raises(ProtocolError):
            verify_control(before, supported(step=value, volume=reported), 370, value)
    with pytest.raises(ProtocolError):
        verify_control(before, supported(step=1 - value, volume=expected), 370, value)


def test_step_change_rejects_a_level_between_two_steps() -> None:
    with pytest.raises(ProtocolError, match="between two 1 dB steps"):
        validate_policy(supported(volume=151), 370, 1, {})
    # Selecting the current step again is not a change.
    validate_policy(supported(step=1, volume=75), 370, 1, {})


def test_balance_counts_as_a_possible_boost() -> None:
    options = {"max_volume_hpa_bal": 160}
    for command, value in ((258, 170), (260, 0), (256, 1)):
        for balance, volume in ((50, 170), (-50, 170), (0, 160)):
            current = supported(
                balance=balance,
                volume=volume,
                is_mute=int(command == 260),
                is_on=int(command != 256),
            )
            validate_policy(
                current, command, value if command != 258 else volume, options
            )
        with pytest.raises(ProtocolError, match="maximum"):
            validate_policy(
                supported(
                    balance=-55,
                    volume=170,
                    is_mute=int(command == 260),
                    is_on=int(command != 256),
                ),
                command,
                value,
                options,
            )
    validate_policy(supported(volume=170), 350, 50, options)
    validate_policy(supported(volume=170), 350, -50, options)
    for value in (55, -55):
        with pytest.raises(ProtocolError, match="maximum"):
            validate_policy(supported(volume=170), 350, value, options)
    for value in (0, 5):
        with pytest.raises(ProtocolError, match="limit"):
            validate_policy(supported(volume=198), 350, value, {})
    # Muting and standby stay available at every supported balance.
    validate_policy(supported(balance=95), 260, 1, {})
    validate_policy(supported(balance=95), 256, 0, {})


@pytest.mark.parametrize("balance", [100, -100, 3, True, 5.0, "5", None])
def test_unsupported_balance_blocks_control(balance: object) -> None:
    with pytest.raises(ProtocolError, match="control setting: balance"):
        validate_control_status(supported(balance=balance))


@pytest.mark.parametrize(
    "field,command,value", [("headphone_gain", 354, 1), ("balance", 350, 5)]
)
def test_gain_and_balance_changes_keep_every_other_setting(
    field: str, command: int, value: int
) -> None:
    before = supported(volume=180)
    after = supported(**{"volume": 180, field: value})
    verify_control(before, after, command, value)
    with pytest.raises(ProtocolError, match=field):
        verify_control(before, before, command, value)
    for changes in ({"volume": 179}, {"is_mute": 1}, {"step": 1, "volume": 90}):
        with pytest.raises(ProtocolError):
            verify_control(
                before, DeviceStatus({**after.raw, **changes}), command, value
            )


@pytest.mark.parametrize("command,value", [(264, 6), (256, 1)])
def test_muted_routing_and_wake_need_a_centred_balance(
    command: int, value: int
) -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    muted = supported(is_mute=1, is_on=int(command != 256))
    validate_policy(muted, command, value, options)
    with pytest.raises(ProtocolError, match="unverified"):
        validate_policy(
            DeviceStatus({**muted.raw, "balance": 5}), command, value, options
        )


@pytest.mark.parametrize(
    "command,value", [(330, 2), (336, 0), (336, 1), (396, 1), (400, 1)]
)
def test_effects_require_complete_limits_within_the_measured_context(
    command: int, value: int
) -> None:
    options = {"max_volume_hpa_bal": 164}
    validate_policy(supported(volume=164, crossfeed_type=1), command, value, options)
    for changes, limits, message in (
        ({"volume": 163}, options, "maximum"),
        ({"volume": 164, "balance": 5}, options, "maximum"),
        ({"volume": 198}, {}, "volume limit"),
        # Every port of a combined output needs its own limit.
        ({"volume": 198, "output_type": 1}, options, "volume limit"),
        ({"volume": 198, "headphone_gain": 1}, options, "high-gain"),
        (
            {"volume": 0, "mode": 1, "output_type": 6},
            dict.fromkeys(LIMIT_KEYS, 0),
            "DAC",
        ),
    ):
        with pytest.raises(ProtocolError, match=message):
            validate_policy(
                supported(**{"crossfeed_type": 1, **changes}), command, value, limits
            )


@pytest.mark.parametrize(
    ("command", "crossfeed"), [(398, 1), (398, 2), (398, None), (400, 0), (400, 2)]
)
def test_a_crossfeed_preset_needs_its_active_type(
    command: int, crossfeed: int | None
) -> None:
    status = supported(volume=100, crossfeed_type=crossfeed)
    with pytest.raises(ProtocolError, match="not active"):
        validate_policy(status, command, 1, dict.fromkeys(LIMIT_KEYS, 100))


def test_effects_can_change_under_mute() -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    for command, value, crossfeed in (
        (330, 2, 2),
        (336, 0, 2),
        (396, 1, 2),
        (398, 1, 0),
        (400, 1, 1),
    ):
        status = supported(is_mute=1, crossfeed_type=crossfeed)
        validate_policy(status, command, value, options)


@pytest.mark.parametrize("command,value", [(330, 2), (336, 0)])
def test_peq_changes_verify_every_safety_setting(command: int, value: int) -> None:
    before = supported(volume=180)
    verify_control(before, before, command, value)
    for changes in ({"volume": 60}, {"is_mute": 1}, {"headphone_gain": 1}):
        with pytest.raises(ProtocolError):
            verify_control(
                before, DeviceStatus({**before.raw, **changes}), command, value
            )


def test_automatic_input_switching_cannot_recall_a_volume_or_run_under_mute() -> None:
    validate_policy(supported(), 362, 0, {})
    with pytest.raises(ProtocolError, match="restore a louder volume"):
        validate_policy(supported(volume_memory_mode=0), 362, 0, {})
    with pytest.raises(ProtocolError, match="under mute"):
        validate_policy(supported(is_mute=1), 362, 0, {})
    # The first input change after DAC mode recalls a level as well.
    with pytest.raises(ProtocolError, match="After DAC mode"):
        validate_policy(supported(), 362, 0, {}, left_dac=True)
    # Manual selection only stops automatic changes.
    validate_policy(supported(volume_memory_mode=0, is_mute=1), 362, 1, {})


def test_input_based_mute_follows_the_rules_of_device_mute() -> None:
    options = dict.fromkeys(LIMIT_KEYS, 0)
    for muted in (0, 1):
        # Recorded: these keep mute, and only waking clears it, with both settings.
        current = supported(remote_mute=1, is_mute=muted)
        for command, value in ((262, 1), (264, 6), (408, 0), (408, 1)):
            validate_policy(current, command, value, options)
        asleep = supported(is_on=0, is_mute=muted, remote_mute=1)
        validate_policy(asleep, 256, 1, options)
        with pytest.raises(ProtocolError, match="exceeds"):
            validate_policy(asleep, 256, 1, dict.fromkeys(LIMIT_KEYS, 160))


RANGES = [
    # Command, field, full mask, status that selects a choice, and its bit.
    (364, "input_options", 15, {"input_type": 2}, 2),
    (366, "output_options", 127, {"output_type": 6}, 6),
    (410, "pcm_options", 255, {"filter": 7}, 7),
    (411, "crossfeed_options", 127, {"crossfeed_type": 0, "convolution": 1}, 2),
    (411, "crossfeed_options", 127, {"crossfeed_type": 1, "simple": 3}, 6),
]


@pytest.mark.parametrize("command,field,full,active,bit", RANGES)
def test_a_range_keeps_the_choice_in_use(
    command: int, field: str, full: int, active: dict[str, object], bit: int
) -> None:
    current = supported(**{field: full, **active})
    only = (1 << bit) | (1 if command == 411 else 0)
    validate_policy(current, command, only, {})
    validate_policy(supported(**{**active, field: only}), command, full, {})
    with pytest.raises(ProtocolError, match="in use cannot be disabled"):
        validate_policy(current, command, full - (1 << bit), {})
    for changes in ({"is_on": 0}, {"mode": 1}, {field: None}):
        with pytest.raises(ProtocolError):
            validate_policy(
                supported(**{field: full, **active, **changes}), command, only, {}
            )


def test_an_unknown_choice_in_use_only_allows_enabling() -> None:
    full = supported(peq_options=2047)
    partial = supported(peq_options=1023)
    for slot in (None, True, -1, "1"):
        validate_policy(partial, 409, 2047, {}, peq_index=slot)
        with pytest.raises(ProtocolError, match="in use is unknown"):
            validate_policy(full, 409, 1023, {}, peq_index=slot)
    validate_policy(full, 409, 1023, {}, peq_index=1)
    with pytest.raises(ProtocolError, match="in use cannot be disabled"):
        validate_policy(full, 409, 1023, {}, peq_index=10)
    for crossfeed in ({"crossfeed_type": None}, {"crossfeed_type": 3}):
        with pytest.raises(ProtocolError, match="in use is unknown"):
            validate_policy(supported(crossfeed_options=127, **crossfeed), 411, 63, {})
