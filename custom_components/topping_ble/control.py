"""Safety policy for independently established DX5 II control operations."""

from collections.abc import Mapping
from decimal import Decimal, InvalidOperation

from .const import CONF_LOUD_CHANGES, LOUD_ANY, LOUD_LIMITS
from .protocol import (
    ACTION_COMMANDS,
    CMD_BALANCE,
    CMD_CROSSFEED,
    CMD_CROSSFEED_CONVOLUTION,
    CMD_CROSSFEED_RANGE,
    CMD_CROSSFEED_SIMPLE,
    CMD_FILTER_RANGE,
    CMD_GAIN,
    CMD_INPUT,
    CMD_INPUT_RANGE,
    CMD_INPUT_SWITCHING,
    CMD_LINE_OUT,
    CMD_MUTE,
    CMD_OUTPUT,
    CMD_OUTPUT_RANGE,
    CMD_PEQ_ENABLE,
    CMD_PEQ_MEMORY,
    CMD_PEQ_RANGE,
    CMD_PEQ_SLOT,
    CMD_POWER,
    CMD_REMOTE_MUTE,
    CMD_STEP,
    CMD_VOLUME,
    CMD_VOLUME_MEMORY,
    CONTROL_ARGUMENTS,
    KEY_CROSSFEED,
    KEY_GAIN,
    KEY_INPUT,
    KEY_MUTE,
    KEY_OUTPUT,
    KEY_PEQ,
    OUTPUT_NAMES,
    PEQ_COMMANDS,
    PLAIN_COMMANDS,
    RANGE_OPTIONS,
    ROUTING_COMMANDS,
    SCENE_COMMANDS,
    DeviceStatus,
    ProtocolError,
    button_function,
    project_control,
    validate_control_status,
)

# Routes measured in fixed DAC mode: USB and OPT inputs, LO ALL and LO BAL outputs.
FIXED_DAC_INPUTS = frozenset({0, 1})
FIXED_DAC_OUTPUTS = frozenset({2, 6})

# Initial maximum for every output on new entries: -50 dB in half-dB units.
DEFAULT_VOLUME_LIMIT = 100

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
    """Convert decibels into the fixed half-decibel units used for ceilings."""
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


def volume_in_half_db(raw: object, step: object) -> int:
    """Express measured wire volume in the same units as configured ceilings."""
    if type(raw) is not int or type(step) is not int or step not in (0, 1):
        raise ProtocolError("invalid_volume", "Unknown volume or volume step")
    attenuation = raw * (step + 1)
    if not 0 <= attenuation <= 198:
        raise ProtocolError("invalid_volume", "Volume outside measured range")
    return attenuation


def effective_limit(
    options: Mapping[str, object], output: str | None, gain: int
) -> int | None:
    """Return the quietest configured cap across all active physical outputs."""
    limit, complete = _output_limit(options, output, gain)
    return limit if complete else None


def _output_limit(
    options: Mapping[str, object], output: str | None, gain: int
) -> tuple[int | None, bool]:
    """Find the strictest configured cap, including partially configured outputs."""
    if (
        output is None
        or output not in _OUTPUT_PORTS
        or type(gain) is not int
        or gain not in (0, 1)
    ):
        return None, False
    limits: list[int] = []
    complete = True
    for port in _OUTPUT_PORTS[output]:
        suffix = "_high" if port.startswith("hpa_") and gain == 1 else ""
        limit = options.get(f"max_volume_{port}{suffix}")
        if type(limit) is not int or not 0 <= limit <= 198:
            complete = False
            continue
        limits.append(limit)
    return max(limits, default=None), complete


def balance_offset(status: DeviceStatus) -> int:
    """Return the balance offset in half-decibel units.

    It is unknown whether the device boosts one channel or attenuates the other,
    so every limit check treats the offset as a possible boost.
    """
    balance = status.raw["balance"]
    assert type(balance) is int
    return abs(balance) // 5


