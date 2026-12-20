"""Check the tracked Git source archive used for distribution."""

import io
import json
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_source_archive() -> None:
    result = subprocess.run(
        ["git", "archive", "--format=zip", "HEAD"],
        cwd=ROOT,
        check=True,
        capture_output=True,
    )
    component = "custom_components/topping_ble/"
    with zipfile.ZipFile(io.BytesIO(result.stdout)) as archive:
        assert archive.testzip() is None
        names = set(archive.namelist())
        assert "hacs.json" in names
        expected = {
            "__init__.py",
            "binary_sensor.py",
            "button.py",
            "config_flow.py",
            "const.py",
            "coordinator.py",
            "entity.py",
            "manifest.json",
            "persistent.py",
            "protocol.py",
            "sensor.py",
            "switch.py",
            "transport.py",
            "translations/en.json",
            "brand/icon.png",
        }
        assert {component + path for path in expected} <= names
        manifest = json.loads(archive.read(component + "manifest.json"))
        hacs = json.loads(archive.read("hacs.json"))
        translations = json.loads(archive.read(component + "translations/en.json"))
        assert manifest["domain"] == "topping_ble"
        assert manifest["name"] == hacs["name"]
        assert (
            translations["entity"]["switch"]["mute_control"]["name"] == "Mute control"
        )
        assert archive.read(component + "brand/icon.png").startswith(
            b"\x89PNG\r\n\x1a\n"
        )
        assert not any("__pycache__" in name or name.endswith(".pyc") for name in names)
