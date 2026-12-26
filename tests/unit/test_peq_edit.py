"""Check the changes of PEQ filters and the preamp against the captured ones."""

import json
import math
from collections.abc import Callable, Mapping
from dataclasses import replace
from typing import Any

import pytest

from custom_components.topping_control.control import depends_on_peq, validate_policy
from custom_components.topping_control.peq import (
    PeqChannel,
    PeqState,
    Profile,
    parse_peq,
)
from custom_components.topping_control.peq_edit import (
    CHANNELS,
    TYPES,
    PeqEdit,
    edit_requests,
    filter_edit,
    maximum_boost,
    preamp_edit,
    project_edit,
    validate_edit,
)
from custom_components.topping_control.protocol import (
    CommandAcknowledgement,
    PersistentDecoder,
    ProtocolError,
    build_request,
)
from tests.unit.test_peq import supported
from tests.unit.test_peq_edit_evidence import EVIDENCE, decode_frame

LEFT, RIGHT, BOTH = 0, 1, 2
PEAKING, LOW_PASS, HIGH_PASS, LOW_SHELF, HIGH_SHELF = 1, 2, 3, 4, 5
FILTER = {
    "peq_index": 1,
    "fir_index": 4,
    "l_or_r": 2,
    "enable": 1,
    "type": 1,
    "frequency": 500,
    "gain": -30,
    "q_val": 10_000,
}
PREAMP = {"peq_index": 1, "l_or_r": 2, "enable": 1, "gain": 2**25}
LIMIT = {"max_volume_hpa_bal": 100}
type Item = tuple[int, float, float]


def linear(decibels: float) -> int:
    """Return the gain on the wire; see docs/control-protocol.md."""
    return round(2**25 * 10 ** (decibels / 20))


def message(
    *filters: Item, preamp: float = 0, on: bool = True, channel: int = 2
) -> dict[str, Any]:
    """Build a slot from filters of type, dB and Q. The others are off."""
    items = [
        {
            "enable": 1,
            "type": kind,
            "gain": round(gain * 10),
            "frequency": 1000,
            "q_val": round(q * 10_000),
        }
        for kind, gain, q in filters
    ]
    off = {"enable": 0, "type": 1, "gain": 0, "frequency": 1000, "q_val": 10_000}
    side = [*items, *[off] * (10 - len(items))]
    gain = {"enable": int(on), "gain": linear(preamp)}
    # Both channels are separate objects.
    result: dict[str, Any] = json.loads(
        json.dumps(
            {
                "names": [f"Profile {number}" for number in range(1, 9)],
                "peq": {
                    "index": 0,
                    "channel": channel,
                    "name": "Profile 1",
                    "gain": {"left": gain, "right": gain},
                    "filters": {"left": side, "right": side},
                },
            }
        )
    )
    return result


def slot(*filters: Item, preamp: float = 0, on: bool = True) -> PeqState:
    state = parse_peq(message(*filters, preamp=preamp, on=on))
    assert state is not None
    return state


def refused(call: Callable[[], object]) -> str:
    """Return the key of the error."""
    with pytest.raises(ProtocolError) as error:
        call()
    assert error.value.reason == "policy_rejected"
    assert error.value.message is not None
    return error.value.message.key


def test_captured_requests_are_encoded_and_their_replies_accepted() -> None:
    checked: dict[int, int] = {}
    for record in EVIDENCE["app_edits"]:
        # 340 renames a slot, which the integration does not do. 336 is the switch.
        if record["cmd"] not in (326, 328, 330, 342):
            continue
        checked[record["cmd"]] = checked.get(record["cmd"], 0) + 1
        captured = decode_frame(record["request"])
        # The app also uses session identifiers above the encoder's own limit.
        encoded = decode_frame(build_request(record["cmd"], 1, record["data"]).hex())
        assert encoded == {**captured, "session_id": 1}
        assert list(encoded["data"]) == list(captured["data"])
        assert PersistentDecoder().feed_messages(
            bytes.fromhex(record["reply"]),
            session_id=captured["session_id"],
            command=record["cmd"],
            arguments=record["data"],
            strict=True,
        ) == [CommandAcknowledgement(record["cmd"], captured["session_id"])]
    assert checked == {326: 25, 328: 5, 330: 1, 342: 3}


