// @vitest-environment happy-dom
/** The editor of the PEQ filters, on its own card and in the window of the large and wide cards. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import type { BaseCard } from "../src/base-card";
import type { CardConfig, ConfigForm } from "../src/types";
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
    unavailable,
    update,
} from "./helpers";

const PEQ = "topping-control-peq-card";
const LARGE = "topping-control-large-card";
const WIDE = "topping-control-wide-card";
const SENSOR = "sensor.peq_boost";
const LIMITS = {
    gain: { min: -12, max: 12, step: 0.1 },
    frequency: { min: 20, max: 20000, step: 1 },
    q: { min: 0.1, max: 15, step: 0.01 },
    types: ["peaking", "low_pass", "high_pass", "low_shelf", "high_shelf"],
    maximum_boost: 6,
};

interface Item {
    enabled: boolean;
    type: string | null;
    gain: number;
    frequency: number;
    q: number;
}

const FLAT: Item = { enabled: false, type: "peaking", gain: 0, frequency: 1000, q: 0.71 };

function channel(changes: Record<number, Partial<Item>> = {}, gain = -4): object {
    return {
        preamp: { enabled: true, gain },
        filters: Array.from({ length: 10 }, (_, i) => ({ ...FLAT, ...changes[i + 1] })),
    };
}

const FIRST = { enabled: true, gain: 3, frequency: 1000, q: 1 };
const BASE = channel({ 1: FIRST });

function slot(left: object = BASE, right = left, more: object = {}): Changes {
    return {
        [SENSOR]: {
            state: "0",
            attributes: { slot: "EQ2", left, right, channels: "together", limits: LIMITS, ...more },
        },
    };
}

function open(hass: FakeHass, type = PEQ, config = {}): Promise<BaseCard> {
    return mount(hass, { device_id: DEVICE, ...config }, type);
}

/** The actions with their data. The target is always the sensor. */
function sent(hass: FakeHass): unknown[] {
    return hass.callService.mock.calls.map(([domain, service, data, target]) => {
        expect(target).toEqual({ entity_id: entityId(SENSOR) });
        return [`${domain}.${service}`, data];
    });
}

const edit = (changes: object, more: object = {}) => [
    "topping_control.set_peq_filter",
    { slot: "EQ2", channel: "both", filter: 1, ...changes, ...more },
];

function track(card: BaseCard, field: string): HTMLInputElement {
    return find<HTMLInputElement>(card, `.${field} .track`);
}

function exact(card: BaseCard, field: string): HTMLInputElement {
    return find<HTMLInputElement>(card, `.${field} .exact`);
}

function pointer(type: string, id = 1): Event {
    return new PointerEvent(type, { bubbles: true, pointerId: id });
}

async function press(card: BaseCard, field: string): Promise<void> {
    track(card, field).dispatchEvent(pointer("pointerdown"));
    await card.updateComplete;
}

async function move(card: BaseCard, field: string, position: number): Promise<void> {
    const slider = track(card, field);
    slider.value = String(position);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    await card.updateComplete;
}

async function release(card: BaseCard, field: string): Promise<void> {
    window.dispatchEvent(pointer("pointerup"));
    track(card, field).dispatchEvent(new Event("change", { bubbles: true }));
    await settle(card);
}

async function key(
    card: BaseCard,
    element: HTMLElement,
    type: string,
    name: string,
    more: object = {},
): Promise<void> {
    element.dispatchEvent(
        new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true, ...more }),
    );
    await card.updateComplete;
}

async function write(card: BaseCard, field: string, value: string): Promise<void> {
    const input = exact(card, field);
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await card.updateComplete;
}

async function confirm(card: BaseCard, field: string, value: string): Promise<void> {
    await write(card, field, value);
    await key(card, exact(card, field), "keydown", "Enter");
    await settle(card);
}

function filterButton(card: BaseCard, number: number): HTMLButtonElement {
    return [...(card.shadowRoot?.querySelectorAll<HTMLButtonElement>(".filters button") ?? [])][
        number
    ] as HTMLButtonElement;
}

async function click(card: BaseCard, selector: string): Promise<void> {
    find(card, selector).click();
    await settle(card);
}

function editorControls(card: BaseCard): HTMLInputElement[] {
    return [
        ...(card.shadowRoot?.querySelectorAll<HTMLInputElement>(
            ".panel.filter input, .panel.filter select, .panel.filter button",
        ) ?? []),
    ];
}

