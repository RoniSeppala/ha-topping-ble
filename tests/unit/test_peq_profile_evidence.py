"""Check what the recorded messages for whole PEQ profiles say.

They were sent directly to a DX5 II. See docs/control-protocol.md.
"""

from __future__ import annotations

import json
import struct
import zlib
from pathlib import Path
from typing import Any

import pytest

from tests.unit.test_peq_edit_evidence import FILTER, decode_frame

EVIDENCE: dict[str, Any] = json.loads(
    (Path(__file__).parent / "fixtures/dx5_ii_peq_profile_evidence.json").read_bytes()
)
SIDES = ("left", "right")


def decode_frames(values: list[str]) -> tuple[list[int], list[int], dict[str, Any]]:
    """Return the sequences, the lengths of the bodies, and the message."""
    sequences, bodies = [], []
    for value in values:
        raw = bytes.fromhex(value)
        magic, sequence, length = struct.unpack_from(">2sHH", raw)
        assert (magic, length) == (b"\x5e\xc7", len(raw) - 6)
        sequences.append(sequence)
        bodies.append(raw[6:])
    whole = b"".join(bodies)
    assert zlib.crc32(whole[:-4]) == int.from_bytes(whole[-4:], "big")
    message: dict[str, Any] = json.loads(zlib.decompress(whole[:-4], -15))
    return sequences, [len(body) for body in bodies], message


@pytest.mark.parametrize("record", EVIDENCE["added"], ids=lambda x: x["data"]["name"])
def test_a_whole_profile_takes_two_frames(record: dict[str, Any]) -> None:
    sequences, lengths, message = decode_frames(record["request"])
    assert sequences == [0x0000, 0xFFFF]
    assert lengths[0] == 254
    assert 0 < lengths[1] <= 254
    assert (message["cmd"], message["data"]) == (332, record["data"])


@pytest.mark.parametrize("record", EVIDENCE["added"], ids=lambda x: x["data"]["name"])
def test_an_added_profile_is_active_and_as_sent(record: dict[str, Any]) -> None:
    sent, event = record["data"], record["event"]
    # The next free slot, reported without a command that selects it.
    assert event["profiles"] == sent["index"] + 1
    assert event["peq"] == {
        "index": sent["index"],
        "channel": sent["channel"],
        "name": sent["name"],
        "gain": {
            side: {key: sent[f"{side}_gain"][key] for key in ("enable", "gain")}
            for side in SIDES
        },
        "filters": {
            side: [
                {
                    key: item[key]
                    for key in FILTER - {"peq_index", "fir_index", "l_or_r"}
                }
                for item in sent[f"{side}_filters"]
            ]
            for side in SIDES
        },
    }


def test_the_added_profiles_cover_eq8_to_eq10_and_every_filter_type() -> None:
    profiles = [record["data"] for record in EVIDENCE["added"]]
    assert [profile["index"] for profile in profiles] == [7, 8, 9]
    filters = [item for profile in profiles for item in profile["left_filters"]]
    assert {item["type"] for item in filters} == {1, 2, 3, 4, 5}
    assert {item["enable"] for item in filters} == {0, 1}


def test_a_new_name_takes_one_frame_and_is_not_repeated_in_the_reply() -> None:
    for record in EVIDENCE["renamed"]:
        (request,) = record["request"]
        message = decode_frame(request)
        assert (message["cmd"], message["data"]) == (340, record["data"])
    names = {record["data"]["name"] for record in EVIDENCE["renamed"]}
    assert any(not name.isascii() for name in names)
    assert max(map(len, names)) <= 14


def test_replies_confirm_the_command_without_data() -> None:
    for command, key in ((332, "added"), (340, "renamed")):
        for record in EVIDENCE[key]:
            _, _, request = decode_frames(record["request"])
            reply = decode_frame(record["reply"])
            assert (reply["cmd"], reply["type"], reply["data"]) == (command, 1, {})
            assert (reply["errcode"], reply["errmsg"]) == (0, "")
            assert reply["session_id"] == request["session_id"]
