"""Verify recorded status payloads, notification evidence and synthetic frames."""

import hashlib
import json
import struct
import zlib
from pathlib import Path

import pytest

from custom_components.topping_ble.protocol import (
    CommandAcknowledgement,
    PersistentDecoder,
    ProtocolError,
    StatusEvent,
    StatusResponseAssembler,
    UnrecognisedEvent,
    build_status_request,
    parse_status_payload,
    parse_status_response,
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
WIRE_STATUS = json.loads((FIXTURES / "dx5_ii_status_wire.json").read_bytes())["data"]
UNSOLICITED = bytes.fromhex(
    (FIXTURES / "dx5_ii_cmd_413_synthetic.hex").read_text(encoding="ascii")
)


def frame(compressed: bytes) -> bytes:
    """Frame synthetic data with the original probe's algorithm."""
    return (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )


def encode(payload: bytes) -> bytes:
    return frame(zlib.compress(payload, level=9, wbits=-15))


def test_status_request() -> None:
    assert build_status_request() == REQUEST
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
    status = parse_status_payload(RECORDED)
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
    assert parse_status_response(FRAME) == parse_status_payload(RECORDED)


def test_recorded_fragment_evidence() -> None:
    """Independently verify the captured fragments and decoded status fixture."""
    notifications = [
        bytes.fromhex(line)
        for line in (FIXTURES / "dx5_ii_status_wire_notifications.hex")
        .read_text(encoding="ascii")
        .splitlines()
    ]
    assert [len(notification) for notification in notifications] == [128] * 5 + [61]
    assert hashlib.sha256(b"".join(notifications)).hexdigest() == (
        "9f09f60a7a724deab235aa8716eb175e11acdb35f7957eed880512bf0adaf16b"
    )
    assert [struct.unpack(">2sHH", part[:6]) for part in notifications] == [
        (b"\x5e\xc7", sequence, 122) for sequence in range(5)
    ] + [(b"\x5e\xc7", 0xFFFF, 55)]
    body = b"".join(part[6:] for part in notifications)
    compressed = body[:-4]
    assert len(compressed) == 661
    assert int.from_bytes(body[-4:], "big") == zlib.crc32(compressed) == 0xC1CDED41
    decoder = zlib.decompressobj(wbits=-15)
    payload = decoder.decompress(compressed)
    assert decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail
    assert len(payload) == 937
    expected = (FIXTURES / "dx5_ii_status_wire.json").read_bytes()
    assert json.loads(payload) == json.loads(expected)
    status = parse_status_payload(payload)
    assert status.raw == json.loads(expected)["data"]
    assert len(status.raw) == 49
    assert status.raw["volume"] == 147


def test_synthetic_unsolicited_fixture() -> None:
    """Verify the synthetic command 413 envelope for future correlation tests."""
    packet = bytes.fromhex(
        (FIXTURES / "dx5_ii_cmd_413_synthetic.hex").read_text(encoding="ascii")
    )
    assert struct.unpack(">2sHH", packet[:6]) == (
        b"\x5e\xc7",
        0xFFFE,
        len(packet) - 6,
    )
    compressed = packet[6:-4]
    assert zlib.crc32(compressed) == int.from_bytes(packet[-4:], "big")
    assert json.loads(zlib.decompress(compressed, wbits=-15)) == {
        "cmd": 413,
        "type": 0,
        "session_id": 42,
        "errcode": 0,
        "errmsg": "",
        "data": {"seq": 43},
    }


def test_unknown_input_and_settings() -> None:
    message = json.loads(RECORDED)
    message["data"]["input_type"] = 999
    message["data"]["new_setting"] = {"raw": [1, False, None, "value"]}
    status = parse_status_payload(json.dumps(message).encode())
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
    status = parse_status_payload(json.dumps(message).encode())
    assert status.input_name == input_name
    assert status.output_name == output_name
    assert status.raw["input_type"] == input_code
    assert status.raw["output_type"] == output_code


@pytest.mark.parametrize("length", range(len(FRAME)))
def test_truncated_frame(length: int) -> None:
    with pytest.raises(ValueError):
        parse_status_response(FRAME[:length])


@pytest.mark.parametrize(
    "packet",
    [
        b"\x00\xc7" + FRAME[2:],
        FRAME[:4] + b"\x00\x00" + FRAME[6:],
        FRAME[:4] + b"\xff\xff" + FRAME[6:],
        FRAME + b"\x00",
        b"\x5e\xc7\xff\xfe\x00\x03\x00\x00\x00",
    ],
)
def test_invalid_framing(packet: bytes) -> None:
    with pytest.raises(ValueError):
        parse_status_response(packet)


@pytest.mark.parametrize("sequence", [0, 1, 0xFFFD, 0xFFFF])
def test_unsupported_sequence(sequence: int) -> None:
    with pytest.raises(ValueError, match="sequence"):
        parse_status_response(FRAME[:2] + sequence.to_bytes(2, "big") + FRAME[4:])


def test_crc_checked_before_decompression(monkeypatch: pytest.MonkeyPatch) -> None:
    def unexpected_decompress(*args: object) -> None:
        pytest.fail("Corrupt frame reached decompression")

    monkeypatch.setattr(zlib, "decompressobj", unexpected_decompress)
    for offset in (6, len(FRAME) - 1):
        corrupted = bytearray(FRAME)
        corrupted[offset] ^= 1
        with pytest.raises(ValueError, match="checksum"):
            parse_status_response(bytes(corrupted))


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
    with pytest.raises(ValueError):
        parse_status_response(frame(compressed))


def test_payload_size_limit() -> None:
    boundary = RECORDED.ljust(262_144, b" ")
    assert parse_status_response(encode(boundary)) == parse_status_payload(RECORDED)
    oversized = boundary + b" "
    with pytest.raises(ValueError, match="Oversized"):
        parse_status_response(encode(oversized))
    with pytest.raises(ValueError, match="Oversized"):
        parse_status_payload(oversized)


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
        b"[" * 10_000 + b"]" * 10_000,
    ],
)
def test_invalid_json(payload: bytes) -> None:
    with pytest.raises(ValueError):
        parse_status_payload(payload)
    with pytest.raises(ValueError):
        parse_status_response(encode(payload))


