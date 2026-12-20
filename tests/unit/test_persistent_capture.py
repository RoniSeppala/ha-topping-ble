"""Verify recorded notifications from the DX5 II persistence investigation."""

import json
import struct
import zlib
from pathlib import Path
from typing import Any

import pytest

from custom_components.topping_ble.protocol import (
    DeviceStatus,
    PersistentDecoder,
    StatusEvent,
    StatusResponseAssembler,
    parse_status_payload,
)

FIXTURE = Path(__file__).with_name("fixtures") / "dx5_ii_persistent_capture.json"


def decode_notifications(notifications: list[dict[str, Any]]) -> list[object]:
    """Independently verify recorded frame headers, fragmentation, CRC and JSON."""
    stream = b"".join(bytes.fromhex(item["hex"]) for item in notifications)
    messages = []
    fragments: list[bytes] = []
    offset = 0
    while offset < len(stream):
        magic, sequence, size = struct.unpack_from(">2sHH", stream, offset)
        assert magic == b"\x5e\xc7"
        assert size > 0
        end = offset + 6 + size
        assert end <= len(stream)
        body = stream[offset + 6 : end]
        offset = end
        if sequence < 0xFFFE:
            assert sequence == len(fragments)
            fragments.append(body)
            continue
        if sequence == 0xFFFF:
            assert fragments
            body = b"".join([*fragments, body])
            fragments.clear()
        assert len(body) >= 4
        compressed, checksum = body[:-4], body[-4:]
        assert zlib.crc32(compressed) == int.from_bytes(checksum, "big")
        decoder = zlib.decompressobj(wbits=-15)
        payload = decoder.decompress(compressed, 262_145)
        assert len(payload) <= 262_144
        assert decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail
        messages.append(json.loads(payload))
    assert not fragments
    return messages


def windows() -> list[dict[str, Any]]:
    """Load sanitised, self-contained windows of recorded traffic."""
    result: list[dict[str, Any]] = json.loads(FIXTURE.read_bytes())["windows"]
    assert result
    return result


@pytest.mark.parametrize("window", windows(), ids=lambda window: window["label"])
def test_recorded_persistent_window(window: dict[str, Any]) -> None:
    notifications = window["notifications"]
    offsets = [item["offset_s"] for item in notifications]
    assert window["start_after_subscription_s"] >= 0
    assert offsets == sorted(offsets)
    assert offsets[0] >= 0
    assert decode_notifications(notifications) == window["messages"]
    for message in window["messages"]:
        if message["cmd"] == 413:
            assert message["type"] == 0
            assert message["errcode"] == 0 and message["errmsg"] == ""
            assert set(message["data"]) == {"seq"}
            assert type(message["session_id"]) is int
            assert type(message["data"]["seq"]) is int
            assert message["data"]["seq"] == message["session_id"] + 1
        if message["cmd"] == 278:
            assert (
                parse_status_payload(json.dumps(message).encode()).raw
                == message["data"]
            )


def test_recorded_status_transactions() -> None:
    """Replay each compatible captured transaction through the current assembler."""
    count = 0
    for window in windows():
        expected = [message for message in window["messages"] if message["cmd"] == 278]
        if len(expected) != 1 or any(
            message["cmd"] not in (278, 413) for message in window["messages"]
        ):
            continue
        assembler = StatusResponseAssembler()
        received = []
        for item in window["notifications"]:
            if result := assembler.feed(bytes.fromhex(item["hex"])):
                received.append(result.raw)
        assert received == [expected[0]["data"]]
        count += 1
    assert count >= 2


def test_idle_endurance_status_and_passive_volume() -> None:
    """Check independently confirmed display values and post-idle snapshot."""
    captures = {window["label"]: window for window in windows()}
    initial = captures["session_2_initial"]
    after_idle = captures["session_2_after_idle"]
    assert initial["session"] == after_idle["session"]
    assert (
        1500
        <= after_idle["start_after_subscription_s"]
        - initial["start_after_subscription_s"]
        <= 1510
    )
    initial_status = next(msg for msg in initial["messages"] if msg["cmd"] == 278)
    later_status = next(msg for msg in after_idle["messages"] if msg["cmd"] == 278)
    assert initial_status == later_status
    assert initial_status["session_id"] == 1
    assert initial_status["data"]["volume"] == 151
    assert initial_status["data"]["input_type"] == 0
    assert initial_status["data"]["output_type"] == 4
    assert len(initial_status["data"]) == 49
    passive = next(
        window
        for window in captures.values()
        if "passive_unsolicited" in window["label"]
    )
    assert passive["messages"] == [
        {
            "cmd": 258,
            "type": 1,
            "session_id": 0,
            "errcode": 0,
            "errmsg": "",
            "data": {"volume": 151},
        }
    ]


