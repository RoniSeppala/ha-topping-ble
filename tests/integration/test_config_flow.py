"""Exercise manual selection through the real configuration entry manager."""

import asyncio
import logging
from datetime import timedelta
from importlib.metadata import version
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from homeassistant import config_entries, loader
from homeassistant.components import bluetooth
from homeassistant.const import CONF_ADDRESS
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers.translation import async_get_translations
from pytest_homeassistant.common import MockConfigEntry  # type: ignore[import-untyped]

from custom_components.topping_control import transport
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONNECTION_FRESH,
    CONNECTION_PERSISTENT,
    DOMAIN,
)
from custom_components.topping_control.control import LIMIT_KEYS

from .conftest import (
    ADDRESS,
    FRAME,
    SCANNERS,
    SECOND,
    UNSOLICITED,
    WIRE,
    WIRE_PARTS,
    SimulatedGatt,
    Simulation,
    advertise,
    reached,
    status_frame,
    wait_until,
)


def keep_connected(gatt: SimulatedGatt) -> None:
    gatt.persistent = True
    gatt.pre_request = UNSOLICITED
    gatt.response = UNSOLICITED + WIRE


async def test_integration_discovery(hass: HomeAssistant) -> None:
    integration = await loader.async_get_integration(hass, DOMAIN)
    assert not integration.is_built_in
    assert integration.manifest["dependencies"] == ["bluetooth", "frontend", "http"]
    assert integration.manifest["iot_class"] == "local_polling"
    assert {
        "local_name": "TOPPING DX5 II",
        "connectable": True,
    } in integration.manifest["bluetooth"]


@pytest.mark.parametrize("source", ["local", "proxy"])
async def test_discovery_confirmation(
    hass: HomeAssistant, simulation: Simulation, source: str
) -> None:
    advertise(hass, name="TOPPING DX5 II", source=source)
    await hass.async_block_till_done(wait_background_tasks=True)
    info = next(
        info
        for info in bluetooth.async_discovered_service_info(hass, connectable=True)
        if info.address == ADDRESS
    )
    flows = hass.config_entries.flow.async_progress_by_handler(DOMAIN)
    assert len(flows) == 1
    result = await hass.config_entries.flow.async_configure(flows[0]["flow_id"])
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "bluetooth_confirm"
    assert result["description_placeholders"] == {"address": ADDRESS}
    assert info.source == SCANNERS[source]
    simulation.connect.assert_not_called()
    duplicate = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_BLUETOOTH}, data=info
    )
    assert duplicate["type"] is FlowResultType.ABORT
    assert duplicate["reason"] == "already_in_progress"
    simulation.connect.assert_not_called()
    simulation.unregister.pop("local" if source == "proxy" else "proxy")()
    simulation.configure = keep_connected
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert simulation.addresses == [ADDRESS, ADDRESS]
    assert all(device is info.device for device in simulation.devices)
    entry = result["result"]
    assert entry.unique_id == ADDRESS
    assert entry.runtime_data.data.raw["volume"] == 147
    assert len(entry.runtime_data.data.raw) == 49
    # A new entry stays connected after its validation.
    assert entry.options[CONF_CONNECTION_MODE] == CONNECTION_PERSISTENT
    assert entry.runtime_data.persistent
    validation, monitoring = simulation.clients
    validation.assert_released()
    assert monitoring.client.is_connected
    assert await hass.config_entries.async_unload(entry.entry_id)
    monitoring.assert_released()


