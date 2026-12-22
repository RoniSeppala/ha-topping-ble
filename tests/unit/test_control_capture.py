"""Independently verify the supervised outgoing control capture."""

import json
import struct
import zlib
from collections import deque
from pathlib import Path
from typing import Any

import pytest

from custom_components.topping_ble.protocol import (
    CommandAcknowledgement,
    DeviceStatus,
    PersistentDecoder,
    ProtocolError,
    StatusEvent,
    UnrecognisedEvent,
    build_request,
    build_status_request,
    validate_control_status,
    verify_control,
)
from tests.unit.test_persistent_capture import decode_notifications

FIXTURE = Path(__file__).with_name("fixtures") / "dx5_ii_control_capture.json"
CAPTURE: dict[str, Any] = json.loads(FIXTURE.read_bytes())
SESSIONS = {
    session["label"]: session for run in CAPTURE["runs"] for session in run["sessions"]
}
COMMANDS = {
    256: ("is_on", (0, 1)),
    258: ("volume", (151, 152, 153)),
    260: ("is_mute", (0, 1)),
}


def decode_request(raw: bytes) -> dict[str, Any]:
    """Independently validate one experimental outgoing frame and its envelope."""
    assert 10 <= len(raw) <= 260
    magic, sequence, size = struct.unpack_from(">2sHH", raw)
    assert magic == b"\x5e\xc7" and sequence == 0xFFFE
    assert size == len(raw) - 6 and 4 < size <= 255
    compressed, checksum = raw[6:-4], raw[-4:]
    assert zlib.crc32(compressed) == int.from_bytes(checksum, "big")
    decoder = zlib.decompressobj(wbits=-15)
    payload = decoder.decompress(compressed, 4097)
    assert len(payload) <= 4096
    assert decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail
    message: dict[str, Any] = json.loads(payload)
    assert set(message) == {"cmd", "type", "session_id", "errcode", "errmsg", "data"}
    for field in ("cmd", "type", "session_id", "errcode"):
        assert type(message[field]) is int
    assert message["type"] == message["errcode"] == 0 and message["errmsg"] == ""
    assert 1 <= message["session_id"] <= 65535
    data = message["data"]
    assert isinstance(data, dict)
    if message["cmd"] == 278:
        assert data == {}
    else:
        field, allowed = COMMANDS[message["cmd"]]
        assert set(data) == {field}
        assert type(data[field]) is int and data[field] in allowed
    return message


def messages(session: dict[str, Any], phase: str, cmd: int) -> list[dict[str, Any]]:
    return [
        event["message"]
        for event in session["events"]
        if event["event"] == "message"
        and event["phase"] == phase
        and event["message"]["cmd"] == cmd
    ]


def status(session: dict[str, Any], phase: str) -> dict[str, Any]:
    result = messages(session, phase, 278)
    assert len(result) == 1
    data: dict[str, Any] = result[0]["data"]
    return data


def audit_session(session: dict[str, Any]) -> None:
    """Audit recorded ordering, authority, transport completion and correlation."""
    events = session["events"]
    offsets = [event["offset_s"] for event in events]
    assert offsets == sorted(offsets) and offsets[0] == 0
    assert events[0]["event"] == "connecting"
    assert events[-1]["event"] == "cleanup" and events[-1]["connected"] is False
    capacity = next(
        event["capacity"] for event in events if event["event"] == "subscribed"
    )
    assert capacity == 260
    requests: dict[int, dict[str, Any]] = {}
    responses: set[int] = set()
    completions: set[str] = set()
    approved: set[str] = set()
    controls: set[str] = set()
    accepted_statuses: set[str] = set()
    unresolved: str | None = None
    for event in events:
        kind = event["event"]
        if kind == "confirmation":
            assert event["label"] not in approved
            approved.add(event["label"])
        elif kind == "write_intent":
            raw = bytes.fromhex(event["hex"])
            assert len(raw) <= capacity
            req = decode_request(raw)
            assert req == event["message"]
            sid = req["session_id"]
            assert sid == len(requests) + 1 and sid not in requests
            requests[sid] = event
            phase = event["phase"]
            if req["cmd"] == 278:
                assert not any(
                    r["message"]["cmd"] == 278 and key not in responses
                    for key, r in requests.items()
                    if key != sid
                )
            else:
                assert phase + "_approve" in approved and phase not in controls
                assert phase + "_before" in accepted_statuses
                before = status(session, phase + "_before")
                assert before["headphone_gain"] == 0 and before["volume"] in (
                    151,
                    152,
                    153,
                )
                assert unresolved is None
                controls.add(phase)
                unresolved = phase
        elif kind == "write_completed":
            assert event["phase"] not in completions
            assert any(r["phase"] == event["phase"] for r in requests.values())
            completions.add(event["phase"])
        elif kind == "message":
            msg = event["message"]
            sid, cmd = msg["session_id"], msg["cmd"]
            if cmd == 413:
                assert msg["type"] == 0 and msg["data"]["seq"] == sid + 1
                continue
            assert msg["type"] == 1 and msg["errcode"] == 0 and msg["errmsg"] == ""
            if sid == 0:
                assert cmd != 278
                continue
            assert sid in requests and sid not in responses
            req = requests[sid]["message"]
            assert req["cmd"] == cmd
            if cmd != 278:
                assert msg["data"] == req["data"]
                field = COMMANDS[cmd][0]
                assert type(msg["data"][field]) is int
            else:
                assert event["phase"] == requests[sid]["phase"]
            responses.add(sid)
        elif kind == "status":
            phase = event["phase"]
            assert phase in completions
            assert any(
                r["phase"] == phase and r["message"]["cmd"] == 278 and key in responses
                for key, r in requests.items()
            )
            accepted_statuses.add(phase)
            if unresolved is None or phase != unresolved + "_settled":
                continue
            assert unresolved + "_display" in approved
            before = status(session, unresolved + "_before")
            after = status(session, unresolved + "_settled")
            req = next(
                r["message"] for r in requests.values() if r["phase"] == unresolved
            )
            expected = before | req["data"]
            if req["cmd"] == 256:
                expected["sampling"] = 2 if req["data"]["is_on"] else 0
            assert after == expected
            unresolved = None
    assert len(requests) == len(completions)
    assert all(
        key in responses for key, r in requests.items() if r["message"]["cmd"] == 278
    )
    assert len(requests) == len(responses)
    # The two observed safety stops deliberately end before settled status.
    if session["label"] == "wake":
        assert unresolved == "wake_1"
    elif session["label"] == "repeat_wake":
        assert unresolved == "wake_2"
    else:
        assert unresolved is None


