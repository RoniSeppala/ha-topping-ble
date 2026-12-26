"""Constants for TOPPING Control."""

DOMAIN = "topping_control"
CARD_URL = f"/{DOMAIN}/topping-control-card.js"
# The card looks for its texts in this folder next to itself.
CARD_TRANSLATIONS_URL = f"/{DOMAIN}/translations"

CONF_POLLING_MODE = "polling_mode"
CONF_MONITORING_ENABLED = "monitoring_enabled"
POLLING_INTERVALS = {"15_seconds": 15, "30_seconds": 30, "60_seconds": 60}
DEFAULT_POLLING_MODE = "60_seconds"
DEFAULT_MONITORING_ENABLED = True

CONF_CONNECTION_MODE = "connection_mode"
CONNECTION_FRESH = "fresh"
CONNECTION_PERSISTENT = "persistent"
# For entries that never stored a mode. New ones start in persistent mode.
DEFAULT_CONNECTION_MODE = CONNECTION_FRESH

CONF_CONTROL_ENABLED = "control_enabled"
DEFAULT_CONTROL_ENABLED = False

# When changes that recall a stored, possibly much louder level are allowed.
CONF_LOUD_CHANGES = "loud_changes"
LOUD_MUTED = "muted"
LOUD_LIMITS = "limits"
LOUD_ANY = "any"
DEFAULT_LOUD_CHANGES = LOUD_MUTED

# The most that a PEQ edit from Home Assistant may add, in decibels.
CONF_MAX_PEQ_BOOST = "max_peq_boost"
PEQ_BOOST_LIMITS = (0, 24)
DEFAULT_MAX_PEQ_BOOST = 0
