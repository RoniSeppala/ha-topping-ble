"""Verify repository metadata and committed file hygiene."""

import json
import re
import struct
import subprocess
import tomllib
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]


def git(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8"
    )


def test_python_version_pins() -> None:
    version = (ROOT / ".python-version").read_text(encoding="utf-8").strip()
    major, minor, _patch = version.split(".")
    config = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    assert config["project"]["requires-python"] == f"=={version}"
    assert config["tool"]["ruff"]["target-version"] == f"py{major}{minor}"
    assert config["tool"]["mypy"]["python_version"] == f"{major}.{minor}"


@pytest.mark.parametrize(
    "filename",
    [
        "hacs.json",
        "custom_components/topping_ble/brand/icon.png",
        "docs/installation.md",
        "docs/releases.md",
        ".gitignore",
        ".python-version",
        ".github/workflows/ci.yml",
        ".github/pull_request_template.md",
        "AGENTS.md",
        "CONTRIBUTING.md",
        "LICENSE",
        "README.md",
        "docs/development.md",
        "docs/protocol.md",
        "docs/README.md",
        "docs/agents/parallel-work.md",
        "docs/control-protocol.md",
        "docs/persistent-ble.md",
        "docs/bluetooth.md",
        "pyproject.toml",
        "uv.lock",
        "custom_components/topping_ble/manifest.json",
        "custom_components/topping_ble/translations/en.json",
    ],
)
def test_required_file(filename: str) -> None:
    assert (ROOT / filename).is_file()


def test_installation_metadata() -> None:
    component = ROOT / "custom_components/topping_ble"
    manifest = json.loads((component / "manifest.json").read_text(encoding="utf-8"))
    hacs = json.loads((ROOT / "hacs.json").read_text(encoding="utf-8"))
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    lock = tomllib.loads((ROOT / "uv.lock").read_text(encoding="utf-8"))
    package = next(
        package
        for package in lock["package"]
        if package["name"] == project["project"]["name"]
    )
    assert manifest["version"] == project["project"]["version"] == package["version"]
    assert re.fullmatch(
        r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)", manifest["version"]
    )
    assert hacs["name"] == manifest["name"]
    assert (
        f"homeassistant=={hacs['homeassistant']}; sys_platform == 'linux'"
        in (project["dependency-groups"]["ha-test"])
    )
    icon = (component / "brand/icon.png").read_bytes()
    assert icon.startswith(b"\x89PNG\r\n\x1a\n")
    assert struct.unpack(">II", icon[16:24]) == (256, 256)


def reject_duplicate_keys(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def reject_nonstandard_constant(value: str) -> object:
    raise ValueError(f"Invalid JSON constant: {value}")


def test_json_files() -> None:
    files = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    files.check_returncode()
    for filename in files.stdout.split("\0"):
        if filename.endswith(".json"):
            try:
                json.loads(
                    (ROOT / filename).read_text(encoding="utf-8"),
                    object_pairs_hook=reject_duplicate_keys,
                    parse_constant=reject_nonstandard_constant,
                )
            except ValueError as error:
                pytest.fail(f"{filename}: {error}")


@pytest.mark.parametrize(
    "filename",
    [
        ".captures/private.pcapng",
        ".diagnostics/private.log",
        ".env",
        ".env.production",
        "secrets.yaml",
        "credentials.json",
        "config/secrets.yaml",
        "config/.storage/core.config_entries",
        "home-assistant_v2.db-wal",
        ".venv/Scripts/python.exe",
        ".venv-ha/bin/python",
        ".cache/uv/file",
        ".mypy_cache/file",
        ".ruff_cache/file",
        ".pytest_cache/file",
        "custom_components/topping_ble/__pycache__/sensor.pyc",
        "build/package.py",
        "dist/package.whl",
        ".coverage",
        "htmlcov/index.html",
        "docs/.DS_Store",
    ],
)
def test_private_and_generated_paths_are_ignored(filename: str) -> None:
    result = git("check-ignore", "--no-index", filename)
    assert result.returncode == 0, f"{filename} must be ignored: {result.stderr}"


def test_no_tracked_ignored_files() -> None:
    result = git(
        "ls-files", "-z", "--cached", "--ignored", "--exclude-per-directory=.gitignore"
    )
    result.check_returncode()
    assert not result.stdout, (
        f"Tracked files match repository ignore rules: {result.stdout.split(chr(0))}"
    )


def test_docs_index_lists_every_document() -> None:
    index = (ROOT / "docs/README.md").read_text(encoding="utf-8")
    documents = sorted((ROOT / "docs").rglob("*.md"))
    missing = [
        path.relative_to(ROOT / "docs").as_posix()
        for path in documents
        if path.name != "README.md"
        and f"]({path.relative_to(ROOT / 'docs').as_posix()})" not in index
    ]
    assert not missing, f"docs/README.md does not link: {missing}"


def test_agent_instructions_stay_small_and_link_required_files() -> None:
    agents = ROOT / "AGENTS.md"
    assert agents.stat().st_size <= 8192, "AGENTS.md must stay under 8 KiB"
    text = agents.read_text(encoding="utf-8")
    for target in (
        "README.md",
        "CONTRIBUTING.md",
        "docs/README.md",
        "docs/agents/parallel-work.md",
        "docs/development.md",
        "docs/releases.md",
    ):
        assert f"]({target})" in text, f"AGENTS.md must link {target}"
