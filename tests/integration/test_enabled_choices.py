"""Exercise the action that sets the enabled choices of a range."""

import asyncio
from pathlib import Path

import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import device_registry, entity_registry
from homeassistant.util.yaml import load_yaml_dict

from custom_components.topping_control.const import DOMAIN

from .conftest import (
    SetupControl,
    Simulation,
    entity_ids,
    event_frame,
    settle,
)
from .test_control import RANGES, enable_ranges, turn
from .test_recall import RecallDevice
from .test_requests import MODES, hold
from .test_status_sensors import CHOICES, MASKS


async def set_choices(
    hass: HomeAssistant, entity_id: str | list[str], choices: object
) -> None:
    await hass.services.async_call(
        DOMAIN,
        "set_enabled_choices",
        {"entity_id": entity_id, "choices": choices},
        blocking=True,
    )


def device_with(**masks: int) -> RecallDevice:
    """Return a device that uses USB, HPA BAL, F-1 and no crossfeed."""
    device = RecallDevice()
    device.settings |= {field: mask for field, (_, mask) in RANGES.items()}
    device.settings |= masks
    return device


async def setup_sensors(
    hass: HomeAssistant,
    setup_control: SetupControl,
    device: RecallDevice,
    mode: str = "fresh",
    **options: object,
) -> tuple[ConfigEntry, dict[str, str]]:
    entry = await setup_control(device.configure, mode, **options)
    return entry, entity_ids(hass, entry)


@MODES
@pytest.mark.parametrize(
    ("key", "choices", "step", "shown"),
    [
        # The order of the list and repeated names do not matter.
        ("enabled_inputs", ["OPT", "USB", "OPT"], (364, 0b0011), "USB, OPT"),
        ("enabled_inputs", "USB", (364, 0b0001), "USB"),
        ("enabled_outputs", ["HPA BAL", "LO BAL"], (366, 0b1010000), "HPA BAL, LO BAL"),
        ("enabled_filters", ["F-1", "F-8"], (410, 0b10000001), "F-1, F-8"),
        # Bit 0, which stands for off, stays set.
        ("enabled_crossfeed_presets", ["C1", "S4"], (411, 0b1000011), "C1, S4"),
        ("enabled_crossfeed_presets", [], (411, 0b0000001), "none"),
    ],
)
async def test_the_whole_mask_is_written_once(
    hass: HomeAssistant,
    mode: str,
    key: str,
    choices: object,
    step: tuple[int, int],
    shown: str,
    setup_control: SetupControl,
) -> None:
    device = device_with()
    _, entities = await setup_sensors(hass, setup_control, device, mode)
    await set_choices(hass, entities[key], choices)
    assert device.sent == [step]
    assert device.settings[MASKS[key]] == step[1]
    assert hass.states.is_state(entities[key], shown)
    # The same list again sends nothing.
    await set_choices(hass, entities[key], choices)
    assert device.sent == [step]
    assert (device.settings["volume"], device.mute) == (151, 0)


