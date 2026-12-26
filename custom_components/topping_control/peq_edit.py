"""Checks and commands of one change of the PEQ filters, the preamp or the profiles."""

import math
from collections.abc import Mapping
from dataclasses import dataclass, field, fields, replace

from .const import CONF_MAX_PEQ_BOOST, DEFAULT_MAX_PEQ_BOOST, PEQ_BOOST_LIMITS
from .control import validate_policy, validate_rename
from .errors import ErrorText
from .peq import (
    FILTERS,
    HIGH_PASS,
    HIGH_SHELF,
    LOW_PASS,
    LOW_SHELF,
    MAX_NEW_NAME_LENGTH,
    PEAKING,
    SLOTS,
    UNITY_GAIN,
    PeqChannel,
    PeqFilter,
    PeqState,
    Profile,
    valid_new_name,
)
from .protocol import (
    CMD_PEQ_CHANNEL,
    CMD_PEQ_ENABLE,
    CMD_PEQ_FILTER,
    CMD_PEQ_PREAMP,
    CMD_PEQ_PROFILE,
    CMD_PEQ_RENAME,
    EDIT_ARGUMENTS,
    DeviceStatus,
    ProtocolError,
)

LEFT, RIGHT, BOTH = 0, 1, 2
CHANNELS = {"both": BOTH, "left": LEFT, "right": RIGHT}
TYPES = {
    "peaking": PEAKING,
    "low_pass": LOW_PASS,
    "high_pass": HIGH_PASS,
    "low_shelf": LOW_SHELF,
    "high_shelf": HIGH_SHELF,
}
_WITHOUT_GAIN = (LOW_PASS, HIGH_PASS)
# Minimum, maximum and step of each value, as in the official app.
RANGES: dict[str, tuple[float, float, float]] = {
    "gain": (-12, 12, 0.1),
    "frequency": (20, 20_000, 1),
    "q": (0.1, 15, 0.01),
}
# The units of the device per decibel, hertz and Q.
_SCALES = {"gain": 10, "frequency": 1, "q": 10_000}
type Request = tuple[int, Mapping[str, object]]


def _refused(message: ErrorText) -> ProtocolError:
    return ProtocolError("policy_rejected", message)


def _number(field: str, value: object, low: float, high: float) -> float:
    """Return a number in a range; a Boolean, a text and NaN are none."""
    if (
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not low <= value <= high
    ):
        raise _refused(
            ErrorText(
                "peq_range",
                {"field": field, "minimum": f"{low:g}", "maximum": f"{high:g}"},
            )
        )
    return value


def _raw(field: str, value: object) -> int | None:
    """Convert a value to the units of the device, rounded to the step of the app."""
    if value is None:
        return None
    low, high, step = RANGES[field]
    steps = round(1 / step)
    return round(_number(field, value, low, high) * steps) * _SCALES[field] // steps


@dataclass(frozen=True)
class PeqEdit:
    """The values to change in one filter or preamp, in the units of the device.

    What is None keeps its present value.
    """

    slot: int
    channel: int
    # From 0, or None for the preamp.
    filter: int | None
    enabled: bool | None = None
    type: int | None = None
    frequency: int | None = None
    # In tenths of a decibel, also for the preamp.
    gain: int | None = None
    q: int | None = None
    # What was shown in the slot at the time of the request, or None if nothing was.
    profile: Profile | None = field(default=None, repr=False)

    def __post_init__(self) -> None:
        if all(
            value is None
            for value in (self.enabled, self.type, self.frequency, self.gain, self.q)
        ):
            raise _refused(ErrorText("peq_nothing"))
        if self.type in _WITHOUT_GAIN and self.gain:
            raise _refused(ErrorText("peq_filter_gain"))

    @property
    def command(self) -> int:
        return CMD_PEQ_PREAMP if self.filter is None else CMD_PEQ_FILTER

    @property
    def key(self) -> tuple[object, ...]:
        """Return what is changed. A newer edit of the same can replace this one."""
        return self.slot, self.channel, self.filter, self.profile

    def followed_by(self, newer: PeqEdit) -> PeqEdit | None:
        """Return both edits as one, or None if that would mean something else."""
        if (
            newer.type is not None
            and newer.gain is None
            and (self.type is not None or self.gain is not None)
        ):
            # Whether the newer one resets the gain depends on the result of this one.
            return None
        given = {
            item.name: value
            for item in fields(newer)
            if (value := getattr(newer, item.name)) is not None
        }
        try:
            return replace(self, **given)
        except ProtocolError:
            # Only the newer one is to be refused.
            return None


