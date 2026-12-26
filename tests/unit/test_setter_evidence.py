"""Verify the captured setters for the remaining DX5 II settings."""

import json
import struct
import zlib
from pathlib import Path
from typing import Any

import pytest

from custom_components.topping_control.control import LIMIT_KEYS, validate_policy
from custom_components.topping_control.protocol import (
    BALANCE_VALUES,
    CONTROL_ARGUMENTS,
    EFFECT_OPTIONS,
    LEVEL_OPTIONS,
    MEMORY_OPTIONS,
    MONITORED_OPTIONS,
    RANGE_OPTIONS,
    RECALL_OPTIONS,
    SETTING_OPTIONS,
    SETTING_SWITCHES,
    CommandAcknowledgement,
    DeviceStatus,
    PersistentDecoder,
    ProtocolError,
    build_request,
    verify_control,
)

EVIDENCE: dict[str, Any] = json.loads(
    (Path(__file__).parent / "fixtures/dx5_ii_setter_evidence.json").read_bytes()
)
# A later session, with the settings and values that the first one left out.
REMAINING: dict[str, Any] = json.loads(
    (
        Path(__file__).parent / "fixtures/dx5_ii_remaining_settings_evidence.json"
    ).read_bytes()
)
APP_SETTERS = [*EVIDENCE["app_setters"], *REMAINING["app_setters"]]
LEVEL_STEPS: list[dict[str, Any]] = json.loads(
    (
        Path(__file__).parent / "fixtures/dx5_ii_level_settings_evidence.json"
    ).read_bytes()
)["steps"]
CROSSFEED_STEPS: list[dict[str, Any]] = json.loads(
    (Path(__file__).parent / "fixtures/dx5_ii_crossfeed_evidence.json").read_bytes()
)["steps"]
STATUS: dict[str, Any] = json.loads(
    (Path(__file__).parent / "fixtures/dx5_ii_status_wire.json").read_bytes()
)["data"]
# These commands use a different field name in the request, or are absent from
# the full status.
RENAMED = {268: "aptx_enable", 270: "remote_enable"}
NOT_IN_STATUS = {330, 336}
# Exactly the values selected in the app or sent directly.
VALUES = {
    266: {0, 1, 2},
    268: {0, 1},
    270: {0, 1},
    274: {0, 1, 2},
    284: set(range(8)),
    330: set(range(1, 8)),
    336: {0, 1},
    344: {0, 1, 2},
    346: set(range(9)),
    348: {0, 1, 2},
    350: {-95, -15, -10, -5, 0, 5, 95},
    354: {0, 1},
    356: {1, 2},
    358: {0, 1, 2, 3},
    362: {0, 1},
    368: {0, 1},
    370: {0, 1},
    372: {0, 1},
    374: {0, 1, 2, 3},
    376: {0, 1, 2},
    378: {0, 1, 2},
    380: {2, 6},
    382: {2, 4},
    390: {0, 1},
    392: {0, 1, 2},
    396: {0, 1, 2},
    398: {0, 1},
    400: {0, 1, 2, 3},
    403: {0, 10, 30, 60},
    404: {0, 1},
    405: {0, 1},
    406: {2, 3},
    408: {0, 1},
}


def decode_frame(hex_value: str) -> dict[str, Any]:
    """Decode a complete captured frame without the production decoder."""
    raw = bytes.fromhex(hex_value)
    assert struct.unpack_from(">2sHH", raw) == (b"\x5e\xc7", 0xFFFE, len(raw) - 6)
    assert zlib.crc32(raw[6:-4]) == int.from_bytes(raw[-4:], "big")
    message: dict[str, Any] = json.loads(zlib.decompress(raw[6:-4], wbits=-15))
    return message


@pytest.mark.parametrize("source", ["app_setters", "direct_replay"])
def test_each_request_has_a_correlated_successful_reply(source: str) -> None:
    for record in EVIDENCE[source]:
        request = decode_frame(record["request"])
        reply = decode_frame(record["reply"])
        cmd = record["cmd"]
        assert (request["cmd"], request["type"]) == (cmd, 0)
        assert request["data"] == record["data"]
        assert (reply["cmd"], reply["type"]) == (cmd, 1)
        assert reply["session_id"] == request["session_id"] != 0
        assert (reply["errcode"], reply["errmsg"]) == (0, "")
        assert reply["data"] == record["reply_data"]
        ((field, value),) = record["data"].items()
        assert reply["data"] == {RENAMED.get(cmd, field): value}


