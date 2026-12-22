"""Encode and decode TOPPING DX5 II status messages without a transport."""

import json
import math
import struct
import zlib
from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from types import MappingProxyType

_MAGIC = b"\x5e\xc7"
_SINGLE_FRAME = 0xFFFE
_FINAL_FRAGMENT = 0xFFFF
_HEADER = struct.Struct(">2sHH")
_MAX_PAYLOAD_SIZE = 262_144
_RECEIVE_BUDGET = 128 * 1024
_MAX_RESPONSE_FRAMES = 128
_STATUS_REQUEST = bytes.fromhex(
    "5ec7fffe0044ab564ace4d51b23232b7d0512aa92c4855b232d0512a4e2d2ececccf8bcf04ca"
    "18ea28a5161525e7a740a480ecdce274252b25251da594c4924425abeada5a00336b2895"
)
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
CMD_STATUS = 278
CMD_KEEPALIVE = 413
ROUTING_COMMANDS = (CMD_INPUT, CMD_OUTPUT)
# A change to one of these settings can also change the active volume or gain.
ROUTING_FIELDS = ("input_type", "output_type", "step", "mode", "volume_memory_mode")

# The physical endpoints and step-dependent wire interpretation are verified.
# The stricter step-specific range is checked against the live status.
VOLUME_SETTER_VALUES = range(199)
CONTROL_ARGUMENTS = {
    CMD_POWER: ("is_on", (0, 1)),
    CMD_VOLUME: ("volume", VOLUME_SETTER_VALUES),
    CMD_MUTE: ("is_mute", (0, 1)),
    CMD_INPUT: ("input_type", INPUT_NAMES.keys()),
    CMD_OUTPUT: ("output_type", OUTPUT_NAMES.keys()),
}


class ProtocolError(ValueError):
    """A validation failure with a fixed, sanitised reason."""

    def __init__(self, reason: str, message: str) -> None:
        super().__init__(message)
        self.reason = reason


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


def build_request(cmd: int, session_id: int, data: Mapping[str, object]) -> bytes:
    """Encode only established outgoing request schemas."""
    if type(session_id) is not int or not 1 <= session_id <= 65535:
        raise ProtocolError("invalid_session", "Invalid request session identifier")
    if (
        not isinstance(data, Mapping)
        or type(cmd) is not int
        or not (
            (cmd == CMD_STATUS and not data)
            or (
                cmd in CONTROL_ARGUMENTS
                and data.keys() == {CONTROL_ARGUMENTS[cmd][0]}
                and type(data[CONTROL_ARGUMENTS[cmd][0]]) is int
                and data[CONTROL_ARGUMENTS[cmd][0]] in CONTROL_ARGUMENTS[cmd][1]
            )
        )
    ):
        raise ProtocolError("invalid_command", "Unsupported command or arguments")
    message = {
        "cmd": cmd,
        "type": 0,
        "session_id": session_id,
        "errcode": 0,
        "errmsg": "",
        "data": dict(data),
    }
    compressed = zlib.compress(
        json.dumps(message, separators=(",", ":")).encode(), level=9, wbits=-15
    )
    body = compressed + zlib.crc32(compressed).to_bytes(4, "big")
    if len(body) > 255:
        raise ProtocolError("invalid_length", "Unsupported outgoing frame length")
    return _HEADER.pack(_MAGIC, _SINGLE_FRAME, len(body)) + body


def build_status_request(session_id: int = 1) -> bytes:
    """Encode a status query with its connection-local identifier."""
    if type(session_id) is int and session_id == 1:
        return _STATUS_REQUEST
    return build_request(CMD_STATUS, session_id, {})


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
    "balance": (0,),
    "power_trigger": (0,),
    "trigger_out": (0,),
    "remote_mute": (0,),
    "volume_memory_mode": (0, 1, 2),
    "peq_memory_mode": (1,),
    "crossfeed_memory_mode": (1,),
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
                "unsafe_status", f"Unsupported control setting: {field}"
            )
    if status.raw["step"] == 1 and status.raw["volume"] not in range(100):
        raise ProtocolError("unsafe_status", "Volume outside the 1 dB range")
    for field, mask_field in (
        ("input_type", "input_options"),
        ("output_type", "output_options"),
    ):
        code, mask = status.raw[field], status.raw[mask_field]
        assert type(code) is int and type(mask) is int
        if not mask & (1 << code):
            raise ProtocolError("unsafe_status", f"Active route is disabled: {field}")
    if status.raw["mode"] == 1 and (
        status.output_name not in ("LO SE", "LO BAL", "LO ALL")
        or status.raw["volume"] != 0
    ):
        raise ProtocolError("unsafe_status", "Unsupported fixed DAC mode output")