@pytest.mark.parametrize("command", [326, 328])
def test_an_edit_reply_with_content_is_not_an_acknowledgement(command: int) -> None:
    record = next(x for x in EVIDENCE["app_edits"] if x["cmd"] == 342)
    session = decode_frame(record["reply"])["session_id"]
    data = FILTER if command == 326 else PREAMP
    with pytest.raises(ProtocolError):
        PersistentDecoder().feed_messages(
            bytes.fromhex(record["reply"]),
            session_id=session,
            command=command,
            arguments=data,
            strict=True,
        )


@pytest.mark.parametrize(
    ("command", "data", "field", "low", "high"),
    [
        (326, FILTER, "peq_index", 0, 9),
        (326, FILTER, "fir_index", 0, 9),
        (326, FILTER, "l_or_r", 0, 2),
        (326, FILTER, "enable", 0, 1),
        (326, FILTER, "type", 1, 5),
        (326, FILTER, "frequency", 20, 20_000),
        (326, FILTER, "gain", -120, 120),
        (326, FILTER, "q_val", 1_000, 150_000),
        (328, PREAMP, "peq_index", 0, 9),
        (328, PREAMP, "l_or_r", 0, 2),
        (328, PREAMP, "enable", 0, 1),
        # The numbers of the app differ by up to 24 from the exact ones.
        (328, PREAMP, "gain", linear(-12) - 24, linear(12) + 24),
        (342, {"channel": 2}, "channel", 0, 2),
    ],
)
def test_only_complete_edits_within_the_ranges_are_encoded(
    command: int, data: dict[str, int], field: str, low: int, high: int
) -> None:
    for value in (low, high):
        build_request(command, 1, {**data, field: value})
    for wrong in (low - 1, high + 1, True, float(low), str(low), None):
        with pytest.raises(ProtocolError):
            build_request(command, 1, {**data, field: wrong})
    with pytest.raises(ProtocolError):
        build_request(command, 1, {**data, "more": 1})
    with pytest.raises(ProtocolError):
        build_request(command, 1, {k: v for k, v in data.items() if k != field})
    if len(data) > 1:
        with pytest.raises(ProtocolError):
            build_request(command, 1, dict(reversed(data.items())))


def test_the_longest_edit_fits_into_one_frame() -> None:
    longest = {**FILTER, "peq_index": 9, "frequency": 19_999, "gain": -119}
    frame = build_request(326, 65_535, {**longest, "q_val": 149_999})
    assert len(frame) - 6 <= 255


def test_the_preamp_matches_the_app() -> None:
    sent = [x["data"]["gain"] for x in EVIDENCE["app_edits"] if x["cmd"] == 328]
    for decibels, app in zip((-12, 12, -2.5, -2, -2), sent, strict=True):
        ((_, data),) = edit_requests(
            slot(),
            expected := project_edit(
                slot(), edit := preamp_edit(1, BOTH, gain=decibels)
            ),
            edit,
        )
        assert abs(data["gain"] - app) <= 24
        assert expected.left.gain == data["gain"]


def test_the_recorded_slot_is_read_completely() -> None:
    state = parse_peq(EVIDENCE["slot"])
    assert state is not None
    assert (state.slot, state.slots, state.together) == (8, 8, True)
    assert dict(state.names)[8] == "TestB" and len(state.names) == 8


def test_a_deleted_slot_is_not_offered_any_more() -> None:
    middle, last = EVIDENCE["deleted"]
    for record, slots in ((middle, (9, 8)), (last, (8, 7))):
        for moment, count in zip(("before", "after"), slots, strict=True):
            content = message()
            content["names"] = record[moment]["names"]
            index = min(record[moment]["index"], count - 1)
            content["peq"] |= {"index": index, "name": content["names"][index]}
            state = parse_peq(content)
            assert state is not None and state.slots == count
    assert middle["after"]["index"] == middle["before"]["index"] - 1


@pytest.mark.parametrize("count", range(1, 11))
def test_every_number_of_slots(count: int) -> None:
    content = message()
    content["names"] = ["Profile 1", *[""] * (count - 1)]
    state = parse_peq(content)
    # A slot without a readable name counts too.
    assert state is not None and state.slots == count
    assert state.names == ((1, "Profile 1"),)
    options = {**LIMIT}
    for number in range(1, 11):

        def select(number: int = number) -> None:
            validate_policy(supported(), 330, number, options, peq_slots=count)

        if number <= count:
            select()
        else:
            assert refused(select) == "peq_slot_missing"


