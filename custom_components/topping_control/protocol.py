"""Encode and decode TOPPING DX5 II status messages without a transport."""

import json
import math
import struct
import zlib
from collections.abc import Collection, Iterator, Mapping
from dataclasses import dataclass
from types import MappingProxyType

from .errors import ErrorText
from .peq import FILTERS, SLOTS, UNITY_GAIN, PeqState, parse_peq, valid_new_name

_MAGIC = b"\x5e\xc7"
_SINGLE_FRAME = 0xFFFE
_FINAL_FRAGMENT = 0xFFFF
# The body of every frame but the last one, as recorded from the official app.
_FRAGMENT_BODY = 254
# Sequence marker and body length of the binary live level frames.
_METER_HEADER = (0xFFFD, 50)
_HEADER = struct.Struct(">2sHH")
_MAX_PAYLOAD_SIZE = 262_144
_RECEIVE_BUDGET = 128 * 1024
_MAX_RESPONSE_FRAMES = 128
_CORE_FIELDS = {
    "device_name": str,
    "is_on": int,
    "is_mute": int,
    "volume": int,
    "input_type": int,
    "output_type": int,
    "headphone_gain": int,
}

INPUT_NAMES = {0: "USB", 1: "OPT", 2: "COAX", 3: "BT"}
OUTPUT_NAMES = {
    0: "ALL",
    1: "HPA ALL",
    2: "LO ALL",
    3: "HPA SE",
    4: "HPA BAL",
    5: "LO SE",
    6: "LO BAL",
}

CMD_POWER = 256
CMD_VOLUME = 258
CMD_MUTE = 260
CMD_INPUT = 262
CMD_OUTPUT = 264
CMD_APTX = 268
CMD_REMOTE = 270
CMD_STATUS = 278
CMD_LINE_OUT = 288
CMD_SCENE_1 = 302
CMD_SCENE_2 = 304
CMD_PEQ_FILTER = 326
CMD_PEQ_PREAMP = 328
CMD_PEQ_SLOT = 330
CMD_PEQ_PROFILE = 332
CMD_PEQ_STATE = 334
CMD_PEQ_ENABLE = 336
CMD_PEQ_RENAME = 340
CMD_PEQ_CHANNEL = 342
CMD_BALANCE = 350
CMD_GAIN = 354
CMD_INPUT_SWITCHING = 362
CMD_INPUT_RANGE = 364
CMD_OUTPUT_RANGE = 366
CMD_STEP = 370
CMD_VOLUME_MEMORY = 376
CMD_PEQ_MEMORY = 378
CMD_BUTTON_A = 384
CMD_BUTTON_B = 386
CMD_CROSSFEED_MEMORY = 392
CMD_CROSSFEED = 396
CMD_CROSSFEED_CONVOLUTION = 398
CMD_CROSSFEED_SIMPLE = 400
CMD_REMOTE_MUTE = 408
CMD_PEQ_RANGE = 409
CMD_FILTER_RANGE = 410
CMD_CROSSFEED_RANGE = 411
CMD_KEEPALIVE = 413
ROUTING_COMMANDS = (CMD_INPUT, CMD_OUTPUT)
SCENE_COMMANDS = (CMD_SCENE_1, CMD_SCENE_2)
# Custom buttons run the function that is assigned to the same remote button.
BUTTON_FUNCTIONS = {
    CMD_BUTTON_A: "remote_a_key_function",
    CMD_BUTTON_B: "remote_b_key_function",
}
# These commands have no value, neither in the request nor in the reply.
ACTION_COMMANDS = (*SCENE_COMMANDS, *BUTTON_FUNCTIONS)
# A change to one of these settings can also change the active volume or gain.
ROUTING_FIELDS = ("input_type", "output_type", "step", "mode", "volume_memory_mode")

KEY_INPUT = 0
KEY_OUTPUT = 1
KEY_MUTE = 5
KEY_PEQ = 6
KEY_POWER_TRIGGER = 7
KEY_GAIN = 9
KEY_CROSSFEED = 11
# Functions of the knob and of the two free remote control buttons. The device
# also reports 15 after a change in its own menu; its meaning is unknown. Home
# Assistant translates only options in lower case. The labels of the official app
# are their English texts in translations/en.json.
_KEY_FUNCTIONS = {
    KEY_INPUT: "input_select",
    KEY_OUTPUT: "output_select",
    2: "home",
    3: "brightness",
    4: "dim_screen",
    KEY_MUTE: "mute",
    KEY_PEQ: "peq",
    KEY_POWER_TRIGGER: "power_trigger",
    8: "pcm_filter",
    KEY_GAIN: "gain",
    KEY_CROSSFEED: "crossfeed",
    13: "play_pause",
    14: "previous_track",
}

