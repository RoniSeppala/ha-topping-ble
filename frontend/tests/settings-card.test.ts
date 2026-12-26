// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import type { BaseCard } from "../src/base-card";
import type { CardConfig } from "../src/types";
import {
    type Changes,
    DEVICE,
    type FakeHass,
    OTHER_DEVICE,
    SETTINGS_KEYS,
    choose,
    createHass,
    createSettingsHass,
    entityId,
    find,
    has,
    holdCalls,
    mount,
    settle,
    textOf,
    unavailable,
    update,
    useAll,
} from "./helpers";

const TYPE = "topping-control-settings-card";
const TABS = ["input", "output", "display", "advanced"];
const STANDBY: Changes = {
    ...unavailable(
        ...SETTINGS_KEYS,
        "select.filter_control",
        "select.headphone_gain_control",
        "select.theme_control",
        "select.brightness_type_control",
        "select.remote_a_key_function_control",
        "select.remote_b_key_function_control",
    ),
    "switch.power_control": { state: "off" },
    "binary_sensor.power": { state: "off" },
    "sensor.control_state": { state: "standby" },
};

async function open(hass: FakeHass, config: Partial<CardConfig> = {}): Promise<BaseCard> {
    const card = await mount(hass, { device_id: DEVICE, ...config }, TYPE);
    await draw(card);
    return card;
}

/**
 * Happy DOM selects a wrong option when lists are drawn for the first time. The browser
 * tests check the first drawing.
 */
async function draw(card: BaseCard): Promise<void> {
    await card.updateComplete;
    card.requestUpdate();
    await card.updateComplete;
}

/** The settings that a tab shows, by the class with the role. */
function shown(card: BaseCard): string[] {
    const parts = card.shadowRoot?.querySelectorAll("[role=tabpanel] :is(.setting, .choice-group)");
    return [...(parts ?? [])].map((part) => part.classList[1] ?? "");
}

function calls(hass: FakeHass): unknown[] {
    return hass.callService.mock.calls;
}

function selected(card: BaseCard): string {
    return find(card, "[role=tab][aria-selected=true]").id.replace("tab-", "");
}

async function press(card: BaseCard, key: string, more: object = {}): Promise<void> {
    find(card, "[role=tab][aria-selected=true]").dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more }),
    );
    await card.updateComplete;
}

function controls(card: BaseCard): (HTMLButtonElement | HTMLSelectElement)[] {
    return [
        ...(card.shadowRoot?.querySelectorAll<HTMLButtonElement | HTMLSelectElement>(
            "[role=tabpanel] :is(button, select, input)",
        ) ?? []),
    ];
}

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

