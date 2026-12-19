"""Configuration flow for TOPPING BLE."""

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN


class ToppingBleConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle configuration requests for TOPPING BLE."""

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Abort manual setup until device configuration is supported."""
        return self.async_abort(reason="setup_under_development")
