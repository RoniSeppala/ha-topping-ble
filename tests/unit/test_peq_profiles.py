"""Check whole PEQ profiles, new names and the text format without a device."""

import copy
import json
import math
from dataclasses import replace
from typing import Any

import pytest

from custom_components.topping_control.peq import PeqState, parse_peq, valid_new_name
from custom_components.topping_control.peq_edit import (
    FLAT,
    AddProfile,
    RenameProfile,
    filter_edit,
    merge_changes,
    validate_change,
)
from custom_components.topping_control.peq_text import (
    MAX_TEXT_LENGTH,
    parse_profile,
    write_profile,
)
from custom_components.topping_control.protocol import (
    CommandAcknowledgement,
    PersistentDecoder,
    ProtocolError,
    build_request,
    split_frames,
)
from tests.unit.test_peq import supported
from tests.unit.test_peq_edit import LIMIT, linear, message, refused, slot
from tests.unit.test_peq_profile_evidence import EVIDENCE, decode_frames

ADDED, RENAMED = EVIDENCE["added"], EVIDENCE["renamed"]
OPTIONS = {**LIMIT, "max_peq_boost": 24}
LINE = "Filter 1: ON PK Fc 1000 Hz Gain -3 dB Q 1"
# https://github.com/jaakkopasanen/AutoEq writes this form. The values are made up.
AUTOEQ = """Preamp: -6.1 dB
Filter 1: ON LSC Fc 105 Hz Gain 6.4 dB Q 0.70
Filter 2: ON PK Fc 118 Hz Gain -2.8 dB Q 0.53
Filter 3: ON HSC Fc 10000 Hz Gain -2.4 dB Q 0.70
"""


def named(count: int) -> PeqState:
    """Return a state with so many profiles, of which the first one is active."""
    state = parse_peq(
        message() | {"names": [f"Profile {number}" for number in range(1, count + 1)]}
    )
    assert state is not None
    return state


@pytest.mark.parametrize("record", ADDED, ids=lambda x: x["data"]["name"])
def test_a_profile_is_encoded_like_the_recorded_one(record: dict[str, Any]) -> None:
    frames = [bytes.fromhex(value) for value in record["request"]]
    session = decode_frames(record["request"])[2]["session_id"]
    request = build_request(332, session, record["data"])
    assert split_frames(request) == frames
    assert len(frames[0]) == 260
    assert PersistentDecoder().feed_messages(
        bytes.fromhex(record["reply"]),
        session_id=session,
        command=332,
        arguments=record["data"],
    ) == [CommandAcknowledgement(332, session)]


@pytest.mark.parametrize("record", RENAMED, ids=lambda x: x["data"]["name"])
def test_a_name_is_encoded_like_the_recorded_one(record: dict[str, Any]) -> None:
    session = decode_frames(record["request"])[2]["session_id"]
    request = build_request(340, session, record["data"])
    assert split_frames(request) == [bytes.fromhex(record["request"][0])]


@pytest.mark.parametrize("record", ADDED, ids=lambda x: x["data"]["name"])
def test_a_planned_profile_equals_the_recorded_event(record: dict[str, Any]) -> None:
    data, event = record["data"], record["event"]
    before = named(data["index"])
    after = parse_peq(
        {
            "names": [*(before.raw_names or ()), data["name"]],
            "peq": event["peq"],
        }
    )
    assert after is not None
    change = AddProfile(data["name"], after.left)
    expected, requests = validate_change(supported(), before, change, OPTIONS)
    assert requests == [(332, data)]
    assert list(requests[0][1]) == list(data)
    assert expected.contents == after.contents


@pytest.mark.parametrize("command", [331, 333, 338, 339, 341])
@pytest.mark.parametrize("data", [{}, {"index": 7}, RENAMED[0]["data"]])
def test_no_other_profile_command_is_possible(
    command: int, data: dict[str, object]
) -> None:
    # 338 deletes a profile, which is left to the app.
    with pytest.raises(ProtocolError):
        build_request(command, 1, data)


def broken(*path: Any, value: object = None, remove: bool = False) -> dict[str, Any]:
    data: dict[str, Any] = copy.deepcopy(ADDED[1]["data"])
    target: Any = data
    for key in path[:-1]:
        target = target[key]
    if remove:
        del target[path[-1]]
    else:
        target[path[-1]] = value
    return data


