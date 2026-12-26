"""Exercise the complete simulated read-only BLE transaction."""

import asyncio
import logging
import struct
from unittest.mock import PropertyMock, patch

import pytest
from bleak.exc import BleakError
from bleak_retry_connector import BleakOutOfConnectionSlotsError
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import HomeAssistant
from pytest_homeassistant.components.bluetooth import (  # type: ignore[import-untyped]
    generate_ble_device,
)

from custom_components.topping_control import transport

from .conftest import (
    ADDRESS,
    FRAME,
    METER,
    NOTIFY_UUID,
    SECOND,
    SERVICE_UUID,
    UNSOLICITED,
    WIRE,
    WIRE_PARTS,
    WRITE_UUID,
    SimulatedGatt,
    Simulation,
    advertise,
    decode_request,
    event_frame,
    invalid_errmsg_frame,
    reached,
    status_frame,
    with_session,
)


@pytest.mark.parametrize("errmsg", [{"errmsg": "error"}, {}, {"errmsg": 0}])
async def test_invalid_status_error_message_recovery(
    hass: HomeAssistant, simulation: Simulation, errmsg: dict[str, object]
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", invalid_errmsg_frame(errmsg)
    )
    with pytest.raises(transport.CommunicationError) as error:
        await transport.async_get_status(hass, ADDRESS)
    assert error.value.reason == "invalid_envelope"
    simulation.clients[0].assert_released()
    simulation.configure = lambda _: None
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    simulation.clients[1].assert_released()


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


