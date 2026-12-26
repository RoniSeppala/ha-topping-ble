"""Verify recorded status payloads, notification evidence and synthetic frames."""

import hashlib
import json
import struct
import zlib
from pathlib import Path

import pytest

from custom_components.topping_control.protocol import (
    CommandAcknowledgement,
    DeviceStatus,
    PersistentDecoder,
    ProtocolError,
    StatusEvent,
    UnrecognisedEvent,
    build_request,
)

FIXTURES = Path(__file__).with_name("fixtures")
RECORDED = (FIXTURES / "dx5_ii_status.json").read_bytes()
FRAME = bytes.fromhex(
    (FIXTURES / "dx5_ii_status_frame.hex").read_text(encoding="ascii")
)
REQUEST = bytes.fromhex(
    "5ec7fffe0044ab564ace4d51b23232b7d0512aa92c4855b232d0512a4e2d2ececccf8bcf04ca"
    "18ea28a5161525e7a740a480ecdce274252b25251da594c4924425abeada5a00336b2895"
)
WIRE_PARTS = [
    bytes.fromhex(line)
    for line in (FIXTURES / "dx5_ii_status_wire_notifications.hex")
    .read_text(encoding="ascii")
    .splitlines()
]
WIRE = b"".join(WIRE_PARTS)
# Expected values come from the JSON fixtures, not from the decoder under test.
STATUS = DeviceStatus(json.loads(RECORDED)["data"])
WIRE_STATUS = DeviceStatus(
    json.loads((FIXTURES / "dx5_ii_status_wire.json").read_bytes())["data"]
)
UNSOLICITED = bytes.fromhex(
    (FIXTURES / "dx5_ii_cmd_413_synthetic.hex").read_text(encoding="ascii")
)
# Recorded while the official app was connected.
METER_FRAMES = [
    bytes.fromhex(value)
    for value in json.loads((FIXTURES / "dx5_ii_setter_evidence.json").read_bytes())[
        "meter_frames"
    ]
]
METER = METER_FRAMES[0]


def frame(compressed: bytes) -> bytes:
    """Frame synthetic data with the original probe's algorithm."""
    return (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )


def encode(payload: bytes) -> bytes:
    return frame(zlib.compress(payload, level=9, wbits=-15))


def message_frame(command: int, data: object, **envelope: object) -> bytes:
    message = {
        "cmd": command,
        "type": 1,
        "session_id": 7,
        "errcode": 0,
        "errmsg": "",
        "data": data,
    }
    return encode(json.dumps({**message, **envelope}).encode())


def decode_status(message: object) -> DeviceStatus:
    """Decode a frame that must contain exactly one status."""
    [status] = PersistentDecoder().feed_messages(encode(json.dumps(message).encode()))
    assert isinstance(status, DeviceStatus)
    return status


def test_status_request() -> None:
    assert build_request(278, 1, {}) == REQUEST
    assert len(REQUEST) == 74
    magic, sequence, length = struct.unpack(">2sHH", REQUEST[:6])
    assert (magic, sequence, length) == (b"\x5e\xc7", 65534, 68)
    compressed = REQUEST[6:-4]
    assert zlib.crc32(compressed) == int.from_bytes(REQUEST[-4:], "big")
    assert json.loads(zlib.decompress(compressed, wbits=-15)) == {
        "cmd": 278,
        "type": 0,
        "session_id": 1,
        "errcode": 0,
        "errmsg": "",
        "data": {},
    }


def test_recorded_status() -> None:
    status = decode_status(json.loads(RECORDED))
    assert status.raw == json.loads(RECORDED)["data"]
    assert len(status.raw) == 31
    assert status.raw["device_name"] == "DX5 II"
    assert status.raw["volume"] == 100
    assert status.raw["output_type"] == 4
    assert status.raw["xmos_version"] == 611
    assert status.input_name == "USB"


def test_reconstructed_frame() -> None:
    assert len(FRAME) == 305
    assert FRAME[-4:] == bytes.fromhex("3ee05049")
    assert PersistentDecoder().feed_messages(FRAME) == [STATUS]


