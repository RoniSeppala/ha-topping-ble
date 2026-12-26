"""Check the tracked Git source archive used for distribution."""

import io
import json
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COMPONENT = "custom_components/topping_control/"


def git(*arguments: str) -> bytes:
    return subprocess.run(
        ["git", *arguments], cwd=ROOT, check=True, capture_output=True
    ).stdout


def test_source_archive() -> None:
    tracked = git("ls-tree", "-r", "-z", "--name-only", "HEAD").decode().split("\0")
    with zipfile.ZipFile(io.BytesIO(git("archive", "--format=zip", "HEAD"))) as archive:
        assert archive.testzip() is None
        names = {name for name in archive.namelist() if not name.endswith("/")}
        # An export-ignore attribute must not remove part of the integration.
        assert {"hacs.json", *(n for n in tracked if n.startswith(COMPONENT))} <= names
        assert {
            COMPONENT + "frontend/topping-control-card.js",
            COMPONENT + "frontend/LICENSE-lit.txt",
        } <= names
        manifest = json.loads(archive.read(COMPONENT + "manifest.json"))
        hacs = json.loads(archive.read("hacs.json"))
        translations = json.loads(archive.read(COMPONENT + "translations/en.json"))
        assert manifest["domain"] == "topping_control"
        assert manifest["name"] == hacs["name"]
        assert (
            translations["entity"]["switch"]["mute_control"]["name"] == "Mute control"
        )
        assert archive.read(COMPONENT + "brand/icon.png").startswith(
            b"\x89PNG\r\n\x1a\n"
        )
        assert not any("__pycache__" in name or name.endswith(".pyc") for name in names)
