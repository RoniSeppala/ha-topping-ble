"""Read-only TOPPING DX5 II power and mute state."""

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Expose the two binary status values."""
    async_add_entities(
        ToppingBinarySensor(entry.runtime_data, key, field)
        for key, field in (("power", "is_on"), ("mute", "is_mute"))
    )


class ToppingBinarySensor(ToppingEntity, BinarySensorEntity):
    """One binary status from the shared status snapshot."""

    def __init__(self, coordinator: ToppingCoordinator, key: str, field: str) -> None:
        super().__init__(coordinator, key)
        self._field = field

    @property
    def is_on(self) -> bool | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        value = status.raw[self._field]
        return bool(value) if value in (0, 1) else None