async def test_gatt_uuids_match_protocol_documentation(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    assert transport.SERVICE_UUID == SERVICE_UUID
    assert transport.WRITE_UUID == WRITE_UUID
    assert transport.NOTIFY_UUID == NOTIFY_UUID
    advertise(hass)
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    gatt = simulation.clients[0]
    gatt.client.services.get_service.assert_called_once_with(SERVICE_UUID)
    assert [
        decode_request(call.args[1])["cmd"]
        for call in gatt.client.write_gatt_char.call_args_list
    ] == [278]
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
    gatt.assert_application_writes()
    if operation == "start_notify":
        gatt.client.write_gatt_char.assert_not_awaited()


async def test_connection_failure_and_slots(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    for error, reason in (
        (BleakError("internal address"), "backend_failure"),
        (BleakOutOfConnectionSlotsError("internal address"), "connection_slots"),
    ):
        simulation.connect.side_effect = error
        with pytest.raises(
            transport.CommunicationError, match="Bluetooth transaction failed"
        ) as failure:
            await transport.async_get_status(hass, ADDRESS)
        assert failure.value.stage == "connect"
        assert failure.value.reason == reason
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
            gatt.emit(WIRE_PARTS[0])
            entered.set()
            await asyncio.Future[None]()

        gatt.client.write_gatt_char.side_effect = wait

    simulation.configure = configure
    task = asyncio.create_task(transport.async_get_status(hass, ADDRESS))
    await reached(entered)
    with pytest.raises(transport.CommunicationError, match="active"):
        await transport.async_get_status(hass, ADDRESS)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    old = simulation.clients[0]
    old.assert_released()
    old.emit(b"".join(WIRE_PARTS[1:]))
    entered.clear()

    def configure_next(gatt: SimulatedGatt) -> None:
        async def write_without_reply(*args: object, **kwargs: object) -> None:
            entered.set()

        gatt.client.write_gatt_char.side_effect = write_without_reply

    simulation.configure = configure_next
    task = asyncio.create_task(transport.async_get_status(hass, ADDRESS))
    await reached(entered)
    old.emit(b"".join(WIRE_PARTS[1:]))
    simulation.clients[1].emit(UNSOLICITED + status_frame(volume=101))
    assert (await task).raw["volume"] == 101
    simulation.clients[1].assert_released()


async def test_address_reresolution(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    await transport.async_get_status(hass, ADDRESS)
    with (
        patch(
            "homeassistant.components.bluetooth.async_ble_device_from_address",
            return_value=None,
        ),
        pytest.raises(transport.DeviceUnavailable),
    ):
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
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
    advertise(hass)
    frame = status_frame(
        device_name="DX5 III private-model-canary", secret="private-payload-canary"
    )
    simulation.configure = lambda gatt: setattr(gatt, "response", frame)
    with pytest.raises(transport.IncompatibleDevice):
        await transport.async_get_status(hass, ADDRESS)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", FRAME[:-1] + bytes([FRAME[-1] ^ 1])
    )
    with pytest.raises(transport.CommunicationError, match="Invalid device response"):
        await transport.async_get_status(hass, ADDRESS)
    for gatt in simulation.clients:
        gatt.assert_released()
    assert "model_mismatch" in caplog.text
    assert "checksum" in caplog.text
    for record in caplog.records:
        if record.name == transport.__name__:
            formatted = logging.Formatter().format(record)
            assert "private-model-canary" not in formatted
            assert "private-payload-canary" not in formatted
            assert ADDRESS not in formatted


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
    late_client.assert_application_writes()


async def test_cancellation_during_cleanup_waits_without_publishing(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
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
    await reached(entered)
    task.cancel()
    await asyncio.sleep(0)
    task.cancel()
    await asyncio.sleep(0)
    assert not task.done()
    release.set()
    with pytest.raises(asyncio.CancelledError):
        await task
    simulation.clients[0].assert_released()
    assert "correlated response validated" in caplog.text
    assert "cleanup success=True resolved=True" in caplog.text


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


@pytest.mark.parametrize(
    "invalid,cleanup_failure", [(True, False), (False, True), (True, True)]
)
async def test_independent_retrieval_and_cleanup_diagnostics(
    hass: HomeAssistant,
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    invalid: bool,
    cleanup_failure: bool,
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
    advertise(hass)
    private = "secret-backend-address-" + ADDRESS

    def configure(gatt: SimulatedGatt) -> None:
        if invalid:
            gatt.response = struct.pack(">2sHH", b"\x5e\xc7", 0xFFFC, 64) + FRAME[6:70]
        if cleanup_failure:
            gatt.client.disconnect.side_effect = BleakError(private)

    simulation.configure = configure
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS, purpose="validation")
    error = failure.value
    assert error.reason == ("unsupported_sequence" if invalid else "cleanup_failed")
    assert error.cleanup_failed is cleanup_failure
    records = [record for record in caplog.records if record.name == transport.__name__]
    messages = [record.getMessage() for record in records]
    assert any(
        (
            "failed stage=response reason=unsupported_sequence "
            "notifications=4 bytes=15 first_header=0xFFFC/64"
            if invalid
            else "correlated response validated"
        )
        in message
        for message in messages
    )
    assert any(
        "cleanup success=" + str(not cleanup_failure) in message for message in messages
    )
    assert all(
        private not in message and ADDRESS not in message for message in messages
    )
    assert all(record.exc_info is None for record in records)
    if cleanup_failure:
        previous = hass.data[transport._TRANSACTIONS][ADDRESS]
        assert error.cleanup_resolved is False
        with pytest.raises(
            transport.CommunicationError, match="Previous connection cleanup failed"
        ):
            await transport.async_get_status(hass, ADDRESS)
        assert len(simulation.clients) == 1
        gatt = simulation.clients[0]
        gatt.client.disconnect.side_effect = gatt.disconnect
        assert await transport.async_retry_cleanup(hass, ADDRESS)
        warnings = [
            record
            for record in caplog.records
            if record.name == transport.__name__ and record.levelno == logging.WARNING
        ]
        assert len(warnings) == 1
        assert (
            f"Transaction {previous.number}: previously unresolved connection released"
            in caplog.text
        )
    else:
        simulation.clients[0].assert_released()


@pytest.mark.parametrize(
    ("packet", "reason"),
    [
        (b"", "no_response"),
        (FRAME[:3], "incomplete_header"),
        (FRAME[:20], "incomplete_body"),
        (WIRE_PARTS[0], "incomplete_fragments"),
    ],
)
async def test_response_deadline_diagnostics(
    hass: HomeAssistant,
    simulation: Simulation,
    caplog: pytest.LogCaptureFixture,
    packet: bytes,
    reason: str,
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        gatt.response = packet
        gatt.chunks = []

    simulation.configure = configure
    with (
        patch.object(transport, "RESPONSE_TIMEOUT", 0.01),
        pytest.raises(transport.CommunicationError) as failure,
    ):
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.stage == "response"
    assert failure.value.reason == reason
    assert f"failed stage=response reason={reason} notifications=" in caplog.text
    simulation.clients[0].assert_released()


async def test_meter_stream_during_a_fresh_read_is_skipped(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        gatt.pre_request = METER
        gatt.response = METER + METER.join(WIRE_PARTS) + METER
        gatt.chunks = []

    simulation.configure = configure
    status = await transport.async_get_status(hass, ADDRESS)
    assert status.raw["device_name"] == "DX5 II"
    simulation.clients[0].assert_released()


async def test_many_small_notifications_are_accepted_quietly(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        async def transmit(*args: object, **kwargs: object) -> None:
            for _ in range(1000):
                gatt.emit(b"")
            for byte in FRAME:
                gatt.emit(bytes([byte]))
            gatt.emit(FRAME)

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    records = [record for record in caplog.records if record.name == transport.__name__]
    assert all(record.levelno < logging.WARNING for record in records)
    assert len(records) < 30
    simulation.clients[0].assert_released()


async def test_delayed_write_capacity_diagnostics(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
    advertise(hass)
    capacity = PropertyMock(side_effect=[20, 260, 260])

    def configure(gatt: SimulatedGatt) -> None:
        type(gatt.write).max_write_without_response_size = capacity

    simulation.configure = configure
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    assert capacity.call_count == 3
    assert "write capacity initial=20 final=260 required=74" in caplog.text
    simulation.clients[0].assert_released()


async def test_rest_of_an_earlier_reply_does_not_fail_the_read(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    """Recorded: a reload during a status reply receives the rest of that reply."""
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        async def transmit(*args: object, **kwargs: object) -> None:
            for part in WIRE_PARTS[2:]:
                gatt.emit(part)
            gatt.emit(FRAME)

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    simulation.clients[0].assert_released()


async def test_invalid_response_is_reported_despite_simultaneous_disconnect(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        async def transmit(*args: object, **kwargs: object) -> None:
            gatt.emit(b"\x5e\xc7\xff\xfc\x00\x40" + FRAME[6:70])
            await gatt.disconnect()

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.reason == "unsupported_sequence"
    assert "failed stage=response reason=unsupported_sequence" in caplog.text
    assert "cleanup success=True resolved=True" in caplog.text
    assert not hass.data[transport._TRANSACTIONS]


async def test_concurrent_transaction_correlation(
    hass: HomeAssistant, simulation: Simulation, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG, logger=transport.__name__)
    advertise(hass)
    advertise(hass, SECOND)
    await asyncio.gather(
        transport.async_get_status(hass, ADDRESS),
        transport.async_get_status(hass, SECOND),
    )
    messages = [
        record.getMessage()
        for record in caplog.records
        if record.name == transport.__name__
    ]
    starts = {
        message.split()[1] for message in messages if "[status]: started" in message
    }
    assert len(starts) == 2
    for number in starts:
        assert any(
            message.startswith(f"Transaction {number}:")
            and "correlated response validated" in message
            for message in messages
        )
        assert any(
            message.startswith(f"Transaction {number}:")
            and "cleanup success=True resolved=True" in message
            for message in messages
        )
    for gatt in simulation.clients:
        gatt.assert_released()


@pytest.mark.parametrize(
    "pre_request", [status_frame(volume=70), WIRE_PARTS[0], b"\x00" * 6]
)
async def test_data_before_the_request_is_ignored(
    hass: HomeAssistant, simulation: Simulation, pre_request: bytes
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(gatt, "pre_request", pre_request)
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    simulation.clients[0].assert_released()


@pytest.mark.parametrize(
    ("packet", "reason"),
    [
        (with_session(FRAME, 7) + FRAME, "invalid_envelope"),
        (with_session(event_frame(258, volume=90), 1) + FRAME, "invalid_envelope"),
        (event_frame(258, volume="loud") + FRAME, "invalid_fields"),
        (FRAME + status_frame(volume=101), "unexpected_status"),
        (FRAME + b"\x00" * 6, "invalid_magic"),
    ],
)
async def test_invalid_data_alongside_a_status_fails_the_read(
    hass: HomeAssistant, simulation: Simulation, packet: bytes, reason: str
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        gatt.response = packet
        gatt.chunks = []

    simulation.configure = configure
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.stage == "response"
    assert failure.value.reason == reason
    simulation.clients[0].assert_released()


async def test_unsolicited_messages_before_the_reply_are_never_used(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        gatt.response = (
            with_session(status_frame(volume=90), 0)
            + event_frame(258, volume=90)
            + FRAME
        )
        gatt.chunks = []

    simulation.configure = configure
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100
    simulation.clients[0].assert_released()


@pytest.mark.parametrize("fault", ["disconnect", "checksum", "unsolicited"])
async def test_numbered_failure_and_recovery(
    hass: HomeAssistant, simulation: Simulation, fault: str
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        async def transmit(*args: object, **kwargs: object) -> None:
            gatt.emit(WIRE_PARTS[0])
            if fault == "disconnect":
                await gatt.disconnect()
            elif fault == "checksum":
                gatt.emit(b"".join(WIRE_PARTS[1:])[:-1] + bytes([WIRE[-1] ^ 1]))
            else:
                gatt.emit(UNSOLICITED[:-1] + bytes([UNSOLICITED[-1] ^ 1]))

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.reason == (
        "disconnected" if fault == "disconnect" else "checksum"
    )
    simulation.clients[0].assert_released(disconnected_early=fault == "disconnect")
    simulation.configure = lambda gatt: setattr(
        gatt, "response", WIRE_PARTS[0] + UNSOLICITED + b"".join(WIRE_PARTS[1:])
    )
    status = await transport.async_get_status(hass, ADDRESS)
    assert len(status.raw) == 49
    assert status.raw["volume"] == 147
    simulation.clients[1].assert_released()


@pytest.mark.parametrize("problem", ["error", "stays_connected"])
async def test_stopping_home_assistant_closes_what_could_not_be_closed(
    hass: HomeAssistant, simulation: Simulation, problem: str
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        gatt.client.disconnect.side_effect = (
            BleakError("disconnect failed") if problem == "error" else None
        )

    simulation.configure = configure
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.cleanup_failed
    assert not await transport.async_retry_cleanup(hass, ADDRESS)
    gatt = simulation.clients[0]
    assert gatt.client.is_connected
    gatt.client.disconnect.side_effect = gatt.disconnect
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    await hass.async_block_till_done()
    gatt.assert_released()
    assert len(simulation.clients) == 1


async def test_cleanup_does_not_interrupt_an_active_read(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    entered = asyncio.Event()
    release = asyncio.Event()

    def configure(gatt: SimulatedGatt) -> None:
        async def transmit(*args: object, **kwargs: object) -> None:
            entered.set()
            await release.wait()
            gatt.emit(FRAME)

        gatt.client.write_gatt_char.side_effect = transmit

    simulation.configure = configure
    task = asyncio.create_task(transport.async_get_status(hass, ADDRESS))
    await reached(entered)
    assert not await transport.async_retry_cleanup(hass, ADDRESS)
    assert simulation.clients[0].client.is_connected
    release.set()
    assert (await task).raw["volume"] == 100
    simulation.clients[0].assert_released()


async def test_another_device_is_never_connected(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    with (
        patch(
            "homeassistant.components.bluetooth.async_ble_device_from_address",
            return_value=generate_ble_device(address=SECOND, name="TOPPING-DX5-II"),
        ),
        pytest.raises(transport.DeviceUnavailable) as failure,
    ):
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.reason == "identity_mismatch"
    simulation.connect.assert_not_called()


@pytest.mark.parametrize(
    ("problem", "reason"),
    [("disconnected", "disconnected"), ("services", "backend_failure")],
)
async def test_connection_that_fails_before_the_request(
    hass: HomeAssistant, simulation: Simulation, problem: str, reason: str
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        if problem == "disconnected":
            gatt.client.is_connected = False
        else:
            gatt.client.services.get_service.side_effect = RuntimeError("private")

    simulation.configure = configure
    with pytest.raises(transport.CommunicationError) as failure:
        await transport.async_get_status(hass, ADDRESS)
    assert failure.value.reason == reason
    assert "private" not in str(failure.value)
    simulation.clients[0].client.write_gatt_char.assert_not_awaited()
    simulation.configure = lambda _: None
    assert (await transport.async_get_status(hass, ADDRESS)).raw["volume"] == 100


@pytest.mark.parametrize(
    ("problem", "reason"),
    [
        ("unreported_disconnect", "disconnected"),
        ("identifiers", "session_ids_exhausted"),
    ],
)
async def test_persistent_session_refuses_a_request_it_cannot_make(
    hass: HomeAssistant, simulation: Simulation, problem: str, reason: str
) -> None:
    advertise(hass)

    def configure(gatt: SimulatedGatt) -> None:
        gatt.persistent = True
        gatt.pre_request = UNSOLICITED

    simulation.configure = configure
    lost: list[None] = []
    session = transport.PersistentSession(lambda _: None, lambda: lost.append(None))
    with pytest.raises(transport.CommunicationError) as failure:
        async with transport.async_persistent_session(hass, ADDRESS, session):
            gatt = simulation.clients[0]
            assert (await session.read_status()).raw["volume"] == 100
            if problem == "identifiers":
                session._next_session_id = 65536
            else:
                gatt.client.is_connected = False
            await session.read_status()
    assert failure.value.reason == reason
    assert len(lost) == 1
    assert gatt.client.write_gatt_char.await_count == 1