def test_recorded_fragment_evidence() -> None:
    """Independently verify the captured fragments and decoded status fixture."""
    assert [len(part) for part in WIRE_PARTS] == [128] * 5 + [61]
    assert hashlib.sha256(WIRE).hexdigest() == (
        "9f09f60a7a724deab235aa8716eb175e11acdb35f7957eed880512bf0adaf16b"
    )
    assert [struct.unpack(">2sHH", part[:6]) for part in WIRE_PARTS] == [
        (b"\x5e\xc7", sequence, 122) for sequence in range(5)
    ] + [(b"\x5e\xc7", 0xFFFF, 55)]
    body = b"".join(part[6:] for part in WIRE_PARTS)
    compressed = body[:-4]
    assert len(compressed) == 661
    assert int.from_bytes(body[-4:], "big") == zlib.crc32(compressed) == 0xC1CDED41
    decoder = zlib.decompressobj(wbits=-15)
    payload = decoder.decompress(compressed)
    assert decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail
    assert len(payload) == 937
    expected = (FIXTURES / "dx5_ii_status_wire.json").read_bytes()
    assert json.loads(payload) == json.loads(expected)


def test_unknown_input_and_settings() -> None:
    message = json.loads(RECORDED)
    message["data"]["input_type"] = 999
    message["data"]["new_setting"] = {"raw": [1, False, None, "value"]}
    status = decode_status(message)
    assert status.raw == message["data"]
    assert status.input_name is None


@pytest.mark.parametrize(
    ("input_code", "input_name", "output_code", "output_name"),
    [
        (0, "USB", 2, "LO ALL"),
        (1, "OPT", 4, "HPA BAL"),
        (3, "BT", 6, "LO BAL"),
        (2, "COAX", 0, "ALL"),
        (0, "USB", 1, "HPA ALL"),
        (0, "USB", 3, "HPA SE"),
        (0, "USB", 5, "LO SE"),
        (-1, None, 999, None),
    ],
)
def test_verified_labels(
    input_code: int,
    input_name: str | None,
    output_code: int,
    output_name: str | None,
) -> None:
    message = json.loads(RECORDED)
    message["data"].update(input_type=input_code, output_type=output_code)
    status = decode_status(message)
    assert status.input_name == input_name
    assert status.output_name == output_name
    assert status.raw["input_type"] == input_code
    assert status.raw["output_type"] == output_code


def test_crc_checked_before_decompression(monkeypatch: pytest.MonkeyPatch) -> None:
    def unexpected_decompress(*args: object) -> None:
        pytest.fail("Corrupt frame reached decompression")

    monkeypatch.setattr(zlib, "decompressobj", unexpected_decompress)
    for offset in (6, len(FRAME) - 1):
        corrupted = bytearray(FRAME)
        corrupted[offset] ^= 1
        with pytest.raises(ValueError, match="checksum"):
            PersistentDecoder().feed_messages(bytes(corrupted))


@pytest.mark.parametrize(
    "compressed",
    [
        b"",
        b"\xff\xff\xff",
        FRAME[6:-5],
        FRAME[6:-4] + b"\x00",
        FRAME[6:-4] * 2,
        zlib.compress(RECORDED),
    ],
)
def test_invalid_compression(compressed: bytes) -> None:
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(frame(compressed))


def test_payload_size_limit() -> None:
    boundary = RECORDED.ljust(262_144, b" ")
    assert PersistentDecoder().feed_messages(encode(boundary)) == [STATUS]
    with pytest.raises(ProtocolError, match="Oversized"):
        PersistentDecoder().feed_messages(encode(boundary + b" "))


@pytest.mark.parametrize(
    "payload",
    [
        b"",
        b"{",
        b"{}{}",
        b"\xff",
        RECORDED.decode().encode("utf-16"),
        RECORDED.replace(b'"DX5 II"', b'"\xff"'),
        RECORDED.replace(b'"cmd": 278', b'"cmd": 278, "cmd": 278'),
        RECORDED.replace(b'"volume": 100', b'"volume": 100, "volume": 100'),
        RECORDED.replace(b'"filter": 0', b'"filter": {"a": 1, "a": 2}'),
        RECORDED.replace(b'"theme": 6', b'"theme": NaN'),
        RECORDED.replace(b'"theme": 6', b'"theme": Infinity'),
        RECORDED.replace(b'"theme": 6', b'"theme": -Infinity'),
        RECORDED.replace(b'"theme": 6', b'"theme": 1e9999'),
        RECORDED.replace(b'"theme": 6', b'"theme": 9223372036854775808'),
        RECORDED.replace(b'"theme": 6', b'"theme": -9223372036854775809'),
        b"[" * 10_000 + b"]" * 10_000,
        b"null",
        b"[]",
        b"1",
        b'"message"',
    ],
)
def test_invalid_json(payload: bytes) -> None:
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(encode(payload))


