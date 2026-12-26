// @vitest-environment happy-dom
/** The parts of the cards. The rules of the volume that they share are in card.test.ts. */
import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import type { BaseCard } from "../src/base-card";
import type { CardConfig, ConfigForm, HassEntity } from "../src/types";
import {
    CHANNEL,
    CONTROLS,
    type Changes,
    DEVICE,
    type FakeHass,
    OPENS_EDITOR,
    OTHER_DEVICE,
    SOUND_KEYS,
    choose,
    createFullHass,
    createHass,
    drag,
    entityId,
    find,
    fire,
    has,
    holdCalls,
    mount,
    sentLevels,
    settle,
    textOf,
    unavailable,
    update,
    usable,
    useAll,
    valueOf,
} from "./helpers";

const SMALL = "topping-control-small-card";
const DIAL = "topping-control-dial-card";
const MEDIUM = "topping-control-medium-card";
const LARGE = "topping-control-large-card";
const WIDE = "topping-control-wide-card";
const PEQ = "topping-control-peq-card";
const LEVEL = "topping-control-level-card";
const SETTINGS = "topping-control-settings-card";
const BUTTONS = "topping-control-buttons-card";
/** The cards that control the device on their own. */
const GENERAL = [SMALL, DIAL, MEDIUM, LARGE, WIDE];
/** The cards that belong next to another one. */
const ADD_ONS = [PEQ, LEVEL, SETTINGS, BUTTONS];
/** What only some cards have besides the lists for the input and output. */
const OTHER_LISTS = "select:not(#input, #output)";
const VOLUME = "number.volume_control";
const SOUND_CONTROLS = SOUND_KEYS.filter((key) => /^button\.|_control$/.test(key));

function open(hass: FakeHass, type: string, config: Partial<CardConfig> = {}): Promise<BaseCard> {
    return mount(hass, { device_id: DEVICE, ...config }, type);
}

function all(card: BaseCard, selector: string): HTMLElement[] {
    return [...(card.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? [])];
}

function labels(card: BaseCard, selector: string): string[] {
    return all(card, selector).map((item) => (item.textContent ?? "").trim());
}

function pressed(card: BaseCard, selector: string): string[] {
    return labels(card, `${selector}[aria-pressed="true"]`);
}

function button(card: BaseCard, selector: string, label: string): HTMLButtonElement {
    const found = all(card, selector).find((item) => item.textContent?.trim() === label);
    if (!found) {
        throw new Error(`${selector} has no ${label}`);
    }
    return found as HTMLButtonElement;
}

type Route = "input" | "output";

/** The names of an input or output, which some cards have as buttons and others as a list. */
function routes(card: BaseCard, route: Route): string[] {
    return labels(card, `.${route} :is(button, option)`);
}

function activeRoutes(card: BaseCard, route: Route): string[] {
    const list = card.shadowRoot?.querySelector<HTMLSelectElement>(`#${route}`);
    return list
        ? [...list.selectedOptions].map((option) => option.textContent?.trim() ?? "")
        : pressed(card, `.${route} button`);
}

async function chooseRoute(card: BaseCard, route: Route, option: string): Promise<void> {
    if (has(card, `#${route}`)) {
        await choose(card, route, option);
    } else {
        button(card, `.${route} button`, option).click();
    }
}

/** The calls as "domain.service", target key and data. */
function calls(hass: FakeHass): unknown[] {
    const keys = [...CONTROLS, ...SOUND_KEYS];
    return hass.callService.mock.calls.map(([domain, service, data, target]) => [
        `${domain}.${service}`,
        keys.find((key) => entityId(key) === target.entity_id),
        data,
    ]);
}

function selected(key: string, option: string): unknown[] {
    return ["select.select_option", key, { option: valueOf(key, option) }];
}

const STANDBY: Changes = {
    ...unavailable(...CONTROLS.slice(1), ...SOUND_CONTROLS),
    "switch.power_control": { state: "off" },
    "binary_sensor.power": { state: "off" },
    "sensor.control_state": { state: "standby" },
};

afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

