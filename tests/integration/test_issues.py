"""The problems shown under Repairs appear, and disappear when they are solved."""

import re
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from unittest.mock import Mock, patch

import bleak
import pytest
from bleak.exc import BleakError
from habluetooth import get_manager
from homeassistant.components import bluetooth
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry
from homeassistant.helpers.issue_registry import IssueEntry, IssueSeverity

from custom_components.topping_control import local_adapter, persistent, transport
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONNECTION_FRESH,
    CONNECTION_PERSISTENT,
    DOMAIN,
)
from custom_components.topping_control.issues import _UNANSWERED, async_note_adapter
from custom_components.topping_control.transport import SERVICE_UUID

from .conftest import (
    ADDRESS,
    FRAME,
    UNSOLICITED,
    SimulatedGatt,
    Simulation,
    advertise,
    create_entry,
    wait_until,
)
from .test_local_adapter import Kernel, kernel  # noqa: F401

both_modes = pytest.mark.parametrize("mode", [CONNECTION_FRESH, CONNECTION_PERSISTENT])


@pytest.fixture(autouse=True)
def short_timeout() -> Iterator[None]:
    with patch.object(transport, "RESPONSE_TIMEOUT", 0.02):
        yield


def issues(hass: HomeAssistant) -> dict[str, IssueEntry]:
    return {
        issue_id: issue
        for (domain, issue_id), issue in issue_registry.async_get(hass).issues.items()
        if domain == DOMAIN
    }


def assert_guide(issue: IssueEntry) -> None:
    """The link of the message leads to a heading that exists."""
    url, _, anchor = (issue.learn_more_url or "").partition("#")
    assert url.endswith("/blob/main/docs/usage.md")
    guide = Path(__file__).parents[2] / "docs/usage.md"
    headings = re.findall(r"^#+ (.+)$", guide.read_text(encoding="utf-8"), re.M)
    assert anchor in [heading.lower().replace(" ", "-") for heading in headings]


def answering(gatt: SimulatedGatt) -> None:
    gatt.persistent = True
    gatt.pre_request = UNSOLICITED


def silent(gatt: SimulatedGatt) -> None:
    gatt.persistent = True
    gatt.pre_request = gatt.response = b""


def garbled(gatt: SimulatedGatt) -> None:
    gatt.persistent = True
    gatt.pre_request = b""
    gatt.response = FRAME[:20]


def unreachable(gatt: SimulatedGatt) -> None:
    gatt.client.start_notify.side_effect = BleakError("simulated")


