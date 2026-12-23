import { vi } from "vitest";

import type { ToppingBleCard } from "../src/topping-ble-card";
import type { CardConfig, HassEntity, HomeAssistant, RegistryEntity } from "../src/types";

export const DEVICE = "device-a";
export const OTHER_DEVICE = "device-b";

/** The state and attributes of an entity by domain and translation key. */
export type Changes = Record<string, { state?: unknown; attributes?: object } | null>;

const AWAKE: Record<string, HassEntity> = {};

function add(key: string, state: string, attributes: Record<string, unknown> = {}): void {
    AWAKE[key] = { entity_id: "", state, attributes };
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
add("sensor.output_mode", "PRE");
add("sensor.control_state", "available", { detail: null });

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

function addDevice(hass: HomeAssistant, device: string, changes: Changes): void {
    for (const [key, entity] of Object.entries(AWAKE)) {
        const change = changes[key];
        if (change === null) {
            continue;
        }
        const id = entityId(key, device);
        const registry: RegistryEntity = {
            entity_id: id,
            device_id: device,
            platform: "topping_ble",
            translation_key: key.split(".")[1] as string,
        };
        hass.entities[id] = registry;
        hass.states[id] = {
            entity_id: id,
            state: (change?.state ?? entity.state) as string,
            attributes: { ...entity.attributes, ...change?.attributes },
        };
    }
}

export type FakeHass = HomeAssistant & { callService: ReturnType<typeof vi.fn> };

/** An awake device that can be controlled, with changes. A null removes an entity. */
export function createHass(changes: Changes = {}, other?: Changes): FakeHass {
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
        callService: vi.fn(() => Promise.resolve()),
    };
    if (other) {
        hass.devices[OTHER_DEVICE] = { name: "Second DX5 II", name_by_user: null };
        addDevice(hass, OTHER_DEVICE, other);
    }
    addDevice(hass, DEVICE, changes);
    return hass;
}

/** Give the card a new hass object, as the frontend does after a state change. */
export async function update(card: ToppingBleCard, changes: Changes): Promise<void> {
    const hass = card.hass as HomeAssistant;
    const states = { ...hass.states };
    for (const [key, change] of Object.entries(changes)) {
        const id = entityId(key);
        const old = states[id] as HassEntity;
        states[id] = {
            entity_id: id,
            state: (change?.state ?? old.state) as string,
            attributes: { ...old.attributes, ...change?.attributes },
        };
    }
    card.hass = { ...hass, states };
    await card.updateComplete;
}

export async function mount(
    hass: HomeAssistant,
    config: Partial<CardConfig> = { device_id: DEVICE },
): Promise<ToppingBleCard> {
    const card = document.createElement("topping-ble-card") as ToppingBleCard;
    card.setConfig({ type: "custom:topping-ble-card", ...config });
    card.hass = hass;
    document.body.append(card);
    await card.updateComplete;
    return card;
}

export function find<T extends Element = HTMLElement>(card: ToppingBleCard, selector: string): T {
    const element = card.shadowRoot?.querySelector<T>(selector);
    if (!element) {
        throw new Error(`${selector} is not in the card`);
    }
    return element;
}

export function has(card: ToppingBleCard, selector: string): boolean {
    return Boolean(card.shadowRoot?.querySelector(selector));
}

export function textOf(card: ToppingBleCard, selector: string): string {
    return (find(card, selector).textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Move the thumb without releasing it. */
export async function drag(card: ToppingBleCard, value: number): Promise<void> {
    const slider = find<HTMLInputElement>(card, "input");
    slider.value = String(value);
    slider.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    await card.updateComplete;
}

export async function fire(card: ToppingBleCard, selector: string, type: string): Promise<void> {
    find(card, selector).dispatchEvent(new Event(type, { bubbles: true }));
    await card.updateComplete;
}

export async function choose(card: ToppingBleCard, id: string, option: string): Promise<void> {
    find<HTMLSelectElement>(card, `#${id}`).value = option;
    await fire(card, `#${id}`, "change");
}

export async function settle(card: ToppingBleCard): Promise<void> {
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
