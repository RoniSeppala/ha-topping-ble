"""Exercise the release of a connection through a Bluetooth proxy that disappears.

The simulated client follows bleak_esphome 4.0.0: after every attempt to disconnect it
reports that it is not connected, even if the attempt was cancelled or failed. It fails
with a timeout while the proxy does not answer, and with another error once Home
Assistant knows that the connection to the proxy has ended.
"""

import asyncio
from collections.abc import Iterator
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from homeassistant.core import HomeAssistant

from custom_components.topping_control import persistent, transport
from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONNECTION_PERSISTENT,
)

from .conftest import (
    ADDRESS,
    SimulatedGatt,
    Simulation,
    advertise,
    create_entry,
    settle,
    wait_until,
)
from .test_persistent import configure


@pytest.fixture(autouse=True)
def short_waits() -> Iterator[None]:
    with (
        patch.multiple(transport, DISCONNECT_TIMEOUT=0.02, UNSUBSCRIBE_TIMEOUT=0.02),
        patch.object(transport, "RESPONSE_TIMEOUT", 0.05),
        patch.multiple(persistent, BACKOFF=(0.02,), MIN_REQUEST_INTERVAL=0),
    ):
        yield


class Proxy:
    """The proxy of one connection, which first stops answering without a sign."""

    def __init__(self, gatt: SimulatedGatt) -> None:
        self.gatt = gatt
        # What an attempt to disconnect meets: "silent", "timeout", "gone" or "back".
        self.state = "silent"
        self.attempts = 0
        gatt.client.disconnect.side_effect = self.disconnect
        gatt.client.stop_notify.side_effect = BleakError("no answer")

    async def disconnect(self) -> None:
        self.attempts += 1
        try:
            if self.state == "silent":
                await asyncio.Event().wait()
            elif self.state == "timeout":
                raise TimeoutError("no answer")
            elif self.state == "gone":
                raise BleakError("Not connected to the proxy")
        finally:
            await self.gatt.disconnect()


async def fail_a_read(hass: HomeAssistant, simulation: Simulation) -> Proxy:
    """Lose the proxy during a read, which leaves the connection unresolved."""
    proxies: list[Proxy] = []

    def lose(gatt: SimulatedGatt) -> None:
        gatt.response = b""
        proxies.append(Proxy(gatt))

    advertise(hass, source="proxy")
    simulation.configure = lose
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.cleanup_failed
    assert failure.value.cleanup_resolved is False
    simulation.configure = lambda _: None
    return proxies[0]


async def blocked(hass: HomeAssistant, simulation: Simulation) -> None:
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.reason == "previous_cleanup"
    assert len(simulation.clients) == 1


async def test_a_proxy_that_is_gone_does_not_block_a_new_connection(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    proxy = await fail_a_read(hass, simulation)
    # The client says that it is not connected, but only because of our own attempt.
    assert not proxy.gatt.client.is_connected
    await blocked(hass, simulation)
    proxy.state = "timeout"
    await blocked(hass, simulation)
    proxy.state = "gone"
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    assert len(simulation.clients) == 2
    simulation.clients[1].assert_released()
    assert not hass.data[transport._TRANSACTIONS]


async def test_the_attempt_that_changes_the_report_proves_nothing(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """The first error also makes the client report that it is not connected."""
    advertise(hass, source="proxy")

    def lose(gatt: SimulatedGatt) -> None:
        Proxy(gatt).state = "gone"

    simulation.configure = lose
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.cleanup_resolved is False
    assert not simulation.clients[0].client.is_connected
    assert await transport.async_retry_cleanup(hass, ADDRESS)
    assert not hass.data[transport._TRANSACTIONS]


async def test_a_client_that_still_reports_a_connection_stays_blocked(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """As BlueZ does when its disconnect fails."""
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt.client.disconnect, "side_effect", BleakError("failed")
    )
    with pytest.raises(transport.CommunicationError):
        await transport.async_get_status(hass, ADDRESS)
    simulation.configure = lambda _: None
    for _ in range(3):
        await blocked(hass, simulation)
    gatt = simulation.clients[0]
    gatt.client.disconnect.side_effect = gatt.disconnect
    assert await transport.async_retry_cleanup(hass, ADDRESS)


async def test_a_connection_that_ended_before_needs_only_one_attempt(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    """Home Assistant noticed first that the proxy is gone."""
    advertise(hass, source="proxy")
    lost: list[None] = []
    session = transport.PersistentSession(lambda _: None, lambda: lost.append(None))
    simulation.configure = configure
    with pytest.raises(transport.CommunicationError) as failure:
        async with transport.async_persistent_session(hass, ADDRESS, session):
            await session.read_status()
            proxy = Proxy(simulation.clients[0])
            proxy.state = "gone"
            await proxy.gatt.disconnect()
            await session.read_status()
    assert failure.value.reason == "disconnected"
    assert not failure.value.cleanup_failed
    assert (proxy.attempts, len(lost)) == (1, 1)
    assert not hass.data[transport._TRANSACTIONS]


async def test_persistent_monitoring_continues_on_a_new_connection(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass, source="proxy")
    simulation.configure = configure
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: CONNECTION_PERSISTENT})
    assert await hass.config_entries.async_setup(entry.entry_id)
    runtime = entry.runtime_data
    gatt = simulation.clients[0]
    gatt.client.write_gatt_char.side_effect = None
    proxy = Proxy(gatt)
    await runtime.async_request_refresh()
    await wait_until(lambda: proxy.attempts >= 3)
    assert len(simulation.clients) == 1
    assert not runtime.last_update_success
    proxy.state = "gone"
    await wait_until(lambda: runtime.last_update_success)
    assert len(simulation.clients) == 2
    assert await hass.config_entries.async_unload(entry.entry_id)
    simulation.clients[1].assert_released()


@pytest.mark.parametrize("end", ["unload", "remove"])
@pytest.mark.parametrize("state", ["silent", "gone"])
async def test_the_end_of_the_entry_after_the_proxy_was_lost(
    hass: HomeAssistant, simulation: Simulation, end: str, state: str
) -> None:
    """Only a connection that may still exist keeps an owner that retries."""
    advertise(hass, source="proxy")
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    proxies: list[Proxy] = []

    def lose(gatt: SimulatedGatt) -> None:
        gatt.response = b""
        proxies.append(Proxy(gatt))

    simulation.configure = lose
    await entry.runtime_data.async_refresh()
    (proxy,) = proxies
    assert transport._TRANSACTIONS in hass.data
    assert ADDRESS in hass.data[transport._TRANSACTIONS]
    proxy.state = state
    if end == "unload":
        assert await hass.config_entries.async_unload(entry.entry_id)
    else:
        await hass.config_entries.async_remove(entry.entry_id)
    await settle()
    assert (ADDRESS in hass.data[transport._TRANSACTIONS]) is (state == "silent")
    if state == "silent":
        proxy.state = "back"
        assert await transport.async_retry_cleanup(hass, ADDRESS)
    assert not hass.data[transport._TRANSACTIONS]