# Settings that cannot raise the volume, with every value of the official app
# (docs/control-protocol.md, "Setters for the remaining settings").
SETTING_OPTIONS: dict[int, tuple[str, dict[int, str]]] = {
    266: ("audio_bt_enable", {0: "off", 1: "on", 2: "bluetooth_input_only"}),
    272: ("usb_mode", {0: "UAC 1.0", 1: "UAC 2.0"}),
    274: ("brightness_type", {0: "low", 1: "medium", 2: "high"}),
    284: (
        "filter",
        {
            0: "f_1",
            1: "f_2",
            2: "f_3",
            3: "f_4",
            4: "f_5",
            5: "f_6",
            6: "f_7",
            7: "f_8",
        },
    ),
    344: ("display_mode", {0: "normal", 1: "vu", 2: "fft"}),
    346: (
        "theme",
        {
            0: "aurora",
            1: "orange",
            2: "peru",
            3: "pea_green",
            4: "dark_khaki",
            5: "rosy_brown",
            6: "blue",
            7: "purple_magic",
            8: "white",
        },
    ),
    348: ("power_trigger", {0: "signal", 1: "12v", 2: "off"}),
    356: ("multifunction_key", _KEY_FUNCTIONS),
    358: (
        "language",
        {
            0: "english",
            1: "simplified_chinese",
            2: "japanese",
            3: "traditional_chinese",
        },
    ),
    CMD_INPUT_SWITCHING: ("input_option", {0: "auto_detect", 1: "manual_selection"}),
    368: ("polarity", {0: "normal", 1: "inverted"}),
    372: ("vu_meter_level", {0: "+4dBu", 1: "+10dBu"}),
    374: (
        "vu_display_mode",
        {0: "all_on", 1: "normal_page", 2: "fft_page", 3: "all_off"},
    ),
    380: ("remote_a_key_function", _KEY_FUNCTIONS),
    382: ("remote_b_key_function", _KEY_FUNCTIONS),
    390: ("spdif_select", {0: "1", 1: "2"}),
    403: (
        "dim_screen_timeout",
        {0: "never", 10: "10_seconds", 30: "30_seconds", 60: "60_seconds"},
    ),
    404: ("dim_screen_type", {0: "show_input_only", 1: "completely_off"}),
    405: ("trigger_out", {0: "follow_power", 1: "follow_line_out"}),
    406: ("multifunction_double_key", _KEY_FUNCTIONS),
    CMD_REMOTE_MUTE: ("remote_mute", {0: "device_mute", 1: "input_based"}),
}
# The same kind of setting with only off and on.
SETTING_SWITCHES = {CMD_APTX: "aptx_enable", CMD_REMOTE: "remote_enable"}
PLAIN_COMMANDS = (*SETTING_OPTIONS, *SETTING_SWITCHES)
# Only the request of these commands calls its value "enable".
_REQUEST_KEYS = dict.fromkeys(SETTING_SWITCHES, "enable")

# Settings that affect loudness and therefore have their own policy.
LEVEL_OPTIONS: dict[int, tuple[str, dict[int, str]]] = {
    CMD_GAIN: ("headphone_gain", {0: "low", 1: "high"}),
    CMD_STEP: ("step", {0: "0.5 dB", 1: "1 dB"}),
}
# Tenths of a decibel: negative is left, positive is right.
BALANCE_VALUES = range(-95, 96, 5)

# Sound processing whose effect on loudness cannot be read.
EFFECT_OPTIONS: dict[int, tuple[str, dict[int, str]]] = {
    CMD_PEQ_SLOT: ("peq_index", {slot: f"EQ{slot}" for slot in range(1, SLOTS + 1)}),
    CMD_CROSSFEED: ("crossfeed_type", {2: "off", 0: "c_presets", 1: "s_presets"}),
    CMD_CROSSFEED_CONVOLUTION: (
        "convolution",
        {0: "c1", 1: "c2"},
    ),
    CMD_CROSSFEED_SIMPLE: (
        "simple",
        {
            0: "s1",
            1: "s2",
            2: "s3",
            3: "s4",
        },
    ),
}
# Enabled choices, as a bit mask whose bit number is given for each name. The
# app never clears bit 0 of the PEQ and crossfeed masks, which stands for off.
RANGE_OPTIONS: dict[int, tuple[str, dict[int, str]]] = {
    CMD_INPUT_RANGE: ("input_options", INPUT_NAMES),
    CMD_OUTPUT_RANGE: ("output_options", OUTPUT_NAMES),
    CMD_PEQ_RANGE: ("peq_options", {slot: f"EQ{slot}" for slot in range(1, SLOTS + 1)}),
    CMD_FILTER_RANGE: ("pcm_options", {code: f"F-{code + 1}" for code in range(8)}),
    CMD_CROSSFEED_RANGE: (
        "crossfeed_options",
        {1: "C1", 2: "C2", 3: "S1", 4: "S2", 5: "S3", 6: "S4"},
    ),
}
_MEMORY_MODES = {0: "follow_input", 1: "follow_output", 2: "disabled"}
# Settings that recall a stored volume, with a safety policy of their own.
RECALL_OPTIONS: dict[int, tuple[str, dict[int, str]]] = {
    CMD_LINE_OUT: ("mode", {0: "preamp", 1: "dac"}),
    CMD_VOLUME_MEMORY: ("volume_memory_mode", _MEMORY_MODES),
}
# Settings that recall stored sound processing, like selecting another PEQ slot.
MEMORY_OPTIONS: dict[int, tuple[str, dict[int, str]]] = {
    CMD_PEQ_MEMORY: ("peq_memory_mode", _MEMORY_MODES),
    CMD_CROSSFEED_MEMORY: ("crossfeed_memory_mode", _MEMORY_MODES),
}
# Settings without a selector.
MONITORED_OPTIONS: dict[str, dict[int, str]] = {
    "aptx_enable": {0: "off", 1: "on"},
    "remote_enable": {0: "off", 1: "on"},
}
EFFECT_COMMANDS = (*EFFECT_OPTIONS, *MEMORY_OPTIONS, CMD_PEQ_ENABLE)
# Reported only by replies and events, never by the full status.
PEQ_COMMANDS = (CMD_PEQ_SLOT, CMD_PEQ_ENABLE)
PEQ_FIELDS = ("peq_index", "enable")