async def test_entry_without_a_stored_mode_keeps_fresh_connections(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    # Like an entry from before v0.7.0 whose options were never saved.
    entry = MockConfigEntry(
        domain=DOMAIN,
        unique_id=ADDRESS,
        data={CONF_ADDRESS: ADDRESS},
        options=dict.fromkeys(LIMIT_KEYS, 100),
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert not entry.runtime_data.persistent
    assert entry.runtime_data.update_interval == timedelta(seconds=60)
    simulation.clients[-1].assert_released()
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    schema = flow["data_schema"]
    assert schema is not None
    shown = next(key for key in schema.schema if key == CONF_CONNECTION_MODE)
    assert shown.default() == CONNECTION_FRESH
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_cancel_unconfirmed_discovery(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass, name="TOPPING DX5 II", source="proxy")
    await hass.async_block_till_done(wait_background_tasks=True)
    flows = hass.config_entries.flow.async_progress_by_handler(DOMAIN)
    assert len(flows) == 1
    assert flows[0]["step_id"] == "bluetooth_confirm"
    hass.config_entries.flow.async_abort(flows[0]["flow_id"])
    await hass.async_block_till_done()
    simulation.connect.assert_not_called()
    assert not hass.config_entries.async_entries(DOMAIN)


async def test_discovery_disappears_before_confirmation(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass, name="TOPPING DX5 II", source="proxy")
    await hass.async_block_till_done(wait_background_tasks=True)
    flows = hass.config_entries.flow.async_progress_by_handler(DOMAIN)
    assert len(flows) == 1
    result = await hass.config_entries.flow.async_configure(flows[0]["flow_id"])
    assert result["type"] is FlowResultType.FORM
    with patch(
        "homeassistant.components.bluetooth.async_discovered_service_info",
        return_value=[],
    ):
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": "device_unavailable"}
    simulation.connect.assert_not_called()
    hass.config_entries.flow.async_abort(result["flow_id"])


@pytest.mark.parametrize("discovered", [True, False])
async def test_confirm_after_temporary_name(
    hass: HomeAssistant, simulation: Simulation, discovered: bool
) -> None:
    # Only the names in the manifest start a discovery.
    name = "DX5 II" if discovered else "DX5-II"
    advertise(hass, name=name)
    await hass.async_block_till_done(wait_background_tasks=True)
    if discovered:
        flows = hass.config_entries.flow.async_progress_by_handler(DOMAIN)
        assert len(flows) == 1
        result = await hass.config_entries.flow.async_configure(flows[0]["flow_id"])
        selection = {}
    else:
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": config_entries.SOURCE_USER}
        )
        selection = {CONF_ADDRESS: ADDRESS}
    assert result["type"] is FlowResultType.FORM
    # The DAC is turned off and on, which shows its Bluetooth chip's name first.
    advertise(hass, name="QCC5125")
    advertise(hass, name=name)
    info = next(
        info
        for info in bluetooth.async_discovered_service_info(hass, connectable=True)
        if info.address == ADDRESS
    )
    assert info.name == "QCC5125"
    simulation.configure = keep_connected
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], selection
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["result"].unique_id == ADDRESS
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(result["result"].entry_id)


async def test_temporary_name_alone_is_not_offered(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    # Other products with this Bluetooth chip can have the same name.
    advertise(hass, name="QCC5125")
    advertise(hass, name="DX5 II")
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "no_devices"
    simulation.connect.assert_not_called()


async def test_bluetooth_dependency_alignment(hass: HomeAssistant) -> None:
    integration = await loader.async_get_integration(hass, "bluetooth")
    for requirement in integration.manifest["requirements"]:
        package, expected_version = requirement.split("==")
        assert version(package) == expected_version


async def test_no_adapters(hass: HomeAssistant, simulation: Simulation) -> None:
    simulation.unregister.pop("local")()
    simulation.unregister.pop("proxy")()
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "no_adapters"
    translations = await async_get_translations(hass, "en", "config", {DOMAIN})
    assert translations[f"component.{DOMAIN}.config.abort.no_adapters"]
    assert not simulation.clients


async def test_no_connectable_candidates(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass, name="DX5 II", connectable=False)
    advertise(hass, SECOND, name="DX5 III")
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "no_devices"
    assert not simulation.clients


async def test_selection(hass: HomeAssistant, simulation: Simulation) -> None:
    advertise(hass)
    advertise(hass, ADDRESS.lower(), source="proxy")
    advertise(hass, SECOND.lower(), name="DX5-2")
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    assert result["type"] is FlowResultType.FORM
    assert not simulation.clients
    schema = result["data_schema"]
    assert schema is not None
    options = next(iter(schema.schema.values())).container
    assert set(options) == {ADDRESS, SECOND}
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADDRESS: SECOND}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["result"].unique_id == SECOND
    assert result["data"] == {CONF_ADDRESS: SECOND}
    # Every output starts with a visible -50 dB (raw 100) maximum.
    assert result["result"].options == {
        CONF_CONNECTION_MODE: CONNECTION_PERSISTENT,
        **dict.fromkeys(LIMIT_KEYS, 100),
    }
    await hass.async_block_till_done()
    assert [address.upper() for address in simulation.addresses] == [SECOND, SECOND]
    assert await hass.config_entries.async_unload(result["result"].entry_id)
    for client in simulation.clients:
        client.assert_released()


