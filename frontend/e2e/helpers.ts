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
    "sensor.output_mode": ["preamp"],
    "sensor.control_state": ["available"],
};

const FILTERS = [
    { enabled: true, type: "low_shelf", frequency: 105, gain: 5.5, q: 0.7 },
    { enabled: true, type: "peaking", frequency: 230, gain: -3.8, q: 0.9 },
    { enabled: true, type: "peaking", frequency: 3200, gain: -4.5, q: 2.2 },
    { enabled: true, type: "high_shelf", frequency: 9000, gain: 3, q: 0.7 },
    ...Array.from({ length: 6 }, () => ({
        enabled: false,
        type: "peaking",
        frequency: 1000,
        gain: 0,
        q: 1,
    })),
].map((filter, i) => ({ filter: i + 1, ...filter }));
export const CHANNEL = { preamp: { enabled: true, gain: -4 }, filters: FILTERS };
/** The same filters with another preamp, so that both channels differ. */
export const QUIETER = { ...CHANNEL, preamp: { enabled: true, gain: -7 } };
const FILTER_OPTIONS = ["f_1", "f_2", "f_3", "f_4"];
const FUNCTIONS = ["input_select", "output_select", "mute", "previous_track"];
const SLOTS = ["EQ1", "EQ2", "EQ3", "EQ4", "EQ5", "EQ6", "EQ7"];

/** The states that only some of the cards use. */
export const SOUND: typeof AWAKE = {
    "sensor.sampling_rate": ["96"],
    "sensor.headphone_gain": ["low"],
    "sensor.peq_boost": [
        "4.5",
        {
            slot: "EQ2",
            left: CHANNEL,
            right: CHANNEL,
            names: { EQ1: "Timeless II", EQ2: "Bright" },
            channels: "together",
            profiles: 7,
            limits: {
                gain: { min: -12, max: 12, step: 0.1 },
                frequency: { min: 20, max: 20000, step: 1 },
                q: { min: 0.1, max: 15, step: 0.01 },
                types: ["peaking", "low_pass", "high_pass", "low_shelf", "high_shelf"],
                maximum_boost: 6,
                profiles: 10,
                name_length: 14,
            },
        },
    ],
    "switch.peq_control": ["on"],
    "select.peq_index_control": ["EQ2", { options: SLOTS }],
    "select.headphone_gain_control": ["low", { options: ["low", "high"] }],
    "select.filter_control": [FILTER_OPTIONS[2] as string, { options: FILTER_OPTIONS }],
    "select.crossfeed_type_control": [
        "s_presets",
        { options: ["off", "c_presets", "s_presets"] },
    ],
    "select.convolution_control": ["unavailable", { options: ["c1", "c2"] }],
    "select.simple_control": ["s2", { options: ["s1", "s2", "s3", "s4"] }],
    "select.brightness_type_control": ["medium", { options: ["low", "medium", "high"] }],
    "select.theme_control": ["aurora", { options: ["aurora", "blue"] }],
    "button.button_a": ["unknown"],
    "button.button_b": ["unknown"],
    "button.scene_c1": ["unknown"],
    "button.scene_c2": ["unknown"],
    "select.remote_a_key_function_control": ["input_select", { options: FUNCTIONS }],
    "select.remote_b_key_function_control": ["previous_track", { options: FUNCTIONS }],
    "sensor.enabled_inputs": enabled(["USB", "OPT", "COAX"], ["USB", "OPT", "COAX", "BT"]),
    "sensor.enabled_outputs": enabled(
        ["HPA SE", "HPA BAL", "LO SE"],
        ["ALL", "HPA ALL", "LO ALL", "HPA SE", "HPA BAL", "LO SE", "LO BAL"],
    ),
    "sensor.enabled_filters": enabled(
        ["F-1", "F-3"],
        ["F-1", "F-2", "F-3", "F-4", "F-5", "F-6", "F-7", "F-8"],
    ),
    "sensor.enabled_peq_slots": enabled(
        ["EQ1", "EQ2", "EQ3"],
        [...SLOTS, "EQ8", "EQ9", "EQ10"],
    ),
    "sensor.enabled_crossfeed_presets": enabled(
        ["C1", "S1", "S2"],
        ["C1", "C2", "S1", "S2", "S3", "S4"],
    ),
};

