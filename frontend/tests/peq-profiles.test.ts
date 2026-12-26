// @vitest-environment happy-dom
/** Adding, importing, renaming and exporting PEQ profiles on the PEQ card. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import type { BaseCard } from "../src/base-card";
import { fileNameOf } from "../src/peq-profiles";
import {
    type Changes,
    DEVICE,
    type FakeHass,
    OTHER_DEVICE,
    createFullHass,
    entityId,
    find,
    has,
    holdCalls,
    mount,
    settle,
    textOf,
    update,
} from "./helpers";

const PEQ = "topping-control-peq-card";
const SENSOR = "sensor.peq_boost";
const ENTRIES = ["new", "load", "rename", "export"];
const FLAT = { enabled: false, type: "peaking", gain: 0, frequency: 1000, q: 0.71 };
const CHANNEL = {
    preamp: { enabled: true, gain: -4 },
    filters: Array.from({ length: 10 }, () => FLAT),
};
const LIMITS = {
    gain: { min: -12, max: 12, step: 0.1 },
    frequency: { min: 20, max: 20000, step: 1 },
    q: { min: 0.1, max: 15, step: 0.01 },
    types: ["peaking", "low_pass", "high_pass", "low_shelf", "high_shelf"],
    maximum_boost: 6,
    profiles: 10,
    name_length: 14,
};
const TEXT = "Preamp: -6.0 dB\nFilter 1: ON PK Fc 105 Hz Gain 5.5 dB Q 0.7";

function sensor(more: object = {}): Changes {
    return {
        [SENSOR]: {
            state: "0",
            attributes: {
                slot: "EQ2",
                left: CHANNEL,
                right: CHANNEL,
                channels: "together",
                limits: LIMITS,
                profiles: 7,
                names: { EQ1: "Flat", EQ2: "Bright" },
                ...more,
            },
        },
    };
}

async function start(more: object = {}, other: Changes = {}): Promise<[BaseCard, FakeHass]> {
    const hass = createFullHass({ ...sensor(more), ...other });
    return [await mount(hass, { device_id: DEVICE }, PEQ), hass];
}

/** The errors as the frontend gets them from the integration. */
function refusal(key: string, message: string): object {
    return { code: "home_assistant_error", message, translation_domain: "topping_control", translation_key: key };
}

function refuse(hass: FakeHass, error: unknown): void {
    hass.callService.mockImplementation(() => Promise.reject(error));
}

async function click(card: BaseCard, selector: string): Promise<void> {
    find(card, selector).click();
    await settle(card);
}

async function write(card: BaseCard, selector: string, value: string): Promise<void> {
    const field = find<HTMLInputElement>(card, selector);
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    await card.updateComplete;
}

async function press(card: BaseCard, selector: string, key: string, more: object = {}): Promise<void> {
    find(card, selector).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...more }));
    await settle(card);
}

/** Open a form and fill it, without sending it. */
async function fillForm(card: BaseCard, kind: "new" | "load" | "rename", name = "Studio"): Promise<void> {
    await click(card, `.profile-${kind}`);
    await write(card, ".profile-name", name);
    if (kind === "load") {
        await write(card, ".profile-text", TEXT);
    }
}

function usableEntries(card: BaseCard): string[] {
    return ENTRIES.filter((kind) => !find<HTMLButtonElement>(card, `.profile-${kind}`).disabled);
}

function canConfirm(card: BaseCard): boolean {
    return find(card, ".profile-confirm").getAttribute("aria-disabled") === "false";
}

function profileCalls(hass: FakeHass): unknown[] {
    return hass.callService.mock.calls
        .filter(([, service]) => /profile/.test(service))
        .map(([domain, service, data, target]) => {
            expect(domain).toBe("topping_control");
            expect(target).toEqual({ entity_id: entityId(SENSOR) });
            return [service, data];
        });
}

const focused = (card: BaseCard) => card.shadowRoot?.activeElement;