@pytest.mark.parametrize(
    "data",
    [
        broken("index", value=10),
        broken("index", value=-1),
        broken("index", value=True),
        # Another index than in the filters.
        broken("index", value=7),
        broken("name", value=""),
        broken("name", value="a" * 15),
        broken("name", value=5),
        broken("channel", value=0),
        broken("channel", value=2.0),
        broken("filter_num", value=9),
        broken("filter_num", remove=True),
        broken("more", value=1),
        broken("left_gain", value=None),
        broken("left_gain", "enable", remove=True),
        broken("left_gain", "gain", value=0),
        broken("right_gain", "l_or_r", value=0),
        broken("right_gain", "peq_index", value=7),
        broken("left_filters", value={}),
        broken("left_filters", 9, remove=True),
        broken("left_filters", 0, value=None),
        broken("left_filters", 3, "fir_index", value=2),
        broken("left_filters", 3, "gain", value=121),
        broken("left_filters", 3, "frequency", value=19),
        broken("left_filters", 3, "q_val", value=999),
        broken("left_filters", 3, "type", value=6),
        broken("right_filters", 3, "enable", value=True),
        broken("right_filters", 3, "l_or_r", value=2),
        dict(reversed(ADDED[1]["data"].items())),
        {},
    ],
)
def test_only_a_complete_profile_is_encoded(data: dict[str, Any]) -> None:
    with pytest.raises(ProtocolError):
        build_request(332, 1, data)


@pytest.mark.parametrize(
    "data",
    [
        {"index": 10, "name": "A"},
        {"index": -1, "name": "A"},
        {"index": True, "name": "A"},
        {"index": 1.0, "name": "A"},
        {"index": 1, "name": " A"},
        {"index": 1, "name": None},
        {"name": "A", "index": 1},
        {"index": 1},
        {"index": 1, "name": "A", "more": 1},
    ],
)
def test_only_a_complete_name_is_encoded(data: dict[str, object]) -> None:
    with pytest.raises(ProtocolError):
        build_request(340, 1, data)


def test_the_longest_and_the_shortest_profile_take_two_frames() -> None:
    widest = copy.deepcopy(ADDED[1]["data"])
    widest["name"] = "Ü" * 14
    for side in ("left", "right"):
        for number, item in enumerate(widest[f"{side}_filters"]):
            item.update(
                frequency=19_997 - 1_237 * number,
                gain=-119 + 7 * number,
                q_val=149_993 - 7_919 * number,
                type=1 + number % 5,
            )
    flat = validate_change(supported(), named(1), AddProfile("A", FLAT), OPTIONS)[1]
    for data in (widest, flat[0][1]):
        frames = split_frames(build_request(332, 65_535, data))
        assert [frame[2:4].hex() for frame in frames] == ["0000", "ffff"]
        assert max(map(len, frames)) == 260
    longest = build_request(340, 65_535, {"index": 9, "name": "Ü" * 14})
    assert len(split_frames(longest)) == 1


@pytest.mark.parametrize(
    "name", ["A", "a" * 14, "Kopfhörer Ü", "A & B (1/2)", "Ÿ ž", '"\\{}', "a  b"]
)
def test_names_that_are_accepted(name: str) -> None:
    assert valid_new_name(name)


@pytest.mark.parametrize(
    "name",
    [
        *("", " ", " a", "a ", "a" * 15, "a\n", "a\tb", "\x00", "\x7f", "\x80", "\xa0"),
        *("a\u00adb", "a\u200bb", "\u202eab", "\ufeffa", "\u00d7", "\u00f7", "\ud800"),
        *("u\u0308", "\u0416", "\u97f3", "\U0001f3a7", None, 5, b"a"),
    ],
)
def test_names_that_are_refused(name: object) -> None:
    assert not valid_new_name(name)
    for change in (
        lambda: AddProfile(name, FLAT),  # type: ignore[arg-type]
        lambda: RenameProfile(1, name, ()),  # type: ignore[arg-type]
    ):
        assert refused(change) == "peq_name"


def test_the_name_is_not_part_of_the_representation() -> None:
    for change in (AddProfile("Private", FLAT), RenameProfile(1, "Private", ("Priv",))):
        assert "Priv" not in repr(change)
    assert "Profile 1" not in repr(replace(named(2), names=()))