@dataclass(frozen=True)
class AddProfile:
    """A new profile in the next free slot, with the same values for both channels."""

    # The user's own text, so it must not be logged.
    name: str = field(repr=False)
    channel: PeqChannel

    def __post_init__(self) -> None:
        _check_name(self.name)

    @property
    def command(self) -> int:
        return CMD_PEQ_PROFILE

    @property
    def key(self) -> tuple[object, ...]:
        """Only the same profile, requested twice in a row, counts as one."""
        return (self,)


@dataclass(frozen=True)
class RenameProfile:
    """Another name for the profile in one slot."""

    slot: int
    name: str = field(repr=False)
    # All names that were shown at the time of the request, exactly as received.
    shown: tuple[str, ...] = field(repr=False)

    def __post_init__(self) -> None:
        _check_name(self.name)

    @property
    def command(self) -> int:
        return CMD_PEQ_RENAME

    @property
    def key(self) -> tuple[object, ...]:
        """Return what is changed. A newer name for the same can replace this one."""
        return self.slot, self.shown


type PeqChange = PeqEdit | AddProfile | RenameProfile


def merge_changes(older: PeqChange, newer: PeqChange) -> PeqChange | None:
    """Return two changes with the same key as one, or None if that is impossible."""
    if isinstance(older, PeqEdit) and isinstance(newer, PeqEdit):
        return older.followed_by(newer)
    return newer


def _check_name(name: str) -> None:
    if not valid_new_name(name):
        raise _refused(ErrorText("peq_name", {"maximum": str(MAX_NEW_NAME_LENGTH)}))


def preamp_gain(tenths: int) -> int:
    """Convert tenths of a decibel to the linear gain of the device."""
    return round(UNITY_GAIN * 10 ** (tenths / 200))


# What the official app writes for a filter that is not used.
UNUSED_FILTER = PeqFilter(
    enabled=False, type=PEAKING, gain=0, frequency_hz=1000, q_val=10_000
)
FLAT = PeqChannel(True, UNITY_GAIN, (UNUSED_FILTER,) * FILTERS)


def filter_edit(
    slot: int,
    channel: int,
    number: object,
    *,
    enabled: bool | None = None,
    kind: int | None = None,
    frequency: object = None,
    gain: object = None,
    q: object = None,
) -> PeqEdit:
    """Check the values of a filter, given in hertz and decibels."""
    index = _number("filter", number, 1, FILTERS)
    if index != int(index):
        _number("filter", None, 1, FILTERS)
    return PeqEdit(
        slot,
        channel,
        int(index) - 1,
        enabled,
        kind,
        _raw("frequency", frequency),
        _raw("gain", gain),
        _raw("q", q),
    )


def preamp_edit(
    slot: int, channel: int, *, enabled: bool | None = None, gain: object = None
) -> PeqEdit:
    """Check the values of the preamp, given in decibels."""
    return PeqEdit(slot, channel, None, enabled, gain=_raw("gain", gain))


