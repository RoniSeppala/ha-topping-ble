"""Encode and decode TOPPING DX5 II status messages without a transport."""

import json
import math
import struct
import zlib
from collections.abc import Mapping
from dataclasses import dataclass
from types import MappingProxyType

_MAGIC = b"\x5e\xc7"
_SINGLE_FRAME = 0xFFFE
_HEADER = struct.Struct(">2sHH")
_MAX_PAYLOAD_SIZE = 262_144
_RECEIVE_BUDGET = 128 * 1024
_MAX_RESPONSE_FRAMES = 128
_STATUS_REQUEST = (
    b'{"cmd":278,"type":0,"session_id":1,"errcode":0,"errmsg":"","data":{}}'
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


@dataclass(frozen=True)
class DeviceStatus:
    """Validated status fields, preserving raw settings and codes."""

    raw: Mapping[str, object]

    @property
    def input_name(self) -> str | None:
        """Return the independently confirmed input name, if known."""
        if self.raw["input_type"] == 0:
            return "USB"
        return None


def build_status_request() -> bytes:
    """Construct the verified command 278 request."""
    compressed = zlib.compress(_STATUS_REQUEST, level=9, wbits=-15)
    body = compressed + zlib.crc32(compressed).to_bytes(4, "big")
    return _HEADER.pack(_MAGIC, _SINGLE_FRAME, len(body)) + body


def parse_status_response(packet: bytes) -> DeviceStatus:
    """Decode one complete single-framed status response."""
    return parse_status_payload(_decode_frame(packet))


def _frame_size(packet: bytes | bytearray) -> int:
    if len(packet) < _HEADER.size:
        raise ValueError("Incomplete frame header")
    magic, sequence, length = _HEADER.unpack_from(packet)
    if magic != _MAGIC:
        raise ValueError("Invalid frame magic")
    if sequence != _SINGLE_FRAME:
        raise ValueError("Unsupported frame sequence")
    if length < 4:
        raise ValueError("Invalid frame body length")
    return _HEADER.size + int(length)


def _decode_frame(packet: bytes) -> bytes:
    if _frame_size(packet) != len(packet):
        raise ValueError("Invalid frame body length")

    compressed = packet[_HEADER.size : -4]
    if zlib.crc32(compressed) != int.from_bytes(packet[-4:], "big"):
        raise ValueError("Invalid frame checksum")

    decoder = zlib.decompressobj(-15)
    try:
        payload = decoder.decompress(compressed, _MAX_PAYLOAD_SIZE + 1)
    except zlib.error as error:
        raise ValueError("Invalid compressed payload") from error
    if len(payload) > _MAX_PAYLOAD_SIZE:
        raise ValueError("Oversized status payload")
    if not decoder.eof or decoder.unconsumed_tail or decoder.unused_data:
        raise ValueError("Incomplete or trailing compressed data")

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
        raise ValueError("Oversized status payload")
    try:
        message: object = json.loads(
            payload.decode("utf-8"),
            object_pairs_hook=_unique_object,
            parse_constant=_reject_constant,
            parse_float=_finite_float,
        )
    except (ValueError, RecursionError) as error:
        raise ValueError("Invalid status JSON") from error

    if not isinstance(message, dict):
        raise ValueError("Invalid status message object")
    return message


def _parse_status_message(message: dict[str, object]) -> DeviceStatus:
    for field, expected in (
        ("cmd", 278),
        ("type", 1),
        ("session_id", 1),
        ("errcode", 0),
    ):
        value = message.get(field)
        if type(value) is not int or value != expected:
            raise ValueError(f"Unexpected response {field}")

    data = message.get("data")
    if not isinstance(data, dict):
        raise ValueError("Invalid status data object")
    for field, field_type in _CORE_FIELDS.items():
        if type(data.get(field)) is not field_type:
            raise ValueError(f"Missing or invalid status field: {field}")

    return DeviceStatus(MappingProxyType(data))


class StatusResponseAssembler:
    """Assemble single frames from notifications for one status transaction."""

    def __init__(self) -> None:
        self._buffer = bytearray()
        self._received = 0
        self._frames = 0

    def feed(self, notification: bytes | bytearray) -> DeviceStatus | None:
        """Return a correlated status once complete, or raise on invalid data."""
        self._received += len(notification)
        if self._received > _RECEIVE_BUDGET:
            raise ValueError("Response receive budget exceeded")
        self._buffer.extend(notification)
        while len(self._buffer) >= _HEADER.size:
            size = _frame_size(self._buffer)
            if len(self._buffer) < size:
                break
            self._frames += 1
            if self._frames > _MAX_RESPONSE_FRAMES:
                raise ValueError("Response frame count exceeded")
            message = _decode_payload(_decode_frame(bytes(self._buffer[:size])))
            del self._buffer[:size]
            for field in ("cmd", "type", "session_id", "errcode"):
                if type(message.get(field)) is not int:
                    raise ValueError("Invalid response envelope")
            if message["type"] != 1 or not isinstance(message.get("data"), dict):
                raise ValueError("Invalid response envelope")
            if message["cmd"] != 278 or message["session_id"] != 1:
                continue
            return _parse_status_message(message)
        return None