async def test_choices_are_enabled_and_disabled_together(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = device_with(pcm_options=0b00000111)
    _, entities = await setup_sensors(hass, setup_control, device)
    await set_choices(hass, entities["enabled_filters"], ["F-1", "F-3", "F-5"])
    assert device.sent == [(410, 0b00010101)]


async def test_peq_slots_need_the_slot_in_use(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    device = device_with(peq_options=0b00000001111)
    _, entities = await setup_sensors(hass, setup_control, device, "persistent")
    sensor = entities["enabled_peq_slots"]
    with pytest.raises(HomeAssistantError, match="in use is unknown"):
        await set_choices(hass, sensor, ["EQ1"])
    simulation.clients[-1].emit(event_frame(330, peq_index=2))
    for choices in (["EQ1", "EQ3"], []):
        with pytest.raises(HomeAssistantError, match="in use cannot be disabled"):
            await set_choices(hass, sensor, choices)
    assert device.sent == []
    # EQ10 can be enabled although it cannot be selected.
    await set_choices(hass, sensor, ["EQ2", "EQ10"])
    assert device.sent == [(409, 0b10000000101)]
    assert hass.states.is_state(sensor, "EQ2, EQ10")


@MODES
async def test_the_choice_in_use_stays_enabled(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = device_with()
    _, entities = await setup_sensors(hass, setup_control, device, mode)
    for key, choices in (
        ("enabled_inputs", ["OPT"]),
        ("enabled_outputs", ["LO BAL"]),
        ("enabled_filters", ["F-2"]),
    ):
        before = hass.states.get(entities[key])
        with pytest.raises(HomeAssistantError, match="in use cannot be disabled"):
            await set_choices(hass, entities[key], choices)
        after = hass.states.get(entities[key])
        assert before and after and before.state == after.state
    assert device.sent == []


async def test_invalid_requests_are_refused_before_any_change(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = device_with()
    entry, entities = await setup_sensors(hass, setup_control, device)
    inputs = entities["enabled_inputs"]
    with pytest.raises(ServiceValidationError, match="no choice HPA SE, usb; use USB,"):
        await set_choices(hass, inputs, ["USB", "HPA SE", "usb"])
    for key in ("enabled_inputs", "enabled_outputs", "enabled_filters"):
        with pytest.raises(ServiceValidationError, match="At least one choice"):
            await set_choices(hass, entities[key], [])
    with pytest.raises(ServiceValidationError, match="no choices to enable") as failure:
        await set_choices(hass, entities["input"], ["USB"])
    assert failure.value.translation_key == "no_choices"
    assert failure.value.translation_placeholders == {"entity_id": entities["input"]}
    # The list is valid for the first sensor only.
    with pytest.raises(ServiceValidationError, match="no choice USB"):
        await set_choices(hass, [inputs, entities["enabled_outputs"]], ["USB"])
    (target,) = device_registry.async_entries_for_config_entry(
        device_registry.async_get(hass), entry.entry_id
    )
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(
            DOMAIN,
            "set_enabled_choices",
            {"device_id": target.id, "choices": ["USB"]},
            blocking=True,
        )
    assert device.sent == []


@pytest.mark.parametrize("mask", [0b10001, None])
async def test_an_unknown_mask_is_not_overwritten(
    hass: HomeAssistant, mask: object, setup_control: SetupControl
) -> None:
    device = device_with()
    device.settings["input_options"] = mask
    _, entities = await setup_sensors(hass, setup_control, device)
    with pytest.raises(HomeAssistantError, match="Unknown enabled choices"):
        await set_choices(hass, entities["enabled_inputs"], ["USB"])
    assert device.sent == []


@MODES
async def test_control_must_be_enabled(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = device_with()
    _, entities = await setup_sensors(
        hass, setup_control, device, mode, control_enabled=False
    )
    sensor = entities["enabled_inputs"]
    assert hass.states.is_state(sensor, "USB, OPT, COAX, BT")
    with pytest.raises(HomeAssistantError, match="control is unavailable"):
        await set_choices(hass, sensor, ["USB"])
    assert device.sent == []


@MODES
async def test_unavailable_and_disabled_sensors_are_skipped(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = device_with()
    entry, entities = await setup_sensors(hass, setup_control, device, mode)
    runtime = entry.runtime_data
    runtime.async_set_update_error(RuntimeError("synthetic"))
    assert hass.states.is_state(entities["enabled_inputs"], "unavailable")
    # The standard of Home Assistant: no error, and nothing is done.
    await set_choices(hass, entities["enabled_inputs"], ["USB"])
    with pytest.raises(HomeAssistantError, match="control is unavailable"):
        await runtime.async_set_enabled(364, 0b0001)
    with pytest.raises(HomeAssistantError, match="Unsupported range command"):
        await runtime.async_set_enabled(362, 1)
    entity_registry.async_get(hass).async_update_entity(
        entities["enabled_filters"],
        disabled_by=entity_registry.RegistryEntryDisabler.USER,
    )
    assert await hass.config_entries.async_reload(entry.entry_id)
    await set_choices(hass, entities["enabled_filters"], ["F-1"])
    assert device.sent == []


async def test_a_mask_changed_meanwhile_is_not_overwritten(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    device = device_with()
    _, entities = await setup_sensors(hass, setup_control, device)
    # Changed on the device since the last status.
    device.settings["pcm_options"] = 0b11111101
    with pytest.raises(HomeAssistantError):
        await set_choices(hass, entities["enabled_filters"], ["F-1", "F-2"])
    assert device.sent == []
    assert device.settings["pcm_options"] == 0b11111101


@MODES
async def test_the_sensor_shows_the_list_once_it_is_confirmed(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = device_with()
    _, entities = await setup_sensors(hass, setup_control, device, mode)
    sensor = entities["enabled_inputs"]
    first = await hold(device, (364, 0b0011), set_choices(hass, sensor, ["USB", "OPT"]))
    assert hass.states.is_state(sensor, "USB, OPT, COAX, BT")
    # Only the newest list waits for the running change.
    replaced = asyncio.create_task(set_choices(hass, sensor, ["USB", "COAX"]))
    await settle()
    newest = asyncio.create_task(set_choices(hass, sensor, ["USB", "BT"]))
    await settle()
    assert hass.states.is_state(sensor, "USB, OPT, COAX, BT")
    device.release.set()
    await asyncio.gather(first, replaced, newest)
    assert device.sent == [(364, 0b0011), (364, 0b1001)]
    assert hass.states.is_state(sensor, "USB, BT")


@MODES
async def test_a_list_and_a_switch_of_the_same_range(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = device_with()
    entry, entities = await setup_sensors(hass, setup_control, device, mode)
    (switch,) = await enable_ranges(hass, entry, "pcm_options_7_control")
    sensor = entities["enabled_filters"]
    first = await hold(device, (410, 0b01111111), turn(hass, switch, 0))
    second = asyncio.create_task(set_choices(hass, sensor, ["F-1", "F-8"]))
    await settle()
    device.release.set()
    await asyncio.gather(first, second)
    first = await hold(
        device, (410, 0b00000011), set_choices(hass, sensor, ["F-1", "F-2"])
    )
    second = asyncio.create_task(turn(hass, switch, 1))
    await settle()
    device.release.set()
    await asyncio.gather(first, second)
    assert device.sent == [
        (410, 0b01111111),
        (410, 0b10000001),
        (410, 0b00000011),
        (410, 0b10000011),
    ]


@MODES
async def test_switches_show_a_requested_list(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = device_with()
    entry, entities = await setup_sensors(hass, setup_control, device, mode)
    keys = [f"pcm_options_{bit}_control" for bit in (0, 1, 7)]
    switches = await enable_ranges(hass, entry, *keys)
    sensor = entities["enabled_filters"]

    def shown() -> list[tuple[str, object]]:
        states = [hass.states.get(switch) for switch in switches]
        return [(s.state, s.attributes["pending"]) for s in states if s is not None]

    first = await hold(device, (410, 0b11), set_choices(hass, sensor, ["F-1", "F-2"]))
    assert shown() == [("on", True), ("on", True), ("off", True)]
    second = asyncio.create_task(set_choices(hass, sensor, ["F-1", "F-8"]))
    await settle()
    assert shown() == [("on", True), ("off", True), ("on", True)]
    device.release.set()
    await asyncio.gather(first, second)
    assert shown() == [("on", False), ("off", False), ("on", False)]


@MODES
async def test_an_ignored_change_is_an_error(
    hass: HomeAssistant, mode: str, setup_control: SetupControl
) -> None:
    device = device_with()
    device.fault = "ignored_setting"
    _, entities = await setup_sensors(hass, setup_control, device, mode)
    with pytest.raises(HomeAssistantError):
        await set_choices(hass, entities["enabled_inputs"], ["USB"])
    # It is never sent again.
    assert device.sent == [(364, 0b0001)]


def test_the_action_offers_every_choice_once() -> None:
    component = Path(__file__).parents[2] / "custom_components/topping_control"
    action = load_yaml_dict(str(component / "services.yaml"))["set_enabled_choices"]
    options = action["fields"]["choices"]["selector"]["select"]["options"]
    assert options == [choice for choices in CHOICES.values() for choice in choices]
