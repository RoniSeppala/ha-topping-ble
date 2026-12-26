"""Read-only labelled and raw status sensors in Home Assistant."""

import json
import zlib
from pathlib import Path
from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry

from custom_components.topping_control import persistent
from custom_components.topping_control.const import CONF_CONNECTION_MODE, DOMAIN
from custom_components.topping_control.sensor import RAW_FIELDS

from .conftest import (
    ADDRESS,
    FRAME,
    UNSOLICITED,
    WIRE,
    SetupControl,
    SimulatedGatt,
    Simulation,
    advertise,
    create_entry,
    entity_ids,
    event_frame,
    response_frame,
    status_frame,
    wait_until,
)
from .test_control import ControlDevice

RECORDED = json.loads(
    (Path(__file__).parents[1] / "unit/fixtures/dx5_ii_status_wire.json").read_text()
)["data"]
# Labels of the recorded codes, from docs/control-protocol.md.
RECORDED_LABELS = {
    "aptx_enable": "on",
    "audio_bt_enable": "on",
    "brightness_type": "medium",
    "convolution": "c1",
    "crossfeed_memory_mode": "follow_output",
    "crossfeed_type": "off",
    "dim_screen_timeout": "never",
    "dim_screen_type": "show_input_only",
    "display_mode": "fft",
    "filter": "f_1",
    "input_option": "manual_selection",
    "language": "english",
    "multifunction_double_key": "brightness",
    "multifunction_key": "output_select",
    "peq_memory_mode": "follow_output",
    "polarity": "normal",
    "power_trigger": "signal",
    "remote_a_key_function": "peq",
    "remote_b_key_function": "dim_screen",
    "remote_enable": "on",
    "remote_mute": "device_mute",
    "simple": "s1",
    "spdif_select": "1",
    "theme": "blue",
    "trigger_out": "follow_power",
    "usb_mode": "UAC 2.0",
    "vu_display_mode": "all_on",
    "vu_meter_level": "+4dBu",
}
# The numbers behind readable sensors, with the recorded values.
CODES = {
    "volume_raw": "147",
    "input_code_raw": "0",
    "output_code_raw": "4",
    "headphone_gain_code_raw": "0",
}
EXISTING = {"is_on", "is_mute", "volume", "input_type", "output_type", "headphone_gain"}


def sensor_entities(
    hass: HomeAssistant, entry: ConfigEntry
) -> dict[str, entity_registry.RegistryEntry]:
    return {
        entity.unique_id.removeprefix(f"{entry.unique_id}_"): entity
        for entity in entity_registry.async_entries_for_config_entry(
            entity_registry.async_get(hass), entry.entry_id
        )
        if entity.domain == "sensor"
    }


def state(hass: HomeAssistant, entity: entity_registry.RegistryEntry) -> str:
    current = hass.states.get(entity.entity_id)
    assert current is not None
    return current.state


async def enable_raw_sensors(hass: HomeAssistant, entry: ConfigEntry) -> None:
    registry = entity_registry.async_get(hass)
    for key, entity in sensor_entities(hass, entry).items():
        if key in CODES or key.removesuffix("_raw") in RAW_FIELDS:
            registry.async_update_entity(entity.entity_id, disabled_by=None)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()


def test_raw_fields_cover_recorded_status_without_identifiers() -> None:
    # Independent of the implementation: every recorded field except the
    # identifier and the fields that already have entities is exposed once.
    assert len(RECORDED) == 49
    assert len(RAW_FIELDS) == len(set(RAW_FIELDS))
    assert set(RAW_FIELDS) == set(RECORDED) - EXISTING - {"device_name"}
    assert all(type(RECORDED[field]) is int for field in RAW_FIELDS)