async def test_duplicate_entry(hass: HomeAssistant, simulation: Simulation) -> None:
    advertise(hass)
    entry = MockConfigEntry(
        domain=DOMAIN, unique_id=ADDRESS, data={CONF_ADDRESS: ADDRESS}
    )
    entry.add_to_hass(hass)
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADDRESS: ADDRESS}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "already_configured"
    assert not simulation.clients


async def test_incompatible_device(hass: HomeAssistant, simulation: Simulation) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt.client.services.get_service, "return_value", None
    )
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ADDRESS: ADDRESS}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": "incompatible_device"}
    simulation.clients[0].assert_released()
    hass.config_entries.flow.async_abort(result["flow_id"])


@pytest.mark.parametrize("remove_flow", [True, False])
async def test_concurrent_selection_and_cancellation(
    hass: HomeAssistant, simulation: Simulation, remove_flow: bool
) -> None:
    advertise(hass)
    entered = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def wait_for_status(*args: object, **kwargs: object) -> None:
            entered.set()
            await asyncio.Future[None]()

        gatt.client.write_gatt_char.side_effect = wait_for_status

    simulation.configure = configure
    first = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    second = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    task = asyncio.create_task(
        hass.config_entries.flow.async_configure(
            first["flow_id"], {CONF_ADDRESS: ADDRESS}
        )
    )
    await reached(entered)
    repeated = await hass.config_entries.flow.async_configure(
        first["flow_id"], {CONF_ADDRESS: ADDRESS}
    )
    assert repeated["type"] is FlowResultType.FORM
    assert repeated["errors"] == {"base": "validation_in_progress"}
    result = await hass.config_entries.flow.async_configure(
        second["flow_id"], {CONF_ADDRESS: ADDRESS}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "already_in_progress"
    if remove_flow:
        hass.config_entries.flow.async_abort(first["flow_id"])
    else:
        task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    simulation.clients[0].assert_released()
    assert not hass.config_entries.async_entries(DOMAIN)
    if hass.config_entries.flow.async_progress_by_handler(DOMAIN):
        hass.config_entries.flow.async_abort(first["flow_id"])


@pytest.mark.parametrize(
    ("name", "connectable", "reason"),
    [
        ("Headphones", True, "incompatible_device"),
        ("TOPPING DX5 II", False, "no_connectable_path"),
    ],
)
async def test_unsuitable_discovery_is_not_offered(
    hass: HomeAssistant,
    simulation: Simulation,
    name: str,
    connectable: bool,
    reason: str,
) -> None:
    advertise(hass, name=name, connectable=connectable)
    info = next(
        info
        for info in bluetooth.async_discovered_service_info(hass, connectable=False)
        if info.address == ADDRESS
    )
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_BLUETOOTH}, data=info
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == reason
    simulation.connect.assert_not_called()


async def test_confirming_twice_connects_once(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass, name="TOPPING DX5 II", source="proxy")
    await hass.async_block_till_done(wait_background_tasks=True)
    flow = hass.config_entries.flow.async_progress_by_handler(DOMAIN)[0]["flow_id"]
    entered = asyncio.Event()
    release = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        keep_connected(gatt)

        async def transmit(*args: object, **kwargs: object) -> None:
            entered.set()
            await release.wait()
            gatt.emit(WIRE)

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    first = asyncio.create_task(hass.config_entries.flow.async_configure(flow, {}))
    await reached(entered)
    repeated = await hass.config_entries.flow.async_configure(flow, {})
    assert repeated["type"] is FlowResultType.FORM
    assert repeated["errors"] == {"base": "validation_in_progress"}
    assert len(simulation.clients) == 1
    simulation.configure = keep_connected
    release.set()
    result = await first
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(result["result"].entry_id)


@pytest.mark.parametrize("missing", [True, False])
async def test_selection_failure(
    hass: HomeAssistant, simulation: Simulation, missing: bool
) -> None:
    advertise(hass)
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    if missing:
        with patch(
            "homeassistant.components.bluetooth.async_discovered_service_info",
            return_value=[],
        ):
            result = await hass.config_entries.flow.async_configure(
                result["flow_id"], {CONF_ADDRESS: ADDRESS}
            )
        error = "device_unavailable"
        assert not simulation.clients
    else:
        simulation.connect.side_effect = BleakError("private address")
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADDRESS: ADDRESS}
        )
        error = "cannot_connect"
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": error}
    translations = await async_get_translations(hass, "en", "config", {DOMAIN})
    assert translations[f"component.{DOMAIN}.config.error.{error}"]
    assert not hass.config_entries.async_entries(DOMAIN)
    hass.config_entries.flow.async_abort(result["flow_id"])


