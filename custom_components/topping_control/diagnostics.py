"""Diagnostics support for TOPPING Control."""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import REDACTED, async_redact_data
from homeassistant.const import CONF_ADDRESS
from homeassistant.core import HomeAssistant

from .coordinator import ToppingConfigEntry, ToppingCoordinator

TO_REDACT = frozenset(
    {
        CONF_ADDRESS,
        "ble_address",
        "bt_address",
        "device_name",
        "entry_id",
        "id",
        "mac",
        "mac_address",
        "name",
        "serial",
        "serial_number",
        "title",
        "unique_id",
        "uuid",
    }
)


def _address_tokens(candidates: list[object]) -> tuple[str, ...]:
    """Build lowercase forms of configured device addresses for residual checks."""
    tokens: set[str] = set()
    for candidate in candidates:
        if isinstance(candidate, str) and candidate:
            lowered = candidate.lower()
            tokens.add(lowered)
            compact = lowered.replace(":", "").replace("-", "")
            if len(compact) >= 6:
                tokens.add(compact)
                if len(compact) == 12:
                    tokens.add("-".join(compact[i : i + 2] for i in range(0, 12, 2)))
                    tokens.add(":".join(compact[i : i + 2] for i in range(0, 12, 2)))
    return tuple(sorted(tokens))


def _scrub_strings(value: Any, tokens: tuple[str, ...]) -> Any:
    """Redact any string or field name still containing a configured identifier."""
    if isinstance(value, str):
        if value != REDACTED and tokens:
            lowered = value.lower()
            if any(token in lowered for token in tokens):
                return REDACTED
        return value
    if isinstance(value, dict):
        return {
            _scrub_strings(key, tokens): _scrub_strings(item, tokens)
            for key, item in value.items()
        }
    if isinstance(value, list):
        return [_scrub_strings(item, tokens) for item in value]
    return value


def _prepare_raw_status(raw: dict[str, object]) -> dict[str, object]:
    """Preserve raw scalar status settings and redact everything else.

    Device data is untrusted: strings, and nested objects or lists that could
    carry strings, are redacted rather than inspected.
    """
    return {
        key: value
        if value is None or isinstance(value, (bool, int, float))
        else REDACTED
        for key, value in raw.items()
    }


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
) -> dict[str, Any]:
    """Return sanitised configuration-entry diagnostics without Bluetooth I/O."""
    coordinator: ToppingCoordinator | None = getattr(entry, "runtime_data", None)
    status = coordinator.data_or_none if coordinator is not None else None

    coordinator_data: dict[str, Any] | None = None
    if coordinator is not None:
        coordinator_data = {
            "address": coordinator.address,
            "monitoring_enabled": coordinator.monitoring_enabled,
            "persistent": coordinator.persistent,
            "control_enabled": coordinator.control_enabled,
            "update_interval_seconds": (
                coordinator.update_interval.total_seconds()
                if coordinator.update_interval is not None
                else None
            ),
            "last_update_success": coordinator.last_update_success,
            "last_success": (
                coordinator.last_success.isoformat()
                if coordinator.last_success is not None
                else None
            ),
            "stopping": coordinator.stopping,
            "manual_available": coordinator.manual_available,
            "control_available": coordinator.control_available,
            "control_state": coordinator.control_state[0],
            "effective_volume_limit": coordinator.effective_volume_limit,
            "volume_target": coordinator.volume_target,
        }

    payload: dict[str, Any] = {
        "entry": {
            "title": entry.title,
            "unique_id": entry.unique_id,
            "source": entry.source,
            "state": entry.state.value,
            "version": entry.version,
            "minor_version": entry.minor_version,
            "disabled_by": (
                entry.disabled_by.value if entry.disabled_by is not None else None
            ),
            "pref_disable_new_entities": entry.pref_disable_new_entities,
            "pref_disable_polling": entry.pref_disable_polling,
            "data": dict(entry.data),
            "options": dict(entry.options),
        },
        "coordinator": coordinator_data,
        "status": _prepare_raw_status(dict(status.raw)) if status is not None else None,
    }

    tokens = _address_tokens(
        [
            entry.data.get(CONF_ADDRESS),
            entry.unique_id,
            coordinator.address if coordinator is not None else None,
        ]
    )
    redacted: dict[str, Any] = async_redact_data(payload, TO_REDACT)
    result: dict[str, Any] = _scrub_strings(redacted, tokens)
    return result