const KNOB = ["input_select", "output_select", "home", "brightness", "mute"];
const MEMORY = ["follow_input", "follow_output", "disabled"];

/** The states that only the settings card uses. */
export const SETTINGS: typeof AWAKE = {
    "select.input_option_control": ["auto_detect", { options: ["auto_detect", "manual_selection"] }],
    "select.usb_mode_control": ["UAC 2.0", { options: ["UAC 1.0", "UAC 2.0"] }],
    "select.audio_bt_enable_control": ["on", { options: ["off", "on", "bluetooth_input_only"] }],
    "switch.aptx_enable_control": ["on"],
    "select.spdif_select_control": ["1", { options: ["1", "2"] }],
    "number.balance_control": ["-1.5", { min: -9.5, max: 9.5, step: 0.5, unit_of_measurement: "dB" }],
    "select.step_control": ["0.5 dB", { options: ["0.5 dB", "1 dB"] }],
    "select.polarity_control": ["normal", { options: ["normal", "inverted"] }],
    "select.mode_control": ["preamp", { options: ["preamp", "dac"] }],
    "select.language_control": ["english", { options: ["english", "japanese"] }],
    "select.display_mode_control": ["vu", { options: ["normal", "vu", "fft"] }],
    "select.dim_screen_timeout_control": ["30_seconds", { options: ["never", "30_seconds"] }],
    "select.dim_screen_type_control": [
        "completely_off",
        { options: ["show_input_only", "completely_off"] },
    ],
    "select.vu_meter_level_control": ["+4dBu", { options: ["+4dBu", "+10dBu"] }],
    "select.vu_display_mode_control": [
        "normal_page",
        { options: ["all_on", "normal_page", "fft_page", "all_off"] },
    ],
    "select.power_trigger_control": ["12v", { options: ["signal", "12v", "off"] }],
    "select.trigger_out_control": ["follow_line_out", { options: ["follow_power", "follow_line_out"] }],
    "select.volume_memory_mode_control": ["follow_output", { options: MEMORY }],
    "select.peq_memory_mode_control": ["disabled", { options: MEMORY }],
    "select.crossfeed_memory_mode_control": ["disabled", { options: MEMORY }],
    "switch.remote_enable_control": ["on"],
    "select.multifunction_key_control": ["home", { options: KNOB }],
    "select.multifunction_double_key_control": ["mute", { options: KNOB }],
    "select.remote_mute_control": ["device_mute", { options: ["device_mute", "input_based"] }],
};

function enabled(on: string[], choices: string[]): [string, Record<string, unknown>] {
    return [on.join(", "), { enabled: on, choices }];
}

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
                .filter((entity) => entity.platform === "topping_control")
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

const FREQUENCIES = Array.from({ length: 30 }, (_, i) => Math.round(39 * 1.24 ** i));
/** An invented signal. */
const LEVEL = {
    state: "running",
    left: -18,
    right: -21,
    bands: FREQUENCIES.map((_, i) => Math.round(-24 - Math.abs(i - 8) * 1.2 - (i % 3) * 3)),
    frequencies: FREQUENCIES,
};

const PEQ_ACTIONS = /^(set_peq_(filter|preamp)|(add|rename|export)_peq_profile)$/;

/** What the page asked for, when the integration can change filters. */
export interface FakeEditor {
    /** The actions of the editor and of the PEQ profiles. */
    calls: { service: string; data: Record<string, unknown> }[];
    /** How many subscriptions to the input level are open. */
    open: Set<number>;
    /** Whether an action is answered with an error. */
    refuse: boolean;
    /** The error of the next actions, instead of the one of `refuse`. */
    error: { code: string; message: string; translation_key?: string } | undefined;
    /** What an action returns, for each entity. */
    response: Record<string, unknown> | undefined;
    /** Whether the integration is too old to know the command for the input level. */
    isOld: boolean;
}

/**
 * Answer the actions of the editor and of the PEQ profiles, and the subscription to the input level, and leave
 * everything else to Home Assistant. Call it before the page opens.
 */
