"""Problems that the user can solve, shown under Repairs until they are gone."""

from typing import TYPE_CHECKING

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import issue_registry
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN

if TYPE_CHECKING:
    from .transport import CommunicationError

GUIDE = "https://github.com/RoniSeppala/ha-topping-control/blob/main/docs/usage.md"
# A single missing answer is usually solved by the next attempt.
UNANSWERED_LIMIT = 3
# Attempts without an answer since the last status, by config entry. Every attempt to
# set up an entry has a new coordinator, so the number is kept here.
_UNANSWERED: HassKey[dict[str, int]] = HassKey("topping_control_unanswered")


@callback
def async_note_failure(
    hass: HomeAssistant, entry: ConfigEntry, error: CommunicationError
) -> None:
    """Report a device that accepts connections, but repeatedly does not answer."""
    if (error.stage, error.reason) != ("response", "no_response"):
        return
    counts = hass.data.setdefault(_UNANSWERED, {})
    counts[entry.entry_id] = counts.get(entry.entry_id, 0) + 1
    if counts[entry.entry_id] >= UNANSWERED_LIMIT:
        # Home Assistant removes it together with the entry.
        issue_registry.async_create_issue(
            hass,
            DOMAIN,
            f"no_answer_{entry.entry_id}",
            config_entry_id=entry.entry_id,
            is_fixable=False,
            learn_more_url=f"{GUIDE}#after-the-dac-was-without-power",
            severity=issue_registry.IssueSeverity.ERROR,
            translation_key="no_answer",
            translation_placeholders={"name": entry.title},
        )


@callback
def async_note_answer(hass: HomeAssistant, entry_id: str) -> None:
    """Forget the missing answers after a status, or when the entry is removed."""
    hass.data.get(_UNANSWERED, {}).pop(entry_id, None)
    # Always, because Home Assistant remembers an ignored message after a restart. It
    # would then hide the next problem.
    issue_registry.async_delete_issue(hass, DOMAIN, f"no_answer_{entry_id}")


@callback
def async_note_adapter(hass: HomeAssistant, *, permitted: bool) -> None:
    """Report whether Home Assistant may use its own adapter as the DAC needs."""
    if permitted:
        issue_registry.async_delete_issue(hass, DOMAIN, "adapter_permissions")
        return
    issue_registry.async_create_issue(
        hass,
        DOMAIN,
        "adapter_permissions",
        is_fixable=False,
        learn_more_url=f"{GUIDE}#direct-bluetooth-adapter",
        severity=issue_registry.IssueSeverity.WARNING,
        translation_key="adapter_permissions",
    )
