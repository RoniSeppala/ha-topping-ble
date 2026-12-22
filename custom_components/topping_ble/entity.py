"""Shared identity and coordinator behaviour for device entities."""

from homeassistant.helpers.device_registry import CONNECTION_BLUETOOTH, DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import ToppingCoordinator


class ToppingEntity(CoordinatorEntity[ToppingCoordinator]):
    """An entity belonging to the configured DX5 II."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: ToppingCoordinator, key: str) -> None:
        super().__init__(coordinator)
        address = coordinator.address
        self._attr_unique_id = f"{address}_{key}"
        self._attr_translation_key = key
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, address)},
            connections={(CONNECTION_BLUETOOTH, address)},
            manufacturer="TOPPING",
            model="DX5 II",
            name="TOPPING DX5 II",
        )

    def _flag(self, field: str) -> bool | None:
        """Read a 0 or 1 setting; any other value is unknown."""
        value = self.coordinator.reported(field)
        return bool(value) if value in (0, 1) else None


class ToppingControl(ToppingEntity):
    """A setting that shows the requested value until the device confirms it."""

    _unrecorded_attributes = frozenset({"pending"})
    # The bit of a range, whose mask is changed as a whole.
    _choice: int | None = None

    def __init__(self, coordinator: ToppingCoordinator, key: str, command: int) -> None:
        super().__init__(coordinator, key)
        self._command = command

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.available_for(self._command)

    @property
    def _requested(self) -> int | None:
        return self.coordinator.requested(self._command, self._choice)

    def _shown(self, field: str) -> object:
        """Return the requested value while it is pending, or the reported one."""
        requested = self._requested
        return self.coordinator.reported(field) if requested is None else requested

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        return {"pending": self._requested is not None}
