"""Exercise the complete simulated read-only BLE transaction."""

import asyncio
import json
import struct
import zlib
from unittest.mock import patch

import pytest
from bleak.exc import BleakError
from bleak_retry_connector import BleakOutOfConnectionSlotsError
from homeassistant.core import HomeAssistant

from custom_components.topping_ble import transport

from .conftest import ADDRESS, FRAME, SECOND, SimulatedGatt, Simulation, advertise


def status_frame(**settings: object) -> bytes:
    message = json.loads(zlib.decompress(FRAME[6:-4], wbits=-15))
    message["data"].update(settings)
    compressed = zlib.compress(json.dumps(message).encode(), wbits=-15)
    return (
        struct.pack(">2sHH", b"\x5e\xc7", 65534, len(compressed) + 4)
        + compressed
        + zlib.crc32(compressed).to_bytes(4, "big")
    )


async def test_repeated_transactions_and_recovery(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    for _ in range(50):
        status = await transport.async_get_status(hass, ADDRESS)
        assert status.raw["volume"] == 100
    simulation.configure = lambda gatt: setattr(gatt, "response", b"")
    with (
        patch.object(transport, "RESPONSE_TIMEOUT", 0.01),
        pytest.raises(transport.CommunicationError),
    ):
        await transport.async_get_status(hass, ADDRESS)
    simulation.configure = lambda _: None
    for _ in range(50):
        status = await transport.async_get_status(hass, ADDRESS)
        assert status.raw["device_name"] == "DX5 II"
    assert len(simulation.clients) == 101
    for gatt in simulation.clients:
        gatt.client.write_gatt_char.assert_awaited_once()
        gatt.assert_released()


@pytest.mark.parametrize(
    "problem",
    [
        "service",
        "write",
        "notify",
        "write_property",
        "notify_property",
        "capacity",
        "ambiguous",
    ],
)
async def test_gatt_validation(
    hass: HomeAssistant, simulation: Simulation, problem: str
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        match problem:
            case "service":
                gatt.client.services.get_service.return_value = None
            case "write":
                gatt.service.characteristics = [gatt.notify]
            case "notify":
                gatt.service.characteristics = [gatt.write]
            case "write_property":
                gatt.write.properties = ["write"]
            case "notify_property":
                gatt.notify.properties = ["indicate"]
            case "capacity":
                gatt.write.max_write_without_response_size = 73
            case "ambiguous":
                gatt.service.characteristics.append(gatt.write)

    simulation.configure = configure
    with (
        patch.object(transport, "CAPACITY_TIMEOUT", 0.01),
        pytest.raises(transport.IncompatibleDevice),
    ):
        await transport.async_get_status(hass, ADDRESS)
    gatt = simulation.clients[0]
    gatt.client.write_gatt_char.assert_not_awaited()
    gatt.client.start_notify.assert_not_awaited()
    gatt.assert_released()


@pytest.mark.parametrize(
    "operation", ["start_notify", "write_gatt_char", "stop_notify", "disconnect"]
)
async def test_operation_timeouts(
    hass: HomeAssistant, simulation: Simulation, operation: str
) -> None:
    advertise(hass)

    async def hang(*args: object, **kwargs: object) -> None:
        await asyncio.Future[None]()

    simulation.configure = lambda gatt: setattr(
        getattr(gatt.client, operation), "side_effect", hang
    )
    with (
        patch.multiple(
            transport,
            SUBSCRIBE_TIMEOUT=0.01,
            WRITE_TIMEOUT=0.01,
            UNSUBSCRIBE_TIMEOUT=0.01,
            DISCONNECT_TIMEOUT=0.01,
        ),
        pytest.raises(transport.CommunicationError),
    ):
        await transport.async_get_status(hass, ADDRESS)
    gatt = simulation.clients[0]
    if operation == "disconnect":
        assert gatt.client.is_connected
        gatt.client.disconnect.side_effect = gatt.disconnect
        assert await transport.async_retry_cleanup(hass, ADDRESS)
    assert not gatt.client.is_connected
    gatt.assert_read_only()
    if operation == "start_notify":
        gatt.client.write_gatt_char.assert_not_awaited()


async def test_connection_failure_and_slots(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    for error in (
        BleakError("internal address"),
        BleakOutOfConnectionSlotsError("internal address"),
    ):
        simulation.connect.side_effect = error
        with pytest.raises(
            transport.CommunicationError, match="Bluetooth transaction failed"
        ):
            await transport.async_get_status(hass, ADDRESS)
    simulation.connect.side_effect = simulation.establish
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100


async def test_connect_timeout_tracks_created_client(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    gatt = SimulatedGatt()

    # Invoke the actual tracking subclass before the connector is cancelled.
    class FakeClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            self.is_connected = True

        async def disconnect(self) -> None:
            self.is_connected = False
            await gatt.disconnect()

    async def connect(
        client_class: type[FakeClient], *args: object, **kwargs: object
    ) -> None:
        client_class()
        await asyncio.Future[None]()

    simulation.connect.side_effect = connect
    with (
        patch("bleak.BleakClient", FakeClient),
        patch.object(transport, "CONNECT_TIMEOUT", 0.01),
        pytest.raises(transport.CommunicationError),
    ):
        await transport.async_get_status(hass, ADDRESS)
    assert not gatt.client.is_connected


async def test_disconnected_during_write(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        async def interrupt(*args: object, **kwargs: object) -> None:
            await gatt.disconnect()
            await asyncio.Future[None]()

        gatt.client.write_gatt_char.side_effect = interrupt

    simulation.configure = configure
    with pytest.raises(transport.CommunicationError, match="disconnected"):
        await asyncio.wait_for(transport.async_get_status(hass, ADDRESS), timeout=1)
    simulation.configure = lambda _: None
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100


async def test_cleanup_blocks_new_connection(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt.client.disconnect, "side_effect", BleakError("disconnect failed")
    )
    with pytest.raises(transport.CommunicationError, match="cleanup failed"):
        await transport.async_get_status(hass, ADDRESS)
    with pytest.raises(transport.CommunicationError, match="cleanup failed"):
        await transport.async_get_status(hass, ADDRESS)
    assert len(simulation.clients) == 1
    gatt = simulation.clients[0]
    gatt.client.disconnect.side_effect = gatt.disconnect
    simulation.configure = lambda _: None
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    assert len(simulation.clients) == 2
    for client in simulation.clients:
        client.assert_released()


async def test_cancellation_and_stale_callback(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entered = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def wait(*args: object, **kwargs: object) -> None:
            entered.set()
            await asyncio.Future[None]()

        gatt.client.write_gatt_char.side_effect = wait

    simulation.configure = configure
    task = asyncio.create_task(transport.async_get_status(hass, ADDRESS))
    await entered.wait()
    with pytest.raises(transport.CommunicationError, match="active"):
        await transport.async_get_status(hass, ADDRESS)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    old = simulation.clients[0]
    old.assert_released()
    old.emit(FRAME)
    entered.clear()

    def configure_next(gatt: SimulatedGatt) -> None:
        async def write_without_reply(*args: object, **kwargs: object) -> None:
            entered.set()

        gatt.client.write_gatt_char.side_effect = write_without_reply

    simulation.configure = configure_next
    task = asyncio.create_task(transport.async_get_status(hass, ADDRESS))
    await entered.wait()
    old.emit(FRAME)
    simulation.clients[1].emit(status_frame(volume=101))
    assert (await task).raw["volume"] == 101
    simulation.clients[1].assert_released()


async def test_address_reresolution(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    await transport.async_get_status(hass, ADDRESS)
    with patch(
        "homeassistant.components.bluetooth.async_ble_device_from_address",
        return_value=None,
    ):
        with pytest.raises(transport.DeviceUnavailable):
            await transport.async_get_status(hass, ADDRESS)
    simulation.unregister.pop("local")()
    advertise(hass, source="proxy")
    await transport.async_get_status(hass, ADDRESS)
    assert simulation.addresses == [ADDRESS, ADDRESS]
    assert simulation.devices[0] is not simulation.devices[1]


async def test_connected_address_must_match_selection(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(gatt.client, "address", SECOND)
    with pytest.raises(transport.DeviceUnavailable):
        await transport.async_get_status(hass, ADDRESS)
    gatt = simulation.clients[0]
    gatt.client.write_gatt_char.assert_not_awaited()
    gatt.client.start_notify.assert_not_awaited()
    gatt.assert_released()


async def test_model_and_invalid_response(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    frame = status_frame(device_name="DX5 III")
    simulation.configure = lambda gatt: setattr(gatt, "response", frame)
    with pytest.raises(transport.IncompatibleDevice):
        await transport.async_get_status(hass, ADDRESS)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", FRAME[:-1] + bytes([FRAME[-1] ^ 1])
    )
    with pytest.raises(transport.CommunicationError, match="Invalid status"):
        await transport.async_get_status(hass, ADDRESS)
    for gatt in simulation.clients:
        gatt.assert_released()


@pytest.mark.parametrize(
    "error",
    [
        ValueError("private notification details"),
        RuntimeError("private backend details"),
        asyncio.CancelledError(),
    ],
)
async def test_unexpected_unsubscribe_failure_disconnects(
    hass: HomeAssistant, simulation: Simulation, error: BaseException
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt.client.stop_notify, "side_effect", error
    )
    with pytest.raises(transport.CommunicationError, match="Connection cleanup failed"):
        await transport.async_get_status(hass, ADDRESS)
    simulation.clients[0].assert_released()
    simulation.configure = lambda _: None
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100


async def test_backend_cancelled_operation_is_recoverable(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt.client.write_gatt_char, "side_effect", asyncio.CancelledError()
    )
    with pytest.raises(transport.CommunicationError, match="operation cancelled"):
        await transport.async_get_status(hass, ADDRESS)
    simulation.clients[0].assert_released()
    simulation.configure = lambda _: None
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100


async def test_cancellation_resistant_write_blocks_until_settled(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    release = asyncio.Event()
    cancelled = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def resistant(*args: object, **kwargs: object) -> None:
            try:
                await asyncio.Future[None]()
            except asyncio.CancelledError:
                cancelled.set()
                await release.wait()

        gatt.client.write_gatt_char.side_effect = resistant

    simulation.configure = configure
    try:
        with patch.multiple(transport, WRITE_TIMEOUT=0.01, DISCONNECT_TIMEOUT=0.01):
            with pytest.raises(transport.CommunicationError):
                await asyncio.wait_for(
                    transport.async_get_status(hass, ADDRESS), timeout=0.5
                )
            assert cancelled.is_set()
            with pytest.raises(transport.CommunicationError, match="cleanup failed"):
                await asyncio.wait_for(
                    transport.async_get_status(hass, ADDRESS), timeout=0.5
                )
            assert len(simulation.clients) == 1
    finally:
        release.set()
        assert await transport.async_retry_cleanup(hass, ADDRESS)
    simulation.clients[0].assert_released()
    simulation.configure = lambda _: None
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100


async def test_late_connection_creation_cannot_escape_cleanup(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    release = asyncio.Event()
    late_client = SimulatedGatt()

    async def delayed_connect(*args: object, **kwargs: object) -> object:
        try:
            await asyncio.Future[None]()
        except asyncio.CancelledError:
            await release.wait()
        return late_client.client

    simulation.connect.side_effect = delayed_connect
    try:
        with patch.multiple(transport, CONNECT_TIMEOUT=0.01, DISCONNECT_TIMEOUT=0.01):
            with pytest.raises(transport.CommunicationError):
                await asyncio.wait_for(
                    transport.async_get_status(hass, ADDRESS), timeout=0.5
                )
            with pytest.raises(transport.CommunicationError, match="cleanup failed"):
                await asyncio.wait_for(
                    transport.async_get_status(hass, ADDRESS), timeout=0.5
                )
            assert simulation.connect.await_count == 1
    finally:
        release.set()
        assert await transport.async_retry_cleanup(hass, ADDRESS)
    late_client.assert_released()
    late_client.assert_read_only()


async def test_cancellation_during_cleanup_waits_without_publishing(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entered = asyncio.Event()
    release = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def delayed_disconnect() -> None:
            entered.set()
            await release.wait()
            await gatt.disconnect()

        gatt.client.disconnect.side_effect = delayed_disconnect

    simulation.configure = configure
    task = asyncio.create_task(transport.async_get_status(hass, ADDRESS))
    await entered.wait()
    task.cancel()
    await asyncio.sleep(0)
    task.cancel()
    await asyncio.sleep(0)
    assert not task.done()
    release.set()
    with pytest.raises(asyncio.CancelledError):
        await task
    simulation.clients[0].assert_released()


async def test_duplicate_response_does_not_replace_first_status(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        async def transmit(*args: object, **kwargs: object) -> None:
            gatt.emit(FRAME)
            gatt.emit(status_frame(volume=101))

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    simulation.clients[0].assert_released()