@pytest.mark.parametrize("payload", [b"null", b"[]", b"1", b'"message"'])
def test_invalid_message_object(payload: bytes) -> None:
    with pytest.raises(ValueError):
        parse_status_payload(payload)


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
    with pytest.raises(ValueError, match=field):
        parse_status_payload(json.dumps(message).encode())
    del message[field]
    with pytest.raises(ValueError, match=field):
        parse_status_payload(json.dumps(message).encode())


@pytest.mark.parametrize("data", [None, [], "status", 0])
def test_invalid_status_data(data: object) -> None:
    message = json.loads(RECORDED)
    message["data"] = data
    with pytest.raises(ValueError, match="data"):
        parse_status_payload(json.dumps(message).encode())
    del message["data"]
    with pytest.raises(ValueError, match="data"):
        parse_status_payload(json.dumps(message).encode())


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
        parse_status_payload(json.dumps(message).encode())


@pytest.mark.parametrize(
    "field",
    ["is_on", "is_mute", "volume", "input_type", "output_type", "headphone_gain"],
)
@pytest.mark.parametrize("invalid", [True, False, 0.0, "0", None, [], {}])
def test_invalid_integer_field(field: str, invalid: object) -> None:
    message = json.loads(RECORDED)
    message["data"][field] = invalid
    with pytest.raises(ValueError, match=field):
        parse_status_payload(json.dumps(message).encode())


@pytest.mark.parametrize("invalid", [None, 1, True, [], {}])
def test_invalid_device_name(invalid: object) -> None:
    message = json.loads(RECORDED)
    message["data"]["device_name"] = invalid
    with pytest.raises(ValueError, match="device_name"):
        parse_status_payload(json.dumps(message).encode())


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
    payload = json.dumps(message).encode()
    packet = encode(payload)
    with pytest.raises(ProtocolError) as error:
        parse_status_payload(payload)
    assert error.value.reason == "invalid_envelope"
    with pytest.raises(ProtocolError) as error:
        parse_status_response(packet)
    assert error.value.reason == "invalid_envelope"
    with pytest.raises(ProtocolError) as error:
        StatusResponseAssembler().feed(packet)
    assert error.value.reason == "invalid_envelope"
    with pytest.raises(ProtocolError) as error:
        PersistentDecoder().feed_messages(packet)
    assert error.value.reason == "invalid_envelope"