def validate_setting_context(status: DeviceStatus, command: int) -> None:
    """Allow the additional settings only in the context they were measured in."""
    if command in ROUTING_COMMANDS and (
        status.raw["mode"] != 0 and status.raw["output_type"] not in FIXED_DAC_OUTPUTS
    ):
        raise ProtocolError(
            "policy_rejected", "Unsupported fixed DAC control configuration"
        )
    if command in (CMD_POWER, CMD_VOLUME, CMD_MUTE, CMD_LINE_OUT, *ROUTING_COMMANDS):
        return
    if command in ACTION_COMMANDS:
        if status.raw["mode"] != 0:
            raise ProtocolError(
                "policy_rejected", "This action in fixed DAC mode is unverified"
            )
        if command not in SCENE_COMMANDS and button_function(status, command) is None:
            raise ProtocolError(
                "policy_rejected", "The function of this button is unknown"
            )
        return
    if (
        command not in PEQ_COMMANDS
        and type(status.raw.get(CONTROL_ARGUMENTS[command][0])) is not int
    ):
        raise ProtocolError("policy_rejected", "Unknown current setting")
    if command in PLAIN_COMMANDS:
        return
    if status.raw["mode"] != 0:
        raise ProtocolError(
            "policy_rejected", "Changing this setting in fixed DAC mode is unverified"
        )
    if command == CMD_CROSSFEED_CONVOLUTION:
        if status.raw["is_mute"] != 0:
            raise ProtocolError(
                "policy_rejected", "Changing this setting under mute is unverified"
            )
        if status.raw.get("crossfeed_type") != 0:
            raise ProtocolError("policy_rejected", "The C presets are not active")
    if command == CMD_CROSSFEED_SIMPLE and status.raw.get("crossfeed_type") != 1:
        raise ProtocolError("policy_rejected", "The S presets are not active")
    if command == CMD_GAIN and not any(
        port.startswith("hpa_") for port in _OUTPUT_PORTS[status.output_name or ""]
    ):
        raise ProtocolError(
            "policy_rejected", "Headphone gain needs an active headphone output"
        )


def _active_choice(
    status: DeviceStatus, command: int, peq_index: object
) -> object | None:
    """Return the range bit of the choice in use, or None while it is unknown."""
    if command == CMD_PEQ_RANGE:
        return peq_index
    if command == CMD_CROSSFEED_RANGE:
        kind = status.raw.get("crossfeed_type")
        if kind == 2:
            return 0
        field, first = {0: ("convolution", 1), 1: ("simple", 3)}.get(
            kind if type(kind) is int else -1, ("", 0)
        )
        preset = status.raw.get(field)
        return first + preset if type(preset) is int else None
    return status.raw.get(
        {
            CMD_INPUT_RANGE: "input_type",
            CMD_OUTPUT_RANGE: "output_type",
            CMD_FILTER_RANGE: "filter",
        }[command]
    )


def _validate_range(
    status: DeviceStatus, command: int, value: int, peq_index: object
) -> None:
    """Refuse to disable the choice in use, which makes the device pick another."""
    mask = status.raw[CONTROL_ARGUMENTS[command][0]]
    assert type(mask) is int
    if not (removed := mask & ~value):
        return
    active = _active_choice(status, command, peq_index)
    if type(active) is not int or active < 0:
        raise ProtocolError(
            "policy_rejected", "The choice in use is unknown, so none can be disabled"
        )
    if removed & (1 << active):
        raise ProtocolError(
            "policy_rejected", "The choice in use cannot be disabled; change it first"
        )


def _validate_enabled_route(status: DeviceStatus, command: int, value: int) -> None:
    """Refuse a route which the device does not offer."""
    mask = status.raw["input_options" if command == CMD_INPUT else "output_options"]
    if type(mask) is not int or not 0 <= mask <= (15 if command == CMD_INPUT else 127):
        raise ProtocolError("policy_rejected", "Unknown enabled routing options")
    if not mask & (1 << value):
        raise ProtocolError("policy_rejected", "Requested route is disabled")


def _is_loud(status: DeviceStatus, command: int) -> bool:
    """Whether a command that is no setting of its own can recall any level."""
    return command in (
        CMD_LINE_OUT,
        CMD_VOLUME_MEMORY,
        *SCENE_COMMANDS,
        *ROUTING_COMMANDS,
    ) or button_function(status, command) in (KEY_INPUT, KEY_OUTPUT)


def depends_on_peq(command: int, value: int) -> bool:
    """Whether the checks of a command need the present PEQ slot or its boost."""
    return command == CMD_PEQ_RANGE or not (
        command in (*PLAIN_COMMANDS, *RANGE_OPTIONS, CMD_STEP)
        or (command, value) in ((CMD_MUTE, 1), (CMD_POWER, 0), (CMD_GAIN, 0))
    )