def test_captured_values_match_the_documented_sets() -> None:
    captured: dict[int, set[int]] = {}
    for record in EVIDENCE["app_setters"]:
        (value,) = record["data"].values()
        assert type(value) is int
        assert value not in captured.setdefault(record["cmd"], set())
        captured[record["cmd"]].add(value)
        assert record["app_label"]
    assert captured == VALUES


def test_direct_replay_sent_only_values_captured_from_the_app() -> None:
    for record in EVIDENCE["direct_replay"]:
        (value,) = record["data"].values()
        assert value in VALUES[record["cmd"]]
    # The last write of every setting is its original value.
    final = {
        record["cmd"]: next(iter(record["data"].values()))
        for record in EVIDENCE["direct_replay"]
    }
    assert final == {
        274: 1,
        284: 0,
        330: 1,
        336: 1,
        344: 2,
        346: 6,
        350: 0,
        354: 0,
        368: 0,
        370: 0,
        372: 0,
        374: 0,
        378: 1,
        396: 2,
        400: 0,
        403: 0,
        404: 0,
    }


def test_only_peq_selection_is_missing_from_the_full_status() -> None:
    for record in EVIDENCE["app_setters"]:
        (field,) = record["reply_data"]
        assert (field in STATUS) is (record["cmd"] not in NOT_IN_STATUS)


def steps(scenario: str) -> list[dict[str, Any]]:
    """Return the steps of one recorded recall scenario."""
    (match,) = (
        item["steps"]
        for item in EVIDENCE["memory_recall"]
        if item["scenario"] == scenario
    )
    return list(match)


def events(step: dict[str, Any], cmd: int) -> list[dict[str, Any]]:
    """Return the unsolicited data received for one command."""
    return [
        item["data"]
        for item in step["received"]
        if item["session"] == "event" and item["cmd"] == cmd
    ]


def test_peq_memory_change_always_reports_the_recalled_state() -> None:
    recorded = steps("peq memory")
    assert recorded
    for step in recorded:
        assert len(events(step, 336)) == 1


def test_crossfeed_memory_change_reports_no_recalled_type() -> None:
    recorded = steps("crossfeed memory")
    assert recorded
    for step in recorded:
        assert [item["cmd"] for item in step["received"]] == [392]


def test_volume_memory_recalls_a_louder_level_on_an_output_change() -> None:
    recalled = {
        step["data"]["output_type"]: step["received"][0]["data"]["volume"]
        for step in steps("output, volume memory following output")
    }
    # HPA SE jumped from -90 dB (raw 180) to -12.5 dB (raw 25).
    assert recalled == {3: 25, 5: 60, 6: 164, 4: 180}


def test_disabled_volume_memory_keeps_the_level_on_an_output_change() -> None:
    for step in steps(
        "output, crossfeed and PEQ memory following output, volume memory disabled"
    ):
        assert step["received"][0]["data"]["volume"] == 180


def test_meter_frames_use_a_separate_marker_and_binary_body() -> None:
    for hex_value in EVIDENCE["meter_frames"]:
        raw = bytes.fromhex(hex_value)
        assert struct.unpack_from(">2sHH", raw) == (b"\x5e\xc7", 0xFFFD, 50)
        assert len(raw) == 56
        assert zlib.crc32(raw[6:-4]) == int.from_bytes(raw[-4:], "big")
        assert raw[6:10] == b"\x9c\x01\x02\x00"
        # The app showed -60 dB for both channels at this moment.
        assert struct.unpack_from("<hh", raw, 14) == (-60, -60)


def test_fixture_holds_no_free_text_or_addresses() -> None:
    text = json.dumps(EVIDENCE)
    assert '"names"' not in text
    for source in ("app_setters", "direct_replay"):
        for record in EVIDENCE[source]:
            for frame in (record["request"], record["reply"]):
                values = decode_frame(frame)["data"].values()
                assert all(isinstance(value, int) for value in values)


