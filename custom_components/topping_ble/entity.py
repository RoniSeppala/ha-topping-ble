"""Shared identity and coordinator behaviour for read-only entities."""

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
