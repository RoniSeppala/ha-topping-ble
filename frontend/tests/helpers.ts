import { vi } from "vitest";

import type { BaseCard } from "../src/base-card";
import type { CardConfig, HassEntity, HomeAssistant, RegistryEntity } from "../src/types";

export const DEVICE = "device-a";
export const OTHER_DEVICE = "device-b";

/** The state and attributes of an entity by domain and translation key. */
export type Changes = Record<string, { state?: unknown; attributes?: object } | null>;

const AWAKE: Record<string, HassEntity> = {};
/** What only some of the cards use. */
const SOUND: Record<string, HassEntity> = {};

function add(key: string, state: string, attributes: Record<string, unknown> = {}): void {
    AWAKE[key] = { entity_id: "", state, attributes };
}

function addSound(key: string, state: string, attributes: Record<string, unknown> = {}): void {
    SOUND[key] = { entity_id: "", state, attributes };
}

add("switch.power_control", "on", { pending: false });
add("switch.mute_control", "off", { pending: false });
add("number.volume_control", "-35.5", {
    min: -99,
    max: -20,
    step: 0.5,
    effective_maximum_db: -20,
    pending: false,
});
add("select.input_control", "USB", { options: ["USB", "OPT", "COAX"], pending: false });
add("select.output_control", "HPA BAL", { options: ["HPA SE", "HPA BAL"], pending: false });
add("binary_sensor.power", "on");
add("binary_sensor.mute", "off");
add("sensor.volume", "-35.5");
add("sensor.input", "USB");
add("sensor.output", "HPA BAL");
add("sensor.output_mode", "preamp");
add("sensor.control_state", "available", { detail: null });

/** A response of -2 dB at 1 kHz: a gain of 4 dB and one filter of -6 dB. */
export const CHANNEL = {
    preamp: { enabled: true, gain: 4 },
    filters: [
        { filter: 1, enabled: true, type: "peaking", frequency: 1000, gain: -6, q: 1 },
        { filter: 2, enabled: false, type: null, frequency: 50, gain: 0, q: 1 },
    ],
};

addSound("sensor.sampling_rate", "96");
addSound("sensor.headphone_gain", "Low");
addSound("sensor.peq_boost", "4", { slot: "EQ2", left: CHANNEL, right: CHANNEL });
addSound("switch.peq_control", "on", { pending: false });
addSound("select.peq_index_control", "EQ2", {
    options: ["EQ1", "EQ2", "EQ3", "EQ4", "EQ5", "EQ6", "EQ7"],
    pending: false,
});
addSound("select.headphone_gain_control", "Low", { options: ["Low", "High"], pending: false });
addSound("select.filter_control", "F-3: Linear Phase Fast Roll-Off", {
    options: [
        "F-1: Minimum Phase (Default)",
        "F-2: Linear Phase Fast Roll-Off Apodizing",
        "F-3: Linear Phase Fast Roll-Off",
    ],
    pending: false,
});
addSound("select.crossfeed_type_control", "S presets", {
    options: ["Off", "C presets", "S presets"],
    pending: false,
});
// Home Assistant keeps the options of a selector that is not available.
addSound("select.convolution_control", "unavailable", {
    options: ["C1: Small Room", "C2: Studio"],
});
addSound("select.simple_control", "S2: bs2b-Default", {
    options: ["S1: Improved", "S2: bs2b-Default", "S3: bs2b-ChuMoy", "S4: bs2b-JanMeier"],
    pending: false,
});
addSound("select.brightness_type_control", "Medium", {
    options: ["Low", "Medium", "High"],
    pending: false,
});
addSound("select.theme_control", "Aurora", { options: ["Aurora", "Blue"], pending: false });
for (const key of ["button_a", "button_b", "scene_c1", "scene_c2"]) {
    // The state of a button is the time of its last press.
    addSound(`button.${key}`, "unknown");
}
const FUNCTIONS = ["Input Select", "Mute", "Play/Pause"];
addSound("select.remote_a_key_function_control", "Input Select", { options: FUNCTIONS });
addSound("select.remote_b_key_function_control", "Play/Pause", { options: FUNCTIONS });
addSound("sensor.enabled_inputs", "USB, OPT, COAX", {
    enabled: ["USB", "OPT", "COAX"],
    choices: ["USB", "OPT", "COAX", "BT"],
});
addSound("sensor.enabled_outputs", "HPA SE, HPA BAL", {
    enabled: ["HPA SE", "HPA BAL"],
    choices: ["ALL", "HPA ALL", "LO ALL", "HPA SE", "HPA BAL", "LO SE", "LO BAL"],
});
addSound("sensor.enabled_filters", "F-1, F-3", {
    enabled: ["F-1", "F-3"],
    choices: ["F-1", "F-2", "F-3"],
});
addSound("sensor.enabled_peq_slots", "EQ1, EQ2", {
    enabled: ["EQ1", "EQ2"],
    choices: ["EQ1", "EQ2", "EQ3", "EQ4", "EQ5", "EQ6", "EQ7", "EQ8", "EQ9", "EQ10"],
});
addSound("sensor.enabled_crossfeed_presets", "C1, S2", {
    enabled: ["C1", "S2"],
    choices: ["C1", "C2", "S1", "S2", "S3", "S4"],
});

