"""Check that the errors in the code and their translations agree."""

import ast
import json
from pathlib import Path
from string import Formatter

import pytest

from custom_components.topping_ble.errors import MESSAGES, Message, translated

COMPONENT = Path(__file__).parents[2] / "custom_components/topping_ble"
CONNECTION_ERRORS = {
    "CommunicationError",
    "ControlRejected",
    "DeviceUnavailable",
    "IncompatibleDevice",
}


def used_messages() -> dict[str, list[set[str]]]:
    """Find the key and the names of the values wherever an error is created."""
    used: dict[str, list[set[str]]] = {}
    for path in COMPONENT.glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Name):
                continue
            if node.func.id not in (*CONNECTION_ERRORS, "Message"):
                continue
            first = node.args[0]
            if not isinstance(first, ast.Constant):
                continue
            assert isinstance(first.value, str)
            names: set[str] = set()
            if node.func.id in CONNECTION_ERRORS:
                names = {"code"}
            elif len(node.args) > 1:
                values = node.args[1]
                assert isinstance(values, ast.Dict)
                for key in values.keys:
                    assert isinstance(key, ast.Constant) and isinstance(key.value, str)
                    names.add(key.value)
            used.setdefault(first.value, []).append(names)
    return used


def placeholders(text: str) -> set[str]:
    return {name for _, name, _, _ in Formatter().parse(text) if name is not None}


def test_english_translation_equals_the_code() -> None:
    translations = json.loads(
        (COMPONENT / "translations/en.json").read_text(encoding="utf-8")
    )
    assert translations["exceptions"] == {
        key: {"message": text} for key, text in MESSAGES.items()
    }


def test_every_error_is_defined_and_used() -> None:
    used = used_messages()
    # Chosen at run time, as the prefix of another error.
    prefixes = {"maybe_still_muted", "stays_muted"}
    coordinator = (COMPONENT / "coordinator.py").read_text(encoding="utf-8")
    for prefix in prefixes:
        assert f'"{prefix}"' in coordinator
        assert placeholders(MESSAGES[prefix]) == {"error"}
    assert used.keys() == MESSAGES.keys() - prefixes
    for key, calls in used.items():
        for names in calls:
            assert names == placeholders(MESSAGES[key]), key


def test_translated_error() -> None:
    def create(text: str, **options: object) -> tuple[str, dict[str, object]]:
        return text, options

    message = Message("no_choices", {"entity_id": "sensor.example"})
    text, options = translated(create, message, retry_after=5)
    assert text.startswith("sensor.example has no choices to enable; select one")
    assert options == {
        "translation_domain": "topping_ble",
        "translation_key": "no_choices",
        "translation_placeholders": {"entity_id": "sensor.example"},
        "retry_after": 5,
    }
    assert translated(create, message, text="Only for the log")[0] == "Only for the log"
    with pytest.raises(KeyError):
        str(Message("unknown"))