@pytest.mark.parametrize("discovered", [False, True])
@pytest.mark.parametrize(
    ("fault", "expected"),
    [
        ("fragment", "unsupported_fragmentation"),
        ("checksum", "invalid_response"),
        ("timeout", "response_timeout"),
        ("incomplete_fragments", "response_timeout"),
        ("model", "incompatible_device"),
        ("disconnect", "cannot_connect"),
        ("cleanup", "cleanup_failed"),
        ("both", "cleanup_failed"),
    ],
)
async def test_validation_diagnostics(
    hass: HomeAssistant,
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    discovered: bool,
    fault: str,
    expected: str,
) -> None:
    caplog.set_level(logging.DEBUG, logger="custom_components.topping_control")
    advertise(
        hass, name="TOPPING DX5 II" if discovered else "TOPPING-DX5-II", source="proxy"
    )
    if discovered:
        await hass.async_block_till_done(wait_background_tasks=True)
        flows = hass.config_entries.flow.async_progress_by_handler(DOMAIN)
        assert len(flows) == 1
        result = await hass.config_entries.flow.async_configure(flows[0]["flow_id"])
        selection = {}
    else:
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": config_entries.SOURCE_USER}
        )
        selection = {CONF_ADDRESS: ADDRESS}
    assert result["type"] is FlowResultType.FORM

    def configure(gatt: SimulatedGatt) -> None:
        async def lose_connection(*args: object, **kwargs: object) -> None:
            await gatt.disconnect()

        if fault in ("fragment", "both"):
            gatt.response = b"\x5e\xc7\xff\xfc\x00\x40" + FRAME[6:70]
        if fault == "checksum":
            gatt.response = FRAME[:-1] + bytes([FRAME[-1] ^ 1])
        if fault == "timeout":
            gatt.response = FRAME[:3]
        if fault == "model":
            gatt.response = status_frame(device_name="DX5 III")
        if fault == "disconnect":
            gatt.client.write_gatt_char.side_effect = lose_connection
        if fault == "incomplete_fragments":
            gatt.response = WIRE_PARTS[0]
        if fault in ("cleanup", "both"):
            gatt.client.disconnect.side_effect = BleakError("private-canary-" + ADDRESS)

    simulation.configure = configure
    with patch.object(transport, "RESPONSE_TIMEOUT", 0.01):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], selection
        )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": expected}
    translations = await async_get_translations(hass, "en", "config", {DOMAIN})
    assert translations[f"component.{DOMAIN}.config.error.{expected}"]
    assert not hass.config_entries.async_entries(DOMAIN)
    if fault == "both":
        assert "unsupported_sequence" in caplog.text
        assert "cleanup success=False resolved=False" in caplog.text
    for record in caplog.records:
        if record.name.startswith("custom_components.topping_control"):
            assert ADDRESS not in record.getMessage()
            assert "private-canary" not in record.getMessage()
    if fault in ("cleanup", "both"):
        gatt = simulation.clients[0]
        gatt.client.disconnect.side_effect = gatt.disconnect
        assert await transport.async_retry_cleanup(hass, ADDRESS)
    simulation.clients[0].assert_released(disconnected_early=fault == "disconnect")
    hass.config_entries.flow.async_abort(result["flow_id"])


async def test_an_abandoned_validation_releases_the_connection(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """Without an entry, no later attempt would end the connection of the DAC."""
    advertise(hass)
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    simulation.configure = lambda gatt: setattr(
        gatt.client.disconnect, "side_effect", BleakError("busy")
    )
    with patch.object(transport, "BACKOFF", (0.01, 0.01)):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_ADDRESS: ADDRESS}
        )
        assert result["errors"] == {"base": "cleanup_failed"}
        hass.config_entries.flow.async_abort(result["flow_id"])
        gatt = simulation.clients[0]
        assert gatt.client.is_connected
        gatt.client.disconnect.side_effect = gatt.disconnect
        await wait_until(lambda: not hass.data[transport._TRANSACTIONS])
    assert len(simulation.clients) == 1
    gatt.assert_released()