export async function fakeEditor(page: Page): Promise<FakeEditor> {
    const fake: FakeEditor = {
        calls: [],
        open: new Set(),
        refuse: false,
        error: undefined,
        response: undefined,
        isOld: false,
    };
    await page.routeWebSocket(/\/api\/websocket/, (socket) => {
        const server = socket.connectToServer();
        const reply = (message: object) => socket.send(JSON.stringify(message));
        socket.onMessage((data) => {
            const messages = [JSON.parse(String(data))].flat();
            const others = messages.filter((message) => {
                const { id, type, service, service_data, subscription } = message;
                if (type === "topping_control/subscribe_input_level" && fake.isOld) {
                    const error = { code: "unknown_command", message: "Unknown command." };
                    reply({ id, type: "result", success: false, error });
                    return false;
                }
                if (type === "topping_control/subscribe_input_level") {
                    fake.open.add(id);
                    reply({ id, type: "result", success: true, result: null });
                    reply({ id, type: "event", event: { state: "waiting", reason: null } });
                    reply({ id, type: "event", event: LEVEL });
                    return false;
                }
                if (type === "unsubscribe_events" && fake.open.delete(subscription)) {
                    reply({ id, type: "result", success: true, result: null });
                    return false;
                }
                if (type === "call_service" && PEQ_ACTIONS.test(service)) {
                    fake.calls.push({ service, data: service_data });
                    const refusal = { code: "home_assistant_error", message: "Invented refusal" };
                    const error = fake.error ?? (fake.refuse ? refusal : undefined);
                    const result = {
                        context: {},
                        ...(message.return_response && { response: fake.response }),
                    };
                    reply(
                        error
                            ? { id, type: "result", success: false, error }
                            : { id, type: "result", success: true, result },
                    );
                    return false;
                }
                return true;
            });
            if (others.length > 0) {
                server.send(JSON.stringify(others.length === 1 ? others[0] : others));
            }
        });
    });
    return fake;
}

/** The sensor that the actions for the PEQ profiles have as their target. */
export async function findPeqEntity(card: Locator): Promise<string> {
    return card.evaluate((element) => {
        const { hass } = element as unknown as { hass: Hass };
        const found = Object.values(hass.entities).find(
            (entity) =>
                entity.platform === "topping_control" && entity.translation_key === "peq_boost",
        );
        if (!found) {
            throw new Error("The sensor does not exist");
        }
        return found.entity_id;
    });
}

export async function setVolume(page: Page, level: string): Promise<void> {
    const [, attributes] = AWAKE["number.volume_control"] as [string, Record<string, unknown>];
    await setStates(page, { "number.volume_control": [level, attributes] });
}

const SMALL = "topping-control-small-card";

/**
 * Open a dashboard with the card, for the only device there is. Without a type, it is the
 * small card, and only the states that every card needs have a value.
 */
export async function openCard(
    page: Page,
    type?: string,
    options: object = {},
): Promise<Locator> {
    await page.goto("/profile");
    await waitForHass(page);
    await setStates(page, {
        ...AWAKE,
        ...(type !== undefined && SOUND),
        ...(type === "topping-control-settings-card" && SETTINGS),
    });
    await saveDashboard(page, [{ type: `custom:${type ?? SMALL}`, ...options }]);
    await page.goto("/card-test/0");
    await waitForHass(page);
    const card = page.locator(type ?? SMALL);
    // The extra cards show no volume.
    await expect(
        card.locator(".level, .curve.large, .input-level, .tabs, .keys").first(),
    ).toBeVisible();
    await expect(card.locator(".level:not(:text-is('−40.0 dB'))")).toHaveCount(0);
    // The splash screen of Home Assistant would still catch the pointer.
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    return card;
}

/** Change the language of the user, as the profile page does. */
export async function changeLanguage(page: Page, language: string): Promise<void> {
    await page.evaluate(async (language) => {
        const { hass } = document.querySelector("home-assistant") as unknown as { hass: Hass };
        await hass.callWS({
            type: "frontend/set_user_data",
            key: "language",
            value: { language, number_format: "language", time_format: "language" },
        });
    }, language);
}