def verify_control(
    before: DeviceStatus, after: DeviceStatus, command: int, value: int
) -> None:
    """Confirm the requested setting and unchanged safety settings."""
    validate_control_status(after, power=command == CMD_POWER)
    changed = CONTROL_ARGUMENTS[command][0]
    for field in _CONTROL_SETTINGS:
        expected = value if field == changed else before.raw[field]
        if after.raw[field] != expected:
            raise ProtocolError(
                "state_mismatch",
                f"Unexpected control setting: {field} "
                f"(expected {expected!r}, reported {after.raw[field]!r})",
            )


def parse_status_response(packet: bytes) -> DeviceStatus:
    """Decode one complete single-framed status response."""
    return parse_status_payload(_decode_frame(packet))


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


def _decode_frame(packet: bytes) -> bytes:
    sequence, length = _frame_header(packet)
    if sequence != _SINGLE_FRAME:
        raise ProtocolError("unsupported_sequence", "Unsupported frame sequence")
    if _frame_size(sequence, length) != len(packet):
        raise ProtocolError("invalid_length", "Invalid frame body length")

    return _decode_body(packet[_HEADER.size :])


def _decode_body(body: bytes) -> bytes:
    if len(body) < 4:
        raise ProtocolError("invalid_length", "Invalid message body length")
    compressed = body[:-4]
    if zlib.crc32(compressed) != int.from_bytes(body[-4:], "big"):
        raise ProtocolError("checksum", "Invalid frame checksum")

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


def _finite_float(value: str) -> float:
    number = float(value)
    if not math.isfinite(number):
        raise ValueError("JSON number exceeds supported range")
    return number


def parse_status_payload(payload: bytes) -> DeviceStatus:
    """Validate decoded UTF-8 JSON and preserve all raw status settings."""
    return _parse_status_message(_decode_payload(payload))


def _decode_payload(payload: bytes) -> dict[str, object]:
    if len(payload) > _MAX_PAYLOAD_SIZE:
        raise ProtocolError("payload_limit", "Oversized status payload")
    try:
        message: object = json.loads(
            payload.decode("utf-8"),
            object_pairs_hook=_unique_object,
            parse_constant=_reject_constant,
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
        ("cmd", CMD_STATUS),
        ("type", 1),
        ("session_id", session_id),
        ("errcode", 0),
    ):
        value = message.get(field)
        if type(value) is not int or value != expected:
            raise ProtocolError("invalid_envelope", f"Unexpected response {field}")

    if message.get("errmsg") != "":
        raise ProtocolError("invalid_envelope", "Invalid status errmsg")

    data = message.get("data")
    if not isinstance(data, dict):
        raise ProtocolError("invalid_fields", "Invalid status data object")
    for field, field_type in _CORE_FIELDS.items():
        if type(data.get(field)) is not field_type:
            raise ProtocolError(
                "invalid_fields", f"Missing or invalid status field: {field}"
            )

    return DeviceStatus(MappingProxyType(data))