def test_unknown_slots_are_the_first_seven() -> None:
    validate_policy(supported(), 330, 7, LIMIT)
    assert (
        refused(lambda: validate_policy(supported(), 330, 8, LIMIT))
        == "peq_slot_missing"
    )


@pytest.mark.parametrize(
    ("channel", "together"),
    [(2, True), (0, False), (1, False), (3, None), (True, None), ("2", None)],
)
def test_channels(channel: object, together: bool | None) -> None:
    content = message((PEAKING, 6, 1))
    content["peq"]["channel"] = channel
    state = parse_peq(content)
    assert state is not None
    assert (state.together, state.boost) == (together, 6)
    del content["peq"]["channel"]
    state = parse_peq(content)
    assert state is not None and state.together is None


# The examples of the contract between the integration and the cards.
@pytest.mark.parametrize(
    ("preamp", "on", "filters", "boost"),
    [
        (-6, True, ((PEAKING, 6, 1), (LOW_SHELF, 3, 0.7)), 3.0),
        (-6, False, ((PEAKING, 6, 1),), 6.0),
        (0, True, ((LOW_PASS, 0, 1),), 3.0),
        (-4, True, ((LOW_SHELF, 3, 1),), 2.0),
        (0, True, ((HIGH_SHELF, -3, 0.71),), 0.0),
        (-12, True, ((PEAKING, 6, 1),), 0.0),
    ],
)
def test_boost_of_the_contract(
    preamp: float, on: bool, filters: tuple[Item, ...], boost: float
) -> None:
    state = slot(*filters, preamp=preamp, on=on)
    assert state.left.boost is not None
    assert round(state.left.boost, 1) == boost


def test_a_steep_pass_filter_boosts_and_an_unknown_type_is_unknown() -> None:
    for kind in (LOW_PASS, HIGH_PASS, LOW_SHELF, HIGH_SHELF):
        boost = slot((kind, 0, 15)).boost
        assert boost == pytest.approx(20 * math.log10(math.sqrt(2) * 15))
    assert slot((6, 0, 1)).boost is None


def test_a_boost_of_0_036_is_accepted_with_a_maximum_of_0() -> None:
    state = slot((PEAKING, 0, 0.71))
    edit = filter_edit(1, BOTH, 1, kind=HIGH_SHELF, gain=-3)
    expected, requests = validate_edit(supported(), state, edit, LIMIT)
    assert expected.left.boost == pytest.approx(0.036, abs=0.001)
    assert len(requests) == 1


@pytest.mark.parametrize("maximum", [0, 3, 3.5, 24])
def test_the_maximum_applies_to_each_channel_alone(maximum: float) -> None:
    options = {**LIMIT, "max_peq_boost": maximum}
    content = message((PEAKING, 6, 1), channel=0)
    content["peq"]["filters"]["right"][0]["gain"] = 0
    state = parse_peq(content)
    assert state is not None and state.boost == 6

    def right(gain: float) -> Callable[[], object]:
        edit = filter_edit(1, RIGHT, 1, gain=gain)
        return lambda: validate_edit(supported(), state, edit, options)

    # The larger of both boosts stays at 6 dB in either case.
    if maximum < 12:
        assert refused(right(maximum + 0.1)) == "peq_boost_exceeded"
    right(min(maximum, 12))()
    # A channel above the maximum may become quieter or stay as loud.
    for gain in (5.9, 6):
        edit = filter_edit(1, LEFT, 1, gain=gain, frequency=2000)
        validate_edit(supported(), state, edit, options)


def test_the_error_names_the_boost_and_the_maximum() -> None:
    edit = filter_edit(1, BOTH, 1, gain=4.55)
    with pytest.raises(ProtocolError) as error:
        validate_edit(
            supported(), slot((PEAKING, 0, 1)), edit, {**LIMIT, "max_peq_boost": 1.5}
        )
    assert error.value.message is not None
    # Converted in the steps of the app.
    assert error.value.message.values == {
        "boost": f"{round(4.55 * 10) / 10:.1f}",
        "maximum": "1.5",
    }


def test_an_unknown_boost_is_refused_unless_the_edit_ends_it() -> None:
    state = slot((9, 0, 1), (PEAKING, 0, 1))
    options = {**LIMIT, "max_peq_boost": 24}
    louder = filter_edit(1, BOTH, 2, gain=-3)
    assert (
        refused(lambda: validate_edit(supported(), state, louder, options))
        == "peq_boost_unknown"
    )
    off = filter_edit(1, BOTH, 1, enabled=False)
    # The unknown type would have to go back, which nobody has tested.
    assert (
        refused(lambda: validate_edit(supported(), state, off, options))
        == "peq_unknown"
    )
    known = filter_edit(1, BOTH, 1, kind=PEAKING, gain=-1)
    assert validate_edit(supported(), state, known, options)[1]