def test_recovery_after_invalid_response() -> None:
    with pytest.raises(ValueError):
        parse_status_response(FRAME[:-1])
    assert parse_status_response(FRAME) == parse_status_payload(RECORDED)


@pytest.mark.parametrize("offset", range(1, len(FRAME)))
def test_notification_split(offset: int) -> None:
    assembler = StatusResponseAssembler()
    assert assembler.feed(FRAME[:offset]) is None
    assert assembler.feed(FRAME[offset:]) == parse_status_payload(RECORDED)


def test_unrelated_notification_frames() -> None:
    assembler = StatusResponseAssembler()
    unrelated = json.loads(RECORDED)
    unrelated["cmd"] = 999
    wrong_session = json.loads(RECORDED)
    wrong_session["session_id"] = 2
    prefix = encode(json.dumps(unrelated).encode()) + encode(
        json.dumps(wrong_session).encode()
    )
    assert assembler.feed(prefix + FRAME[:3]) is None
    assert assembler.feed(FRAME[3:]) == parse_status_payload(RECORDED)


@pytest.mark.parametrize(
    "packet",
    [
        FRAME[:-1] + bytes([FRAME[-1] ^ 1]),
        FRAME[:2] + b"\x00\x01" + FRAME[4:],
        encode(b"{"),
        encode(b"{}"),
    ],
)
def test_notification_invalid_frame(packet: bytes) -> None:
    with pytest.raises(ValueError):
        StatusResponseAssembler().feed(packet)


def test_notification_receive_budget() -> None:
    assembler = StatusResponseAssembler()
    with pytest.raises(ValueError, match="budget"):
        assembler.feed(b"\x00" * (128 * 1024 + 1))


def test_notification_frame_count_limit() -> None:
    assembler = StatusResponseAssembler()
    unrelated = json.loads(RECORDED)
    unrelated["cmd"] = 999
    frame = encode(json.dumps(unrelated).encode())
    assert assembler.feed(frame * 128) is None
    with pytest.raises(ValueError, match="count"):
        assembler.feed(frame)


@pytest.mark.parametrize(
    ("field", "invalid"), [("type", 0), ("errcode", 1), ("session_id", True)]
)
def test_notification_invalid_envelope(field: str, invalid: object) -> None:
    message = json.loads(RECORDED)
    message[field] = invalid
    with pytest.raises(ValueError):
        StatusResponseAssembler().feed(encode(json.dumps(message).encode()))


def test_notification_cumulative_receive_budget() -> None:
    assembler = StatusResponseAssembler()
    # The largest header-declared frame is incomplete by one byte.
    assert assembler.feed(b"\x5e\xc7\xff\xfe\xff\xff" + b"\x00" * 65534) is None
    with pytest.raises(ValueError, match="budget"):
        assembler.feed(b"\x00" * 65533)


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
        assembler = StatusResponseAssembler()
        assert assembler.feed(fragments[0][:split]) is None
        assert assembler.incomplete == "incomplete_header"
        assert assembler.feed(fragments[0][split:]) is None
        assert assembler.incomplete == "incomplete_fragments"
        metadata = assembler.diagnostic_metadata()
        assert metadata["headers"] == (("0x0000", size >> 8, size & 255, size),)
        assert metadata["fragment_bytes"] == size
        assert metadata["expected_sequence"] == 1
        assert assembler.feed(b"".join(fragments[1:])) == parse_status_payload(RECORDED)


@pytest.mark.parametrize("offset", range(1, len(WIRE)))
def test_physical_notification_split(offset: int) -> None:
    assembler = StatusResponseAssembler()
    assert assembler.feed(WIRE[:offset]) is None
    status = assembler.feed(WIRE[offset:])
    assert status is not None
    assert status.raw == WIRE_STATUS