# Settings offered as controls, split by whether they can affect loudness.
LEVEL = {350, 354, 370}
EFFECTS = {330, 336, 396, 398, 400}
SWITCHES = {268, 270}
KEYS = {356, 380, 382, 406}
SELECTORS = {266, 272, 274, 284, 344, 346, 348, 358, 362, 368, 372, 374, 390} | {
    *(403, 404, 405, 408),
    *KEYS,
}
# Sent directly in the later session, and not yet under mute.
LATER = {266, 272, 348, 358, 362, 390, 405, 408} | KEYS | SWITCHES
IMPLEMENTED = SELECTORS | SWITCHES | LEVEL | EFFECTS
# Bit masks of the enabled choices, captured with each choice turned off once.
RANGES = {364, 366, 409, 410, 411}
# Settings that recall a stored level or stored sound processing.
RECALLS = {288, 376}
MEMORIES = {378, 392}


ENTITIES = json.loads(
    (
        Path(__file__).parents[2]
        / "custom_components/topping_control/translations/en.json"
    ).read_bytes()
)["entity"]


def english(domain: str, key: str, options: dict[int, str]) -> dict[int, str]:
    """Return the text of each option, which is the option itself without one."""
    states = ENTITIES[domain][key].get("state")
    return {
        code: option if states is None else states[option]
        for code, option in options.items()
    }


LANGUAGES = {
    "简体中文": "Simplified Chinese",
    "日本語": "Japanese",
    "繁體中文": "Traditional Chinese",
}


def test_offered_settings_have_complete_evidence() -> None:
    assert set(SETTING_OPTIONS) == SELECTORS
    assert {command: RENAMED[command] for command in SWITCHES} == SETTING_SWITCHES
    assert set(EFFECT_OPTIONS) == EFFECTS - {336}
    assert CONTROL_ARGUMENTS[336] == ("enable", (0, 1))
    assert set(LEVEL_OPTIONS) == LEVEL - {350}
    assert CONTROL_ARGUMENTS[350] == ("balance", BALANCE_VALUES)
    replayed = {
        record["cmd"]
        for record in [
            *EVIDENCE["direct_replay"],
            *CROSSFEED_STEPS,
            *REMAINING["direct"],
        ]
        if "cmd" in record
    }
    assert replayed >= IMPLEMENTED
    for command, (field, labels) in (
        SETTING_OPTIONS | LEVEL_OPTIONS | EFFECT_OPTIONS
    ).items():
        captured = {
            record["data"][field]: record["app_label"]
            for record in APP_SETTERS
            if record["cmd"] == command
        }
        if command == 272:
            captured = {value: f"UAC {label}" for value, label in captured.items()}
        if command == 358:
            captured = {
                value: LANGUAGES.get(label, label) for value, label in captured.items()
            }
        if command == 396:
            captured = {
                value: label.split(" (")[0].replace("OFF", "Off")
                for value, label in captured.items()
            }
        if command == 398:
            captured = {
                value: label.replace(" ", ": ", 1) if ":" not in label else label
                for value, label in captured.items()
            }
        if command == 330:
            # EQ8 was captured later, and is checked in test_peq_edit.py. EQ9 and
            # EQ10 follow the same numbering, but were not sent.
            labels = {slot: label for slot, label in labels.items() if slot < 8}
        # The app writes "0.5dB"; the existing volume step sensor uses "0.5 dB".
        assert {
            value: label.replace(" dB", "dB")
            for value, label in english("select", f"{field}_control", labels).items()
        } == captured
        assert len(set(labels.values())) == len(labels)


