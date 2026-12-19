"""Exercise discovery and manual configuration through Home Assistant."""

from homeassistant import config_entries, loader
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers.translation import async_get_translations

from custom_components.topping_ble.const import DOMAIN


async def test_integration_discovery(hass: HomeAssistant) -> None:
    integration = await loader.async_get_integration(hass, DOMAIN)

    assert not integration.is_built_in
    assert integration.manifest["domain"] == DOMAIN
    assert integration.manifest["name"] == "TOPPING BLE"
    assert integration.manifest["integration_type"] == "device"
    assert integration.manifest["config_flow"] is True
    assert integration.manifest["version"] == "0.0.0"


async def test_user_flow(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "setup_under_development"
    translations = await async_get_translations(hass, "en", "config", {DOMAIN})
    assert (
        translations[f"component.{DOMAIN}.config.abort.{result['reason']}"]
        == "Device setup is still under development."
    )
    assert not hass.config_entries.async_entries(DOMAIN)
    assert not hass.config_entries.flow.async_progress_by_handler(DOMAIN)


async def test_repeated_and_unexpected_input(hass: HomeAssistant) -> None:
    for data in (None, {"unexpected": 42}, None):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": config_entries.SOURCE_USER}, data=data
        )

        assert result["type"] is FlowResultType.ABORT
        assert result["reason"] == "setup_under_development"
        assert not hass.config_entries.async_entries(DOMAIN)
        assert not hass.config_entries.flow.async_progress_by_handler(DOMAIN)
