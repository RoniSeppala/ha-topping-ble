"""Check the PEQ message, its possible boost and what depends on the slot."""

import cmath
import json
import math
import random
import struct
import zlib
from pathlib import Path
from typing import Any

import pytest

from custom_components.topping_ble.control import (
    LIMIT_KEYS,
    depends_on_peq,
    recalls_peq,
)
from custom_components.topping_ble.peq import PeqTracker, parse_peq
from custom_components.topping_ble.protocol import (
    DeviceStatus,
    PeqReply,
    PersistentDecoder,
    ProtocolError,
    UnrecognisedEvent,
    answers_peq,
    build_request,
)

STATUS: dict[str, Any] = json.loads(
    (Path(__file__).parent / "fixtures/dx5_ii_status_wire.json").read_bytes()
)["data"]
# -75.5 dB on HPA BAL with low gain.
QUIET = {
    "is_on": 1,
    "is_mute": 0,
    "volume": 151,
    "input_type": 0,
    "output_type": 4,
    "headphone_gain": 0,
    "step": 0,
    "mode": 0,
    "balance": 0,
    "remote_mute": 0,
    "volume_memory_mode": 2,
    "peq_memory_mode": 2,
}
# Shown as -4 dB by the official app; see docs/control-protocol.md.
MINUS_4_DB = 21171403
UNITY = 33554432
PEAKING, LOW_SHELF, HIGH_SHELF = 1, 4, 5
type Filter = tuple[int, int, int, int]


def supported(**changes: object) -> DeviceStatus:
    return DeviceStatus({**STATUS, **QUIET, **changes})


def peq(
    slot: int = 1,
    left: tuple[Filter, ...] = (),
    right: tuple[Filter, ...] = (),
    gain: int = UNITY,
) -> dict[str, Any]:
    """Build a message from filters of type, tenths of dB, Hz and Q times 10,000."""

    def channel(filters: tuple[Filter, ...]) -> list[dict[str, int]]:
        padded = (*filters, *[(PEAKING, 0, 1000, 7071)] * (10 - len(filters)))
        return [
            {"enable": 1, "type": t, "gain": g, "frequency": f, "q_val": q}
            for t, g, f, q in padded
        ]

    return {
        "names": ["Private preset"] * 7,
        "peq": {
            "index": slot - 1,
            "channel": 0,
            "name": "Private preset",
            "gain": {
                "left": {"enable": 1, "gain": gain},
                "right": {"enable": 1, "gain": gain},
            },
            "filters": {"left": channel(left), "right": channel(right)},
        },
    }


def frame(data: object, *, session_id: int, **envelope: object) -> bytes:
    message = {
        "cmd": 334,
        "type": 1,
        "session_id": session_id,
        "errcode": 0,
        "errmsg": "",
        "data": data,
        **envelope,
    }
    compressed = zlib.compress(json.dumps(message).encode(), wbits=-15)
    return (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )


def test_units_match_the_app() -> None:
    data = peq(3, left=((LOW_SHELF, 65, 105, 7100),), gain=MINUS_4_DB)
    data["peq"]["filters"]["left"][1] |= {"enable": 0, "type": HIGH_SHELF, "gain": -55}
    state = parse_peq(data)
    assert state is not None
    assert state.slot == 3
    assert state.left.gain_db == pytest.approx(-4, abs=0.001)
    first, second = state.left.filters[:2]
    assert (first.enabled, first.type, first.gain_db) == (True, LOW_SHELF, 6.5)
    assert (first.frequency_hz, first.q) == (105, 0.71)
    assert (second.enabled, second.type, second.gain_db) == (False, HIGH_SHELF, -5.5)
    assert "Private" not in repr(state)


@pytest.mark.parametrize(
    "left,right,gain,boost",
    [
        ((), (), UNITY, 0),
        ((), (), 2 * UNITY, 6.02),
        ((), (), 0, 0),
        # Cuts do not compensate for a boost at another frequency.
        (((PEAKING, 60, 100, 10000), (PEAKING, -90, 5000, 10000)), (), UNITY, 6),
        # An attenuation applies to every frequency.
        (((PEAKING, 60, 100, 10000), (PEAKING, 30, 200, 10000)), (), MINUS_4_DB, 5),
        (((PEAKING, 30, 100, 10000),), (), MINUS_4_DB, 0),
        # The louder channel counts.
        (((PEAKING, 10, 100, 10000),), ((PEAKING, 25, 100, 10000),), UNITY, 2.5),
        # A shelf rises above its own gain from a Q of 0.71, even when it cuts.
        (((LOW_SHELF, 40, 100, 14142),), (), UNITY, 4 + 6.02),
        (((HIGH_SHELF, -40, 100, 14142),), (), UNITY, 6.02),
        (((9, -40, 100, 10000),), (), UNITY, None),
    ],
)
def test_possible_boost(
    left: tuple[Filter, ...],
    right: tuple[Filter, ...],
    gain: int,
    boost: float | None,
) -> None:
    state = parse_peq(peq(1, left, right, gain))
    assert state is not None
    if boost is None:
        assert state.boost is None
    else:
        assert state.boost == pytest.approx(boost, abs=0.01)