def test_other_labels_come_from_the_app() -> None:
    memory = {"Input": "Follow input", "Output": "Follow output"}
    captured: dict[str, dict[int, str]] = {}
    for record in EVIDENCE["app_setters"]:
        if record["cmd"] not in SWITCHES | MEMORIES | {376}:
            continue
        ((field, value),) = record["data"].items()
        field = RENAMED.get(record["cmd"], field)
        label = record["app_label"]
        captured.setdefault(field, {})[value] = memory.get(label, label)
    monitored = {
        field: english("sensor", f"{field}_raw", labels)
        for field, labels in MONITORED_OPTIONS.items()
    }
    memories = {
        field: english("select", f"{field}_control", labels)
        for field, labels in (*MEMORY_OPTIONS.values(), RECALL_OPTIONS[376])
    }
    assert captured == monitored | memories
    assert set(MEMORY_OPTIONS) == MEMORIES
    assert set(RECALL_OPTIONS) == RECALLS
    assert english("select", "mode_control", RECALL_OPTIONS[288][1]) == {
        record["data"]["mode"]: record["app_label"]
        for record in REMAINING["app_setters"]
        if record["cmd"] == 288
    }
    assert set(MONITORED_OPTIONS) <= set(STATUS)
    assert set(CONTROL_ARGUMENTS) == IMPLEMENTED | RANGES | RECALLS | MEMORIES | {
        *(256, 258, 260, 262, 264)
    }


def test_requests_and_replies_match_the_captured_frames() -> None:
    checked: dict[int, set[int]] = {}
    for record in [*APP_SETTERS, *EVIDENCE["direct_replay"]]:
        if record["cmd"] not in IMPLEMENTED:
            continue
        ((_, value),) = record["data"].items()
        checked.setdefault(record["cmd"], set()).add(value)
        captured = decode_frame(record["request"])
        session_id = captured["session_id"]
        arguments = {CONTROL_ARGUMENTS[record["cmd"]][0]: value}
        # The app also uses session identifiers above the encoder's own limit.
        request = build_request(record["cmd"], 1, arguments)
        assert decode_frame(request.hex()) == {**captured, "session_id": 1}
        assert PersistentDecoder().feed_messages(
            bytes.fromhex(record["reply"]),
            session_id=session_id,
            command=record["cmd"],
            arguments=arguments,
            strict=True,
        ) == [CommandAcknowledgement(record["cmd"], session_id)]
    # Balance was captured for some values and sent directly for all of them.
    assert checked.pop(350) <= set(CONTROL_ARGUMENTS[350][1])
    # EQ8 was captured later, and is checked in test_peq_edit.py. EQ9 and EQ10 follow
    # the same numbering, but were not sent.
    assert checked.pop(330) == set(CONTROL_ARGUMENTS[330][1]) - {8, 9, 10}
    assert checked == {
        command: set(CONTROL_ARGUMENTS[command][1])
        for command in IMPLEMENTED - {330, 350}
    }


def test_uncaptured_values_and_settings_cannot_be_encoded() -> None:
    for command in IMPLEMENTED:
        field = CONTROL_ARGUMENTS[command][0]
        for value in (-1, max(CONTROL_ARGUMENTS[command][1]) + 1, True, 1.0, "1", None):
            with pytest.raises(ProtocolError):
                build_request(command, 1, {field: value})
    with pytest.raises(ProtocolError):
        build_request(403, 1, {"dim_screen_timeout": 20})
    for code in (10, 12, 15):
        with pytest.raises(ProtocolError):
            build_request(356, 1, {"multifunction_key": code})
    # The request name is internal; callers use the reported field.
    with pytest.raises(ProtocolError):
        build_request(268, 1, {"enable": 1})
    assert set(VALUES) - IMPLEMENTED == {376} | MEMORIES


def test_range_masks_match_the_captured_labels_and_frames() -> None:
    assert set(RANGE_OPTIONS) == RANGES
    turned_off: dict[int, set[str]] = {command: set() for command in RANGES}
    for record in REMAINING["app_setters"]:
        command = record["cmd"]
        if command not in RANGES:
            continue
        field, labels = RANGE_OPTIONS[command]
        ((sent, mask),) = record["data"].items()
        assert sent == field
        # The app shows, for example, "off: HPA SE, LO SE" or "off: S1: Improved".
        shown = record["app_label"].removeprefix("off: ")
        disabled = {
            choice.split(":")[0].replace("All", "ALL") for choice in shown.split(", ")
        } - {"none"}
        full = max(CONTROL_ARGUMENTS[command][1])
        assert mask == full - sum(
            1 << bit for bit, label in labels.items() if label in disabled
        )
        assert disabled <= set(labels.values())
        turned_off[command] |= disabled
        captured = decode_frame(record["request"])
        request = build_request(command, 1, {field: mask})
        assert decode_frame(request.hex()) == {**captured, "session_id": 1}
        assert PersistentDecoder().feed_messages(
            bytes.fromhex(record["reply"]),
            session_id=captured["session_id"],
            command=command,
            arguments={field: mask},
            strict=True,
        ) == [CommandAcknowledgement(command, captured["session_id"])]
    # The input and output in use were never turned off during the capture.
    assert {
        command: set(RANGE_OPTIONS[command][1].values()) - labels
        for command, labels in turned_off.items()
    } == {364: {"USB"}, 366: {"HPA BAL"}, 409: set(), 410: set(), 411: set()}


