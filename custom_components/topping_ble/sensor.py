"""Read-only TOPPING DX5 II settings."""

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Expose the known input label and raw protocol values."""
    async_add_entities(
        ToppingSensor(entry.runtime_data, key, field)
        for key, field in (
            ("volume_raw", "volume"),
            ("input", "input_type"),
            ("input_code_raw", "input_type"),
            ("output_code_raw", "output_type"),
            ("headphone_gain_code_raw", "headphone_gain"),
        )
    )


class ToppingSensor(ToppingEntity, SensorEntity):
    """One read-only setting from the shared status snapshot."""

    def __init__(self, coordinator: ToppingCoordinator, key: str, field: str) -> None:
        super().__init__(coordinator, key)
        self._field = field

    @property
    def native_value(self) -> int | str | None:
        if self.translation_key == "input":
            return self.coordinator.data.input_name
        value = self.coordinator.data.raw[self._field]
        assert isinstance(value, int)
        return value
