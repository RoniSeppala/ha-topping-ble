"""Exercise volume ceilings and evidence-gated command policy."""

import json
from pathlib import Path

import pytest

from custom_components.topping_ble.control import (
    BENIGN_UNSOLICITED_COMMANDS,
    effective_limit,
    is_baseline_fresh,
    validate_policy,
    volume_in_half_db,
    volume_to_raw,
)
from custom_components.topping_ble.protocol import DeviceStatus, ProtocolError


def status(**changes: object) -> DeviceStatus:
    raw = json.loads(
        (Path(__file__).parent / "fixtures/dx5_ii_status_wire.json").read_bytes()
    )["data"]
    return DeviceStatus({**raw, "volume": 151, **changes})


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
    "raw,step", [(100, 1), (199, 0), (-1, 0), (81, 2), (81, None), (True, 1)]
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
    with pytest.raises(ProtocolError, match="mode"):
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
    with pytest.raises(ProtocolError, match="both output"):
        validate_policy(
            status(volume_memory_mode=2), 264, 6, {"max_volume_hpa_bal": 150}
        )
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
        {"volume_memory_mode": 0},
    ):
        with pytest.raises(ProtocolError, match="unverified"):
            validate_policy(DeviceStatus({**muted.raw, **changed}), 264, 6, options)
    with pytest.raises(ProtocolError, match="Muted routing"):
        validate_policy(muted, 262, 2, options)
    with pytest.raises(ProtocolError, match="Wake while muted"):
        validate_policy(DeviceStatus({**muted.raw, "is_on": 0}), 256, 1, options)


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


def test_benign_unsolicited_commands_limited_to_display_and_meter() -> None:
    assert BENIGN_UNSOLICITED_COMMANDS == frozenset({344, 372})
