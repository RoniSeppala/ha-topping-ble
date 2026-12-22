"""Opt-in on and off controls."""

from collections.abc import Awaitable, Callable
from functools import partial
from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingEntity
from .protocol import (
    CMD_MUTE,
    CMD_PEQ_ENABLE,
    CMD_POWER,
    CONTROL_ARGUMENTS,
    SETTING_SWITCHES,
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Register every switch regardless of the control option."""
    coordinator = entry.runtime_data
    async_add_entities(
        [
            ToppingSwitch(
                coordinator, "mute_control", CMD_MUTE, coordinator.async_set_mute
            ),
            ToppingSwitch(
                coordinator, "power_control", CMD_POWER, coordinator.async_set_power
            ),
            ToppingSwitch(
                coordinator,
                "peq_control",
                CMD_PEQ_ENABLE,
                partial(coordinator.async_set_setting, CMD_PEQ_ENABLE),
            ),
            *(
                ToppingSwitch(
                    coordinator,
                    f"{field}_control",
                    command,
                    partial(coordinator.async_set_setting, command),
                    EntityCategory.CONFIG,
                )
                for command, field in SETTING_SWITCHES.items()
            ),
        ]
    )


class ToppingSwitch(ToppingEntity, SwitchEntity):
    """Reflect a confirmed setting and issue explicit commands."""

    def __init__(
        self,
        coordinator: ToppingCoordinator,
        key: str,
        command: int,
        setter: Callable[[int], Awaitable[None]],
        category: EntityCategory | None = None,
    ) -> None:
        super().__init__(coordinator, key)
        self._command = command
        self._field = CONTROL_ARGUMENTS[command][0]
        self._setter = setter
        self._attr_entity_category = category

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.available_for(self._command)

    @property
    def is_on(self) -> bool | None:
        return self._flag(self._field)

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._setter(1)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._setter(0)
