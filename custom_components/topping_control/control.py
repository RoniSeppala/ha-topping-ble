"""Safety policy for independently established DX5 II control operations."""

from collections.abc import Mapping
from decimal import Decimal, InvalidOperation

from .const import CONF_LOUD_CHANGES, LOUD_ANY, LOUD_LIMITS
from .errors import ErrorText
from .peq import DEFAULT_SLOTS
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
    CMD_PEQ_RENAME,
    CMD_PEQ_SLOT,
    CMD_POWER,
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
    PEQ_EDIT_COMMANDS,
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
        raise ProtocolError("invalid_volume", ErrorText("invalid_volume"))
    try:
        db = Decimal(str(value))
    except InvalidOperation:
        raise ProtocolError("invalid_volume", ErrorText("invalid_volume")) from None
    if not db.is_finite() or not -99 <= db <= 0:
        raise ProtocolError("invalid_volume", ErrorText("volume_range"))
    raw = int(-db * 2)
    if db != Decimal(-raw) / 2:
        raise ProtocolError("invalid_volume", ErrorText("volume_range"))
    return raw


def volume_in_half_db(raw: object, step: object) -> int:
    """Express measured wire volume in the same units as configured ceilings."""
    if type(raw) is not int or type(step) is not int or step not in (0, 1):
        raise ProtocolError("invalid_volume", ErrorText("unknown_volume"))
    attenuation = raw * (step + 1)
    if not 0 <= attenuation <= 198:
        raise ProtocolError("invalid_volume", ErrorText("volume_unmeasured"))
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
        raise ProtocolError("policy_rejected", ErrorText("dac_configuration"))
    if command in (CMD_POWER, CMD_VOLUME, CMD_MUTE, CMD_LINE_OUT, *ROUTING_COMMANDS):
        return
    if command in ACTION_COMMANDS:
        if status.raw["mode"] != 0:
            raise ProtocolError("policy_rejected", ErrorText("dac_action"))
        if command not in SCENE_COMMANDS and button_function(status, command) is None:
            raise ProtocolError("policy_rejected", ErrorText("unknown_button_function"))
        return
    if (
        command not in (*PEQ_COMMANDS, *PEQ_EDIT_COMMANDS)
        and type(status.raw.get(CONTROL_ARGUMENTS[command][0])) is not int
    ):
        raise ProtocolError("policy_rejected", ErrorText("unknown_setting"))
    if command in PLAIN_COMMANDS:
        return
    if status.raw["mode"] != 0:
        raise ProtocolError("policy_rejected", ErrorText("dac_setting"))
    if command == CMD_CROSSFEED_CONVOLUTION and status.raw.get("crossfeed_type") != 0:
        raise ProtocolError("policy_rejected", ErrorText("c_presets_inactive"))
    if command == CMD_CROSSFEED_SIMPLE and status.raw.get("crossfeed_type") != 1:
        raise ProtocolError("policy_rejected", ErrorText("s_presets_inactive"))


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
        raise ProtocolError("policy_rejected", ErrorText("choice_in_use_unknown"))
    if removed & (1 << active):
        raise ProtocolError("policy_rejected", ErrorText("choice_in_use"))


def _validate_enabled_route(status: DeviceStatus, command: int, value: int) -> None:
    """Refuse a route which the device does not offer."""
    mask = status.raw["input_options" if command == CMD_INPUT else "output_options"]
    if type(mask) is not int or not 0 <= mask <= (15 if command == CMD_INPUT else 127):
        raise ProtocolError("policy_rejected", ErrorText("unknown_routes"))
    if not mask & (1 << value):
        raise ProtocolError("policy_rejected", ErrorText("route_disabled"))


def _is_loud(status: DeviceStatus, command: int) -> bool:
    """Whether a command that is no setting of its own can recall any level."""
    return command in (
        CMD_LINE_OUT,
        CMD_VOLUME_MEMORY,
        *SCENE_COMMANDS,
        *ROUTING_COMMANDS,
    ) or button_function(status, command) in (KEY_INPUT, KEY_OUTPUT)


