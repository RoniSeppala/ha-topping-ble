"""Configuration flow for TOPPING BLE."""

import asyncio
import re
from typing import Any

import probatio
from homeassistant.components import bluetooth
from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.const import CONF_ADDRESS
from homeassistant.core import callback

from .const import DOMAIN
from .protocol import DeviceStatus
from .transport import (
    CommunicationError,
    DeviceUnavailable,
    IncompatibleDevice,
    async_get_status,
)


def _matches_name(name: str | None) -> bool:
    """Use the experimentally established probe's advertised-name rule."""
    return (
        re.fullmatch(
            r"(TOPPING)?DX5(II|2)", re.sub("[^A-Z0-9]", "", (name or "").upper())
        )
        is not None
    )


class ToppingBleConfigFlow(ConfigFlow, domain=DOMAIN):
    """Allow explicit selection of a connectable DX5 II candidate."""

    def __init__(self) -> None:
        self._candidates: dict[str, str] = {}
        self._validation: asyncio.Task[DeviceStatus] | None = None
        self._discovered_address: str | None = None

    @callback
    def async_remove(self) -> None:
        """Cancel an active validation when Home Assistant removes the flow."""
        if self._validation is not None:
            self._validation.cancel()

    def _show_selection(self, errors: dict[str, str]) -> ConfigFlowResult:
        return self.async_show_form(
            step_id="user",
            data_schema=probatio.Schema(
                {probatio.Required(CONF_ADDRESS): probatio.In(self._candidates)}
            ),
            errors=errors,
        )

    def _connectable_candidates(self) -> dict[str, str]:
        return {
            info.address.upper(): f"DX5 II ({info.address.upper()})"
            for info in bluetooth.async_discovered_service_info(
                self.hass, connectable=True
            )
            if info.connectable
            and (_matches_name(info.name) or _matches_name(info.device.name))
        }

    async def _validate(self, address: str) -> str | None:
        """Validate only the confirmed address and translate failures."""
        self._validation = self.hass.async_create_task(
            async_get_status(self.hass, address),
            "TOPPING BLE device validation",
        )
        try:
            await self._validation
        except DeviceUnavailable:
            return "device_unavailable"
        except IncompatibleDevice:
            return "incompatible_device"
        except CommunicationError:
            return "cannot_connect"
        finally:
            self._validation = None
        return None

    def _create_entry(self, address: str) -> ConfigFlowResult:
        return self.async_create_entry(
            title="TOPPING DX5 II", data={CONF_ADDRESS: address}
        )

    async def async_step_bluetooth(
        self, discovery_info: bluetooth.BluetoothServiceInfoBleak
    ) -> ConfigFlowResult:
        """Offer a discovered device without connecting or transmitting."""
        if not (
            _matches_name(discovery_info.name)
            or _matches_name(discovery_info.device.name)
        ):
            return self.async_abort(reason="incompatible_device")
        address = discovery_info.address.upper()
        if not discovery_info.connectable:
            return self.async_abort(reason="no_connectable_path")
        await self.async_set_unique_id(address)
        self._abort_if_unique_id_configured()
        self._discovered_address = address
        self.context["title_placeholders"] = {"name": f"DX5 II ({address})"}
        return await self.async_step_bluetooth_confirm()

    async def async_step_bluetooth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Confirm the displayed address before making any connection."""
        address = self._discovered_address
        assert address is not None
        errors: dict[str, str] = {}
        if self._validation is not None:
            errors["base"] = "validation_in_progress"
        elif user_input is not None:
            self._abort_if_unique_id_configured()
            if address not in self._connectable_candidates():
                errors["base"] = "device_unavailable"
            elif (error := await self._validate(address)) is not None:
                errors["base"] = error
            else:
                return self._create_entry(address)
        self._set_confirm_only()
        return self.async_show_form(
            step_id="bluetooth_confirm",
            description_placeholders={"address": address},
            errors=errors,
        )

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Select and validate a device with a read-only status transaction."""
        if self._validation is not None:
            return self._show_selection({"base": "validation_in_progress"})
        if not bluetooth.async_scanner_count(self.hass, connectable=True):
            return self.async_abort(reason="no_adapters")
        candidates = self._connectable_candidates()
        errors: dict[str, str] = {}
        if user_input is not None:
            address = user_input.get(CONF_ADDRESS)
            if (
                not isinstance(address, str)
                or address not in self._candidates
                or address not in candidates
            ):
                errors["base"] = "device_unavailable"
            else:
                await self.async_set_unique_id(address)
                self._abort_if_unique_id_configured()
                if (error := await self._validate(address)) is None:
                    return self._create_entry(address)
                errors["base"] = error
                await self.async_set_unique_id(None)
        if candidates or not self._candidates:
            self._candidates = dict(sorted(candidates.items()))
        if not self._candidates:
            return self.async_abort(reason="no_devices")
        return self._show_selection(errors)
