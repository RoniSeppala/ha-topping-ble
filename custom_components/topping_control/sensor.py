"""Read-only TOPPING DX5 II settings."""

from collections.abc import Mapping
from dataclasses import replace
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.const import EntityCategory, UnitOfFrequency
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util.json import JsonValueType

from .const import DOMAIN
from .control import volume_in_half_db
from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingEntity
from .errors import ErrorText, translated
from .peq import MAX_NEW_NAME_LENGTH, SLOTS, PeqChannel
from .peq_edit import (
    CHANNELS,
    FLAT,
    RANGES,
    TYPES,
    AddProfile,
    PeqChange,
    PeqEdit,
    RenameProfile,
    filter_edit,
    preamp_edit,
)
from .peq_text import parse_profile, write_profile
from .protocol import (
    CMD_CROSSFEED_RANGE,
    CMD_FILTER_RANGE,
    CMD_GAIN,
    CMD_INPUT_RANGE,
    CMD_OUTPUT_RANGE,
    CMD_PEQ_RANGE,
    EFFECT_OPTIONS,
    LEVEL_OPTIONS,
    MEMORY_OPTIONS,
    MONITORED_OPTIONS,
    RANGE_OPTIONS,
    SETTING_OPTIONS,
    ProtocolError,
)

# The coordinator reads the device, so entities never do.
PARALLEL_UPDATES = 0

# Read semantics recorded under supervision on firmware V2.63; see
# docs/control-protocol.md, "Additional supervised status observations".
LABELLED_FIELDS: dict[str, tuple[str, dict[int, str]]] = {
    "volume_step": ("step", {0: "0.5 dB", 1: "1 dB"}),
    "volume_memory": (
        "volume_memory_mode",
        {0: "follow_input", 1: "follow_output", 2: "disabled"},
    ),
    "output_mode": ("mode", {0: "preamp", 1: "dac"}),
    "headphone_gain": LEVEL_OPTIONS[CMD_GAIN],
}

PEQ_SLOTS = list(RANGE_OPTIONS[CMD_PEQ_RANGE][1].values())
TYPE_NAMES = {code: name for name, code in TYPES.items()}
# The choices that the knob and the remote switch between.
ENABLED_CHOICES = {
    "enabled_inputs": CMD_INPUT_RANGE,
    "enabled_outputs": CMD_OUTPUT_RANGE,
    "enabled_filters": CMD_FILTER_RANGE,
    "enabled_peq_slots": CMD_PEQ_RANGE,
    "enabled_crossfeed_presets": CMD_CROSSFEED_RANGE,
}

# Codes measured with PCM over USB; see docs/protocol.md, "Sampling codes".
SAMPLING_RATES = {
    1: 44.1,
    2: 48.0,
    3: 88.2,
    4: 96.0,
    5: 176.4,
    6: 192.0,
    7: 352.8,
    8: 384.0,
}

# Remaining integer fields of the recorded 49-field status. `device_name` is an
# identifier and is not exposed.
RAW_FIELDS = (
    "aptx_enable",
    "audio_bt_enable",
    "balance",
    "brightness_type",
    "bt_version",
    "convolution",
    "crossfeed_memory_mode",
    "crossfeed_options",
    "crossfeed_type",
    "dc_detection_sensitivity",
    "dim_screen_timeout",
    "dim_screen_type",
    "display_mode",
    "filter",
    "input_option",
    "input_options",
    "language",
    "mcu_version",
    "mode",
    "multifunction_double_key",
    "multifunction_key",
    "output_options",
    "pcm_options",
    "peq_memory_mode",
    "peq_options",
    "polarity",
    "power_trigger",
    "remote_a_key_function",
    "remote_b_key_function",
    "remote_enable",
    "remote_mute",
    "sampling",
    "simple",
    "spdif_select",
    "step",
    "theme",
    "trigger_out",
    "usb_mode",
    "volume_memory_mode",
    "vu_display_mode",
    "vu_meter_level",
    "xmos_version",
)