@pytest.mark.parametrize(
    ("field", "invalid"),
    [
        ("cmd", 258),
        ("cmd", 278.0),
        ("type", 0),
        ("type", True),
        ("session_id", 2),
        ("session_id", True),
        ("errcode", 1),
        ("errcode", False),
    ],
)
def test_unexpected_response(field: str, invalid: object) -> None:
    message = json.loads(RECORDED)
    message[field] = invalid
    with pytest.raises(ProtocolError) as error:
        decode_status(message)
    assert error.value.reason == "invalid_envelope"
    del message[field]
    with pytest.raises(ProtocolError) as error:
        decode_status(message)
    assert error.value.reason == "invalid_envelope"


@pytest.mark.parametrize("data", [None, [], "status", 0])
def test_invalid_status_data(data: object) -> None:
    message = json.loads(RECORDED)
    message["data"] = data
    with pytest.raises(ProtocolError) as error:
        decode_status(message)
    assert error.value.reason == "invalid_envelope"
    del message["data"]
    with pytest.raises(ProtocolError) as error:
        decode_status(message)
    assert error.value.reason == "invalid_envelope"


@pytest.mark.parametrize(
    "field",
    [
        "device_name",
        "is_on",
        "is_mute",
        "volume",
        "input_type",
        "output_type",
        "headphone_gain",
    ],
)
def test_missing_core_field(field: str) -> None:
    message = json.loads(RECORDED)
    del message["data"][field]
    with pytest.raises(ValueError, match=field):
        decode_status(message)


@pytest.mark.parametrize(
    "field",
    ["is_on", "is_mute", "volume", "input_type", "output_type", "headphone_gain"],
)
@pytest.mark.parametrize("invalid", [True, False, 0.0, "0", None, [], {}])
def test_invalid_integer_field(field: str, invalid: object) -> None:
    message = json.loads(RECORDED)
    message["data"][field] = invalid
    with pytest.raises(ValueError, match=field):
        decode_status(message)


@pytest.mark.parametrize("invalid", [None, 1, True, [], {}])
def test_invalid_device_name(invalid: object) -> None:
    message = json.loads(RECORDED)
    message["data"]["device_name"] = invalid
    with pytest.raises(ValueError, match="device_name"):
        decode_status(message)


@pytest.mark.parametrize(
    "errmsg",
    [
        {"errmsg": "error"},
        {},
        {"errmsg": None},
        {"errmsg": 0},
        {"errmsg": False},
        {"errmsg": []},
        {"errmsg": {}},
    ],
)
def test_invalid_status_error_message(errmsg: dict[str, object]) -> None:
    message = json.loads(RECORDED)
    del message["errmsg"]
    message.update(errmsg)
    with pytest.raises(ProtocolError) as error:
        decode_status(message)
    assert error.value.reason == "invalid_envelope"


@pytest.mark.parametrize("offset", range(1, len(FRAME)))
def test_notification_split(offset: int) -> None:
    decoder = PersistentDecoder()
    assert decoder.feed_messages(FRAME[:offset]) == []
    assert decoder.feed_messages(FRAME[offset:]) == [STATUS]


def test_other_command_is_ignored_and_other_session_is_rejected() -> None:
    message = json.loads(RECORDED)
    decoder = PersistentDecoder()
    unrelated = encode(json.dumps({**message, "cmd": 999}).encode())
    assert decoder.feed_messages(unrelated + FRAME[:3]) == []
    assert decoder.feed_messages(FRAME[3:]) == [STATUS]
    with pytest.raises(ProtocolError) as error:
        decode_status({**message, "session_id": 2})
    assert error.value.reason == "invalid_envelope"


def test_overlapping_status_is_rejected() -> None:
    with pytest.raises(ProtocolError, match="Overlapping"):
        PersistentDecoder().feed_messages(WIRE_PARTS[0] + FRAME)


def test_notification_cumulative_receive_budget() -> None:
    decoder = PersistentDecoder()
    # The largest header-declared frame is incomplete by one byte.
    assert decoder.feed_messages(b"\x5e\xc7\xff\xfe\xff\xff" + b"\x00" * 65534) == []
    with pytest.raises(ValueError, match="budget"):
        decoder.feed_messages(b"\x00" * 65533)


def fragment(sequence: int, body: bytes) -> bytes:
    return struct.pack(">2sHH", b"\x5e\xc7", sequence, len(body)) + body


def numbered(packet: bytes, size: int) -> list[bytes]:
    body = packet[6:]
    parts = [body[offset : offset + size] for offset in range(0, len(body), size)]
    assert len(parts) >= 2
    return [
        fragment(index if index < len(parts) - 1 else 0xFFFF, part)
        for index, part in enumerate(parts)
    ]


