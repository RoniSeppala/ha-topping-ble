"""Configuration flow for TOPPING Control."""

import asyncio
import logging
import re
from typing import Any

import probatio
from homeassistant.components import bluetooth
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
    OptionsFlowWithReload,
)
from homeassistant.const import CONF_ADDRESS
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectSelector,
    SelectSelectorConfig,
)

from .const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    CONF_LOUD_CHANGES,
    CONF_MAX_PEQ_BOOST,
    CONF_MONITORING_ENABLED,
    CONF_POLLING_MODE,
    CONNECTION_FRESH,
    CONNECTION_PERSISTENT,
    DEFAULT_CONNECTION_MODE,
    DEFAULT_CONTROL_ENABLED,
    DEFAULT_LOUD_CHANGES,
    DEFAULT_MAX_PEQ_BOOST,
    DEFAULT_MONITORING_ENABLED,
    DEFAULT_POLLING_MODE,
    DOMAIN,
    LOUD_ANY,
    LOUD_LIMITS,
    LOUD_MUTED,
    PEQ_BOOST_LIMITS,
    POLLING_INTERVALS,
)
from .control import DEFAULT_VOLUME_LIMIT, LIMIT_KEYS, volume_to_raw
from .peq_edit import maximum_boost
from .protocol import DeviceStatus, ProtocolError
from .transport import (
    CommunicationError,
    DeviceUnavailable,
    IncompatibleDevice,
    async_get_status,
)

_LOGGER = logging.getLogger(__name__)


def _matches_name(name: str | None) -> bool:
    """Use the experimentally established probe's advertised-name rule."""
    return (
        re.fullmatch(
            r"(TOPPING)?DX5(II|2)", re.sub("[^A-Z0-9]", "", (name or "").upper())
        )
        is not None
    )


def _choice(option: str, values: list[str]) -> SelectSelector:
    """Offer the stored values of an option with translated texts."""
    return SelectSelector(SelectSelectorConfig(options=values, translation_key=option))


