"""Actions of the integration."""

from collections.abc import Callable
from typing import Any

import probatio
from homeassistant.components.sensor import DOMAIN as SENSOR_DOMAIN
from homeassistant.components.sensor import SensorEntity
from homeassistant.core import (
    EntityServiceResponse,
    HomeAssistant,
    ServiceCall,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_register_batched_platform_entity_service

from .const import DOMAIN
from .errors import ErrorText, translated
from .peq_edit import CHANNELS, TYPES, PeqChange
from .sensor import PEQ_SLOTS, ToppingEnabledChoicesSensor, ToppingPeqBoostSensor

_PEQ_FIELDS: dict[str | probatio.Marker, Any] = {
    probatio.Optional("slot"): probatio.In(PEQ_SLOTS),
    probatio.Optional("channel", default="both"): probatio.In(list(CHANNELS)),
    probatio.Optional("enabled"): cv.boolean,
    # The ranges of all numbers are checked with a translated error.
    probatio.Optional("gain"): object,
}
_FILTER_FIELDS: dict[str | probatio.Marker, Any] = {
    **_PEQ_FIELDS,
    probatio.Required("filter"): object,
    probatio.Optional("type"): probatio.In(list(TYPES)),
    probatio.Optional("frequency"): object,
    probatio.Optional("q"): object,
}
_ADD_FIELDS: dict[str | probatio.Marker, Any] = {
    # Its length and characters are checked with a translated error, like the text.
    probatio.Required("name"): cv.string,
    probatio.Optional("text"): cv.string,
}
_RENAME_FIELDS: dict[str | probatio.Marker, Any] = {
    probatio.Required("slot"): probatio.In(PEQ_SLOTS),
    probatio.Required("name"): cv.string,
}


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register the actions once, independently of the configuration entries."""
    async_register_batched_platform_entity_service(
        hass,
        DOMAIN,
        "set_enabled_choices",
        entity_domain=SENSOR_DOMAIN,
        schema={probatio.Required("choices"): probatio.All(cv.ensure_list, [str])},
        func=_async_set_enabled_choices,
    )
    async_register_batched_platform_entity_service(
        hass,
        DOMAIN,
        "set_peq_filter",
        entity_domain=SENSOR_DOMAIN,
        schema=_FILTER_FIELDS,
        func=_async_set_peq_filter,
    )
    async_register_batched_platform_entity_service(
        hass,
        DOMAIN,
        "set_peq_preamp",
        entity_domain=SENSOR_DOMAIN,
        schema=_PEQ_FIELDS,
        func=_async_set_peq_preamp,
    )
    async_register_batched_platform_entity_service(
        hass,
        DOMAIN,
        "add_peq_profile",
        entity_domain=SENSOR_DOMAIN,
        schema=_ADD_FIELDS,
        func=_async_add_peq_profile,
    )
    async_register_batched_platform_entity_service(
        hass,
        DOMAIN,
        "rename_peq_profile",
        entity_domain=SENSOR_DOMAIN,
        schema=_RENAME_FIELDS,
        func=_async_rename_peq_profile,
    )
    async_register_batched_platform_entity_service(
        hass,
        DOMAIN,
        "export_peq_profile",
        entity_domain=SENSOR_DOMAIN,
        schema=None,
        func=_async_export_peq_profile,
        supports_response=SupportsResponse.ONLY,
    )


async def _async_set_enabled_choices(
    entities: list[SensorEntity], call: ServiceCall
) -> None:
    """Check every target before the first change, for example of a whole device."""
    changes: list[tuple[ToppingEnabledChoicesSensor, int]] = []
    for entity in entities:
        if not isinstance(entity, ToppingEnabledChoicesSensor):
            raise translated(
                ServiceValidationError,
                ErrorText("no_choices", {"entity_id": entity.entity_id}),
            )
        changes.append((entity, entity.mask_of(call.data["choices"])))
    for sensor, mask in changes:
        sensor.async_set_context(call.context)
        await sensor.async_set_mask(mask)


async def _async_set_peq_filter(
    entities: list[SensorEntity], call: ServiceCall
) -> None:
    await _async_change_peq(
        entities, call, lambda sensor: sensor.edit_of(call.data, preamp=False)
    )


async def _async_set_peq_preamp(
    entities: list[SensorEntity], call: ServiceCall
) -> None:
    await _async_change_peq(
        entities, call, lambda sensor: sensor.edit_of(call.data, preamp=True)
    )


async def _async_add_peq_profile(
    entities: list[SensorEntity], call: ServiceCall
) -> None:
    await _async_change_peq(
        entities, call, lambda sensor: sensor.added_profile(call.data)
    )


async def _async_rename_peq_profile(
    entities: list[SensorEntity], call: ServiceCall
) -> None:
    await _async_change_peq(
        entities, call, lambda sensor: sensor.renamed_profile(call.data)
    )


async def _async_export_peq_profile(
    entities: list[SensorEntity], call: ServiceCall
) -> EntityServiceResponse:
    return {
        sensor.entity_id: sensor.exported_profile() for sensor in _peq_sensors(entities)
    }


def _peq_sensors(entities: list[SensorEntity]) -> list[ToppingPeqBoostSensor]:
    """Return the targets, or refuse all of them because of a wrong one."""
    sensors: list[ToppingPeqBoostSensor] = []
    for entity in entities:
        if not isinstance(entity, ToppingPeqBoostSensor):
            raise translated(
                ServiceValidationError,
                ErrorText("no_peq", {"entity_id": entity.entity_id}),
            )
        sensors.append(entity)
    return sensors


async def _async_change_peq(
    entities: list[SensorEntity],
    call: ServiceCall,
    change_of: Callable[[ToppingPeqBoostSensor], PeqChange],
) -> None:
    """Check every target before the first change."""
    changes = [(sensor, change_of(sensor)) for sensor in _peq_sensors(entities)]
    for sensor, change in changes:
        sensor.async_set_context(call.context)
        await sensor.async_change(change)
