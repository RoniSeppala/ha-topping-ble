"""Check the values that automations use against the table in the user reference."""

import json
import re
from pathlib import Path

from custom_components.topping_control.protocol import (
    EFFECT_OPTIONS,
    LEVEL_OPTIONS,
    MEMORY_OPTIONS,
    RECALL_OPTIONS,
    SETTING_OPTIONS,
)

ROOT = Path(__file__).parents[2]
ENTITIES = json.loads(
    (ROOT / "custom_components/topping_control/translations/en.json").read_bytes()
)["entity"]
OPTIONS = dict(
    (
        SETTING_OPTIONS
        | LEVEL_OPTIONS
        | EFFECT_OPTIONS
        | RECALL_OPTIONS
        | MEMORY_OPTIONS
    ).values()
)
# Only names of the device, numbers or units, which are the same in every language.
UNCHANGED = {
    "peq_index": [f"EQ{slot}" for slot in range(1, 11)],
    "spdif_select": ["1", "2"],
    "step": ["0.5 dB", "1 dB"],
    "usb_mode": ["UAC 1.0", "UAC 2.0"],
    "vu_meter_level": ["+4dBu", "+10dBu"],
}


def documented() -> dict[str, dict[str, str]]:
    """Return the new values and their old ones for each entity in the table."""
    text = (ROOT / "docs/usage.md").read_text(encoding="utf-8")
    section = text.split("\n### Values in automations\n")[1].split("\n### ")[0]
    result: dict[str, dict[str, str]] = {}
    for names, values in re.findall(r"^\| ([^|`]+) \| (`.+) \|$", section, re.M):
        pairs = re.findall(r"`([^`]+)` → `([^`]+)`", values)
        assert len(pairs) == values.count("→")
        for name in names.split(", "):
            assert name not in result
            result[name] = {new: old for old, new in pairs}
    return result


def test_every_changed_value_is_documented_with_its_old_one() -> None:
    table = documented()
    names = set()
    for field, options in OPTIONS.items():
        entity = ENTITIES["select"][f"{field}_control"]
        if field in UNCHANGED:
            assert list(options.values()) == UNCHANGED[field]
            assert "state" not in entity
            continue
        names.add(entity["name"])
        assert list(options.values()) == list(entity["state"])
        # The old value was the English text.
        assert table[entity["name"]] == entity["state"]
    for key, entity in ENTITIES["sensor"].items():
        if key == "control_state" or "state" not in entity:
            continue
        if key.endswith("_raw") and key not in ("aptx_enable_raw", "remote_enable_raw"):
            field = key.removesuffix("_raw")
            assert entity["state"] == ENTITIES["select"][f"{field}_control"]["state"]
            continue
        names.add(entity["name"])
        assert table[entity["name"]] == entity["state"]
    assert set(table) == names


def test_values_follow_the_rule() -> None:
    values = {pair for entity in documented().values() for pair in entity.items()}
    assert len(values) > 70
    for new, old in values:
        # A name with a short code uses only the code.
        short = re.match(r"(F-\d|[CS]\d): ", old)
        source = short[1] if short else old
        if old == "PRE":
            # The sensor shows the label of the device, with the value of the select.
            source = "Preamp"
        assert new == re.sub(r"[^a-z0-9]+", "_", source.lower())
        # Home Assistant accepts no other keys for translated states.
        assert re.fullmatch(r"[a-z0-9]+(_[a-z0-9]+)*", new)