describe("the settings card", () => {
    it("has the settings of the plan in four tabs, in this order", async () => {
        const card = await open(createSettingsHass());
        const found: Record<string, string[]> = {};
        for (const tab of TABS) {
            find(card, `#tab-${tab}`).click();
            await card.updateComplete;
            found[tab] = shown(card);
        }
        expect(found).toEqual({
            input: [
                "inputOptionControl",
                "enabledInputs",
                "usbModeControl",
                "bluetoothAudioControl",
                "aptxControl",
                "spdifControl",
            ],
            output: [
                "enabledOutputs",
                "filterControl",
                "gainControl",
                "balanceControl",
                "stepControl",
                "polarityControl",
                "modeControl",
            ],
            display: [
                "languageControl",
                "themeControl",
                "displayModeControl",
                "brightnessControl",
                "dimTimeoutControl",
                "dimTypeControl",
                "vuLevelControl",
                "vuDisplayControl",
            ],
            advanced: [
                "powerTriggerControl",
                "triggerOutControl",
                "volumeMemoryControl",
                "peqMemoryControl",
                "crossfeedMemoryControl",
                "remoteEnableControl",
                "knobControl",
                "knobDoubleControl",
                "remoteMuteControl",
                "buttonAFunction",
                "buttonBFunction",
                "enabledFilters",
                "enabledPeqSlots",
                "enabledCrossfeed",
            ],
        });
        expect(textOf(card, "[role=tablist]")).toBe("Input Output Display Advanced");
    });

    it("sends exactly the choice", async () => {
        const hass = createSettingsHass();
        const card = await open(hass);
        await choose(card, "usbModeControl", "UAC 1.0");
        find(card, ".aptxControl button").click();
        find(card, "#tab-output").click();
        await card.updateComplete;
        await choose(card, "polarityControl", "inverted");
        await choose(card, "balanceControl", "2.5");
        await settle(card);
        const target = (key: string) => ({ entity_id: entityId(key) });
        expect(calls(hass)).toEqual([
            ["select", "select_option", { option: "UAC 1.0" }, target("select.usb_mode_control")],
            ["switch", "turn_off", {}, target("switch.aptx_enable_control")],
            ["select", "select_option", { option: "inverted" }, target("select.polarity_control")],
            ["number", "set_value", { value: 2.5 }, target("number.balance_control")],
        ]);
    });

    it("sends nothing by opening tabs, by the focus or for the present value", async () => {
        const hass = createSettingsHass();
        const card = await open(hass);
        for (const tab of [...TABS, ...TABS]) {
            find(card, `#tab-${tab}`).click();
            await draw(card);
            for (const control of controls(card)) {
                control.dispatchEvent(new Event("focus"));
                if (control instanceof HTMLSelectElement) {
                    for (const key of ["ArrowDown", "ArrowUp", "b"]) {
                        control.dispatchEvent(
                            new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
                        );
                    }
                    control.dispatchEvent(new Event("change", { bubbles: true }));
                }
                control.dispatchEvent(new Event("blur"));
            }
        }
        for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
            await press(card, key);
        }
        await settle(card);
        expect(calls(hass)).toEqual([]);
    });

    it("offers the balance in its own steps", async () => {
        const card = await open(createSettingsHass(), { tab: "output" });
        const list = find<HTMLSelectElement>(card, "#balanceControl");
        const values = [...list.options].map((option) => Number(option.value));
        expect(values).toHaveLength(39);
        expect([values[0], values[19], values[38]]).toEqual([-9.5, 0, 9.5]);
        expect(list.value).toBe("-1.5");
        expect(list.selectedOptions[0]?.textContent?.trim()).toMatch(/^−1.5\sdB$/);
        expect(list.options[38]?.textContent?.trim()).toMatch(/^\+9.5\sdB$/);
    });

    it.each([
        { min: -1e9, max: 1e9, step: 0.5 },
        { min: 0, max: 1, step: 0 },
        { min: "x", max: 1, step: 1 },
        { min: 5, max: -5, step: 1 },
    ])("offers no balance from the range %j", async (attributes) => {
        const hass = createSettingsHass({ "number.balance_control": { attributes } });
        const card = await open(hass, { tab: "output" });
        expect(find<HTMLSelectElement>(card, "#balanceControl").disabled).toBe(true);
    });

    it("warns about high gain by its colour", async () => {
        const card = await open(createSettingsHass(), { tab: "output" });
        expect(has(card, ".segments.gain.high")).toBe(false);
        await update(card, { "select.headphone_gain_control": { state: "High" } });
        expect(has(card, ".segments.gain.high")).toBe(true);
    });

    it("sends the whole list of enabled choices, and keeps the one in use", async () => {
        const hass = createSettingsHass();
        const card = await open(hass);
        const [usb, opt] = card.shadowRoot?.querySelectorAll<HTMLButtonElement>(
            ".enabledInputs button",
        ) as unknown as HTMLButtonElement[];
        expect(usb?.disabled).toBe(true);
        opt?.click();
        await settle(card);
        expect(calls(hass)).toEqual([
            [
                "topping_control",
                "set_enabled_choices",
                { choices: ["USB", "COAX"] },
                { entity_id: entityId("sensor.enabled_inputs") },
            ],
        ]);
    });

    it("shows a refusal, and the reported value again", async () => {
        const hass = createSettingsHass();
        hass.callService.mockRejectedValue(new Error("Invented refusal"));
        const card = await open(hass);
        await choose(card, "usbModeControl", "UAC 1.0");
        await settle(card);
        expect(textOf(card, ".editor-status")).toMatch(/: Invented refusal$/);
        expect(find<HTMLSelectElement>(card, "#usbModeControl").value).toBe("UAC 2.0");
        hass.callService.mockResolvedValue(undefined);
        await choose(card, "usbModeControl", "UAC 1.0");
        await settle(card);
        expect(textOf(card, ".editor-status")).toBe("");
        hass.callService.mockRejectedValue({});
        card.shadowRoot?.querySelectorAll<HTMLButtonElement>(".enabledInputs button")[1]?.click();
        await settle(card);
        expect(textOf(card, ".editor-status")).not.toBe("");
        find(card, "#tab-output").click();
        await card.updateComplete;
        expect(textOf(card, ".editor-status")).toBe("");
    });

    it("sends a balance that is taken back while another one is on its way", async () => {
        const hass = createSettingsHass();
        const pending = holdCalls(hass);
        const card = await open(hass, { tab: "output" });
        await choose(card, "balanceControl", "9.5");
        await choose(card, "balanceControl", "-1.5");
        expect(calls(hass).map((call) => (call as unknown[])[2])).toEqual([
            { value: 9.5 },
            { value: -1.5 },
        ]);
        pending.forEach((call) => call.resolve());
        await settle(card);
        await choose(card, "balanceControl", "-1.5");
        expect(calls(hass)).toHaveLength(2);
    });

    it("compares the balance as a number", async () => {
        const hass = createSettingsHass({ "number.balance_control": { state: "-3.0" } });
        const card = await open(hass, { tab: "output" });
        const list = find<HTMLSelectElement>(card, "#balanceControl");
        expect(list.value).toBe("-3");
        await choose(card, "balanceControl", "-3");
        expect(calls(hass)).toEqual([]);
        await choose(card, "balanceControl", "0");
        expect(calls(hass)).toHaveLength(1);
    });

    it("shows a late refusal only in the tab of its setting", async () => {
        const hass = createSettingsHass();
        const pending = holdCalls(hass);
        const card = await open(hass);
        await choose(card, "usbModeControl", "UAC 1.0");
        find(card, "#tab-output").click();
        pending[0]?.reject(new Error("Late refusal"));
        await settle(card);
        expect(textOf(card, ".editor-status")).toBe("");
        find(card, "#tab-input").click();
        await card.updateComplete;
        expect(textOf(card, ".editor-status")).toContain("Late refusal");
        // A change elsewhere makes it outdated.
        await update(card, { "select.usb_mode_control": { state: "UAC 1.0" } });
        expect(textOf(card, ".editor-status")).toBe("");
    });

    it("does not lose a refusal when the entity stops showing the refused value", async () => {
        const hass = createSettingsHass();
        const pending = holdCalls(hass);
        const card = await open(hass);
        await choose(card, "usbModeControl", "UAC 1.0");
        const attributes = (pending: boolean) => ({ pending });
        await update(card, {
            "select.usb_mode_control": { state: "UAC 1.0", attributes: attributes(true) },
        });
        pending[0]?.reject(new Error("Not confirmed"));
        await settle(card);
        await update(card, {
            "select.usb_mode_control": { state: "UAC 2.0", attributes: attributes(false) },
        });
        expect(textOf(card, ".editor-status")).toContain("Not confirmed");
    });

    it("does not show the refusal of another device", async () => {
        const hass = createSettingsHass({}, {});
        const pending = holdCalls(hass);
        const card = await open(hass);
        await choose(card, "usbModeControl", "UAC 1.0");
        card.setConfig({ type: `custom:${TYPE}`, device_id: OTHER_DEVICE });
        await card.updateComplete;
        pending[0]?.reject(new Error("Late refusal"));
        await settle(card);
        expect(textOf(card, ".editor-status")).toBe("");
    });

    it("explains a missing setting also after a refusal", async () => {
        const hass = createSettingsHass();
        hass.callService.mockRejectedValue(new Error("Busy"));
        const card = await open(hass);
        await choose(card, "usbModeControl", "UAC 1.0");
        await settle(card);
        await update(card, unavailable("select.spdif_select_control"));
        const parts = card.shadowRoot?.querySelectorAll(".editor-status p");
        expect(parts).toHaveLength(2);
    });

    it("does not call a device unreachable whose settings are known", async () => {
        const gone = { "sensor.control_state": null, "switch.power_control": null };
        const card = await open(createSettingsHass(gone));
        expect(textOf(card, ".notice")).toBe("");
        const lost = await open(createSettingsHass({ ...STANDBY, ...gone }));
        expect(textOf(lost, ".notice")).toContain("cannot be reached");
    });

    it("explains why nothing can be changed, and sends nothing", async () => {
        for (const tab of TABS) {
            const hass = createSettingsHass(STANDBY);
            const card = await open(hass, { tab });
            expect(textOf(card, ".notice")).toContain("standby");
            expect(textOf(card, ".editor-status")).toBe("");
            expect(controls(card).filter((control) => !control.disabled)).toEqual([]);
            await useAll(card);
            expect(calls(hass)).toEqual([]);
            card.remove();
        }
    });

    it("offers nothing without a connection", async () => {
        for (const tab of TABS) {
            const hass = createSettingsHass();
            const card = await open(hass, { tab });
            card.hass = { ...hass, connected: false };
            await card.updateComplete;
            expect(controls(card).filter((control) => !control.disabled)).toEqual([]);
            expect(textOf(card, ".notice")).not.toBe("");
            card.remove();
        }
    });

    it("explains a single setting that is not available", async () => {
        const card = await open(createSettingsHass(unavailable("select.usb_mode_control")));
        expect(find<HTMLSelectElement>(card, "#usbModeControl").disabled).toBe(true);
        expect(find<HTMLSelectElement>(card, "#spdifControl").disabled).toBe(false);
        expect(textOf(card, ".editor-status")).not.toBe("");
    });

    it("leaves out what the user disabled, and a tab without anything", async () => {
        const gone = [
            "select.input_option_control",
            "sensor.enabled_inputs",
            "select.usb_mode_control",
            "select.audio_bt_enable_control",
            "switch.aptx_enable_control",
            "select.spdif_select_control",
            "select.polarity_control",
        ];
        const hass = createSettingsHass(Object.fromEntries(gone.map((key) => [key, null])));
        const card = await open(hass, { tab: "input" });
        expect(has(card, "#tab-input")).toBe(false);
        expect(selected(card)).toBe("output");
        expect(shown(card)).not.toContain("polarityControl");
        const old = await open(createHass());
        expect(has(old, "[role=tablist]")).toBe(false);
    });

    it("does not show the dangerous actions", async () => {
        const card = await open(createSettingsHass());
        for (const tab of TABS) {
            find(card, `#tab-${tab}`).click();
            await card.updateComplete;
            expect(textOf(card, "[role=tabpanel]")).not.toMatch(/firmware|\breset|pairing|protection/i);
        }
    });

    it("does not use the list of one setting for another one", async () => {
        const card = await open(createSettingsHass());
        const list = find(card, "#inputOptionControl");
        find(card, "#tab-advanced").click();
        await card.updateComplete;
        expect(find(card, "#powerTriggerControl")).not.toBe(list);
        expect(list.isConnected).toBe(false);
    });

    describe("tabs", () => {
        it("follow the ARIA pattern with one stop", async () => {
            const card = await open(createSettingsHass(), { tab: "display" });
            const tabs = [...(card.shadowRoot?.querySelectorAll("[role=tab]") ?? [])];
            expect(tabs.map((tab) => tab.getAttribute("tabindex"))).toEqual(["-1", "-1", "0", "-1"]);
            const panel = find(card, "[role=tabpanel]");
            expect(panel.getAttribute("aria-labelledby")).toBe("tab-display");
            expect(tabs.every((tab) => tab.getAttribute("aria-controls") === panel.id)).toBe(true);
        });

        it.each([
            ["ltr", ["ArrowRight", "output"], ["ArrowLeft", "input"], ["ArrowLeft", "advanced"]],
            ["rtl", ["ArrowLeft", "output"], ["ArrowRight", "input"], ["ArrowRight", "advanced"]],
        ] as const)("move with the arrow keys, %s", async (direction, ...steps) => {
            const card = await open(createSettingsHass());
            find(card, "[role=tablist]").style.direction = direction;
            for (const [key, tab] of steps as readonly (readonly [string, string])[]) {
                await press(card, key);
                expect(selected(card)).toBe(tab);
                expect(card.shadowRoot?.activeElement?.id).toBe(`tab-${tab}`);
            }
            await press(card, "Home");
            expect(selected(card)).toBe("input");
            await press(card, "End");
            expect(selected(card)).toBe("advanced");
            await press(card, "ArrowLeft", { altKey: true });
            expect(selected(card)).toBe("advanced");
        });

        it("open with the one of the configuration", async () => {
            const hass = createSettingsHass({}, {});
            const card = await open(hass, { tab: "advanced" });
            expect(selected(card)).toBe("advanced");
            find(card, "#tab-input").click();
            card.setConfig({
                type: `custom:${TYPE}`,
                device_id: DEVICE,
                tab: "advanced",
                name: "New",
            });
            await card.updateComplete;
            expect(selected(card)).toBe("input");
            card.setConfig({ type: `custom:${TYPE}`, device_id: OTHER_DEVICE, tab: "advanced" });
            await card.updateComplete;
            expect(selected(card)).toBe("advanced");
        });

        it.each(["Input", "", 1, null, "toString"])("reject the option %j", (tab) => {
            const card = document.createElement(TYPE) as BaseCard;
            expect(() => card.setConfig({ type: `custom:${TYPE}`, tab })).toThrow("input, output");
        });
    });

    it("calls the settings what Home Assistant calls them", async () => {
        const hass = createSettingsHass();
        const id = entityId("select.usb_mode_control");
        const label = () => textOf(card, ".usbModeControl .panel-label");
        hass.entities[id] = { ...hass.entities[id]!, name: "My USB" };
        hass.config = { language: "en-GB" };
        hass.localize = (key) =>
            key === "component.topping_control.entity.select.usb_mode_control.name" ? "USB-tila" : "";
        const card = await open(hass);
        expect(label()).toBe("My USB");
        card.hass = { ...hass, config: { language: "en" }, entities: { ...hass.entities } };
        await card.updateComplete;
        expect(label()).toBe("My USB");
        // The registry has the names in the language of the server.
        card.hass = { ...hass, config: { language: "fi" }, entities: { ...hass.entities } };
        await card.updateComplete;
        expect(label()).toBe("USB-tila");
        expect(find(card, "#usbModeControl").getAttribute("aria-label")).toBe("USB-tila");
    });
});