def test_disabled_filters_and_attenuation_do_not_count() -> None:
    data = peq(1, ((PEAKING, 60, 100, 10000), (9, 60, 100, 10000)), gain=MINUS_4_DB)
    data["peq"]["filters"]["left"][1]["enable"] = 0
    state = parse_peq(data)
    assert state is not None and state.boost == pytest.approx(2, abs=0.01)
    # An attenuation that may not be active is not relied on, unlike a boost.
    data["peq"]["gain"]["left"]["enable"] = 0
    state = parse_peq(data)
    assert state is not None and state.boost == pytest.approx(6)
    data["peq"]["gain"]["left"]["gain"] = 2 * UNITY
    state = parse_peq(data)
    assert state is not None and state.boost == pytest.approx(12.02, abs=0.01)


def response(filters: tuple[Filter, ...], frequency: float, rate: float) -> float:
    """Return the combined level in dB of common (RBJ cookbook) filters."""
    z = cmath.exp(-2j * math.pi * frequency / rate)
    total = 1 + 0j
    for kind, gain, centre, quality in filters:
        a = 10 ** (gain / 400)
        w = 2 * math.pi * centre / rate
        cos, alpha = math.cos(w), math.sin(w) / (2 * quality / 10_000)
        if kind == PEAKING:
            b = (1 + alpha * a, -2 * cos, 1 - alpha * a)
            c = (1 + alpha / a, -2 * cos, 1 - alpha / a)
        else:
            sign = 1 if kind == LOW_SHELF else -1
            root = 2 * math.sqrt(a) * alpha
            plus, minus = a + 1, a - 1
            b = (
                a * (plus - sign * minus * cos + root),
                sign * 2 * a * (minus - sign * plus * cos),
                a * (plus - sign * minus * cos - root),
            )
            c = (
                plus + sign * minus * cos + root,
                -sign * 2 * (minus + sign * plus * cos),
                plus + sign * minus * cos - root,
            )
        total *= (b[0] + b[1] * z + b[2] * z * z) / (c[0] + c[1] * z + c[2] * z * z)
    return 20 * math.log10(abs(total))


def test_boost_is_an_upper_bound_of_the_filter_response() -> None:
    # The reference itself: a peak, a shelf plateau and the opposite band.
    peak = ((PEAKING, 60, 1000, 10000),)
    assert response(peak, 1000, 192_000) == pytest.approx(6)
    for kind, inside, outside in ((LOW_SHELF, 1, 90_000), (HIGH_SHELF, 90_000, 1)):
        shelf = ((kind, 60, 1000, 7071),)
        assert response(shelf, inside, 192_000) == pytest.approx(6, abs=0.01)
        assert response(shelf, outside, 192_000) == pytest.approx(0, abs=0.01)
    generator = random.Random(104)
    closest = math.inf
    for _ in range(150):
        filters = tuple(
            (
                generator.choice((PEAKING, LOW_SHELF, HIGH_SHELF)),
                generator.randint(-120, 120),
                generator.randint(20, 20_000),
                generator.randint(1000, 100_000),
            )
            for _ in range(generator.randint(1, 4))
        )
        state = parse_peq(peq(1, filters))
        assert state is not None and state.boost is not None
        points = [10 ** (1 + step / 60) for step in range(220)]
        points += [centre for _, _, centre, _ in filters]
        level = max(response(filters, point, 192_000) for point in points)
        assert level <= state.boost + 0.01, filters
        closest = min(closest, state.boost - level)
    assert closest < 0.5


