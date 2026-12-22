"""Opt-in volume control with the measured step-dependent range, and balance."""

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .control import volume_in_half_db
from .coordinator import ToppingConfigEntry
from .entity import ToppingEntity
from .protocol import BALANCE_VALUES, CMD_BALANCE, CMD_VOLUME, ProtocolError


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Register both numbers regardless of the control option."""
    async_add_entities(
        [
            VolumeControl(entry.runtime_data, "volume_control"),
            BalanceControl(entry.runtime_data, "balance_control"),
        ]
    )


class VolumeControl(ToppingEntity, NumberEntity):
    """Express measured absolute volume settings in decibels."""

    _attr_native_min_value = -99
    _attr_native_unit_of_measurement = "dB"
    _attr_mode = NumberMode.SLIDER

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.available_for(CMD_VOLUME)

    @property
    def native_step(self) -> float:
        if (
            self.coordinator.data is not None
            and self.coordinator.data.raw.get("step") == 1
        ):
            return 1.0
        return 0.5

    @property
    def native_max_value(self) -> float:
        """Offer only levels the configured maximum permits.

        An unset limit permits no increase. A reported level louder than the
        limit stays displayable, although requests above the limit fail.
        """
        reported = self._reported_value()
        limit = self.coordinator.effective_volume_limit
        if limit is None:
            return -99.0 if reported is None else reported
        return limit if reported is None else max(limit, reported)

    @property
    def native_value(self) -> float | None:
        # A pending request shows its target; a failed one reverts.
        target = self.coordinator.volume_target
        return self._reported_value() if target is None else target

    def _reported_value(self) -> float | None:
        if self.coordinator.data is None:
            return None
        status = self.coordinator.data.raw
        try:
            return -volume_in_half_db(status["volume"], status.get("step")) / 2
        except ProtocolError:
            return None

    @property
    def extra_state_attributes(self) -> dict[str, float | None]:
        return {"effective_maximum_db": self.coordinator.effective_volume_limit}

    async def async_set_native_value(self, value: float) -> None:
        await self.coordinator.async_set_volume(value)


class BalanceControl(ToppingEntity, NumberEntity):
    """Express the channel balance in decibels: negative left, positive right."""

    _attr_entity_category = EntityCategory.CONFIG
    _attr_native_min_value = -9.5
    _attr_native_max_value = 9.5
    _attr_native_step = 0.5
    _attr_native_unit_of_measurement = "dB"
    _attr_mode = NumberMode.BOX

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.available_for(CMD_BALANCE)

    @property
    def native_value(self) -> float | None:
        status = self.coordinator.data_or_none
        value = None if status is None else status.raw.get("balance")
        return value / 10 if type(value) is int and value in BALANCE_VALUES else None

    async def async_set_native_value(self, value: float) -> None:
        tenths = value * 10
        if tenths not in BALANCE_VALUES:
            raise HomeAssistantError("Use half-decibel values from -9.5 to 9.5")
        await self.coordinator.async_set_setting(CMD_BALANCE, int(tenths))
