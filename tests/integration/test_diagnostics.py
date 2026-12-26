"""Exercise configuration-entry diagnostics download and redaction."""

import asyncio
import json
from http import HTTPStatus
from typing import Any
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from homeassistant.components.diagnostics import (
    DOMAIN as DIAGNOSTICS_DOMAIN,
)
from homeassistant.components.diagnostics import (
    REDACTED,
)
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import CONF_ADDRESS
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from pytest_homeassistant.common import MockConfigEntry  # type: ignore[import-untyped]
from pytest_homeassistant.components.diagnostics import (  # type: ignore[import-untyped]
    get_diagnostics_for_config_entry,
)
from pytest_homeassistant.typing import (  # type: ignore[import-untyped]
    ClientSessionGenerator,
)

from custom_components.topping_control import persistent
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONF_CONTROL_ENABLED,
    CONF_MONITORING_ENABLED,
    CONF_POLLING_MODE,
    CONNECTION_FRESH,
    CONNECTION_PERSISTENT,
    DOMAIN,
)

from .conftest import (
    ADDRESS,
    SCANNERS,
    UNSOLICITED,
    WIRE,
    SimulatedGatt,
    Simulation,
    advertise,
    reached,
    status_frame,
    wait_until,
)

CUSTOM_TITLE = "Desk Amplifier Private Title Canary"


def _create_diagnostics_entry(
    hass: HomeAssistant,
    *,
    address: str = ADDRESS,
    title: str = CUSTOM_TITLE,
    data_extra: dict[str, object] | None = None,
    options: dict[str, object] | None = None,
) -> MockConfigEntry:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title=title,
        unique_id=address,
        data={CONF_ADDRESS: address, **(data_extra or {})},
        options=options or {},
    )
    entry.add_to_hass(hass)
    return entry


def _assert_no_identifiers_in_json(
    serialized: str,
    entry: ConfigEntry,
    *,
    include_static_model_names: bool = True,
    extra_forbidden: tuple[str, ...] = (),
) -> None:
    """Search the full serialised JSON text for sensitive identifiers."""
    compact_address = ADDRESS.replace(":", "")
    hyphen_address = ADDRESS.replace(":", "-")
    forbidden = [
        ADDRESS,
        ADDRESS.lower(),
        compact_address,
        compact_address.lower(),
        hyphen_address,
        hyphen_address.lower(),
        *SCANNERS.values(),
        *(scanner.lower() for scanner in SCANNERS.values()),
        *extra_forbidden,
    ]
    if entry.unique_id is not None:
        forbidden.extend((entry.unique_id, entry.unique_id.lower()))
    if include_static_model_names:
        forbidden.extend((entry.title, "DX5 II", "TOPPING DX5 II"))
    elif entry.title not in ("DX5 II", "TOPPING DX5 II"):
        forbidden.append(entry.title)
    for needle in forbidden:
        assert needle not in serialized, f"Found unredacted {needle!r} in JSON output"


async def _fetch_diagnostics_and_raw_http(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    entry: ConfigEntry,
) -> tuple[dict[str, Any], str]:
    """Retrieve both the integration diagnostics dict and raw HTTP download body."""
    assert await async_setup_component(hass, DIAGNOSTICS_DOMAIN, {})
    await hass.async_block_till_done()
    data = await get_diagnostics_for_config_entry(hass, hass_client, entry)
    client = await hass_client()
    response = await client.get(f"/api/diagnostics/config_entry/{entry.entry_id}")
    assert response.status == HTTPStatus.OK
    raw_body = await response.text()
    return dict(data), raw_body