beforeEach(() => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
});

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

describe("the PEQ card", () => {
    it("has the switch, the slots with their names, the curve and the filters", async () => {
        const hass = createFullHass(slot(BASE, BASE, { names: { EQ2: "Bright" } }));
        const card = await open(hass, PEQ, { peq_names: { EQ1: "Mine" } });
        expect(find(card, ".peqControl, [role=switch]").getAttribute("aria-checked")).toBe("true");
        const slots = [...find<HTMLSelectElement>(card, "#peqSlotControl").options];
        expect(slots.map((option) => option.textContent?.trim())).toEqual([
            "Mine (EQ1)",
            "Bright (EQ2)",
        ]);
        expect(has(card, ".editor .curve.large")).toBe(true);
        expect(card.shadowRoot?.querySelectorAll(".filters button")).toHaveLength(11);
        expect(filterButton(card, 1).getAttribute("aria-label")).toBe("Filter 1, Peaking, On");
        expect(textOf(card, ".notice")).toBe("");
        expect(textOf(card, ".editor-status")).toBe("");
    });

    it("has a form with the level, and checks its options", async () => {
        const type = customElements.get(PEQ) as unknown as { getConfigForm(): ConfigForm };
        const names = type.getConfigForm().schema.map((field) => field.name);
        expect(names.slice(0, 3)).toEqual(["device_id", "name", "input_level"]);
        const card = document.createElement(PEQ) as BaseCard;
        const config = { type: `custom:${PEQ}`, device_id: DEVICE };
        expect(() => card.setConfig({ ...config, input_level: false })).not.toThrow();
        expect(() => card.setConfig({ ...config, input_level: "no" })).toThrow("input_level");
        const wrong = { ...config, peq_names: "x" } as unknown as CardConfig;
        expect(() => card.setConfig(wrong)).toThrow();
    });
});