def depends_on_peq(command: int, value: int) -> bool:
    """Whether the checks of a command need the present PEQ slot, number or filters."""
    return command in (CMD_PEQ_RANGE, *PEQ_EDIT_COMMANDS) or (
        # An added slot may have been deleted since the last reading.
        command == CMD_PEQ_SLOT and value > DEFAULT_SLOTS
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


def is_recall(
    status: DeviceStatus, command: int, value: int, *, left_dac: bool = False
) -> bool:
    """Whether the level after a command cannot be known before it is sent."""
    if command not in ROUTING_COMMANDS:
        return command in (CMD_LINE_OUT, CMD_VOLUME_MEMORY, *ACTION_COMMANDS)
    if status.raw.get(CONTROL_ARGUMENTS[command][0]) == value:
        return False
    memory = status.raw.get("volume_memory_mode")
    return (
        left_dac
        or memory == (0 if command == CMD_INPUT else 1)
        or (status.raw.get("headphone_gain") == 1 and memory != 2)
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


def _validate_input_memory(status: DeviceStatus, *, left_dac: bool = False) -> None:
    """Refuse a state in which the device can recall a level by itself."""
    if status.raw.get("input_option") != 0:
        return
    memory = status.raw["volume_memory_mode"]
    if memory == 0:
        raise ProtocolError(
            "policy_rejected",
            ErrorText("input_volume_memory"),
        )
    # As in is_recall(): at high gain, an input change counts with either memory.
    if status.raw["headphone_gain"] == 1 and memory != 2:
        raise ProtocolError("policy_rejected", ErrorText("input_high_gain"))
    if left_dac:
        raise ProtocolError(
            "policy_rejected",
            ErrorText("input_after_dac"),
        )


def validate_recalled(
    status: DeviceStatus,
    options: Mapping[str, object],
    *,
    left_dac: bool = False,
) -> None:
    """Decide whether the reported result of a recall may be unmuted."""
    _validate_input_memory(status, left_dac=left_dac)
    validate_policy(status, CMD_MUTE, 0, options)


def validate_recall(
    status: DeviceStatus,
    command: int,
    value: int,
    options: Mapping[str, object],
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
            validate_policy(status, *equivalent, options)
        return
    mode = options.get(CONF_LOUD_CHANGES)
    if command in ROUTING_COMMANDS:
        if status.raw["mode"] != 0:
            raise ProtocolError("policy_rejected", ErrorText("dac_configuration"))
        _validate_enabled_route(status, command, value)
    elif command == CMD_VOLUME_MEMORY and status.raw["mode"] != 0:
        raise ProtocolError("policy_rejected", ErrorText("dac_setting"))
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
                ErrorText("dac_requirements"),
            )
        if mode != LOUD_ANY and (
            effective_limit(options, status.output_name, 0) != 0
            or balance_offset(status) != 0
        ):
            raise ProtocolError(
                "policy_rejected",
                ErrorText("dac_limits"),
            )
    if muted == 1 or mode == LOUD_ANY:
        return
    if mode != LOUD_LIMITS:
        raise ProtocolError(
            "policy_rejected",
            ErrorText("loud_change"),
        )
    if command in ROUTING_COMMANDS or function in (KEY_INPUT, KEY_OUTPUT):
        # The device would stay muted afterwards, so do not mute it at all.
        _validate_input_memory(status)
    if command in (CMD_VOLUME_MEMORY, CMD_LINE_OUT, *ROUTING_COMMANDS):
        # The output is known, so do not mute if unmuting would be refused anyway.
        output = OUTPUT_NAMES[value] if command == CMD_OUTPUT else status.output_name
        if effective_limit(options, output, gain) is None:
            raise ProtocolError(
                "policy_rejected",
                ErrorText("configure_output_limit", {"output": str(output)}),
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
        raise ProtocolError("invalid_command", ErrorText("unsupported_request"))


def validate_rename(status: DeviceStatus) -> None:
    """Check what a new name needs, which cannot change how loud the device is."""
    validate_control_status(status)
    validate_setting_context(status, CMD_PEQ_RENAME)


def validate_policy(
    status: DeviceStatus,
    command: int,
    value: int,
    options: Mapping[str, object],
    *,
    peq_index: object = None,
    peq_slots: int | None = None,
    left_dac: bool = False,
) -> None:
    """Check the live, verified configuration and applicable volume ceiling.

    The status does not hold the PEQ slot and the number of slots, so they are given
    separately if known. The boost of a slot does not count: a limit applies to the
    displayed volume.
    """
    validate_request(command, value)
    if command == CMD_PEQ_SLOT and value > (peq_slots or DEFAULT_SLOTS):
        raise ProtocolError("policy_rejected", ErrorText("peq_slot_missing"))
    if command in (CMD_LINE_OUT, CMD_VOLUME_MEMORY, *ACTION_COMMANDS):
        # Only validate_recall() knows how to handle an unknown resulting level.
        raise ProtocolError("policy_rejected", ErrorText("unknown_level"))
    validate_control_status(status, power=command == CMD_POWER)
    validate_setting_context(status, command)
    if command == CMD_STEP:
        # Rejects a level that the new step cannot represent exactly.
        project_control(status, command, value)
    if status.raw["is_mute"] != 0 and command == CMD_INPUT_SWITCHING and value == 0:
        raise ProtocolError("policy_rejected", ErrorText("setting_under_mute"))
    if command == CMD_INPUT_SWITCHING and value == 0:
        _validate_input_memory(
            DeviceStatus({**status.raw, "input_option": 0}), left_dac=left_dac
        )
    if command == CMD_GAIN and value == 1 and status.raw["volume_memory_mode"] == 1:
        _validate_input_memory(DeviceStatus({**status.raw, "headphone_gain": 1}))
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
    exceeded = ErrorText("limit_exceeded")
    if command == CMD_VOLUME and fixed_dac:
        raise ProtocolError("policy_rejected", ErrorText("dac_volume"))
    if command == CMD_VOLUME and status.raw["is_mute"] != 0:
        raise ProtocolError("policy_rejected", ErrorText("volume_under_mute"))
    if (command == CMD_POWER and value == 0) or (command == CMD_MUTE and value == 1):
        return
    if fixed_dac and (
        status.output_name not in ("LO ALL", "LO BAL")
        or status.input_name not in ("USB", "OPT")
        or status.raw["volume_memory_mode"] != 2
        or gain != 0
        or step != 0
    ):
        raise ProtocolError("policy_rejected", ErrorText("dac_configuration"))
    known_limit, complete = _output_limit(options, status.output_name, gain)
    limit = known_limit if complete else None
    if command in ROUTING_COMMANDS:
        field = CONTROL_ARGUMENTS[command][0]
        _validate_enabled_route(status, command, value)
        if status.raw[field] != value:
            memory = status.raw["volume_memory_mode"]
            if (command == CMD_INPUT and memory == 0) or (
                command == CMD_OUTPUT and memory == 1
            ):
                raise ProtocolError(
                    "policy_rejected",
                    ErrorText("route_volume_memory"),
                )
            if gain == 1 and memory != 2:
                raise ProtocolError(
                    "policy_rejected",
                    ErrorText("high_gain_routing"),
                )
            # Mute was observed to survive every input and output only with these.
            if status.raw["is_mute"] == 1 and (
                fixed_dac or gain != 0 or step != 0 or offset != 0
            ):
                raise ProtocolError(
                    "policy_rejected",
                    ErrorText("muted_routing"),
                )
        if fixed_dac and command == CMD_INPUT and value not in FIXED_DAC_INPUTS:
            raise ProtocolError("policy_rejected", ErrorText("dac_input_change"))
        if command == CMD_OUTPUT:
            destination = OUTPUT_NAMES[value]
            if fixed_dac and value not in FIXED_DAC_OUTPUTS:
                raise ProtocolError("policy_rejected", ErrorText("dac_output_change"))
            destination_limit = effective_limit(options, destination, gain)
            if destination_limit is None or limit is None:
                raise ProtocolError(
                    "policy_rejected", ErrorText("configure_both_limits")
                )
            limit = max(limit, destination_limit)
    if command == CMD_VOLUME:
        target = volume_in_half_db(value, step)
        if limit is None and target > current:
            if known_limit is not None and target - offset < known_limit:
                raise ProtocolError("policy_rejected", exceeded)
            return
    else:
        target = current
    if limit is None:
        raise ProtocolError(
            "policy_rejected",
            ErrorText("configure_high_gain_limit")
            if gain == 1
            and any(
                port.startswith("hpa_")
                for port in _OUTPUT_PORTS[status.output_name or ""]
            )
            else ErrorText("configure_limit"),
        )
    if target - offset < limit:
        raise ProtocolError("policy_rejected", exceeded)
    if (
        command == CMD_POWER
        and value == 1
        and status.raw["is_mute"] == 1
        and (fixed_dac or gain != 0 or offset != 0)
    ):
        # Waking clears mute, so the ceiling above must hold. Only low-gain
        # preamplifier operation with centred balance has been measured.
        raise ProtocolError("policy_rejected", ErrorText("muted_wake"))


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