async def test_raw_sensors_disabled_diagnostic_and_recorded_values(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(gatt, "response", WIRE)
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = sensor_entities(hass, entry)
    assert "device_name_raw" not in entities
    raw = {key: entities[f"{key}_raw"] for key in RAW_FIELDS}
    for entity in raw.values():
        assert entity.entity_category is EntityCategory.DIAGNOSTIC
        assert entity.disabled_by is entity_registry.RegistryEntryDisabler.INTEGRATION
        assert hass.states.get(entity.entity_id) is None
    for key in ("volume_step", "volume_memory", "output_mode"):
        assert entities[key].disabled_by is None
        assert entities[key].entity_category is None

    await enable_raw_sensors(hass, entry)
    for field, entity in raw.items():
        current = hass.states.get(entity.entity_id)
        assert current is not None
        if field in RECORDED_LABELS:
            assert current.state == RECORDED_LABELS[field]
            assert current.attributes["code"] == RECORDED[field]
            assert "(raw)" not in current.name
        else:
            assert current.state == str(RECORDED[field])
            assert "code" not in current.attributes
            assert current.name.endswith("(raw)")
    assert state(hass, entities["volume_step"]) == "0.5 dB"
    assert state(hass, entities["volume_memory"]) == "follow_output"
    assert state(hass, entities["output_mode"]) == "preamp"
    device_name = RECORDED["device_name"]
    assert all(device_name not in state(hass, entity) for entity in entities.values())
    assert await hass.config_entries.async_unload(entry.entry_id)
    for entity in raw.values():
        assert state(hass, entity) == "unavailable"


@pytest.mark.parametrize("upgraded", [False, True])
async def test_code_sensors_are_only_kept_enabled_by_an_upgrade(
    hass: HomeAssistant, simulation: Simulation, upgraded: bool
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(gatt, "response", WIRE)
    entry = create_entry(hass)
    if upgraded:
        # Registered by v0.4.0: enabled, without a category, and renamed.
        for key in CODES:
            entity_registry.async_get(hass).async_get_or_create(
                "sensor",
                DOMAIN,
                f"{ADDRESS}_{key}",
                config_entry=entry,
                suggested_object_id=f"mine_{key}",
            )
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = sensor_entities(hass, entry)
    for key, code in CODES.items():
        entity = entities[key]
        assert entity.entity_category is EntityCategory.DIAGNOSTIC
        if upgraded:
            assert entity.entity_id == f"sensor.mine_{key}"
            assert entity.disabled_by is None
            assert state(hass, entity) == code
        else:
            assert (
                entity.disabled_by is entity_registry.RegistryEntryDisabler.INTEGRATION
            )
            assert hass.states.get(entity.entity_id) is None
    for key, value in (("volume", "-73.5"), ("headphone_gain", "low")):
        assert entities[key].disabled_by is None
        assert entities[key].entity_category is None
        assert state(hass, entities[key]) == value
    volume = hass.states.get(entities["volume"].entity_id)
    assert volume is not None
    assert volume.attributes["unit_of_measurement"] == "dB"
    assert "device_class" not in volume.attributes
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    ("settings", "volume", "gain"),
    [
        ({"volume": 180, "step": 0, "headphone_gain": 1}, "-90.0", "high"),
        ({"volume": 90, "step": 1, "headphone_gain": 0}, "-90.0", "low"),
        ({"volume": 181, "step": 0}, "-90.5", "low"),
        # The loudest and the quietest level, and one step beyond them.
        ({"volume": 0, "step": 0}, "0.0", "low"),
        ({"volume": 198, "step": 0}, "-99.0", "low"),
        ({"volume": 199, "step": 0}, "unknown", "low"),
        ({"volume": 100, "step": 1}, "unknown", "low"),
        # Without a known step the level is not guessed.
        ({"volume": 100, "step": 2, "headphone_gain": 2}, "unknown", "unknown"),
        ({"volume": 100, "step": None}, "unknown", "low"),
    ],
)
async def test_volume_and_headphone_gain(
    hass: HomeAssistant,
    simulation: Simulation,
    settings: dict[str, object],
    volume: str,
    gain: str,
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(**settings)
    )
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = sensor_entities(hass, entry)
    assert state(hass, entities["volume"]) == volume
    assert state(hass, entities["headphone_gain"]) == gain
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    ("settings", "expected"),
    [
        (
            {"step": 0, "volume_memory_mode": 0, "mode": 0},
            ("0.5 dB", "follow_input", "preamp"),
        ),
        (
            {"step": 1, "volume": 81, "volume_memory_mode": 1, "mode": 0},
            ("1 dB", "follow_output", "preamp"),
        ),
        (
            {"step": 0, "volume_memory_mode": 2, "mode": 1, "volume": 0},
            ("0.5 dB", "disabled", "dac"),
        ),
        # Unrecorded codes and invalid types are shown as unknown, not guessed.
        (
            {"step": 2, "volume_memory_mode": 3, "mode": 2},
            ("unknown", "unknown", "unknown"),
        ),
        (
            {"step": -1, "volume_memory_mode": True, "mode": "1"},
            ("unknown", "unknown", "unknown"),
        ),
        (
            {"step": None, "volume_memory_mode": 1.0, "mode": [0]},
            ("unknown", "unknown", "unknown"),
        ),
    ],
)
async def test_labelled_sensors(
    hass: HomeAssistant,
    simulation: Simulation,
    settings: dict[str, object],
    expected: tuple[str, str, str],
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(**settings)
    )
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = sensor_entities(hass, entry)
    assert (
        state(hass, entities["volume_step"]),
        state(hass, entities["volume_memory"]),
        state(hass, entities["output_mode"]),
    ) == expected
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_raw_sensors_missing_or_invalid_values_are_unknown(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    advertise(hass)
    # The older 31-field recorded status lacks `step`; other values are
    # replaced with types that must not be presented as integers.
    simulation.configure = lambda gatt: setattr(
        gatt,
        "response",
        status_frame(balance=True, theme="6", filter=1.5, sampling=None, polarity=-3),
    )
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await enable_raw_sensors(hass, entry)
    entities = sensor_entities(hass, entry)
    for key in ("step", "balance", "theme", "filter", "sampling", "language"):
        assert state(hass, entities[f"{key}_raw"]) == "unknown"
    # A code without a label is unknown, and only the code is kept.
    polarity = hass.states.get(entities["polarity_raw"].entity_id)
    assert polarity is not None
    assert (polarity.state, polarity.attributes["code"]) == ("unknown", -3)
    invalid = hass.states.get(entities["filter_raw"].entity_id)
    assert invalid is not None
    assert invalid.attributes["code"] is None
    assert state(hass, entities["volume_step"]) == "unknown"
    assert state(hass, entities["volume_memory"]) == "follow_output"
    assert state(hass, entities["output_mode"]) == "preamp"
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("mode", ["fresh", "persistent"])
async def test_a_status_without_the_line_out_mode_is_monitored(
    hass: HomeAssistant, simulation: Simulation, mode: str
) -> None:
    advertise(hass)
    message = json.loads(zlib.decompress(FRAME[6:-4], wbits=-15))
    del message["data"]["mode"]

    def configure(gatt: SimulatedGatt) -> None:
        gatt.persistent = mode == "persistent"
        gatt.pre_request = UNSOLICITED
        gatt.response = response_frame(message)

    simulation.configure = configure
    entry = create_entry(hass, options={CONF_CONNECTION_MODE: mode})
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = sensor_entities(hass, entry)
    assert state(hass, entities["volume"]) != "unavailable"
    assert state(hass, entities["output_mode"]) == "unknown"
    if mode == "persistent":
        client = simulation.clients[-1]
        client.emit(event_frame(262, input_type=1))
        assert state(hass, entities["input"]) == "OPT"
        assert client.client.is_connected
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize("balance", [0.0, 5.0, False, None, "0"])
async def test_an_invalid_balance_keeps_the_maximum_volume_readable(
    hass: HomeAssistant, simulation: Simulation, balance: object
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(balance=balance, output_type=6)
    )
    entry = create_entry(hass, options={"max_volume_lo_bal": 100})
    assert await hass.config_entries.async_setup(entry.entry_id)
    # The number is unavailable, but Home Assistant reads its range all the same.
    number = hass.states.get(entity_ids(hass, entry)["volume_control"])
    assert number is not None
    assert (number.state, number.attributes["max"]) == ("unavailable", -50.0)
    assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.parametrize(
    ("code", "expected"),
    [
        (1, "44.1"),
        (2, "48.0"),
        (3, "88.2"),
        (4, "96.0"),
        (5, "176.4"),
        (6, "192.0"),
        (7, "352.8"),
        (8, "384.0"),
        # No signal, unmeasured codes and invalid types.
        (0, "unknown"),
        (9, "unknown"),
        (True, "unknown"),
        (1.0, "unknown"),
        (None, "unknown"),
    ],
)
async def test_sampling_rate_sensor(
    hass: HomeAssistant, simulation: Simulation, code: object, expected: str
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(sampling=code)
    )
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entity = sensor_entities(hass, entry)["sampling_rate"]
    assert state(hass, entity) == expected
    current = hass.states.get(entity.entity_id)
    assert current is not None
    assert current.attributes["unit_of_measurement"] == "kHz"
    assert await hass.config_entries.async_unload(entry.entry_id)


CHOICES = {
    "enabled_inputs": ["USB", "OPT", "COAX", "BT"],
    "enabled_outputs": [
        "ALL",
        "HPA ALL",
        "LO ALL",
        "HPA SE",
        "HPA BAL",
        "LO SE",
        "LO BAL",
    ],
    "enabled_filters": ["F-1", "F-2", "F-3", "F-4", "F-5", "F-6", "F-7", "F-8"],
    "enabled_peq_slots": [
        "EQ1",
        "EQ2",
        "EQ3",
        "EQ4",
        "EQ5",
        "EQ6",
        "EQ7",
        "EQ8",
        "EQ9",
        "EQ10",
    ],
    "enabled_crossfeed_presets": ["C1", "C2", "S1", "S2", "S3", "S4"],
}
MASKS = {
    "enabled_inputs": "input_options",
    "enabled_outputs": "output_options",
    "enabled_filters": "pcm_options",
    "enabled_peq_slots": "peq_options",
    "enabled_crossfeed_presets": "crossfeed_options",
}


@pytest.mark.parametrize(
    ("key", "mask", "enabled"),
    [
        ("enabled_inputs", 0b0011, ["USB", "OPT"]),
        ("enabled_inputs", 0b1111, CHOICES["enabled_inputs"]),
        ("enabled_inputs", 0, []),
        ("enabled_outputs", 0b1010000, ["HPA BAL", "LO BAL"]),
        ("enabled_outputs", 0b1111111, CHOICES["enabled_outputs"]),
        ("enabled_filters", 0b10000001, ["F-1", "F-8"]),
        ("enabled_filters", 0b11111111, CHOICES["enabled_filters"]),
        # Bit 0 stands for off, whether or not it is set.
        ("enabled_peq_slots", 0b10000000011, ["EQ1", "EQ10"]),
        ("enabled_peq_slots", 0b11111111111, CHOICES["enabled_peq_slots"]),
        ("enabled_peq_slots", 1, []),
        ("enabled_peq_slots", 0b10, ["EQ1"]),
        ("enabled_crossfeed_presets", 0b1001001, ["S1", "S4"]),
        ("enabled_crossfeed_presets", 0b1111111, CHOICES["enabled_crossfeed_presets"]),
        ("enabled_crossfeed_presets", 1, []),
        # One bit beyond the known ones, and values that are no mask.
        ("enabled_inputs", 0b10001, None),
        ("enabled_outputs", 0b10000001, None),
        ("enabled_filters", 0b100000001, None),
        ("enabled_peq_slots", 0b100000000001, None),
        ("enabled_crossfeed_presets", 0b10000001, None),
        ("enabled_inputs", -1, None),
        ("enabled_inputs", True, None),
        ("enabled_inputs", 3.0, None),
        ("enabled_inputs", "3", None),
        ("enabled_inputs", None, None),
    ],
)
async def test_enabled_choices(
    hass: HomeAssistant,
    simulation: Simulation,
    key: str,
    mask: object,
    enabled: list[str] | None,
) -> None:
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", status_frame(**{MASKS[key]: mask})
    )
    # Device control is off by default.
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entity = sensor_entities(hass, entry)[key]
    assert entity.disabled_by is None
    assert entity.entity_category is None
    current = hass.states.get(entity.entity_id)
    assert current is not None
    expected = "unknown" if enabled is None else ", ".join(enabled) or "none"
    assert current.state == expected
    assert current.attributes["enabled"] == enabled
    assert current.attributes["choices"] == CHOICES[key]
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_enabled_choices_missing_from_the_status(
    hass: HomeAssistant, simulation: Simulation
) -> None:
    message = json.loads(zlib.decompress(FRAME[6:-4], wbits=-15))
    for field in MASKS.values():
        del message["data"][field]
    advertise(hass)
    simulation.configure = lambda gatt: setattr(
        gatt, "response", response_frame(message)
    )
    entry = create_entry(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    entities = sensor_entities(hass, entry)
    for key in MASKS:
        current = hass.states.get(entities[key].entity_id)
        assert current is not None
        assert (current.state, current.attributes["enabled"]) == ("unknown", None)
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_enabled_choices_follow_events(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = ControlDevice()
    device.settings["input_options"] = 0b1111
    # The event makes the integration read the full status again.
    with patch.multiple(persistent, MIN_REQUEST_INTERVAL=0.01, EVENT_DEBOUNCE=0.01):
        entry = await setup_control(
            device.configure, "persistent", control_enabled=False
        )
        entity = sensor_entities(hass, entry)["enabled_inputs"]
        assert state(hass, entity) == "USB, OPT, COAX, BT"
        device.settings["input_options"] = 0b0101
        simulation.clients[-1].emit(event_frame(364, input_options=0b0101))
        await wait_until(lambda: state(hass, entity) == "USB, COAX")
    assert len(simulation.clients) == 1