@pytest.mark.parametrize("session", SESSIONS.values(), ids=SESSIONS.keys())
def test_recorded_control_wire(session: dict[str, Any]) -> None:
    events = session["events"]
    notifications = [event for event in events if event["event"] == "notify"]
    decoded = [event["message"] for event in events if event["event"] == "message"]
    assert decode_notifications(notifications) == decoded
    first_write = next(event for event in events if event["event"] == "write_intent")
    assert bytes.fromhex(first_write["hex"]) == build_status_request()
    audit_session(session)


@pytest.mark.parametrize(
    ("session_label", "field", "values"),
    [
        ("mute", "is_mute", (1, 1, 0, 0)),
        ("volume", "volume", (153, 153, 152, 151)),
        ("standby", "is_on", (0, 0)),
    ],
)
def test_recorded_settled_operations(
    session_label: str, field: str, values: tuple[int, ...]
) -> None:
    session = SESSIONS[session_label]
    initial = status(session, session_label + "_baseline")
    preceding = initial
    for index, value in enumerate(values, 1):
        label = f"{session_label}_{index}"
        before = status(session, label + "_before")
        immediate = status(session, label + "_immediate")
        settled = status(session, label + "_settled")
        expected = before | {field: value}
        if field == "is_on":
            expected["sampling"] = 0
        assert before == preceding
        assert immediate == settled == expected
        assert before["headphone_gain"] == 0 and 151 <= before["volume"] <= 153
        observation = CAPTURE["observations"][label]
        if field == "volume":
            assert observation["display_db"] == -value / 2
        else:
            assert observation[field] == value
        write = next(
            e
            for e in session["events"]
            if e["event"] == "write_intent" and e["phase"] == label
        )
        settle_query = next(
            e
            for e in session["events"]
            if e["event"] == "write_intent" and e["phase"] == label + "_settled"
        )
        assert settle_query["offset_s"] - write["offset_s"] >= (
            65 if field == "is_on" else 20
        )
        preceding = settled


def test_recorded_wake_stale_status_and_later_reconciliation() -> None:
    wake = SESSIONS["wake"]
    before = status(wake, "wake_1_before")
    immediate = status(wake, "wake_1_immediate")
    assert before == immediate and before["is_on"] == 0 and before["sampling"] == 0
    ack = messages(wake, "wake_1_immediate", 256)
    assert len(ack) == 1 and ack[0]["data"] == {"is_on": 1}
    assert ack[0]["session_id"] != 0
    assert not any(
        e["event"] == "write_intent" and e["phase"] == "wake_1_settled"
        for e in wake["events"]
    )
    reconciled = status(SESSIONS["wake_reconciliation"], "status-only")
    assert reconciled == before | {"is_on": 1, "sampling": 2}
    assert CAPTURE["observations"]["wake_1"]["is_on"] == 1
    repeated = SESSIONS["repeat_wake"]
    assert (
        status(repeated, "wake_2_before")
        == status(repeated, "wake_2_immediate")
        == reconciled
    )
    assert CAPTURE["observations"]["wake_2"]["is_on"] == 1
    display = messages(repeated, "wake_2_immediate", 344)
    assert (
        len(display) == 1
        and display[0]["session_id"] == 0
        and display[0]["data"] == {"display_mode": 0}
    )
    assert (
        CAPTURE["observations"]["display_reconciliation"]["display_change"]
        == "physical accidental change"
    )
    assert status(SESSIONS["display_reconciliation"], "status-only") == reconciled
    assert not any(
        e["event"] == "write_intent" and e["phase"] == "wake_2_settled"
        for e in repeated["events"]
    )