def test_a_profile_goes_behind_the_last_one() -> None:
    change = AddProfile("New", FLAT)
    for count in range(1, 10):
        expected, requests = validate_change(supported(), named(count), change, LIMIT)
        assert (expected.slot, expected.slots) == (count + 1, count + 1)
        assert requests[0][1]["index"] == count
    assert (
        refused(lambda: validate_change(supported(), named(10), change, LIMIT))
        == "peq_slots_full"
    )
    doubtful = replace(named(5), raw_names=None)
    assert (
        refused(lambda: validate_change(supported(), doubtful, change, LIMIT))
        == "peq_unknown"
    )


@pytest.mark.parametrize("enable", [0, 1])
def test_the_boost_of_a_new_profile_is_limited(enable: int) -> None:
    status = supported(enable=enable)
    # The active slot boosts more, but it is not the one that changes.
    loud = slot((1, 9, 1))
    change = AddProfile("New", parse_profile(LINE.replace("-3", "3")))
    for maximum, key in ((2.9, "peq_boost_exceeded"), (3, None)):
        options = {**LIMIT, "max_peq_boost": maximum}
        if key is None:
            assert validate_change(status, loud, change, options)[1]
        else:
            assert (
                refused(lambda o=options: validate_change(status, loud, change, o))  # type: ignore[misc]
                == key
            )
    with pytest.raises(ProtocolError):
        validate_change(status, loud, change, {"max_peq_boost": 24})


def test_renaming() -> None:
    state = named(3)
    shown = state.raw_names
    assert shown == ("Profile 1", "Profile 2", "Profile 3")
    # No volume limit is needed.
    expected, requests = validate_change(
        supported(), state, RenameProfile(3, "New", shown), {}
    )
    assert requests == [(340, {"index": 2, "name": "New"})]
    assert expected.raw_names == ("Profile 1", "Profile 2", "New")
    assert expected.settings == state.settings
    same = RenameProfile(3, "Profile 3", shown)
    assert validate_change(supported(), state, same, {}) == (state, [])
    for change, key in (
        (RenameProfile(4, "New", shown), "peq_slot_missing"),
        (RenameProfile(3, "New", shown[:2]), "peq_profile_changed"),
        (RenameProfile(3, "New", ("Other", *shown[1:])), "peq_profile_changed"),
    ):
        assert (
            refused(lambda c=change: validate_change(supported(), state, c, {}))  # type: ignore[misc]
            == key
        )
    unknown = replace(state, raw_names=None)
    assert (
        refused(
            lambda: validate_change(
                supported(), unknown, RenameProfile(3, "New", shown), {}
            )
        )
        == "peq_unknown"
    )
    for wrong in ({"mcu_version": 610}, {"is_on": 0}, {"mode": 1}):
        with pytest.raises(ProtocolError):
            validate_change(
                supported(**wrong), state, RenameProfile(3, "New", shown), {}
            )


def test_merging() -> None:
    older, newer = RenameProfile(1, "A", ("X",)), RenameProfile(1, "B", ("X",))
    assert older.key == newer.key
    assert merge_changes(older, newer) is newer
    assert older.key != RenameProfile(2, "A", ("X",)).key
    assert older.key != RenameProfile(1, "A", ("Y",)).key
    assert AddProfile("A", FLAT).key == AddProfile("A", FLAT).key
    assert AddProfile("A", FLAT).key != AddProfile("B", FLAT).key
    gain, q = filter_edit(1, 2, 1, gain=1), filter_edit(1, 2, 1, q=2)
    merged = merge_changes(gain, q)
    assert merged is not None and merged not in (gain, q)


def test_the_text_of_autoeq() -> None:
    channel = parse_profile(AUTOEQ)
    assert channel.enabled
    assert channel.gain == linear(-6.1)
    used = [
        (item.enabled, item.type, item.frequency_hz, item.gain, item.q_val)
        for item in channel.filters
    ]
    assert used == [
        (True, 4, 105, 64, 7000),
        (True, 1, 118, -28, 5300),
        (True, 5, 10_000, -24, 7000),
        *[(False, 1, 1000, 0, 10_000)] * 7,
    ]


