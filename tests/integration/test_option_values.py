"""Check the fixed values of options and states, and their English texts."""

import json
import re
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_component import DATA_INSTANCES
from homeassistant.helpers.selector import SelectSelector
from homeassistant.setup import async_setup_component

from custom_components.topping_control.const import (
    CONF_CONNECTION_MODE,
    CONF_LOUD_CHANGES,
    CONF_POLLING_MODE,
)
from custom_components.topping_control.protocol import (
    EFFECT_OPTIONS,
    LEVEL_OPTIONS,
    MEMORY_OPTIONS,
    RECALL_OPTIONS,
    SETTING_OPTIONS,
)
from custom_components.topping_control.select import RouteControl

from .conftest import SetupControl, Simulation, entity_ids
from .test_control import ControlDevice
from .test_status_sensors import enable_raw_sensors

ENGLISH = json.loads(
    (
        Path(__file__).parents[2]
        / "custom_components/topping_control/translations/en.json"
    ).read_bytes()
)
# Names of the device, numbers and units, which are the same in every language.
UNTRANSLATED = {
    "select": {
        "input_control",
        "output_control",
        "peq_index_control",
        "spdif_select_control",
        "step_control",
        "usb_mode_control",
        "vu_meter_level_control",
    },
    "sensor": {"spdif_select_raw", "usb_mode_raw", "volume_step", "vu_meter_level_raw"},
}


async def test_every_option_and_state_has_a_text(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    entry = await setup_control(ControlDevice().configure)
    await enable_raw_sensors(hass, entry)
    untranslated: dict[str, set[str]] = {"select": set(), "sensor": set()}
    for key, entity_id in entity_ids(hass, entry).items():
        domain = entity_id.partition(".")[0]
        state = hass.states.get(entity_id)
        if state is None or (options := state.attributes.get("options")) is None:
            continue
        # A state outside the options would be an error of Home Assistant.
        assert state.state in (*options, "unknown", "unavailable")
        texts = ENGLISH["entity"][domain][key].get("state")
        if texts is None:
            untranslated[domain].add(key)
            continue
        assert list(texts) == options, key
        assert all(re.fullmatch(r"[a-z0-9_]+", option) for option in options)
    assert untranslated == UNTRANSLATED
    enabled = {
        key: entity
        for key, entity in ENGLISH["entity"]["sensor"].items()
        if key.startswith("enabled_")
    }
    assert len(enabled) == 5
    assert all(entity["state"] == {"none": "None"} for entity in enabled.values())


async def test_each_option_sends_its_command_and_old_values_are_refused(
    hass: HomeAssistant, simulation: Simulation, setup_control: SetupControl
) -> None:
    entry = await setup_control(ControlDevice().configure)
    entities = entity_ids(hass, entry)
    settings = (
        SETTING_OPTIONS
        | LEVEL_OPTIONS
        | EFFECT_OPTIONS
        | RECALL_OPTIONS
        | MEMORY_OPTIONS
    )
    before = simulation.commands
    refused = 0
    with patch.object(
        entry.runtime_data, "async_set_setting", AsyncMock()
    ) as set_setting:
        for command, (field, options) in settings.items():
            key = f"{field}_control"
            entity = hass.data[DATA_INSTANCES]["select"].get_entity(entities[key])
            assert isinstance(entity, SelectEntity)
            if field == "peq_index":
                # The number of slots is unknown here; see test_peq_edit.py.
                options = {code: options[code] for code in range(1, 8)}
            for code, option in options.items():
                await entity.async_handle_select_option(option)
                set_setting.assert_awaited_once_with(command, code)
                set_setting.reset_mock()
            texts = ENGLISH["entity"]["select"][key].get("state", {})
            # What YAML makes of off and on without quotes is refused as well.
            for old in (*texts.values(), "False", "True"):
                with pytest.raises(ServiceValidationError) as error:
                    await entity.async_handle_select_option(old)
                assert error.value.translation_key == "not_valid_option"
                placeholders = error.value.translation_placeholders
                assert placeholders is not None
                assert placeholders["option"] == old
                assert placeholders["options"] == ", ".join(options.values())
                refused += 1
            # The integration has its own check behind that of Home Assistant.
            with pytest.raises(ServiceValidationError, match="has no option") as error:
                await entity.async_select_option("Old value")
            assert error.value.translation_key == "unknown_option"
            set_setting.assert_not_called()
    assert refused > 100
    assert simulation.commands == before


async def test_a_route_that_does_not_exist_is_refused(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    entry = await setup_control(ControlDevice().configure)
    entity_id = entity_ids(hass, entry)["input_control"]
    entity = hass.data[DATA_INSTANCES]["select"].get_entity(entity_id)
    assert isinstance(entity, RouteControl)
    with (
        patch.object(entry.runtime_data, "async_set_route", AsyncMock()) as set_route,
        pytest.raises(ServiceValidationError, match="has no option usb") as error,
    ):
        await entity.async_select_option("usb")
    set_route.assert_not_called()
    assert error.value.translation_placeholders == {
        "entity_id": entity_id,
        "option": "usb",
    }


async def test_the_options_form_shows_translated_texts_for_stored_values(
    hass: HomeAssistant, setup_control: SetupControl
) -> None:
    entry = await setup_control(ControlDevice().configure)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    schema: Any = flow["data_schema"]
    offered = {
        str(key): selector.config
        for key, selector in schema.schema.items()
        if isinstance(selector, SelectSelector)
    }
    # Existing installations have stored these values.
    assert {key: config["options"] for key, config in offered.items()} == {
        CONF_CONNECTION_MODE: ["fresh", "persistent"],
        CONF_POLLING_MODE: ["15_seconds", "30_seconds", "60_seconds"],
        CONF_LOUD_CHANGES: ["muted", "limits", "any"],
    }
    # The others belong to the actions; see test_peq_edit.py.
    actions = {"peq_channel", "peq_filter_type"}
    assert ENGLISH["selector"].keys() - actions == offered.keys()
    for config in offered.values():
        texts = ENGLISH["selector"][config["translation_key"]]["options"]
        assert list(texts) == config["options"]
    hass.config_entries.options.async_abort(flow["flow_id"])


@pytest.mark.parametrize("value,applied", [("High", False), ("high", True)])
async def test_a_scene_skips_an_old_value_with_a_warning(
    hass: HomeAssistant,
    setup_control: SetupControl,
    caplog: pytest.LogCaptureFixture,
    value: str,
    applied: bool,
) -> None:
    # The behaviour of Home Assistant that docs/usage.md warns about.
    entry = await setup_control(ControlDevice().configure)
    entity_id = entity_ids(hass, entry)["headphone_gain_control"]
    assert await async_setup_component(hass, "homeassistant", {})
    assert await async_setup_component(hass, "scene", {})
    await hass.async_block_till_done()
    with patch.object(
        entry.runtime_data, "async_set_setting", AsyncMock()
    ) as set_setting:
        await hass.services.async_call(
            "scene", "apply", {"entities": {entity_id: value}}, blocking=True
        )
    assert set_setting.await_count == int(applied)
    assert (f"Invalid state specified for {entity_id}" in caplog.text) is not applied
