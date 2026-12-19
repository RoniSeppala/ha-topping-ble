"""Entry-owned polling and validated runtime status."""

from __future__ import annotations

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import (
    DataUpdateCoordinator,
    UpdateFailed,
    UpdateFailedUnreachable,
)

from .const import (
    CONF_MONITORING_ENABLED,
    CONF_POLLING_MODE,
    DEFAULT_MONITORING_ENABLED,
    DEFAULT_POLLING_MODE,
    POLLING_INTERVALS,
)
from .protocol import DeviceStatus
from .transport import CommunicationError, async_get_status, async_retry_cleanup

_LOGGER = logging.getLogger(__name__)
_FAILURE_BACKOFF = (60, 120, 240, 300)


class ToppingCoordinator(DataUpdateCoordinator[DeviceStatus]):
    """Poll one device and retain its last validated status on failure."""

    def __init__(
        self, hass: HomeAssistant, entry: ToppingConfigEntry, address: str
    ) -> None:
        self.monitoring_enabled = entry.options.get(
            CONF_MONITORING_ENABLED, DEFAULT_MONITORING_ENABLED
        )
        mode = entry.options.get(CONF_POLLING_MODE, DEFAULT_POLLING_MODE)
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name="TOPPING BLE",
            update_interval=(
                timedelta(seconds=POLLING_INTERVALS[mode])
                if self.monitoring_enabled
                else None
            ),
        )
        self.last_update_success = self.monitoring_enabled
        self.address = address
        self.last_success: datetime | None = None
        self._failures = 0
        self._active: asyncio.Task[Any] | None = None
        self._shutdown_lock = asyncio.Lock()
        self._shutdown_complete = False
        self._stopping = False

    async def async_request_refresh(self) -> None:
        """Refresh immediately when idle, without accumulating refresh requests."""
        await self.async_refresh()

    async def async_refresh(self) -> None:
        """Discard manual refreshes while paused, stopping or communicating."""
        if self.monitoring_enabled and not self._stopping and self._active is None:
            await super().async_refresh()

    async def _async_update_data(self) -> DeviceStatus:
        self._active = asyncio.current_task()
        try:
            status = await async_get_status(
                self.hass,
                self.address,
                purpose="initial_refresh" if self.last_success is None else "poll",
            )
        except CommunicationError as error:
            delay = _FAILURE_BACKOFF[self._failures]
            self._failures = min(self._failures + 1, len(_FAILURE_BACKOFF) - 1)
            error_type = UpdateFailed
            if not error.cleanup_failed and error.reason in (
                "no_connectable_device",
                "disconnected",
                "connection_slots",
            ):
                error_type = UpdateFailedUnreachable
            raise error_type(str(error), retry_after=delay) from None
        finally:
            self._active = None
        self._failures = 0
        self.last_success = datetime.now(UTC)
        return status

    async def async_shutdown(self) -> None:
        """Cancel polling, wait for the in-flight transaction and retry cleanup."""
        async with self._shutdown_lock:
            if self._shutdown_complete:
                return
            self._stopping = True
            # The native refresh finally block can run while cancellation settles.
            self.update_interval = None
            await super().async_shutdown()
            if (
                task := self._active
            ) is not None and task is not asyncio.current_task():
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
            await async_retry_cleanup(self.hass, self.address)
            self.last_update_success = False
            self.async_update_listeners()
            _LOGGER.debug("Coordinator shutdown complete")
            self._shutdown_complete = True


type ToppingConfigEntry = ConfigEntry[ToppingCoordinator]
