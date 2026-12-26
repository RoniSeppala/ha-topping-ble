/** Finds the entities of a device and reads their states. */

import type { HassEntity, HomeAssistant } from "./types";

const PLATFORM = "topping_control";

/** The domain and translation key of every entity that the card uses. */
const ENTITIES = {
    powerControl: "switch.power_control",
    muteControl: "switch.mute_control",
    volumeControl: "number.volume_control",
    inputControl: "select.input_control",
    outputControl: "select.output_control",
    power: "binary_sensor.power",
    mute: "binary_sensor.mute",
    volume: "sensor.volume",
    input: "sensor.input",
    output: "sensor.output",
    outputMode: "sensor.output_mode",
    controlState: "sensor.control_state",
    peqControl: "switch.peq_control",
    peqSlotControl: "select.peq_index_control",
    gainControl: "select.headphone_gain_control",
    filterControl: "select.filter_control",
    crossfeedTypeControl: "select.crossfeed_type_control",
    crossfeedCControl: "select.convolution_control",
    crossfeedSControl: "select.simple_control",
    brightnessControl: "select.brightness_type_control",
    themeControl: "select.theme_control",
    gain: "sensor.headphone_gain",
    samplingRate: "sensor.sampling_rate",
    peqBoost: "sensor.peq_boost",
    buttonAControl: "button.button_a",
    buttonBControl: "button.button_b",
    sceneC1Control: "button.scene_c1",
    sceneC2Control: "button.scene_c2",
    buttonAFunction: "select.remote_a_key_function_control",
    buttonBFunction: "select.remote_b_key_function_control",
    inputOptionControl: "select.input_option_control",
    usbModeControl: "select.usb_mode_control",
    bluetoothAudioControl: "select.audio_bt_enable_control",
    aptxControl: "switch.aptx_enable_control",
    spdifControl: "select.spdif_select_control",
    balanceControl: "number.balance_control",
    stepControl: "select.step_control",
    polarityControl: "select.polarity_control",
    modeControl: "select.mode_control",
    languageControl: "select.language_control",
    displayModeControl: "select.display_mode_control",
    dimTimeoutControl: "select.dim_screen_timeout_control",
    dimTypeControl: "select.dim_screen_type_control",
    vuLevelControl: "select.vu_meter_level_control",
    vuDisplayControl: "select.vu_display_mode_control",
    powerTriggerControl: "select.power_trigger_control",
    triggerOutControl: "select.trigger_out_control",
    volumeMemoryControl: "select.volume_memory_mode_control",
    peqMemoryControl: "select.peq_memory_mode_control",
    crossfeedMemoryControl: "select.crossfeed_memory_mode_control",
    remoteEnableControl: "switch.remote_enable_control",
    knobControl: "select.multifunction_key_control",
    knobDoubleControl: "select.multifunction_double_key_control",
    remoteMuteControl: "select.remote_mute_control",
    enabledInputs: "sensor.enabled_inputs",
    enabledOutputs: "sensor.enabled_outputs",
    enabledFilters: "sensor.enabled_filters",
    enabledPeqSlots: "sensor.enabled_peq_slots",
    enabledCrossfeed: "sensor.enabled_crossfeed_presets",
} as const;

export type EntityRole = keyof typeof ENTITIES;

/** The entities of power, mute, volume and routes, which every card uses. */
export const BASIC_ROLES = [
    "powerControl",
    "muteControl",
    "volumeControl",
    "inputControl",
    "outputControl",
    "power",
    "mute",
    "volume",
    "input",
    "output",
    "outputMode",
    "controlState",
] as const satisfies readonly EntityRole[];

/** The translation key of an entity of the integration. */
export function translationKey(role: EntityRole): string {
    const [domain, key] = ENTITIES[role].split(".");
    return `component.${PLATFORM}.entity.${domain}.${key}.name`;
}

export function isControl(role: EntityRole): boolean {
    return role.endsWith("Control");
}

/** The entity IDs of a device. A disabled entity is missing. */
export type EntityIds = Partial<Record<EntityRole, string>>;

const ROLES = new Map(
    Object.entries(ENTITIES).map(([role, key]) => [key as string, role as EntityRole]),
);

export function findEntities(
    entities: HomeAssistant["entities"],
    deviceId: string,
    roles: readonly EntityRole[],
): EntityIds {
    const ids: EntityIds = {};
    for (const entity of Object.values(entities)) {
        if (entity?.device_id !== deviceId || entity.platform !== PLATFORM) {
            continue;
        }
        const domain = entity.entity_id.split(".", 1)[0];
        const role = ROLES.get(`${domain}.${entity.translation_key}`);
        if (role && roles.includes(role)) {
            ids[role] ??= entity.entity_id;
        }
    }
    return ids;
}

/** The first device with an entity of the integration, for the card picker. */
export function findDevice(entities: HomeAssistant["entities"]): string | undefined {
    return Object.values(entities).find(
        (entity) => entity?.platform === PLATFORM && entity.device_id,
    )?.device_id;
}

/** Return the entity only if it has a value. */
export function withValue(entity: HassEntity | undefined): HassEntity | undefined {
    return entity && !["unavailable", "unknown", ""].includes(entity.state) ? entity : undefined;
}

export function isPending(entity: HassEntity | undefined): boolean {
    return entity?.attributes["pending"] === true;
}