def test_recorded_standby_ack_and_unsolicited_power_event() -> None:
    power = messages(SESSIONS["standby"], "standby_1_immediate", 256)
    assert len(power) == 2
    assert power[0]["session_id"] != 0 and type(power[0]["data"]["is_on"]) is int
    assert power[0]["data"] == {"is_on": 0}
    assert power[1]["session_id"] == 0 and power[1]["data"]["is_on"] is False


def test_read_only_range_restoration_and_no_authentication() -> None:
    initial = status(SESSIONS["original"], "original")
    minimum = status(SESSIONS["quiet_endpoint"], "status-only")
    restored = status(SESSIONS["restoration"], "status-only")
    assert initial == restored and len(initial) == 49
    assert minimum == initial | {"volume": 198}
    assert CAPTURE["observations"]["quiet_endpoint"] == {
        "display_db": -99.0,
        "is_mute": 0,
    }
    assert (
        CAPTURE["observations"]["original"]["display_db"]
        == CAPTURE["observations"]["restoration"]["display_db"]
        == -initial["volume"] / 2
    )
    assert sum(not run["sessions"] for run in CAPTURE["runs"]) == 1
    writes = [
        event["message"]
        for s in SESSIONS.values()
        for event in s["events"]
        if event["event"] == "write_intent"
    ]
    assert len(writes) == 58
    assert sum(w["cmd"] == 278 for w in writes) == 46
    assert {w["cmd"] for w in writes} == {256, 258, 260, 278}


def test_production_encodes_all_recorded_control_and_status_requests() -> None:
    for session in SESSIONS.values():
        for event in session["events"]:
            if event["event"] != "write_intent":
                continue
            request = event["message"]
            assert build_request(
                request["cmd"], request["session_id"], request["data"]
            ) == bytes.fromhex(event["hex"])


@pytest.mark.parametrize("session", SESSIONS.values(), ids=SESSIONS.keys())
def test_production_correlates_recorded_notifications(session: dict[str, Any]) -> None:
    decoder = PersistentDecoder()
    # The diagnostic sent the immediate query before the setter acknowledgement
    # arrived. Its responses still arrived in request order. Replay those
    # boundaries with the oldest outstanding request as the expected response.
    pending: deque[dict[str, Any]] = deque()
    received: list[
        DeviceStatus | StatusEvent | CommandAcknowledgement | UnrecognisedEvent
    ] = []
    expected: list[DeviceStatus | CommandAcknowledgement] = []
    for event in session["events"]:
        if event["event"] == "write_intent":
            pending.append(event["message"])
        elif event["event"] == "notify":
            request: dict[str, Any] = (
                pending[0] if pending else {"cmd": 278, "session_id": 1, "data": {}}
            )
            messages = decoder.feed_messages(
                bytes.fromhex(event["hex"]),
                command=request["cmd"],
                session_id=request["session_id"],
                arguments=request["data"],
                strict=True,
            )
            received.extend(messages)
            for message in messages:
                if not isinstance(message, (StatusEvent, UnrecognisedEvent)):
                    pending.popleft()
        elif event["event"] == "message":
            message = event["message"]
            if message["cmd"] == 278:
                status = DeviceStatus(message["data"])
                validate_control_status(status, power=True)
                expected.append(status)
            elif message["cmd"] in COMMANDS and message["session_id"] != 0:
                expected.append(
                    CommandAcknowledgement(message["cmd"], message["session_id"])
                )
    assert [
        message
        for message in received
        if not isinstance(message, (StatusEvent, UnrecognisedEvent))
    ] == expected
    assert not decoder.has_partial and not pending


@pytest.mark.parametrize("sid", [0, -1, 65536, True, 1.0, "1"])
def test_production_rejects_invalid_session_id(sid: Any) -> None:
    with pytest.raises(ProtocolError):
        build_request(278, sid, {})


@pytest.mark.parametrize(
    "command,arguments",
    [
        (258, {"volume": -1}),
        (258, {"volume": 199}),
        (258, {"volume": 1.0}),
        (258, {"volume": True}),
        (256, {"is_on": 2}),
        (256, {"is_on": True}),
        (262, {"input_type": 4}),
        (264, {"output_type": 7}),
        *((260, {"is_mute": value}) for value in (True, False, -1, 2, 1.0, "1", None)),
        (260, {}),
        (260, {"is_mute": 1, "volume": 151}),
        (278, []),
        (278, {"is_mute": 1}),
    ],
)
def test_production_rejects_unsupported_request_schema(
    command: int, arguments: Any
) -> None:
    with pytest.raises(ProtocolError):
        build_request(command, 1, arguments)


def test_production_verifies_recorded_mute_transitions() -> None:
    session = SESSIONS["mute"]
    for index, value in enumerate((1, 1, 0, 0), 1):
        phase = f"mute_{index}"
        before = DeviceStatus(status(session, phase + "_before"))
        after = DeviceStatus(status(session, phase + "_immediate"))
        verify_control(before, after, 260, value)
        with pytest.raises(ProtocolError, match="volume"):
            verify_control(
                before, DeviceStatus({**after.raw, "volume": 198}), 260, value
            )
