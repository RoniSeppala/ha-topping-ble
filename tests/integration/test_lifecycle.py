"""Exercise synthetic entries through Home Assistant's entry manager."""

from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import MockConfigEntry  # type: ignore[import-untyped]

from custom_components.topping_ble.const import DOMAIN


def assert_entry_state(entry: ConfigEntry, expected: ConfigEntryState) -> None:
    """Check state after Home Assistant has performed a lifecycle transition."""
    assert entry.state is expected


async def test_loaded_entry_isolation(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(domain=DOMAIN)
    entry.add_to_hass(hass)

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(entry, ConfigEntryState.LOADED)
    # The isolation fixture checks registries before the upstream fixture unloads it.


async def test_entry_lifecycle(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(domain=DOMAIN)
    entry.add_to_hass(hass)
    entries = hass.config_entries

    assert_entry_state(entry, ConfigEntryState.NOT_LOADED)
    assert await entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(entry, ConfigEntryState.LOADED)

    assert await entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(entry, ConfigEntryState.LOADED)

    assert await entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(entry, ConfigEntryState.NOT_LOADED)

    assert await entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(entry, ConfigEntryState.LOADED)

    assert await entries.async_remove(entry.entry_id) == {"require_restart": False}
    await hass.async_block_till_done()
    assert not entries.async_entries(DOMAIN)


async def test_independent_entries(hass: HomeAssistant) -> None:
    first = MockConfigEntry(domain=DOMAIN, unique_id="synthetic-first")
    second = MockConfigEntry(domain=DOMAIN, unique_id="synthetic-second")
    first.add_to_hass(hass)
    second.add_to_hass(hass)
    entries = hass.config_entries

    assert_entry_state(first, ConfigEntryState.NOT_LOADED)
    assert_entry_state(second, ConfigEntryState.NOT_LOADED)
    # Initial component setup loads every registered entry for the domain.
    assert await entries.async_setup(first.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(first, ConfigEntryState.LOADED)
    assert_entry_state(second, ConfigEntryState.LOADED)

    assert await entries.async_unload(first.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(first, ConfigEntryState.NOT_LOADED)
    assert_entry_state(second, ConfigEntryState.LOADED)

    assert await entries.async_unload(second.entry_id)
    await hass.async_block_till_done()
    assert_entry_state(second, ConfigEntryState.NOT_LOADED)
