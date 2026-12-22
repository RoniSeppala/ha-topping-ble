"""Verify official-app routing acknowledgements and direct BLE evidence."""

import json
import struct
import zlib
from pathlib import Path
from typing import Any

import pytest

from custom_components.topping_ble.protocol import (
    INPUT_NAMES,
    OUTPUT_NAMES,
    CommandAcknowledgement,
    DeviceStatus,
    PersistentDecoder,
    StatusEvent,
    UnrecognisedEvent,
    build_request,
    verify_control,
)

CAPTURE: dict[str, Any] = json.loads(
    (Path(__file__).parent / "fixtures/dx5_ii_routing_capture.json").read_bytes()
)


def decode_frame(hex_value: str) -> dict[str, Any]:
    """Independently decode a complete captured request or acknowledgement."""
    raw = bytes.fromhex(hex_value)
    assert struct.unpack_from(">2sHH", raw) == (b"\x5e\xc7", 65534, len(raw) - 6)
    assert zlib.crc32(raw[6:-4]) == int.from_bytes(raw[-4:], "big")
    message: dict[str, Any] = json.loads(zlib.decompress(raw[6:-4], wbits=-15))
    return message


def test_official_application_routes_and_acknowledgements() -> None:
    messages = CAPTURE["app_capture"]["messages"]
    requests = {
        message["session_id"]: message
        for message in messages
        if message["direction"] == "request" and message["cmd"] in (262, 264)
    }
    assert {request["cmd"] for request in requests.values()} == {262, 264}
    for session, request in requests.items():
        actual = decode_frame(request["frames"][0])
        assert actual["data"] == request["data"]
        assert actual["session_id"] == session
        assert actual["type"] == 0
        ack = next(
            message
            for message in messages
            if message["session_id"] == session and message["direction"] == "response"
        )
        assert decode_frame(ack["frames"][0])["data"] == ack["data"]
        assert ack["data"] == {**request["data"], "volume": 162, "step": 0}
        decoder = PersistentDecoder()
        assert decoder.feed_messages(
            bytes.fromhex(ack["frames"][0]),
            command=request["cmd"],
            session_id=session,
            arguments=request["data"],
            strict=True,
        ) == [CommandAcknowledgement(request["cmd"], session, 162, 0)]


def test_direct_routing_observations() -> None:
    for label, command, value in (
        ("lo-bal", 264, 6),
        ("hpa-bal", 264, 4),
        ("opt", 262, 1),
        ("usb", 262, 0),
    ):
        capture = CAPTURE["direct_routing"][label]
        request = decode_frame(capture["request_hex"])
        assert request["cmd"] == command
        assert request["data"] == {
            "input_type" if command == 262 else "output_type": value
        }
        assert request["session_id"] == 2
        assert (
            build_request(command, 2, request["data"]).hex() == capture["request_hex"]
        )
        assert capture["ack_error"] == 0 and capture["ack_empty_errmsg"]
        assert capture["ack_data"] == {**request["data"], "volume": 164, "step": 0}
        before, after = DeviceStatus(capture["before"]), DeviceStatus(capture["after"])
        assert before.raw["volume"] == after.raw["volume"] == 164
        assert before.raw["volume_memory_mode"] == after.raw["volume_memory_mode"] == 2
        verify_control(before, after, command, value)


def test_direct_muted_routing_retains_mute() -> None:
    for label, command, value in (("hpa-bal", 264, 4), ("opt", 262, 1)):
        capture = CAPTURE["muted_direct_routing"][label]
        before, after = DeviceStatus(capture["before"]), DeviceStatus(capture["after"])
        request = decode_frame(capture["request_hex"])
        assert (
            build_request(command, 2, request["data"]).hex() == capture["request_hex"]
        )
        assert before.raw["is_mute"] == after.raw["is_mute"] == 1
        assert capture["ack_data"]["volume"] == before.raw["volume"] == 164
        verify_control(before, after, command, value)


def test_volume_step_and_unmute_evidence() -> None:
    messages = CAPTURE["app_capture"]["messages"]
    assert any(
        message["direction"] == "request"
        and message["cmd"] == 258
        and message["data"] == {"volume": 82}
        for message in messages
    )
    assert any(
        message["cmd"] == 260
        and message["session_id"] == 0
        and message["data"] == {"is_mute": False}
        for message in messages
    )