describe.each([PEQ, LARGE, WIDE])("the editor of %s", (type) => {
    async function start(changes: Changes = slot()): Promise<[BaseCard, FakeHass]> {
        const hass = createFullHass(changes);
        const card = await open(hass, type);
        if (type !== PEQ) {
            await click(card, ".open-editor");
        }
        return [card, hass];
    }

    it("sends nothing while a slider moves, and once when it is released", async () => {
        const [card, hass] = await start();
        await press(card, "frequency");
        for (const position of [600, 700, 800]) {
            await move(card, "frequency", position);
        }
        expect(exact(card, "frequency").value).toBe("5024");
        expect(hass.callService).not.toHaveBeenCalled();
        await release(card, "frequency");
        expect(sent(hass)).toEqual([edit({ frequency: 5024 })]);
    });

    it("sends nothing for a slider that was only touched", async () => {
        const [card, hass] = await start(slot(channel({ 1: { ...FIRST, frequency: 1234 } })));
        const position = Number(track(card, "frequency").value);
        await press(card, "frequency");
        await move(card, "frequency", position + 50);
        await move(card, "frequency", position);
        expect(exact(card, "frequency").value).toBe("1234");
        await release(card, "frequency");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it.each(["pointercancel", "touchcancel"])("sends nothing after %s", async (cancel) => {
        const [card, hass] = await start();
        await press(card, "gain");
        await move(card, "gain", 600);
        track(card, "gain").dispatchEvent(new Event(cancel, { bubbles: true }));
        await move(card, "gain", 300);
        expect(exact(card, "gain").value).toBe("3.0");
        track(card, "gain").dispatchEvent(new Event("change", { bubbles: true }));
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
        // A number can be typed afterwards.
        await confirm(card, "gain", "1");
        expect(sent(hass)).toEqual([edit({ gain: 1 })]);
    });

    it("sends a held key once, when it is released", async () => {
        const [card, hass] = await start();
        const slider = track(card, "gain");
        await key(card, slider, "keydown", "ArrowUp");
        await key(card, slider, "keydown", "ArrowUp", { repeat: true });
        await key(card, slider, "keydown", "PageUp", { repeat: true });
        expect(exact(card, "gain").value).toBe("4.2");
        expect(hass.callService).not.toHaveBeenCalled();
        await key(card, slider, "keyup", "PageUp");
        await settle(card);
        expect(sent(hass)).toEqual([edit({ gain: 4.2 })]);
    });

    it("sends nothing when the focus leaves a slider with a held key", async () => {
        const [card, hass] = await start();
        const slider = track(card, "q");
        await key(card, slider, "keydown", "End");
        slider.dispatchEvent(new Event("blur"));
        await key(card, slider, "keyup", "End");
        await settle(card);
        expect(exact(card, "q").value).toBe("1.00");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("sends a number with Enter, or when the field is left", async () => {
        const [card, hass] = await start();
        await write(card, "frequency", "2500");
        expect(hass.callService).not.toHaveBeenCalled();
        await key(card, exact(card, "frequency"), "keydown", "Enter", { isComposing: true });
        expect(hass.callService).not.toHaveBeenCalled();
        await key(card, exact(card, "frequency"), "keydown", "Enter");
        await settle(card);
        exact(card, "frequency").dispatchEvent(new Event("blur"));
        await write(card, "q", "0,714");
        exact(card, "q").dispatchEvent(new Event("blur"));
        await settle(card);
        expect(sent(hass)).toEqual([edit({ frequency: 2500 }), edit({ q: 0.71 })]);
    });

    it("sends nothing when only the window is left, or after Escape", async () => {
        const [card, hass] = await start();
        await write(card, "gain", "-6");
        vi.mocked(document.hasFocus).mockReturnValue(false);
        exact(card, "gain").dispatchEvent(new Event("blur"));
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
        vi.mocked(document.hasFocus).mockReturnValue(true);
        await key(card, exact(card, "gain"), "keydown", "Escape");
        expect(exact(card, "gain").value).toBe("3.0");
        exact(card, "gain").dispatchEvent(new Event("blur"));
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it.each(["", "abc", "12.1", "-13", "1e1", "1 2"])("refuses the number %j", async (typed) => {
        const [card, hass] = await start();
        await confirm(card, "gain", typed);
        expect(exact(card, "gain").getAttribute("aria-invalid")).toBe("true");
        expect(textOf(card, ".invalid")).toContain("−12.0 dB");
        expect(textOf(card, ".invalid")).toContain("12.0 dB");
        expect(hass.callService).not.toHaveBeenCalled();
        await confirm(card, "gain", "−2.5");
        expect(has(card, ".invalid")).toBe(false);
        expect(sent(hass)).toEqual([edit({ gain: -2.5 })]);
    });

    it("keeps a slider that is taken while a number still has the focus", async () => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await write(card, "frequency", "2000");
        await press(card, "gain");
        exact(card, "frequency").dispatchEvent(new Event("blur"));
        await move(card, "gain", 250);
        await release(card, "gain");
        expect(sent(hass)).toEqual([edit({ frequency: 2000 }), edit({ gain: -6 })]);
        calls.forEach((call) => call.resolve());
        await settle(card);
    });

    it("switches a filter and the preamp, and changes the type", async () => {
        const [card, hass] = await start();
        await click(card, ".filter-switch");
        const list = find<HTMLSelectElement>(card, "#filterType");
        expect([...list.options].map((option) => option.textContent?.trim())).toEqual([
            "PK – Peaking",
            "LP – Low-pass",
            "HP – High-pass",
            "LS – Low shelf",
            "HS – High shelf",
        ]);
        list.value = "low_shelf";
        list.dispatchEvent(new Event("change", { bubbles: true }));
        await settle(card);
        filterButton(card, 0).click();
        await card.updateComplete;
        expect(has(card, "#filterType, .frequency, .q")).toBe(false);
        await click(card, ".filter-switch");
        await confirm(card, "gain", "-5");
        const preamp = { slot: "EQ2", channel: "both" };
        expect(sent(hass)).toEqual([
            edit({ enabled: false }),
            edit({ type: "low_shelf" }),
            ["topping_control.set_peq_preamp", { ...preamp, enabled: false }],
            ["topping_control.set_peq_preamp", { ...preamp, gain: -5 }],
        ]);
    });

    it("has no gain for a low-pass and a high-pass", async () => {
        for (const name of ["low_pass", "high_pass"]) {
            const [card] = await start(slot(channel({ 1: { ...FIRST, type: name, gain: 0 } })));
            expect(has(card, ".panel.filter .gain")).toBe(false);
            expect(has(card, ".panel.filter .q")).toBe(true);
            card.remove();
        }
    });

    it("chooses a filter by its button and by the curve without sending", async () => {
        const [card, hass] = await start(slot(channel({ 1: FIRST, 4: { enabled: true } })));
        filterButton(card, 7).click();
        await card.updateComplete;
        expect(textOf(card, ".filter-name")).toBe("Filter 7");
        const marks = [...(card.shadowRoot?.querySelectorAll<HTMLElement>(".mark") ?? [])];
        expect(marks.map((mark) => mark.textContent?.trim())).toEqual(["1", "4", "7"]);
        marks[1]?.click();
        await card.updateComplete;
        expect(textOf(card, ".filter-name")).toBe("Filter 4");
        expect(textOf(card, ".mark.chosen")).toBe("4");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("edits one channel, and only one while they differ", async () => {
        const [card, hass] = await start();
        await click(card, ".segments .right");
        expect(hass.callService).not.toHaveBeenCalled();
        await confirm(card, "gain", "1");
        expect(sent(hass)).toEqual([edit({ gain: 1 }, { channel: "right" })]);
        await update(card, slot(BASE, channel({ 1: { ...FIRST, gain: 1 } })));
        expect(find<HTMLButtonElement>(card, ".segments .both").disabled).toBe(true);
        expect(textOf(card, ".channel .subtitle")).not.toBe("");
        expect(has(card, ".editor .curve .second")).toBe(true);
    });

    it("starts with one channel if they differ or are separate", async () => {
        for (const changes of [
            slot(BASE, channel()),
            slot(BASE, BASE, { channels: "separate" }),
        ]) {
            const [card] = await start(changes);
            expect(find(card, ".segments .left").getAttribute("aria-pressed")).toBe("true");
            card.remove();
        }
    });

    it("shows the requested value as unconfirmed, and the reported one after a failure", async () => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await confirm(card, "gain", "-3");
        expect(exact(card, "gain").value).toBe("−3.0");
        expect(exact(card, "gain").getAttribute("aria-busy")).toBe("true");
        expect(track(card, "frequency").getAttribute("aria-busy")).toBe("false");
        calls[0]?.reject(new Error("The device did not confirm it"));
        await settle(card);
        expect(exact(card, "gain").value).toBe("3.0");
        expect(exact(card, "gain").getAttribute("aria-busy")).toBe("false");
        expect(textOf(card, ".editor-status")).toBe("The device did not confirm it");
    });

    it("does not send what would be refused, and says it while the slider moves", async () => {
        const [card, hass] = await start();
        filterButton(card, 2).click();
        await card.updateComplete;
        // −4 + 3 dB, and 6 dB are permitted: filter 2 may add 7 dB.
        await click(card, ".filter-switch");
        expect(sent(hass)).toEqual([edit({ enabled: true }, { filter: 2 })]);
        await update(card, slot(channel({ 1: FIRST, 2: { enabled: true } })));
        hass.callService.mockClear();
        await press(card, "gain");
        await move(card, "gain", 1000);
        expect(textOf(card, ".refusal")).toContain("6.0 dB");
        expect(textOf(card, ".boost .subtitle")).toContain("11.0 dB");
        await release(card, "gain");
        expect(hass.callService).not.toHaveBeenCalled();
        expect(exact(card, "gain").value).toBe("0.0");
        expect(textOf(card, ".editor-status")).toContain("6.0 dB");
        await confirm(card, "gain", "7.1");
        expect(hass.callService).not.toHaveBeenCalled();
        await confirm(card, "gain", "7");
        expect(sent(hass)).toEqual([edit({ gain: 7 }, { filter: 2 })]);
        expect(textOf(card, ".editor-status")).toBe("");
    });

    it("permits less boost, though it is still above the limit", async () => {
        const loud = channel({ 1: { ...FIRST, gain: 12 } });
        const [card, hass] = await start(slot(loud, loud, { limits: { ...LIMITS, maximum_boost: 0 } }));
        await confirm(card, "gain", "11");
        expect(sent(hass)).toEqual([edit({ gain: 11 })]);
    });

    describe("lets go of a held slider", () => {
        const other = (changes: Partial<Item>) => slot(channel({ 1: { ...FIRST, ...changes } }));
        it.each<[string, Changes]>([
            ["another value of the filter", other({ q: 2 })],
            ["another slot", slot(BASE, BASE, { slot: "EQ1" })],
            ["another limit", slot(BASE, BASE, { limits: { ...LIMITS, maximum_boost: 5 } })],
            ["a difference of the channels", slot(BASE, channel({ 1: FIRST }, -5))],
            ["standby", { "sensor.control_state": { state: "standby" } }],
            ["the DAC mode", { "sensor.output_mode": { state: "DAC" } }],
            ["an unknown PEQ", slot(BASE, BASE, { slot: null })],
        ])("after %s", async (_name, changes) => {
            const [card, hass] = await start();
            await press(card, "gain");
            await move(card, "gain", 250);
            await update(card, changes);
            if (has(card, ".gain .track")) {
                await move(card, "gain", 100);
                expect(exact(card, "gain").value).toBe("3.0");
                await release(card, "gain");
            }
            await settle(card);
            expect(hass.callService).not.toHaveBeenCalled();
        });

        it("and of a number that is being typed", async () => {
            const [card, hass] = await start();
            await write(card, "frequency", "25");
            await update(card, other({ frequency: 100 }));
            await write(card, "frequency", "10000");
            await key(card, exact(card, "frequency"), "keydown", "Enter");
            await settle(card);
            expect(hass.callService).not.toHaveBeenCalled();
            expect(exact(card, "frequency").value).toBe("100");
            await confirm(card, "frequency", "200");
            expect(sent(hass)).toEqual([edit({ frequency: 200 })]);
        });

        it("but not after another filter changed, or after its own change arrived", async () => {
            const [card, hass] = await start();
            const calls = holdCalls(hass);
            await confirm(card, "q", "2");
            await press(card, "gain");
            await move(card, "gain", 250);
            await update(card, slot(channel({ 1: { ...FIRST, q: 2 }, 3: { q: 5 } })));
            calls[0]?.resolve();
            await settle(card);
            await release(card, "gain");
            expect(sent(hass)).toEqual([edit({ q: 2 }), edit({ gain: -6 })]);
            calls[1]?.resolve();
        });

        it("when the card is removed", async () => {
            const [card, hass] = await start();
            await press(card, "gain");
            await move(card, "gain", 250);
            const slider = track(card, "gain");
            card.remove();
            slider.dispatchEvent(new Event("change", { bubbles: true }));
            await settle(card);
            expect(hass.callService).not.toHaveBeenCalled();
        });
    });

    describe("does not turn a gesture into one for something else", () => {
        const BOTH = channel({ 1: FIRST, 3: { enabled: true, gain: -2 } });

        it("when anything in the home changed", async () => {
            const [card, hass] = await start(slot(BOTH));
            filterButton(card, 3).click();
            await card.updateComplete;
            await press(card, "gain");
            await move(card, "gain", 300);
            const now = card.hass as FakeHass;
            card.hass = { ...now, entities: { ...now.entities } };
            await card.updateComplete;
            expect(textOf(card, ".filter-name")).toBe("Filter 3");
            await move(card, "gain", 250);
            await release(card, "gain");
            expect(sent(hass)).toEqual([edit({ gain: -6 }, { filter: 3 })]);
        });

        it.each([".filters button:nth-child(4)", ".filters .preamp", ".segments .right"])(
            "when another one is chosen: %s",
            async (other) => {
                const [card, hass] = await start(slot(BOTH));
                await press(card, "gain");
                await move(card, "gain", 300);
                await click(card, other);
                await move(card, "gain", 250);
                await release(card, "gain");
                expect(hass.callService).not.toHaveBeenCalled();
                // The next gesture is a new one.
                await new Promise((resolve) => setTimeout(resolve, 120));
                await press(card, "gain");
                await move(card, "gain", 250);
                await release(card, "gain");
                expect(hass.callService).toHaveBeenCalledTimes(1);
            },
        );

        it("when a held slider loses the focus", async () => {
            const [card, hass] = await start(slot(BOTH));
            await press(card, "gain");
            await move(card, "gain", 300);
            const slider = track(card, "gain");
            // Chrome reports the change first.
            slider.dispatchEvent(new Event("change", { bubbles: true }));
            await settle(card);
            expect(hass.callService).not.toHaveBeenCalled();
            slider.dispatchEvent(new Event("blur"));
            filterButton(card, 0).click();
            await card.updateComplete;
            await move(card, "gain", 900);
            await release(card, "gain");
            expect(hass.callService).not.toHaveBeenCalled();
        });

        it("when a number is typed while a slider is held", async () => {
            const [card, hass] = await start(slot(BOTH));
            await press(card, "gain");
            await move(card, "gain", 300);
            await confirm(card, "gain", "-7");
            await move(card, "gain", 100);
            await release(card, "gain");
            expect(sent(hass)).toEqual([edit({ gain: -7 })]);
        });

        it("but sends a change that the browser reports before the release", async () => {
            const [card, hass] = await start(slot(BOTH));
            await press(card, "gain");
            await move(card, "gain", 250);
            track(card, "gain").dispatchEvent(new Event("change", { bubbles: true }));
            await release(card, "gain");
            expect(sent(hass)).toEqual([edit({ gain: -6 })]);
        });

        it("and takes the next number after a change elsewhere", async () => {
            const [card, hass] = await start();
            await write(card, "gain", "-5");
            await update(card, slot(channel({ 1: { ...FIRST, gain: -9 } })));
            await write(card, "gain", "-55");
            exact(card, "gain").dispatchEvent(new Event("blur"));
            await settle(card);
            expect(hass.callService).not.toHaveBeenCalled();
            await confirm(card, "gain", "-6");
            expect(sent(hass)).toEqual([edit({ gain: -6 })]);
        });

        it("and takes the switch right after a number", async () => {
            const [card, hass] = await start();
            await write(card, "gain", "-5");
            const button = find(card, ".filter-switch");
            button.dispatchEvent(pointer("pointerdown"));
            exact(card, "gain").dispatchEvent(new Event("blur"));
            await settle(card);
            await click(card, ".filter-switch");
            expect(sent(hass)).toEqual([edit({ gain: -5 }), edit({ enabled: false })]);
        });

        it("and forgets a press of the switch when another filter is chosen", async () => {
            const [card, hass] = await start(slot(BOTH));
            find(card, ".filter-switch").dispatchEvent(pointer("pointerdown"));
            filterButton(card, 3).click();
            await card.updateComplete;
            await click(card, ".filter-switch");
            expect(sent(hass)).toEqual([edit({ enabled: false }, { filter: 3 })]);
        });

        it("when the device belongs to another card", async () => {
            const hass = createFullHass(slot(BOTH), slot(BOTH));
            const card = await open(hass, type);
            if (type !== PEQ) {
                await click(card, ".open-editor");
            }
            await press(card, "gain");
            await move(card, "gain", 300);
            const slider = track(card, "gain");
            card.setConfig({ type: `custom:${type}`, device_id: OTHER_DEVICE });
            await card.updateComplete;
            slider.value = "250";
            slider.dispatchEvent(new Event("input", { bubbles: true }));
            slider.dispatchEvent(new Event("change", { bubbles: true }));
            await settle(card);
            expect(hass.callService).not.toHaveBeenCalled();
        });

        it.each(["another slot", "another value"])(
            "when %s arrives while the list of types is open",
            async (what) => {
                const [card, hass] = await start();
                const list = find<HTMLSelectElement>(card, "#filterType");
                list.dispatchEvent(pointer("pointerdown"));
                await update(
                    card,
                    what === "another slot"
                        ? slot(BASE, BASE, { slot: "EQ5" })
                        : slot(channel({ 1: { ...FIRST, gain: -9 } })),
                );
                list.value = "low_shelf";
                list.dispatchEvent(new Event("change", { bubbles: true }));
                await settle(card);
                expect(hass.callService).not.toHaveBeenCalled();
                expect(list.value).toBe("peaking");
                find(card, ".filter-switch").dispatchEvent(pointer("pointerdown"));
                await update(card, slot(BASE, BASE, { slot: "EQ6" }));
                await click(card, ".filter-switch");
                expect(hass.callService).not.toHaveBeenCalled();
            },
        );
    });

    it("sends no number of a field that is removed", async () => {
        const [card, hass] = await start();
        await write(card, "gain", "-5");
        // Browsers take the focus away before they tell the card.
        exact(card, "gain").dispatchEvent(new Event("blur"));
        card.remove();
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("keeps the result of a change when anything in the home changed", async () => {
        const [card, hass] = await start();
        const calls = holdCalls(hass);
        await confirm(card, "gain", "1");
        const now = card.hass as FakeHass;
        card.hass = { ...now, entities: { ...now.entities } };
        calls[0]?.reject(new Error("Not confirmed"));
        await settle(card);
        expect(textOf(card, ".editor-status")).toBe("Not confirmed");
        expect(has(card, ".editor .track")).toBe(true);
    });

    it("says why a number was not sent when a slider is taken next", async () => {
        const [card, hass] = await start();
        await write(card, "gain", "12");
        await press(card, "q");
        expect(textOf(card, ".editor-status")).toContain("6.0 dB");
        await release(card, "q");
        await write(card, "gain", "99");
        await press(card, "q");
        expect(textOf(card, ".editor-status")).toContain("12.0 dB");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("does not guess whether 20.000 has decimals", async () => {
        const [card, hass] = await start();
        await confirm(card, "frequency", "20.000");
        expect(exact(card, "frequency").getAttribute("aria-invalid")).toBe("true");
        expect(hass.callService).not.toHaveBeenCalled();
        await confirm(card, "frequency", "20,000");
        expect(sent(hass)).toEqual([edit({ frequency: 20000 })]);
    });

    it.each<[string, Changes, RegExp]>([
        ["an older integration", slot(BASE, BASE, { limits: undefined }), /update TOPPING Control/],
        ["an unknown PEQ", slot(BASE, BASE, { slot: null, left: null, right: null }), /not known/],
        ["the DAC mode", { ...slot(), "sensor.output_mode": { state: "DAC" } }, /DAC/],
    ])("offers no change with %s, and says why", async (_name, changes, reason) => {
        const [card, hass] = await start(changes);
        expect(textOf(card, ".editor-status")).toMatch(reason);
        for (const control of editorControls(card)) {
            expect(control.disabled).toBe(true);
        }
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("shows the curve in standby and offers no change", async () => {
        const [card, hass] = await start({
            ...slot(),
            "sensor.control_state": { state: "standby" },
        });
        expect(has(card, ".editor .curve.large")).toBe(true);
        expect(editorControls(card).length).toBeGreaterThan(5);
        for (const control of editorControls(card)) {
            expect(control.disabled).toBe(true);
            control.dispatchEvent(new Event("click", { bubbles: true }));
            control.dispatchEvent(new Event("input", { bubbles: true }));
            control.dispatchEvent(new Event("change", { bubbles: true }));
        }
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
        expect(textOf(card, ".notice")).toContain("standby");
        // The dialog covers the notice of the card.
        expect(textOf(card, ".editor-status") !== "").toBe(type !== PEQ);
    });

    it("uses the number format of the user", async () => {
        const hass = createFullHass(slot(channel({ 1: { ...FIRST, frequency: 12500 } })));
        hass.locale = { language: "en", number_format: "decimal_comma" };
        const card = await open(hass, type);
        if (type !== PEQ) {
            await click(card, ".open-editor");
        }
        expect(exact(card, "gain").value).toBe("3,0");
        expect(track(card, "frequency").getAttribute("aria-valuetext")).toMatch(/^12500\sHz$/);
        await confirm(card, "frequency", "1.250");
        await confirm(card, "gain", "1,5");
        expect(sent(hass)).toEqual([edit({ frequency: 1250 }), edit({ gain: 1.5 })]);
    });
});

describe.each([LARGE, WIDE])("the dialog of %s", (type) => {
    it("opens and closes, and shows the result of a change afterwards", async () => {
        const hass = createFullHass(slot());
        const card = await open(hass, type);
        const calls = holdCalls(hass);
        const dialog = find<HTMLDialogElement>(card, "dialog");
        expect(dialog.open).toBe(false);
        expect(has(card, ".editor")).toBe(false);
        await click(card, ".open-editor");
        expect(dialog.open).toBe(true);
        await confirm(card, "gain", "1");
        await click(card, ".close");
        expect(dialog.open).toBe(false);
        expect(textOf(card, ".edit-peq .editor-status")).not.toBe("");
        calls[0]?.reject(new Error("Not confirmed"));
        await settle(card);
        expect(textOf(card, ".edit-peq .editor-status")).toBe("Not confirmed");
        expect(hass.callService).toHaveBeenCalledTimes(1);
    });

    it("drops a held value when it closes", async () => {
        const hass = createFullHass(slot());
        const card = await open(hass, type);
        await click(card, ".open-editor");
        await write(card, "gain", "1");
        const field = exact(card, "gain");
        const dialog = find<HTMLDialogElement>(card, "dialog");
        dialog.dispatchEvent(new Event("cancel"));
        dialog.close();
        field.dispatchEvent(new Event("blur"));
        await settle(card);
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("is not offered without the sensor", async () => {
        const card = await open(createFullHass({ [SENSOR]: null }), type);
        expect(has(card, ".open-editor, dialog")).toBe(false);
    });

    it("leaves the choices without a connection", async () => {
        const card = await open(createFullHass(unavailable(SENSOR)), type);
        await click(card, ".open-editor");
        expect(has(card, ".editor .curve.large")).toBe(false);
        expect(textOf(card, ".editor-status")).not.toBe("");
    });
});

/** What the frontend passes on from the integration, whose own message is always English. */
const REFUSED = {
    code: "home_assistant_error",
    message: "Not confirmed",
    translation_domain: "topping_control",
    translation_key: "verification_failed",
    translation_placeholders: { code: "x1" },
};

describe.each([PEQ, LARGE, WIDE])("a review of the editor of %s", (type) => {
    async function start(changes: Changes): Promise<[BaseCard, FakeHass]> {
        const hass = createFullHass(changes);
        const card = await open(hass, type);
        if (has(card, ".open-editor")) {
            await click(card, ".open-editor");
        }
        return [card, hass];
    }

    it.each([
        ["another name", { names: { EQ2: "Other" }, profiles: 7 }],
        ["another number", { names: { EQ2: "Desk" }, profiles: 6 }],
    ])("sends no held value to another profile with equal filters: %s", async (_, other) => {
        const desk = { names: { EQ2: "Desk" }, profiles: 7 };
        const [card, hass] = await start(slot(BASE, BASE, desk));
        await write(card, "gain", "1");
        await update(card, slot(BASE, BASE, other));
        await key(card, exact(card, "gain"), "keydown", "Enter");
        await settle(card);
        await update(card, slot(BASE, BASE, desk));
        await press(card, "gain");
        await move(card, "gain", 500);
        await update(card, slot(BASE, BASE, other));
        await release(card, "gain");
        expect(hass.callService).not.toHaveBeenCalled();
    });

    it("accepts a number again after a wrong one for another slot", async () => {
        const [card, hass] = await start(slot());
        await write(card, "gain", "99");
        exact(card, "gain").dispatchEvent(new Event("blur"));
        await settle(card);
        expect(exact(card, "gain").getAttribute("aria-invalid")).toBe("true");
        await update(card, slot(BASE, BASE, { slot: "EQ1" }));
        exact(card, "gain").dispatchEvent(new Event("focus"));
        await confirm(card, "gain", "1");
        expect(sent(hass)).toEqual([edit({ gain: 1 }, { slot: "EQ1" })]);
    });

    it("shows why a change failed in the language of the user", async () => {
        const [card, hass] = await start(slot());
        const localize = vi.fn((_key: string, values?: Record<string, unknown>) => `Fehler ${values?.["code"]}`);
        hass.loadBackendTranslation = vi.fn(() => Promise.resolve(localize));
        hass.callService.mockRejectedValue(REFUSED);
        await confirm(card, "gain", "1");
        expect(textOf(card, ".editor-status")).toBe("Fehler x1");
        expect(localize.mock.calls[0]?.[0]).toBe(
            "component.topping_control.exceptions.verification_failed.message",
        );
    });
});

describe.each([LARGE, WIDE])("a review of the dialog of %s", (type) => {
    it("opens as a dialog again after Home Assistant moved the card", async () => {
        const card = await open(createFullHass(slot()), type);
        await click(card, ".open-editor");
        // A view with columns does this when the window gets another width.
        document.body.append(document.createElement("div"));
        document.body.lastElementChild?.append(card);
        await settle(card);
        expect(find<HTMLDialogElement>(card, "dialog").open).toBe(false);
        const show = vi.spyOn(find<HTMLDialogElement>(card, "dialog"), "showModal");
        await click(card, ".open-editor");
        expect(show).toHaveBeenCalledTimes(1);
        expect(has(card, "dialog .editor")).toBe(true);
    });
});
