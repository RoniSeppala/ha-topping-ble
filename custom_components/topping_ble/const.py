"""Constants for TOPPING BLE."""

DOMAIN = "topping_ble"

CONF_POLLING_MODE = "polling_mode"
CONF_MONITORING_ENABLED = "monitoring_enabled"
POLLING_INTERVALS = {"15_seconds": 15, "30_seconds": 30, "60_seconds": 60}
DEFAULT_POLLING_MODE = "60_seconds"
DEFAULT_MONITORING_ENABLED = True

CONF_CONNECTION_MODE = "connection_mode"
CONNECTION_FRESH = "fresh"
CONNECTION_PERSISTENT = "persistent"
DEFAULT_CONNECTION_MODE = CONNECTION_FRESH