@pytest.mark.parametrize("size", [3, 20, 64, 128, 255, 298])
def test_variable_numbered_fragments(size: int) -> None:
    fragments = numbered(FRAME, size)
    for split in range(1, 6):
        decoder = PersistentDecoder()
        assert decoder.feed_messages(fragments[0][:split]) == []
        assert decoder.has_partial
        assert decoder.feed_messages(fragments[0][split:]) == []
        assert decoder.has_partial
        assert decoder.feed_messages(b"".join(fragments[1:])) == [STATUS]
        assert not decoder.has_partial


@pytest.mark.parametrize("offset", range(1, len(WIRE)))
def test_physical_notification_split(offset: int) -> None:
    decoder = PersistentDecoder()
    assert decoder.feed_messages(WIRE[:offset]) == []
    assert decoder.feed_messages(WIRE[offset:]) == [WIRE_STATUS]


@pytest.mark.parametrize(
    "chunks", [WIRE_PARTS, [WIRE], [bytes([byte]) for byte in WIRE]]
)
def test_physical_notifications(chunks: list[bytes]) -> None:
    decoder = PersistentDecoder()
    for chunk in chunks[:-1]:
        assert decoder.feed_messages(chunk) == []
    [status] = decoder.feed_messages(chunks[-1])
    assert status == WIRE_STATUS
    assert isinstance(status, DeviceStatus)
    assert len(status.raw) == 49
    assert status.raw["volume"] == 147


@pytest.mark.parametrize("offset", range(len(WIRE_PARTS) + 1))
def test_unsolicited_interleaving(offset: int) -> None:
    chunks = [*WIRE_PARTS[:offset], UNSOLICITED, *WIRE_PARTS[offset:]]
    assert PersistentDecoder().feed_messages(b"".join(chunks)) == [WIRE_STATUS]


def test_unrelated_interleaving_and_numbered_recovery() -> None:
    message = json.loads(RECORDED)
    other = encode(json.dumps({**message, "cmd": 999}).encode())
    decoder = PersistentDecoder()
    assert decoder.feed_messages(b"".join(numbered(other, 50))) == []
    assert decoder.feed_messages(WIRE_PARTS[0] + other) == []
    assert decoder.feed_messages(b"".join(WIRE_PARTS[1:])) == [WIRE_STATUS]


@pytest.mark.parametrize(
    "field,value",
    [
        ("type", 1),
        ("session_id", True),
        ("errcode", 1),
        ("errmsg", "error"),
        ("data", {}),
        ("data", {"seq": False}),
        ("data", {"seq": 1, "extra": 0}),
        ("cmd", 414),
    ],
)
def test_invalid_unsolicited(field: str, value: object) -> None:
    message = json.loads(zlib.decompress(UNSOLICITED[6:-4], wbits=-15))
    message[field] = value
    with pytest.raises(ProtocolError, match="envelope"):
        PersistentDecoder().feed_messages(encode(json.dumps(message).encode()) + WIRE)


def test_unsolicited_independent_sequence() -> None:
    message = json.loads(zlib.decompress(UNSOLICITED[6:-4], wbits=-15))
    message["data"]["seq"] = 100
    decoder = PersistentDecoder()
    assert decoder.feed_messages(encode(json.dumps(message).encode())) == []
    assert not decoder.has_partial


@pytest.mark.parametrize("first", range(1, len(WIRE_PARTS)))
@pytest.mark.parametrize("one_notification", [False, True])
def test_rest_of_an_earlier_reply_is_skipped(
    first: int, one_notification: bool
) -> None:
    """Recorded: the device finishes a reply after a quick reconnection."""
    decoder = PersistentDecoder()
    rest = WIRE_PARTS[first:]
    for data in [b"".join(rest)] if one_notification else rest:
        assert decoder.feed_messages(data) == []
        assert not decoder.has_partial
        assert decoder.incomplete() == "no_response"
    assert decoder.feed_messages(WIRE) == [WIRE_STATUS]


def test_rest_of_an_earlier_reply_split_inside_a_frame() -> None:
    decoder = PersistentDecoder()
    data = b"".join(WIRE_PARTS[2:]) + METER + WIRE
    results = [msg for byte in data for msg in decoder.feed_messages(bytes([byte]))]
    assert results == [WIRE_STATUS]


