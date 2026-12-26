"""Check the level frames, the answer that keeps them coming, and who gets them."""

import asyncio
import functools
import json
import struct
import zlib
from collections.abc import Callable, Coroutine
from typing import Any
from unittest.mock import patch

import pytest

from custom_components.topping_control import input_level
from custom_components.topping_control.input_level import (
    BAND_HZ,
    InputLevelHub,
    LevelEvent,
)
from custom_components.topping_control.protocol import (
    InputLevel,
    KeepAlive,
    PersistentDecoder,
    StatusEvent,
    build_keepalive_answer,
)
from tests.unit.test_peq_edit_evidence import EVIDENCE, decode_frame, levels

WAITING = {"state": "waiting", "reason": None}


def in_loop[**P](
    test: Callable[P, Coroutine[Any, Any, None]],
) -> Callable[P, None]:
    """Run a test in an event loop, which this environment has no plugin for."""

    @functools.wraps(test)
    def run(*args: P.args, **kwargs: P.kwargs) -> None:
        asyncio.run(test(*args, **kwargs))

    return run


def meter(body: bytes) -> bytes:
    """Frame a recorded body, whose checksum the fixture leaves out."""
    checksum = zlib.crc32(body).to_bytes(4, "big")
    return struct.pack(">2sHH", b"\x5e\xc7", 0xFFFD, 50) + body + checksum


def question(session_id: int, sequence: int) -> bytes:
    message = {
        "cmd": 413,
        "type": 0,
        "session_id": session_id,
        "errcode": 0,
        "errmsg": "",
        "data": {"seq": sequence},
    }
    compressed = zlib.compress(json.dumps(message).encode(), wbits=-15)
    return (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )


def test_every_recorded_frame_is_read() -> None:
    decoder = PersistentDecoder()
    decoder.live = True
    for record in EVIDENCE["meter"]:
        (left, right), bands, _ = levels(record["signal"])
        frame = meter(bytes.fromhex(record["body"]))
        assert decoder.feed_messages(frame) == [InputLevel(left, right, tuple(bands))]


def test_nothing_is_handed_on_unless_somebody_wants_it() -> None:
    decoder = PersistentDecoder()
    frame = meter(bytes.fromhex(EVIDENCE["meter"][1]["body"]))
    assert decoder.feed_messages(frame + question(1, 2)) == []


def test_unexpected_frames_are_skipped_and_values_limited() -> None:
    decoder = PersistentDecoder()
    decoder.live = True
    body = bytearray.fromhex(EVIDENCE["meter"][1]["body"])
    other = bytes(body[:1]) + b"\x09" + bytes(body[2:])
    assert decoder.feed_messages(meter(other)) == []
    struct.pack_into("<2h30b", body, 8, -32768, 32767, *[127, -128] * 15)
    assert decoder.feed_messages(meter(bytes(body))) == [
        InputLevel(-60, 0, (0, -60) * 15)
    ]


def test_levels_do_not_disturb_other_messages() -> None:
    decoder = PersistentDecoder()
    decoder.live = True
    event = {
        "cmd": 258,
        "type": 1,
        "session_id": 0,
        "errcode": 0,
        "errmsg": "",
        "data": {"volume": 151},
    }
    compressed = zlib.compress(json.dumps(event).encode(), wbits=-15)
    status = (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )
    frame = meter(bytes.fromhex(EVIDENCE["meter"][0]["body"]))
    received = [
        message
        for byte in frame + status + question(700, 5) + frame
        for message in decoder.feed_messages(bytes([byte]))
    ]
    level = InputLevel(-60, -60, (-60,) * 30)
    assert received == [level, StatusEvent("volume", 151), KeepAlive(700, 5), level]


def test_the_answer_repeats_the_question_with_type_1() -> None:
    # The device numbers these messages itself, also above the limit for requests.
    for session_id, sequence in ((1, 0), (70_000, 123_456)):
        asked = decode_frame(question(session_id, sequence).hex())
        answer = build_keepalive_answer(KeepAlive(session_id, sequence))
        assert decode_frame(answer.hex()) == {**asked, "type": 1}


def test_the_bands_are_those_of_the_measurement() -> None:
    assert list(BAND_HZ) == EVIDENCE["band_hz"]


class Device:
    """What the hub asks about the device."""

    def __init__(self) -> None:
        self.reason: str | None = None
        self.permitted = True
        self.hub = InputLevelHub(lambda: self.reason, lambda: self.permitted)


LEVEL = InputLevel(-40, -60, (-60,) * 30)
RUNNING: dict[str, Any] = {
    "state": "running",
    "left": -40,
    "right": -60,
    "bands": [-60] * 30,
    "frequencies": list(BAND_HZ),
}


def unavailable(reason: str) -> dict[str, str]:
    return {"state": "unavailable", "reason": reason}


@in_loop
async def test_the_state_follows_the_device() -> None:
    device = Device()
    events: list[LevelEvent] = []
    assert not device.hub.wanted
    device.hub.receive(LEVEL)
    leave = device.hub.subscribe(events.append)
    assert events == [WAITING]
    assert device.hub.wanted and device.hub.answers
    device.hub.receive(LEVEL)
    device.hub.receive(LEVEL)
    assert events[1:] == [RUNNING] * 2
    for reason in ("standby", "no_connection"):
        events.clear()
        device.reason = reason
        device.hub.refresh()
        device.hub.refresh()
        assert events == [unavailable(reason)] and not device.hub.answers
        # A late frame does not hide the reason.
        device.hub.receive(LEVEL)
        assert len(events) == 1
        device.reason = None
        device.hub.refresh()
        device.hub.refresh()
        assert events[1:] == [WAITING]
    leave()
    assert not device.hub.wanted and not device.hub.answers
    assert device.hub._timer is None


@in_loop
async def test_only_tested_firmware_is_answered() -> None:
    device = Device()
    device.permitted = False
    device.hub.subscribe(lambda event: None)()
    leave = device.hub.subscribe(lambda event: None)
    assert device.hub.wanted and not device.hub.answers
    leave()


@pytest.mark.parametrize("frames", [0, 1])
@in_loop
async def test_no_data(frames: int) -> None:
    device = Device()
    events: list[LevelEvent] = []
    with patch.object(input_level, "NO_DATA_TIMEOUT", 0.02):
        leave = device.hub.subscribe(events.append)
        for _ in range(frames):
            device.hub.receive(LEVEL)
        await asyncio.sleep(0.05)
        assert events[-1] == unavailable("no_data")
        # The device is still answered, and the state stays until a frame arrives.
        assert device.hub.answers
        device.hub.refresh()
        assert events[-1] == unavailable("no_data")
        second: list[LevelEvent] = []
        leave_second = device.hub.subscribe(second.append)
        assert second == [unavailable("no_data")]
        device.hub.receive(LEVEL)
        assert events[-1] == second[-1] == RUNNING
        leave()
        leave_second()
        count = len(events)
        await asyncio.sleep(0.05)
        assert len(events) == count


@in_loop
async def test_a_new_start_waits_again() -> None:
    device = Device()
    events: list[LevelEvent] = []
    leave = device.hub.subscribe(events.append)
    device.hub.receive(LEVEL)
    leave()
    device.hub.subscribe(events.append)()
    assert events[-1] == WAITING