class ToppingControlConfigFlow(ConfigFlow, domain=DOMAIN):
    """Allow explicit selection of a connectable DX5 II candidate."""

    def __init__(self) -> None:
        self._candidates: dict[str, str] = {}
        self._validation: asyncio.Task[DeviceStatus] | None = None
        self._discovered_address: str | None = None

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the monitoring options flow."""
        return ToppingOptionsFlow()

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

    def _is_connectable(self, address: str) -> bool:
        """Check a device that was already recognised, whatever its name is now.

        Just after power-on the DX5 II advertises as QCC5125, and the Bluetooth
        integration keeps the longer of two names.
        """
        return any(
            info.connectable and info.address.upper() == address
            for info in bluetooth.async_discovered_service_info(
                self.hass, connectable=True
            )
        )

    async def _validate(self, address: str) -> str | None:
        """Validate only the confirmed address and translate failures."""
        _LOGGER.debug("Confirmed device: starting validation")
        self._validation = self.hass.async_create_task(
            async_get_status(self.hass, address, purpose="validation"),
            "TOPPING Control device validation",
        )
        try:
            await self._validation
        except CommunicationError as error:
            if error.cleanup_failed:
                result = "cleanup_failed"
            elif isinstance(error, DeviceUnavailable):
                result = "device_unavailable"
            elif isinstance(error, IncompatibleDevice):
                result = "incompatible_device"
            elif error.stage != "response":
                result = "cannot_connect"
            elif error.reason == "unsupported_sequence":
                result = "unsupported_fragmentation"
            elif error.reason in (
                "no_response",
                "no_matching_response",
                "incomplete_header",
                "incomplete_body",
                "incomplete_fragments",
            ):
                result = "response_timeout"
            elif error.reason in (
                "disconnected",
                "backend_failure",
                "backend_cancelled",
                "backend_timeout",
            ):
                result = "cannot_connect"
            else:
                result = "invalid_response"
            _LOGGER.debug("Configuration validation failed: %s (%s)", result, error)
            return result
        except asyncio.CancelledError:
            _LOGGER.debug("Configuration validation cancelled")
            raise
        finally:
            self._validation = None
        _LOGGER.debug("Configuration validation succeeded")
        return None

    def _create_entry(self, address: str) -> ConfigFlowResult:
        # New entries start with a visible, editable quiet limit on every
        # output so that enabling control never leaves volume uncapped. The mode is
        # stored, because entries without one were created with the fresh mode.
        return self.async_create_entry(
            title="TOPPING DX5 II",
            data={CONF_ADDRESS: address},
            options={
                CONF_CONNECTION_MODE: CONNECTION_PERSISTENT,
                **dict.fromkeys(LIMIT_KEYS, DEFAULT_VOLUME_LIMIT),
            },
        )

    async def async_step_bluetooth(
        self, discovery_info: bluetooth.BluetoothServiceInfoBleak
    ) -> ConfigFlowResult:
        """Offer a discovered device without connecting or transmitting."""
        if not (
            _matches_name(discovery_info.name)
            or _matches_name(discovery_info.device.name)
        ):
            _LOGGER.debug("Discovery rejected: incompatible advertised model")
            return self.async_abort(reason="incompatible_device")
        address = discovery_info.address.upper()
        if not discovery_info.connectable:
            _LOGGER.debug("Discovery rejected: no connectable path")
            return self.async_abort(reason="no_connectable_path")
        await self.async_set_unique_id(address)
        self._abort_if_unique_id_configured()
        _LOGGER.debug("Discovery accepted: awaiting confirmation")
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
            if not self._is_connectable(address):
                _LOGGER.debug("Confirmed discovery no longer connectable")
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
            _LOGGER.debug("Manual selection: no connectable adapters")
            return self.async_abort(reason="no_adapters")
        candidates = self._connectable_candidates()
        _LOGGER.debug("Manual selection: connectable candidates=%d", len(candidates))
        errors: dict[str, str] = {}
        if user_input is not None:
            address = user_input.get(CONF_ADDRESS)
            if (
                not isinstance(address, str)
                or address not in self._candidates
                or not self._is_connectable(address)
            ):
                _LOGGER.debug("Manual selection unavailable or invalid")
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


class ToppingOptionsFlow(OptionsFlowWithReload):
    """Configure the monitoring schedule and temporary pause."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Apply changed settings through the native entry reload lifecycle."""
        options = self.config_entry.options
        current = {
            CONF_CONTROL_ENABLED: options.get(
                CONF_CONTROL_ENABLED, DEFAULT_CONTROL_ENABLED
            ),
            CONF_CONNECTION_MODE: options.get(
                CONF_CONNECTION_MODE, DEFAULT_CONNECTION_MODE
            ),
            CONF_POLLING_MODE: options.get(CONF_POLLING_MODE, DEFAULT_POLLING_MODE),
            CONF_MONITORING_ENABLED: options.get(
                CONF_MONITORING_ENABLED, DEFAULT_MONITORING_ENABLED
            ),
            CONF_LOUD_CHANGES: options.get(CONF_LOUD_CHANGES, DEFAULT_LOUD_CHANGES),
            CONF_MAX_PEQ_BOOST: maximum_boost(options),
        }
        schema = probatio.Schema(
            {
                probatio.Required(
                    CONF_MONITORING_ENABLED, default=current[CONF_MONITORING_ENABLED]
                ): bool,
                probatio.Required(
                    CONF_CONNECTION_MODE, default=current[CONF_CONNECTION_MODE]
                ): _choice(
                    CONF_CONNECTION_MODE, [CONNECTION_FRESH, CONNECTION_PERSISTENT]
                ),
                probatio.Required(
                    CONF_POLLING_MODE, default=current[CONF_POLLING_MODE]
                ): _choice(CONF_POLLING_MODE, list(POLLING_INTERVALS)),
                probatio.Required(
                    CONF_CONTROL_ENABLED, default=current[CONF_CONTROL_ENABLED]
                ): bool,
                probatio.Required(
                    CONF_LOUD_CHANGES, default=current[CONF_LOUD_CHANGES]
                ): _choice(CONF_LOUD_CHANGES, [LOUD_MUTED, LOUD_LIMITS, LOUD_ANY]),
                # Suggested rather than default values: the frontend omits a
                # cleared field, which must unset the limit, not restore it.
                **{probatio.Optional(key): str for key in LIMIT_KEYS},
                # Without a default for the same reason: a cleared field allows no boost.
                probatio.Optional(CONF_MAX_PEQ_BOOST): NumberSelector(
                    NumberSelectorConfig(
                        min=PEQ_BOOST_LIMITS[0],
                        max=PEQ_BOOST_LIMITS[1],
                        step=0.5,
                        unit_of_measurement="dB",
                        mode=NumberSelectorMode.BOX,
                    )
                ),
            }
        )
        schema = self.add_suggested_values_to_schema(
            schema,
            {
                CONF_MAX_PEQ_BOOST: current[CONF_MAX_PEQ_BOOST],
                **{
                    key: str(-options[key] / 2)
                    for key in LIMIT_KEYS
                    if type(options.get(key)) is int and 0 <= options[key] <= 198
                },
            },
        )
        if user_input is not None:
            updated = {
                **options,
                CONF_MAX_PEQ_BOOST: DEFAULT_MAX_PEQ_BOOST,
                **user_input,
            }
            errors: dict[str, str] = {}
            for key in LIMIT_KEYS:
                if user_input.get(key, "").strip() == "":
                    updated.pop(key, None)
                else:
                    try:
                        updated[key] = volume_to_raw(user_input[key])
                    except ProtocolError:
                        errors[key] = "invalid_volume_limit"
            if errors:
                return self.async_show_form(
                    step_id="init", data_schema=schema, errors=errors
                )
            if all(updated.get(key) == value for key, value in current.items()) and all(
                updated.get(key) == options.get(key) for key in LIMIT_KEYS
            ):
                return self.async_create_entry(data=dict(options))
            return self.async_create_entry(data=updated)
        return self.async_show_form(step_id="init", data_schema=schema)
