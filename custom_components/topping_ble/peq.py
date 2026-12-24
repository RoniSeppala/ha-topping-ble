"""PEQ slot, gain and filters, which the full status does not contain."""

import asyncio
import math
import re
import unicodedata
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field, replace

# Confirmed against the official app; see docs/control-protocol.md. Other filter
# types exist in the protocol, but their meaning is unknown.
PEAKING, LOW_SHELF, HIGH_SHELF = 1, 4, 5
FILTER_TYPES = {
    PEAKING: "Peaking",
    LOW_SHELF: "Low shelf",
    HIGH_SHELF: "High shelf",
}
_UNITY_GAIN = 2**25
_SLOTS = 10
_FILTERS = 10
# The slots after these have no name in the message.
_NAMED_SLOTS = 7
_MAX_NAME_LENGTH = 64
# Invisible, but Persian and combined emoji need them between two characters.
_JOINERS = "\u200c\u200d"


@dataclass(frozen=True)
class PeqFilter:
    """One filter in the units of the official app."""

    enabled: bool
    type: int
    gain_db: float
    frequency_hz: int
    q: float

    @property
    def boost(self) -> float | None:
        """Return the most that this filter can add, or None if it is unknown."""
        if not self.enabled:
            return 0.0
        if self.type not in FILTER_TYPES:
            return None
        overshoot = 0.0
        if self.type != PEAKING:
            # A shelf with a high Q rises above its own gain next to the corner.
            overshoot = max(0.0, 20 * math.log10(math.sqrt(2) * self.q))
        return max(0.0, self.gain_db) + overshoot


@dataclass(frozen=True)
class PeqChannel:
    """The gain and filters of one channel."""

    enabled: bool
    gain_db: float | None
    filters: tuple[PeqFilter, ...]

    @property
    def boost(self) -> float | None:
        """Return the sum of all possible boosts, less an active attenuation.

        The filters rarely reach their maximum at the same frequency, so the real
        boost is usually lower. It is never higher.
        """
        total = 0.0
        if self.gain_db is not None and (self.enabled or self.gain_db > 0):
            total = self.gain_db
        for item in self.filters:
            if (boost := item.boost) is None:
                return None
            total += boost
        return max(0.0, total)


@dataclass(frozen=True)
class PeqState:
    """The active slot, and the names of the slots, which are the user's own text."""

    slot: int
    left: PeqChannel
    right: PeqChannel
    # By slot. Not part of the representation, which may be logged.
    names: tuple[tuple[int, str], ...] = field(default=(), repr=False)

    @property
    def boost(self) -> float | None:
        """Return the largest possible boost in decibels, or None if unknown."""
        left, right = self.left.boost, self.right.boost
        return None if left is None or right is None else max(left, right)


def _number(data: object, field: str, low: int, high: int) -> int:
    value = data.get(field) if isinstance(data, dict) else None
    if type(value) is not int or not low <= value <= high:
        raise ValueError(field)
    return value


def _channel(peq: dict[str, object], side: str) -> PeqChannel:
    gains, filters = peq.get("gain"), peq.get("filters")
    if not isinstance(gains, dict) or not isinstance(filters, dict):
        raise ValueError("channel")
    items = filters.get(side)
    if not isinstance(items, list) or len(items) != _FILTERS:
        raise ValueError("filters")
    gain = _number(gains.get(side), "gain", 0, 2**31 - 1)
    return PeqChannel(
        _number(gains.get(side), "enable", 0, 1) == 1,
        20 * math.log10(gain / _UNITY_GAIN) if gain else None,
        tuple(
            PeqFilter(
                _number(item, "enable", 0, 1) == 1,
                _number(item, "type", 0, 255),
                _number(item, "gain", -1000, 1000) / 10,
                _number(item, "frequency", 1, 200_000),
                _number(item, "q_val", 1, 10_000_000) / 10_000,
            )
            for item in items
        ),
    )


def _clean_name(value: object) -> str:
    """Return a name that is safe to show as text, or nothing if there is none."""
    if not isinstance(value, str):
        return ""
    # The categories C* are control, format (which includes text direction),
    # surrogate, private and unassigned characters. Line breaks become spaces.
    text = "".join(
        char
        for char in value
        if char.isspace() or char in _JOINERS or unicodedata.category(char)[0] != "C"
    )
    text = re.sub(f"([{_JOINERS}])[{_JOINERS}]+", r"\1", text)
    words = (word.strip(_JOINERS) for word in text.split())
    name = " ".join(word for word in words if word)
    return name[:_MAX_NAME_LENGTH].rstrip(f" {_JOINERS}")