@pytest.mark.parametrize(
    ("start", "sequence"),
    [
        (FRAME, 4),
        (FRAME, 0xFFFF),
        (WIRE, 4),
        (WIRE, 0xFFFF),
        (WIRE_PARTS[0] + WIRE_PARTS[1], 4),
    ],
)
def test_only_the_start_of_a_connection_may_skip_fragments(
    start: bytes, sequence: int
) -> None:
    decoder = PersistentDecoder()
    decoder.feed_messages(start)
    with pytest.raises(ProtocolError) as failure:
        decoder.feed_messages(struct.pack(">2sHH", b"\x5e\xc7", sequence, 1) + b"x")
    assert failure.value.reason == "unsupported_sequence"


def test_endless_leftover_fragments_are_rejected() -> None:
    decoder = PersistentDecoder()
    part = struct.pack(">2sHH", b"\x5e\xc7", 5, 1) + b"x"
    assert decoder.feed_messages(part * 128) == []
    with pytest.raises(ProtocolError) as failure:
        decoder.feed_messages(part)
    assert failure.value.reason == "frame_limit"


@pytest.mark.parametrize(
    "unexpected", [WIRE_PARTS[0], WIRE_PARTS[1], WIRE_PARTS[3], FRAME]
)
def test_invalid_numbered_transition(unexpected: bytes) -> None:
    decoder = PersistentDecoder()
    assert decoder.feed_messages(WIRE_PARTS[0] + WIRE_PARTS[1]) == []
    with pytest.raises(ProtocolError) as failure:
        decoder.feed_messages(unexpected)
    assert failure.value.reason == "unsupported_sequence"
    assert PersistentDecoder().feed_messages(WIRE) == [WIRE_STATUS]


@pytest.mark.parametrize(
    "packet",
    [
        fragment(0, b""),
        fragment(0, b"x") + fragment(0xFFFF, b"x"),
        WIRE[:-1] + bytes([WIRE[-1] ^ 1]),
        UNSOLICITED[:-1] + bytes([UNSOLICITED[-1] ^ 1]),
        b"".join(numbered(frame(b"\xff" * 10), 5)),
        b"".join(numbered(encode(b"{" * 100), 3)),
    ],
)
def test_invalid_numbered_or_unsolicited_body(packet: bytes) -> None:
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(packet)


