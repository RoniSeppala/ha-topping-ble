"""Verify repository metadata and committed file hygiene."""

import fnmatch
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
        ".gitattributes",
        ".editorconfig",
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
        ".claude/settings.local.json",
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
    lf_bytes = agents.read_bytes().replace(b"\r\n", b"\n")
    assert len(lf_bytes) + lf_bytes.count(b"\n") <= 8192, (
        "AGENTS.md must stay under 8 KiB with Windows CRLF line endings"
    )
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


def test_pull_request_template_metadata_fields() -> None:
    lines = (
        (ROOT / ".github/pull_request_template.md")
        .read_text(encoding="utf-8")
        .splitlines()
    )
    expected_prefixes = (
        "Closes #",
        "Agent/tool:",
        "Hardware:",
        "Depends on:",
        "Files:",
        "Interfaces touched:",
    )
    assert len(lines) >= len(expected_prefixes)
    for index, prefix in enumerate(expected_prefixes):
        assert lines[index].startswith(prefix), (
            f"PR template line {index + 1} must start with {prefix!r}"
        )


def test_ownership_map_covers_tracked_files() -> None:
    lines = (
        (ROOT / "docs/agents/parallel-work.md").read_text(encoding="utf-8").splitlines()
    )
    heading_index = lines.index("### Ownership map")
    table_rows: list[list[str]] = []
    for line in lines[heading_index + 1 :]:
        if not line.strip():
            if table_rows:
                break
            continue
        if line.startswith(("## ", "### ")):
            break
        if line.startswith("|"):
            table_rows.append(
                [cell.strip() for cell in line.strip().strip("|").split("|")]
            )

    assert len(table_rows) > 2, "Ownership map table must contain data rows"
    valid_classes = {
        "reserved",
        "protocol",
        "interface",
        "shared-data",
        "internal",
        "append-only",
    }
    valid_hardware = {"no", "conditional"}
    all_globs: list[str] = []

    for row in table_rows[2:]:
        assert len(row) == 5, f"Expected 5 columns in ownership row: {row}"
        globs = re.findall(r"`([^`]+)`", row[0])
        assert globs, f"Ownership row has no path globs: {row[0]!r}"
        assert row[2].strip("`") in valid_classes, f"Invalid class: {row[2]!r}"
        assert row[3].strip("`") in valid_hardware, f"Invalid hardware: {row[3]!r}"
        all_globs.extend(globs)

    tracked_result = git("ls-files", "-z")
    tracked_result.check_returncode()
    tracked = [path for path in tracked_result.stdout.split("\0") if path]

    dead_globs = [
        glob
        for glob in all_globs
        if not any(fnmatch.fnmatchcase(path, glob) for path in tracked)
    ]
    unmatched = [
        path
        for path in tracked
        if not any(fnmatch.fnmatchcase(path, glob) for glob in all_globs)
    ]
    assert not dead_globs, f"Ownership globs match no tracked files: {dead_globs}"
    assert not unmatched, f"Tracked files missing from ownership map: {unmatched}"


def _github_heading_slug(heading: str) -> str:
    text = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"\1", heading.strip())
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"`([^`]*)`", r"\1", text).lower()
    text = re.sub(r"[^\w\s-]", "", text)
    return re.sub(r" ", "-", text)


def _markdown_heading_slugs(path: Path) -> set[str]:
    slugs: set[str] = set()
    counts: dict[str, int] = {}
    in_fence = False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.lstrip().startswith(("```", "~~~")):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        match = re.match(r"^#{1,6}\s+(.+?)\s*$", line)
        if match:
            base = _github_heading_slug(match.group(1))
            seen = counts.get(base, 0)
            counts[base] = seen + 1
            slugs.add(base if seen == 0 else f"{base}-{seen}")
    return slugs


def test_markdown_relative_links_and_anchors() -> None:
    tracked_result = git("ls-files", "-z")
    tracked_result.check_returncode()
    tracked_rel = [path for path in tracked_result.stdout.split("\0") if path]
    tracked_paths = {(ROOT / path).resolve() for path in tracked_rel}
    markdown_files = [
        (ROOT / path).resolve() for path in tracked_rel if path.endswith(".md")
    ]
    heading_cache = {path: _markdown_heading_slugs(path) for path in markdown_files}

    broken: list[str] = []
    for md_path in markdown_files:
        in_fence = False
        rel_md = md_path.relative_to(ROOT).as_posix()
        for lineno, line in enumerate(
            md_path.read_text(encoding="utf-8").splitlines(), start=1
        ):
            if line.lstrip().startswith(("```", "~~~")):
                in_fence = not in_fence
                continue
            if in_fence:
                continue
            cleaned = re.sub(r"`[^`]*`", "", re.sub(r"<!--.*?-->", "", line))
            for match in re.finditer(r"!?\[[^\]]*\]\(([^)]+)\)", cleaned):
                raw_target = match.group(1).strip().split()[0]
                if raw_target.startswith(("http://", "https://", "mailto:")):
                    continue
                file_part, sep, anchor = raw_target.partition("#")
                target_path = (
                    (md_path.parent / file_part).resolve() if file_part else md_path
                )
                if target_path not in tracked_paths:
                    broken.append(f"{rel_md}:{lineno}: missing target {raw_target!r}")
                    continue
                if (
                    sep
                    and target_path in heading_cache
                    and anchor not in heading_cache[target_path]
                ):
                    broken.append(
                        f"{rel_md}:{lineno}: missing anchor #{anchor} in "
                        f"{target_path.relative_to(ROOT).as_posix()}"
                    )

    assert not broken, f"Broken Markdown links or anchors: {broken}"