@pytest.mark.parametrize(
    "chunks", [WIRE_PARTS, [WIRE], [bytes([byte]) for byte in WIRE]]
)
def test_physical_notifications(chunks: list[bytes]) -> None:
    assembler = StatusResponseAssembler()
    for chunk in chunks[:-1]:
        assert assembler.feed(chunk) is None
    status = assembler.feed(chunks[-1])
    assert status is not None
    assert status.raw == WIRE_STATUS
    assert len(status.raw) == 49
    assert status.raw["volume"] == 147
    assert assembler.diagnostic_metadata()["frames"] == 6
    assert assembler.diagnostic_metadata()["fragment_bytes"] == 0


@pytest.mark.parametrize("offset", range(len(WIRE_PARTS)))
def test_unsolicited_interleaving(offset: int) -> None:
    assembler = StatusResponseAssembler()
    chunks = WIRE_PARTS[:offset] + [UNSOLICITED] + WIRE_PARTS[offset:]
    status = assembler.feed(b"".join(chunks))
    assert status is not None
    assert status.raw == WIRE_STATUS
    assert assembler.diagnostic_metadata()["ignored_frames"] == 1


def test_unrelated_interleaving_and_numbered_recovery() -> None:
    unrelated = json.loads(RECORDED)
    unrelated["session_id"] = 2
    other = encode(json.dumps(unrelated).encode())
    assembler = StatusResponseAssembler()
    assert assembler.feed(b"".join(numbered(other, 50))) is None
    assert assembler.feed(WIRE_PARTS[0] + other) is None
    status = assembler.feed(b"".join(WIRE_PARTS[1:]))
    assert status is not None
    assert status.raw == WIRE_STATUS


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
        StatusResponseAssembler().feed(encode(json.dumps(message).encode()) + WIRE)


def test_unsolicited_independent_sequence() -> None:
    message = json.loads(zlib.decompress(UNSOLICITED[6:-4], wbits=-15))
    message["data"]["seq"] = 100
    assembler = StatusResponseAssembler()
    assert assembler.feed(encode(json.dumps(message).encode())) is None
    assert assembler.incomplete == "no_matching_response"


@pytest.mark.parametrize(
    "unexpected", [WIRE_PARTS[0], WIRE_PARTS[1], WIRE_PARTS[3], FRAME]
)
def test_invalid_numbered_transition(unexpected: bytes) -> None:
    assembler = StatusResponseAssembler()
    assert assembler.feed(WIRE_PARTS[0] + WIRE_PARTS[1]) is None
    with pytest.raises(ProtocolError) as failure:
        assembler.feed(unexpected)
    assert failure.value.reason == "unsupported_sequence"
    assert assembler.diagnostic_metadata()["expected_sequence"] == 2
    assert StatusResponseAssembler().feed(WIRE) is not None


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
        StatusResponseAssembler().feed(packet)


