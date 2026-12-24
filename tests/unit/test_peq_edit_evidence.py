"""Verify the recorded PEQ edits and level frames, without the production decoder."""

import json
import math
import struct
import zlib
from pathlib import Path
from typing import Any

import pytest

EVIDENCE: dict[str, Any] = json.loads(
    (Path(__file__).parent / "fixtures/dx5_ii_peq_edit_evidence.json").read_bytes()
)
FILTER = {
    "peq_index",
    "fir_index",
    "l_or_r",
    "enable",
    "type",
    "frequency",
    "gain",
    "q_val",
}


def decode_frame(value: str) -> dict[str, Any]:
    """Decode one captured frame."""
    raw = bytes.fromhex(value)
    magic, sequence, length = struct.unpack_from(">2sHH", raw)
    assert (magic, sequence, length) == (b"\x5e\xc7", 0xFFFE, len(raw) - 6)
    assert zlib.crc32(raw[6:-4]) == int.from_bytes(raw[-4:], "big")
    result: dict[str, Any] = json.loads(zlib.decompress(raw[6:-4], -15))
    return result


def edits(command: int) -> list[dict[str, Any]]:
    """Return the data of every captured request of one command."""
    return [x["data"] for x in EVIDENCE["app_edits"] if x["cmd"] == command]


def levels(signal: str) -> tuple[list[int], list[int], list[int]]:
    """Return left and right in dB, the bands in dB, and the last four bytes."""
    (body,) = (
        bytes.fromhex(x["body"]) for x in EVIDENCE["meter"] if x["signal"] == signal
    )
    assert len(body) == 46
    return (
        list(struct.unpack_from("<2h", body, 8)),
        list(struct.unpack_from("30b", body, 12)),
        list(struct.unpack_from("<2H", body, 42)),
    )


def test_captured_requests_have_matching_replies() -> None:
    for record in EVIDENCE["app_edits"]:
        request, reply = decode_frame(record["request"]), decode_frame(record["reply"])
        assert (request["cmd"], request["type"]) == (record["cmd"], 0)
        assert (reply["cmd"], reply["type"]) == (record["cmd"], 1)
        assert request["data"] == record["data"]
        assert request["session_id"] == reply["session_id"] != 0
        assert (reply["errcode"], reply["errmsg"]) == (0, "")
        # The reply to an edit does not repeat it, so only a query confirms it.
        if record["cmd"] in (326, 328, 340):
            assert reply["data"] == {}
        else:
            assert reply["data"] == record["data"]


def test_filter_edits_cover_every_type_channel_and_limit() -> None:
    values = edits(326)
    assert all(set(value) == FILTER for value in values)
    assert {value["type"] for value in values} == {1, 2, 3, 4, 5}
    assert {value["l_or_r"] for value in values} == {0, 1, 2}
    assert {value["enable"] for value in values} == {0, 1}
    for field, limits in {
        "gain": (-120, 120),
        "frequency": (20, 20_000),
        "q_val": (1_000, 150_000),
    }.items():
        sent = {value[field] for value in values}
        assert (min(sent), max(sent)) == limits


def test_slot_gain_is_linear_with_unity_at_two_to_the_25th() -> None:
    values = edits(328)
    assert all(set(v) == {"peq_index", "l_or_r", "enable", "gain"} for v in values)
    decibels = [20 * math.log10(value["gain"] / 2**25) for value in values]
    assert sorted({round(value, 3) for value in decibels}) == [-12, -2.5, -2, 12]


def test_a_slot_is_selected_from_one_and_edited_from_zero() -> None:
    assert edits(330) == [{"peq_index": 8}]
    assert EVIDENCE["slot"]["peq"]["index"] == 7
    assert {slot["index"] for slot in EVIDENCE["created"]} == {7}


def test_an_added_profile_makes_the_list_of_names_longer() -> None:
    names = EVIDENCE["slot"]["names"]
    assert len(names) == 8
    assert names[7] == EVIDENCE["slot"]["peq"]["name"]
    assert names[:7] == [f"Profile {number}" for number in range(1, 8)]


def test_deleting_a_profile_moves_the_later_ones_up() -> None:
    middle, last = EVIDENCE["deleted"]
    for record in (middle, last):
        request, reply = decode_frame(record["request"]), decode_frame(record["reply"])
        assert (request["cmd"], request["data"]) == (338, {"index": 7})
        assert (reply["cmd"], reply["data"], reply["errcode"]) == (338, {}, 0)
        before, after = record["before"]["names"], record["after"]["names"]
        assert after == before[:7] + before[8:]
    # The active profile was EQ9 and is now EQ8. The event counts from 1.
    assert middle["before"]["names"][7:] == ["TestB", "TestC"]
    assert (middle["before"]["index"], middle["after"]["index"]) == (8, 7)
    events = [decode_frame(event) for event in middle["events"]]
    assert {(event["cmd"], event["data"]["peq_index"]) for event in events} == {
        (330, 8)
    }
    assert len(last["after"]["names"]) == 7


@pytest.mark.parametrize(
    ("signal", "expected", "loudest", "linear"),
    [
        ("none", [-60, -60], None, [0, 0]),
        ("1 kHz, left, -40 dBFS", [-40, -60], 1_000, [4, 0]),
        ("1 kHz, right, -40 dBFS", [-60, -40], 1_000, [0, 4]),
        ("1 kHz, both, -40 dBFS", [-40, -40], 1_000, [4, 4]),
        ("1 kHz, both, -30 dBFS", [-30, -30], 1_000, [12, 12]),
        ("100 Hz, both, -40 dBFS", [-40, -40], 100, [4, 4]),
        ("10 kHz, both, -40 dBFS", [-40, -40], 10_000, [4, 4]),
    ],
)
def test_level_frames_follow_the_signal(
    signal: str, expected: list[int], loudest: int | None, linear: list[int]
) -> None:
    channels, bands, last = levels(signal)
    assert (channels, last) == (expected, linear)
    if loudest is None:
        assert set(bands) == {-60}
        return
    # The loudest band is the one whose measured frequency is the closest.
    near = min(range(30), key=lambda i: abs(math.log(EVIDENCE["band_hz"][i] / loudest)))
    assert bands.index(max(bands)) == near
    assert abs(max(bands) - max(expected)) <= 1


def test_fixture_holds_only_the_names_of_the_test_profile() -> None:
    assert {slot["name"] for slot in EVIDENCE["created"]} == {"Test", "TestB"}
    assert edits(340) == [{"index": 7, "name": "TestB"}]