def test_empty_ranges_and_ranges_without_off_cannot_be_encoded() -> None:
    for command, field, values in (
        (364, "input_options", (0, 16)),
        (366, "output_options", (0, 128)),
        (409, "peq_options", (0, 2046, 2048)),
        (410, "pcm_options", (0, 256)),
        (411, "crossfeed_options", (0, 126, 128)),
    ):
        for value in (-1, True, 1.0, None, *values):
            with pytest.raises(ProtocolError):
                build_request(command, 1, {field: value})


def test_policy_refuses_exactly_the_recorded_range_changes_with_side_effects() -> None:
    slot = 1
    refused = set()
    for step in REMAINING["direct"]:
        if step["group"] != "ranges":
            continue
        if step["cmd"] in RANGES:
            ((field, value),) = step["data"].items()
            before = {name: change[0] for name, change in step["changed"].items()}
            after = {name: change[1] for name, change in step["changed"].items()}
            old = DeviceStatus({**STATUS, "input_type": 0, **before})
            if step["events"]:
                with pytest.raises(ProtocolError, match="in use cannot be disabled"):
                    validate_policy(old, step["cmd"], value, {}, peq_index=slot)
                refused.add((step["cmd"], value))
            else:
                assert after == {field: value}
                validate_policy(old, step["cmd"], value, {}, peq_index=slot)
                new = DeviceStatus({**old.raw, **after})
                verify_control(old, new, step["cmd"], value)
        for command, data in step["events"]:
            slot = data["peq_index"] if command == 330 else slot
    assert refused == {(410, 254), (409, 2045)}


def level_changes() -> list[tuple[dict[str, Any], dict[str, Any], dict[str, Any]]]:
    """Return every recorded setter with the status before and after it."""
    initial = {**LEVEL_STEPS[0]["status"], "balance": 0}
    before = [initial, *(step["status"] for step in LEVEL_STEPS)]
    return [
        (step, status, step["status"])
        for step, status in zip(LEVEL_STEPS, before, strict=False)
    ]


def test_every_offered_balance_was_sent_directly_and_read_back() -> None:
    sent = [step for step in LEVEL_STEPS if step["cmd"] == 350 and "request" in step]
    assert [step["data"]["balance"] for step in sent] == list(BALANCE_VALUES)
    assert len(sent) == 39
    for step in sent:
        assert step["events"] == []
        assert step["status"]["balance"] == step["data"]["balance"]
        captured = decode_frame(step["request"])
        request = build_request(350, 1, step["data"])
        assert decode_frame(request.hex()) == {**captured, "session_id": 1}
        assert PersistentDecoder().feed_messages(
            bytes.fromhex(step["reply"]),
            session_id=captured["session_id"],
            command=350,
            arguments=step["data"],
            strict=True,
        ) == [CommandAcknowledgement(350, captured["session_id"])]


def test_no_recorded_setting_cancels_mute() -> None:
    muted = {
        step["cmd"]
        for step, before, after in level_changes()
        if step["cmd"] != 260 and before["is_mute"] == 1 == after["is_mute"]
    }
    cancelled = {
        step["cmd"]
        for step, before, after in level_changes()
        if before["is_mute"] == 1 and after["is_mute"] == 0
    }
    # Only the explicit unmute does.
    assert cancelled == {260}
    # Command 400 was sent under mute in a later session; 398 in the one after it.
    assert muted == IMPLEMENTED - LATER - {398, 400}


