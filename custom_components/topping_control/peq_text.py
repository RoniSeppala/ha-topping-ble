"""PEQ profiles as text, in the form that AutoEq and Equalizer APO use.

Sources: https://sourceforge.net/p/equalizerapo/wiki/Configuration%20reference/ and
write_eqapo_parametric_eq() of https://github.com/jaakkopasanen/AutoEq.
"""

import re
from dataclasses import replace

from .errors import ErrorText
from .peq import (
    FILTERS,
    HIGH_PASS,
    HIGH_SHELF,
    LOW_PASS,
    LOW_SHELF,
    PEAKING,
    PeqChannel,
    PeqFilter,
    PeqState,
)
from .peq_edit import FLAT, RANGES, UNUSED_FILTER, preamp_gain
from .protocol import ProtocolError

MAX_TEXT_LENGTH = 5000
# The first name of each type is the one that is written. With a Q, Equalizer APO
# reads the names of a type alike. Its other types are different filters.
_NAMES = {
    PEAKING: ("PK",),
    LOW_PASS: ("LPQ", "LP"),
    HIGH_PASS: ("HPQ", "HP"),
    LOW_SHELF: ("LSC", "LS"),
    HIGH_SHELF: ("HSC", "HS"),
}
_TYPES = {name: kind for kind, names in _NAMES.items() for name in names}
_WITHOUT_GAIN = (LOW_PASS, HIGH_PASS)
_NUMBER = r"([+-]?[0-9]{1,9}(?:\.[0-9]{1,9})?)"
_PREAMP = re.compile(rf"Preamp:[ \t]*{_NUMBER}[ \t]*dB", re.IGNORECASE)
_FILTER = re.compile(
    r"Filter[ \t]+([0-9]{1,3}):[ \t]*(ON|OFF)[ \t]+([A-Z]+)"
    rf"[ \t]+Fc[ \t]+{_NUMBER}[ \t]*Hz"
    rf"(?:[ \t]+Gain[ \t]+{_NUMBER}[ \t]*dB)?"
    rf"[ \t]+Q[ \t]+{_NUMBER}",
    re.IGNORECASE,
)


def _refused(message: ErrorText) -> ProtocolError:
    return ProtocolError("policy_rejected", message)


def _unsupported(line: int) -> ProtocolError:
    return _refused(
        ErrorText(
            "peq_import_line",
            {
                "line": str(line),
                "example": "Filter 1: ON PK Fc 632 Hz Gain -2.5 dB Q 0.71",
                "types": ", ".join(names[0] for names in _NAMES.values()),
            },
        )
    )


def _number(line: int, field: str, text: str, low: float, high: float) -> float:
    value = float(text)
    if not low <= value <= high:
        raise _refused(
            ErrorText(
                "peq_import_range",
                {
                    "line": str(line),
                    "field": field,
                    "minimum": f"{low:g}",
                    "maximum": f"{high:g}",
                },
            )
        )
    return value


def _ranged(line: int, field: str, text: str) -> float:
    low, high, _ = RANGES[field]
    return _number(line, field, text, low, high)


def _filter(line: int, match: re.Match[str]) -> tuple[int, PeqFilter]:
    """Return the number of a filter, from 1, and the filter."""
    number, state, name, frequency, gain, q = match.groups()
    index = int(_number(line, "filter", number, 1, FILTERS))
    kind = _TYPES.get(name.upper())
    without_gain = kind in _WITHOUT_GAIN
    if (
        kind is None
        or (gain is None and not without_gain)
        or (without_gain and gain is not None and float(gain) != 0)
    ):
        raise _unsupported(line)
    return index, PeqFilter(
        enabled=state.upper() == "ON",
        type=kind,
        gain=0 if gain is None else round(_ranged(line, "gain", gain) * 10),
        frequency_hz=round(_ranged(line, "frequency", frequency)),
        q_val=round(_ranged(line, "q", q) * 10_000),
    )


def parse_profile(text: str) -> PeqChannel:
    """Read a whole profile, or refuse it because of one line that is not clear.

    Filters that the text does not name are off, and without a preamp it is 0 dB.
    """
    if len(text) > MAX_TEXT_LENGTH:
        raise _refused(ErrorText("peq_import_long", {"maximum": str(MAX_TEXT_LENGTH)}))
    preamp: int | None = None
    filters: dict[int, PeqFilter] = {}
    for line, content in enumerate(text.removeprefix("\ufeff").splitlines(), 1):
        content = content.strip(" \t")
        if not content or content.startswith("#"):
            continue
        if match := _PREAMP.fullmatch(content):
            if preamp is not None:
                raise _refused(ErrorText("peq_import_repeated", {"line": str(line)}))
            preamp = round(_ranged(line, "gain", match[1]) * 10)
        elif match := _FILTER.fullmatch(content):
            number, item = _filter(line, match)
            if number in filters:
                raise _refused(ErrorText("peq_import_repeated", {"line": str(line)}))
            filters[number] = item
        else:
            raise _unsupported(line)
    if not filters:
        raise _refused(ErrorText("peq_import_empty"))
    return replace(
        FLAT,
        gain=preamp_gain(preamp or 0),
        filters=tuple(
            filters.get(number, UNUSED_FILTER) for number in range(1, FILTERS + 1)
        ),
    )


def _decimal(value: float, digits: int) -> str:
    """Return a number with at least one and at most the given number of decimals."""
    whole, _, decimals = f"{value:.{digits}f}".partition(".")
    return f"{whole}.{decimals.rstrip('0') or '0'}"


def write_profile(state: PeqState) -> str:
    """Return the active profile as text that parse_profile() reads with equal values."""
    channel = state.left
    gain = channel.gain_db if channel.enabled else 0.0
    if state.left != state.right or gain is None:
        raise _refused(ErrorText("peq_export_unsupported"))
    lines = [f"Preamp: {round(gain, 1) + 0.0:.1f} dB"]
    for number, item in enumerate(channel.filters, 1):
        if item.type not in _NAMES:
            raise _refused(ErrorText("peq_export_unsupported"))
        level = "" if item.type in _WITHOUT_GAIN else f" Gain {item.gain_db:.1f} dB"
        lines.append(
            f"Filter {number}: {'ON' if item.enabled else 'OFF'} {_NAMES[item.type][0]}"
            f" Fc {item.frequency_hz} Hz{level} Q {_decimal(item.q, 4)}"
        )
    text = "\n".join(lines)
    try:
        result = parse_profile(text)
    except ProtocolError:
        # The device has a value that the app cannot have written.
        raise _refused(ErrorText("peq_export_unsupported")) from None
    # The app calculates the preamp with less precision; see docs/control-protocol.md.
    # Any value between two tenths would become another one.
    new = result.gain_db
    if result.filters != channel.filters or new is None or abs(new - gain) > 0.005:
        raise _refused(ErrorText("peq_export_unsupported"))
    return text