# These write a new profile, or the name of one.
PROFILE_COMMANDS = (CMD_PEQ_PROFILE, CMD_PEQ_RENAME)
# Their reply does not repeat what was written, so only a query confirms it.
PEQ_EDIT_COMMANDS = (CMD_PEQ_FILTER, CMD_PEQ_PREAMP, *PROFILE_COMMANDS)
# Edits of the active slot, with every field in the order of the official app.
_EDITED_CHANNEL = ("l_or_r", range(3))
# -12 to 12 dB. The app calculates with less precision, and its values must go back
# as they are: they differed from the exact ones by up to 24.
_PREAMP_VALUES = range(
    round(UNITY_GAIN * 10 ** (-12 / 20)) - 24, round(UNITY_GAIN * 10 ** (12 / 20)) + 25
)
EDIT_ARGUMENTS: dict[int, tuple[tuple[str, range], ...]] = {
    CMD_PEQ_FILTER: (
        ("peq_index", range(SLOTS)),
        ("fir_index", range(10)),
        _EDITED_CHANNEL,
        ("enable", range(2)),
        ("type", range(1, 6)),
        ("frequency", range(20, 20_001)),
        ("gain", range(-120, 121)),
        ("q_val", range(1_000, 150_001)),
    ),
    CMD_PEQ_PREAMP: (
        ("peq_index", range(SLOTS)),
        _EDITED_CHANNEL,
        ("enable", range(2)),
        ("gain", _PREAMP_VALUES),
    ),
    CMD_PEQ_CHANNEL: (("channel", range(3)),),
}

# The physical endpoints and step-dependent wire interpretation are verified.
# The stricter step-specific range is checked against the live status.
VOLUME_SETTER_VALUES = range(199)
CONTROL_ARGUMENTS: dict[int, tuple[str, Collection[int]]] = {
    CMD_POWER: ("is_on", (0, 1)),
    CMD_VOLUME: ("volume", VOLUME_SETTER_VALUES),
    CMD_MUTE: ("is_mute", (0, 1)),
    CMD_INPUT: ("input_type", INPUT_NAMES.keys()),
    CMD_OUTPUT: ("output_type", OUTPUT_NAMES.keys()),
    **{
        command: (field, labels.keys())
        for command, (field, labels) in (
            SETTING_OPTIONS
            | LEVEL_OPTIONS
            | EFFECT_OPTIONS
            | RECALL_OPTIONS
            | MEMORY_OPTIONS
        ).items()
    },
    **{command: (field, (0, 1)) for command, field in SETTING_SWITCHES.items()},
    **{
        # At least one choice; where bit 0 stands for off, it must be set.
        command: (field, range(1, 2 << max(labels), 1 if 0 in labels else 2))
        for command, (field, labels) in RANGE_OPTIONS.items()
    },
    CMD_BALANCE: ("balance", BALANCE_VALUES),
    CMD_PEQ_ENABLE: ("enable", (0, 1)),
}


class ProtocolError(ValueError):
    """A validation failure with a fixed, sanitised reason."""

    def __init__(self, reason: str, message: str | ErrorText) -> None:
        """Take a translatable text, or details of an invalid response for the logs."""
        super().__init__(str(message))
        self.reason = reason
        self.message = (
            ErrorText("invalid_response", {"code": reason})
            if isinstance(message, str)
            else message
        )


@dataclass(frozen=True)
class DeviceStatus:
    """Validated status fields, preserving raw settings and codes."""

    raw: Mapping[str, object]

    @property
    def input_name(self) -> str | None:
        """Return the independently confirmed input name, if known."""
        code = self.raw["input_type"]
        assert isinstance(code, int)
        return INPUT_NAMES.get(code)

    @property
    def output_name(self) -> str | None:
        """Return the independently confirmed output name, if known."""
        code = self.raw["output_type"]
        assert isinstance(code, int)
        return OUTPUT_NAMES.get(code)


def _is_edit(cmd: int, data: Mapping[str, object]) -> bool:
    """Whether these are the complete and valid arguments of an edit."""
    arguments = EDIT_ARGUMENTS.get(cmd)
    return (
        arguments is not None
        and list(data) == [field for field, _ in arguments]
        and all(
            type(data[field]) is int and data[field] in values
            for field, values in arguments
        )
    )


def _is_channel(gain: object, filters: object, index: object, side: int) -> bool:
    """Whether this is one complete channel of a profile in the order of the app."""
    return (
        isinstance(gain, dict)
        and _is_edit(CMD_PEQ_PREAMP, gain)
        and (gain["peq_index"], gain["l_or_r"]) == (index, side)
        and isinstance(filters, list)
        and len(filters) == FILTERS
        and all(
            isinstance(item, dict)
            and _is_edit(CMD_PEQ_FILTER, item)
            and (item["peq_index"], item["fir_index"], item["l_or_r"])
            == (index, number, side)
            for number, item in enumerate(filters)
        )
    )