@pytest.mark.parametrize(
    ("stored", "maximum"),
    [
        (0, 0),
        (3.5, 3.5),
        (24, 24),
        (24.5, 0),
        (-1, 0),
        (True, 0),
        ("6", 0),
        (None, 0),
        (math.nan, 0),
        (math.inf, 0),
    ],
)
def test_an_unreadable_option_allows_no_boost(stored: object, maximum: float) -> None:
    assert maximum_boost({"max_peq_boost": stored}) == maximum
    assert maximum_boost({}) == 0


@pytest.mark.parametrize(
    ("field", "accepted", "wrong"),
    [
        ("number", {1: 0, 10: 9, 3.0: 2}, (0, 11, 1.5, -1)),
        ("gain", {-12: -120, 12: 120, 0: 0, -3.5: -35}, (12.1, -12.1)),
        ("frequency", {20: 20, 20_000: 20_000, 1000.4: 1000}, (19, 20_001)),
        ("q", {0.1: 1_000, 15: 150_000, 0.71: 7_100}, (0.09, 15.01, 0)),
    ],
)
def test_ranges(field: str, accepted: dict[float, int], wrong: tuple[Any, ...]) -> None:
    raw = {"number": "filter"}.get(field, field)

    def edit(value: object) -> PeqEdit:
        values: dict[str, Any] = {"number": 1, "frequency": 100, field: value}
        return filter_edit(1, BOTH, **values)

    for value, expected in accepted.items():
        assert getattr(edit(value), raw) == expected
    for value in (*wrong, True, False, "1", "", [1], math.nan, math.inf, -math.inf):
        assert refused(lambda value=value: edit(value)) == "peq_range"  # type: ignore[misc]


def test_static_refusals() -> None:
    assert refused(lambda: filter_edit(1, BOTH, 1)) == "peq_nothing"
    assert refused(lambda: preamp_edit(1, BOTH)) == "peq_nothing"
    for kind in (LOW_PASS, HIGH_PASS):
        assert (
            refused(lambda kind=kind: filter_edit(1, BOTH, 1, kind=kind, gain=-1))  # type: ignore[misc]
            == "peq_filter_gain"
        )
        assert filter_edit(1, BOTH, 1, kind=kind, gain=0).gain == 0


def data_of(state: PeqState, edit: PeqEdit) -> Mapping[str, object]:
    return edit_requests(state, project_edit(state, edit), edit)[-1][1]


def test_values_that_are_not_given_go_back_exactly() -> None:
    state = parse_peq(EVIDENCE["slot"])
    assert state is not None
    # The app stored a Q of 0.707, which is finer than its own step.
    assert data_of(state, filter_edit(8, BOTH, 1, frequency=700)) == {
        "peq_index": 7,
        "fir_index": 0,
        "l_or_r": 2,
        "enable": 1,
        "type": 1,
        "frequency": 700,
        "gain": 0,
        "q_val": 7070,
    }
    odd = message()
    for side in ("left", "right"):
        odd["peq"]["gain"][side]["gain"] = 26_653_224
    state = parse_peq(odd)
    assert state is not None
    # The app's own number for -2 dB, which differs from the exact one.
    assert data_of(state, preamp_edit(1, BOTH, enabled=False)) == {
        "peq_index": 0,
        "l_or_r": 2,
        "enable": 0,
        "gain": 26_653_224,
    }


@pytest.mark.parametrize("kind", TYPES.values())
def test_another_type_resets_the_gain(kind: int) -> None:
    before = LOW_SHELF if kind == PEAKING else PEAKING
    state = slot((before, -5, 1))
    assert data_of(state, filter_edit(1, BOTH, 1, kind=kind))["gain"] == 0
    if kind not in (LOW_PASS, HIGH_PASS):
        edit = filter_edit(1, BOTH, 1, kind=kind, gain=-2)
        assert data_of(state, edit)["gain"] == -20
    # The same type is no change of the type.
    same = filter_edit(1, BOTH, 1, kind=before, q=2)
    assert data_of(state, same)["gain"] == -50