def test_policy_accepts_the_recorded_level_changes_and_results() -> None:
    """Apply the production rules to device results, not to simulated ones."""
    limits = dict.fromkeys(LIMIT_KEYS, 160)
    context = {
        "input_options": 15,
        "output_options": 127,
        "peq_memory_mode": 1,
        "crossfeed_memory_mode": 1,
    }
    checked: dict[int, int] = {}
    for step, before, after in level_changes():
        ((field, value),) = step["data"].items()
        if step["cmd"] in RECALLS:
            # Checked in test_recall_policy.py, because they have their own policy.
            continue
        if CONTROL_ARGUMENTS.get(step["cmd"], ("",))[0] != field:
            continue
        # Display settings are not among the recorded status fields.
        changed = {} if field in after else {field: value}
        old = DeviceStatus({**STATUS, **context, **before})
        new = DeviceStatus({**STATUS, **context, **after, **changed})
        if step["cmd"] == 370 and value == 1 and before["volume"] % 2:
            # -90.5 dB was reported as -90 dB, 0.5 dB louder.
            assert after["volume"] * 2 < before["volume"]
            with pytest.raises(ProtocolError, match="between two 1 dB steps"):
                validate_policy(old, step["cmd"], value, limits)
            continue
        validate_policy(old, step["cmd"], value, limits)
        verify_control(old, new, step["cmd"], value)
        checked[step["cmd"]] = checked.get(step["cmd"], 0) + 1
    assert checked.keys() == IMPLEMENTED - LATER - {398, 400} | {256, 258, 260, 264}


def test_policy_accepts_the_recorded_plain_changes_and_results() -> None:
    checked = set()
    for step in REMAINING["direct"]:
        if step.get("cmd") not in LATER:
            continue
        ((_, value),) = step["data"].items()
        before = {field: change[0] for field, change in step["changed"].items()}
        after = {field: change[1] for field, change in step["changed"].items()}
        assert after in ({}, {CONTROL_ARGUMENTS[step["cmd"]][0]: value})
        old = DeviceStatus({**STATUS, **before})
        validate_policy(old, step["cmd"], value, {})
        verify_control(old, DeviceStatus({**old.raw, **after}), step["cmd"], value)
        checked.add(step["cmd"])
    assert checked == LATER


def test_step_change_is_followed_by_an_unsolicited_full_status() -> None:
    for step in LEVEL_STEPS:
        unsolicited = [item for item in step["events"] if item["cmd"] == 278]
        if step["cmd"] == 370:
            (event,) = unsolicited
            assert event["data"] == step["status"]
            assert 1.3 < event["after_s"] < 1.8
        else:
            assert not unsolicited


def test_crossfeed_presets_were_sent_directly_and_read_back() -> None:
    limits = dict.fromkeys(LIMIT_KEYS, 160)
    context = {
        "input_options": 15,
        "output_options": 127,
        "peq_memory_mode": 1,
        "crossfeed_memory_mode": 1,
    }
    first = CROSSFEED_STEPS[0]["status"]
    before = {**first, "crossfeed_type": 2}
    sent = []
    for step in CROSSFEED_STEPS:
        captured = decode_frame(step["request"])
        ((field, value),) = step["data"].items()
        after = step["status"]
        sent.append((step["cmd"], value, before["is_mute"]))
        request = build_request(step["cmd"], 1, step["data"])
        assert decode_frame(request.hex()) == {**captured, "session_id": 1}
        assert PersistentDecoder().feed_messages(
            bytes.fromhex(step["reply"]),
            session_id=captured["session_id"],
            command=step["cmd"],
            arguments=step["data"],
            strict=True,
        ) == [CommandAcknowledgement(step["cmd"], captured["session_id"])]
        # Nothing but the requested setting changed, including mute.
        assert after == {**before, field: value}
        old = DeviceStatus({**STATUS, **context, **before})
        validate_policy(old, step["cmd"], value, limits)
        verify_control(
            old, DeviceStatus({**STATUS, **context, **after}), step["cmd"], value
        )
        before = after
    assert sent == [
        (396, 0, 0),
        (398, 1, 0),
        (398, 0, 0),
        (396, 1, 0),
        (260, 1, 0),
        (400, 1, 1),
        (400, 0, 1),
        (260, 0, 1),
        (396, 2, 0),
    ]
    assert before == {**first, "crossfeed_type": 2}