def test_numbered_checksum_before_decompression(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def unexpected_decompress(*args: object) -> None:
        pytest.fail("Incomplete or corrupt message reached decompression")

    monkeypatch.setattr(zlib, "decompressobj", unexpected_decompress)
    decoder = PersistentDecoder()
    assert decoder.feed_messages(b"".join(WIRE_PARTS[:-1])) == []
    assert decoder.has_partial
    with pytest.raises(ProtocolError, match="checksum"):
        decoder.feed_messages(WIRE_PARTS[-1][:-1] + bytes([WIRE[-1] ^ 1]))


def test_numbered_limits() -> None:
    # 128 frames including the terminal marker are allowed.
    body = FRAME[6:]
    parts = [fragment(index, body[index : index + 1]) for index in range(127)]
    assert PersistentDecoder().feed_messages(
        b"".join(parts) + fragment(0xFFFF, body[127:])
    ) == [STATUS]
    with pytest.raises(ProtocolError, match="count"):
        PersistentDecoder().feed_messages(
            b"".join(parts)
            + fragment(127, body[127:128])
            + fragment(0xFFFF, body[128:])
        )
    # Exactly 128 KiB of numbered fragments is allowed.
    large = fragment(0, b"x" * 65535) + fragment(1, b"x" * 65525)
    decoder = PersistentDecoder()
    assert decoder.feed_messages(large) == []
    assert decoder.feed_messages(fragment(2, b"x" * 12)) == []
    decoder = PersistentDecoder()
    assert decoder.feed_messages(large) == []
    with pytest.raises(ProtocolError) as error:
        decoder.feed_messages(fragment(2, b"x" * 13))
    assert error.value.reason == "receive_limit"
    boundary = RECORDED.ljust(262144, b" ")
    assert PersistentDecoder().feed_messages(
        b"".join(numbered(encode(boundary), 100))
    ) == [STATUS]
    with pytest.raises(ProtocolError, match="Oversized"):
        PersistentDecoder().feed_messages(
            b"".join(numbered(encode(boundary + b" "), 100))
        )


@pytest.mark.parametrize("wire,status", [(FRAME, STATUS), (WIRE, WIRE_STATUS)])
def test_meter_frames_around_a_status_are_skipped(
    wire: bytes, status: DeviceStatus
) -> None:
    decoder = PersistentDecoder()
    for meter in METER_FRAMES:
        assert decoder.feed_messages(meter) == []
        assert not decoder.has_partial
    assert decoder.feed_messages(METER + wire + METER) == [status]
    assert not decoder.has_partial


@pytest.mark.parametrize("size", [1, 7, 55, 56, 57, 1000])
def test_meter_frames_between_numbered_parts_are_skipped(size: int) -> None:
    data = b"".join(part + b"".join(METER_FRAMES) for part in WIRE_PARTS)
    decoder = PersistentDecoder()
    results = [
        message
        for offset in range(0, len(data), size)
        for message in decoder.feed_messages(data[offset : offset + size])
    ]
    assert results == [WIRE_STATUS]
    assert not decoder.has_partial


def test_meter_frame_does_not_complete_a_numbered_message() -> None:
    decoder = PersistentDecoder()
    decoder.feed_messages(WIRE_PARTS[0])
    generation = decoder.assembly_generation
    decoder.feed_messages(METER)
    assert decoder.assembly_generation == generation
    assert decoder.incomplete(generation) == "incomplete_fragments"


@pytest.mark.parametrize("offset", [6, 14, 30, 55])
def test_corrupt_meter_frame_is_rejected(offset: int) -> None:
    corrupt = bytearray(METER)
    corrupt[offset] ^= 1
    with pytest.raises(ProtocolError) as failure:
        PersistentDecoder().feed_messages(corrupt)
    assert failure.value.reason == "checksum"


@pytest.mark.parametrize("length", [0, 4, 49, 51, 65535])
def test_meter_marker_with_another_length_is_rejected(length: int) -> None:
    with pytest.raises(ProtocolError) as failure:
        PersistentDecoder().feed_messages(
            struct.pack(">2sHH", b"\x5e\xc7", 0xFFFD, length)
        )
    assert failure.value.reason == "unsupported_sequence"


@pytest.mark.parametrize("sequence", [128, 0xFFFC, 0xFFFD])
def test_unsupported_first_sequence(sequence: int) -> None:
    with pytest.raises(ProtocolError) as failure:
        PersistentDecoder().feed_messages(
            struct.pack(">2sHH", b"\x5e\xc7", sequence, 64)
        )
    assert failure.value.reason == "unsupported_sequence"


@pytest.mark.parametrize(
    ("packet", "reason"),
    [
        (b"private" + FRAME, "invalid_magic"),
        (FRAME[:4] + b"\x00\x00", "invalid_length"),
        (FRAME[:4] + b"\x00\x03", "invalid_length"),
        (FRAME[:-1] + bytes([FRAME[-1] ^ 1]), "checksum"),
        (frame(b"\xff\xff"), "compression"),
        (encode(b"{"), "invalid_json"),
        (encode(b"{}"), "invalid_envelope"),
        (
            encode(RECORDED.replace(b'"volume": 100', b'"volume": "private"')),
            "invalid_fields",
        ),
        (encode(RECORDED.ljust(262_145, b" ")), "payload_limit"),
        (b"x" * (128 * 1024 + 1), "receive_limit"),
    ],
)
def test_protocol_failure_reason(packet: bytes, reason: str) -> None:
    decoder = PersistentDecoder()
    with pytest.raises(ProtocolError) as failure:
        decoder.feed_messages(packet)
    assert failure.value.reason == reason
    assert f"notifications=1 bytes={len(packet)} " in decoder.reception
    if reason in ("invalid_magic", "receive_limit"):
        assert decoder.reception.endswith("first_header=none")
    assert "private" not in decoder.reception


def test_pending_data_is_described() -> None:
    for end, incomplete in (
        (0, "no_response"),
        (5, "incomplete_header"),
        (6, "incomplete_body"),
        (len(FRAME) - 1, "incomplete_body"),
        (len(FRAME), "no_matching_response"),
    ):
        decoder = PersistentDecoder()
        for byte in FRAME[:end]:
            decoder.feed_messages(bytes([byte]))
        assert decoder.incomplete() == incomplete
        assert decoder.reception == (
            f"notifications={end} bytes={end} "
            f"first_header={'0xFFFE/299' if end >= 6 else 'none'}"
        )
    assert decoder.incomplete(since=decoder.assembly_generation) == "no_response"
    decoder.feed_messages(WIRE_PARTS[0])
    assert decoder.incomplete() == "incomplete_fragments"


@pytest.mark.parametrize("split", [1, 2, 5, 6, 9, 64, 128, 300, 1024])
def test_persistent_message_boundaries(split: int) -> None:
    """Drain every frame, including events after a matched response."""
    event = encode(
        b'{"cmd":258,"type":1,"session_id":0,"errcode":0,"errmsg":"","data":{"volume":151}}'
    )
    stream = (
        UNSOLICITED + WIRE_PARTS[0] + event + b"".join(WIRE_PARTS[1:]) + event + FRAME
    )
    decoder = PersistentDecoder()
    received = []
    for offset in range(0, len(stream), split):
        received.extend(decoder.feed_messages(stream[offset : offset + split]))
    assert received == [
        StatusEvent("volume", 151),
        WIRE_STATUS,
        StatusEvent("volume", 151),
        STATUS,
    ]
    assert not decoder.has_partial


@pytest.mark.parametrize(
    "command,data,envelope",
    [
        *(
            (command, data, envelope)
            for command, data in ((258, {"volume": 151}), (256, {"is_on": False}))
            for envelope in (
                {"type": 0},
                {"session_id": 1},
                {"errcode": 1},
                {"errmsg": "error"},
            )
        ),
        (258, {"volume": True}, {}),
        (258, {"volume": 1.0}, {}),
        (258, {"volume": 10, "is_mute": True}, {}),
        (258, {}, {}),
        (256, {"is_on": 0}, {}),
        (256, {"is_on": 1}, {}),
        (256, {"is_on": "false"}, {}),
        (256, {"is_on": None}, {}),
        (256, {"is_on": False, "volume": 151}, {}),
        (256, {}, {}),
    ],
)
def test_malformed_event_is_rejected(
    command: int, data: object, envelope: dict[str, object]
) -> None:
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(
            message_frame(command, data, **{"session_id": 0, **envelope})
        )


@pytest.mark.parametrize(
    ("volume", "reconcile"),
    [(-1, True), (0, False), (99, False), (198, False), (199, True), (500, True)],
)
def test_persistent_volume_event_outside_verified_range_reconciles(
    volume: int, reconcile: bool
) -> None:
    event = message_frame(258, {"volume": volume}, session_id=0)
    assert PersistentDecoder().feed_messages(event) == [
        StatusEvent("volume", volume, reconcile)
    ]


@pytest.mark.parametrize("power", [False, True])
def test_persistent_power_event(power: bool) -> None:
    event = message_frame(256, {"is_on": power}, session_id=0)
    assert (
        PersistentDecoder().feed_messages(event * 2)
        == [StatusEvent("is_on", int(power))] * 2
    )


@pytest.mark.parametrize(
    ("command", "data", "expected"),
    [
        (336, {"enable": True}, StatusEvent("enable", 1)),
        (336, {"enable": False}, StatusEvent("enable", 0)),
        (330, {"peq_index": 7}, StatusEvent("peq_index", 7, True)),
        (396, {"crossfeed_type": 2}, StatusEvent("crossfeed_type", 2)),
        (398, {"convolution": 1}, StatusEvent("convolution", 1)),
        (400, {"simple": 3}, StatusEvent("simple", 3)),
    ],
)
def test_recorded_peq_and_crossfeed_events(
    command: int, data: dict[str, object], expected: StatusEvent
) -> None:
    event = message_frame(command, data, session_id=0)
    assert PersistentDecoder().feed_messages(event) == [expected]


@pytest.mark.parametrize(
    ("command", "data"),
    [(336, {"enable": 1}), (330, {"peq_index": True}), (396, {"crossfeed_type": "2"})],
)
def test_peq_and_crossfeed_events_with_other_types_are_rejected(
    command: int, data: dict[str, object]
) -> None:
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(message_frame(command, data, session_id=0))


def test_continuous_decoder_budget_is_per_message() -> None:
    decoder = PersistentDecoder()
    for _ in range(300):
        assert decoder.feed_messages(WIRE + UNSOLICITED) == [WIRE_STATUS]
    assert not decoder.has_partial
    with pytest.raises(ProtocolError, match="frame count"):
        for sequence in range(129):
            decoder.feed_messages(struct.pack(">2sHH", b"\x5e\xc7", sequence, 1) + b"x")


def test_persistent_unrecognised_event_decoding_and_validation() -> None:
    decoder = PersistentDecoder()
    mapped = encode(
        b'{"cmd":372,"type":1,"session_id":0,"errcode":0,"errmsg":"","data":{"vu_meter_level":0}}'
    )
    unknown = encode(
        b'{"cmd":390,"type":1,"session_id":0,"errcode":0,"errmsg":"","data":{"unknown_setting":1}}'
    )
    uncorrelated = encode(
        b'{"cmd":390,"type":1,"session_id":2,"errcode":0,"errmsg":"","data":{"unknown_setting":1}}'
    )
    assert decoder.feed_messages(mapped + unknown + uncorrelated) == [
        StatusEvent("vu_meter_level", 0),
        UnrecognisedEvent(390),
    ]
    with pytest.raises(ProtocolError) as ack_error:
        decoder.feed_messages(uncorrelated, strict=True)
    assert ack_error.value.reason == "invalid_ack"
    for invalid in (
        b'{"cmd":390,"type":1,"session_id":0,"errcode":1,"errmsg":"","data":{}}',
        b'{"cmd":390,"type":1,"session_id":0,"errcode":0,"errmsg":"fail","data":{}}',
    ):
        with pytest.raises(ProtocolError) as env_error:
            decoder.feed_messages(encode(invalid))
        assert env_error.value.reason == "invalid_envelope"


VOLUME_ACK: dict[str, object] = {"volume": 151}
ROUTE_ACK: dict[str, object] = {"output_type": 6, "volume": 164, "step": 0}


@pytest.mark.parametrize(
    "command,data,envelope",
    [
        (258, VOLUME_ACK, {"errcode": 1}),
        (258, VOLUME_ACK, {"errmsg": "error"}),
        (258, VOLUME_ACK, {"errmsg": None}),
        (258, VOLUME_ACK, {"session_id": 6}),
        (258, VOLUME_ACK, {"cmd": 260}),
        (258, {}, {}),
        (258, {"volume": 150}, {}),
        (258, {"volume": 151.0}, {}),
        (258, {**VOLUME_ACK, "step": 0}, {}),
        (264, {**ROUTE_ACK, "output_type": 4}, {}),
        (264, {"output_type": 6}, {}),
        (264, {**ROUTE_ACK, "is_mute": 0}, {}),
        (264, {**ROUTE_ACK, "volume": 199}, {}),
        (264, {**ROUTE_ACK, "volume": -1}, {}),
        (264, {**ROUTE_ACK, "volume": True}, {}),
        (264, {**ROUTE_ACK, "volume": 100, "step": 1}, {}),
        (264, {**ROUTE_ACK, "volume": 50, "step": 2}, {}),
        (264, {**ROUTE_ACK, "step": False}, {}),
    ],
)
def test_acknowledgement_must_match_the_request(
    command: int, data: object, envelope: dict[str, object]
) -> None:
    arguments = {258: {"volume": 151}, 264: {"output_type": 6}}[command]
    valid = {258: VOLUME_ACK, 264: ROUTE_ACK}[command]

    def feed(packet: bytes) -> list[object]:
        return list(
            PersistentDecoder().feed_messages(
                packet, session_id=7, command=command, arguments=arguments, strict=True
            )
        )

    [accepted] = feed(message_frame(command, valid))
    assert isinstance(accepted, CommandAcknowledgement)
    with pytest.raises(ProtocolError) as error:
        feed(message_frame(command, data, **envelope))
    assert error.value.reason == "invalid_ack"


def test_status_is_rejected_while_a_setter_waits() -> None:
    with pytest.raises(ProtocolError) as error:
        PersistentDecoder().feed_messages(
            FRAME, session_id=7, command=258, arguments={"volume": 151}, strict=True
        )
    assert error.value.reason == "unexpected_status"


def test_state_event_is_reported_while_a_setter_waits() -> None:
    event = message_frame(260, {"is_mute": True}, session_id=0)
    assert PersistentDecoder().feed_messages(
        event, session_id=7, command=258, arguments={"volume": 151}, strict=True
    ) == [StatusEvent("is_mute", 1)]


def test_persistent_rejects_status_between_fragments() -> None:
    decoder = PersistentDecoder()
    assert decoder.feed_messages(WIRE_PARTS[0]) == []
    with pytest.raises(ProtocolError) as error:
        decoder.feed_messages(FRAME)
    assert error.value.reason == "unsupported_sequence"


@pytest.mark.parametrize(
    "command,field,value,reconcile",
    [
        (262, "input_type", 3, False),
        (262, "input_type", 4, True),
        (354, "headphone_gain", 1, False),
        (354, "headphone_gain", 2, True),
    ],
)
def test_unknown_setting_event_requests_a_full_status(
    command: int, field: str, value: int, reconcile: bool
) -> None:
    event = message_frame(command, {field: value}, session_id=0)
    assert PersistentDecoder().feed_messages(event) == [
        StatusEvent(field, value, reconcile)
    ]
