"""Manual read-only monitoring controls for the configured DX5 II."""

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Register both buttons with stable identities across connection modes."""
    async_add_entities(
        [
            ToppingMonitoringButton(
                entry.runtime_data, "retrieve_status", persistent=False
            ),
            ToppingMonitoringButton(entry.runtime_data, "reconnect", persistent=True),
        ]
    )


class ToppingMonitoringButton(ToppingEntity, ButtonEntity):
    """Initiate status retrieval or safely replace a persistent BLE session."""

    def __init__(
        self, coordinator: ToppingCoordinator, key: str, *, persistent: bool
    ) -> None:
        super().__init__(coordinator, key)
        self._persistent = persistent

    @property
    def available(self) -> bool:
        return (
            self.coordinator.manual_available
            and self.coordinator.persistent == self._persistent
        )

    async def async_press(self) -> None:
        if not self.available:
            return
        if self._persistent:
            self.coordinator.reconnect()
        else:
            await self.coordinator.async_request_refresh()
