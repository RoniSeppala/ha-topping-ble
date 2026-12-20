"""Opt-in absolute power and mute controls."""

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .coordinator import ToppingConfigEntry
from .entity import ToppingEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Register the switch regardless of the control option."""
    async_add_entities(
        [
            MuteControl(entry.runtime_data, "mute_control"),
            PowerControl(entry.runtime_data, "power_control"),
        ]
    )


class MuteControl(ToppingEntity, SwitchEntity):
    """Reflect confirmed mute state and issue explicit commands."""

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.control_available

    @property
    def is_on(self) -> bool | None:
        if self.coordinator.data is None:
            return None
        value = self.coordinator.data.raw["is_mute"]
        return bool(value) if value in (0, 1) else None

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self.coordinator.async_set_mute(1)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self.coordinator.async_set_mute(0)


class PowerControl(ToppingEntity, SwitchEntity):
    """Reflect confirmed awake/standby state."""

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.available_for(256)

    @property
    def is_on(self) -> bool | None:
        if self.coordinator.data is None:
            return None
        value = self.coordinator.data.raw["is_on"]
        return bool(value) if value in (0, 1) else None

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self.coordinator.async_set_power(1)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self.coordinator.async_set_power(0)