beforeEach(() => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
});

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("what is sent", () => {
    it("adds a flat profile without a text, once, and only with its button", async () => {
        const [card, hass] = await start();
        await click(card, ".profile-new");
        expect(focused(card)).toBe(find(card, ".profile-name"));
        expect(textOf(card, ".profile-warning")).toBe(
            "The device selects the new profile at once. If PEQ is on, the sound changes immediately and can become louder. Lower the volume first.",
        );
        expect(textOf(card, ".profile-confirm")).toBe("Add profile");
        expect(find(card, ".profile-confirm").getAttribute("aria-describedby")).toBe(
            find(card, ".profile-warning").id,
        );
        await write(card, ".profile-name", "Studio");
        await press(card, ".profile-name", "Enter");
        expect(hass.callService).not.toHaveBeenCalled();
        await click(card, ".profile-confirm");
        expect(profileCalls(hass)).toEqual([["add_peq_profile", { name: "Studio" }]]);
        expect(has(card, ".profile-form")).toBe(false);
        expect(textOf(card, ".profile-status")).toContain("was added");
    });

    it("imports the text as it is, without a check of its own", async () => {
        const [card, hass] = await start();
        await fillForm(card, "load");
        await write(card, ".profile-text", "  anything\n");
        expect(has(card, ".profile-warning")).toBe(true);
        await click(card, ".profile-confirm");
        expect(profileCalls(hass)).toEqual([
            ["add_peq_profile", { name: "Studio", text: "  anything\n" }],
        ]);
    });

    it("renames the active profile, also with Enter", async () => {
        const [card, hass] = await start();
        await click(card, ".profile-rename");
        expect(find<HTMLInputElement>(card, ".profile-name").value).toBe("Bright");
        expect(has(card, ".profile-warning")).toBe(false);
        expect(canConfirm(card)).toBe(false);
        await write(card, ".profile-name", "Dark");
        await press(card, ".profile-name", "Enter", { isComposing: true });
        await press(card, ".profile-name", "Enter", { repeat: true });
        expect(hass.callService).not.toHaveBeenCalled();
        await press(card, ".profile-name", "Enter");
        expect(profileCalls(hass)).toEqual([["rename_peq_profile", { slot: "EQ2", name: "Dark" }]]);
    });

    it("needs a name, and a text for an import", async () => {
        const [card, hass] = await start();
        await click(card, ".profile-load");
        expect(canConfirm(card)).toBe(false);
        await write(card, ".profile-name", "Studio");
        expect(canConfirm(card)).toBe(false);
        await click(card, ".profile-confirm");
        expect(hass.callService).not.toHaveBeenCalled();
        await write(card, ".profile-text", TEXT);
        expect(canConfirm(card)).toBe(true);
    });

    it("limits the length with the limit of the integration", async () => {
        const [card] = await start({ limits: { ...LIMITS, name_length: 9 } });
        await click(card, ".profile-new");
        expect(find(card, ".profile-name").getAttribute("maxlength")).toBe("9");
    });
});