/**
 * The option values since v0.9.0 by the ones before, copied from the table in issue 174.
 * The English text of a new value equals the old one.
 */
const FILTERS = {
    "F-1: Minimum Phase (Default)": "f_1",
    "F-2: Linear Phase Fast Roll-Off Apodizing": "f_2",
    "F-3: Linear Phase Fast Roll-Off": "f_3",
};
const NEW_VALUES: Record<string, Record<string, string>> = {
    "sensor.output_mode": { PRE: "preamp", DAC: "dac" },
    "sensor.headphone_gain": { Low: "low", High: "high" },
    "select.headphone_gain_control": { Low: "low", High: "high" },
    "select.filter_control": FILTERS,
    "select.crossfeed_type_control": {
        Off: "off",
        "C presets": "c_presets",
        "S presets": "s_presets",
    },
    "select.convolution_control": { "C1: Small Room": "c1", "C2: Studio": "c2" },
    "select.simple_control": {
        "S1: Improved": "s1",
        "S2: bs2b-Default": "s2",
        "S3: bs2b-ChuMoy": "s3",
        "S4: bs2b-JanMeier": "s4",
    },
    "select.brightness_type_control": { Low: "low", Medium: "medium", High: "high" },
    "select.theme_control": { Aurora: "aurora", Blue: "blue" },
};

for (const key of ["select.remote_a_key_function_control", "select.remote_b_key_function_control"]) {
    NEW_VALUES[key] = {
        "Input Select": "input_select",
        Mute: "mute",
        "Play/Pause": "play_pause",
    };
}

let newValues = false;

/** From now on, the entities use the new option values. The tests keep naming the old ones. */
export function useNewValues(): void {
    newValues = true;
}

/** The value that an entity uses for an option. */
export function valueOf(key: string, option: string): string {
    return (newValues && NEW_VALUES[key]?.[option]) || option;
}

function withValues(key: string, entity: HassEntity): HassEntity {
    const { options } = entity.attributes;
    return {
        ...entity,
        state: typeof entity.state === "string" ? valueOf(key, entity.state) : entity.state,
        attributes: Array.isArray(options)
            ? { ...entity.attributes, options: options.map((option) => valueOf(key, option)) }
            : entity.attributes,
    };
}

/** What Home Assistant shows: the English text of a new value, or else the value itself. */
function formatEntityState(entity: HassEntity, state = entity.state): string {
    const key = [...Object.keys(AWAKE), ...Object.keys(SOUND)].find((key) =>
        [DEVICE, OTHER_DEVICE].some((device) => entityId(key, device) === entity.entity_id),
    );
    const texts = Object.entries((newValues && key && NEW_VALUES[key]) || {});
    return texts.find(([, value]) => value === state)?.[0] ?? state;
}

export const SOUND_KEYS = Object.keys(SOUND);

export const CONTROLS = [
    "switch.power_control",
    "switch.mute_control",
    "number.volume_control",
    "select.input_control",
    "select.output_control",
];

/** Entity IDs that say nothing about the entity, as after a rename. */
export function entityId(key: string, device = DEVICE): string {
    const [domain, translationKey] = key.split(".") as [string, string];
    return `${domain}.renamed_${device.replace("-", "_")}_${[...translationKey].reverse().join("")}`;
}

export function unavailable(...keys: string[]): Changes {
    return Object.fromEntries(
        keys.map((key) => [key, { state: "unavailable", attributes: { pending: undefined } }]),
    );
}

