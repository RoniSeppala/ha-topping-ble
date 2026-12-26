"""Opt-in on and off controls."""

from collections.abc import Awaitable, Callable
from functools import partial
from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingControl
from .protocol import (
    CMD_MUTE,
    CMD_PEQ_ENABLE,
    CMD_POWER,
    CONTROL_ARGUMENTS,
    RANGE_OPTIONS,
    SETTING_SWITCHES,
)

# No limit here: the coordinator sends one change at a time, and a limit of Home
# Assistant would make mute wait behind the changes that it has to overtake.
PARALLEL_UPDATES = 0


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
            *(
                RangeSwitch(coordinator, command, field, bit, label)
                for command, (field, labels) in RANGE_OPTIONS.items()
                for bit, label in labels.items()
            ),
        ]
    )


class ToppingSwitch(ToppingControl, SwitchEntity):
    """Reflect a setting and issue explicit commands."""

    def __init__(
        self,
        coordinator: ToppingCoordinator,
        key: str,
        command: int,
        setter: Callable[[int], Awaitable[None]],
        category: EntityCategory | None = None,
    ) -> None:
        super().__init__(coordinator, key, command)
        self._field = CONTROL_ARGUMENTS[command][0]
        self._setter = setter
        self._attr_entity_category = category

    @property
    def is_on(self) -> bool | None:
        value = self._shown(self._field)
        return bool(value) if value in (0, 1) else None

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._setter(1)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._setter(0)


class RangeSwitch(ToppingControl, SwitchEntity):
    """Enable or disable one input, output, filter, PEQ slot or crossfeed preset."""

    _attr_entity_category = EntityCategory.CONFIG
    _attr_entity_registry_enabled_default = False

    def __init__(
        self,
        coordinator: ToppingCoordinator,
        command: int,
        field: str,
        bit: int,
        label: str,
    ) -> None:
        super().__init__(coordinator, f"{field}_{bit}_control", command)
        self._attr_translation_key = f"{field}_control"
        self._attr_translation_placeholders = {"choice": label}
        self._field = field
        self._choice: int = bit

    @property
    def is_on(self) -> bool | None:
        if (requested := self._requested) is not None:
            return bool(requested)
        mask = self.coordinator.reported(self._field)
        return bool(mask & (1 << self._choice)) if type(mask) is int else None

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        # All switches of a range share a translation key, so this tells them apart.
        return {**super().extra_state_attributes, "code": self._choice}

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self.coordinator.async_set_range(self._command, self._choice, True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self.coordinator.async_set_range(self._command, self._choice, False)