describe("when nothing can be added", () => {
    it.each([
        ["unknown", { profiles: null }, "not known"],
        ["not a number", { profiles: "7" }, "not known"],
        ["the maximum", { profiles: 10 }, "10 PEQ profiles, so there is no room for another one. You can delete profiles in the TOPPING app."],
        ["above the maximum", { profiles: 11 }, "TOPPING app"],
        ["without a limit", { limits: { ...LIMITS, profiles: undefined } }, "not known"],
    ])("says why: the number is %s", async (_, more, reason) => {
        const [card] = await start(more);
        expect(usableEntries(card)).toEqual(["rename", "export"]);
        expect(textOf(card, ".profile-reason")).toContain(reason);
    });

    it("does not mention the app while there is room", async () => {
        const [card] = await start({ profiles: 9 });
        expect(usableEntries(card)).toEqual(ENTRIES);
        expect(has(card, ".profile-reason")).toBe(false);
    });

    it.each([
        ["standby", { "sensor.control_state": { state: "standby" } }, ".notice"],
        ["control is off", { "sensor.control_state": { state: "disabled" } }, ".notice"],
        ["DAC mode", { "sensor.output_mode": { state: "dac" } }, ".editor-status"],
    ] as [string, Changes, string][])("only exports in %s", async (_, change, explained) => {
        const [card, hass] = await start({}, change);
        expect(usableEntries(card)).toEqual(["export"]);
        expect(textOf(card, explained)).not.toBe("");
        for (const kind of ["new", "load", "rename"]) {
            find(card, `.profile-${kind}`).dispatchEvent(new Event("click"));
        }
        await settle(card);
        expect(has(card, ".profile-form")).toBe(false);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("renames only a profile with a readable name", async () => {
        const [card] = await start({ names: { EQ1: "Flat" } });
        expect(usableEntries(card)).toEqual(["new", "load", "export"]);
    });

    it("exports only a known slot", async () => {
        const [card] = await start({ left: null, right: null });
        expect(usableEntries(card)).toEqual([]);
    });

    it("blocks a form that is open already, and keeps it", async () => {
        const [card, hass] = await start();
        await fillForm(card, "load");
        await update(card, sensor({ profiles: 10 }));
        expect(canConfirm(card)).toBe(false);
        expect(textOf(card, ".profile-reason")).toContain("TOPPING app");
        await click(card, ".profile-confirm");
        expect(hass.callService).not.toHaveBeenCalled();
        await update(card, sensor({ profiles: 7 }));
        expect(find<HTMLTextAreaElement>(card, ".profile-text").value).toBe(TEXT);
        expect(canConfirm(card)).toBe(true);
    });
});

describe("while an action runs", () => {
    it.each(["new", "load", "rename"] as const)("locks everything and shows it: %s", async (kind) => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await fillForm(card, kind);
        find(card, ".profile-confirm").focus();
        await click(card, ".profile-confirm");
        expect(usableEntries(card)).toEqual([]);
        expect(textOf(card, ".profile-status")).toContain("takes a few seconds");
        expect(find(card, ".profile-confirm").getAttribute("aria-busy")).toBe("true");
        expect(find<HTMLInputElement>(card, ".profile-name").readOnly).toBe(true);
        // The focus stays, because nothing with it is disabled.
        expect(focused(card)).toBe(find(card, ".profile-confirm"));
        await click(card, ".profile-confirm");
        await press(card, ".profile-name", "Enter");
        await click(card, ".profile-close");
        expect(has(card, ".profile-form")).toBe(true);
        expect(hass.callService).toHaveBeenCalledTimes(1);
        calls[0]?.resolve();
        await settle(card);
        expect(has(card, ".profile-form")).toBe(false);
        expect(usableEntries(card)).toEqual(ENTRIES);
        expect(focused(card)).toBe(find(card, `.profile-${kind}`));
    });

    it("moves the focus to the group if there is no room any more", async () => {
        const [card] = await start({ profiles: 9 });
        await fillForm(card, "new");
        await update(card, sensor({ profiles: 10 }));
        await update(card, sensor({ profiles: 9 }));
        const hass = card.hass as FakeHass;
        const calls = holdCalls(hass);
        find(card, ".profile-confirm").focus();
        await click(card, ".profile-confirm");
        await update(card, sensor({ profiles: 10, slot: "EQ10" }));
        calls[0]?.resolve();
        await settle(card);
        expect(focused(card)).toBe(find(card, ".profiles"));
    });

    it("forgets the result for another device", async () => {
        const hass = createFullHass(sensor(), sensor());
        const card = await mount(hass, { device_id: DEVICE }, PEQ);
        const calls = holdCalls(hass);
        await fillForm(card, "new");
        await click(card, ".profile-confirm");
        card.setConfig({ type: `custom:${PEQ}`, device_id: OTHER_DEVICE });
        await card.updateComplete;
        expect(usableEntries(card)).toEqual(ENTRIES);
        expect(has(card, ".profile-form")).toBe(false);
        calls[0]?.reject(new Error("late"));
        await settle(card);
        expect(textOf(card, ".profile-status")).toBe("");
    });
});

describe("after an error", () => {
    it("shows the message of the integration and keeps the input", async () => {
        const [card, hass] = await start();
        refuse(hass, refusal("peq_import_line", "Line 3 is not supported"));
        await fillForm(card, "load");
        await click(card, ".profile-confirm");
        expect(textOf(card, ".profile-status")).toBe("Line 3 is not supported");
        expect(find<HTMLInputElement>(card, ".profile-name").value).toBe("Studio");
        expect(find<HTMLTextAreaElement>(card, ".profile-text").value).toBe(TEXT);
        expect(has(card, ".profile-dismiss")).toBe(false);
        expect(canConfirm(card)).toBe(true);
        expect(hass.callService).toHaveBeenCalledTimes(1);
    });

    it("shows the message in the language of the user", async () => {
        const [card, hass] = await start();
        const localize = vi.fn((key: string, values?: Record<string, unknown>) =>
            key === "component.topping_control.exceptions.peq_import_line.message"
                ? `Zeile ${values?.["line"]} geht nicht`
                : "",
        );
        hass.loadBackendTranslation = vi.fn(() => Promise.resolve(localize));
        const error = { ...refusal("peq_import_line", "Line 3"), translation_placeholders: { line: "3" } };
        refuse(hass, error);
        await fillForm(card, "load");
        await click(card, ".profile-confirm");
        expect(hass.loadBackendTranslation).toHaveBeenCalledWith("exceptions", "topping_control");
        expect(textOf(card, ".profile-status")).toBe("Zeile 3 geht nicht");
        // Without a translation, the English message is better than none.
        refuse(hass, refusal("another", "English"));
        await click(card, ".profile-confirm");
        expect(textOf(card, ".profile-status")).toBe("English");
        hass.loadBackendTranslation = vi.fn(() => Promise.reject(new Error("offline")));
        await click(card, ".profile-confirm");
        expect(textOf(card, ".profile-status")).toBe("English");
    });

    it.each([
        ["new", refusal("maybe_added", "It may have been added"), "It may have been added"],
        ["load", refusal("maybe_added", "It may have been added"), "It may have been added"],
        ["rename", refusal("maybe_renamed", "It may have the name"), "It may have the name"],
        // The connection to Home Assistant was lost.
        ["new", 3, "may have been changed"],
        ["rename", { code: "unknown_error", message: "Unknown error" }, "may have been changed"],
        ["load", new Error("anything"), "may have been changed"],
    ] as ["new" | "load" | "rename", unknown, string][])(
        "keeps an uncertain result until the user closes it: %s",
        async (kind, error, message) => {
            const [card, hass] = await start();
            refuse(hass, error);
            await fillForm(card, kind);
            await click(card, ".profile-confirm");
            await update(card, { "sensor.sampling_rate": { state: "44.1" }, ...sensor({ profiles: 8 }) });
            await write(card, ".profile-name", "Other");
            expect(textOf(card, ".profile-status")).toContain(message);
            // Nothing is repeated, not even by a second press.
            expect(canConfirm(card)).toBe(false);
            await click(card, ".profile-confirm");
            await press(card, ".profile-name", "Enter");
            expect(hass.callService).toHaveBeenCalledTimes(1);
            await click(card, ".profile-dismiss");
            expect(textOf(card, ".profile-status")).toBe("");
            expect(find<HTMLInputElement>(card, ".profile-name").value).toBe("Other");
            expect(focused(card)).toBe(find(card, ".profile-name"));
            expect(canConfirm(card)).toBe(true);
        },
    );
});

describe("an update of the state", () => {
    it("clears nothing and leaves the focus alone", async () => {
        const [card, hass] = await start();
        await fillForm(card, "load");
        const area = find<HTMLTextAreaElement>(card, ".profile-text");
        area.focus();
        area.setSelectionRange(3, 5);
        const setter = vi.spyOn(area, "value", "set");
        await update(card, sensor({ slot: "EQ1", profiles: 8 }));
        await update(card, { "sensor.control_state": { state: "no_connection" } });
        await update(card, { "sensor.control_state": { state: "available" } });
        expect(find(card, ".profile-text")).toBe(area);
        expect(focused(card)).toBe(area);
        expect(setter).not.toHaveBeenCalled();
        expect(find<HTMLInputElement>(card, ".profile-name").value).toBe("Studio");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("renames the profile of the form, not the one that is active by now", async () => {
        const [card, hass] = await start();
        await fillForm(card, "rename", "Dark");
        await update(card, sensor({ slot: "EQ1" }));
        await click(card, ".profile-confirm");
        expect(profileCalls(hass)).toEqual([["rename_peq_profile", { slot: "EQ2", name: "Dark" }]]);
    });

    it("does not rename another profile that moved into the slot", async () => {
        const [card, hass] = await start();
        await fillForm(card, "rename", "Dark");
        await update(card, sensor({ names: { EQ1: "Bright", EQ2: "Third" } }));
        expect(textOf(card, ".profile-reason")).toContain("another profile");
        await click(card, ".profile-confirm");
        expect(hass.callService).not.toHaveBeenCalled();
    });
});

describe("a filter that is being changed", () => {
    const gain = ".gain .exact";

    it("is dropped by an addition, and never reaches the new profile", async () => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await fillForm(card, "new");
        // Typed and not confirmed, as with a page that lost the focus.
        await write(card, gain, "3");
        await click(card, ".profile-confirm");
        expect(find<HTMLInputElement>(card, gain).value).toBe("0.0");
        expect(find<HTMLInputElement>(card, gain).disabled).toBe(true);
        await update(card, sensor({ slot: "EQ8", profiles: 8 }));
        calls[0]?.resolve();
        await settle(card);
        find(card, gain).dispatchEvent(new Event("blur"));
        await settle(card);
        expect(hass.callService.mock.calls.map(([, service]) => service)).toEqual(["add_peq_profile"]);
        // Afterwards, a change is one for the new slot.
        await write(card, gain, "2");
        await press(card, gain, "Enter");
        expect(hass.callService.mock.calls[1]?.[2]).toMatchObject({ slot: "EQ8", gain: 2 });
    });

    it("drops a held slider too", async () => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await fillForm(card, "new");
        const slider = find<HTMLInputElement>(card, ".gain .track");
        slider.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1 }));
        slider.value = "300";
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        await click(card, ".profile-confirm");
        await update(card, sensor({ slot: "EQ8", profiles: 8 }));
        calls[0]?.resolve();
        await settle(card);
        window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
        slider.dispatchEvent(new Event("change", { bubbles: true }));
        await settle(card);
        expect(hass.callService.mock.calls.map(([, service]) => service)).toEqual(["add_peq_profile"]);
    });

    it("is sent for the old profile when its field is left for the button", async () => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await fillForm(card, "new");
        const field = find<HTMLInputElement>(card, gain);
        field.focus();
        await write(card, gain, "3");
        // As the browser does it for a press on the button.
        find(card, ".profile-confirm").focus();
        await settle(card);
        await click(card, ".profile-confirm");
        expect(hass.callService.mock.calls.map(([, service]) => service)).toEqual(["set_peq_filter"]);
        expect(hass.callService.mock.calls[0]?.[2]).toMatchObject({ slot: "EQ2", gain: 3 });
        calls[0]?.resolve();
        await settle(card);
        await click(card, ".profile-confirm");
        expect(profileCalls(hass)).toHaveLength(1);
    });

    it("is forgotten if it was not possible, and the next number works", async () => {
        const [card, hass] = await start();
        await write(card, gain, "99");
        await press(card, gain, "Enter");
        expect(has(card, ".invalid")).toBe(true);
        await fillForm(card, "new");
        await click(card, ".profile-confirm");
        await update(card, sensor({ slot: "EQ8", profiles: 8 }));
        expect(has(card, ".invalid")).toBe(false);
        await write(card, gain, "2");
        expect(find<HTMLInputElement>(card, gain).value).toBe("2");
        await press(card, gain, "Enter");
        expect(hass.callService.mock.calls[1]?.[2]).toMatchObject({ slot: "EQ8", gain: 2 });
    });

    it("is finished before a profile is added", async () => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await write(card, gain, "3");
        await press(card, gain, "Enter");
        await fillForm(card, "new");
        expect(textOf(card, ".profile-status")).toBe("Waiting for confirmation");
        await click(card, ".profile-confirm");
        expect(profileCalls(hass)).toEqual([]);
        calls[0]?.resolve();
        await settle(card);
        await click(card, ".profile-confirm");
        expect(profileCalls(hass)).toHaveLength(1);
        expect(hass.callService.mock.calls[0]?.[2]).toMatchObject({ slot: "EQ2" });
    });
});