function addDevice(
    hass: HomeAssistant,
    device: string,
    changes: Changes,
    entities: Record<string, HassEntity>,
): void {
    for (const [key, entity] of Object.entries(entities)) {
        const change = changes[key];
        if (change === null) {
            continue;
        }
        const id = entityId(key, device);
        const registry: RegistryEntity = {
            entity_id: id,
            device_id: device,
            platform: "topping_control",
            translation_key: key.split(".")[1] as string,
        };
        hass.entities[id] = registry;
        hass.states[id] = withValues(key, {
            entity_id: id,
            state: (change?.state ?? entity.state) as string,
            attributes: { ...entity.attributes, ...change?.attributes },
        });
    }
}

export type FakeHass = HomeAssistant & { callService: ReturnType<typeof vi.fn> };

/** An awake device that can be controlled, with changes. A null removes an entity. */
export function createHass(changes: Changes = {}, other?: Changes, entities = AWAKE): FakeHass {
    const hass: FakeHass = {
        states: {},
        entities: {
            // A different integration that uses the same key on the same device.
            "number.decoy": {
                entity_id: "number.decoy",
                device_id: DEVICE,
                platform: "other",
                translation_key: "volume_control",
            },
        },
        devices: { [DEVICE]: { name: "TOPPING DX5 II", name_by_user: null } },
        locale: { language: "en-GB" },
        formatEntityState,
        callService: vi.fn(() => Promise.resolve()),
    };
    if (other) {
        hass.devices[OTHER_DEVICE] = { name: "Second DX5 II", name_by_user: null };
        addDevice(hass, OTHER_DEVICE, other, entities);
    }
    addDevice(hass, DEVICE, changes, entities);
    return hass;
}

/** The same with the entities for sound, display and enabled choices. */
export function createFullHass(changes: Changes = {}, other?: Changes): FakeHass {
    return createHass(changes, other, { ...AWAKE, ...SOUND });
}

/** The settings that only the settings card shows. */
const SETTINGS: [key: string, state: string, options?: string[]][] = [
    ["select.input_option_control", "auto_detect", ["auto_detect", "manual_selection"]],
    ["select.usb_mode_control", "UAC 2.0", ["UAC 1.0", "UAC 2.0"]],
    ["select.audio_bt_enable_control", "on", ["off", "on", "bluetooth_input_only"]],
    ["switch.aptx_enable_control", "on"],
    ["select.spdif_select_control", "1", ["1", "2"]],
    ["number.balance_control", "-1.5"],
    ["select.step_control", "0.5 dB", ["0.5 dB", "1 dB"]],
    ["select.polarity_control", "normal", ["normal", "inverted"]],
    ["select.mode_control", "preamp", ["preamp", "dac"]],
    ["select.language_control", "english", ["english", "japanese"]],
    ["select.display_mode_control", "normal", ["normal", "vu", "fft"]],
    ["select.dim_screen_timeout_control", "never", ["never", "10_seconds"]],
    ["select.dim_screen_type_control", "completely_off", ["show_input_only", "completely_off"]],
    ["select.vu_meter_level_control", "+4dBu", ["+4dBu", "+10dBu"]],
    ["select.vu_display_mode_control", "all_on", ["all_on", "all_off"]],
    ["select.power_trigger_control", "signal", ["signal", "12v", "off"]],
    ["select.trigger_out_control", "follow_power", ["follow_power", "follow_line_out"]],
    ["select.volume_memory_mode_control", "disabled", ["follow_input", "disabled"]],
    ["select.peq_memory_mode_control", "disabled", ["follow_input", "disabled"]],
    ["select.crossfeed_memory_mode_control", "disabled", ["follow_input", "disabled"]],
    ["switch.remote_enable_control", "on"],
    ["select.multifunction_key_control", "home", ["home", "mute"]],
    ["select.multifunction_double_key_control", "mute", ["home", "mute"]],
    ["select.remote_mute_control", "device_mute", ["device_mute", "input_based"]],
];
export const SETTINGS_KEYS = SETTINGS.map(([key]) => key);

/** A device with every entity that a card can use. */
export function createSettingsHass(changes: Changes = {}, other?: Changes): FakeHass {
    const settings = SETTINGS.map(([key, state, options]): [string, HassEntity] => [
        key,
        {
            entity_id: "",
            state,
            attributes: {
                pending: false,
                ...(options && { options }),
                ...(key.startsWith("number") && { min: -9.5, max: 9.5, step: 0.5 }),
            },
        },
    ]);
    return createHass(changes, other, { ...AWAKE, ...SOUND, ...Object.fromEntries(settings) });
}