def test_numbered_checksum_before_decompression(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def unexpected_decompress(*args: object) -> None:
        pytest.fail("Incomplete or corrupt message reached decompression")

    monkeypatch.setattr(zlib, "decompressobj", unexpected_decompress)
    assembler = StatusResponseAssembler()
    assert assembler.feed(b"".join(WIRE_PARTS[:-1])) is None
    assert assembler.incomplete == "incomplete_fragments"
    with pytest.raises(ProtocolError, match="checksum"):
        assembler.feed(WIRE_PARTS[-1][:-1] + bytes([WIRE[-1] ^ 1]))


def test_numbered_limits() -> None:
    # 128 frames including the terminal marker are allowed.
    body = FRAME[6:]
    parts = [fragment(index, body[index : index + 1]) for index in range(127)]
    assert (
        StatusResponseAssembler().feed(b"".join(parts) + fragment(0xFFFF, body[127:]))
        is not None
    )
    with pytest.raises(ProtocolError, match="count"):
        StatusResponseAssembler().feed(
            b"".join(parts)
            + fragment(127, body[127:128])
            + fragment(0xFFFF, body[128:])
        )
    # Exactly 128 KiB of incomplete numbered frames is allowed.
    assembler = StatusResponseAssembler()
    assert assembler.feed(fragment(0, b"x" * 65535) + fragment(1, b"x" * 65525)) is None
    assert assembler.diagnostic_metadata()["fragment_bytes"] == 131060
    with pytest.raises(ProtocolError, match="budget"):
        assembler.feed(b"x")
    boundary = RECORDED.ljust(262144, b" ")
    assert (
        StatusResponseAssembler().feed(b"".join(numbered(encode(boundary), 100)))
        is not None
    )
    with pytest.raises(ProtocolError, match="Oversized"):
        StatusResponseAssembler().feed(b"".join(numbered(encode(boundary + b" "), 100)))


@pytest.mark.parametrize("sequence", [1, 0xFFFF])
def test_other_unsupported_markers(sequence: int) -> None:
    assembler = StatusResponseAssembler()
    packet = struct.pack(">2sHH", b"\x5e\xc7", sequence, 64)
    with pytest.raises(ProtocolError) as failure:
        assembler.feed(packet)
    assert failure.value.reason == "unsupported_sequence"
    assert assembler.diagnostic_metadata()["headers"] == (
        (f"0x{sequence:04X}", 0, 64, 64),
    )


@pytest.mark.parametrize(
    ("packet", "reason"),
    [
        (b"private" + FRAME, "invalid_magic"),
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
    assembler = StatusResponseAssembler()
    with pytest.raises(ProtocolError) as failure:
        assembler.feed(packet)
    assert failure.value.reason == reason
    metadata = assembler.diagnostic_metadata()
    if reason in ("invalid_magic", "receive_limit"):
        assert metadata["headers"] == ()
    assert "private" not in repr(metadata)


def test_bounded_notification_diagnostics_and_header_boundary() -> None:
    assembler = StatusResponseAssembler()
    for _ in range(1000):
        assert assembler.feed(b"") is None
    for byte in FRAME[:-1]:
        assert assembler.feed(bytes([byte])) is None
    assert assembler.incomplete == "incomplete_body"
    metadata = assembler.diagnostic_metadata()
    assert metadata["notifications"] == 1304
    assert metadata["lengths"] == (0,) * 32
    assert metadata["lengths_truncated"] is True
    assert metadata["last_length"] == 1
    assert metadata["headers"] == (("0xFFFE", 1, 43, 299),)
    assert metadata["buffered_bytes"] == 304
    assert metadata["expected_bytes"] == 305
    assert assembler.feed(FRAME[-1:]) == parse_status_payload(RECORDED)
    assert assembler.diagnostic_metadata()["frames"] == 1


def test_bounded_frame_diagnostics() -> None:
    unrelated = json.loads(RECORDED)
    unrelated["cmd"] = 999
    packet = encode(json.dumps(unrelated).encode())
    assembler = StatusResponseAssembler()
    assert assembler.feed(packet * 128) is None
    assert assembler.incomplete == "no_matching_response"
    with pytest.raises(ProtocolError) as failure:
        assembler.feed(FRAME)
    assert failure.value.reason == "frame_limit"
    metadata = assembler.diagnostic_metadata()
    assert metadata["ignored_frames"] == 128
    assert metadata["header_count"] == 129
    assert metadata["headers_truncated"] is True
    assert isinstance(metadata["headers"], tuple) and len(metadata["headers"]) == 16
    assert metadata["last_header"] == ("0xFFFE", 1, 43, 299)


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
        parse_status_payload(
            json.dumps(
                {
                    "cmd": 278,
                    "type": 1,
                    "session_id": 1,
                    "errcode": 0,
                    "errmsg": "",
                    "data": WIRE_STATUS,
                }
            ).encode()
        ),
        StatusEvent("volume", 151),
        parse_status_response(FRAME),
    ]
    assert not decoder.has_partial


@pytest.mark.parametrize(
    "changes",
    [
        {"type": 0},
        {"session_id": 1},
        {"errcode": 1},
        {"errmsg": "error"},
        {"data": {"volume": True}},
        {"data": {"volume": 1.0}},
        {"data": {"volume": 10, "is_mute": True}},
        {"data": {}},
    ],
)
def test_persistent_rejects_malformed_event(changes: dict[str, object]) -> None:
    message = {
        "cmd": 258,
        "type": 1,
        "session_id": 0,
        "errcode": 0,
        "errmsg": "",
        "data": {"volume": 151},
    }
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(
            encode(json.dumps({**message, **changes}).encode())
        )


@pytest.mark.parametrize(
    ("volume", "reconcile"),
    [(-1, True), (0, False), (99, False), (198, False), (199, True), (500, True)],
)
def test_persistent_volume_event_outside_verified_range_reconciles(
    volume: int, reconcile: bool
) -> None:
    message = {
        "cmd": 258,
        "type": 1,
        "session_id": 0,
        "errcode": 0,
        "errmsg": "",
        "data": {"volume": volume},
    }
    assert PersistentDecoder().feed_messages(encode(json.dumps(message).encode())) == [
        StatusEvent("volume", volume, reconcile)
    ]


@pytest.mark.parametrize("power", [False, True])
def test_persistent_power_event(power: bool) -> None:
    message = {
        "cmd": 256,
        "type": 1,
        "session_id": 0,
        "errcode": 0,
        "errmsg": "",
        "data": {"is_on": power},
    }
    packet = encode(json.dumps(message).encode())
    decoder = PersistentDecoder()
    assert (
        decoder.feed_messages(packet + packet) == [StatusEvent("is_on", int(power))] * 2
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"type": 0},
        {"session_id": 1},
        {"errcode": 1},
        {"errmsg": "error"},
        {"data": {"is_on": 0}},
        {"data": {"is_on": 1}},
        {"data": {"is_on": "false"}},
        {"data": {"is_on": None}},
        {"data": {"is_on": False, "volume": 151}},
        {"data": {}},
    ],
)
def test_persistent_rejects_malformed_power_event(changes: dict[str, object]) -> None:
    message = {
        "cmd": 256,
        "type": 1,
        "session_id": 0,
        "errcode": 0,
        "errmsg": "",
        "data": {"is_on": False},
    }
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(
            encode(json.dumps({**message, **changes}).encode())
        )