describe("names", () => {
    it("are text and never HTML, and are not logged", async () => {
        const name = "<img src=x>";
        const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
            vi.spyOn(console, level),
        );
        const [card, hass] = await start({ names: { EQ2: name } });
        await click(card, ".profile-rename");
        expect(textOf(card, ".profile-form .filter-name")).toBe(`Rename: ${name} (EQ2)`);
        refuse(hass, refusal("peq_name", `Not possible: ${name}`));
        await write(card, ".profile-name", "<b>x</b>");
        await click(card, ".profile-confirm");
        expect(textOf(card, ".profile-status")).toBe(`Not possible: ${name}`);
        expect(has(card, ".profiles :is(img, b)")).toBe(false);
        logs.forEach((log) => expect(log).not.toHaveBeenCalled());
    });

    it.each([
        ["Studio 1", "PEQ-Studio-1.txt"],
        ["../../etc/passwd", "PEQ-etc-passwd.txt"],
        ["Übung é", "PEQ-Ubung-e.txt"],
        ['a:b*c?"<>|\\', "PEQ-a-b-c.txt"],
        ["\u202etxt.exe", "PEQ-txt-exe.txt"],
        ["日本", "PEQ-EQ3.txt"],
        ["", "PEQ-EQ3.txt"],
    ])("give a safe file name: %s", (name, file) => {
        expect(fileNameOf(name, "EQ3")).toBe(file);
    });
});