def test_a_pass_filter_has_no_gain() -> None:
    state = slot((LOW_PASS, -2.5, 0.7))
    # The app once sent a gain for this type, which has no meaning.
    assert data_of(state, filter_edit(1, BOTH, 1, frequency=90))["gain"] == 0
    assert (
        refused(lambda: project_edit(state, filter_edit(1, BOTH, 1, gain=-1)))
        == "peq_filter_gain"
    )


def test_the_tested_combinations_of_channels() -> None:
    together = slot((PEAKING, -1, 1))
    content = message((PEAKING, -1, 1), channel=0)
    separate = parse_peq(content)
    assert separate is not None
    for state, channel, commands in (
        (together, BOTH, [326]),
        (together, LEFT, [342, 326]),
        (together, RIGHT, [342, 326]),
        (separate, BOTH, [342, 326]),
        (separate, LEFT, [342, 326]),
    ):
        edit = filter_edit(1, channel, 1, gain=-2)
        expected = project_edit(state, edit)
        requests = edit_requests(state, expected, edit)
        assert [command for command, _ in requests] == commands
        assert requests[-1][1]["l_or_r"] == channel
        if len(requests) == 2:
            assert requests[0][1] == {"channel": channel}
        assert expected.together is (channel == BOTH)
    content["peq"]["filters"]["right"][9]["frequency"] = 1001
    different = parse_peq(content)
    assert different is not None
    edit = filter_edit(1, BOTH, 1, gain=-2)
    assert refused(lambda: project_edit(different, edit)) == "peq_channels_differ"


def test_only_the_named_part_changes() -> None:
    state = slot(*[(PEAKING, -number / 10, 1) for number in range(10)], preamp=-3)
    for name, channel in CHANNELS.items():
        for number in range(1, 11):
            expected = project_edit(state, filter_edit(1, channel, number, gain=-9))
            for side, present, new in (
                ("left", state.left, expected.left),
                ("right", state.right, expected.right),
            ):
                changed = [
                    index
                    for index, pair in enumerate(
                        zip(present.filters, new.filters, strict=True), 1
                    )
                    if pair[0] != pair[1]
                ]
                assert changed == ([number] if name in ("both", side) else [])
                assert (new.gain, new.enabled) == (present.gain, present.enabled)
        gain = project_edit(state, preamp_edit(1, channel, gain=-9))
        assert gain.left.filters == gain.right.filters == state.left.filters


def test_an_edit_without_effect_needs_no_command() -> None:
    state = slot((PEAKING, 6, 1))
    edit = filter_edit(1, BOTH, 1, gain=6, enabled=True, q=1, kind=PEAKING)
    assert validate_edit(supported(), state, edit, LIMIT) == (state, [])
    # Another channel mode is a change.
    edit = filter_edit(1, LEFT, 1, gain=6)
    assert len(validate_edit(supported(), state, edit, LIMIT)[1]) == 2


def test_refusals_of_the_present_state() -> None:
    edit = filter_edit(1, BOTH, 1, gain=-1)
    other = message()
    other["peq"] |= {"index": 1, "name": "Profile 2"}
    unknown = message(channel=7)
    broken = message((PEAKING, 0, 1))
    for side in ("left", "right"):
        broken["peq"]["filters"][side][0]["frequency"] = 21_000
    for content, key in (
        (other, "peq_slot_changed"),
        (unknown, "peq_unknown"),
        (broken, "peq_unknown"),
    ):
        state = parse_peq(content)
        assert state is not None

        def check(state: PeqState = state) -> object:
            return validate_edit(supported(), state, edit, LIMIT)

        assert refused(check) == key
    missing = filter_edit(9, BOTH, 1, gain=-1)
    assert refused(lambda: project_edit(slot(), missing)) == "peq_slot_missing"


@pytest.mark.parametrize(
    ("status", "options"),
    [
        ({"mode": 1, "output_type": 6}, {"max_volume_lo_bal": 0}),
        ({"volume": 99}, LIMIT),
        ({}, {}),
        ({"output_type": 3}, LIMIT),
        ({"is_on": 0}, LIMIT),
    ],
)
def test_the_rules_of_the_peq_switch_apply(
    status: dict[str, object], options: dict[str, object]
) -> None:
    edit = filter_edit(1, BOTH, 1, gain=-1)
    with pytest.raises(ProtocolError):
        validate_edit(supported(**status), slot(), edit, options)
    validate_edit(supported(is_mute=1), slot(), edit, LIMIT)