def recalls_peq(status: DeviceStatus, command: int) -> bool:
    """Whether a command can select another PEQ slot without naming it."""
    memory = status.raw.get("peq_memory_mode")
    function = button_function(status, command)
    return (
        command in (CMD_PEQ_MEMORY, *SCENE_COMMANDS)
        # Recorded: this function steps to the next slot.
        or function == KEY_PEQ
        or ((command == CMD_INPUT or function == KEY_INPUT) and memory == 0)
        or ((command == CMD_OUTPUT or function == KEY_OUTPUT) and memory == 1)
    )


def is_recall(status: DeviceStatus, command: int, value: int) -> bool:
    """Whether the level after a command cannot be known before it is sent."""
    if command not in ROUTING_COMMANDS:
        return command in (CMD_LINE_OUT, CMD_VOLUME_MEMORY, *ACTION_COMMANDS)
    if status.raw.get(CONTROL_ARGUMENTS[command][0]) == value:
        return False
    memory = status.raw.get("volume_memory_mode")
    return memory == (0 if command == CMD_INPUT else 1) or (
        status.raw.get("headphone_gain") == 1 and memory != 2
    )


def mutes_first(
    status: DeviceStatus, command: int, options: Mapping[str, object]
) -> bool:
    """Whether a recall is made under a temporary mute and checked before unmuting."""
    return (
        options.get(CONF_LOUD_CHANGES) == LOUD_LIMITS
        and status.raw["is_mute"] == 0
        and _is_loud(status, command)
    )


def _validate_input_memory(status: DeviceStatus) -> None:
    """Refuse a state in which the device can recall a level by itself."""
    if status.raw["volume_memory_mode"] == 0 and status.raw.get("input_option") == 0:
        raise ProtocolError(
            "policy_rejected",
            "Volume memory follows the input while the device switches inputs "
            "automatically, which could restore a louder volume",
        )


def validate_recalled(
    status: DeviceStatus, options: Mapping[str, object], *, peq_boost: int = 0
) -> None:
    """Decide whether the reported result of a recall may be unmuted."""
    _validate_input_memory(status)
    validate_policy(status, CMD_MUTE, 0, options, peq_boost=peq_boost)


def validate_recall(
    status: DeviceStatus,
    command: int,
    value: int,
    options: Mapping[str, object],
    *,
    peq_boost: int = 0,
) -> None:
    """Decide whether a change that recalls an unknown level may be sent."""
    validate_request(command, value)
    validate_control_status(status)
    validate_setting_context(status, command)
    function = button_function(status, command)
    muted, gain = status.raw["is_mute"], status.raw["headphone_gain"]
    assert type(muted) is int and type(gain) is int
    if not _is_loud(status, command):
        # The button does the same as one of the existing controls, or cannot
        # affect the sound.
        equivalent = {
            KEY_MUTE: (CMD_MUTE, 1 - muted),
            KEY_GAIN: (CMD_GAIN, 1 - gain),
            # It selects the next slot, and may turn PEQ on.
            KEY_PEQ: (CMD_PEQ_ENABLE, 1),
            KEY_CROSSFEED: (CMD_CROSSFEED, 2),
        }.get(-1 if function is None else function)
        if equivalent is not None:
            validate_policy(status, *equivalent, options, peq_boost=peq_boost)
        return
    mode = options.get(CONF_LOUD_CHANGES)
    if status.raw["remote_mute"] != 0 and (
        muted == 1
        or mode != LOUD_ANY
        or command in (CMD_INPUT, *SCENE_COMMANDS)
        or function == KEY_INPUT
    ):
        # Mute was only observed to survive these changes when it is not input-based.
        raise ProtocolError(
            "policy_rejected", "This change with input-based mute is unverified"
        )
    if command in ROUTING_COMMANDS:
        if status.raw["mode"] != 0:
            raise ProtocolError(
                "policy_rejected", "Unsupported fixed DAC control configuration"
            )
        _validate_enabled_route(status, command, value)
    elif command == CMD_VOLUME_MEMORY and status.raw["mode"] != 0:
        raise ProtocolError(
            "policy_rejected", "Changing this setting in fixed DAC mode is unverified"
        )
    if command == CMD_VOLUME_MEMORY and mode != LOUD_ANY:
        _validate_input_memory(
            DeviceStatus({**status.raw, "volume_memory_mode": value})
        )
    if command == CMD_LINE_OUT and value == 1:
        # Fixed level is only controlled in the configuration measured with it.
        if (
            status.raw["output_type"] not in FIXED_DAC_OUTPUTS
            or status.raw["input_type"] not in FIXED_DAC_INPUTS
            or status.raw["volume_memory_mode"] != 2
            or gain != 0
            or status.raw["step"] != 0
        ):
            raise ProtocolError(
                "policy_rejected",
                "DAC mode needs a USB or OPT input, a balanced line output, low "
                "gain, 0.5 dB steps and disabled volume memory",
            )
        if mode != LOUD_ANY and (
            effective_limit(options, status.output_name, 0) != 0
            or balance_offset(status) != 0
        ):
            raise ProtocolError(
                "policy_rejected",
                "DAC mode needs a 0 dB limit on the line outputs and centred balance",
            )
    if muted == 1 or mode == LOUD_ANY:
        return
    if mode != LOUD_LIMITS:
        raise ProtocolError(
            "policy_rejected",
            "This change can recall a louder level: mute the device first, or "
            "change when loud changes are allowed in the integration options",
        )
    if command in (CMD_VOLUME_MEMORY, CMD_LINE_OUT, *ROUTING_COMMANDS):
        # The output is known, so do not mute if unmuting would be refused anyway.
        output = OUTPUT_NAMES[value] if command == CMD_OUTPUT else status.output_name
        if effective_limit(options, output, gain) is None:
            raise ProtocolError(
                "policy_rejected", f"Configure the volume limit of {output}"
            )