describe("a file", () => {
    async function choose(card: BaseCard, file: object): Promise<void> {
        const input = find<HTMLInputElement>(card, ".profile-file");
        Object.defineProperty(input, "files", { value: [file], configurable: true });
        input.dispatchEvent(new Event("change"));
        await settle(card);
    }

    it("fills the text field, and is sent only with the button", async () => {
        const [card, hass] = await start();
        await click(card, ".profile-load");
        await write(card, ".profile-name", "Studio");
        await choose(card, new File([TEXT.replace("\n", "\r\n")], "ParametricEQ.txt"));
        expect(find<HTMLTextAreaElement>(card, ".profile-text").value).toBe(TEXT);
        expect(hass.callService).not.toHaveBeenCalled();
        await click(card, ".profile-confirm");
        expect(profileCalls(hass)).toEqual([["add_peq_profile", { name: "Studio", text: TEXT }]]);
    });

    it.each([
        ["too large", { size: 100_001, text: () => Promise.resolve("x") }],
        ["not readable", { size: 5, text: () => Promise.reject(new Error("gone")) }],
    ])("that is %s changes nothing", async (_, file) => {
        const [card] = await start();
        await fillForm(card, "load");
        await choose(card, file);
        expect(textOf(card, ".profile-status")).toContain("cannot be used");
        expect(find<HTMLTextAreaElement>(card, ".profile-text").value).toBe(TEXT);
    });

    it("that arrives after the form was closed is ignored", async () => {
        const [card] = await start();
        await click(card, ".profile-load");
        let arrive = (_: string) => {};
        await choose(card, { size: 5, text: () => new Promise((resolve) => (arrive = resolve)) });
        await click(card, ".profile-close");
        await click(card, ".profile-load");
        arrive("late");
        await settle(card);
        expect(find<HTMLTextAreaElement>(card, ".profile-text").value).toBe("");
    });
});

