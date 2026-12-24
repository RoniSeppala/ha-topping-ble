"""Checks and commands of one change of a PEQ filter or preamp."""

import math
from collections.abc import Mapping
from dataclasses import dataclass, field, fields, replace

from .const import CONF_MAX_PEQ_BOOST, DEFAULT_MAX_PEQ_BOOST, PEQ_BOOST_LIMITS
from .control import validate_policy
from .errors import ErrorText
from .peq import (
    FILTERS,
    HIGH_PASS,
    HIGH_SHELF,
    LOW_PASS,
    LOW_SHELF,
    PEAKING,
    UNITY_GAIN,
    PeqChannel,
    PeqState,
    Profile,
)
from .protocol import (
    CMD_PEQ_CHANNEL,
    CMD_PEQ_ENABLE,
    CMD_PEQ_FILTER,
    CMD_PEQ_PREAMP,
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
type Request = tuple[int, dict[str, int]]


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
            gain=channel.gain
            if edit.gain is None
            else round(UNITY_GAIN * 10 ** (edit.gain / 200)),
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
    data = {"peq_index": edit.slot - 1}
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


def _validate_boost(present: PeqChannel, new: PeqChannel, maximum: float) -> None:
    """Refuse a louder channel above the maximum. A quieter one is always accepted."""
    boost, before = new.boost, present.boost
    if boost is None:
        raise _refused(ErrorText("peq_boost_unknown"))
    if round(boost, 1) <= maximum or (before is not None and boost <= before):
        return
    raise _refused(
        ErrorText(
            "peq_boost_exceeded", {"boost": f"{boost:.1f}", "maximum": f"{maximum:g}"}
        )
    )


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