@pytest.mark.parametrize(
    "text",
    [
        LINE,
        f"\ufeff{LINE}",
        f"# comment: ON\n\n  \t\n{LINE}\r\n",
        "filter 1: on pk fc 1000.0 hz gain -3.0 db q 1.000",
        "\tFilter\t1:ON  PK  Fc  1000Hz  Gain  -3dB  Q  1 ",
        f"Preamp: 0 dB\n{LINE}",
        f"{LINE}\nPreamp: -0.0 dB",
    ],
)
def test_forms_of_the_same_text(text: str) -> None:
    channel = parse_profile(text)
    item = channel.filters[0]
    assert (item.enabled, item.type, item.frequency_hz) == (True, 1, 1000)
    assert (item.gain, item.q_val, channel.gain) == (-30, 10_000, 2**25)


@pytest.mark.parametrize(
    ("name", "kind"),
    [
        *(("PK", 1), ("LP", 2), ("LPQ", 2), ("HP", 3), ("HPQ", 3)),
        *(("LS", 4), ("LSC", 4), ("HS", 5), ("HSC", 5)),
    ],
)
def test_types(name: str, kind: int) -> None:
    gain = "" if kind in (2, 3) else " Gain 1 dB"
    line = f"Filter 10: OFF {name} Fc 20 Hz{gain} Q 0.1"
    item = parse_profile(line).filters[9]
    assert (item.enabled, item.type, item.q_val) == (False, kind, 1000)
    assert item.gain == (0 if kind in (2, 3) else 10)


@pytest.mark.parametrize(
    "line",
    [
        # Other types, and forms whose width or slope has another meaning.
        *(f"Filter 1: ON {name} Fc 100 Hz Q 1" for name in ("NO", "AP", "BP", "PEQ")),
        *(f"Filter 1: ON {name} Fc 100 Hz Gain 1 dB" for name in ("LS", "HSC", "PK")),
        "Filter 1: ON LS 6dB Fc 100 Hz Gain 1 dB",
        "Filter 1: ON LSC 12 dB Fc 100 Hz Gain 1 dB Q 1",
        "Filter 1: ON PK Fc 100 Hz Gain 1 dB BW Oct 1",
        "Filter 1: ON PK Fc 100 Hz Gain 1 dB T60 100 ms",
        "Filter 1: ON None",
        # Missing or additional parts.
        "Filter 1: ON PK Fc 100 Hz Q 1",
        "Filter 1: ON LPQ Fc 100 Hz Gain 1 dB Q 1",
        "Filter: ON PK Fc 100 Hz Gain 1 dB Q 1",
        "Filter 1: PK Fc 100 Hz Gain 1 dB Q 1",
        "Filter 1: ON PK Fc 100 Gain 1 dB Q 1",
        "Filter 1: ON PK Fc 0.1 kHz Gain 1 dB Q 1",
        f"{LINE} # comment",
        f"{LINE} Q 1",
        # Numbers that could be read differently.
        "Filter 1: ON PK Fc 100 Hz Gain 1,5 dB Q 1",
        "Filter 1: ON PK Fc 1,000 Hz Gain 1 dB Q 1",
        "Filter 1: ON PK Fc 1e3 Hz Gain 1 dB Q 1",
        "Filter 1: ON PK Fc 100 Hz Gain nan dB Q 1",
        "Filter 1: ON PK Fc 100 Hz Gain \u0661 dB Q 1",
        "Filter 1: ON PK Fc 100 Hz Gain \u22121 dB Q 1",
        "Filter 1: ON PK Fc 100 Hz Gain .5 dB Q 1",
        "Preamp: -6",
        "Preamp -6 dB",
        # Other commands of Equalizer APO, which would change the meaning.
        *("Channel: L", "Device: all", "Include: x.txt", "GraphicEQ: 20 0", "Stage: a"),
        "Delay: 1 ms",
        "hello",
    ],
)
def test_a_line_that_is_not_clear_refuses_everything(line: str) -> None:
    text = f"# comment\nFilter 2: ON PK Fc 100 Hz Gain -1 dB Q 1\n\n{line}\n"
    with pytest.raises(ProtocolError) as error:
        parse_profile(text)
    assert error.value.message is not None
    assert error.value.message.key == "peq_import_line"
    placeholders = error.value.message.values
    assert placeholders["line"] == "4"
    # The example in the error is a line that is accepted.
    assert parse_profile(placeholders["example"])
    assert placeholders["types"] == "PK, LPQ, HPQ, LSC, HSC"


