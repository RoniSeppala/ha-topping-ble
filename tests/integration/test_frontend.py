"""Check that Home Assistant serves the dashboard card and loads it."""

import json
from pathlib import Path

from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from pytest_homeassistant.typing import (  # type: ignore[import-untyped]
    ClientSessionGenerator,
)
from yarl import URL

from custom_components.topping_control.const import CONF_MONITORING_ENABLED, DOMAIN

from .conftest import SECOND, Simulation, advertise, create_entry

COMPONENT = Path(__file__).parents[2] / "custom_components/topping_control"
VERSION = json.loads((COMPONENT / "manifest.json").read_text(encoding="utf-8"))[
    "version"
]
MODULE = f"/topping_control/topping-control-card.js?v={VERSION}"


async def test_card_is_served(
    hass: HomeAssistant,
    simulation: Simulation,
    hass_client_no_auth: ClientSessionGenerator,
) -> None:
    """The browser loads the module before it can send any credentials."""
    assert await async_setup_component(hass, DOMAIN, {})
    assert hass.data[DATA_EXTRA_MODULE_URL].urls == {MODULE}
    client = await hass_client_no_auth()
    response = await client.get(MODULE)
    assert response.status == 200
    assert response.content_type in ("text/javascript", "application/javascript")
    card = COMPONENT / "frontend/topping-control-card.js"
    assert await response.read() == card.read_bytes()
    # Only the card and its texts are public.
    for path in ("/topping_control/", "/topping_control/manifest.json"):
        assert (await client.get(path)).status == 404


async def test_card_texts_are_served(
    hass: HomeAssistant,
    simulation: Simulation,
    hass_client_no_auth: ClientSessionGenerator,
) -> None:
    """The card finds the file of a language next to itself."""
    assert await async_setup_component(hass, DOMAIN, {})
    client = await hass_client_no_auth()
    folder = COMPONENT / "frontend/translations"
    files = sorted(folder.glob("*.json"))
    assert files
    for file in files:
        response = await client.get(
            f"/topping_control/translations/{file.name}?v={VERSION}"
        )
        assert response.status == 200
        assert response.content_type == "application/json"
        assert await response.read() == file.read_bytes()
    # A missing language has to be an error, so that the card shows English.
    assert (await client.get("/topping_control/translations/xx.json")).status == 404
    # The folder shows no list of its files, and nothing outside it.
    assert (await client.get("/topping_control/translations/")).status in (403, 404)
    for path in ("%2e%2e/LICENSE-lit.txt", "..%2f..%2fmanifest.json"):
        response = await client.get(
            URL(f"/topping_control/translations/{path}", encoded=True)
        )
        assert response.status in (400, 403, 404)


async def test_card_without_a_reachable_device(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """A dashboard must find the card while the entry cannot be set up."""
    entry = create_entry(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    assert hass.data[DATA_EXTRA_MODULE_URL].urls == {MODULE}
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_card_is_loaded_once(hass: HomeAssistant, simulation: Simulation) -> None:
    """Several entries and a reload share one registration."""
    paused: dict[str, object] = {CONF_MONITORING_ENABLED: False}
    advertise(hass)
    entries = [
        create_entry(hass, options=paused),
        create_entry(hass, SECOND, options=paused),
    ]
    assert await hass.config_entries.async_setup(entries[0].entry_id)
    await hass.async_block_till_done()
    assert await hass.config_entries.async_reload(entries[0].entry_id)
    assert {entry.state for entry in entries} == {ConfigEntryState.LOADED}
    assert hass.data[DATA_EXTRA_MODULE_URL].urls == {MODULE}
    for entry in entries:
        assert await hass.config_entries.async_unload(entry.entry_id)
