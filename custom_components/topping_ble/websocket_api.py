"""The live input level for the dashboard cards."""

from typing import Any

import probatio
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.components.sensor import DOMAIN as SENSOR_DOMAIN
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN
from .coordinator import ToppingConfigEntry
from .input_level import LevelEvent, unavailable

# Frames that a client may have to catch up on. A slower one misses some.
MAX_QUEUED = 8


@callback
def async_setup_websocket(hass: HomeAssistant) -> None:
    """Register the command once, independently of the configuration entries."""
    websocket_api.async_register_command(hass, _subscribe_input_level)


@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/subscribe_input_level",
        probatio.Required("entity_id"): cv.entity_id,
    }
)
@callback
def _subscribe_input_level(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Send the level at the input of one device until the client unsubscribes."""
    entity_id = msg["entity_id"]
    if not connection.user.permissions.check_entity(entity_id, POLICY_READ):
        raise Unauthorized(entity_id=entity_id)
    registered = er.async_get(hass).async_get(entity_id)
    entry: ToppingConfigEntry | None = None
    if (
        registered is not None
        and (registered.domain, registered.platform) == (SENSOR_DOMAIN, DOMAIN)
        and registered.translation_key == "input"
        and registered.config_entry_id is not None
    ):
        entry = hass.config_entries.async_get_entry(registered.config_entry_id)
    if entry is None:
        connection.send_error(
            msg["id"], websocket_api.ERR_NOT_FOUND, "Not the input sensor of a device"
        )
        return
    subscription = _Subscription(connection, msg["id"], entry)
    connection.subscriptions[msg["id"]] = subscription.end
    connection.send_result(msg["id"])
    subscription.start()


class _Subscription:
    """One client, which stays subscribed while the entry is reloaded."""

    def __init__(
        self,
        connection: websocket_api.ActiveConnection,
        message_id: int,
        entry: ToppingConfigEntry,
    ) -> None:
        self._connection = connection
        self._id = message_id
        self._entry = entry
        self._leave: CALLBACK_TYPE | None = None
        self._last: LevelEvent | None = None
        self._unwatch = entry.async_on_state_change(self.start)

    @callback
    def start(self) -> None:
        """Follow the present coordinator of the entry, if it has one."""
        loaded = self._entry.state is ConfigEntryState.LOADED
        if loaded and self._leave is None:
            self._leave = self._entry.runtime_data.levels.subscribe(self._send)
        elif not loaded:
            self._stop()
            self._send(unavailable("no_connection"))

    @callback
    def end(self) -> None:
        """Release everything when the client unsubscribes or disconnects."""
        self._unwatch()
        self._stop()

    def _stop(self) -> None:
        if self._leave is not None:
            self._leave()
            self._leave = None

    @callback
    def _send(self, event: LevelEvent) -> None:
        running = event["state"] == "running"
        if running and self._is_behind():
            return
        if running or event != self._last:
            self._connection.send_event(self._id, event)
        self._last = event

    def _is_behind(self) -> bool:
        """Whether the client has not received the frames before this one.

        Home Assistant has no public way to ask. Without this one, every frame is sent,
        and Home Assistant ends a connection which cannot follow.
        """
        send = getattr(self._connection, "_send_message", None)
        handler = getattr(send, "__self__", None)
        queue = getattr(handler, "_message_queue", None)
        return queue is not None and len(queue) >= MAX_QUEUED
