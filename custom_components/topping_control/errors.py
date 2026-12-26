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
    "maybe_added": (
        "The PEQ profile may have been added, so check the profiles before you try "
        "again: {error}"
    ),
    "maybe_renamed": (
        "The PEQ profile may already have the new name, so check it before you try "
        "again: {error}"
    ),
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
    "volume_expired": "Volume request expired",
    "volume_invalidated": "Volume request invalidated",
    # Actions for options and enabled choices.
    "enabled_choices_unknown": "Unknown enabled choices",
    "last_choice": "At least one choice of {entity_id} must stay enabled",
    "unknown_choice": "{entity_id} has no choice {unknown}; use {choices}",
    "unknown_option": "{entity_id} has no option {option}",
    # Refusals of a control, before anything is sent.
    "active_route_disabled": "Active route is disabled: {field}",
    "button_changed": "The function of this button has changed",
    "c_presets_inactive": "The C presets are not active",
    "choice_in_use": "The choice in use cannot be disabled; change it first",
    "choice_in_use_unknown": "The choice in use is unknown, so none can be disabled",
    "configure_both_limits": "Configure both output volume limits",
    "configure_high_gain_limit": "Configure the active output's high-gain volume limit",
    "configure_limit": "Configure the active output's volume limit",
    "configure_output_limit": "Configure the volume limit of {output}",
    "dac_action": "This action in fixed DAC mode is unverified",
    "dac_configuration": "Unsupported fixed DAC control configuration",
    "dac_input_change": "Unverified DAC input transition",
    "dac_limits": "DAC mode needs a 0 dB limit on the line outputs and centred balance",
    "dac_output": "Unsupported fixed DAC mode output",
    "dac_output_change": "Unverified DAC output transition",
    "dac_requirements": (
        "DAC mode needs a USB or OPT input, a balanced line output, low gain, 0.5 dB "
        "steps and disabled volume memory"
    ),
    "dac_setting": "Changing this setting in fixed DAC mode is unverified",
    "dac_volume": "Fixed DAC output has no volume control",
    "device_changed": "The device has changed since the request",
    "high_gain_routing": "High-gain routing with volume memory is unverified",
    "input_after_dac": (
        "After DAC mode, an automatic input change could restore a louder volume"
    ),
    "input_high_gain": (
        "Volume memory follows the output at high gain while the device switches "
        "inputs automatically, which could restore a louder volume"
    ),
    "input_volume_memory": (
        "Volume memory follows the input while the device switches inputs "
        "automatically, which could restore a louder volume"
    ),
    "invalid_volume": "Invalid volume",
    "keeps_mute": "Mute was requested",
    "limit_exceeded": "Requested volume exceeds the configured maximum",
    "loud_change": (
        "This change can recall a louder level: mute the device first, or change "
        "when loud changes are allowed in the integration options"
    ),
    "muted_routing": "Muted routing is unverified for this configuration",
    "muted_wake": "Wake while muted is unverified for this configuration",
    "route_disabled": "Requested route is disabled",
    "route_volume_memory": "Destination volume or gain may be restored from memory",
    "s_presets_inactive": "The S presets are not active",
    "setting_under_mute": "Changing this setting under mute is unverified",
    "unexpected_setting": (
        "Unexpected control setting: {field} (expected {expected}, reported {reported})"
    ),
    "unknown_button_function": "The function of this button is unknown",
    "unknown_level": "The resulting level is unknown",
    "unknown_routes": "Unknown enabled routing options",
    "unknown_setting": "Unknown current setting",
    "unknown_volume": "Unknown volume or volume step",
    "unknown_volume_step": "Unknown volume step",
    "unsupported_request": "Unsupported command or value",
    "unsupported_setting": "Unsupported control setting: {field}",
    "volume_between_steps": (
        "The current volume is between two 1 dB steps; adjust it first"
    ),
    "volume_not_numeric": "Volume must be numeric",
    "volume_outside_step": "Volume outside the 1 dB range",
    "volume_range": "Use half-decibel values from -99 to 0",
    "volume_step_mismatch": "Target does not match the device volume step",
    "volume_under_mute": "Volume adjustment under mute can unmute the device",
    "volume_unmeasured": "Volume outside measured range",
    # Refusals of a PEQ edit.
    "no_peq": (
        "{entity_id} has no PEQ to change; select the sensor “PEQ maximum boost”"
    ),
    "peq_boost_exceeded": (
        "This change would raise the PEQ boost to {boost} dB. The integration options "
        "allow at most {maximum} dB, so nothing was changed"
    ),
    "peq_boost_unknown": (
        "The PEQ boost after this change would be unknown, so nothing was changed"
    ),
    "peq_channels_differ": (
        "The left and the right channel differ, so change only one of them at a time"
    ),
    "peq_filter_gain": "Low-pass and high-pass filters have no gain",
    "peq_export_unsupported": (
        "This PEQ profile cannot be written as text, because its two channels differ "
        "or it has a value that the format does not support"
    ),
    "peq_import_empty": "The text has no filter, so nothing was changed",
    "peq_import_line": (
        "Line {line} of the text is not supported, so nothing was changed. A filter "
        "looks like this: {example}. Supported types: {types}"
    ),
    "peq_import_long": (
        "The text has more than {maximum} characters, so nothing was changed"
    ),
    "peq_import_range": (
        "Line {line} of the text: {field} must be from {minimum} to {maximum}. "
        "Nothing was changed"
    ),
    "peq_import_repeated": (
        "Line {line} of the text sets the same filter or the preamp again, so nothing "
        "was changed"
    ),
    "peq_name": (
        "The name of a profile must have 1 to {maximum} characters: Latin letters, "
        "numbers and common symbols, without a space at the beginning or the end"
    ),
    "peq_nothing": "Give at least one value to change",
    "peq_profile_capacity": (
        "This Bluetooth connection cannot send a whole PEQ profile, so nothing was "
        "changed"
    ),
    "peq_profile_changed": (
        "The PEQ profiles are not the ones that were shown, so nothing was changed"
    ),
    "peq_profile_differs": (
        "The device did not report the expected result. It has {slots} PEQ profiles, "
        "and {slot} is active"
    ),
    "peq_range": "{field} must be from {minimum} to {maximum}",
    "peq_slot_changed": "Another PEQ slot is active, so nothing was changed",
    "peq_slot_missing": "The device does not have this PEQ slot",
    "peq_slots_full": (
        "The device already has {maximum} PEQ profiles. Delete one in the TOPPING app "
        "before you add another one"
    ),
    "peq_unknown": "The present PEQ filters are unknown, so nothing was changed",
    # Setup of the entry.
    "inconsistent_identity": "Configured device identity is inconsistent",
    "missing_address": "Missing configured device address",
}


@dataclass(frozen=True)
class ErrorText:
    """A translatable text with its values, which reads as English."""

    key: str
    values: Mapping[str, str] = field(default_factory=dict)

    def __str__(self) -> str:
        return MESSAGES[self.key].format(**self.values)


def translated[E](
    error_type: Callable[..., E],
    message: ErrorText,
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