@pytest.mark.parametrize(
    ("line", "field"),
    [
        ("Filter 0: ON PK Fc 100 Hz Gain 1 dB Q 1", "filter"),
        ("Filter 11: ON PK Fc 100 Hz Gain 1 dB Q 1", "filter"),
        ("Filter 1: ON PK Fc 19.9 Hz Gain 1 dB Q 1", "frequency"),
        ("Filter 1: ON PK Fc 20000.1 Hz Gain 1 dB Q 1", "frequency"),
        ("Filter 1: ON PK Fc 100 Hz Gain 12.01 dB Q 1", "gain"),
        ("Filter 1: OFF PK Fc 100 Hz Gain -12.01 dB Q 1", "gain"),
        ("Filter 1: ON PK Fc 100 Hz Gain 1 dB Q 0.099", "q"),
        ("Filter 1: ON PK Fc 100 Hz Gain 1 dB Q 15.001", "q"),
        ("Preamp: -12.1 dB", "gain"),
        ("Preamp: 12.1 dB", "gain"),
    ],
)
def test_a_value_out_of_range_is_not_changed_to_fit(line: str, field: str) -> None:
    with pytest.raises(ProtocolError) as error:
        parse_profile(line)
    assert error.value.message is not None
    assert error.value.message.key == "peq_import_range"
    placeholders = error.value.message.values
    assert (placeholders["line"], placeholders["field"]) == ("1", field)


def test_repeated_long_and_empty_texts() -> None:
    for text in (f"{LINE}\n{LINE}", f"{LINE}\nPreamp: 0 dB\nPreamp: 0 dB"):
        assert refused(lambda t=text: parse_profile(t)) == "peq_import_repeated"  # type: ignore[misc]
    for text in ("", "\n# only a comment", "Preamp: -3 dB"):
        assert refused(lambda t=text: parse_profile(t)) == "peq_import_empty"  # type: ignore[misc]
    comment = "\n#" + "x" * (MAX_TEXT_LENGTH - len(LINE) - 2)
    assert parse_profile(LINE + comment)
    assert refused(lambda: parse_profile(LINE + comment + "x")) == "peq_import_long"


def test_every_preamp_and_filter_survives_export_and_import() -> None:
    for tenths in range(-120, 121):
        channel = parse_profile(f"Preamp: {tenths / 10} dB\n{LINE}")
        assert channel.gain == linear(tenths / 10)
        state = replace(named(1), left=channel, right=channel)
        assert parse_profile(write_profile(state)) == channel


@pytest.mark.parametrize("record", ADDED, ids=lambda x: x["data"]["name"])
def test_recorded_profiles_survive_export_and_import(record: dict[str, Any]) -> None:
    state = parse_peq({"names": [], "peq": record["event"]["peq"]})
    assert state is not None
    text = write_profile(state)
    channel = parse_profile(text)
    assert channel.filters == state.left.filters
    assert channel.gain == pytest.approx(state.left.gain, abs=24)
    assert len(text.splitlines()) == 11


def test_a_profile_without_an_exact_text_is_refused() -> None:
    state = slot((1, -3, 1))
    left = state.left
    first = left.filters[0]

    def with_filter(**changes: Any) -> PeqState:
        filters = (replace(first, **changes), *left.filters[1:])
        channel = replace(left, filters=filters)
        return replace(state, left=channel, right=channel)

    for wrong in (
        replace(state, left=replace(left, gain=linear(-1))),
        replace(
            state,
            left=replace(left, gain=linear(-1.04)),
            right=replace(left, gain=linear(-1.04)),
        ),
        with_filter(type=6),
        with_filter(gain=130),
        with_filter(frequency_hz=10),
        with_filter(q_val=999),
        with_filter(type=2, gain=5),
    ):
        assert refused(lambda s=wrong: write_profile(s)) == "peq_export_unsupported"  # type: ignore[misc]


def test_a_preamp_that_is_off_has_no_effect_in_the_text() -> None:
    state = slot((1, -3, 1), preamp=-6, on=False)
    text = write_profile(state)
    assert text.splitlines()[0] == "Preamp: 0.0 dB"
    boost = replace(state, left=parse_profile(text), right=parse_profile(text)).boost
    assert boost is not None and state.boost is not None
    assert math.isclose(boost, state.boost, abs_tol=1e-9)


def test_the_text_does_not_depend_on_the_name() -> None:
    state = named(2)
    renamed = replace(state, raw_names=("A", "B"), names=((1, "A"), (2, "B")))
    assert write_profile(state) == write_profile(renamed)
    assert json.dumps(write_profile(state)).isascii()
