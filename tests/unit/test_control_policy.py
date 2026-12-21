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