def _is_profile(data: Mapping[str, object]) -> bool:
    """Whether this is a complete profile, for both channels together."""
    return (
        list(data)
        == [
            *("index", "name", "channel", "filter_num"),
            *("left_gain", "right_gain", "left_filters", "right_filters"),
        ]
        and type(data["index"]) is int
        and data["index"] in range(SLOTS)
        and valid_new_name(data["name"])
        and all(type(data[field]) is int for field in ("channel", "filter_num"))
        and (data["channel"], data["filter_num"]) == (2, FILTERS)
        and all(
            _is_channel(
                data[f"{name}_gain"], data[f"{name}_filters"], data["index"], side
            )
            for side, name in enumerate(("left", "right"))
        )
    )


def _is_rename(data: Mapping[str, object]) -> bool:
    """Whether this is a slot with a valid new name."""
    return (
        list(data) == ["index", "name"]
        and type(data["index"]) is int
        and data["index"] in range(SLOTS)
        and valid_new_name(data["name"])
    )


def _body(message: Mapping[str, object]) -> bytes:
    """Return the compressed message with its checksum."""
    compressed = zlib.compress(
        json.dumps(message, separators=(",", ":")).encode(), level=9, wbits=-15
    )
    return compressed + zlib.crc32(compressed).to_bytes(4, "big")


def _encode(message: Mapping[str, object]) -> bytes:
    """Return a message as a single frame."""
    body = _body(message)
    if len(body) > 255:
        raise ProtocolError("invalid_length", "Unsupported outgoing frame length")
    return _HEADER.pack(_MAGIC, _SINGLE_FRAME, len(body)) + body


def _encode_profile(message: Mapping[str, object]) -> bytes:
    """Return a whole profile as two frames, the only number that was ever sent."""
    body = _body(message)
    parts = [
        body[start : start + _FRAGMENT_BODY]
        for start in range(0, len(body), _FRAGMENT_BODY)
    ]
    if len(parts) != 2:
        raise ProtocolError("invalid_length", "Unsupported outgoing message length")
    return b"".join(
        _HEADER.pack(_MAGIC, sequence, len(part)) + part
        for sequence, part in zip((0, _FINAL_FRAGMENT), parts, strict=True)
    )


def split_frames(request: bytes) -> list[bytes]:
    """Return the frames of a request, each of which is written on its own."""
    frames = []
    while request:
        size = _frame_size(*_frame_header(request))
        frames.append(request[:size])
        request = request[size:]
    return frames


def build_request(cmd: int, session_id: int, data: Mapping[str, object]) -> bytes:
    """Encode only established requests, given by the reported field name.

    Only a whole profile has more than one frame; see split_frames().
    """
    if type(session_id) is not int or not 1 <= session_id <= 65535:
        raise ProtocolError("invalid_session", "Invalid request session identifier")
    if (
        not isinstance(data, Mapping)
        or type(cmd) is not int
        or not (
            (cmd in (CMD_STATUS, CMD_PEQ_STATE, *ACTION_COMMANDS) and not data)
            or (
                cmd in CONTROL_ARGUMENTS
                and data.keys() == {CONTROL_ARGUMENTS[cmd][0]}
                and type(data[CONTROL_ARGUMENTS[cmd][0]]) is int
                and data[CONTROL_ARGUMENTS[cmd][0]] in CONTROL_ARGUMENTS[cmd][1]
            )
            or _is_edit(cmd, data)
            or (cmd == CMD_PEQ_PROFILE and _is_profile(data))
            or (cmd == CMD_PEQ_RENAME and _is_rename(data))
        )
    ):
        raise ProtocolError("invalid_command", "Unsupported command or arguments")
    message = {
        "cmd": cmd,
        "type": 0,
        "session_id": session_id,
        "errcode": 0,
        "errmsg": "",
        "data": {_REQUEST_KEYS.get(cmd, field): data[field] for field in data},
    }
    return _encode_profile(message) if cmd == CMD_PEQ_PROFILE else _encode(message)


# Control is restricted to the firmware and setting codes established during
# the supervised experiments. Individual operations impose further restrictions.
_CONTROL_SETTINGS = {
    "device_name": ("DX5 II",),
    "xmos_version": (611,),
    "mcu_version": (611,),
    "bt_version": (260,),
    "is_on": (1,),
    "is_mute": (0, 1),
    "volume": range(199),
    "input_type": INPUT_NAMES.keys(),
    "output_type": OUTPUT_NAMES.keys(),
    "headphone_gain": (0, 1),
    "step": (0, 1),
    "mode": (0, 1),
    "balance": BALANCE_VALUES,
    "power_trigger": (0, 1, 2),
    "trigger_out": (0, 1),
    "remote_mute": (0, 1),
    "volume_memory_mode": (0, 1, 2),
    "peq_memory_mode": (0, 1, 2),
    "crossfeed_memory_mode": (0, 1, 2),
    "input_options": range(16),
    "output_options": range(128),
}


