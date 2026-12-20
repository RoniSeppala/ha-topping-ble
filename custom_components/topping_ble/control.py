"""Safety policy for independently established DX5 II control operations."""

from collections.abc import Mapping
from decimal import Decimal, InvalidOperation

from .protocol import (
    CONTROL_ARGUMENTS,
    DeviceStatus,
    ProtocolError,
    validate_control_status,
)

LIMIT_KEYS = (
    "max_volume_hpa_se",
    "max_volume_hpa_bal",
    "max_volume_lo_se",
    "max_volume_lo_bal",
    "max_volume_hpa_se_high",
    "max_volume_hpa_bal_high",
)

_OUTPUT_PORTS = {
    "HPA SE": ("hpa_se",),
    "HPA BAL": ("hpa_bal",),
    "LO SE": ("lo_se",),
    "LO BAL": ("lo_bal",),
    "HPA ALL": ("hpa_se", "hpa_bal"),
    "LO ALL": ("lo_se", "lo_bal"),
    "ALL": ("hpa_se", "hpa_bal", "lo_se", "lo_bal"),
}


def volume_to_raw(value: object) -> int:
    """Convert exact half-decibel values without rounding toward louder output."""
    if type(value) not in (int, float, str):
        raise ProtocolError("invalid_volume", "Invalid volume")
    try:
        db = Decimal(str(value))
    except InvalidOperation:
        raise ProtocolError("invalid_volume", "Invalid volume") from None
    if not db.is_finite() or not -99 <= db <= 0:
        raise ProtocolError("invalid_volume", "Use half-decibel values from -99 to 0")
    raw = int(-db * 2)
    if db != Decimal(-raw) / 2:
        raise ProtocolError("invalid_volume", "Use half-decibel values from -99 to 0")
    return raw


def effective_limit(
    options: Mapping[str, object], output: str | None, gain: int
) -> int | None:
    """Return the quietest configured cap across all active physical outputs."""
    if (
        output is None
        or output not in _OUTPUT_PORTS
        or type(gain) is not int
        or gain not in (0, 1)
    ):
        return None
    limits: list[int] = []
    for port in _OUTPUT_PORTS[output]:
        suffix = "_high" if port.startswith("hpa_") and gain == 1 else ""
        limit = options.get(f"max_volume_{port}{suffix}")
        if type(limit) is not int or not 0 <= limit <= 198:
            return None
        limits.append(limit)
    return max(limits)


def validate_request(command: int, value: int) -> None:
    """Reject every setter or value without independent outgoing evidence."""
    if (
        type(command) is not int
        or command not in CONTROL_ARGUMENTS
        or type(value) is not int
        or value not in CONTROL_ARGUMENTS[command][1]
    ):
        raise ProtocolError("invalid_command", "Unsupported command or value")


def validate_policy(
    status: DeviceStatus, command: int, value: int, options: Mapping[str, object]
) -> None:
    """Check the live, verified configuration and applicable volume ceiling."""
    validate_request(command, value)
    validate_control_status(status, power=command == 256)
    current = status.raw["volume"]
    gain = status.raw["headphone_gain"]
    assert type(current) is int and type(gain) is int
    if command == 258 and status.raw["is_mute"] != 0:
        raise ProtocolError(
            "policy_rejected", "Volume adjustment under mute is unverified"
        )
    if (command == 256 and value == 0) or (command == 260 and value == 1):
        return
    limit = effective_limit(options, status.output_name, gain)
    if command == 258:
        if limit is None and value > current:
            return
        target = value
    else:
        target = current
    if limit is None:
        raise ProtocolError(
            "policy_rejected", "Configure the active output's volume limit"
        )
    if target < limit:
        raise ProtocolError(
            "policy_rejected", "Requested volume exceeds the configured maximum"
        )