@pytest.mark.parametrize("mode", [CONNECTION_FRESH, CONNECTION_PERSISTENT])
@pytest.mark.parametrize("source", ["local", "proxy"])
async def test_diagnostics_with_recorded_status(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    simulation: Simulation,
    mode: str,
    source: str,
) -> None:
    """Verify recorded status fields, redaction and zero Bluetooth I/O."""
    advertise(hass, source=source)

    def configure(gatt: SimulatedGatt) -> None:
        gatt.persistent = mode == CONNECTION_PERSISTENT
        gatt.pre_request = UNSOLICITED
        gatt.response = WIRE

    simulation.configure = configure
    entry = _create_diagnostics_entry(
        hass,
        options={
            CONF_CONNECTION_MODE: mode,
            CONF_POLLING_MODE: "30_seconds",
            CONF_MONITORING_ENABLED: True,
            CONF_CONTROL_ENABLED: True,
            "max_volume_hpa_bal": 100,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.LOADED

    connect_count_before = simulation.connect.await_count
    write_counts_before = [
        gatt.client.write_gatt_char.await_count for gatt in simulation.clients
    ]
    notify_counts_before = [
        gatt.client.start_notify.await_count for gatt in simulation.clients
    ]

    diagnostics, raw_http = await _fetch_diagnostics_and_raw_http(
        hass, hass_client, entry
    )

    assert simulation.connect.await_count == connect_count_before
    assert [
        gatt.client.write_gatt_char.await_count for gatt in simulation.clients
    ] == write_counts_before
    assert [
        gatt.client.start_notify.await_count for gatt in simulation.clients
    ] == notify_counts_before
    for gatt in simulation.clients:
        gatt.assert_application_writes()

    assert diagnostics["entry"] == {
        "title": REDACTED,
        "unique_id": REDACTED,
        "source": "user",
        "state": "loaded",
        "version": 1,
        "minor_version": 1,
        "disabled_by": None,
        "pref_disable_new_entities": False,
        "pref_disable_polling": False,
        "data": {CONF_ADDRESS: REDACTED},
        "options": {
            CONF_CONNECTION_MODE: mode,
            CONF_POLLING_MODE: "30_seconds",
            CONF_MONITORING_ENABLED: True,
            CONF_CONTROL_ENABLED: True,
            "max_volume_hpa_bal": 100,
        },
    }

    coordinator_diag = diagnostics["coordinator"]
    assert coordinator_diag["address"] == REDACTED
    assert coordinator_diag["monitoring_enabled"] is True
    assert coordinator_diag["persistent"] is (mode == CONNECTION_PERSISTENT)
    assert coordinator_diag["control_enabled"] is True
    assert coordinator_diag["update_interval_seconds"] == (
        None if mode == CONNECTION_PERSISTENT else 30.0
    )
    assert coordinator_diag["last_update_success"] is True
    assert isinstance(coordinator_diag["last_success"], str)
    assert coordinator_diag["stopping"] is False
    assert coordinator_diag["manual_available"] is True
    assert coordinator_diag["control_available"] is True
    assert coordinator_diag["effective_volume_limit"] == -50.0
    assert coordinator_diag["volume_target"] is None

    status_diag = diagnostics["status"]
    assert isinstance(status_diag, dict)
    assert len(status_diag) == 49
    assert status_diag["device_name"] == REDACTED
    assert status_diag["volume"] == 147
    assert status_diag["input_type"] == 0
    assert status_diag["output_type"] == 4
    assert status_diag["xmos_version"] == 611
    assert status_diag["mcu_version"] == 611
    assert status_diag["bt_version"] == 260

    serialized = json.dumps(diagnostics)
    _assert_no_identifiers_in_json(serialized, entry)
    _assert_no_identifiers_in_json(
        json.dumps(json.loads(raw_http)["data"]),
        entry,
    )
    _assert_no_identifiers_in_json(
        raw_http,
        entry,
        include_static_model_names=False,
    )

    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", [CONNECTION_FRESH, CONNECTION_PERSISTENT])
async def test_diagnostics_paused_without_status(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    simulation: Simulation,
    mode: str,
) -> None:
    """Verify diagnostics when monitoring is paused and no status exists yet."""
    advertise(hass)
    entry = _create_diagnostics_entry(
        hass,
        title="TOPPING DX5 II",
        options={
            CONF_CONNECTION_MODE: mode,
            CONF_MONITORING_ENABLED: False,
            CONF_CONTROL_ENABLED: False,
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert not simulation.clients

    diagnostics, raw_http = await _fetch_diagnostics_and_raw_http(
        hass, hass_client, entry
    )
    assert not simulation.clients

    assert diagnostics["entry"]["title"] == REDACTED
    assert diagnostics["entry"]["unique_id"] == REDACTED
    assert diagnostics["coordinator"]["monitoring_enabled"] is False
    assert diagnostics["coordinator"]["persistent"] is (mode == CONNECTION_PERSISTENT)
    assert diagnostics["coordinator"]["control_enabled"] is False
    assert diagnostics["coordinator"]["control_available"] is False
    assert diagnostics["coordinator"]["manual_available"] is False
    assert diagnostics["coordinator"]["last_update_success"] is False
    assert diagnostics["coordinator"]["last_success"] is None
    assert diagnostics["coordinator"]["effective_volume_limit"] is None
    assert diagnostics["status"] is None

    _assert_no_identifiers_in_json(json.dumps(diagnostics), entry)
    _assert_no_identifiers_in_json(
        json.dumps(json.loads(raw_http)["data"]),
        entry,
    )
    _assert_no_identifiers_in_json(
        raw_http,
        entry,
        include_static_model_names=False,
    )

    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", [CONNECTION_FRESH, CONNECTION_PERSISTENT])
async def test_diagnostics_unavailable_before_first_status(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    simulation: Simulation,
    mode: str,
) -> None:
    """Verify diagnostics during setup retry when initial status retrieval failed."""
    advertise(hass)
    simulation.connect.side_effect = BleakError("private-backend-canary " + ADDRESS)
    entry = _create_diagnostics_entry(
        hass,
        options={CONF_CONNECTION_MODE: mode, CONF_CONTROL_ENABLED: False},
    )
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY

    connect_count_before = simulation.connect.await_count
    diagnostics, raw_http = await _fetch_diagnostics_and_raw_http(
        hass, hass_client, entry
    )
    assert simulation.connect.await_count == connect_count_before
    assert not simulation.clients

    assert diagnostics["entry"]["state"] == "setup_retry"
    assert diagnostics["entry"]["title"] == REDACTED
    assert diagnostics["entry"]["unique_id"] == REDACTED
    assert diagnostics["coordinator"] is None
    assert diagnostics["status"] is None

    _assert_no_identifiers_in_json(
        json.dumps(diagnostics),
        entry,
        extra_forbidden=("private-backend-canary",),
    )
    _assert_no_identifiers_in_json(
        raw_http,
        entry,
        include_static_model_names=False,
        extra_forbidden=("private-backend-canary",),
    )

    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_diagnostics_persistent_disconnected_and_control_disabled(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    simulation: Simulation,
) -> None:
    """Verify diagnostics when a persistent session disconnects and control is off."""
    advertise(hass, source="proxy")

    def configure(gatt: SimulatedGatt) -> None:
        gatt.persistent = True
        gatt.pre_request = UNSOLICITED
        gatt.response = WIRE

    simulation.configure = configure
    with patch.object(persistent, "BACKOFF", (300,)):
        entry = _create_diagnostics_entry(
            hass,
            options={
                CONF_CONNECTION_MODE: CONNECTION_PERSISTENT,
                CONF_CONTROL_ENABLED: False,
            },
        )
        assert await hass.config_entries.async_setup(entry.entry_id)
        client = simulation.clients[0]
        simulation.connect.side_effect = BleakError(
            "private-disconnect-canary " + ADDRESS
        )
        await client.disconnect()
        await wait_until(lambda: not entry.runtime_data.last_update_success)

        connect_count_before = simulation.connect.await_count
        writes_before = client.client.write_gatt_char.await_count

        diagnostics, raw_http = await _fetch_diagnostics_and_raw_http(
            hass, hass_client, entry
        )

        assert simulation.connect.await_count == connect_count_before
        assert client.client.write_gatt_char.await_count == writes_before
        client.assert_application_writes()

        assert diagnostics["coordinator"]["persistent"] is True
        assert diagnostics["coordinator"]["control_enabled"] is False
        assert diagnostics["coordinator"]["control_available"] is False
        assert diagnostics["coordinator"]["last_update_success"] is False
        assert diagnostics["status"]["device_name"] == REDACTED
        assert diagnostics["status"]["volume"] == 147

        _assert_no_identifiers_in_json(
            json.dumps(diagnostics),
            entry,
            extra_forbidden=("private-disconnect-canary",),
        )
        _assert_no_identifiers_in_json(
            raw_http,
            entry,
            include_static_model_names=False,
            extra_forbidden=("private-disconnect-canary",),
        )

        assert await hass.config_entries.async_unload(entry.entry_id)


async def test_diagnostics_redacts_identifiers_in_status_field_names(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, simulation: Simulation
) -> None:
    """Device-supplied field names are as untrusted as their values."""
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(**{f"peer_{ADDRESS.replace(':', '')}": 1})
    )
    entry = _create_diagnostics_entry(hass, options={})
    assert await hass.config_entries.async_setup(entry.entry_id)
    diagnostics, raw_http = await _fetch_diagnostics_and_raw_http(
        hass, hass_client, entry
    )
    assert diagnostics["status"][REDACTED] == 1
    assert diagnostics["status"]["volume"] == 100
    _assert_no_identifiers_in_json(json.dumps(diagnostics), entry)
    _assert_no_identifiers_in_json(raw_http, entry, include_static_model_names=False)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_diagnostics_does_not_wait_on_active_transaction_lock(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    simulation: Simulation,
) -> None:
    """Verify diagnostics returns promptly while a transaction holds locks."""
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt,
        "response",
        status_frame(
            custom_tag="extra-string-canary",
            note=f"embedded {ADDRESS.lower()}",
        ),
    )
    entry = _create_diagnostics_entry(
        hass,
        title=f"DX5 II ({ADDRESS})",
        data_extra={"note": f"discovered-{ADDRESS.lower()}"},
    )
    assert await hass.config_entries.async_setup(entry.entry_id)

    entered = asyncio.Event()
    release = asyncio.Event()

    def hold_transaction(gatt: SimulatedGatt) -> None:
        async def wait_in_write(*args: object, **kwargs: object) -> None:
            entered.set()
            await release.wait()
            gatt.emit_status(WIRE)

        gatt.client.write_gatt_char.side_effect = wait_in_write

    simulation.configure = hold_transaction
    refresh_task = asyncio.create_task(entry.runtime_data.async_refresh())
    await reached(entered)
    assert entry.runtime_data._operation.locked()

    connect_count_before = simulation.connect.await_count
    write_counts_before = [
        gatt.client.write_gatt_char.await_count for gatt in simulation.clients
    ]

    diagnostics, raw_http = await asyncio.wait_for(
        _fetch_diagnostics_and_raw_http(hass, hass_client, entry),
        timeout=2.0,
    )

    assert entry.runtime_data._operation.locked()
    assert simulation.connect.await_count == connect_count_before
    assert [
        gatt.client.write_gatt_char.await_count for gatt in simulation.clients
    ] == write_counts_before

    serialized = json.dumps(diagnostics)
    _assert_no_identifiers_in_json(
        serialized,
        entry,
        extra_forbidden=("extra-string-canary",),
    )
    _assert_no_identifiers_in_json(
        raw_http,
        entry,
        include_static_model_names=False,
        extra_forbidden=("extra-string-canary",),
    )

    release.set()
    await refresh_task
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_diagnostics_redacts_nested_untrusted_status_values(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    simulation: Simulation,
) -> None:
    """Nested device values cannot smuggle strings into the download."""
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt,
        "response",
        status_frame(
            nested_object={"label": "nested-object-canary", "level": 3},
            nested_list=["nested-list-canary", 4],
            empty_text="",
        ),
    )
    entry = _create_diagnostics_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    diagnostics, raw_http = await _fetch_diagnostics_and_raw_http(
        hass, hass_client, entry
    )
    status = diagnostics["status"]
    assert status["nested_object"] == REDACTED
    assert status["nested_list"] == REDACTED
    assert status["empty_text"] == REDACTED
    assert status["volume"] == 100
    for body in (json.dumps(diagnostics), raw_http):
        assert "nested-object-canary" not in body
        assert "nested-list-canary" not in body
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_diagnostics_finds_an_address_in_every_notation(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, simulation: Simulation
) -> None:
    advertise(hass)
    compact = ADDRESS.replace(":", "").lower()
    entry = _create_diagnostics_entry(
        hass,
        data_extra={
            "notes": [f"seen {ADDRESS}", compact, ADDRESS.replace(":", "-"), "kept", 5]
        },
    )
    assert await hass.config_entries.async_setup(entry.entry_id)
    diagnostics, raw_http = await _fetch_diagnostics_and_raw_http(
        hass, hass_client, entry
    )
    assert diagnostics["entry"]["data"]["notes"] == [REDACTED] * 3 + ["kept", 5]
    _assert_no_identifiers_in_json(raw_http, entry, include_static_model_names=False)
    assert await hass.config_entries.async_unload(entry.entry_id)
