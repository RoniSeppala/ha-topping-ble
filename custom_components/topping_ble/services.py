"""Actions of the integration."""

import probatio
from homeassistant.components.sensor import DOMAIN as SENSOR_DOMAIN
from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_register_batched_platform_entity_service

from .const import DOMAIN
from .sensor import ToppingEnabledChoicesSensor


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register the action once, independently of the configuration entries."""
    async_register_batched_platform_entity_service(
        hass,
        DOMAIN,
        "set_enabled_choices",
        entity_domain=SENSOR_DOMAIN,
        schema={probatio.Required("choices"): probatio.All(cv.ensure_list, [str])},
        func=_async_set_enabled_choices,
    )


async def _async_set_enabled_choices(
    entities: list[SensorEntity], call: ServiceCall
) -> None:
    """Check every target before the first change, for example of a whole device."""
    changes: list[tuple[ToppingEnabledChoicesSensor, int]] = []
    for entity in entities:
        if not isinstance(entity, ToppingEnabledChoicesSensor):
            raise ServiceValidationError(
                f"{entity.entity_id} has no choices to enable; select one of the "
                "sensors for enabled inputs, outputs, PCM filters, PEQ slots or "
                "crossfeed presets"
            )
        changes.append((entity, entity.mask_of(call.data["choices"])))
    for sensor, mask in changes:
        sensor.async_set_context(call.context)
        await sensor.async_set_mask(mask)
