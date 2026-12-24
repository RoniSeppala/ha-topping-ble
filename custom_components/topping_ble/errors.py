"""English texts of translatable errors, independent of Home Assistant.

They equal the exceptions in translations/en.json, which a test checks. Logs use
these texts, and Home Assistant shows the translation in the language of the user.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field

from .const import DOMAIN

MESSAGES = {
    # Connection. The code names the stage and the reason, for a bug report.
    "active_control": "Another control is active ({code})",
    "active_request": "Another status request is active ({code})",
    "active_transaction": "Another transaction is active ({code})",
    "ambiguous_characteristics": (
        "Missing or ambiguous control characteristics ({code})"
    ),
    "authorisation_ended": "Control authorisation ended ({code})",
    "characteristic_properties": "Unsupported characteristic properties ({code})",
    "cleanup_failed": "Connection cleanup failed ({code})",
    "device_disconnected": "Device disconnected ({code})",
    "device_unavailable": "Device unavailable ({code})",
    "invalid_response": "Invalid device response ({code})",
    "missing_service": "Missing control service ({code})",
    "monitoring_failed": "Persistent monitoring failed ({code})",
    "mute_or_standby_requested": "Mute or standby was requested ({code})",
    "no_session": "No ready session ({code})",
    "operation_cancelled": "Bluetooth operation cancelled ({code})",
    "previous_cleanup_failed": "Previous connection cleanup failed ({code})",
    "reconciliation_pending": "State reconciliation pending ({code})",
    "response_timeout": "Device response timeout ({code})",
    "retrieval_active": "Status retrieval still active ({code})",
    "safety_status_expired": "Control safety status expired ({code})",
    "session_changed": "Session changed ({code})",
    "session_ended": "Bluetooth session ended ({code})",
    "session_lost": "Initial session lost ({code})",
    "status_deadline": "Initial status deadline exceeded ({code})",
    "transaction_failed": "Bluetooth transaction failed ({code})",
    "transition_not_confirmed": "Power transition not confirmed ({code})",
    "unexpected_model": "Unexpected device model ({code})",
    "verification_failed": "Control verification failed ({code})",
    "write_capacity": "Insufficient write capacity ({code})",
    "wrong_device": "Connected device does not match the selection ({code})",
    # Added to one of the other errors.
    "also_cleanup_failed": "{error}; cleanup failed (resolved={resolved})",
    "maybe_still_muted": "The device may still be muted: {error}",
    "stays_muted": "The device stays muted: {error}",
    # Requests.
    "balance_step": "Use half-decibel values from -9.5 to 9.5",
    "control_busy": "Device control is unavailable or busy",
    "control_cancelled": "Control request cancelled",
    "control_expired": "Device control request expired",
    "control_in_progress": "Another device control request is in progress",
    "control_unavailable": "Device control is unavailable",
    "dropped": "Not sent, because the change before it failed",
    "entry_stopping": "Device entry is stopping",
    "expired_before_sending": (
        "The request expired before it was sent, because the connection took too "
        "long. Nothing was changed"
    ),
    "mute_blocks_volume": "Mute was requested, so the volume cannot change",
    "mute_requested": "Mute was requested, so this change was not sent",
    "no_choices": (
        "{entity_id} has no choices to enable; select one of the sensors for "
        "enabled inputs, outputs, PCM filters, PEQ slots or crossfeed presets"
    ),
    "standby_requested": "Not sent, because standby was requested",
    "status_retrieval_active": "Status retrieval is still active",
    "too_many_waiting": "Too many changes are waiting",
    "unknown_choices": "Unknown enabled choices",
    "volume_expired": "Volume request expired",
    "volume_invalidated": "Volume request invalidated",
    # Setup of the entry.
    "inconsistent_identity": "Configured device identity is inconsistent",
    "missing_address": "Missing configured device address",
}


@dataclass(frozen=True)
class Message:
    """A translatable text with its values, which reads as English."""

    key: str
    values: Mapping[str, str] = field(default_factory=dict)

    def __str__(self) -> str:
        return MESSAGES[self.key].format(**self.values)


def translated[E](
    error_type: Callable[..., E],
    message: Message,
    *,
    text: str | None = None,
    **options: object,
) -> E:
    """Create an error of Home Assistant; another English text serves only logs."""
    return error_type(
        str(message) if text is None else text,
        translation_domain=DOMAIN,
        translation_key=message.key,
        translation_placeholders=dict(message.values),
        **options,
    )