@pytest.mark.parametrize(
    "raw,shown",
    [
        ("Timeless II", "Timeless II"),
        ("Kopfhörer 低音 🎧", "Kopfhörer 低音 🎧"),
        ("", None),
        (" \t\r\n", None),
        ("\u200b\u202e\x00", None),
        ("  Two\n\tlines\u2028here ", "Two lines here"),
        ("a\x00b\x1b[31mc\x7f\x85d", "ab[31mc d"),
        # Marks, embeddings, overrides and isolates that change the direction.
        ("a\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202eb", "ab"),
        ("a\u2066\u2067\u2068\u2069b", "ab"),
        # Joiners, which Persian and combined emoji need between two characters.
        ("\u0645\u06cc\u200c\u062e\u0648", "\u0645\u06cc\u200c\u062e\u0648"),
        ("👩\u200d🚀", "👩\u200d🚀"),
        ("\u200da\u200c \u200d b\u200c", "a b"),
        ("a\u200c\u202e\u200d\u200cb", "a\u200cb"),
        ("\u200c\u200d", None),
        ("x" * 63 + "\u200dy", "x" * 63),
        # Half of a pair, which cannot be encoded.
        ("a\ud800b", "ab"),
        ("x" * 64, "x" * 64),
        ("x" * 100_000, "x" * 64),
        ("x" * 63 + " y", "x" * 63),
        ("\u202e" * 100 + "late", "late"),
    ],
)
def test_names_are_made_safe_to_show(raw: str, shown: str | None) -> None:
    data = peq(2)
    data["names"] = ["One", raw, "", "", "", "", "Seven"]
    data["peq"]["name"] = raw
    state = parse_peq(data)
    assert state is not None
    expected = {1: "One", 2: shown, 7: "Seven"}
    assert dict(state.names) == {slot: name for slot, name in expected.items() if name}
    for _, name in state.names:
        name.encode()


def test_names_need_the_active_profile_in_its_place() -> None:
    names = [f"Private {number}" for number in range(1, 8)]
    for slot in range(1, 8):
        data = peq(slot)
        data["names"] = names
        data["peq"]["name"] = names[slot - 1]
        state = parse_peq(data)
        assert state is not None and state.slot == slot
        assert state.names == tuple(enumerate(names, 1))
        assert "Private" not in repr(state)
        assert "Private" not in repr(PeqReply(state))
        assert "Private" not in repr(UnrecognisedEvent(334, state))
        # The same names in another order, for example if the list were reversed.
        data["names"] = [*names[1:], names[0]]
        state = parse_peq(data)
        assert state is not None and state.slot == slot and state.names == ()


@pytest.mark.parametrize("slot", [1, 7, 8, 10])
@pytest.mark.parametrize(
    "names,active",
    [
        (None, "Private"),
        ("Private", "P"),
        ({}, "Private"),
        ([], "Private"),
        (["Private"] * 6, "Private"),
        (["Private"] * 8, "Private"),
        (["Private"] * 7, "private"),
        (["Private"] * 7, "Private "),
        (["Private"] * 7, None),
        ([None] * 7, None),
        ([1] * 7, 1),
        ([["Private"]] * 7, ["Private"]),
    ],
)
def test_unreadable_names_keep_the_filters(
    slot: int, names: object, active: object
) -> None:
    data = peq(slot, ((PEAKING, 60, 100, 10000),))
    data["names"], data["peq"]["name"] = names, active
    state = parse_peq(data)
    assert state is not None and state.names == ()
    assert (state.slot, state.boost) == (slot, 6)
    del data["names"], data["peq"]["name"]
    assert parse_peq(data) == state


def test_one_unreadable_name_keeps_the_others() -> None:
    data = peq(1)
    data["names"] = ["One", None, 3, [], {}, True, "Seven"]
    data["peq"]["name"] = "One"
    state = parse_peq(data)
    assert state is not None and state.names == ((1, "One"), (7, "Seven"))


def malformed() -> list[object]:
    result: list[object] = [None, [], {}, {"peq": None}, {"peq": {"index": 1}}]
    changes: list[tuple[tuple[object, ...], object]] = [
        (("index",), 10),
        (("index",), -1),
        (("index",), True),
        (("index",), "1"),
        (("gain",), []),
        (("gain", "left"), None),
        (("gain", "right", "gain"), -1),
        (("gain", "right", "gain"), 1.5),
        (("gain", "left", "enable"), 2),
        (("filters",), None),
        (("filters", "right"), []),
        (("filters", "left", 9), None),
        (("filters", "left", 0, "q_val"), 0),
        (("filters", "left", 0, "gain"), 1001),
        (("filters", "left", 0, "frequency"), 0),
        (("filters", "left", 0, "type"), "1"),
        (("filters", "left", 0, "enable"), None),
    ]
    for path, value in changes:
        data = peq()
        target: Any = data["peq"]
        for key in path[:-1]:
            target = target[key]
        target[path[-1]] = value
        result.append(data)
    return result


@pytest.mark.parametrize("data", malformed())
def test_unexpected_content_is_not_interpreted(data: object) -> None:
    assert parse_peq(data) is None
    if not isinstance(data, dict):
        return
    # The message itself is valid, so the connection stays usable.
    assert PersistentDecoder().feed_messages(
        frame(data, session_id=4), session_id=4, command=334
    ) == [PeqReply(None)]