def test_expanded_app_capture_and_enabled_masks() -> None:
    messages = CAPTURE["expanded_app_capture"]["messages"]
    requests = [message for message in messages if message["direction"] == "request"]
    assert {m["data"]["input_type"] for m in requests if m["cmd"] == 262} == set(
        INPUT_NAMES
    )
    assert {m["data"]["output_type"] for m in requests if m["cmd"] == 264} == set(
        OUTPUT_NAMES
    )
    assert INPUT_NAMES == {0: "USB", 1: "OPT", 2: "COAX", 3: "BT"}
    assert OUTPUT_NAMES == {
        0: "ALL",
        1: "HPA ALL",
        2: "LO ALL",
        3: "HPA SE",
        4: "HPA BAL",
        5: "LO SE",
        6: "LO BAL",
    }
    values = {m["data"]["volume"] for m in requests if m["cmd"] == 258}
    assert {0, 5, 30, 70, 99, 102, 128, 198} <= values
    assert any(
        m["cmd"] == 278
        and m["direction"] == "response"
        and m["data"]["input_options"] == 15
        and m["data"]["output_options"] == 127
        for m in messages
    )
    for request in requests:
        if request["cmd"] not in (256, 258, 262, 264):
            continue
        assert decode_frame(request["frames"][0])["data"] == request["data"]
        ack = next(
            m
            for m in messages
            if m["direction"] == "response"
            and m["session_id"] == request["session_id"]
            and m["cmd"] == request["cmd"]
        )
        assert decode_frame(ack["frames"][0])["data"] == ack["data"]
        assert {k: ack["data"][k] for k in request["data"]} == request["data"]
        if request["cmd"] in (262, 264):
            assert set(ack["data"]) == set(request["data"]) | {"volume", "step"}
            assert ack["data"]["volume"] in (0, 164)


def test_observed_front_panel_setting_events_reconcile() -> None:
    observation = CAPTURE["front_panel_observations"]
    assert observation["window_confirmed"]
    assert observation["before"] == observation["after"]
    fields = {288: "mode", 370: "step", 376: "volume_memory_mode"}
    observed_commands = set()
    for event in observation["events"]:
        command = event["command"]
        if command not in fields:
            continue
        observed_commands.add(command)
        # Reconstruct a synthetic envelope from the independently recorded metadata.
        data = event["data"]
        payload = json.dumps(
            {
                "cmd": command,
                "type": 1,
                "session_id": 0,
                "errcode": 0,
                "errmsg": "",
                "data": data,
            }
        ).encode()
        compressed = zlib.compress(payload, wbits=-15)
        frame = struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        frame += compressed + zlib.crc32(compressed).to_bytes(4, "big")
        assert PersistentDecoder().feed_messages(frame) == [
            StatusEvent(fields[command], data[fields[command]], reconcile=True)
        ]
    assert observed_commands == set(fields)


@pytest.mark.parametrize(
    ("capture", "index"),
    [
        ("app_capture", 22),
        ("app_capture", 27),
        ("expanded_app_capture", 83),
        ("expanded_app_capture", 88),
    ],
)
def test_unsolicited_status_is_reported_without_its_contents(
    capture: str, index: int
) -> None:
    unsolicited, reply = CAPTURE[capture]["messages"][index : index + 2]
    assert (unsolicited["cmd"], unsolicited["session_id"]) == (278, 0)
    assert reply["cmd"] == 278 and reply["session_id"] != 0
    wire = bytes.fromhex("".join(unsolicited["frames"]))
    decoder = PersistentDecoder()
    assert decoder.feed_messages(wire, session_id=reply["session_id"]) == [
        UnrecognisedEvent(278)
    ]
    # The stream stays usable, so the correlated reply still completes the request.
    (status,) = decoder.feed_messages(
        bytes.fromhex("".join(reply["frames"])), session_id=reply["session_id"]
    )
    assert isinstance(status, DeviceStatus)
    assert status.raw == reply["data"] == unsolicited["data"]
    # While a setter awaits its acknowledgement it remains an event, never an answer.
    assert PersistentDecoder().feed_messages(
        wire, session_id=7, command=260, arguments={"is_mute": 1}, strict=True
    ) == [UnrecognisedEvent(278)]