def _edited(channel: PeqChannel, edit: PeqEdit) -> PeqChannel:
    """Return one channel with the change."""
    enabled = edit.enabled
    if edit.filter is None:
        return replace(
            channel,
            enabled=channel.enabled if enabled is None else enabled,
            gain=channel.gain if edit.gain is None else preamp_gain(edit.gain),
        )
    item = channel.filters[edit.filter]
    kind = item.type if edit.type is None else edit.type
    gain = item.gain if edit.gain is None else edit.gain
    if kind in _WITHOUT_GAIN:
        if edit.gain:
            raise _refused(ErrorText("peq_filter_gain"))
        gain = 0
    elif kind != item.type and edit.gain is None:
        gain = 0
    changed = replace(
        item,
        enabled=item.enabled if enabled is None else enabled,
        type=kind,
        gain=gain,
        frequency_hz=item.frequency_hz if edit.frequency is None else edit.frequency,
        q_val=item.q_val if edit.q is None else edit.q,
    )
    filters = list(channel.filters)
    filters[edit.filter] = changed
    return replace(channel, filters=tuple(filters))


def project_edit(state: PeqState, edit: PeqEdit) -> PeqState:
    """Return the whole slot that is expected after an edit."""
    if state.slots is not None and edit.slot > state.slots:
        raise _refused(ErrorText("peq_slot_missing"))
    if state.slot != edit.slot:
        raise _refused(ErrorText("peq_slot_changed"))
    if edit.profile is not None and edit.profile != state.profile(edit.slot):
        # The device moves the later profiles up when one is deleted.
        raise _refused(ErrorText("peq_slot_changed"))
    if state.together is None:
        raise _refused(ErrorText("peq_unknown"))
    if edit.channel == BOTH and state.left != state.right:
        raise _refused(ErrorText("peq_channels_differ"))
    return replace(
        state,
        left=state.left if edit.channel == RIGHT else _edited(state.left, edit),
        right=state.right if edit.channel == LEFT else _edited(state.right, edit),
        together=edit.channel == BOTH,
    )


def edit_requests(state: PeqState, expected: PeqState, edit: PeqEdit) -> list[Request]:
    """Return the commands of an edit, which are sent in this order."""
    requests: list[Request] = []
    if edit.channel != BOTH or not state.together:
        # Which single channel is selected is not reported, so it is always selected.
        requests.append((CMD_PEQ_CHANNEL, {"channel": edit.channel}))
    channel = expected.right if edit.channel == RIGHT else expected.left
    data: dict[str, int] = {"peq_index": edit.slot - 1}
    if edit.filter is None:
        data |= {
            "l_or_r": edit.channel,
            "enable": int(channel.enabled),
            "gain": channel.gain,
        }
    else:
        item = channel.filters[edit.filter]
        data |= {
            "fir_index": edit.filter,
            "l_or_r": edit.channel,
            "enable": int(item.enabled),
            "type": item.type,
            "frequency": item.frequency_hz,
            "gain": item.gain,
            "q_val": item.q_val,
        }
    if any(data[field] not in values for field, values in EDIT_ARGUMENTS[edit.command]):
        # A present value that is not named, and which the app cannot have written.
        raise _refused(ErrorText("peq_unknown"))
    requests.append((edit.command, data))
    return requests


def maximum_boost(options: Mapping[str, object]) -> float:
    """Return the most that an edit may add. An unreadable option allows nothing."""
    value = options.get(CONF_MAX_PEQ_BOOST, DEFAULT_MAX_PEQ_BOOST)
    low, high = PEQ_BOOST_LIMITS
    if type(value) not in (int, float):
        return DEFAULT_MAX_PEQ_BOOST
    assert isinstance(value, (int, float))
    return value if math.isfinite(value) and low <= value <= high else 0


def _validate_boost(
    present: PeqChannel | None, new: PeqChannel, maximum: float
) -> None:
    """Refuse a louder channel above the maximum. A quieter one is always accepted.

    Without a present channel, which a new profile does not have, the maximum counts.
    """
    boost, before = new.boost, None if present is None else present.boost
    if boost is None:
        raise _refused(ErrorText("peq_boost_unknown"))
    if round(boost, 1) <= maximum or (before is not None and boost <= before):
        return
    raise _refused(
        ErrorText(
            "peq_boost_exceeded", {"boost": f"{boost:.1f}", "maximum": f"{maximum:g}"}
        )
    )