def test_query_and_messages() -> None:
    request = build_request(334, 7, {})
    assert json.loads(zlib.decompress(request[6:-4], wbits=-15)) == {
        "cmd": 334,
        "type": 0,
        "session_id": 7,
        "errcode": 0,
        "errmsg": "",
        "data": {},
    }
    with pytest.raises(ProtocolError):
        build_request(334, 7, {"peq_index": 1})
    state = parse_peq(peq(2))
    assert state is not None
    decoder = PersistentDecoder()
    reply = frame(peq(2), session_id=7)
    assert decoder.feed_messages(reply[:40], session_id=7, command=334) == []
    assert decoder.feed_messages(reply[40:], session_id=7, command=334) == [
        PeqReply(state)
    ]
    # An event during the query is no answer to it.
    for command in (278, 334):
        assert PersistentDecoder().feed_messages(
            frame(peq(2), session_id=0), session_id=7, command=command
        ) == [UnrecognisedEvent(334, state)]


@pytest.mark.parametrize(
    "envelope", [{"session_id": 8}, {"errcode": 1}, {"errmsg": "failed"}]
)
def test_uncorrelated_or_failed_reply_is_rejected(envelope: dict[str, Any]) -> None:
    reply = frame(peq(), **{"session_id": 7, **envelope})
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(reply, session_id=7, command=334)


def test_only_queried_awake_on_known_firmware() -> None:
    assert answers_peq(supported())
    assert answers_peq(supported(is_mute=1, language=99))
    for change in ({"is_on": 0}, {"mcu_version": 612}, {"bt_version": 261}):
        assert not answers_peq(supported(**change))
    missing = dict(supported().raw)
    del missing["xmos_version"]
    assert not answers_peq(DeviceStatus(missing))


def tracker(boost: int = 60, slot: int = 1) -> PeqTracker:
    result = PeqTracker(lambda: None)
    result.accept(parse_peq(peq(slot, ((PEAKING, boost, 100, 10000),))))
    return result


def test_tracker_follows_the_slot() -> None:
    changes: list[int] = []
    known = PeqTracker(lambda: changes.append(1))
    assert known.stale and known.shown is None
    first = parse_peq(peq(1, ((PEAKING, 60, 100, 10000),)))
    known.failed()
    known.accept(first)
    assert (known.stale, known.failures, len(changes)) == (False, 0, 1)
    assert known.shown is first
    known.report("peq_index", 1)
    assert not known.stale
    # A reported slot without its filters is not shown.
    known.report("peq_index", 2)
    assert known.stale and known.shown is None
    known.accept(first)
    known.forget_slot()
    assert known.stale and known.shown is None
    known.accept(first)
    known.accept(None)
    assert known.shown is None and "peq_index" not in known.reported


LIMIT = {**dict.fromkeys(LIMIT_KEYS, 140)}


def test_only_the_peq_range_needs_the_slot() -> None:
    assert depends_on_peq(409)
    for command in (256, 258, 260, 262, 264, 302, 330, 336, 354, 358, 364, 370, 378):
        assert not depends_on_peq(command)


def test_commands_that_recall_a_slot() -> None:
    follow = {0: "input", 1: "output", 2: None}
    for memory, route in follow.items():
        status = supported(
            peq_memory_mode=memory, remote_a_key_function=0, remote_b_key_function=1
        )
        for command in (302, 304, 378):
            assert recalls_peq(status, command)
        for command, needed in (
            (262, "input"),
            (384, "input"),
            (264, "output"),
            (386, "output"),
        ):
            assert recalls_peq(status, command) is (route == needed)
        for command in (258, 260, 330, 336, 376):
            assert not recalls_peq(status, command)
    for function in range(15):
        status = supported(peq_memory_mode=2, remote_a_key_function=function)
        assert recalls_peq(status, 384) is (function == 6)


def test_a_reply_overtaken_by_an_event_is_ignored() -> None:
    first, second = parse_peq(peq(1)), parse_peq(peq(2))
    known = PeqTracker(lambda: None)
    known.query()
    known.report("peq_index", 2)
    known.answer(first)
    assert known.stale and known.reported == {"peq_index": 2} and known.state is None
    # The filters of the new slot arrive before the older reply.
    known.query()
    known.report("peq_index", 2)
    known.accept(second)
    known.answer(first)
    assert known.shown is second and not known.stale
    known.query()
    known.answer(first)
    assert known.shown is first
    known.failed()
    assert known.shown is None and known.stale and known.failures == 1


def test_filters_sent_by_the_device_need_a_matching_slot() -> None:
    first, second = parse_peq(peq(1)), parse_peq(peq(2))
    known = PeqTracker(lambda: None)
    # Without a known slot they are shown, and still confirmed by a query.
    known.notice(first)
    assert known.shown is first and known.stale
    known.accept(first)
    assert not known.stale and known.shown is not None
    # They may be older than the reported slot, so they do not replace it.
    known.report("peq_index", 2)
    known.notice(first)
    assert known.reported == {"peq_index": 2} and known.stale
    known.notice(second)
    assert not known.stale and known.shown is second
    known.notice(None)
    assert known.shown is None