/** Every language that the interface of Home Assistant offers. */
export async function listLanguages(page: Page): Promise<string[]> {
    const languages = await page.evaluate(() => {
        const { hass } = document.querySelector("home-assistant") as unknown as {
            hass: { translationMetadata: { translations: Record<string, unknown> } };
        };
        return Object.keys(hass.translationMetadata.translations);
    });
    expect(languages.length).toBeGreaterThan(60);
    return languages;
}

/**
 * Switch only this page, and wait until both sources of texts have arrived. Only a small or a
 * wide card on the page tells about the texts of the cards.
 */
export async function showLanguage(page: Page, language: string): Promise<void> {
    await page.evaluate(async (language) => {
        interface Hass {
            language: string;
            localize(key: string): string;
            callWS(message: object): Promise<{ resources: Record<string, string> }>;
        }
        const home = document.querySelector("home-assistant") as unknown as {
            hass: Hass;
            _selectLanguage(language: string, save: boolean): void;
        };
        home._selectLanguage(language, false);
        const { resources } = await home.hass.callWS({
            type: "frontend/get_translations",
            language,
            category: "entity",
            integration: ["topping_control"],
        });
        const key = "component.topping_control.entity.select.filter_control.state.f_3";
        const file = await (await fetch(`/topping_control/translations/${language}.json`)).json();
        const card = findCard(document);
        const until = Date.now() + 10_000;
        const ready = () =>
            home.hass.language === language &&
            home.hass.localize(key) === resources[key] &&
            (!card ||
                card.shadowRoot?.querySelector(".volume, .dial")?.getAttribute("aria-label") ===
                    file.volume);
        while (!ready()) {
            if (Date.now() > until) {
                const { hass } = home;
                throw new Error(
                    `The texts of ${language} did not arrive: ${hass.language}, ${hass.localize(key)}`,
                );
            }
            if (home.hass.language !== language) {
                // On a new page, the stored language of the user can arrive after the switch.
                home._selectLanguage(language, false);
            }
            await new Promise((resolve) => setTimeout(resolve, 10));
        }

        function findCard(root: ParentNode): Element | undefined {
            for (const element of root.querySelectorAll("*")) {
                const found =
                    /^topping-control-(small|wide)-card$/.test(element.localName)
                        ? element
                        : element.shadowRoot && findCard(element.shadowRoot);
                if (found) {
                    return found;
                }
            }
            return undefined;
        }
    }, language);
}

export async function waitForHass(page: Page): Promise<void> {
    await page.waitForFunction(() => {
        const home = document.querySelector("home-assistant") as unknown as { hass?: Hass } | null;
        return Boolean(home?.hass?.states && home.hass.entities);
    });
}

/** Save the cards in one section, or a single one that gets the whole page. */
export async function saveDashboard(
    page: Page,
    wanted: object[],
    view: "sections" | "panel" = "sections",
): Promise<void> {
    await page.evaluate(async ([wanted, view]) => {
        const { hass } = document.querySelector("home-assistant") as unknown as { hass: Hass };
        const device = Object.values(hass.entities).find((e) => e.platform === "topping_control");
        const cards = wanted.map((card) => ({ device_id: device?.device_id, ...card }));
        await hass.callWS({
            type: "lovelace/config/save",
            url_path: "card-test",
            config: {
                views: [
                    view === "panel"
                        ? { type: "panel", cards }
                        : { type: "sections", sections: [{ type: "grid", cards }] },
                ],
            },
        });
    }, [wanted, view] as const);
}

/** The point of the slider for a level, on the page. */
export async function pointOf(slider: Locator, level: number): Promise<{ x: number; y: number }> {
    const box = await slider.boundingBox();
    if (!box) {
        throw new Error("The slider is not visible");
    }
    const thumb = 22;
    const share = (level + 99) / 79;
    return { x: box.x + thumb / 2 + share * (box.width - thumb), y: box.y + box.height / 2 };
}

/**
 * Fill a field in a dialog. While a dialog opens, it takes the focus once more, and
 * the text can miss the field. Only that is repeated, not what the text should cause.
 */
export async function typeInto(field: Locator, value: string): Promise<void> {
    await expect(async () => {
        await field.fill(value);
        await expect(field).toHaveValue(value, { timeout: 500 });
    }).toPass({ timeout: 10_000 });
}
