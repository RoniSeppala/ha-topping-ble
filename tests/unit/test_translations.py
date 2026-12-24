"""Verify that every language of Home Assistant has every text."""

import json
import re
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[2]
INTEGRATION = ROOT / "custom_components/topping_ble/translations"
CARDS = ROOT / "custom_components/topping_ble/frontend/translations"
GUIDE = ROOT / "docs/translations.md"

# The languages that the interface of Home Assistant 2026.12.2 offers. They are listed
# here because Home Assistant Core does not list Malay (ms) yet.
# fmt: off
LANGUAGES = [
    "af", "ar", "bg", "bn", "bs", "ca", "cs", "cy", "da", "de", "el", "en", "en-GB", "eo",
    "es", "es-419", "et", "eu", "fa", "fi", "fr", "fy", "ga", "gl", "gsw", "he", "hi", "hr",
    "hu", "hy", "id", "is", "it", "ja", "ka", "ko", "lb", "lt", "lv", "mk", "ml", "ms",
    "nb", "nl", "nn", "pl", "pt", "pt-BR", "ro", "ru", "sk", "sl", "sq", "sr", "sr-Latn",
    "sv", "ta", "te", "th", "tr", "uk", "ur", "vi", "zh-Hans", "zh-Hant",
]
# fmt: on

every_file = pytest.mark.parametrize("language", LANGUAGES)
both_folders = pytest.mark.parametrize(
    "folder",
    [pytest.param(INTEGRATION, id="integration"), pytest.param(CARDS, id="cards")],
)


def unique(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    keys = [key for key, _ in pairs]
    assert len(keys) == len(set(keys)), f"A key exists twice: {sorted(keys)}"
    return dict(pairs)


def flatten(texts: dict[str, Any], path: str = "") -> dict[str, Any]:
    flat: dict[str, Any] = {}
    for key, value in texts.items():
        if isinstance(value, dict):
            flat |= flatten(value, f"{path}{key}.")
        else:
            flat[path + key] = value
    return flat


def problems(english: dict[str, Any], translation: dict[str, Any]) -> list[str]:
    """Say what is wrong with a translation, compared with the English texts."""
    found = [f"{key}: missing" for key in english if key not in translation]
    for key, text in translation.items():
        if key not in english:
            found.append(f"{key}: not in English")
        elif not isinstance(text, str) or not text.strip():
            found.append(f"{key}: no text")
        else:
            if set(re.findall(r"{.*?}", text)) != set(
                re.findall(r"{.*?}", english[key])
            ):
                found.append(f"{key}: other placeholders than in English")
            if text != text.strip():
                found.append(f"{key}: space at the beginning or the end")
            # Home Assistant reads both as formatting, and then hides a part of the text.
            if re.search(r"'[{}]|[<>]", text):
                found.append(f"{key}: apostrophe before a bracket, or < or >")
    return found


def load(folder: Path, language: str) -> dict[str, Any]:
    content = (folder / f"{language}.json").read_text(encoding="utf-8")
    return flatten(json.loads(content, object_pairs_hook=unique))


def test_language_list() -> None:
    assert len(set(LANGUAGES)) == len(LANGUAGES) == 65
    table = GUIDE.read_text(encoding="utf-8").partition("\n## Languages\n")[2]
    assert sorted(re.findall(r"\| `([^`]+)` \|", table)) == sorted(LANGUAGES)


@both_folders
def test_no_other_files(folder: Path) -> None:
    assert {path.name for path in folder.iterdir()} <= {
        f"{tag}.json" for tag in LANGUAGES
    }


@both_folders
@every_file
def test_language_is_complete(folder: Path, language: str) -> None:
    assert (folder / f"{language}.json").is_file(), "The language is missing"
    assert problems(load(folder, "en"), load(folder, language)) == []


@pytest.mark.parametrize(
    ("translation", "expected"),
    [
        ({"a": "Hei {name}", "b": "Tulo"}, []),
        ({"a": "{name}, hei {name}", "b": "Tulo"}, []),
        ({"a": "Hei {name}"}, ["b: missing"]),
        ({"a": "Hei {name}", "b": "Tulo", "c": "x"}, ["c: not in English"]),
        ({"a": "Hei", "b": "Tulo"}, ["a: other placeholders than in English"]),
        ({"a": "Hei {nimi}", "b": "Tulo"}, ["a: other placeholders than in English"]),
        (
            {"a": "Hei {name}", "b": "Tulo {name}"},
            ["b: other placeholders than in English"],
        ),
        ({"a": "Hei {name}", "b": " "}, ["b: no text"]),
        ({"a": "Hei {name}", "b": None}, ["b: no text"]),
        ({"a": "Hei {name}", "b": "Tulo "}, ["b: space at the beginning or the end"]),
        ({"a": "l'{name}", "b": "Tulo"}, ["a: apostrophe before a bracket, or < or >"]),
        ({"a": "l\u2019{name}", "b": "l'x"}, []),
    ],
)
def test_problems_are_found(translation: dict[str, Any], expected: list[str]) -> None:
    assert problems({"a": "Hello {name}", "b": "Input"}, translation) == expected


def test_duplicate_keys_are_found() -> None:
    with pytest.raises(AssertionError):
        json.loads('{"a": "x", "a": "y"}', object_pairs_hook=unique)