describe("a review of the settings card", () => {
    it("shows a refusal in the language of the user", async () => {
        const hass = createSettingsHass();
        hass.loadBackendTranslation = vi.fn(() => Promise.resolve(() => "Abgelehnt"));
        hass.callService.mockRejectedValue({
            code: "home_assistant_error",
            message: "Refused",
            translation_domain: "topping_control",
            translation_key: "setting_under_mute",
        });
        const card = await open(hass);
        await choose(card, "usbModeControl", "UAC 1.0");
        await settle(card);
        expect(textOf(card, ".editor-status")).toMatch(/: Abgelehnt$/);
    });

    it("keeps a choice that is on its way when something else in the home changes", async () => {
        const hass = createSettingsHass();
        holdCalls(hass);
        const card = await open(hass);
        const press = async (name: string) => {
            const buttons = card.shadowRoot?.querySelectorAll<HTMLButtonElement>(".enabledInputs button");
            [...(buttons ?? [])].find((button) => button.textContent?.trim() === name)?.click();
            await card.updateComplete;
        };
        await press("OPT");
        card.hass = { ...hass, entities: { ...hass.entities } };
        await card.updateComplete;
        await press("COAX");
        expect(hass.callService.mock.calls.map((call) => call[2])).toEqual([
            { choices: ["USB", "COAX"] },
            { choices: ["USB"] },
        ]);
    });
});