def _names(names: object, slot: int, active: object) -> tuple[tuple[int, str], ...]:
    """Return the slots that have a name, or nothing if their order is in doubt.

    That the list is in the order of the slots is inferred, so it is used only if
    the active slot has the name of the active profile.
    """
    if (
        not isinstance(names, list)
        or len(names) != _NAMED_SLOTS
        or slot > _NAMED_SLOTS
        or not isinstance(active, str)
        or names[slot - 1] != active
    ):
        return ()
    cleaned = ((number, _clean_name(name)) for number, name in enumerate(names, 1))
    return tuple((number, name) for number, name in cleaned if name)


def parse_peq(data: object) -> PeqState | None:
    """Read the PEQ message, or return None if the slot or filters are unexpected."""
    if not isinstance(data, dict) or not isinstance(peq := data.get("peq"), dict):
        return None
    try:
        slot = _number(peq, "index", 0, _SLOTS - 1) + 1
        return PeqState(
            slot,
            _channel(peq, "left"),
            _channel(peq, "right"),
            _names(data.get("names"), slot, peq.get("name")),
        )
    except ValueError:
        return None


class PeqTracker:
    """What is known about the PEQ, from queries and from events."""

    def __init__(self, on_change: Callable[[], None]) -> None:
        # Slot and on/off as shown, under the names of the protocol.
        self.reported: dict[str, int] = {}
        # The last filters and names read. Kept while the slot is unknown.
        self.state: PeqState | None = None
        # The filters may no longer be those of the active slot.
        self.stale = True
        # Consecutive queries without an answer.
        self.failures = 0
        # Slots reported while a query is outstanding.
        self._reported_meanwhile: list[int] = []
        # Set while a control that does not need the PEQ waits for the connection.
        self.control_waiting = asyncio.Event()
        self._controls_waiting = 0
        # Queries that are no longer waited for, by session identifier. A reply may
        # still arrive, even on the next connection.
        self.abandoned: set[object] = set()
        self._on_change = on_change

    @property
    def shown(self) -> PeqState | None:
        """The filters of the slot that is known to be active."""
        state = self.state
        if state is None or self.reported.get("peq_index") != state.slot:
            return None
        return state

    @contextmanager
    def let_pass(self, control: bool) -> Iterator[None]:
        """End queries early while a control that does not need them waits."""
        if not control:
            yield
            return
        self._controls_waiting += 1
        self.control_waiting.set()
        try:
            yield
        finally:
            self._controls_waiting -= 1
            if not self._controls_waiting:
                self.control_waiting.clear()

    def notice(self, state: PeqState | None) -> None:
        """Store filters that the device sent by itself."""
        known = self.reported.get("peq_index")
        if state is not None and known is not None and known != state.slot:
            # Either of the two may be older, so only a query can tell.
            self.stale = True
            return
        stale = self.stale
        self.accept(state)
        if state is not None and known is None:
            # They may have been sent before the change which is still expected.
            self.stale = stale

    def accept(self, state: PeqState | None) -> None:
        """Store a received message, where None is one that cannot be read."""
        self.failures = 0
        self.stale = False
        if state is None:
            # The slot is unknown.
            self.reported.pop("peq_index", None)
        else:
            self.state = state
            self.reported["peq_index"] = state.slot
        self._on_change()

    def query(self) -> None:
        """Note which events overtake the reply to the query sent now."""
        self._reported_meanwhile.clear()

    def answer(self, state: PeqState | None) -> None:
        """Store a reply, unless the device reported another slot in the meantime."""
        self.failures = 0
        if self._reported_meanwhile and (
            state is None or self._reported_meanwhile[-1] != state.slot
        ):
            return
        self.accept(state)

    def failed(self) -> None:
        """Count a query that was not answered, after which the slot is unknown."""
        self.failures += 1
        self.forget_slot()

    def forget_names(self) -> None:
        """Drop names that can be outdated, because the device is not asked again."""
        if self.state is not None:
            self.state = replace(self.state, names=())

    def report(self, field: str, value: int) -> None:
        """Store an event or an acknowledged change."""
        if field == "peq_index":
            self._reported_meanwhile.append(value)
            if self.state is None or self.state.slot != value:
                self.stale = True
        self.reported[field] = value

    def forget_slot(self) -> None:
        """Expect another slot, which the device does not report."""
        self.reported.pop("peq_index", None)
        self.stale = True

    def clear(self) -> None:
        """Forget what may have changed without a connection."""
        self.reported.clear()
        self.stale = True
