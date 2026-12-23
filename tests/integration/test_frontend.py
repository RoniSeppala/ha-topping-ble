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

from custom_components.topping_ble.const import CONF_MONITORING_ENABLED, DOMAIN

from .conftest import SECOND, Simulation, advertise, create_entry

COMPONENT = Path(__file__).parents[2] / "custom_components/topping_ble"
VERSION = json.loads((COMPONENT / "manifest.json").read_text(encoding="utf-8"))[
    "version"
]
MODULE = f"/topping_ble/topping-ble-card.js?v={VERSION}"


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
    card = COMPONENT / "frontend/topping-ble-card.js"
    assert await response.read() == card.read_bytes()
    # Only the card itself is public.
    for path in ("/topping_ble/", "/topping_ble/manifest.json"):
        assert (await client.get(path)).status == 404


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
