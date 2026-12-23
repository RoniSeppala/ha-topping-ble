"""Verify the recorded behaviour of ranges, keys, scenes and the meter stream."""

import json
import struct
import zlib
from pathlib import Path
from typing import Any

import pytest

EVIDENCE: dict[str, Any] = json.loads(
    (
        Path(__file__).parent / "fixtures/dx5_ii_remaining_settings_evidence.json"
    ).read_bytes()
)
KEY_COMMANDS = (356, 380, 382, 406)
KEY_CODES = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 13, 14}
# Range command: (field, number of choices).
RANGES = {
    364: ("input_options", 4),
    366: ("output_options", 7),
    409: ("peq_options", 11),
    410: ("pcm_options", 8),
    411: ("crossfeed_options", 7),
}
SCENES = ("scene1", "scene2")


def decode_frame(value: str) -> dict[str, Any]:
    """Decode one captured frame without the production decoder."""
    raw = bytes.fromhex(value)
    magic, sequence, length = struct.unpack_from(">2sHH", raw)
    assert (magic, sequence, length) == (b"\x5e\xc7", 0xFFFE, len(raw) - 6)
    assert zlib.crc32(raw[6:-4]) == int.from_bytes(raw[-4:], "big")
    result: dict[str, Any] = json.loads(zlib.decompress(raw[6:-4], -15))
    return result


def direct(group: str, command: int) -> list[dict[str, Any]]:
    """Return the direct steps of one group and command."""
    return [
        step
        for step in EVIDENCE["direct"]
        if step["group"] == group and step.get("cmd") == command
    ]


def test_captured_requests_have_matching_replies() -> None:
    for record in EVIDENCE["app_setters"]:
        request, reply = decode_frame(record["request"]), decode_frame(record["reply"])
        assert (request["cmd"], request["type"]) == (record["cmd"], 0)
        assert (reply["cmd"], reply["type"]) == (record["cmd"], 1)
        assert request["data"] == reply["data"] == record["data"]
        assert request["session_id"] == reply["session_id"] != 0
        assert (reply["errcode"], reply["errmsg"]) == (0, "")


def test_every_key_function_was_captured_and_sent_to_every_key() -> None:
    labels: dict[int, set[str]] = {}
    for command in KEY_COMMANDS:
        captured = set()
        for record in EVIDENCE["app_setters"]:
            if record["cmd"] == command:
                (code,) = record["data"].values()
                captured.add(code)
                labels.setdefault(code, set()).add(record["app_label"])
        sent = {value for s in direct("keys", command) for value in s["data"].values()}
        # Home was captured for the remote keys in the earlier session.
        assert captured | {2} == sent == KEY_CODES
    assert all(len(names) == 1 for names in labels.values())


@pytest.mark.parametrize("command", RANGES)
def test_each_range_bit_stands_for_one_choice(command: int) -> None:
    field, size = RANGES[command]
    full = (1 << size) - 1
    values = {
        record["data"][field]: record["app_label"]
        for record in EVIDENCE["app_setters"]
        if record["cmd"] == command
    }
    assert values[full] == "off: none"
    single = {full ^ (1 << bit) for bit in range(size)}
    cleared = {value: label for value, label in values.items() if value in single}
    assert len(set(cleared.values())) == len(cleared)
    # The app never cleared the active input and output, or "off" for PEQ and
    # crossfeed.
    assert (
        single - set(cleared)
        == {
            364: {full ^ 1},
            366: {full ^ (1 << 4)},
            409: {full ^ 1},
            410: set(),
            411: {full ^ 1},
        }[command]
    )


def test_removing_the_active_choice_selects_another_one() -> None:
    (filters,) = (
        step for step in direct("ranges", 410) if step["data"]["pcm_options"] == 254
    )
    assert filters["changed"]["filter"] == [0, 1]
    assert filters["events"] == [[284, {"filter": 1}]]
    slots = [s for s in direct("ranges", 409) if s["data"]["peq_options"] == 2045]
    assert slots[0]["events"][0] == [330, {"peq_index": 2}]


def test_only_volume_and_unmute_cancel_mute() -> None:
    muted, cancelling = False, set()
    commands = set()
    for step in EVIDENCE["direct"]:
        if "muted_after" not in step:
            continue
        if muted:
            commands.add(step["cmd"])
            if not step["muted_after"]:
                cancelling.add(step["cmd"])
        muted = step["muted_after"]
    assert cancelling == {258, 260}
    assert commands >= {262, 264, 288, 302, 304, 364, 366, 376, 378, 392}


@pytest.mark.parametrize("scene", SCENES)
def test_scenes_change_more_than_their_events_report(scene: str) -> None:
    (step,) = (s for c in (302, 304) for s in direct(scene, c))
    assert step["muted_after"] is True
    changed = step["changed"]
    # From -90 dB to a louder level, with other ranges and another memory mode.
    assert changed["volume"][1] < changed["volume"][0] == 180
    assert changed["volume_memory_mode"] == [2, 1]
    assert {"input_options", "output_options"} <= set(changed)
    reported = {field for _, data in step["events"] for field in data}
    assert not reported & {"input_options", "output_options", "volume_memory_mode"}


def test_fixed_dac_mode_reports_full_level_only_on_the_line_output() -> None:
    line, *_, headphones, _ = direct("dac", 288)
    assert line["changed"] == {"volume": [180, 0], "mode": [0, 1]}
    assert headphones["changed"] == {"mode": [0, 1]}


def test_answering_the_keepalive_starts_the_meter_stream() -> None:
    meter = EVIDENCE["meter"]
    device = decode_frame(meter["keepalive"]["device"])
    answer = decode_frame(meter["keepalive"]["app_reply"])
    assert answer == {**device, "type": 1}
    assert {case["case"]: case["frames"] > 0 for case in meter["cases"]} == {
        "status only": False,
        "334": False,
        "413 answered": True,
        "413 answered + 334": True,
    }
    assert 29 < meter["one_reply"]["seconds"] < 31


def test_fixture_holds_no_preset_names_or_filters() -> None:
    text = json.dumps(EVIDENCE)
    for word in ('"names"', '"filters"', '"q_val"', '"name"'):
        assert word not in text
    for record in EVIDENCE["app_setters"]:
        for frame in (record["request"], record["reply"]):
            assert all(type(v) is int for v in decode_frame(frame)["data"].values())