describe.each(GENERAL)("%s", (type) => {
    it("shows the volume, input and output of an awake device", async () => {
        const card = await open(createFullHass(), type);
        expect(textOf(card, ".name")).toBe("TOPPING DX5 II");
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(routes(card, "input")).toEqual(["USB", "OPT", "COAX"]);
        expect(activeRoutes(card, "input")).toEqual(["USB"]);
        expect(routes(card, "output")).toEqual(["HPA SE", "HPA BAL"]);
        expect(activeRoutes(card, "output")).toEqual(["HPA BAL"]);
        expect(textOf(card, ".notice")).toBe("");
        expect(find(card, ".content").classList.contains("off")).toBe(false);
    });

    it("works without the entities for sound and enabled choices", async () => {
        const card = await open(createHass(), type);
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(routes(card, "output")).toEqual(["HPA SE", "HPA BAL"]);
        expect(has(card, `${OTHER_LISTS}, .chip, .curve, .panel, .actions`)).toBe(false);
    });

    it("leaves out controls that do not exist", async () => {
        const gone = Object.fromEntries(
            [...CONTROLS, ...SOUND_KEYS].map((key) => [key, null]),
        ) as Changes;
        const card = await open(createFullHass(gone), type);
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(has(card, `.muteControl, .powerControl, input, .slider, ${OTHER_LISTS}`)).toBe(false);
        expect(all(card, "button, select").every((item) => (item as HTMLButtonElement).disabled)).toBe(
            true,
        );
        expect(activeRoutes(card, "input")).toEqual(["USB"]);
    });

    it("shows a hint without a device", async () => {
        const card = await mount(createFullHass(), {}, type);
        expect(textOf(card, ".hint")).toContain("Select a TOPPING device");
        expect(has(card, "button")).toBe(false);
    });

    it("sends one action for power, mute, input and output", async () => {
        const hass = createFullHass();
        const card = await open(hass, type);
        find(card, ".powerControl").click();
        find(card, ".muteControl").click();
        await chooseRoute(card, "input", "OPT");
        await chooseRoute(card, "output", "HPA SE");
        // The present choice needs no action.
        await chooseRoute(card, "input", "USB");
        await settle(card);
        expect(calls(hass).slice(0, 4)).toEqual([
            ["switch.turn_off", "switch.power_control", {}],
            ["switch.turn_on", "switch.mute_control", {}],
            selected("select.input_control", "OPT"),
            selected("select.output_control", "HPA SE"),
        ]);
    });

    it("sends nothing for the present choice", async () => {
        const hass = createFullHass();
        const card = await open(hass, type);
        await chooseRoute(card, "input", "USB");
        await chooseRoute(card, "output", "HPA BAL");
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("offers only power in standby", async () => {
        const hass = createFullHass(STANDBY);
        const card = await open(hass, type);
        expect(find(card, ".content").classList.contains("off")).toBe(true);
        expect(textOf(card, ".status")).toBe("Standby");
        expect(textOf(card, ".notice")).toContain("The device is in standby");
        const usable = all(card, "button, input, select").filter(
            (item) => !(item as HTMLButtonElement).disabled && !item.matches(OPENS_EDITOR),
        );
        expect(usable).toEqual([find(card, ".powerControl")]);
        expect(has(card, "[role=slider]")).toBe(false);
        for (const item of all(card, "button")) {
            item.click();
        }
        expect(calls(hass)).toEqual([["switch.turn_on", "switch.power_control", {}]]);
    });

    it("shows a muted device with its volume, which cannot be changed", async () => {
        const hass = createFullHass({
            ...unavailable(VOLUME),
            "switch.mute_control": { state: "on" },
            "binary_sensor.mute": { state: "on" },
        });
        const card = await open(hass, type);
        expect(textOf(card, ".level")).toContain("Muted");
        expect(textOf(card, ".muted-level")).toBe("−35.5 dB");
        expect(has(card, "input, [role=slider]")).toBe(false);
        expect(find(card, ".muteControl").getAttribute("aria-pressed")).toBe("true");
        expect(textOf(card, ".notice")).toBe(
            "The volume cannot be changed while the device is muted.",
        );
        find(card, ".muteControl").click();
        expect(calls(hass)).toEqual([["switch.turn_off", "switch.mute_control", {}]]);
    });

    it("offers no controls without a connection to Home Assistant", async () => {
        const hass = createFullHass();
        hass.connected = true;
        const card = await open(hass, type);
        card.hass = { ...hass, connected: false };
        await card.updateComplete;
        expect(textOf(card, ".notice")).toContain("no connection to Home Assistant");
        for (const item of all(card, "button, input, select")) {
            expect((item as HTMLButtonElement).disabled).toBe(!item.matches(OPENS_EDITOR));
            item.click();
        }
        expect(has(card, "input, [role=slider]")).toBe(false);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("says why control is off", async () => {
        const card = await open(
            createFullHass({
                ...unavailable(...CONTROLS, ...SOUND_CONTROLS),
                "sensor.control_state": { state: "disabled" },
            }),
            type,
        );
        expect(textOf(card, ".notice")).toContain("turn on “Device control”");
        expect(activeRoutes(card, "output")).toEqual(["HPA BAL"]);
        // The device is on, although it cannot be controlled.
        expect(textOf(card, ".status")).not.toContain("Standby");
    });

    it("marks changes that are not confirmed", async () => {
        const card = await open(
            createFullHass({
                [VOLUME]: { attributes: { pending: true } },
                "select.input_control": { attributes: { pending: true } },
                "switch.mute_control": { attributes: { pending: true } },
            }),
            type,
        );
        const level = find(card, ".level");
        expect(level.getAttribute("aria-busy")).toBe("true");
        expect(level.title).toBe("Waiting for confirmation");
        if (has(card, "#input")) {
            expect(find(card, "#input").getAttribute("aria-busy")).toBe("true");
            expect(find(card, "#output").getAttribute("aria-busy")).toBe("false");
        } else {
            expect(button(card, ".input button", "USB").getAttribute("aria-busy")).toBe("true");
            expect(button(card, ".input button", "OPT").getAttribute("aria-busy")).toBe("false");
        }
        expect(find(card, ".muteControl").getAttribute("aria-busy")).toBe("true");
        await update(card, { [VOLUME]: { attributes: { pending: false } } });
        await update(card, { "switch.mute_control": { attributes: { pending: false } } });
        expect(level.getAttribute("aria-busy")).toBe("false");
        expect(level.title).toBe("");
    });

    it("shows all enabled outputs while they cannot be chosen", async () => {
        const card = await open(createFullHass(STANDBY), type);
        expect(routes(card, "input")).toEqual(["USB", "OPT", "COAX"]);
        expect(routes(card, "output")).toEqual(["HPA SE", "HPA BAL"]);
    });
});

describe.each([SMALL, MEDIUM])("slider of %s", (type) => {
    it("sends the volume once, on release, and never above the maximum", async () => {
        const hass = createFullHass({
            [VOLUME]: { state: "-45", attributes: { max: -20, effective_maximum_db: -40 } },
        });
        const card = await open(hass, type);
        expect(find<HTMLInputElement>(card, "input").max).toBe("-40");
        await drag(card, -50);
        await drag(card, -60);
        expect(textOf(card, ".level")).toBe("−60.0 dB");
        expect(hass.callService).not.toHaveBeenCalled();
        await fire(card, "input", "change");
        expect(sentLevels(hass)).toEqual([-60]);
    });

    it("cancels the drag if the maximum drops", async () => {
        const hass = createFullHass({ [VOLUME]: { state: "-60" } });
        const card = await open(hass, type);
        await drag(card, -30);
        await update(card, { [VOLUME]: { attributes: { max: -50, effective_maximum_db: -50 } } });
        expect(textOf(card, ".level")).toBe("−60.0 dB");
        await fire(card, "input", "change");
        expect(hass.callService).not.toHaveBeenCalled();
    });
});

describe("status", () => {
    it.each([
        [{}, "USB · 96 kHz"],
        [{ "sensor.sampling_rate": { state: "44.1" } }, "USB · 44.1 kHz"],
        [{ "sensor.sampling_rate": { state: "unknown" } }, "USB"],
        [{ "sensor.sampling_rate": null }, "USB"],
        [
            {
                "sensor.sampling_rate": null,
                "sensor.input": { state: "unknown" },
                "select.input_control": { state: "unknown" },
            },
            "On",
        ],
        [{ "binary_sensor.power": { state: "unavailable" }, "switch.power_control": { state: "unavailable" } }, "Not connected"],
    ] as [Changes, string][])("shows the input and sampling rate for %j", async (changes, expected) => {
        for (const type of GENERAL) {
            const card = await open(createFullHass(changes), type);
            expect(textOf(card, ".status").replace("\u00a0", " ")).toBe(expected);
        }
    });
});

describe("number format", () => {
    it.each(GENERAL)("of the profile is used by %s, also after a change", async (type) => {
        const hass = createFullHass({ "sensor.sampling_rate": { state: "44.1" } });
        hass.locale = { language: "en", number_format: "language" };
        const card = await open(hass, type);
        expect(textOf(card, ".level")).toBe("−35.5 dB");
        expect(textOf(card, ".status")).toContain("44.1");
        card.hass = { ...hass, locale: { language: "en", number_format: "decimal_comma" } };
        await card.updateComplete;
        expect(textOf(card, ".level")).toBe("−35,5 dB");
        expect(textOf(card, ".status")).toContain("44,1");
    });

    it("of the profile is used by the curve", async () => {
        const hass = createFullHass();
        hass.locale = { language: "en", number_format: "decimal_comma" };
        const card = await open(hass, MEDIUM);
        expect(find(card, ".curve svg").getAttribute("aria-label")).toContain("−2,0\u00a0dB");
    });
});

describe("the parts that every general card shares", () => {
    const pending = { attributes: { pending: true } };
    const states: [string, Changes][] = [
        ["awake", {}],
        ["in standby", { "switch.power_control": { state: "off" }, ...unavailable(VOLUME) }],
        ["muted", { "switch.mute_control": { state: "on" }, ...unavailable(VOLUME) }],
        ["unconfirmed", { "switch.power_control": pending, "switch.mute_control": pending }],
        ["without control", unavailable(...CONTROLS, ...SOUND_CONTROLS)],
        [
            "awake, with mute unknown",
            {
                "switch.mute_control": { state: "unknown" },
                "binary_sensor.mute": { state: "unknown" },
            },
        ],
    ];
    const PARTS = [".header", ".muteControl", ".notice"];

    it.each(states)("are the same while the device is %s", async (_name, changes) => {
        const parts = [];
        for (const type of GENERAL) {
            const card = await open(createFullHass(changes), type);
            // Lit marks its places in the page with comments, which differ by template.
            parts.push(PARTS.map((part) => find(card, part).outerHTML.replace(/<!--.*?-->/g, "")));
        }
        expect(parts[0]?.join("")).toContain("TOPPING DX5 II");
        for (const other of parts.slice(1)) {
            expect(other).toEqual(parts[0]);
        }
    });

    it.each(GENERAL)("show a requested mute in every place of the level: %s", async (type) => {
        // The volume stays available until the device has confirmed the mute.
        const hass = createFullHass({
            "switch.mute_control": { state: "on", attributes: { pending: true } },
        });
        const card = await open(hass, type);
        const shown = all(card, ".level, .fill > span").map((item) => item.textContent?.trim());
        expect(shown.length).toBeGreaterThan(0);
        for (const item of shown) {
            expect(item).toMatch(/^Muted/);
        }
    });

    it.each(GENERAL)("say that mute is unknown, also without its control: %s", async (type) => {
        const card = await open(
            createFullHass({
                "switch.mute_control": null,
                "binary_sensor.mute": { state: "unknown" },
            }),
            type,
        );
        expect(textOf(card, ".content")).toContain("Mute: Unknown");
        await update(card, { "binary_sensor.mute": { state: "off" } });
        expect(textOf(card, ".content")).not.toContain("Mute: Unknown");
    });

    it("does not call an unknown mute off", async () => {
        const card = await open(
            createFullHass({
                "switch.mute_control": { state: "unknown" },
                "binary_sensor.mute": { state: "unknown" },
            }),
            SMALL,
        );
        expect(find(card, ".muteControl").hasAttribute("aria-pressed")).toBe(false);
        expect(find(card, ".powerControl").getAttribute("aria-pressed")).toBe("true");
    });

    it.each(GENERAL)("show the output in use, also if it is not enabled: %s", async (type) => {
        const card = await open(
            createFullHass({
                "select.output_control": { state: "unknown" },
                "sensor.output": { state: "LO SE" },
            }),
            type,
        );
        // The simulated page selects the last option of a new list only when it is drawn again.
        card.requestUpdate();
        await card.updateComplete;
        const present = '.output [aria-pressed="true"], #output';
        const element = find(card, present);
        const label =
            element instanceof HTMLSelectElement ? element.selectedOptions[0] : element;
        expect(label?.textContent?.trim()).toBe("LO SE");
        expect((element as HTMLButtonElement).disabled).toBe(true);
    });

    it.each([...GENERAL, ...ADD_ONS])("offer no action without control: %s", async (type) => {
        const hass = createFullHass({
            ...unavailable(...CONTROLS, ...SOUND_CONTROLS),
            "sensor.control_state": { state: "no_connection" },
        });
        const card = await open(hass, type);
        if (type === SETTINGS) {
            // The tabs only show other settings.
            all(card, "[role=tab]").forEach((tab) => tab.remove());
        }
        expect(usable(card)).toEqual([]);
        await useAll(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });
});

describe("enabled choices", () => {
    it("offers only what the device offers", async () => {
        const card = await open(createFullHass(), LARGE);
        expect(labels(card, "#filterControl option")).toEqual([
            "F-1: Minimum Phase (Default)",
            "F-3: Linear Phase Fast Roll-Off",
        ]);
        expect(labels(card, "#peqSlotControl option")).toEqual(["EQ1", "EQ2"]);
        expect(labels(card, "#crossfeed option")).toEqual([
            "Off",
            "C1: Small Room",
            "S2: bs2b-Default",
        ]);
    });

    it("keeps the present choice, also if it is not enabled", async () => {
        const card = await open(
            createFullHass({
                "select.filter_control": { state: "F-2: Linear Phase Fast Roll-Off Apodizing" },
                "select.peq_index_control": { state: "EQ7" },
                "select.simple_control": { state: "S4: bs2b-JanMeier" },
            }),
            LARGE,
        );
        // happy-dom selects the wrong option in a new list. The browser tests check that.
        card.requestUpdate();
        await card.updateComplete;
        expect(labels(card, "#filterControl option")).toHaveLength(3);
        expect(find<HTMLSelectElement>(card, "#filterControl").value).toBe(
            valueOf("select.filter_control", "F-2: Linear Phase Fast Roll-Off Apodizing"),
        );
        expect(labels(card, "#peqSlotControl option")).toEqual(["EQ1", "EQ2", "EQ7"]);
        expect(find<HTMLSelectElement>(card, "#crossfeed").value).toBe("S4");
    });

    it.each([
        ["missing", null],
        ["unknown", { state: "unknown", attributes: { enabled: undefined } }],
        ["unavailable", { state: "unavailable" }],
        ["damaged", { attributes: { enabled: "F-1" } }],
        ["mixed", { attributes: { enabled: ["F-1", 2] } }],
    ])("offers everything if the sensor is %s", async (_name, change) => {
        const keys = SOUND_KEYS.filter((key) => key.startsWith("sensor.enabled_"));
        const card = await open(
            createFullHass(Object.fromEntries(keys.map((key) => [key, change]))),
            LARGE,
        );
        expect(labels(card, "#filterControl option")).toHaveLength(3);
        expect(labels(card, "#peqSlotControl option")).toHaveLength(7);
        expect(labels(card, "#crossfeed option")).toHaveLength(7);
    });
});

describe("choices on the device, on the settings card", () => {
    const group = (name: string) => `.choice-group.${name} button`;
    const TABS: Record<string, string> = { enabledInputs: "input", enabledOutputs: "output" };
    const openGroup = (hass: FakeHass, name = "enabledInputs") =>
        open(hass, SETTINGS, { tab: TABS[name] ?? "advanced" });

    it("shows every group with what is enabled", async () => {
        const inputs = await openGroup(createFullHass());
        expect(labels(inputs, group("enabledInputs"))).toEqual(["USB", "OPT", "COAX", "BT"]);
        expect(pressed(inputs, group("enabledInputs"))).toEqual(["USB", "OPT", "COAX"]);
        const outputs = await openGroup(createFullHass(), "enabledOutputs");
        expect(pressed(outputs, group("enabledOutputs"))).toEqual(["HPA SE", "HPA BAL"]);
        const card = await openGroup(createFullHass(), "enabledFilters");
        expect(labels(card, group("enabledPeqSlots"))).toContain("EQ10");
        expect(pressed(card, group("enabledFilters"))).toEqual(["F-1", "F-3"]);
        expect(pressed(card, group("enabledCrossfeed"))).toEqual(["C1", "S2"]);
    });

    it("says what they are for, only in the tabs that have them", async () => {
        const HINT = "Only the marked choices are offered on the other cards";
        for (const [tab, shown] of [["input", true], ["output", true], ["display", false], ["advanced", true]] as const) {
            const card = await open(createFullHass(), SETTINGS, { tab });
            expect(textOf(card, "[role=tabpanel]").includes(HINT)).toBe(shown);
        }
    });

    it.each([
        ["enabledInputs", "sensor.enabled_inputs", "BT", ["USB", "OPT", "COAX", "BT"]],
        ["enabledInputs", "sensor.enabled_inputs", "OPT", ["USB", "COAX"]],
        ["enabledOutputs", "sensor.enabled_outputs", "ALL", ["ALL", "HPA SE", "HPA BAL"]],
        ["enabledFilters", "sensor.enabled_filters", "F-2", ["F-1", "F-2", "F-3"]],
        ["enabledPeqSlots", "sensor.enabled_peq_slots", "EQ10", ["EQ1", "EQ2", "EQ10"]],
        ["enabledCrossfeed", "sensor.enabled_crossfeed_presets", "C1", ["S2"]],
    ])("sends the whole list of %s", async (name, key, choice, expected) => {
        const hass = createFullHass();
        const card = await openGroup(hass, name);
        button(card, group(name), choice).click();
        expect(calls(hass)).toEqual([
            ["topping_control.set_enabled_choices", key, { choices: expected }],
        ]);
    });

    it.each([
        ["enabledInputs", "USB"],
        ["enabledOutputs", "HPA BAL"],
        ["enabledFilters", "F-3"],
        ["enabledPeqSlots", "EQ2"],
        ["enabledCrossfeed", "S2"],
    ])("locks the choice of %s that is in use", async (name, choice) => {
        const hass = createFullHass();
        const card = await openGroup(hass, name);
        const locked = button(card, group(name), choice);
        expect(locked.disabled).toBe(true);
        expect(locked.title).toContain("in use");
        locked.click();
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("adds up quick changes", async () => {
        const hass = createFullHass();
        const held = holdCalls(hass);
        const card = await openGroup(hass);
        button(card, group("enabledInputs"), "BT").click();
        await card.updateComplete;
        expect(pressed(card, group("enabledInputs"))).toContain("BT");
        button(card, group("enabledInputs"), "OPT").click();
        expect(calls(hass)[1]).toEqual([
            "topping_control.set_enabled_choices",
            "sensor.enabled_inputs",
            { choices: ["USB", "COAX", "BT"] },
        ]);
        held.forEach((call) => call.resolve());
        await settle(card);
        // Until the sensor changes, it is the one that counts.
        expect(pressed(card, group("enabledInputs"))).toEqual(["USB", "OPT", "COAX"]);
    });

    it("shows the real list again after a failure", async () => {
        const hass = createFullHass();
        hass.callService.mockRejectedValue(new Error("no"));
        const card = await openGroup(hass);
        button(card, group("enabledInputs"), "BT").click();
        await settle(card);
        expect(pressed(card, group("enabledInputs"))).toEqual(["USB", "OPT", "COAX"]);
    });

    it("cannot be used while the device cannot be controlled", async () => {
        const hass = createFullHass({ "sensor.control_state": { state: "disabled" } });
        const card = await openGroup(hass);
        expect(
            all(card, ".choice-group button").every((item) => (item as HTMLButtonElement).disabled),
        ).toBe(true);
    });

    it("can be used without the control state", async () => {
        const hass = createFullHass({ "sensor.control_state": null });
        const card = await openGroup(hass);
        expect(
            all(card, ".choice-group button").some((item) => !(item as HTMLButtonElement).disabled),
        ).toBe(true);
    });
});

describe("crossfeed", () => {
    it("selects the kind first, and the preset after it succeeded", async () => {
        const hass = createFullHass();
        const held = holdCalls(hass);
        const card = await open(hass, LARGE);
        await choose(card, "crossfeed", "C1");
        expect(calls(hass)).toEqual([selected("select.crossfeed_type_control", "C presets")]);
        expect(find<HTMLSelectElement>(card, "#crossfeed").value).toBe("C1");
        expect(find(card, "#crossfeed").getAttribute("aria-busy")).toBe("true");
        held[0]?.resolve();
        await settle(card);
        expect(calls(hass)[1]).toEqual(selected("select.convolution_control", "C1: Small Room"));
        await update(card, {
            "select.crossfeed_type_control": { state: "C presets" },
            "select.convolution_control": { state: "C1: Small Room" },
            "select.simple_control": { state: "unavailable" },
        });
        held[1]?.resolve();
        await settle(card);
        expect(find<HTMLSelectElement>(card, "#crossfeed").value).toBe("C1");
        expect(find(card, "#crossfeed").getAttribute("aria-busy")).toBe("false");
        expect(hass.callService).toHaveBeenCalledTimes(2);
    });

    it("selects only the preset within the same kind", async () => {
        const hass = createFullHass({
            "sensor.enabled_crossfeed_presets": null,
        });
        const card = await open(hass, LARGE);
        await choose(card, "crossfeed", "S1");
        await settle(card);
        expect(calls(hass)).toEqual([selected("select.simple_control", "S1: Improved")]);
    });

    it("does not select the preset if the kind failed", async () => {
        const hass = createFullHass();
        hass.callService.mockRejectedValue(new Error("no"));
        const card = await open(hass, LARGE);
        await choose(card, "crossfeed", "C1");
        await settle(card);
        expect(hass.callService).toHaveBeenCalledTimes(1);
        expect(find<HTMLSelectElement>(card, "#crossfeed").value).toBe("S2");
    });

    it("sends no preset after another choice", async () => {
        const hass = createFullHass();
        const held = holdCalls(hass);
        const card = await open(hass, LARGE);
        await choose(card, "crossfeed", "C1");
        await choose(card, "crossfeed", "Off");
        held.forEach((call) => call.resolve());
        await settle(card);
        expect(calls(hass)).toEqual([
            selected("select.crossfeed_type_control", "C presets"),
            selected("select.crossfeed_type_control", "Off"),
        ]);
    });

    it("sends no preset after the connection was lost", async () => {
        const hass = createFullHass();
        const held = holdCalls(hass);
        const card = await open(hass, LARGE);
        await choose(card, "crossfeed", "C1");
        card.hass = { ...(card.hass as FakeHass), connected: false };
        held[0]?.resolve();
        await settle(card);
        expect(hass.callService).toHaveBeenCalledTimes(1);
    });

    it.each([
        [MEDIUM, ".chip.crossfeed", "aria-pressed"],
        [WIDE, ".chip.crossfeed", "aria-pressed"],
        [LARGE, ".switch.crossfeed", "aria-checked"],
    ])("of %s turns off, and on with the kind from before", async (type, selector, state) => {
        const hass = createFullHass();
        const card = await open(hass, type);
        expect(find(card, selector).getAttribute(state)).toBe("true");
        find(card, selector).click();
        await update(card, {
            "select.crossfeed_type_control": { state: "Off" },
            "select.simple_control": { state: "unavailable" },
        });
        await settle(card);
        expect(find(card, selector).getAttribute(state)).toBe("false");
        find(card, selector).click();
        expect(calls(hass)).toEqual([
            selected("select.crossfeed_type_control", "Off"),
            selected("select.crossfeed_type_control", "S presets"),
        ]);
    });

    it("sends no preset after the switch", async () => {
        const hass = createFullHass({ "select.crossfeed_type_control": { state: "Off" } });
        const held = holdCalls(hass);
        const card = await open(hass, LARGE);
        await choose(card, "crossfeed", "S2");
        await update(card, { "select.crossfeed_type_control": { state: "S presets" } });
        find(card, ".switch.crossfeed").click();
        held.forEach((call) => call.resolve());
        await settle(card);
        expect(calls(hass)).toEqual([
            selected("select.crossfeed_type_control", "S presets"),
            selected("select.crossfeed_type_control", "Off"),
        ]);
    });

    it("turns on with a kind that has an enabled preset", async () => {
        const hass = createFullHass({
            "select.crossfeed_type_control": { state: "Off" },
            "sensor.enabled_crossfeed_presets": { state: "S1", attributes: { enabled: ["S1"] } },
        });
        const card = await open(hass, LARGE);
        find(card, ".switch.crossfeed").click();
        expect(calls(hass)).toEqual([selected("select.crossfeed_type_control", "S presets")]);
    });

    it.each([MEDIUM, WIDE])("turns on with the C presets if the kind is not known: %s", async (type) => {
        const hass = createFullHass({ "select.crossfeed_type_control": { state: "Off" } });
        const card = await open(hass, type);
        find(card, ".chip.crossfeed").click();
        expect(calls(hass)).toEqual([selected("select.crossfeed_type_control", "C presets")]);
    });
});

describe("gain", () => {
    it.each([MEDIUM, WIDE])("of %s toggles, and shows high gain", async (type) => {
        const hass = createFullHass();
        const card = await open(hass, type);
        const chip = find(card, ".chip.gain");
        expect(chip.getAttribute("aria-pressed")).toBe("false");
        chip.click();
        await settle(card);
        await update(card, { "select.headphone_gain_control": { state: "High" } });
        expect(chip.getAttribute("aria-pressed")).toBe("true");
        chip.click();
        expect(calls(hass)).toEqual([
            selected("select.headphone_gain_control", "High"),
            selected("select.headphone_gain_control", "Low"),
        ]);
    });

    it.each([MEDIUM, WIDE])("stays visible while it cannot be changed: %s", async (type) => {
        const card = await open(
            createFullHass({
                ...unavailable("select.headphone_gain_control"),
                "sensor.headphone_gain": { state: "High" },
            }),
            type,
        );
        const chip = find<HTMLButtonElement>(card, ".chip.gain");
        expect(chip.disabled).toBe(true);
        expect(chip.getAttribute("aria-pressed")).toBe("true");
    });

    it("of the large card has a warning colour when it is high", async () => {
        const hass = createFullHass();
        const card = await open(hass, LARGE);
        expect(has(card, ".segments.gain.high")).toBe(false);
        button(card, ".segments.gain button", "High").click();
        expect(calls(hass)).toEqual([selected("select.headphone_gain_control", "High")]);
        await update(card, { "select.headphone_gain_control": { state: "High" } });
        expect(has(card, ".segments.gain.high")).toBe(true);
    });
});

describe.each([MEDIUM, LARGE, WIDE])("PEQ of %s", (type) => {
    it("turns off and on", async () => {
        const hass = createFullHass();
        const card = await open(hass, type);
        const control = find(card, ".switch.peqControl");
        expect(control.getAttribute("aria-checked")).toBe("true");
        control.click();
        await update(card, { "switch.peq_control": { state: "off" } });
        expect(control.getAttribute("aria-checked")).toBe("false");
        control.click();
        expect(calls(hass)).toEqual([
            ["switch.turn_off", "switch.peq_control", {}],
            ["switch.turn_on", "switch.peq_control", {}],
        ]);
    });

    it("shows an unknown state, and can turn it on and off", async () => {
        const hass = createFullHass({ "switch.peq_control": { state: "unknown" } });
        const card = await open(hass, type);
        expect(has(card, ".switch.peqControl")).toBe(false);
        expect(find(card, ".segments.peqControl").getAttribute("aria-label")).toBe("PEQ: Unknown");
        expect(pressed(card, ".segments.peqControl button")).toEqual([]);
        button(card, ".segments.peqControl button", "On").click();
        button(card, ".segments.peqControl button", "Off").click();
        expect(calls(hass)).toEqual([
            ["switch.turn_on", "switch.peq_control", {}],
            ["switch.turn_off", "switch.peq_control", {}],
        ]);
    });

    it("shows the own names of the slots, and selects the slot", async () => {
        const hass = createFullHass();
        const card = await open(hass, type, { peq_names: { EQ1: "HD 650", EQ2: " " } });
        expect(labels(card, "#peqSlotControl option")).toEqual(["HD 650 (EQ1)", "EQ2"]);
        await choose(card, "peqSlotControl", "EQ1");
        expect(calls(hass)).toEqual([selected("select.peq_index_control", "EQ1")]);
    });

    it("shows the names of the profiles on the device, unless there is an own one", async () => {
        const names = { EQ1: "Timeless II", EQ2: "Bright" };
        const hass = createFullHass({ "sensor.peq_boost": { attributes: { names } } });
        const card = await open(hass, type, { peq_names: { EQ2: "HD 650", EQ1: " " } });
        expect(labels(card, "#peqSlotControl option")).toEqual([
            "Timeless II (EQ1)",
            "HD 650 (EQ2)",
        ]);
        await choose(card, "peqSlotControl", "EQ1");
        expect(calls(hass)).toEqual([selected("select.peq_index_control", "EQ1")]);
        // A new name appears with the next state, and none is kept without its slot.
        await update(card, { "sensor.peq_boost": { attributes: { names: { EQ1: "Warm" } } } });
        expect(labels(card, "#peqSlotControl option")[0]).toBe("Warm (EQ1)");
        await update(card, { "sensor.peq_boost": { attributes: { names: undefined } } });
        expect(labels(card, "#peqSlotControl option")).toEqual(["EQ1", "HD 650 (EQ2)"]);
    });

    it("offers the slots above EQ7, with their names", async () => {
        const slots = ["EQ1", "EQ8", "EQ9", "EQ10"];
        const hass = createFullHass({
            "select.peq_index_control": { state: "EQ10", attributes: { options: slots } },
            "sensor.enabled_peq_slots": { attributes: { enabled: slots, choices: slots } },
            "sensor.peq_boost": { attributes: { names: { EQ8: "Bright" } } },
        });
        const card = await open(hass, type, { peq_names: { EQ10: "HD 650" } });
        expect(labels(card, "#peqSlotControl option")).toEqual([
            "EQ1",
            "Bright (EQ8)",
            "EQ9",
            "HD 650 (EQ10)",
        ]);
        await choose(card, "peqSlotControl", "EQ8");
        expect(calls(hass)).toEqual([selected("select.peq_index_control", "EQ8")]);
    });

    it("shows a name from the device only as text", async () => {
        const name = "<img src=x onerror=alert(1)>";
        const card = await open(
            createFullHass({ "sensor.peq_boost": { attributes: { names: { EQ1: name } } } }),
            type,
        );
        expect(labels(card, "#peqSlotControl option")[0]).toBe(`${name} (EQ1)`);
        expect(has(card, "img")).toBe(false);
    });

    it.each([[null], ["EQ1"], [["Warm"]], [{ EQ1: 5, EQ2: null }], [{ EQ1: "", EQ2: " " }], [{}]])(
        "ignores the names %j from the device",
        async (names) => {
            const card = await open(
                createFullHass({ "sensor.peq_boost": { attributes: { names } } }),
                type,
            );
            expect(labels(card, "#peqSlotControl option")).toEqual(["EQ1", "EQ2"]);
        },
    );

    it("can leave an unknown slot", async () => {
        const hass = createFullHass({ "select.peq_index_control": { state: "unknown" } });
        const card = await open(hass, type);
        expect(labels(card, "#peqSlotControl option")).toEqual(["Unknown", "EQ1", "EQ2"]);
        await choose(card, "peqSlotControl", "EQ1");
        expect(calls(hass)).toEqual([selected("select.peq_index_control", "EQ1")]);
    });

    it.each([
        ["text", "must list names"],
        [["HD 650"], "must list names"],
        [null, "must list names"],
        [{ EQ0: "Other" }, "unknown slot EQ0"],
        [{ EQ11: "Other" }, "unknown slot EQ11"],
        [{ EQ1: 5 }, "The name of EQ1"],
    ])("rejects the names %j", (own, message) => {
        const card = document.createElement(type) as BaseCard;
        const config = { type: `custom:${type}`, peq_names: own } as unknown as CardConfig;
        expect(() => card.setConfig(config)).toThrow(message);
    });

    it("accepts a name that was cleared", () => {
        const card = document.createElement(type) as BaseCard;
        const config = { type: `custom:${type}`, peq_names: { EQ1: undefined } };
        expect(() => card.setConfig(config as unknown as CardConfig)).not.toThrow();
    });

    it("offers the names in the editor", () => {
        const { getConfigForm } = customElements.get(type) as unknown as {
            getConfigForm: () => ConfigForm;
        };
        const form = getConfigForm.call(customElements.get(type));
        expect(form.schema.map((field) => field.name)).toEqual([
            "device_id",
            "name",
            ...(type === WIDE ? ["input_level"] : []),
            "peq_names",
        ]);
        const section = form.schema.at(-1) as { title: string; schema: { name: string }[] };
        expect(section.title).toBe("Names of the PEQ slots");
        expect(section.schema.map((field) => form.computeLabel(field))).toEqual(
            ["EQ1", "EQ2", "EQ3", "EQ4", "EQ5", "EQ6", "EQ7", "EQ8", "EQ9", "EQ10"],
        );
    });
});

describe.each([MEDIUM, WIDE])("PEQ curve of %s", (type) => {
    const boost = (left: unknown, right: unknown = left): Changes => ({
        "sensor.peq_boost": { attributes: { left, right } },
    });

    it("shows the range that the filters give", async () => {
        const card = await open(createFullHass(), type);
        // 4 dB, and 6 dB less at 1 kHz.
        const label = find(card, ".curve svg").getAttribute("aria-label");
        expect(label).toBe("Calculated PEQ curve, between −2.0\u00a0dB and 4.0\u00a0dB");
        expect(has(card, ".curve .second")).toBe(false);
        expect(has(card, ".curve.dimmed")).toBe(false);
    });

    it("shows both channels if they differ", async () => {
        const card = await open(createFullHass(boost(CHANNEL, { ...CHANNEL, preamp: { enabled: true, gain: 0 } })), type);
        expect(has(card, ".curve .second")).toBe(true);
    });

    it("is flat and dimmed while the PEQ is off", async () => {
        const card = await open(createFullHass({ "switch.peq_control": { state: "off" } }), type);
        expect(has(card, ".curve.dimmed")).toBe(true);
        expect(find(card, ".curve svg").getAttribute("aria-label")).toBe(
            "Calculated PEQ curve: Off",
        );
        const heights = [
            ...(find(card, ".curve .line").getAttribute("d") ?? "").matchAll(/ ([\d.]+)/g),
        ].map((match) => match[1]);
        expect(heights.length).toBeGreaterThan(2);
        expect(new Set(heights).size).toBe(1);
        if (type === MEDIUM) {
            // The middle of the small curve.
            expect(heights[0]).toBe("42.0");
        }
    });

    it.each([
        ["an unknown filter type", { ...CHANNEL, filters: [{ ...CHANNEL.filters[0], type: null }] }],
        ["a filter without data", { ...CHANNEL, filters: [{ enabled: true, type: "peaking" }] }],
        ["no channel", null],
    ])("is hidden for %s", async (_name, channel) => {
        expect(has(await open(createFullHass(boost(channel)), type), ".curve")).toBe(false);
        // One channel is enough.
        expect(has(await open(createFullHass(boost(CHANNEL, channel)), type), ".curve")).toBe(
            false,
        );
    });
});

describe.each([DIAL, LARGE, WIDE])("dial of %s", (type) => {
    const SIZE = 240;

    /** A point on the arc of the dial, which starts at the lower left. */
    function at(share: number, radius = 92): { clientX: number; clientY: number } {
        const angle = ((135 + share * 270) * Math.PI) / 180;
        return {
            clientX: SIZE / 2 + radius * Math.cos(angle),
            clientY: SIZE / 2 + radius * Math.sin(angle),
        };
    }

    /** The share of a level between -99 and -20 dB. */
    function share(level: number): number {
        return (level + 99) / 79;
    }

    function pointer(target: EventTarget, type: string, init: PointerEventInit = {}): void {
        target.dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                composed: true,
                cancelable: true,
                pointerId: 1,
                buttons: type === "pointerup" ? 0 : 1,
                ...init,
            }),
        );
    }

    async function openDial(hass: FakeHass): Promise<BaseCard> {
        const card = await open(hass, type);
        vi.spyOn(find(card, ".dial svg"), "getBoundingClientRect").mockReturnValue(
            new DOMRect(0, 0, SIZE, SIZE),
        );
        return card;
    }

    function turn(from: number, to: number, pointerId = 1): void {
        for (let i = 1; i <= 20; i++) {
            pointer(window, "pointermove", { ...at(from + ((to - from) * i) / 20), pointerId });
        }
    }

    async function key(card: BaseCard, type: string, name: string): Promise<boolean> {
        const kept = find(card, ".slider").dispatchEvent(
            new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }),
        );
        await card.updateComplete;
        return kept;
    }

    const at60: Changes = { [VOLUME]: { state: "-60" } };

    it("describes itself as a slider", async () => {
        const card = await openDial(createFullHass(at60));
        const slider = find(card, ".slider");
        const read = (name: string) => slider.getAttribute(`aria-${name}`);
        expect(slider.getAttribute("role")).toBe("slider");
        expect(slider.tabIndex).toBe(0);
        expect(["label", "valuemin", "valuemax", "valuenow"].map(read)).toEqual([
            "Volume",
            "-99",
            "-20",
            "-60",
        ]);
        expect(read("valuetext")?.replace("\u00a0", " ")).toBe("−60.0 dB");
    });

    it("sends the volume once, when the handle is released", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-40));
        await card.updateComplete;
        expect(textOf(card, ".level")).toBe("−40.0 dB");
        expect(hass.callService).not.toHaveBeenCalled();
        pointer(window, "pointerup");
        expect(sentLevels(hass)).toEqual([-40]);
        turn(share(-40), share(-30));
        pointer(window, "pointerup");
        expect(sentLevels(hass)).toEqual([-40]);
    });

    it("does not jump to where the handle was touched", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60) + 0.03));
        pointer(window, "pointerup");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("has a handle that touch-action works on", async () => {
        const card = await openDial(createFullHass(at60));
        // Chromium ignores it on shapes in a drawing, and scrolls the page instead.
        expect(find(card, ".grip")).toBeInstanceOf(HTMLElement);
        expect(find(card, ".grip").closest("svg")).toBeNull();
    });

    it("ignores a tap elsewhere on the dial", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        for (const selector of [".slider", ".dial svg", ".arc"]) {
            pointer(find(card, selector), "pointerdown", at(0.95));
            turn(0.95, 0.9);
            pointer(window, "pointerup");
            find(card, ".slider").click();
        }
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("stops at the effective maximum", async () => {
        const hass = createFullHass({
            [VOLUME]: { state: "-60", attributes: { max: -20, effective_maximum_db: -50 } },
        });
        const card = await openDial(hass);
        const from = (-60 + 99) / 49;
        pointer(find(card, ".grip"), "pointerdown", at(from));
        turn(from, 1.1);
        await card.updateComplete;
        expect(textOf(card, ".level")).toBe("−50.0 dB");
        pointer(window, "pointerup");
        expect(sentLevels(hass)).toEqual([-50]);
    });

    it("never wraps from the quiet end to the loud end", async () => {
        const hass = createFullHass({ [VOLUME]: { state: "-95" } });
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-95)));
        // Down past the end, and through the gap to the loud end.
        turn(share(-95), -0.33);
        await card.updateComplete;
        expect(textOf(card, ".level")).toBe("−99.0 dB");
        pointer(window, "pointerup");
        expect(sentLevels(hass)).toEqual([-99]);
    });

    it("ignores a jump across the middle", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        pointer(window, "pointermove", at(share(-60) + 0.6));
        pointer(window, "pointermove", at(share(-60) + 0.3, 5));
        pointer(window, "pointerup");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("follows only the pointer that holds the handle", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", { ...at(share(-60)), button: 2 });
        turn(share(-60), share(-30));
        pointer(window, "pointerup");
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-30), 2);
        pointer(window, "pointerup", { pointerId: 2 });
        pointer(window, "pointerup");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it.each([
        ["a move without a button", () => pointer(window, "pointermove", { ...at(0.9), buttons: 0 })],
        ["another press", () => pointer(document.body, "pointerdown", at(0.9))],
        ["the window losing the focus", () => window.dispatchEvent(new Event("blur"))],
    ])("lets go of the handle if the release was lost, seen by %s", async (_, notice) => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-40));
        await card.updateComplete;
        expect(textOf(card, ".level")).toBe("−40.0 dB");
        notice();
        await card.updateComplete;
        expect(textOf(card, ".level")).toBe("−60.0 dB");
        turn(share(-40), share(-20));
        pointer(window, "pointerup", at(share(-20)));
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("sends nothing if the output changed during the turn", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-40));
        await update(card, { "select.output_control": { state: "LO SE" } });
        pointer(window, "pointerup", at(share(-40)));
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it.each([
        ["without a movement", () => undefined],
        ["after a tiny movement", () => pointer(window, "pointermove", at(share(-60) + 0.001))],
        ["after a movement of one step", () => pointer(window, "pointermove", at(share(-59.5)))],
        ["after turning down", () => turn(share(-60), share(-65))],
        [
            "after turning back to the start",
            () => {
                turn(share(-60), share(-40));
                turn(share(-40), share(-60));
            },
        ],
    ])("does not restore a louder level that is over, %s", async (_name, move) => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        // Lowered with the knob or the remote control while the handle is held.
        await update(card, { [VOLUME]: { state: "-80" } });
        move();
        pointer(window, "pointerup");
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
        expect(textOf(card, ".level")).toBe("−80.0 dB");
    });

    it("lets go if the level rises elsewhere, until the handle is taken again", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-65));
        await update(card, { [VOLUME]: { state: "-50" } });
        expect(textOf(card, ".level")).toBe("−50.0 dB");
        turn(share(-65), share(-70));
        pointer(window, "pointerup");
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
        pointer(find(card, ".grip"), "pointerdown", at(share(-50)));
        turn(share(-50), share(-55));
        pointer(window, "pointerup");
        expect(sentLevels(hass)).toEqual([-55]);
    });

    it("ignores a key that is still held after it let go", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        const repeat = () =>
            find(card, ".slider").dispatchEvent(
                new KeyboardEvent("keydown", { key: "ArrowUp", repeat: true, bubbles: true }),
            );
        await key(card, "keydown", "ArrowUp");
        repeat();
        await update(card, { [VOLUME]: { state: "-70" } });
        repeat();
        repeat();
        await key(card, "keyup", "ArrowUp");
        expect(hass.callService).not.toHaveBeenCalled();
        expect(textOf(card, ".level")).toBe("−70.0 dB");
    });

    it("does not repeat a refused step when the handle is released", async () => {
        const hass = createFullHass(at60);
        const held = holdCalls(hass);
        const card = await openDial(hass);
        find(card, ".plus").click();
        await card.updateComplete;
        expect(sentLevels(hass)).toEqual([-59.5]);
        pointer(find(card, ".grip"), "pointerdown", at(share(-59.5)));
        held[0]?.reject(new Error("refused"));
        await settle(card);
        pointer(window, "pointerup");
        await settle(card);
        expect(sentLevels(hass)).toEqual([-59.5]);
        expect(textOf(card, ".level")).toBe("−60.0 dB");
    });

    it("sends nothing for keys that end where they began", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        await key(card, "keydown", "ArrowUp");
        await key(card, "keydown", "ArrowDown");
        await update(card, { [VOLUME]: { state: "-55" } });
        await key(card, "keyup", "ArrowDown");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("starts again from the new level if it drops while a key is held", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        await key(card, "keydown", "ArrowDown");
        await update(card, { [VOLUME]: { state: "-80" } });
        await key(card, "keyup", "ArrowDown");
        expect(hass.callService).not.toHaveBeenCalled();
        await key(card, "keydown", "ArrowDown");
        await key(card, "keyup", "ArrowDown");
        expect(sentLevels(hass)).toEqual([-80.5]);
    });

    it("does not raise a dropped level that was above the maximum", async () => {
        const hass = createFullHass({ [VOLUME]: { state: "-10" } });
        const card = await openDial(hass);
        const from = 1 - 0.001;
        pointer(find(card, ".grip"), "pointerdown", at(from));
        await update(card, { [VOLUME]: { state: "-80" } });
        pointer(window, "pointermove", at(from - 0.001));
        pointer(window, "pointerup");
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("keeps the turn while the own request is confirmed", async () => {
        const hass = createFullHass(at60);
        const held = holdCalls(hass);
        const card = await openDial(hass);
        find(card, ".minus").click();
        await card.updateComplete;
        pointer(find(card, ".grip"), "pointerdown", at(share(-60.5)));
        await update(card, { [VOLUME]: { state: "-60.5" } });
        held[0]?.resolve();
        await settle(card);
        turn(share(-60.5), share(-50));
        pointer(window, "pointerup");
        expect(sentLevels(hass)).toEqual([-60.5, -50]);
    });

    it("sends nothing after a cancelled gesture", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-40));
        pointer(window, "pointercancel");
        await card.updateComplete;
        expect(textOf(card, ".level")).toBe("−60.0 dB");
        pointer(window, "pointerup");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it.each([
        ["the maximum drops", { attributes: { max: -50, effective_maximum_db: -50 } }],
        ["the step changes", { attributes: { step: 1 } }],
        ["the volume becomes unavailable", { state: "unavailable" }],
    ])("cancels the drag if %s", async (_name, change) => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-30));
        await update(card, { [VOLUME]: change });
        turn(share(-30), share(-25));
        pointer(window, "pointerup");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("sends nothing after the card was removed", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        pointer(find(card, ".grip"), "pointerdown", at(share(-60)));
        turn(share(-60), share(-40));
        card.remove();
        pointer(window, "pointerup");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("changes with the keys, and sends the level when the key is released", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        expect(await key(card, "keydown", "ArrowUp")).toBe(false);
        await key(card, "keydown", "ArrowRight");
        await key(card, "keydown", "PageDown");
        expect(textOf(card, ".level")).toBe("−61.5 dB");
        expect(hass.callService).not.toHaveBeenCalled();
        await key(card, "keyup", "PageDown");
        expect(sentLevels(hass)).toEqual([-61.5]);
    });

    it("leaves other keys to the browser", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        for (const name of ["Tab", "Home", "End", "a"]) {
            expect(await key(card, "keydown", name)).toBe(true);
            await key(card, "keyup", name);
        }
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("does not go above the maximum with the keys", async () => {
        const hass = createFullHass({ [VOLUME]: { state: "-21" } });
        const card = await openDial(hass);
        await key(card, "keydown", "PageUp");
        await key(card, "keydown", "PageUp");
        await key(card, "keyup", "PageUp");
        expect(sentLevels(hass)).toEqual([-20]);
    });

    it("forgets keys that were not released on the dial", async () => {
        const hass = createFullHass(at60);
        const card = await openDial(hass);
        await key(card, "keydown", "ArrowUp");
        await fire(card, ".slider", "blur");
        expect(textOf(card, ".level")).toBe("−60.0 dB");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("steps with the buttons, up to the maximum", async () => {
        const hass = createFullHass({ [VOLUME]: { state: "-20.5" } });
        const card = await openDial(hass);
        find(card, ".plus").click();
        await card.updateComplete;
        expect(find(card, ".plus").getAttribute("aria-disabled")).toBe("true");
        find(card, ".plus").click();
        find(card, ".minus").click();
        expect(sentLevels(hass)).toEqual([-20, -20.5]);
    });

    it("cannot be raised without a limit", async () => {
        const hass = createFullHass({
            [VOLUME]: { state: "-60", attributes: { effective_maximum_db: null } },
        });
        const card = await openDial(hass);
        expect(find(card, ".slider").getAttribute("aria-valuemax")).toBe("-60");
        await key(card, "keydown", "ArrowUp");
        await key(card, "keyup", "ArrowUp");
        find(card, ".plus").click();
        expect(hass.callService).not.toHaveBeenCalled();
    });
});

describe("texts of Home Assistant", () => {
    const shout = (entity: HassEntity, state = entity.state) => `${state}!`;

    it("name every option, and the present one", async () => {
        const hass = { ...createFullHass(), formatEntityState: shout };
        const at = (key: string, option: string) => `${valueOf(key, option)}!`;
        const card = await open(hass, LARGE, { peq_names: { EQ1: "HD 650" } });
        expect(labels(card, ".input button")).toEqual(["USB!", "OPT!", "COAX!"]);
        expect(labels(card, ".output button")).toEqual(["HPA SE!", "HPA BAL!"]);
        expect(labels(card, "#peqSlotControl option")).toEqual(["HD 650 (EQ1)", "EQ2!"]);
        expect(labels(card, "#filterControl option")).toEqual([
            at("select.filter_control", "F-1: Minimum Phase (Default)"),
            at("select.filter_control", "F-3: Linear Phase Fast Roll-Off"),
        ]);
        expect(labels(card, "#crossfeed option")).toEqual([
            at("select.crossfeed_type_control", "Off"),
            at("select.convolution_control", "C1: Small Room"),
            at("select.simple_control", "S2: bs2b-Default"),
        ]);
        expect(labels(card, ".segments.gain button")).toEqual([
            at("select.headphone_gain_control", "Low"),
            at("select.headphone_gain_control", "High"),
        ]);
        for (const type of GENERAL) {
            const other = await open(hass, type);
            expect(textOf(other, ".status")).toContain("USB!");
            expect(routes(other, "output")).toEqual(["HPA SE!", "HPA BAL!"]);
        }
    });

    it("appear as soon as they are loaded", async () => {
        const hass = createFullHass();
        const card = await open(hass, SMALL);
        card.hass = { ...hass, formatEntityState: shout };
        await card.updateComplete;
        expect(routes(card, "input")).toEqual(["USB!", "OPT!", "COAX!"]);
    });
});

describe.each([BUTTONS, LARGE, WIDE])("the buttons A, B, C1 and C2 of %s", (type) => {
    const KEYS = ["button.button_a", "button.button_b", "button.scene_c1", "button.scene_c2"];
    const SELECTORS = [".buttonAControl", ".buttonBControl", ".sceneC1Control", ".sceneC2Control"];
    const HINT =
        "A scene takes about five seconds. A press can be refused, because it can recall a louder level.";
    const names = (card: BaseCard) =>
        SELECTORS.map((selector) => textOf(card, selector));

    it("show what they do", async () => {
        const card = await open(createFullHass(), type);
        expect(names(card)).toEqual(["A Input Select", "B Play/Pause", "C1 Scene", "C2 Scene"]);
        expect(textOf(card, "#actions-note")).toBe(HINT);
        await update(card, { "select.remote_a_key_function_control": { state: "Mute" } });
        expect(textOf(card, ".buttonAControl")).toBe("A Mute");
    });

    it.each(SELECTORS.map((selector, i) => [selector, KEYS[i] as string]))(
        "%s sends one press, also if it was pressed before",
        async (selector, key) => {
            for (const state of ["unknown", "2026-12-24T08:00:00+00:00"]) {
                const hass = createFullHass({ [key]: { state } });
                const card = await open(hass, type);
                find(card, selector).click();
                await settle(card);
                expect(hass.callService.mock.calls).toEqual([
                    ["button", "press", {}, { entity_id: entityId(key) }],
                ]);
            }
        },
    );

    it.each([
        [".sceneC1Control", "The device is recalling the scene. This takes five seconds or longer. Until then, only mute works."],
        [".buttonBControl", "Waiting for the device to run the function of the button."],
    ])("wait until the press of %s has ended", async (selector, note) => {
        const hass = createFullHass();
        const held = holdCalls(hass);
        const card = await open(hass, type);
        find(card, selector).click();
        await card.updateComplete;
        expect(textOf(card, "#actions-note")).toBe(note);
        expect(find(card, selector).getAttribute("aria-busy")).toBe("true");
        for (const other of SELECTORS) {
            expect(find(card, other).getAttribute("aria-disabled")).toBe(
                other === selector ? "false" : "true",
            );
            find(card, other).click();
        }
        expect(hass.callService).toHaveBeenCalledTimes(1);
        if (type !== BUTTONS) {
            // Mute has to work at any time.
            expect(find<HTMLButtonElement>(card, ".muteControl").disabled).toBe(false);
        }
        held[0]?.reject(new Error("refused"));
        await settle(card);
        expect(textOf(card, "#actions-note")).toBe(HINT);
        find(card, ".sceneC2Control").click();
        expect(hass.callService).toHaveBeenCalledTimes(2);
    });

    it("end a wait when the connection to Home Assistant is lost", async () => {
        const hass = createFullHass();
        const held = holdCalls(hass);
        const card = await open(hass, type);
        find(card, ".sceneC1Control").click();
        card.hass = { ...hass, connected: false };
        await card.updateComplete;
        expect(find<HTMLButtonElement>(card, ".sceneC2Control").disabled).toBe(true);
        find(card, ".sceneC2Control").dispatchEvent(new Event("click"));
        held[0]?.reject(new Error("connection lost"));
        await settle(card);
        expect(hass.callService).toHaveBeenCalledTimes(1);
        card.hass = { ...hass, states: { ...hass.states }, connected: true };
        await card.updateComplete;
        find(card, ".sceneC2Control").click();
        expect(hass.callService).toHaveBeenCalledTimes(2);
    });

    it.each([
        ["DAC mode", unavailable(...KEYS), { "sensor.output_mode": { state: "DAC" } }, "These buttons cannot be used while the line out mode is DAC."],
        [
            "an unknown function",
            unavailable("button.button_a"),
            { "select.remote_a_key_function_control": { state: "unknown" } },
            "A button cannot be used while its function is unknown.",
        ],
        [
            "a function that the device leaves out",
            unavailable("button.button_b"),
            unavailable("select.remote_b_key_function_control"),
            "A button cannot be used while its function is unknown.",
        ],
        [
            "a function whose entity is disabled",
            unavailable("button.button_a", "button.button_b"),
            { "select.remote_a_key_function_control": null },
            "A button cannot be used while its function is unknown.",
        ],
        ["a reason that is not known", unavailable(...KEYS), { "sensor.output_mode": null }, HINT],
    ] as [string, Changes, Changes, string][])("say why with %s", async (_name, keys, changes, reason) => {
        const hass = createFullHass({ ...keys, ...changes });
        const card = await open(hass, type);
        expect(textOf(card, "#actions-note")).toBe(reason);
        for (const [i, key] of KEYS.entries()) {
            const button = find<HTMLButtonElement>(card, SELECTORS[i] as string);
            expect(button.disabled).toBe(key in keys);
            if (button.disabled) {
                button.dispatchEvent(new Event("click"));
            }
        }
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("do not take a wait along to another device", async () => {
        const hass = createFullHass({}, {});
        const held = holdCalls(hass);
        const card = await open(hass, type);
        find(card, ".sceneC1Control").click();
        card.setConfig({ type: `custom:${type}`, device_id: OTHER_DEVICE });
        await card.updateComplete;
        expect(find(card, ".sceneC1Control").getAttribute("aria-busy")).toBe("false");
        find(card, ".sceneC2Control").click();
        // The late answer of the first device does not end the press on the second one.
        held[0]?.resolve();
        await settle(card);
        expect(find(card, ".sceneC2Control").getAttribute("aria-busy")).toBe("true");
        find(card, ".sceneC1Control").click();
        expect(hass.callService.mock.calls.map((call) => call[3].entity_id)).toEqual([
            entityId("button.scene_c1"),
            entityId("button.scene_c2", OTHER_DEVICE),
        ]);
    });

    it("keep waiting while the settings, the entities or the page change", async () => {
        const hass = createFullHass();
        holdCalls(hass);
        const card = await open(hass, type);
        find(card, ".sceneC1Control").click();
        card.setConfig({ type: `custom:${type}`, device_id: DEVICE, name: "Desk" });
        card.hass = { ...hass, entities: { ...hass.entities } };
        card.remove();
        document.body.append(card);
        await card.updateComplete;
        expect(find(card, ".sceneC1Control").getAttribute("aria-busy")).toBe("true");
        find(card, ".sceneC2Control").click();
        expect(hass.callService).toHaveBeenCalledTimes(1);
    });

    it("leave the function out if its entity is disabled in Home Assistant", async () => {
        const card = await open(
            createFullHass({ "select.remote_a_key_function_control": null, "button.scene_c2": null }),
            type,
        );
        expect(textOf(card, ".buttonAControl")).toBe("A");
        expect(find<HTMLButtonElement>(card, ".buttonAControl").disabled).toBe(false);
        expect(has(card, ".sceneC2Control")).toBe(false);
    });
});

describe("the wide card", () => {
    it("has the volume, the PEQ, and the level with the buttons in three areas", async () => {
        const card = await open(createFullHass(), WIDE);
        const areas = all(card, ".areas > .area");
        expect(areas).toHaveLength(3);
        const parts = [
            [".dial", ".steps", "#input", "#output"],
            ["#peqSlotControl", ".peqControl", ".curve.large.tall", OPENS_EDITOR, ".chip.gain", ".chip.crossfeed"],
            [".keys"],
        ];
        for (const [i, selectors] of parts.entries()) {
            for (const selector of selectors) {
                const where = areas.map((area) => Boolean(area.querySelector(selector)));
                expect([selector, where.indexOf(true), where.filter(Boolean).length]).toEqual([
                    selector,
                    i,
                    1,
                ]);
            }
        }
        // The filters are only in the window.
        expect(has(card, ".editor")).toBe(false);
    });

    it("leaves out the area of the PEQ without its entities", async () => {
        const card = await open(createHass(), WIDE);
        expect(all(card, ".areas > .area")).toHaveLength(2);
        expect(has(card, ".area.sound, .actions, dialog")).toBe(false);
        expect(has(card, ".dial")).toBe(true);
    });

    it.each([
        ["sensor.peq_boost", ".curve, .open-editor, dialog", "#peqSlotControl"],
        ["select.peq_index_control", "#peqSlotControl", ".peqControl"],
        ["select.headphone_gain_control", ".chip.gain", ".chip.crossfeed"],
        ["select.crossfeed_type_control", ".chip.crossfeed", ".chip.gain"],
    ])("leaves out only the parts of a missing %s", async (key, gone, kept) => {
        const card = await open(createFullHass({ [key]: null }), WIDE);
        expect(has(card, gone)).toBe(false);
        expect(has(card, kept)).toBe(true);
    });

    it("renders again only for the entities that it uses", async () => {
        const card = await open(createFullHass(), WIDE);
        const render = vi.spyOn(card, "render");
        await update(card, { "select.theme_control": { state: "Blue" } });
        await update(card, { "sensor.enabled_filters": { state: "F-1" } });
        expect(render).not.toHaveBeenCalled();
        await update(card, { "sensor.enabled_crossfeed_presets": { state: "S2" } });
        await update(card, { "sensor.peq_boost": { state: "3" } });
        expect(render).toHaveBeenCalledTimes(2);
    });
});

describe("the large card", () => {
    it("has no settings of the display and no choices on the device", async () => {
        const card = await open(createFullHass(), LARGE);
        expect(has(card, ".display, details, .choice-group")).toBe(false);
    });
});

describe("the add-ons", () => {
    const TITLES = [
        [PEQ, "PEQ"],
        [LEVEL, "Input level"],
        [SETTINGS, "Settings"],
        [BUTTONS, "Buttons of the remote control"],
    ] as const;

    it.each(TITLES)("%s has the title %s, and no power button or status", async (type, title) => {
        const card = await open(createFullHass(), type);
        expect(all(card, "h2")).toHaveLength(1);
        expect(textOf(card, "h2.name")).toBe(title);
        expect(has(card, ".header, .badge, .status, .powerControl, .muteControl")).toBe(false);
        expect(textOf(card, ".notice")).toBe("");
    });

    it.each(ADD_ONS)("%s can have another title", async (type) => {
        const card = await open(createFullHass(), type, { name: "Desk" });
        expect(textOf(card, "h2.name")).toBe("Desk");
    });

    it.each(ADD_ONS)("%s shows a hint without a device", async (type) => {
        const card = await mount(createFullHass(), {}, type);
        expect(textOf(card, ".hint")).toContain("Select a TOPPING device");
        expect(has(card, "button, select, .input-level")).toBe(false);
    });

    it.each([PEQ, SETTINGS, BUTTONS])("%s says why nothing can be changed", async (type) => {
        const card = await open(createFullHass(STANDBY), type);
        expect(textOf(card, ".notice")).toContain("The device is in standby");
    });

    it.each([PEQ, SETTINGS, BUTTONS])("%s says nothing about a volume that it does not have", async (type) => {
        const muted: Changes = {
            ...unavailable(VOLUME),
            "switch.mute_control": { state: "on" },
            "binary_sensor.mute": { state: "on" },
        };
        expect(textOf(await open(createFullHass(muted), type), ".notice")).toBe("");
        const unlimited = { [VOLUME]: { attributes: { effective_maximum_db: null } } };
        expect(textOf(await open(createFullHass(unlimited), type), ".notice")).toBe("");
    });

    it("has only the four buttons on the card for them", async () => {
        const card = await open(createFullHass(), BUTTONS);
        expect(all(card, "button, input, select, [role=slider]")).toEqual(all(card, ".keys button"));
        expect(all(card, ".keys button")).toHaveLength(4);
        // The title of the card is not repeated, but still names the group.
        expect(has(card, ".actions .label")).toBe(false);
        expect(find(card, ".keys").getAttribute("aria-label")).toBe("Buttons of the remote control");
    });
});

describe("size", () => {
    it.each([
        [SMALL, 5, 12, 6],
        [DIAL, 9, 12, 6],
        [MEDIUM, 11, 12, 9],
        [LARGE, 22, 12, 9],
        [WIDE, 24, "full", 9],
        [PEQ, 21, 12, 9],
        [LEVEL, 8, 12, 6],
        [SETTINGS, 10, 12, 9],
        [BUTTONS, 4, 12, 6],
    ])("of %s", (type, size, columns, least) => {
        const card = document.createElement(type) as BaseCard;
        expect(card.getCardSize()).toBe(size);
        expect(card.getGridOptions()).toEqual({ columns, min_columns: least });
    });
});

describe.each([MEDIUM, LARGE])("a review of the buttons of %s", (type) => {
    it("never makes a held button one for another input", async () => {
        const hass = createFullHass();
        const card = await open(hass, type);
        const held = button(card, ".input button", "OPT");
        // Between the press and the release, OPT is disabled on the device.
        await update(card, {
            "select.input_control": { attributes: { options: ["USB", "COAX"] } },
        });
        held.click();
        await settle(card);
        expect(labels(card, ".input button")).toEqual(["USB", "COAX"]);
        expect(hass.callService).not.toHaveBeenCalled();
    });
});

describe("a review of the crossfeed", () => {
    it("selects the preset also when something else in the home changes meanwhile", async () => {
        const hass = createFullHass();
        const held = holdCalls(hass);
        const card = await open(hass, LARGE);
        await choose(card, "crossfeed", "C1");
        card.hass = { ...hass, entities: { ...hass.entities } };
        held[0]?.resolve();
        await settle(card);
        expect(calls(hass)).toEqual([
            selected("select.crossfeed_type_control", "C presets"),
            selected("select.convolution_control", "C1: Small Room"),
        ]);
    });
});
