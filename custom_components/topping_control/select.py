"""Opt-in input, output and setting selection."""

from homeassistant.components.select import SelectEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import DOMAIN
from .control import FIXED_DAC_INPUTS, FIXED_DAC_OUTPUTS
from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingControl
from .peq import DEFAULT_SLOTS
from .protocol import (
    CMD_INPUT,
    CMD_OUTPUT,
    CMD_PEQ_SLOT,
    EFFECT_OPTIONS,
    INPUT_NAMES,
    LEVEL_OPTIONS,
    MEMORY_OPTIONS,
    OUTPUT_NAMES,
    RECALL_OPTIONS,
    SETTING_OPTIONS,
)

# No limit here: the coordinator sends one change at a time, and a limit of Home
# Assistant would make mute wait behind the changes that it has to overtake.
PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Register every selector regardless of the control option."""
    async_add_entities(
        [
            RouteControl(entry.runtime_data, "input_control", CMD_INPUT),
            RouteControl(entry.runtime_data, "output_control", CMD_OUTPUT),
            *(
                (PeqSlotControl if command == CMD_PEQ_SLOT else SettingControl)(
                    entry.runtime_data, command, *setting
                )
                for command, setting in (
                    SETTING_OPTIONS
                    | LEVEL_OPTIONS
                    | EFFECT_OPTIONS
                    | RECALL_OPTIONS
                    | MEMORY_OPTIONS
                ).items()
            ),
        ]
    )


def _unknown_option(entity_id: str, option: str) -> ServiceValidationError:
    return ServiceValidationError(
        f"{entity_id} has no option {option}",
        translation_domain=DOMAIN,
        translation_key="unknown_option",
        translation_placeholders={"entity_id": entity_id, "option": option},
    )


class RouteControl(ToppingControl, SelectEntity):
    """Present verified, device-enabled routes and submit explicit selections."""

    def __init__(self, coordinator: ToppingCoordinator, key: str, command: int) -> None:
        super().__init__(coordinator, key, command)
        self._names = INPUT_NAMES if command == CMD_INPUT else OUTPUT_NAMES
        self._field = "input_type" if command == CMD_INPUT else "output_type"
        self._mask_field = "input_options" if command == CMD_INPUT else "output_options"

    @property
    def options(self) -> list[str]:
        if self.coordinator.data is None:
            return []
        mask = self.coordinator.data.raw.get(self._mask_field)
        if type(mask) is not int or not 0 <= mask <= (
            15 if self._command == CMD_INPUT else 127
        ):
            return []
        fixed_dac = self.coordinator.data.raw.get("mode") == 1
        fixed_routes = (
            FIXED_DAC_INPUTS if self._command == CMD_INPUT else FIXED_DAC_OUTPUTS
        )
        return [
            name
            for code, name in self._names.items()
            if mask & (1 << code) and (not fixed_dac or code in fixed_routes)
        ]

    @property
    def current_option(self) -> str | None:
        code = self._shown(self._field)
        name = self._names.get(code) if type(code) is int else None
        return name if name in self.options else None

    @property
    def available(self) -> bool:
        return super().available and bool(self.options)

    async def async_select_option(self, option: str) -> None:
        for code, name in self._names.items():
            if name == option:
                await self.coordinator.async_set_route(self._command, code)
                return
        raise _unknown_option(self.entity_id, option)


class SettingControl(ToppingControl, SelectEntity):
    """Present the verified values of one setting and submit explicit selections."""

    def __init__(
        self,
        coordinator: ToppingCoordinator,
        command: int,
        field: str,
        labels: dict[int, str],
    ) -> None:
        super().__init__(coordinator, f"{field}_control", command)
        self._field = field
        self._labels = labels
        self._attr_options = list(self._labels.values())
        # PEQ and crossfeed are listening controls; the rest is device setup.
        if command not in EFFECT_OPTIONS:
            self._attr_entity_category = EntityCategory.CONFIG

    @property
    def current_option(self) -> str | None:
        code = self._shown(self._field)
        return self._labels.get(code) if type(code) is int else None

    async def async_select_option(self, option: str) -> None:
        for code, label in self._labels.items():
            if label == option:
                await self.coordinator.async_set_setting(self._command, code)
                return
        raise _unknown_option(self.entity_id, option)


class PeqSlotControl(SettingControl):
    """Offer the PEQ slots that the device has, whose number the user can change."""

    @property
    def options(self) -> list[str]:
        return list(self._labels.values())[
            : self.coordinator.peq.slots or DEFAULT_SLOTS
        ]
