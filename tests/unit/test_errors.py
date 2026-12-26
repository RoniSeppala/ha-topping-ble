"""Check that the errors in the code and their translations agree."""

import ast
import json
from pathlib import Path
from string import Formatter

import pytest

from custom_components.topping_control.errors import MESSAGES, ErrorText, translated
from custom_components.topping_control.protocol import (
    DeviceStatus,
    ProtocolError,
    validate_control_status,
)

COMPONENT = Path(__file__).parents[2] / "custom_components/topping_control"
CONNECTION_ERRORS = {
    "CommunicationError",
    "ControlRejected",
    "DeviceUnavailable",
    "IncompatibleDevice",
}


def names_of(values: ast.expr) -> set[str]:
    assert isinstance(values, ast.Dict)
    names: set[str] = set()
    for key in values.keys:
        assert isinstance(key, ast.Constant) and isinstance(key.value, str)
        names.add(key.value)
    return names


def directly_used() -> dict[str, set[str]]:
    """Find the keys of the errors that name their translation themselves."""
    used: dict[str, set[str]] = {}
    for path in COMPONENT.glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Name):
                continue
            options = {option.arg: option.value for option in node.keywords}
            key = options.get("translation_key")
            if not node.func.id.endswith("Error") or not isinstance(key, ast.Constant):
                continue
            assert isinstance(key.value, str)
            used[key.value] = names_of(options["translation_placeholders"])
    return used


def used_messages() -> dict[str, list[set[str]]]:
    """Find the key and the names of the values wherever an error is created."""
    used: dict[str, list[set[str]]] = {}
    for path in COMPONENT.glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Name):
                continue
            if node.func.id not in (*CONNECTION_ERRORS, "ErrorText"):
                continue
            first = node.args[0]
            if not isinstance(first, ast.Constant):
                continue
            assert isinstance(first.value, str)
            names: set[str] = set()
            if node.func.id in CONNECTION_ERRORS:
                names = {"code"}
            elif len(node.args) > 1:
                names = names_of(node.args[1])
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
    # Also chosen at run time, as the prefix of another error.
    prefixes = {*("maybe_added", "maybe_renamed", "maybe_still_muted", "stays_muted")}
    coordinator = (COMPONENT / "coordinator.py").read_text(encoding="utf-8")
    for prefix in prefixes:
        assert f'"{prefix}"' in coordinator
        assert placeholders(MESSAGES[prefix]) == {"error"}
    direct = directly_used()
    assert direct
    assert used.keys() | direct.keys() | prefixes == MESSAGES.keys()
    for key, given in direct.items():
        # Home Assistant ignores a value which the text does not use.
        assert placeholders(MESSAGES[key]) <= given, key
    for key, calls in used.items():
        for names in calls:
            assert names == placeholders(MESSAGES[key]), key


def test_no_hard_coded_errors() -> None:
    """An error that a user can see must not bring its own English text."""
    # Requests which no entity can make.
    unreachable = {
        "Unsupported routing command",
        "Unsupported setting command",
        "Unsupported action command",
        "Unsupported range command",
    }
    shown = {
        "HomeAssistantError",
        "ServiceValidationError",
        "UpdateFailed",
        "UpdateFailedUnreachable",
        "ConfigEntryAuthFailed",
        "ConfigEntryError",
        "ConfigEntryNotReady",
    }
    found = set()
    for path in COMPONENT.glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Name):
                continue
            if node.func.id in shown:
                if any(option.arg == "translation_key" for option in node.keywords):
                    continue
                # Anything but a known text fails, also a text from elsewhere.
                found.add(ast.unparse(node.args[0]).strip("'") if node.args else "")
            elif node.func.id == "ProtocolError" and path.name in (
                "control.py",
                "coordinator.py",
            ):
                # Their refusals are shown. In protocol.py and transport.py a text
                # describes an invalid response, and is only logged.
                assert not isinstance(node.args[1], ast.Constant | ast.JoinedStr), (
                    ast.unparse(node)
                )
    assert found == unreachable


def test_details_of_an_invalid_response_are_not_shown() -> None:
    error = ProtocolError("invalid_json", "Invalid status JSON")
    assert str(error) == "Invalid status JSON"
    assert str(error.message) == "Invalid device response (invalid_json)"


def test_refused_status_names_the_setting() -> None:
    with pytest.raises(ProtocolError) as raised:
        validate_control_status(DeviceStatus({"device_name": "DX5 III"}))
    assert raised.value.reason == "unsafe_status"
    assert raised.value.message == ErrorText(
        "unsupported_setting", {"field": "device_name"}
    )
    assert str(raised.value) == "Unsupported control setting: device_name"


def test_translated_error() -> None:
    def create(text: str, **options: object) -> tuple[str, dict[str, object]]:
        return text, options

    message = ErrorText("no_choices", {"entity_id": "sensor.example"})
    text, options = translated(create, message, retry_after=5)
    assert text.startswith("sensor.example has no choices to enable; select one")
    assert options == {
        "translation_domain": "topping_control",
        "translation_key": "no_choices",
        "translation_placeholders": {"entity_id": "sensor.example"},
        "retry_after": 5,
    }
    assert translated(create, message, text="Only for the log")[0] == "Only for the log"
    with pytest.raises(KeyError):
        str(ErrorText("unknown"))