def _profile_data(index: int, profile: AddProfile) -> dict[str, object]:
    """Return every field of a profile in the order of the official app."""
    data: dict[str, object] = {
        "index": index,
        "name": profile.name,
        "channel": BOTH,
        "filter_num": FILTERS,
    }
    sides = {"left": LEFT, "right": RIGHT}
    for name, side in sides.items():
        data[f"{name}_gain"] = {
            "peq_index": index,
            "l_or_r": side,
            "enable": int(profile.channel.enabled),
            "gain": profile.channel.gain,
        }
    for name, side in sides.items():
        data[f"{name}_filters"] = [
            {
                "peq_index": index,
                "fir_index": number,
                "l_or_r": side,
                "enable": int(item.enabled),
                "type": item.type,
                "frequency": item.frequency_hz,
                "gain": item.gain,
                "q_val": item.q_val,
            }
            for number, item in enumerate(profile.channel.filters)
        ]
    return data


def _validate_new(
    status: DeviceStatus,
    state: PeqState,
    profile: AddProfile,
    options: Mapping[str, object],
) -> tuple[PeqState, list[Request]]:
    """Check a new profile, which the device selects by itself."""
    # It can become louder at once, also if the PEQ is off now and turned on later.
    validate_policy(status, CMD_PEQ_ENABLE, 1, options)
    if (names := state.raw_names) is None:
        # Without a reliable number, the next free slot could be a used one.
        raise _refused(ErrorText("peq_unknown"))
    if len(names) >= SLOTS:
        raise _refused(ErrorText("peq_slots_full", {"maximum": str(SLOTS)}))
    _validate_boost(None, profile.channel, maximum_boost(options))
    slot = len(names) + 1
    expected = PeqState(
        slot,
        profile.channel,
        profile.channel,
        (*state.names, (slot, profile.name)),
        slot,
        True,
        (*names, profile.name),
    )
    return expected, [(CMD_PEQ_PROFILE, _profile_data(len(names), profile))]


def _validate_name(
    status: DeviceStatus, state: PeqState, change: RenameProfile
) -> tuple[PeqState, list[Request]]:
    """Check that the slot still has the profile that was shown."""
    validate_rename(status)
    if (names := state.raw_names) is None:
        raise _refused(ErrorText("peq_unknown"))
    if change.slot > len(names):
        raise _refused(ErrorText("peq_slot_missing"))
    if names != change.shown:
        raise _refused(ErrorText("peq_profile_changed"))
    index = change.slot - 1
    expected = replace(
        state, raw_names=(*names[:index], change.name, *names[change.slot :])
    )
    if expected == state:
        return expected, []
    return expected, [(CMD_PEQ_RENAME, {"index": index, "name": change.name})]


def validate_change(
    status: DeviceStatus,
    state: PeqState,
    change: PeqChange,
    options: Mapping[str, object],
) -> tuple[PeqState, list[Request]]:
    """Check a change against the present state, and return its result and commands."""
    if isinstance(change, AddProfile):
        return _validate_new(status, state, change, options)
    if isinstance(change, RenameProfile):
        return _validate_name(status, state, change)
    return validate_edit(status, state, change, options)


def validate_edit(
    status: DeviceStatus,
    state: PeqState,
    edit: PeqEdit,
    options: Mapping[str, object],
) -> tuple[PeqState, list[Request]]:
    """Check an edit against the present state, and return its result and commands."""
    # The same rules as for turning the PEQ on.
    validate_policy(status, CMD_PEQ_ENABLE, 1, options)
    expected = project_edit(state, edit)
    maximum = maximum_boost(options)
    for present, new in ((state.left, expected.left), (state.right, expected.right)):
        _validate_boost(present, new, maximum)
    if expected.settings == state.settings:
        return expected, []
    return expected, edit_requests(state, expected, edit)
