"""Fixtures for isolated Home Assistant integration tests."""

from collections.abc import AsyncIterator

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry, entity_registry

from custom_components.topping_ble.const import DOMAIN


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """Provide a temporary configuration directory for each test."""
    return hass_tmp_config_dir


@pytest.fixture(autouse=True)
async def verify_isolation(hass: HomeAssistant) -> AsyncIterator[None]:
    """Check that tests leave no TOPPING devices, entities or Bluetooth setup."""
    yield
    assert not device_registry.async_get(hass).devices
    assert not entity_registry.async_get(hass).entities
    assert not hass.states.async_all()
    assert "bluetooth" not in hass.config.components
    assert DOMAIN not in hass.data