describe("the export", () => {
    async function exported(change: Changes = {}, name = "Bright"): Promise<[BaseCard, FakeHass]> {
        const [card, hass] = await start({}, change);
        hass.callService.mockImplementation(() =>
            Promise.resolve({
                context: {},
                response: { [entityId(SENSOR)]: { slot: "EQ2", name, text: TEXT } },
            }),
        );
        await click(card, ".profile-export");
        await settle(card);
        return [card, hass];
    }

    it("shows the text, also in standby", async () => {
        const [card, hass] = await exported({ "sensor.control_state": { state: "standby" } });
        expect(hass.callService.mock.calls).toEqual([
            ["topping_control", "export_peq_profile", {}, { entity_id: entityId(SENSOR) }, true, true],
        ]);
        const area = find<HTMLTextAreaElement>(card, ".profile-text");
        expect(area.value).toBe(TEXT);
        expect(area.readOnly).toBe(true);
        expect(textOf(card, ".profile-form .filter-name")).toBe("Export: Bright (EQ2)");
        await click(card, ".profile-close");
        expect(focused(card)).toBe(find(card, ".profile-export"));
    });

    it("shows why it failed", async () => {
        const [card, hass] = await start();
        refuse(hass, refusal("peq_export_unsupported", "The channels differ"));
        await click(card, ".profile-export");
        expect(textOf(card, ".profile-status")).toBe("The channels differ");
        expect(has(card, ".profile-copy")).toBe(false);
        await click(card, ".profile-close");
        hass.callService.mockImplementation(() => Promise.resolve({ response: {} }));
        await click(card, ".profile-export");
        expect(textOf(card, ".profile-status")).toBe("The profile could not be exported.");
    });

    it("copies with the clipboard", async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        const [card] = await exported();
        await click(card, ".profile-copy");
        expect(writeText).toHaveBeenCalledWith(TEXT);
        expect(textOf(card, ".profile-status")).toBe("The text was copied.");
    });

    it.each([
        ["without a secure context", undefined, true, "The text was copied."],
        ["if it is not permitted", () => Promise.reject(new Error("no")), true, "The text was copied."],
        ["and says if nothing works", undefined, false, "could not be copied"],
    ])("copies the old way %s", async (_, writeText, works, message) => {
        vi.stubGlobal("navigator", writeText ? { clipboard: { writeText } } : {});
        let selected = "";
        const [card] = await exported();
        document.execCommand = vi.fn(() => {
            const area = find<HTMLTextAreaElement>(card, ".profile-text");
            selected = area.value.slice(area.selectionStart, area.selectionEnd);
            return works;
        });
        await click(card, ".profile-copy");
        expect(document.execCommand).toHaveBeenCalledWith("copy");
        expect(selected).toBe(TEXT);
        expect(textOf(card, ".profile-status")).toContain(message);
    });

    it("downloads the text with a safe name", async () => {
        const saved: { name: string; blob: Blob }[] = [];
        let blob = new Blob();
        vi.spyOn(URL, "createObjectURL").mockImplementation((value) => {
            blob = value as Blob;
            return "blob:x";
        });
        vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
            saved.push({ name: this.download, blob });
        });
        const [card] = await exported({}, "a/b");
        await click(card, ".profile-download");
        expect(saved.map(({ name }) => name)).toEqual(["PEQ-a-b.txt"]);
        expect(await saved[0]?.blob.text()).toBe(TEXT);
    });
});

it.each(["medium", "large", "wide"])("does not appear on the %s card", async (name) => {
    const card = await mount(createFullHass(sensor()), { device_id: DEVICE }, `topping-control-${name}-card`);
    expect(has(card, ".profiles")).toBe(false);
});