class StatusResponseAssembler:
    """Assemble complete messages from notifications for one status transaction."""

    def __init__(self, *, continuous: bool = False) -> None:
        self._continuous = continuous
        self._fragment_count = 0
        self._generation = 0
        self._buffer = bytearray()
        self._fragments = bytearray()
        self._next_sequence: int | None = None
        self._received = 0
        self._frames = 0
        self._ignored = 0
        self._notifications = 0
        self._lengths: list[int] = []
        self._last_length: int | None = None
        self._headers: list[tuple[int, int]] = []
        self._last_header: tuple[int, int] | None = None
        self._header_count = 0
        self._header_observed = False
        self._expected: int | None = None

    @property
    def assembly_generation(self) -> int:
        """Change when the oldest pending message completes."""
        return self._generation

    @property
    def has_partial(self) -> bool:
        """Whether a frame or numbered message is still incomplete."""
        return bool(self._buffer or self._next_sequence is not None)

    @property
    def incomplete(self) -> str:
        """Describe pending data at the response deadline."""
        if self._next_sequence is not None:
            return "incomplete_fragments"
        if not self._buffer:
            return "no_matching_response" if self._ignored else "no_response"
        if len(self._buffer) < _HEADER.size:
            return "incomplete_header"
        return "incomplete_body"

    def diagnostic_metadata(self) -> dict[str, object]:
        """Return bounded observations, without retaining or exposing body bytes."""

        def header_metadata(header: tuple[int, int]) -> tuple[str, int, int, int]:
            sequence, length = header
            return f"0x{sequence:04X}", length >> 8, length & 0xFF, length

        return {
            "notifications": self._notifications,
            "bytes": self._received,
            "lengths": tuple(self._lengths),
            "last_length": self._last_length,
            "lengths_truncated": self._notifications > len(self._lengths),
            "headers": tuple(header_metadata(header) for header in self._headers),
            "last_header": header_metadata(self._last_header)
            if self._last_header is not None
            else None,
            "header_count": self._header_count,
            "headers_truncated": self._header_count > len(self._headers),
            "frames": self._frames,
            "ignored_frames": self._ignored,
            "buffered_bytes": len(self._buffer),
            "expected_bytes": self._expected,
            "fragment_bytes": len(self._fragments),
            "expected_sequence": self._next_sequence,
        }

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

    def _messages(self, notification: bytes | bytearray) -> Iterator[dict[str, object]]:
        """Decode complete envelopes, preserving any partial assembly."""
        length = len(notification)
        self._notifications = min(self._notifications + 1, 2**31 - 1)
        if len(self._lengths) < 32:
            self._lengths.append(length)
        self._last_length = length
        self._received = min(self._received + length, 2**31 - 1)
        if (
            len(self._buffer) + length if self._continuous else self._received
        ) > _RECEIVE_BUDGET:
            raise ProtocolError("receive_limit", "Response receive budget exceeded")
        self._buffer.extend(notification)
        while len(self._buffer) >= _HEADER.size:
            header = _frame_header(self._buffer)
            if not self._header_observed:
                self._header_count = min(self._header_count + 1, 2**31 - 1)
                if len(self._headers) < 16:
                    self._headers.append(header)
                self._last_header = header
                self._header_observed = True
            sequence, body_length = header
            self._validate_sequence(sequence)
            size = _frame_size(sequence, body_length)
            self._expected = size
            if len(self._buffer) < size:
                break
            self._frames = min(self._frames + 1, 2**31 - 1)
            if not self._continuous and self._frames > _MAX_RESPONSE_FRAMES:
                raise ProtocolError("frame_limit", "Response frame count exceeded")
            body = bytes(self._buffer[_HEADER.size : size])
            del self._buffer[:size]
            self._header_observed = False
            self._expected = None
            complete = self._assemble_body(sequence, body)
            if complete is None:
                continue
            if self._next_sequence is None:
                self._generation = (self._generation + 1) % (2**31)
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
                self._ignored = min(self._ignored + 1, 2**31 - 1)
                continue
            if message["type"] != 1 or not isinstance(data, dict):
                raise ProtocolError("invalid_envelope", "Invalid response envelope")
            yield message

    def feed(self, notification: bytes | bytearray) -> DeviceStatus | None:
        """Return a correlated status once complete, or raise on invalid data."""
        for message in self._messages(notification):
            if message["cmd"] != CMD_STATUS or message["session_id"] != 1:
                self._ignored += 1
                continue
            if self._next_sequence is not None:
                raise ProtocolError(
                    "unsupported_sequence", "Overlapping status response"
                )
            return _parse_status_message(message)
        return None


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
    330: "peq_index",
    370: "step",
    376: "volume_memory_mode",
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


class PersistentDecoder(StatusResponseAssembler):
    """Decode a continuous stream with per-message resource limits."""

    def __init__(self) -> None:
        super().__init__(continuous=True)

    def feed_messages(
        self,
        notification: bytes | bytearray,
        *,
        session_id: int = 1,
        command: int = CMD_STATUS,
        arguments: Mapping[str, object] | None = None,
        strict: bool = False,
    ) -> list[DeviceStatus | StatusEvent | CommandAcknowledgement | UnrecognisedEvent]:
        """Validate the entire notification before dispatching its messages."""
        results: list[
            DeviceStatus | StatusEvent | CommandAcknowledgement | UnrecognisedEvent
        ] = []
        for message in self._messages(notification):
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
            if message["session_id"] != 0 and (strict or command != CMD_STATUS):
                data = message["data"]
                expected_keys = set(arguments or {})
                if command in ROUTING_COMMANDS:
                    expected_keys.update(("volume", "step"))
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
                results.append(UnrecognisedEvent(cmd))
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
            if type(value) is not (bool if field in ("is_on", "is_mute") else int):
                raise ProtocolError("invalid_fields", "Invalid state event value")
            value = int(value)
            reconcile = (
                field
                in (
                    "output_type",
                    "sampling",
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