def validate_request(command: int, value: int) -> None:
    """Reject every setter or value without independent outgoing evidence."""
    if command in ACTION_COMMANDS and type(value) is int and value == 0:
        return
    if (
        type(command) is not int
        or command not in CONTROL_ARGUMENTS
        or type(value) is not int
        or value not in CONTROL_ARGUMENTS[command][1]
    ):
        raise ProtocolError("invalid_command", "Unsupported command or value")


def validate_policy(
    status: DeviceStatus,
    command: int,
    value: int,
    options: Mapping[str, object],
    *,
    peq_index: object = None,
    peq_boost: int = 0,
) -> None:
    """Check the live, verified configuration and applicable volume ceiling.

    The status holds neither the PEQ slot nor its possible boost in half decibels,
    so they are given separately if known.
    """
    validate_request(command, value)
    if command in (CMD_LINE_OUT, CMD_VOLUME_MEMORY, *ACTION_COMMANDS):
        # Only validate_recall() knows how to handle an unknown resulting level.
        raise ProtocolError("policy_rejected", "The resulting level is unknown")
    validate_control_status(status, power=command == CMD_POWER)
    validate_setting_context(status, command)
    if command == CMD_STEP:
        # Rejects a level that the new step cannot represent exactly.
        project_control(status, command, value)
    if status.raw["is_mute"] != 0 and (
        command == CMD_REMOTE_MUTE or (command == CMD_INPUT_SWITCHING and value == 0)
    ):
        raise ProtocolError(
            "policy_rejected", "Changing this setting under mute is unverified"
        )
    if (
        command == CMD_INPUT_SWITCHING
        and value == 0
        and status.raw["volume_memory_mode"] == 0
    ):
        raise ProtocolError(
            "policy_rejected",
            "Automatic input changes could restore a louder volume from memory",
        )
    if command in RANGE_OPTIONS:
        _validate_range(status, command, value, peq_index)
        return
    if command in PLAIN_COMMANDS or command == CMD_STEP:
        return
    if command == CMD_GAIN and value == 0:
        return
    step = status.raw["step"]
    current = volume_in_half_db(status.raw["volume"], step)
    gain = status.raw["headphone_gain"]
    assert type(gain) is int
    if command == CMD_GAIN:
        gain = value
    offset = abs(value) // 5 if command == CMD_BALANCE else balance_offset(status)
    fixed_dac = status.raw["mode"] == 1
    # Leaving the present slot, or turning PEQ off, also removes its boost. A fixed
    # level already needs an explicit 0 dB limit, which nothing can exceed.
    boost = (
        0
        if fixed_dac
        or command in (CMD_PEQ_SLOT, CMD_PEQ_MEMORY)
        or (command == CMD_PEQ_ENABLE and value == 0)
        else peq_boost
    )
    exceeded = "Requested volume exceeds the configured maximum" + (
        f", including a possible PEQ boost of {boost / 2:g} dB" if boost else ""
    )
    if command == CMD_VOLUME and fixed_dac:
        raise ProtocolError("policy_rejected", "Fixed DAC output has no volume control")
    if command == CMD_VOLUME and status.raw["is_mute"] != 0:
        raise ProtocolError(
            "policy_rejected", "Volume adjustment under mute can unmute the device"
        )
    if (command == CMD_POWER and value == 0) or (command == CMD_MUTE and value == 1):
        return
    if fixed_dac and (
        status.output_name not in ("LO ALL", "LO BAL")
        or status.input_name not in ("USB", "OPT")
        or status.raw["volume_memory_mode"] != 2
        or gain != 0
        or step != 0
    ):
        raise ProtocolError(
            "policy_rejected", "Unsupported fixed DAC control configuration"
        )
    known_limit, complete = _output_limit(options, status.output_name, gain)
    limit = known_limit if complete else None
    if command in ROUTING_COMMANDS:
        field = CONTROL_ARGUMENTS[command][0]
        _validate_enabled_route(status, command, value)
        if status.raw[field] != value:
            if command == CMD_INPUT and status.raw["remote_mute"] != 0:
                raise ProtocolError(
                    "policy_rejected",
                    "Changing the input with input-based mute is unverified",
                )
            memory = status.raw["volume_memory_mode"]
            if (command == CMD_INPUT and memory == 0) or (
                command == CMD_OUTPUT and memory == 1
            ):
                raise ProtocolError(
                    "policy_rejected",
                    "Destination volume or gain may be restored from memory",
                )
            if gain == 1 and memory != 2:
                raise ProtocolError(
                    "policy_rejected",
                    "High-gain routing with volume memory is unverified",
                )
            if status.raw["is_mute"] == 1 and (
                fixed_dac
                or memory != 2
                or gain != 0
                or step != 0
                or offset != 0
                # With input-based mute, another output is not measured either.
                or status.raw["remote_mute"] != 0
                or status.input_name not in ("USB", "OPT")
                or status.output_name not in ("HPA BAL", "LO BAL")
                or (
                    command == CMD_INPUT
                    and (value not in (0, 1) or status.output_name != "HPA BAL")
                )
                or (
                    command == CMD_OUTPUT
                    and (value not in (4, 6) or status.input_name != "USB")
                )
            ):
                raise ProtocolError(
                    "policy_rejected",
                    "Muted routing is unverified for this configuration",
                )
        if fixed_dac and command == CMD_INPUT and value not in FIXED_DAC_INPUTS:
            raise ProtocolError("policy_rejected", "Unverified DAC input transition")
        if command == CMD_OUTPUT:
            destination = OUTPUT_NAMES[value]
            if fixed_dac and value not in FIXED_DAC_OUTPUTS:
                raise ProtocolError(
                    "policy_rejected", "Unverified DAC output transition"
                )
            destination_limit = effective_limit(options, destination, gain)
            if destination_limit is None or limit is None:
                raise ProtocolError(
                    "policy_rejected", "Configure both output volume limits"
                )
            limit = max(limit, destination_limit)
    if command == CMD_VOLUME:
        target = volume_in_half_db(value, step)
        if limit is None and target > current:
            if known_limit is not None and target - offset - boost < known_limit:
                raise ProtocolError("policy_rejected", exceeded)
            return
    else:
        target = current
    if limit is None:
        raise ProtocolError(
            "policy_rejected",
            "Configure the active output's high-gain volume limit"
            if gain == 1
            else "Configure the active output's volume limit",
        )
    if target - offset - boost < limit:
        raise ProtocolError("policy_rejected", exceeded)
    if (
        command == CMD_POWER
        and value == 1
        and status.raw["is_mute"] == 1
        and (fixed_dac or gain != 0 or offset != 0 or status.raw["remote_mute"] != 0)
    ):
        # Waking clears mute, so the ceiling above must hold. Only low-gain
        # preamplifier operation with centred balance and device mute has been measured.
        raise ProtocolError(
            "policy_rejected", "Wake while muted is unverified for this configuration"
        )


def is_baseline_fresh(
    *,
    now: float,
    full_status_at: float | None,
    dirty: bool,
    max_age: float,
) -> bool:
    """Return True only when cached status comes from a recent clean full read."""
    return (
        not dirty
        and full_status_at is not None
        and 0.0 <= (now - full_status_at) <= max_age
    )