def validate_control_status(status: DeviceStatus, *, power: bool = False) -> None:
    """Reject missing or unsupported safety settings before control."""
    for field, allowed in _CONTROL_SETTINGS.items():
        if power and field == "is_on":
            allowed = (0, 1)
        value = status.raw.get(field)
        expected_type = str if field == "device_name" else int
        if type(value) is not expected_type or value not in allowed:
            raise ProtocolError(
                "unsafe_status", ErrorText("unsupported_setting", {"field": field})
            )
    if status.raw["step"] == 1 and status.raw["volume"] not in range(100):
        raise ProtocolError("unsafe_status", ErrorText("volume_outside_step"))
    for field, mask_field in (
        ("input_type", "input_options"),
        ("output_type", "output_options"),
    ):
        code, mask = status.raw[field], status.raw[mask_field]
        assert type(code) is int and type(mask) is int
        if not mask & (1 << code):
            raise ProtocolError(
                "unsafe_status", ErrorText("active_route_disabled", {"field": field})
            )
    # HPA BAL keeps its volume in this mode, while the line outputs report 0 dB.
    if (
        status.raw["mode"] == 1
        and status.output_name != "HPA BAL"
        and (
            status.output_name not in ("LO SE", "LO BAL", "LO ALL")
            or status.raw["volume"] != 0
        )
    ):
        raise ProtocolError("unsafe_status", ErrorText("dac_output"))


def project_control(before: DeviceStatus, command: int, value: int) -> DeviceStatus:
    """Return the status expected after a command, keeping the level in decibels."""
    raw = {**before.raw, CONTROL_ARGUMENTS[command][0]: value}
    if command == CMD_STEP and before.raw["step"] != value:
        volume = before.raw["volume"]
        assert type(volume) is int
        if value == 1 and volume % 2:
            raise ProtocolError(
                "policy_rejected",
                ErrorText("volume_between_steps"),
            )
        raw["volume"] = volume // 2 if value == 1 else volume * 2
    return DeviceStatus(MappingProxyType(raw))


def known_firmware(status: DeviceStatus) -> bool:
    """Whether the evidence for this integration comes from the same firmware."""
    return all(
        status.raw.get(field) in _CONTROL_SETTINGS[field]
        for field in ("xmos_version", "mcu_version", "bt_version")
    )


def answers_peq(status: DeviceStatus) -> bool:
    """Whether the PEQ query was recorded in this state: awake, known firmware."""
    return known_firmware(status) and status.raw.get("is_on") == 1


def _unexpected(field: str, expected: object, reported: object) -> ErrorText:
    return ErrorText(
        "unexpected_setting",
        {"field": field, "expected": repr(expected), "reported": repr(reported)},
    )


def verify_control(
    before: DeviceStatus, after: DeviceStatus, command: int, value: int
) -> None:
    """Confirm the requested setting and unchanged safety settings."""
    validate_control_status(after, power=command == CMD_POWER)
    changed = CONTROL_ARGUMENTS[command][0]
    projected = project_control(before, command, value).raw
    for field in _CONTROL_SETTINGS:
        expected = projected[field]
        if (
            field == "is_mute"
            and command == CMD_POWER
            and before.raw["is_on"] == 0
            and after.raw["is_on"] == value == 1
            and after.raw["is_mute"] == 0
        ):
            # Waking from muted standby clears mute without a mute event.
            continue
        if (
            field == "volume"
            and command == CMD_STEP
            and (before.raw["step"], value) == (1, 0)
            and type(expected) is int
            and after.raw["volume"] == expected + 1
        ):
            # At 1 dB steps the device hides a half decibel of extra attenuation
            # and restores it with 0.5 dB steps.
            continue
        if after.raw[field] != expected:
            raise ProtocolError(
                "state_mismatch",
                _unexpected(field, expected, after.raw[field]),
            )
    if changed not in _CONTROL_SETTINGS and command not in PEQ_COMMANDS:
        reported = after.raw.get(changed)
        if type(reported) is not int or reported != value:
            raise ProtocolError(
                "state_mismatch",
                _unexpected(changed, value, reported),
            )


# Settings which a recall may change besides the requested one.
_LEVEL_FIELDS = frozenset({"volume", "headphone_gain"})
_SCENE_FIELDS = frozenset(_CONTROL_SETTINGS) - {
    *("device_name", "xmos_version", "mcu_version", "bt_version"),
    *("is_on", "is_mute"),
}
_BUTTON_FIELDS = {
    KEY_INPUT: _LEVEL_FIELDS | {"input_type"},
    KEY_OUTPUT: _LEVEL_FIELDS | {"output_type"},
    KEY_MUTE: frozenset({"is_mute"}),
    KEY_POWER_TRIGGER: frozenset({"power_trigger"}),
    KEY_GAIN: frozenset({"headphone_gain"}),
}


def button_function(status: DeviceStatus, command: int) -> int | None:
    """Return the known function which a custom button runs, if any."""
    field = BUTTON_FUNCTIONS.get(command)
    code = None if field is None else status.raw.get(field)
    return code if type(code) is int and code in _KEY_FUNCTIONS else None


def verify_recall(
    before: DeviceStatus, after: DeviceStatus, command: int, value: int
) -> None:
    """Confirm a change whose resulting level could not be known beforehand."""
    validate_control_status(after)
    raw = dict(before.raw)
    if command in SCENE_COMMANDS:
        allowed = _SCENE_FIELDS
    elif command in BUTTON_FUNCTIONS:
        function = button_function(before, command)
        allowed = _BUTTON_FIELDS.get(-1 if function is None else function, frozenset())
    else:
        allowed = _LEVEL_FIELDS
        raw[CONTROL_ARGUMENTS[command][0]] = value
    for field in _CONTROL_SETTINGS:
        if field not in allowed and after.raw[field] != raw[field]:
            raise ProtocolError(
                "state_mismatch",
                _unexpected(field, raw[field], after.raw[field]),
            )