def test_recorded_audio_connection_orders() -> None:
    """Verify equivalent status on the two connections during phone playback."""
    captures = {window["label"]: window for window in windows()}
    ble_first = captures["session_3_ble_first_audio_0"]
    audio_first = captures["session_4_audio_first_0"]
    assert ble_first["session"] != audio_first["session"]
    first = next(msg for msg in ble_first["messages"] if msg["cmd"] == 278)
    second = next(msg for msg in audio_first["messages"] if msg["cmd"] == 278)
    assert first == second
    assert first["data"]["input_type"] == 3
    assert first["data"]["output_type"] == 4
    assert first["data"]["volume"] == 151
    assert first["data"]["headphone_gain"] == 0


@pytest.mark.parametrize(
    ("action", "changes", "events"),
    [
        (
            "volume_decrease",
            {"volume": (151, 153)},
            [(258, {"volume": 152}), (258, {"volume": 153}), (258, {"volume": 153})],
        ),
        (
            "volume_restore",
            {"volume": (153, 151)},
            [(258, {"volume": 152}), (258, {"volume": 151}), (258, {"volume": 151})],
        ),
        ("mute_toggle", {"is_mute": (0, 1)}, [(260, {"is_mute": True})]),
        ("mute_restore", {"is_mute": (1, 0)}, [(260, {"is_mute": False})]),
        (
            "input_change",
            {"input_type": (0, 1), "sampling": (2, 0)},
            [(262, {"input_type": 1}), (298, {"sampling": 0}), (298, {"sampling": 0})],
        ),
        (
            "output_change",
            {"output_type": (4, 6), "volume": (151, 80)},
            [(330, {"peq_index": 7}), (264, {"output_type": 6})],
        ),
        (
            "output_restore",
            {"output_type": (6, 4), "volume": (80, 151)},
            [
                (330, {"peq_index": 3}),
                (264, {"output_type": 2}),
                (330, {"peq_index": 1}),
                (264, {"output_type": 4}),
            ],
        ),
        ("gain_change", {"headphone_gain": (0, 1)}, [(354, {"headphone_gain": 1})]),
        ("gain_restore", {"headphone_gain": (1, 0)}, [(354, {"headphone_gain": 0})]),
    ],
)
def test_recorded_physical_action(
    action: str,
    changes: dict[str, tuple[int, int]],
    events: list[tuple[int, dict[str, object]]],
) -> None:
    """Verify maintainer-confirmed changes and the actual partial event messages."""
    captures = {window["label"]: window for window in windows()}
    before = next(
        msg["data"]
        for msg in captures[f"session_3_before_{action}"]["messages"]
        if msg["cmd"] == 278
    )
    after = next(
        msg["data"]
        for msg in captures[f"session_3_after_{action}"]["messages"]
        if msg["cmd"] == 278
    )
    assert {
        key: (before.get(key), after.get(key))
        for key in before.keys() | after.keys()
        if before.get(key) != after.get(key)
    } == changes
    messages = [
        msg
        for msg in captures[f"session_3_action_{action}"]["messages"]
        if msg["cmd"] != 413
    ]
    assert [(msg["cmd"], msg["data"]) for msg in messages] == events
    for msg in messages:
        assert (msg["type"], msg["session_id"], msg["errcode"], msg["errmsg"]) == (
            1,
            0,
            0,
            "",
        )
        if msg["cmd"] == 260:
            assert type(msg["data"]["is_mute"]) is bool


@pytest.mark.parametrize("window", windows(), ids=lambda window: window["label"])
def test_continuous_decoder_recorded_window(window: dict[str, Any]) -> None:
    """Replay every captured message through the persistent production decoder."""
    decoder = PersistentDecoder()
    field_by_command = {
        258: "volume",
        260: "is_mute",
        262: "input_type",
        264: "output_type",
        354: "headphone_gain",
        298: "sampling",
        330: "peq_index",
    }
    expected: list[DeviceStatus | StatusEvent] = []
    for message in window["messages"]:
        if message["cmd"] == 278:
            expected.append(DeviceStatus(message["data"]))
        elif message["cmd"] != 413:
            field = field_by_command[message["cmd"]]
            expected.append(
                StatusEvent(
                    field,
                    int(message["data"][field]),
                    field in ("output_type", "sampling", "peq_index"),
                )
            )
    received = []
    for notification in window["notifications"]:
        received.extend(decoder.feed_messages(bytes.fromhex(notification["hex"])))
    assert received == expected
    assert not decoder.has_partial