/** Give the card a new hass object, as the frontend does after a state change. */
export async function update(card: BaseCard, changes: Changes): Promise<void> {
    const hass = card.hass as HomeAssistant;
    const states = { ...hass.states };
    for (const [key, change] of Object.entries(changes)) {
        const id = entityId(key);
        const old = states[id] as HassEntity;
        states[id] = withValues(key, {
            entity_id: id,
            state: (change?.state ?? old.state) as string,
            attributes: { ...old.attributes, ...change?.attributes },
        });
    }
    card.hass = { ...hass, states };
    await card.updateComplete;
}

export async function mount(
    hass: HomeAssistant,
    config: Partial<CardConfig> = { device_id: DEVICE },
    type = "topping-control-small-card",
): Promise<BaseCard> {
    const card = document.createElement(type) as BaseCard;
    card.setConfig({ type: `custom:${type}`, ...config });
    card.hass = hass;
    document.body.append(card);
    await card.updateComplete;
    return card;
}

export function find<T extends Element = HTMLElement>(card: BaseCard, selector: string): T {
    const element = card.shadowRoot?.querySelector<T>(selector);
    if (!element) {
        throw new Error(`${selector} is not in the card`);
    }
    return element;
}

export function has(card: BaseCard, selector: string): boolean {
    return Boolean(card.shadowRoot?.querySelector(selector));
}

/** Opens the editor of the PEQ filters. It changes nothing, and is there in every state. */
export const OPENS_EDITOR = ".open-editor";

/** Exports the PEQ profile. It only reads, so it also works without control. */
const EXPORTS = ".profile-export";

/** The controls that a person can change something with, by their name for a screen reader. */
export function usable(card: BaseCard): (string | null)[] {
    return controlsOf(card)
        .filter((control) => !control.disabled && !control.matches(`${OPENS_EDITOR}, ${EXPORTS}`))
        .map((control) => control.getAttribute("aria-label"));
}

/** Use every control that changes something, also a disabled one, as an event could still reach it. */
export async function useAll(card: BaseCard): Promise<void> {
    for (const control of controlsOf(card)) {
        if (control.matches(EXPORTS)) {
            continue;
        }
        if (control instanceof HTMLButtonElement) {
            control.dispatchEvent(new Event("click", { bubbles: true, composed: true }));
        } else {
            control.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
            control.dispatchEvent(new Event("change", { bubbles: true }));
        }
    }
    await settle(card);
}

type Control = HTMLButtonElement | HTMLInputElement | HTMLSelectElement;

function controlsOf(card: BaseCard): Control[] {
    return [...(card.shadowRoot?.querySelectorAll<Control>("button, input, select") ?? [])];
}

export function textOf(card: BaseCard, selector: string): string {
    return (find(card, selector).textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Move the thumb without releasing it. */
export async function drag(card: BaseCard, value: number): Promise<void> {
    const slider = find<HTMLInputElement>(card, "input");
    slider.value = String(value);
    slider.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    await card.updateComplete;
}

export async function fire(card: BaseCard, selector: string, type: string): Promise<void> {
    find(card, selector).dispatchEvent(new Event(type, { bubbles: true }));
    await card.updateComplete;
}

export async function choose(card: BaseCard, id: string, option: string): Promise<void> {
    find<HTMLSelectElement>(card, `#${id}`).value = option;
    await fire(card, `#${id}`, "change");
}

export async function settle(card: BaseCard): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await card.updateComplete;
}

export interface Deferred {
    promise: Promise<void>;
    resolve: () => void;
    reject: (reason: Error) => void;
}

/** Service calls that stay open until the test settles them, in call order. */
export function holdCalls(hass: FakeHass): Deferred[] {
    const calls: Deferred[] = [];
    hass.callService.mockImplementation(() => {
        const call = {} as Deferred;
        call.promise = new Promise<void>((resolve, reject) => {
            call.resolve = resolve;
            call.reject = reject;
        });
        calls.push(call);
        return call.promise;
    });
    return calls;
}

/** The levels that the card asked for, in order. */
export function sentLevels(hass: FakeHass): unknown[] {
    return hass.callService.mock.calls.map(([domain, service, data, target]) => {
        if (domain !== "number" || service !== "set_value") {
            throw new Error(`Unexpected call: ${domain}.${service}`);
        }
        if (target.entity_id !== entityId("number.volume_control")) {
            throw new Error(`Unexpected target: ${target.entity_id}`);
        }
        return data.value;
    });
}