def test_merging() -> None:
    def merged(older: PeqEdit, newer: PeqEdit) -> PeqEdit | None:
        return older.followed_by(newer)

    older = filter_edit(1, BOTH, 3, gain=-1, frequency=100)
    assert merged(older, filter_edit(1, BOTH, 3, gain=-2, q=2)) == filter_edit(
        1, BOTH, 3, gain=-2, frequency=100, q=2
    )
    assert merged(older, filter_edit(1, BOTH, 3, enabled=False)) == filter_edit(
        1, BOTH, 3, gain=-1, frequency=100, enabled=False
    )
    # The type alone resets the gain, which the older request has set.
    assert merged(older, filter_edit(1, BOTH, 3, kind=LOW_SHELF)) is None
    shelf = filter_edit(1, BOTH, 3, kind=LOW_SHELF)
    assert merged(shelf, filter_edit(1, BOTH, 3, kind=PEAKING)) is None
    assert merged(shelf, filter_edit(1, BOTH, 3, gain=-4)) == filter_edit(
        1, BOTH, 3, kind=LOW_SHELF, gain=-4
    )
    # Only the newer one is refused.
    low_pass = filter_edit(1, BOTH, 3, kind=LOW_PASS)
    assert merged(low_pass, filter_edit(1, BOTH, 3, gain=-4)) is None
    keys = {
        filter_edit(1, BOTH, 3, gain=0).key,
        filter_edit(1, BOTH, 4, gain=0).key,
        filter_edit(1, LEFT, 3, gain=0).key,
        filter_edit(2, BOTH, 3, gain=0).key,
        preamp_edit(1, BOTH, gain=0).key,
    }
    assert len(keys) == 5


def test_merging_means_the_same_as_both_edits() -> None:
    state = slot((PEAKING, -5, 1), preamp=-12)
    values: list[dict[str, Any]] = [
        {"kind": kind, "gain": gain, "enabled": enabled}
        for kind in (None, PEAKING, LOW_PASS, LOW_SHELF)
        for gain in (None, 0, -3)
        for enabled in (None, False)
    ]
    compared = 0
    for first in values:
        for second in values:
            try:
                older = filter_edit(1, BOTH, 1, **first)
                newer = filter_edit(1, BOTH, 1, **second)
                separately = project_edit(project_edit(state, older), newer)
            except ProtocolError:
                continue
            if (merged := older.followed_by(newer)) is not None:
                assert project_edit(state, merged) == separately, (first, second)
                compared += 1
    assert compared > 100


def test_edits_need_the_filters() -> None:
    assert all(depends_on_peq(command, 0) for command in (326, 328, 409))
    # Only a slot that was added can have been deleted.
    assert [depends_on_peq(330, slot) for slot in (1, 7, 8, 10)] == [
        False,
        False,
        True,
        True,
    ]


def test_a_silent_preamp_is_kept() -> None:
    state = slot()
    channel = PeqChannel(True, 0, state.left.filters)
    silent = PeqState(1, channel, channel, slots=8, together=True)
    # Nothing was recorded for this value, so it is not sent.
    edit = preamp_edit(1, BOTH, enabled=False)
    assert (
        refused(lambda: edit_requests(silent, project_edit(silent, edit), edit))
        == "peq_unknown"
    )
    assert json.dumps(data_of(silent, preamp_edit(1, BOTH, gain=-3)))


def test_an_edit_belongs_to_the_profile_that_was_shown() -> None:
    present = replace(slot((PEAKING, 0, 1)), names=((1, "A"), (2, "B")), slots=3)
    edit = filter_edit(1, BOTH, 1, gain=-1)
    project_edit(present, edit)
    project_edit(present, replace(edit, profile=("A", 3)))
    others: tuple[Profile, ...] = (("B", 3), ("A", 4), ("", 3), ("A", None), ("", None))
    for shown in others:
        with pytest.raises(ProtocolError, match="Another PEQ slot"):
            project_edit(present, replace(edit, profile=shown))
    # An unnamed profile and one with the same name cannot be told apart.
    unnamed = replace(present, names=())
    project_edit(unnamed, replace(edit, profile=unnamed.profile(1)))
    # Edits that are meant for different profiles are not merged, and names not logged.
    one, other = (replace(edit, profile=(name, 3)) for name in ("Secret", "B"))
    assert one.key != other.key
    assert "Secret" not in repr(one)