def _frame_header(packet: bytes | bytearray) -> tuple[int, int]:
    if len(packet) < _HEADER.size:
        raise ProtocolError("incomplete_header", "Incomplete frame header")
    magic, sequence, length = _HEADER.unpack_from(packet)
    if magic != _MAGIC:
        raise ProtocolError("invalid_magic", "Invalid frame magic")
    return sequence, length


def _frame_size(sequence: int, length: int) -> int:
    if length < (4 if sequence == _SINGLE_FRAME else 1):
        raise ProtocolError("invalid_length", "Invalid frame body length")
    return _HEADER.size + int(length)


def _checked_content(body: bytes) -> bytes:
    if len(body) < 4:
        raise ProtocolError("invalid_length", "Invalid message body length")
    content = body[:-4]
    if zlib.crc32(content) != int.from_bytes(body[-4:], "big"):
        raise ProtocolError("checksum", "Invalid frame checksum")
    return content


def _decode_body(body: bytes) -> bytes:
    compressed = _checked_content(body)

    decoder = zlib.decompressobj(-15)
    try:
        payload = decoder.decompress(compressed, _MAX_PAYLOAD_SIZE + 1)
    except zlib.error as error:
        raise ProtocolError("compression", "Invalid compressed payload") from error
    if len(payload) > _MAX_PAYLOAD_SIZE:
        raise ProtocolError("payload_limit", "Oversized status payload")
    if not decoder.eof or decoder.unconsumed_tail or decoder.unused_data:
        raise ProtocolError("compression", "Incomplete or trailing compressed data")

    return payload


