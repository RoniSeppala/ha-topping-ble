"""Buttons that manage the connection, recall scenes or press custom buttons."""

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingEntity
from .protocol import CMD_BUTTON_A, CMD_BUTTON_B, CMD_SCENE_1, CMD_SCENE_2

# No limit here: the coordinator sends one change at a time, and a limit of Home
# Assistant would make mute wait behind the changes that it has to overtake.
PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Register every button with a stable identity across connection modes."""
    async_add_entities(
        [
            ToppingMonitoringButton(
                entry.runtime_data, "retrieve_status", persistent=False
            ),
            ToppingMonitoringButton(entry.runtime_data, "reconnect", persistent=True),
            ToppingActionButton(entry.runtime_data, "scene_c1", CMD_SCENE_1),
            ToppingActionButton(entry.runtime_data, "scene_c2", CMD_SCENE_2),
            ToppingActionButton(entry.runtime_data, "button_a", CMD_BUTTON_A),
            ToppingActionButton(entry.runtime_data, "button_b", CMD_BUTTON_B),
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


class ToppingActionButton(ToppingEntity, ButtonEntity):
    """Recall a scene, or press a custom button of the device."""

    def __init__(self, coordinator: ToppingCoordinator, key: str, command: int) -> None:
        super().__init__(coordinator, key)
        self._command = command

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.available_for(self._command)

    async def async_press(self) -> None:
        await self.coordinator.async_run_action(self._command)