# Fields above that show a translated state instead of the code.
RAW_FIELD_LABELS = {
    **dict((SETTING_OPTIONS | EFFECT_OPTIONS | MEMORY_OPTIONS).values()),
    **MONITORED_OPTIONS,
}


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Expose known labels and raw protocol values."""
    coordinator = entry.runtime_data
    async_add_entities(
        [
            *(ToppingRouteSensor(coordinator, key) for key in ("input", "output")),
            ToppingVolumeSensor(coordinator, "volume"),
            *(
                ToppingCodeSensor(coordinator, key, field)
                for key, field in (
                    ("volume_raw", "volume"),
                    ("input_code_raw", "input_type"),
                    ("output_code_raw", "output_type"),
                    ("headphone_gain_code_raw", "headphone_gain"),
                )
            ),
            *(
                ToppingLabelSensor(coordinator, key, field, labels)
                for key, (field, labels) in LABELLED_FIELDS.items()
            ),
            *(
                ToppingEnabledChoicesSensor(coordinator, key, command)
                for key, command in ENABLED_CHOICES.items()
            ),
            ToppingSamplingRateSensor(coordinator, "sampling_rate"),
            ToppingPeqBoostSensor(coordinator, "peq_boost"),
            ToppingControlStateSensor(coordinator, "control_state"),
            *(ToppingRawSensor(coordinator, field) for field in RAW_FIELDS),
        ]
    )


class ToppingRouteSensor(ToppingEntity, SensorEntity):
    """The name of the active input or output."""

    @property
    def native_value(self) -> str | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        return (
            status.input_name if self.translation_key == "input" else status.output_name
        )


class ToppingVolumeSensor(ToppingEntity, SensorEntity):
    """The reported volume, which never shows a requested level."""

    # No device class: this is a relative level, not a sound pressure.
    _attr_native_unit_of_measurement = "dB"
    _attr_suggested_display_precision = 1

    @property
    def native_value(self) -> float | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        try:
            return -volume_in_half_db(status.raw["volume"], status.raw.get("step")) / 2
        except ProtocolError:
            return None


class ToppingCodeSensor(ToppingEntity, SensorEntity):
    """The number behind a readable sensor, disabled by default."""

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinator: ToppingCoordinator, key: str, field: str) -> None:
        super().__init__(coordinator, key)
        self._field = field

    @property
    def native_value(self) -> int | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        value = status.raw[self._field]
        assert isinstance(value, int)
        return value


class ToppingLabelSensor(ToppingEntity, SensorEntity):
    """A setting with recorded code meanings; other codes are unknown."""

    _attr_device_class = SensorDeviceClass.ENUM

    def __init__(
        self,
        coordinator: ToppingCoordinator,
        key: str,
        field: str,
        labels: dict[int, str],
    ) -> None:
        super().__init__(coordinator, key)
        self._field = field
        self._labels = labels
        self._attr_options = list(labels.values())

    @property
    def native_value(self) -> str | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        value = status.raw.get(self._field)
        return self._labels.get(value) if type(value) is int else None


class ToppingEnabledChoicesSensor(ToppingEntity, SensorEntity):
    """The enabled choices of one range, which an action can set together."""

    def __init__(self, coordinator: ToppingCoordinator, key: str, command: int) -> None:
        super().__init__(coordinator, key)
        self._command = command
        self._field, self._labels = RANGE_OPTIONS[command]

    @property
    def _mask(self) -> int | None:
        """Return the reported mask, unless it holds a bit without a meaning."""
        mask = self.coordinator.reported(self._field)
        # Bit 0 is either a labelled choice or stands for off.
        known = 1 | sum(1 << bit for bit in self._labels)
        return mask if type(mask) is int and mask >= 0 and not mask & ~known else None

    @property
    def _enabled(self) -> list[str] | None:
        mask = self._mask
        if mask is None:
            return None
        return [label for bit, label in self._labels.items() if mask & (1 << bit)]

    @property
    def native_value(self) -> str | None:
        enabled = self._enabled
        # The text "none" is a known state, unlike the value None.
        return None if enabled is None else ", ".join(enabled) or "none"

    @property
    def extra_state_attributes(self) -> dict[str, list[str] | None]:
        return {"enabled": self._enabled, "choices": list(self._labels.values())}

    def mask_of(self, choices: list[str]) -> int:
        """Return the mask that enables only these choices, keeping the off bit."""
        labels = self._labels.values()
        if unknown := [choice for choice in choices if choice not in labels]:
            raise ServiceValidationError(
                f"{self.entity_id} has no choice {', '.join(unknown)}; "
                f"use {', '.join(labels)}",
                translation_domain=DOMAIN,
                translation_key="unknown_choice",
                translation_placeholders={
                    "entity_id": self.entity_id,
                    "unknown": ", ".join(unknown),
                    "choices": ", ".join(labels),
                },
            )
        if not choices and 0 in self._labels:
            raise ServiceValidationError(
                f"At least one choice of {self.entity_id} must stay enabled",
                translation_domain=DOMAIN,
                translation_key="last_choice",
                translation_placeholders={"entity_id": self.entity_id},
            )
        if (mask := self._mask) is None:
            raise HomeAssistantError(
                "Unknown enabled choices",
                translation_domain=DOMAIN,
                translation_key="enabled_choices_unknown",
                translation_placeholders={"entity_id": self.entity_id},
            )
        for bit, label in self._labels.items():
            mask = mask | (1 << bit) if label in choices else mask & ~(1 << bit)
        return mask

    async def async_set_mask(self, mask: int) -> None:
        """Request the whole mask."""
        await self.coordinator.async_set_enabled(self._command, mask)


class ToppingSamplingRateSensor(ToppingEntity, SensorEntity):
    """The last reported sampling rate, which the device keeps after playback."""

    _attr_device_class = SensorDeviceClass.FREQUENCY
    _attr_native_unit_of_measurement = UnitOfFrequency.KILOHERTZ
    _attr_suggested_display_precision = 1

    @property
    def native_value(self) -> float | None:
        status = self.coordinator.data_or_none
        value = None if status is None else status.raw.get("sampling")
        return SAMPLING_RATES.get(value) if type(value) is int else None


class ToppingPeqBoostSensor(ToppingEntity, SensorEntity):
    """The largest possible boost of the active PEQ slot, with its filters."""

    _attr_native_unit_of_measurement = "dB"
    _attr_suggested_display_precision = 1
    # The filters rarely change, and would only fill the database. The names are
    # the user's own text.
    _unrecorded_attributes = frozenset({"limits", "channels", "left", "right", "names"})

    @property
    def native_value(self) -> float | None:
        state = self.coordinator.peq.shown
        boost = None if state is None else state.boost
        return None if boost is None else round(boost, 1)

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        state = self.coordinator.peq.shown
        together = None if state is None else state.together
        attributes: dict[str, object] = {
            "limits": {
                **{
                    field: {"min": low, "max": high, "step": step}
                    for field, (low, high, step) in RANGES.items()
                },
                "types": list(TYPES),
                "maximum_boost": self.coordinator.maximum_peq_boost,
                "profiles": SLOTS,
                "name_length": MAX_NEW_NAME_LENGTH,
            },
            "channels": None
            if together is None
            else ("together" if together else "separate"),
            "slot": None if state is None else PEQ_SLOTS[state.slot - 1],
            # Also counts the profiles without a readable name.
            "profiles": self.coordinator.peq.slots,
            "left": None if state is None else _channel_attributes(state.left),
            "right": None if state is None else _channel_attributes(state.right),
        }
        # Unlike the filters, the names do not depend on which slot is active.
        last = self.coordinator.peq.state
        if last is not None and last.names:
            attributes["names"] = {f"EQ{slot}": name for slot, name in last.names}
        return attributes

    def edit_of(self, values: Mapping[str, Any], *, preamp: bool) -> PeqEdit:
        """Return the change that an action asks for, or raise what is wrong with it."""
        edit = self._edit_of(values, preamp=preamp)
        return replace(edit, profile=self.coordinator.peq.profile(edit.slot))

    def _edit_of(self, values: Mapping[str, Any], *, preamp: bool) -> PeqEdit:
        """Return the change without the profile that it is meant for."""
        state = self.coordinator.peq.shown
        if (label := values.get("slot")) is not None:
            slot = PEQ_SLOTS.index(label) + 1
        elif state is not None:
            # The one that the user sees. Another one is refused later.
            slot = state.slot
        else:
            raise translated(HomeAssistantError, ErrorText("peq_unknown"))
        channel = CHANNELS[values["channel"]]
        enabled, gain = values.get("enabled"), values.get("gain")
        try:
            if preamp:
                return preamp_edit(slot, channel, enabled=enabled, gain=gain)
            kind = values.get("type")
            return filter_edit(
                slot,
                channel,
                values["filter"],
                enabled=enabled,
                kind=None if kind is None else TYPES[kind],
                frequency=values.get("frequency"),
                gain=gain,
                q=values.get("q"),
            )
        except ProtocolError as error:
            raise translated(ServiceValidationError, error.message) from None

    def added_profile(self, values: Mapping[str, Any]) -> AddProfile:
        """Return the new profile, or raise what is wrong with its name or text."""
        text = values.get("text")
        try:
            return AddProfile(
                values["name"], FLAT if text is None else parse_profile(text)
            )
        except ProtocolError as error:
            raise translated(ServiceValidationError, error.message) from None

    def renamed_profile(self, values: Mapping[str, Any]) -> RenameProfile:
        """Return the new name for the profile that is shown in a slot."""
        last = self.coordinator.peq.state
        if last is None or last.raw_names is None:
            raise translated(HomeAssistantError, ErrorText("peq_unknown"))
        try:
            return RenameProfile(
                PEQ_SLOTS.index(values["slot"]) + 1, values["name"], last.raw_names
            )
        except ProtocolError as error:
            raise translated(ServiceValidationError, error.message) from None

    def exported_profile(self) -> dict[str, JsonValueType]:
        """Return the shown profile as text, without asking the device."""
        state = self.coordinator.peq.shown
        if state is None:
            raise translated(HomeAssistantError, ErrorText("peq_unknown"))
        try:
            text = write_profile(state)
        except ProtocolError as error:
            raise translated(HomeAssistantError, error.message) from None
        return {
            "slot": f"EQ{state.slot}",
            "name": dict(state.names).get(state.slot, ""),
            "text": text,
        }

    async def async_change(self, change: PeqChange) -> None:
        """Request a change of the active slot or of the profiles."""
        await self.coordinator.async_change_peq(change)


def _channel_attributes(channel: PeqChannel) -> dict[str, object]:
    """Describe a channel with the fields of the actions that change it."""
    gain = channel.gain_db
    return {
        "preamp": {
            "enabled": channel.enabled,
            "gain": None if gain is None else round(gain, 1),
        },
        "filters": [
            {
                "filter": number,
                "enabled": item.enabled,
                "type": TYPE_NAMES.get(item.type),
                "frequency": item.frequency_hz,
                "gain": item.gain_db,
                "q": item.q,
            }
            for number, item in enumerate(channel.filters, 1)
        ],
    }


class ToppingControlStateSensor(ToppingEntity, SensorEntity):
    """Whether the device can be controlled, and why not."""

    _attr_device_class = SensorDeviceClass.ENUM
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: ToppingCoordinator, key: str) -> None:
        super().__init__(coordinator, key)
        self._attr_options = [
            "available",
            "disabled",
            "no_connection",
            "confirming",
            "standby",
            "unsupported_firmware",
            "unsupported_setting",
        ]

    @property
    def available(self) -> bool:
        # Unlike the measurements, it also has a value without a connection.
        return self.coordinator.manual_available

    @property
    def native_value(self) -> str:
        return self.coordinator.control_state[0]

    @property
    def extra_state_attributes(self) -> dict[str, str | None]:
        return {"detail": self.coordinator.control_state[1]}


class ToppingRawSensor(ToppingEntity, SensorEntity):
    """One further status field, disabled by default.

    Shows a translated state where the codes are known, and the integer otherwise.
    """

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinator: ToppingCoordinator, field: str) -> None:
        super().__init__(coordinator, f"{field}_raw")
        self._field = field
        self._labels = RAW_FIELD_LABELS.get(field)
        if self._labels is not None:
            self._attr_device_class = SensorDeviceClass.ENUM
            self._attr_options = list(self._labels.values())

    @property
    def _code(self) -> int | None:
        status = self.coordinator.data_or_none
        value = None if status is None else status.raw.get(self._field)
        return value if type(value) is int else None

    @property
    def native_value(self) -> int | str | None:
        code = self._code
        if self._labels is None or code is None:
            return code
        return self._labels.get(code)

    @property
    def extra_state_attributes(self) -> dict[str, int | None] | None:
        """Keep the code, which is all that is known for an unlabelled value."""
        return None if self._labels is None else {"code": self._code}