def _unique_object(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON key")
        result[key] = value
    return result


def _reject_constant(value: str) -> object:
    raise ValueError("Invalid JSON numeric constant")


def _bounded_int(value: str) -> int:
    number = int(value)
    if not -(2**63) <= number < 2**63:
        # Home Assistant cannot send a larger one to its frontend.
        raise ValueError("JSON number exceeds supported range")
    return number


def _finite_float(value: str) -> float:
    number = float(value)
    if not math.isfinite(number):
        raise ValueError("JSON number exceeds supported range")
    return number


def _decode_payload(payload: bytes) -> dict[str, object]:
    try:
        message: object = json.loads(
            payload.decode("utf-8"),
            object_pairs_hook=_unique_object,
            parse_constant=_reject_constant,
            parse_int=_bounded_int,
            parse_float=_finite_float,
        )
    except (ValueError, RecursionError) as error:
        raise ProtocolError("invalid_json", "Invalid status JSON") from error

    if not isinstance(message, dict):
        raise ProtocolError("invalid_envelope", "Invalid status message object")
    return message


def _parse_status_message(
    message: dict[str, object], session_id: int = 1
) -> DeviceStatus:
    for field, expected in (
        ("session_id", session_id),
        ("errcode", 0),
        ("errmsg", ""),
    ):
        if message.get(field) != expected:
            raise ProtocolError("invalid_envelope", f"Unexpected response {field}")

    data = message["data"]
    assert isinstance(data, dict)
    for field, field_type in _CORE_FIELDS.items():
        if type(data.get(field)) is not field_type:
            raise ProtocolError(
                "invalid_fields", f"Missing or invalid status field: {field}"
            )

    return DeviceStatus(MappingProxyType(data))


@dataclass(frozen=True)
class StatusEvent:
    """An independently observed state event or reconciliation trigger."""

    field: str
    value: int
    reconcile: bool = False


_EVENT_FIELDS = {
    CMD_POWER: "is_on",
    CMD_VOLUME: "volume",
    CMD_MUTE: "is_mute",
    CMD_INPUT: "input_type",
    CMD_OUTPUT: "output_type",
    288: "mode",
    354: "headphone_gain",
    298: "sampling",
    CMD_PEQ_SLOT: "peq_index",
    CMD_PEQ_ENABLE: "enable",
    344: "display_mode",
    370: "step",
    372: "vu_meter_level",
    376: "volume_memory_mode",
    # Reported on every recorded wake, before or after the confirming status.
    394: "dc_detection_sensitivity",
    # Turning crossfeed off reports both presets; routing may recall the type.
    CMD_CROSSFEED: "crossfeed_type",
    CMD_CROSSFEED_CONVOLUTION: "convolution",
    CMD_CROSSFEED_SIMPLE: "simple",
}


@dataclass(frozen=True)
class CommandAcknowledgement:
    """A correlated, validated setter response."""

    command: int
    session_id: int
    volume: int | None = None
    step: int | None = None


@dataclass(frozen=True)
class UnrecognisedEvent:
    """A well-framed unsolicited notification for an unmapped command."""

    command: int
    # The content of a PEQ message, or None if it cannot be read.
    peq: PeqState | None = None


@dataclass(frozen=True)
class PeqReply:
    """The answer to a PEQ query, without content if it cannot be read."""

    state: PeqState | None


@dataclass(frozen=True)
class InputLevel:
    """The signal at the input in dBFS, before PEQ, mute and volume."""

    left: int
    right: int
    bands: tuple[int, ...]


@dataclass(frozen=True)
class KeepAlive:
    """The question of the device whether to continue the stream of input levels."""

    session_id: int
    sequence: int


type LiveMessage = InputLevel | KeepAlive
type Message = (
    DeviceStatus
    | StatusEvent
    | CommandAcknowledgement
    | UnrecognisedEvent
    | PeqReply
    | LiveMessage
)

# The first bytes of every recorded level frame.
_METER_PREFIX = bytes.fromhex("9c010200")
_METER = struct.Struct("<8x2h30b4x")
# Quieter signals are shown with this value too.
LEVEL_MINIMUM = -60


def _parse_level(content: bytes) -> InputLevel | None:
    """Read a level frame, or return None if it has another content."""
    if not content.startswith(_METER_PREFIX):
        return None
    left, right, *bands = (
        max(LEVEL_MINIMUM, min(0, value)) for value in _METER.unpack(content)
    )
    return InputLevel(left, right, tuple(bands))


def build_keepalive_answer(message: KeepAlive) -> bytes:
    """Encode the answer, which repeats the message with another type."""
    return _encode(
        {
            "cmd": CMD_KEEPALIVE,
            "type": 1,
            "session_id": message.session_id,
            "errcode": 0,
            "errmsg": "",
            "data": {"seq": message.sequence},
        }
    )


class PersistentDecoder:
    """Decode a stream of notifications with per-message resource limits."""

    def __init__(self) -> None:
        self._fragment_count = 0
        self._generation = 0
        self._buffer = bytearray()
        self._fragments = bytearray()
        self._next_sequence: int | None = None
        self._received = 0
        self._notifications = 0
        self._first_header: tuple[int, int] | None = None
        # Whether a message has started on this connection.
        self._started = False
        self._leftovers = 0
        # PEQ queries that are no longer waited for, by session identifier.
        self.abandoned: set[object] = set()
        # Whether somebody wants the input levels, and what keeps them coming.
        self.live = False

    @property
    def assembly_generation(self) -> int:
        """Change when the oldest pending message completes."""
        return self._generation

    @property
    def has_partial(self) -> bool:
        """Whether a frame or numbered message is still incomplete."""
        return bool(self._buffer or self._next_sequence is not None)

    def incomplete(self, since: int = 0) -> str:
        """Describe pending data, or whether a message completed after a generation."""
        if self._next_sequence is not None:
            return "incomplete_fragments"
        if not self._buffer:
            return (
                "no_response" if self._generation == since else "no_matching_response"
            )
        if len(self._buffer) < _HEADER.size:
            return "incomplete_header"
        return "incomplete_body"

    @property
    def reception(self) -> str:
        """Summarise the received framing without payload contents."""
        header = "none"
        if self._first_header is not None:
            sequence, length = self._first_header
            header = f"0x{sequence:04X}/{length}"
        return (
            f"notifications={self._notifications} bytes={self._received} "
            f"first_header={header}"
        )

    def _validate_sequence(self, sequence: int) -> None:
        if sequence == _SINGLE_FRAME:
            return
        if self._next_sequence is None:
            valid = sequence == 0
        else:
            valid = sequence == _FINAL_FRAGMENT or sequence == self._next_sequence
        if not valid:
            raise ProtocolError("unsupported_sequence", "Unexpected frame sequence")

    def _assemble_body(self, sequence: int, body: bytes) -> bytes | None:
        if sequence == _SINGLE_FRAME:
            return body
        self._fragment_count += 1
        if self._fragment_count > _MAX_RESPONSE_FRAMES:
            raise ProtocolError("frame_limit", "Message frame count exceeded")
        if len(self._fragments) + len(body) > _RECEIVE_BUDGET:
            raise ProtocolError("receive_limit", "Message receive budget exceeded")
        self._fragments.extend(body)
        if sequence != _FINAL_FRAGMENT:
            self._next_sequence = sequence + 1
            return None
        complete = bytes(self._fragments)
        self._fragments.clear()
        self._fragment_count = 0
        self._next_sequence = None
        return complete

    def _messages(
        self, notification: bytes | bytearray
    ) -> Iterator[dict[str, object] | LiveMessage]:
        """Decode complete envelopes, preserving any partial assembly."""
        self._notifications += 1
        self._received += len(notification)
        if len(self._buffer) + len(notification) > _RECEIVE_BUDGET:
            raise ProtocolError("receive_limit", "Response receive budget exceeded")
        self._buffer.extend(notification)
        while len(self._buffer) >= _HEADER.size:
            header = _frame_header(self._buffer)
            if self._first_header is None:
                self._first_header = header
            sequence, body_length = header
            # The device finishes a reply to the previous connection on a new one.
            leftover = not self._started and (
                0 < sequence < _MAX_RESPONSE_FRAMES or sequence == _FINAL_FRAGMENT
            )
            if header != _METER_HEADER and not leftover:
                self._validate_sequence(sequence)
                self._started = True
            size = _frame_size(sequence, body_length)
            if len(self._buffer) < size:
                break
            body = bytes(self._buffer[_HEADER.size : size])
            del self._buffer[:size]
            if header == _METER_HEADER:
                # It completes the pending data unless a numbered message is still
                # waiting for its next part.
                level = _parse_level(_checked_content(body))
                if self._next_sequence is None:
                    self._generation += 1
                if self.live and level is not None:
                    yield level
                continue
            if leftover:
                self._leftovers += 1
                if self._leftovers > _MAX_RESPONSE_FRAMES:
                    raise ProtocolError("frame_limit", "Message frame count exceeded")
                continue
            complete = self._assemble_body(sequence, body)
            if complete is None:
                continue
            if self._next_sequence is None:
                self._generation += 1
            message = _decode_payload(_decode_body(complete))
            for field in ("cmd", "type", "session_id", "errcode"):
                if type(message.get(field)) is not int:
                    raise ProtocolError("invalid_envelope", "Invalid response envelope")
            data = message.get("data")
            if message["cmd"] == CMD_KEEPALIVE:
                if (
                    message["type"] != 0
                    or message["errcode"] != 0
                    or message.get("errmsg") != ""
                    or not isinstance(data, dict)
                    or data.keys() != {"seq"}
                    or type(data["seq"]) is not int
                ):
                    raise ProtocolError(
                        "invalid_envelope", "Invalid unsolicited envelope"
                    )
                if self.live:
                    assert isinstance(message["session_id"], int)
                    yield KeepAlive(message["session_id"], data["seq"])
                continue
            if message["type"] != 1 or not isinstance(data, dict):
                raise ProtocolError("invalid_envelope", "Invalid response envelope")
            yield message

    def feed_messages(
        self,
        notification: bytes | bytearray,
        *,
        session_id: int = 1,
        command: int = CMD_STATUS,
        arguments: Mapping[str, object] | None = None,
        strict: bool = False,
    ) -> list[Message]:
        """Validate the entire notification before dispatching its messages."""
        results: list[Message] = []
        for message in self._messages(notification):
            if isinstance(message, (InputLevel, KeepAlive)):
                results.append(message)
                continue
            cmd = message["cmd"]
            assert isinstance(cmd, int)
            if cmd == CMD_STATUS and message["session_id"] != 0:
                if self._next_sequence is not None:
                    raise ProtocolError(
                        "unsupported_sequence", "Overlapping status response"
                    )
                if command != CMD_STATUS:
                    raise ProtocolError(
                        "unexpected_status", "Unexpected status response"
                    )
                results.append(_parse_status_message(message, session_id))
                continue
            if cmd == CMD_PEQ_STATE and message["session_id"] in self.abandoned:
                self.abandoned.discard(message["session_id"])
                continue
            if cmd == command == CMD_PEQ_STATE and message["session_id"] != 0:
                if (
                    message["session_id"] != session_id
                    or message["errcode"] != 0
                    or message.get("errmsg") != ""
                ):
                    raise ProtocolError("invalid_ack", "Unexpected PEQ response")
                results.append(PeqReply(parse_peq(message["data"])))
                continue
            if message["session_id"] != 0 and (strict or command != CMD_STATUS):
                data = message["data"]
                expected_keys = set(arguments or {})
                if command in ROUTING_COMMANDS:
                    expected_keys.update(("volume", "step"))
                if command == CMD_PEQ_ENABLE and arguments is not None:
                    # The setter takes 0 or 1 and the reply holds a Boolean.
                    arguments = {"enable": bool(arguments["enable"])}
                elif command in PEQ_EDIT_COMMANDS and arguments is not None:
                    arguments, expected_keys = {}, set()
                if (
                    cmd != command
                    or command == CMD_STATUS
                    or message["session_id"] != session_id
                    or message["errcode"] != 0
                    or message.get("errmsg") != ""
                    or arguments is None
                    or not isinstance(data, dict)
                    or data.keys() != expected_keys
                    or any(
                        type(data[key]) is not type(value) or data[key] != value
                        for key, value in arguments.items()
                    )
                ):
                    raise ProtocolError(
                        "invalid_ack", "Unexpected command acknowledgement"
                    )
                if command in ROUTING_COMMANDS:
                    volume, step = data["volume"], data["step"]
                    if (
                        type(step) is not int
                        or step not in (0, 1)
                        or type(volume) is not int
                        or not 0 <= volume <= (198 if step == 0 else 99)
                    ):
                        raise ProtocolError("invalid_ack", "Invalid routing volume")
                    results.append(
                        CommandAcknowledgement(cmd, session_id, volume, step)
                    )
                else:
                    results.append(CommandAcknowledgement(cmd, session_id))
                continue
            if (field := _EVENT_FIELDS.get(cmd)) is None:
                if message["session_id"] != 0:
                    continue
                if message["errcode"] != 0 or message.get("errmsg") != "":
                    raise ProtocolError(
                        "invalid_envelope", "Invalid state event envelope"
                    )
                results.append(
                    UnrecognisedEvent(
                        cmd,
                        parse_peq(message["data"]) if cmd == CMD_PEQ_STATE else None,
                    )
                )
                continue
            data = message["data"]
            if (
                message["session_id"] != 0
                or message["errcode"] != 0
                or message.get("errmsg") != ""
                or not isinstance(data, dict)
                or data.keys() != {field}
            ):
                raise ProtocolError("invalid_envelope", "Invalid state event envelope")
            value = data[field]
            if type(value) is not (
                bool if field in ("is_on", "is_mute", "enable") else int
            ):
                raise ProtocolError("invalid_fields", "Invalid state event value")
            value = int(value)
            reconcile = (
                field
                in (
                    "output_type",
                    "peq_index",
                    "mode",
                    "step",
                    "volume_memory_mode",
                )
                or (field == "input_type" and value not in INPUT_NAMES)
                or (field == "headphone_gain" and value not in (0, 1))
                or (field == "volume" and value not in VOLUME_SETTER_VALUES)
            )
            results.append(StatusEvent(field, value, reconcile))
        return results