async def retry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Set the entry up again, as Home Assistant does after a while.

    The tests run in real time, because a simulated clock also stops the timeouts.
    """
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()


async def fail_setup(hass: HomeAssistant, mode: str) -> ConfigEntry:
    advertise(hass)
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: mode})
    assert not await hass.config_entries.async_setup(entry.entry_id)
    return entry


@both_modes
async def test_no_answer_during_setup(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    simulation.configure = silent
    entry = await fail_setup(hass, mode)
    await retry(hass, entry)
    assert len(simulation.clients) == 2
    assert not issues(hass)
    await retry(hass, entry)
    (issue,) = issues(hass).values()
    assert issue.translation_key == "no_answer"
    assert issue.translation_placeholders == {"name": entry.title}
    assert issue.severity is IssueSeverity.ERROR
    assert issue.config_entry_id == entry.entry_id
    assert not issue.is_fixable
    assert_guide(issue)
    # The user ignores it, and that must survive the next attempts.
    issue_registry.async_ignore_issue(hass, DOMAIN, issue.issue_id, True)
    await retry(hass, entry)
    assert len(simulation.clients) == 4
    assert [i.dismissed_version is not None for i in issues(hass).values()] == [True]

    simulation.configure = answering
    await retry(hass, entry)
    assert entry.state is ConfigEntryState.LOADED
    assert not issues(hass)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_ignored_message_does_not_hide_the_next_problem(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """Home Assistant remembers an ignored message after a restart."""
    simulation.configure = silent
    entry = await fail_setup(hass, CONNECTION_FRESH)
    for _ in range(2):
        await retry(hass, entry)
    issue_registry.async_ignore_issue(hass, DOMAIN, f"no_answer_{entry.entry_id}", True)
    # The number of missing answers does not survive a restart, but the message does.
    hass.data[_UNANSWERED].clear()
    simulation.configure = answering
    await retry(hass, entry)
    assert not issues(hass)
    simulation.configure = silent
    for _ in range(3):
        await retry(hass, entry)
    (issue,) = issues(hass).values()
    assert issue.dismissed_version is None


@both_modes
async def test_no_answer_while_running(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    advertise(hass)
    simulation.configure = answering
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: mode})
    with patch.object(persistent, "BACKOFF", (0.01,)):
        assert await hass.config_entries.async_setup(entry.entry_id)
        simulation.configure = silent
        first = simulation.clients[0]
        if mode == CONNECTION_PERSISTENT:
            assert first.disconnected is not None
            first.disconnected(first.client)
            await wait_until(lambda: issues(hass))
            # The lost connection itself was not a missing answer.
            assert len(simulation.clients) >= 4
        else:
            for number in range(3):
                assert not issues(hass), number
                await entry.runtime_data.async_refresh()
        assert [i.translation_key for i in issues(hass).values()] == ["no_answer"]

        simulation.configure = answering
        if mode == CONNECTION_PERSISTENT:
            await wait_until(lambda: not issues(hass))
        else:
            await entry.runtime_data.async_refresh()
        assert not issues(hass)
        assert entry.runtime_data.last_update_success

        # An answer starts the count again.
        if mode == CONNECTION_FRESH:
            simulation.configure = silent
            for _ in range(2):
                await entry.runtime_data.async_refresh()
            assert not issues(hass)
        assert await hass.config_entries.async_unload(entry.entry_id)


@both_modes
@pytest.mark.parametrize("configure", [garbled, unreachable])
async def test_other_failures(
    hass: HomeAssistant,
    simulation: Simulation,
    mode: str,
    configure: Any,
) -> None:
    """The TOPPING app would not help here."""
    simulation.configure = configure
    entry = await fail_setup(hass, mode)
    for _ in range(4):
        await retry(hass, entry)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    assert len(simulation.clients) >= 5
    assert not issues(hass)


async def test_no_answer_ends_with_the_entry(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    simulation.configure = silent
    entry = await fail_setup(hass, CONNECTION_FRESH)
    for _ in range(2):
        await retry(hass, entry)
    assert issues(hass)
    await hass.config_entries.async_remove(entry.entry_id)
    assert not issues(hass)


async def connect(hass: HomeAssistant) -> None:
    await transport.async_get_status(hass, ADDRESS)


async def test_missing_permission(
    hass: HomeAssistant,
    kernel: Kernel,  # noqa: F811
) -> None:
    kernel.usable = False
    client = local_adapter.client_class(hass, bleak.BleakClient, SERVICE_UUID)
    device = kernel.scanner.seen[ADDRESS][0]
    instance: Any = client(device, _is_retry_client=True)
    for _ in range(2):
        instance._async_get_backend_for_ble_device(Mock(), kernel.scanner, device)
    (issue,) = issues(hass).values()
    assert issue.translation_key == issue.issue_id == "adapter_permissions"
    assert issue.severity is IssueSeverity.WARNING
    assert_guide(issue)
    # Home Assistant started again with the permissions.
    kernel.usable = True
    with patch.object(transport, "RESPONSE_TIMEOUT", 10):
        await connect(hass)
    assert not issues(hass)


async def test_interval_that_cannot_be_loaded(
    hass: HomeAssistant,
    kernel: Kernel,  # noqa: F811
) -> None:
    with patch.object(transport, "RESPONSE_TIMEOUT", 10):
        with patch.object(local_adapter, "get_manager") as manager:
            manager.return_value.get_bluez_mgmt_ctl.return_value = None
            await connect(hass)
            assert list(issues(hass)) == ["adapter_permissions"]
        await connect(hass)
    assert not issues(hass)


async def test_interval_that_fails_for_a_moment(
    hass: HomeAssistant,
    kernel: Kernel,  # noqa: F811
) -> None:
    """The library has the permissions, but lost its connection to the kernel."""
    control: Any = get_manager().get_bluez_mgmt_ctl()
    with (
        patch.object(transport, "RESPONSE_TIMEOUT", 10),
        patch.object(control, "load_conn_params_explicit", return_value=False),
    ):
        await connect(hass)
        assert not issues(hass)
        async_note_adapter(hass, permitted=False)
        await connect(hass)
    assert issues(hass)


async def test_adapter_while_bluetooth_starts(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """Without any scanner, nothing is known about the adapter."""
    async_note_adapter(hass, permitted=False)
    with patch.object(bluetooth, "async_current_scanners", return_value=[]):
        local_adapter.client_class(hass, bleak.BleakClient, SERVICE_UUID)
    assert issues(hass)


async def test_adapter_no_longer_used(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """Without a local adapter, only proxies are left and need no permission."""
    async_note_adapter(hass, permitted=False)
    assert issues(hass)
    advertise(hass, source="proxy")
    await connect(hass)
    assert not issues(hass)


async def test_adapter_issue_ends_with_the_last_entry(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    entries = [create_entry(hass), create_entry(hass, "AA:BB:CC:DD:EE:77")]
    async_note_adapter(hass, permitted=False)
    await hass.config_entries.async_remove(entries[0].entry_id)
    assert issues(hass)
    await hass.config_entries.async_remove(entries[1].entry_id)
    assert not issues(hass)
