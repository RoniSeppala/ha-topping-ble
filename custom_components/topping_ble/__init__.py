"""Home Assistant integration for TOPPING BLE devices."""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from homeassistant.core import Event, HomeAssistant

    from .coordinator import ToppingConfigEntry

_LOGGER = logging.getLogger(__name__)


async def async_setup_entry(hass: HomeAssistant, entry: ToppingConfigEntry) -> bool:
    """Require a successful status update and start entry-owned polling."""
    from homeassistant.const import CONF_ADDRESS, EVENT_HOMEASSISTANT_STOP, Platform
    from homeassistant.exceptions import ConfigEntryError

    from .coordinator import ToppingCoordinator

    address = entry.data.get(CONF_ADDRESS)
    if not isinstance(address, str) or not address:
        raise ConfigEntryError("Missing configured device address")
    if entry.unique_id != address.upper():
        raise ConfigEntryError("Configured device identity is inconsistent")
    coordinator = ToppingCoordinator(hass, entry, address.upper())

    async def on_stop(_: Event) -> None:
        await coordinator.async_shutdown()

    entry.async_on_unload(hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, on_stop))
    try:
        if coordinator.monitoring_enabled:
            await coordinator.async_config_entry_first_refresh()
            _LOGGER.debug("Initial entry refresh succeeded")
        entry.runtime_data = coordinator
        await hass.config_entries.async_forward_entry_setups(
            entry,
            [
                Platform.SENSOR,
                Platform.BINARY_SENSOR,
                Platform.BUTTON,
                Platform.SWITCH,
                Platform.NUMBER,
                Platform.SELECT,
            ],
        )
    except BaseException:
        # A concurrent shutdown can be awaiting cancellation of this setup task.
        if not coordinator.stopping:
            await coordinator.async_shutdown()
        raise
    _LOGGER.debug("Entry platforms set up")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ToppingConfigEntry) -> bool:
    """Release the entry's active transaction and scheduled updates."""
    from homeassistant.const import Platform

    await entry.runtime_data.async_shutdown()
    if not await hass.config_entries.async_unload_platforms(
        entry,
        [
            Platform.SENSOR,
            Platform.BINARY_SENSOR,
            Platform.BUTTON,
            Platform.SWITCH,
            Platform.NUMBER,
            Platform.SELECT,
        ],
    ):
        return False
    _LOGGER.debug("Entry unloaded")
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ToppingConfigEntry) -> None:
    """Retry any unresolved cleanup, including for entries already unloaded."""
    from homeassistant.const import CONF_ADDRESS

    from .transport import async_retry_cleanup

    address = entry.data.get(CONF_ADDRESS)
    if isinstance(address, str) and entry.unique_id == address.upper():
        await async_retry_cleanup(hass, address)
        _LOGGER.debug("Entry removal cleanup attempted")
