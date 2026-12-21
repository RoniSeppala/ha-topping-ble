"""Read-only TOPPING DX5 II settings."""

from homeassistant.components.sensor import SensorEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import ToppingConfigEntry, ToppingCoordinator
from .entity import ToppingEntity

# Read semantics recorded under supervision on firmware V2.63; see
# docs/control-protocol.md, "Additional supervised status observations".
LABELLED_FIELDS: dict[str, tuple[str, dict[int, str]]] = {
    "volume_step": ("step", {0: "0.5 dB", 1: "1 dB"}),
    "volume_memory": (
        "volume_memory_mode",
        {0: "Follow input", 1: "Follow output", 2: "Disabled"},
    ),
    "line_output_mode": ("mode", {0: "PRE", 1: "DAC"}),
}

# Remaining integer fields of the recorded 49-field status, exposed without
# inferred meaning. `device_name` is an identifier and is not exposed.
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


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ToppingConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Expose known labels and raw protocol values."""
    coordinator = entry.runtime_data
    async_add_entities(
        [
            *(
                ToppingSensor(coordinator, key, field)
                for key, field in (
                    ("volume_raw", "volume"),
                    ("input", "input_type"),
                    ("input_code_raw", "input_type"),
                    ("output", "output_type"),
                    ("output_code_raw", "output_type"),
                    ("headphone_gain_code_raw", "headphone_gain"),
                )
            ),
            *(
                ToppingLabelSensor(coordinator, key, field, labels)
                for key, (field, labels) in LABELLED_FIELDS.items()
            ),
            *(ToppingRawSensor(coordinator, field) for field in RAW_FIELDS),
        ]
    )


class ToppingSensor(ToppingEntity, SensorEntity):
    """One read-only setting from the shared status snapshot."""

    def __init__(self, coordinator: ToppingCoordinator, key: str, field: str) -> None:
        super().__init__(coordinator, key)
        self._field = field

    @property
    def native_value(self) -> int | str | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        if self.translation_key == "input":
            return status.input_name
        if self.translation_key == "output":
            return status.output_name
        value = status.raw[self._field]
        assert isinstance(value, int)
        return value


class ToppingLabelSensor(ToppingEntity, SensorEntity):
    """A setting with recorded code meanings; other codes are unknown."""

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

    @property
    def native_value(self) -> str | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        value = status.raw.get(self._field)
        return self._labels.get(value) if type(value) is int else None


class ToppingRawSensor(ToppingEntity, SensorEntity):
    """An uninterpreted integer status field, disabled by default."""

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinator: ToppingCoordinator, field: str) -> None:
        super().__init__(coordinator, f"{field}_raw")
        self._field = field

    @property
    def native_value(self) -> int | None:
        status = self.coordinator.data_or_none
        if status is None:
            return None
        value = status.raw.get(self._field)
        return value if type(value) is int else None