def test_continuous_decoder_budget_is_per_message() -> None:
    decoder = PersistentDecoder()
    for _ in range(300):
        assert len(decoder.feed_messages(WIRE + UNSOLICITED)) == 1
    assert decoder.diagnostic_metadata()["bytes"] == 300 * (
        len(WIRE) + len(UNSOLICITED)
    )
    assert not decoder.has_partial
    with pytest.raises(ProtocolError, match="frame count"):
        for sequence in range(129):
            decoder.feed_messages(struct.pack(">2sHH", b"\x5e\xc7", sequence, 1) + b"x")


def test_persistent_unrecognised_event_decoding_and_validation() -> None:
    decoder = PersistentDecoder()
    benign = encode(
        b'{"cmd":372,"type":1,"session_id":0,"errcode":0,"errmsg":"","data":{"vu_meter_level":0}}'
    )
    unknown = encode(
        b'{"cmd":390,"type":1,"session_id":0,"errcode":0,"errmsg":"","data":{"unknown_setting":1}}'
    )
    uncorrelated = encode(
        b'{"cmd":390,"type":1,"session_id":2,"errcode":0,"errmsg":"","data":{"unknown_setting":1}}'
    )
    assert decoder.feed_messages(benign + unknown + uncorrelated) == [
        UnrecognisedEvent(372),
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


def acknowledgement(command: int, data: object, **envelope: object) -> bytes:
    message = {
        "cmd": command,
        "type": 1,
        "session_id": 7,
        "errcode": 0,
        "errmsg": "",
        "data": data,
    }
    return encode(json.dumps({**message, **envelope}).encode())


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

    [accepted] = feed(acknowledgement(command, valid))
    assert isinstance(accepted, CommandAcknowledgement)
    with pytest.raises(ProtocolError) as error:
        feed(acknowledgement(command, data, **envelope))
    assert error.value.reason == "invalid_ack"


def test_status_is_rejected_while_a_setter_waits() -> None:
    with pytest.raises(ProtocolError) as error:
        PersistentDecoder().feed_messages(
            FRAME, session_id=7, command=258, arguments={"volume": 151}, strict=True
        )
    assert error.value.reason == "unexpected_status"


def test_state_event_is_reported_while_a_setter_waits() -> None:
    event = acknowledgement(260, {"is_mute": True}, session_id=0)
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
    event = acknowledgement(command, {field: value}, session_id=0)
    assert PersistentDecoder().feed_messages(event) == [
        StatusEvent(field, value, reconcile)
    ]
