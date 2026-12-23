/** Shows the card in the real frontend, with invented states. */

import { type Locator, type Page, expect } from "@playwright/test";

/** The states of an awake device. Everything here is invented. */
export const AWAKE: Record<string, [state: string, attributes?: Record<string, unknown>]> = {
    "switch.power_control": ["on"],
    "switch.mute_control": ["off"],
    "number.volume_control": [
        "-40",
        { min: -99, max: -20, step: 0.5, effective_maximum_db: -20, unit_of_measurement: "dB" },
    ],
    "select.input_control": ["USB", { options: ["USB", "OPT", "COAX"] }],
    "select.output_control": ["HPA BAL", { options: ["HPA SE", "HPA BAL", "LO SE"] }],
    "binary_sensor.power": ["on"],
    "binary_sensor.mute": ["off"],
    "sensor.volume": ["-40", { unit_of_measurement: "dB" }],
    "sensor.input": ["USB"],
    "sensor.output": ["HPA BAL"],
    "sensor.output_mode": ["PRE"],
    "sensor.control_state": ["available"],
};

interface Entity {
    entity_id: string;
    device_id: string;
    platform: string;
    translation_key: string;
}

interface Hass {
    entities: Record<string, Entity>;
    states: Record<string, { state: string } | undefined>;
    callWS(message: object): Promise<unknown>;
    callApi(method: string, path: string, data: object): Promise<unknown>;
}

interface Call {
    domain: string;
    service: string;
    service_data: Record<string, unknown>;
}

/** What the browser reported and what it asked Home Assistant to do. */
interface Watch {
    errors: string[];
    calls: Call[];
}

export function watch(page: Page): Watch {
    const seen: Watch = { errors: [], calls: [] };
    const report = (text: string) => {
        if (/topping/i.test(text)) {
            seen.errors.push(text);
        }
    };
    page.on("console", (message) => {
        if (message.type() === "error") {
            report(`${message.text()} ${message.location().url}`);
        }
    });
    page.on("pageerror", (error) => report(`${error.message} ${error.stack}`));
    page.on("websocket", (socket) =>
        socket.on("framesent", ({ payload }) => {
            for (const message of [JSON.parse(String(payload))].flat()) {
                if (message.type === "call_service" && message.domain !== "system_log") {
                    const { domain, service, service_data } = message;
                    seen.calls.push({ domain, service, service_data });
                }
            }
        }),
    );
    return seen;
}

/** Set invented states. The paused integration does not write its own ones. */
export async function setStates(page: Page, states: typeof AWAKE): Promise<void> {
    await page.evaluate(async (wanted) => {
        const { hass } = document.querySelector("home-assistant") as unknown as { hass: Hass };
        const ids = new Map(
            Object.values(hass.entities)
                .filter((entity) => entity.platform === "topping_ble")
                .map((e) => [`${e.entity_id.split(".")[0]}.${e.translation_key}`, e.entity_id]),
        );
        for (const [key, [state, attributes]] of Object.entries(wanted)) {
            const id = ids.get(key);
            if (!id) {
                throw new Error(`${key} does not exist`);
            }
            await hass.callApi("POST", `states/${id}`, {
                state,
                attributes: { pending: false, ...attributes },
            });
        }
    }, states);
}

export async function setVolume(page: Page, level: string): Promise<void> {
    const [, attributes] = AWAKE["number.volume_control"] as [string, Record<string, unknown>];
    await setStates(page, { "number.volume_control": [level, attributes] });
}

/** Open a dashboard with the card, for the only device there is. */
export async function openCard(page: Page): Promise<Locator> {
    await page.goto("/profile");
    await waitForHass(page);
    await setStates(page, AWAKE);
    await saveDashboard(page, true);
    await page.goto("/card-test/0");
    await waitForHass(page);
    const card = page.locator("topping-ble-card");
    await expect(card.locator(".level")).toHaveText("−40.0 dB");
    // The splash screen of Home Assistant would still catch the pointer.
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    return card;
}

export async function waitForHass(page: Page): Promise<void> {
    await page.waitForFunction(() => {
        const home = document.querySelector("home-assistant") as unknown as { hass?: Hass } | null;
        return Boolean(home?.hass?.states && home.hass.entities);
    });
}

export async function saveDashboard(page: Page, withCard: boolean): Promise<void> {
    await page.evaluate(async (add) => {
        const { hass } = document.querySelector("home-assistant") as unknown as { hass: Hass };
        const device = Object.values(hass.entities).find((e) => e.platform === "topping_ble");
        const cards = add
            ? [{ type: "custom:topping-ble-card", device_id: device?.device_id }]
            : [];
        await hass.callWS({
            type: "lovelace/config/save",
            url_path: "card-test",
            config: { views: [{ type: "sections", sections: [{ type: "grid", cards }] }] },
        });
    }, withCard);
}

/** The point of the slider for a level, on the page. */
export async function pointOf(slider: Locator, level: number): Promise<{ x: number; y: number }> {
    const box = await slider.boundingBox();
    if (!box) {
        throw new Error("The slider is not visible");
    }
    const thumb = 24;
    const share = (level + 99) / 79;
    return { x: box.x + thumb / 2 + share * (box.width - thumb), y: box.y + box.height / 2 };
}
