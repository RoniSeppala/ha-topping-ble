// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import type { BaseCard } from "../src/base-card";
import type { ConfigForm } from "../src/types";
import { type Changes, DEVICE, type FakeHass, OTHER_DEVICE, createFullHass, entityId, find, has, mount, settle, textOf, unavailable, update } from "./helpers";

const FREQUENCIES = Array.from({ length: 30 }, (_, i) => Math.round(39 * 1.24 ** i));
const RUNNING = {
    state: "running",
    left: -30,
    right: -60,
    bands: FREQUENCIES.map(() => -45),
    frequencies: FREQUENCIES,
};

let seen: ((visible: boolean) => void)[] = [];
let hidden = false;
let calm = false;

/** A connection that records its subscriptions. */
function connect(hass: FakeHass) {
    const unsubscribe = vi.fn(() => Promise.resolve());
    const open: { send: (event: unknown) => void; settle: (error?: object) => void }[] = [];
    const subscribeMessage = vi.fn(
        (callback: (event: unknown) => void, _message: object, _options?: object) =>
            new Promise<() => unknown>((resolve, reject) =>
                open.push({
                    send: callback,
                    settle: (error) => (error ? reject(error) : resolve(unsubscribe)),
                }),
            ),
    );
    const ready = new Set<() => void>();
    hass.connection = {
        subscribeMessage,
        addEventListener: (_type: "ready", listener: () => void) => void ready.add(listener),
        removeEventListener: (_type: "ready", listener: () => void) => void ready.delete(listener),
    };
    /** Home Assistant is there again. It has forgotten every subscription. */
    const reconnect = () => [...ready].forEach((tell) => tell());
    return { subscribeMessage, unsubscribe, open, reconnect, ready };
}

const PEQ = "topping-control-peq-card";
const WIDE = "topping-control-wide-card";
const LEVEL = "topping-control-level-card";

/** The PEQ card shows the level only if its configuration says so. */
async function start(config: object = { input_level: true }, type = PEQ, changes: Changes = {}) {
    const hass = createFullHass(changes);
    const line = connect(hass);
    const card = await mount(hass, { device_id: DEVICE, ...config }, type);
    return { card, hass, ...line };
}

async function show(card: BaseCard, visible = true): Promise<void> {
    seen.forEach((tell) => tell(visible));
    await settle(card);
}

function setHidden(value: boolean): void {
    hidden = value;
    document.dispatchEvent(new Event("visibilitychange"));
}

async function frame(card: BaseCard): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    await card.updateComplete;
}

beforeEach(() => {
    seen = [];
    hidden = false;
    calm = false;
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            constructor(tell: (entries: object[]) => void) {
                seen.push((isIntersecting) => tell([{ isIntersecting }]));
            }
            observe() {}
            disconnect() {}
        },
    );
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
    vi.spyOn(window, "matchMedia").mockImplementation(
        () => ({ matches: calm }) as unknown as MediaQueryList,
    );
});

afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("the input level", () => {
    it("subscribes only while the card can be seen", async () => {
        const { card, subscribeMessage, unsubscribe, open } = await start();
        expect(subscribeMessage).not.toHaveBeenCalled();
        await show(card);
        expect(subscribeMessage.mock.calls[0]?.slice(1)).toEqual([
            { type: "topping_control/subscribe_input_level", entity_id: entityId("sensor.input") },
            { resubscribe: false },
        ]);
        open[0]?.settle();
        await settle(card);
        await show(card, false);
        expect(unsubscribe).toHaveBeenCalledTimes(1);
        await show(card);
        open[1]?.settle();
        await settle(card);
        setHidden(true);
        await settle(card);
        expect(unsubscribe).toHaveBeenCalledTimes(2);
        setHidden(false);
        open[2]?.settle();
        await settle(card);
        card.remove();
        await settle(card);
        expect(unsubscribe).toHaveBeenCalledTimes(3);
        expect(subscribeMessage).toHaveBeenCalledTimes(3);
    });

    it("ends a subscription that is wanted no more before it exists", async () => {
        const { card, unsubscribe, open } = await start();
        await show(card);
        card.remove();
        expect(unsubscribe).not.toHaveBeenCalled();
        open[0]?.settle();
        await settle(card);
        expect(unsubscribe).toHaveBeenCalledTimes(1);
        open[0]?.send(RUNNING);
        await settle(card);
        expect(has(card, ".input-level")).toBe(false);
    });

    it("hides without an error if the integration does not know it", async () => {
        const { card, subscribeMessage, open } = await start();
        await show(card);
        open[0]?.settle({ code: "unknown_command", message: "Unknown command." });
        await settle(card);
        card.requestUpdate();
        await settle(card);
        expect(has(card, ".input-level")).toBe(false);
        expect(subscribeMessage).toHaveBeenCalledTimes(1);
    });

    it("tries again when the integration has started after the page", async () => {
        const { card, subscribeMessage, open } = await start();
        await update(card, unavailable("sensor.input"));
        await show(card);
        open[0]?.settle({ code: "unknown_command" });
        await settle(card);
        expect(subscribeMessage).toHaveBeenCalledTimes(1);
        await update(card, { "sensor.input": { state: "USB" } });
        await settle(card);
        expect(subscribeMessage).toHaveBeenCalledTimes(2);
    });

    it("tries again when the sensor had no state at first", async () => {
        const { card, hass, subscribeMessage, open } = await start();
        const states = { ...hass.states };
        delete states[entityId("sensor.input")];
        card.hass = { ...hass, states };
        await show(card);
        open[0]?.settle({ code: "unknown_command" });
        await settle(card);
        expect(subscribeMessage).toHaveBeenCalledTimes(1);
        card.hass = { ...hass, states: { ...hass.states } };
        await settle(card);
        expect(subscribeMessage).toHaveBeenCalledTimes(2);
    });

    it("starts again after the connection was lost", async () => {
        const { card, hass, subscribeMessage, open } = await start();
        await show(card);
        open[0]?.settle();
        card.hass = { ...hass, connected: false };
        await settle(card);
        expect(has(card, ".input-level")).toBe(false);
        card.hass = { ...hass, connected: true, states: { ...hass.states } };
        await settle(card);
        expect(subscribeMessage).toHaveBeenCalledTimes(2);
    });

    it.each([
        [PEQ, {}, false],
        [PEQ, { input_level: false }, false],
        [PEQ, { input_level: true }, true],
        // The option had this name before the cards were released.
        [PEQ, { level: true }, false],
        [WIDE, {}, true],
        [WIDE, { input_level: true }, true],
        [WIDE, { input_level: false }, false],
        [WIDE, { level: false }, true],
        [LEVEL, {}, true],
    ])("of %s with %j is shown: %s", async (type, config, shown) => {
        const { card, subscribeMessage, open } = await start(config, type);
        await show(card);
        expect(subscribeMessage).toHaveBeenCalledTimes(shown ? 1 : 0);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        await frame(card);
        expect(has(card, ".input-level")).toBe(shown);
    });

    it.each([
        [PEQ, false],
        [WIDE, true],
    ])("has an option in the form of %s, by default %s", (type, byDefault) => {
        const element = customElements.get(type) as unknown as { getConfigForm(): ConfigForm };
        const form = element.getConfigForm();
        const field = form.schema.find(({ name }) => name === "input_level");
        expect(field).toEqual({
            name: "input_level",
            default: byDefault,
            selector: { boolean: {} },
        });
        expect(form.computeLabel({ name: "input_level" })).toBe("Show the input level");
        const card = document.createElement(type) as BaseCard;
        const config = { type: `custom:${type}`, device_id: DEVICE };
        for (const value of ["no", 1, null]) {
            expect(() => card.setConfig({ ...config, input_level: value })).toThrow("input_level");
        }
    });

    it("draws the frames without rendering the card for each", async () => {
        const { card, open } = await start();
        await show(card);
        open[0]?.settle();
        open[0]?.send({ state: "waiting", reason: null });
        await settle(card);
        expect(textOf(card, ".label:has(+ .subtitle)")).toBe("Input level");
        expect(textOf(card, ".meter-state")).not.toBe("");
        open[0]?.send(RUNNING);
        await frame(card);
        expect(has(card, ".meter-state")).toBe(false);
        expect(textOf(card, ".meters")).toContain("−30 dB");
        expect(textOf(card, ".meters")).toContain("≤ −60 dB");
        expect(card.shadowRoot?.querySelectorAll(".bands .meter")).toHaveLength(30);
        const render = vi.spyOn(card as unknown as { render(): unknown }, "render");
        const request = vi.spyOn(window, "requestAnimationFrame");
        for (const left of [-20, -10, 5]) {
            open[0]?.send({ ...RUNNING, left });
        }
        await frame(card);
        expect(request.mock.calls.length).toBeLessThanOrEqual(1);
        expect(render).not.toHaveBeenCalled();
        expect(textOf(card, ".meter-value")).toBe("0 dB");
        expect(find(card, ".meter").style.getPropertyValue("--level")).toBe("1");
        expect(find(card, ".input-level").closest("[aria-live]")).toBeNull();
        expect(has(card, ".input-level [aria-live], .input-level [role=status]")).toBe(false);
    });

    it("draws twice per second with reduced motion", async () => {
        calm = true;
        const { card, open } = await start();
        await show(card);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        await frame(card);
        open[0]?.send({ ...RUNNING, left: -20 });
        await frame(card);
        expect(textOf(card, ".meter-value")).toBe("−30 dB");
        await new Promise((resolve) => setTimeout(resolve, 520));
        expect(textOf(card, ".meter-value")).toBe("−20 dB");
    });

    it.each(["fresh_connection", "no_connection", "standby", "no_data", "new_reason"])(
        "says why there is none: %s",
        async (reason) => {
            const { card, open } = await start();
            await show(card);
            open[0]?.settle();
            open[0]?.send(RUNNING);
            open[0]?.send({ state: "unavailable", reason });
            await frame(card);
            expect(textOf(card, ".meter-state")).toMatch(/^[A-Z][^_]+$/);
            expect(textOf(card, ".meter-value")).toBe("");
        },
    );

    it.each([
        null,
        "x",
        { state: 1 },
        { ...RUNNING, left: "loud" },
        { ...RUNNING, bands: [1] },
        { ...RUNNING, bands: null },
        { ...RUNNING, right: Number.NaN },
    ])("ignores the message %j", async (message) => {
        const { card, open } = await start();
        await show(card);
        open[0]?.settle();
        open[0]?.send(message);
        await frame(card);
        expect(has(card, ".input-level")).toBe(false);
    });

    it("does not repeat what the notice of the card says", async () => {
        const { card, open } = await start();
        await show(card);
        open[0]?.settle();
        open[0]?.send({ state: "unavailable", reason: "standby" });
        await frame(card);
        // The card does not say it yet, so the level does.
        const words = textOf(card, ".meter-state");
        await update(card, { "sensor.control_state": { state: "standby" } });
        expect(textOf(card, ".notice")).toBe(words);
        expect(has(card, ".meter-state")).toBe(false);
        // Another reason is still told.
        open[0]?.send({ state: "unavailable", reason: "no_data" });
        await frame(card);
        expect(textOf(card, ".meter-state")).not.toBe("");
    });
});

describe("one subscription for all cards of a page", () => {
    /** Put another card on the page of the first one. */
    function join(hass: FakeHass, type = LEVEL, device = DEVICE): Promise<BaseCard> {
        return mount(hass, { device_id: device, input_level: true }, type);
    }

    const first = (card: BaseCard) => textOf(card, ".meter-value");

    it("shows the frames on every card", async () => {
        const { card, hass, subscribeMessage, open } = await start();
        const other = await join(hass);
        await show(card);
        open[0]?.settle();
        await settle(card);
        for (const [left, shown] of [[-30, "−30 dB"], [-20, "−20 dB"]] as const) {
            open[0]?.send({ ...RUNNING, left });
            await frame(card);
            expect([first(card), first(other)]).toEqual([shown, shown]);
        }
        expect(subscribeMessage).toHaveBeenCalledTimes(1);
    });

    it("gives the last event to a card that joins later", async () => {
        const { card, hass, subscribeMessage, open } = await start();
        await show(card);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        open[0]?.send({ ...RUNNING, left: -12 });
        await frame(card);
        const other = await join(hass);
        await show(other);
        await frame(other);
        expect(first(other)).toBe("−12 dB");
        expect(subscribeMessage).toHaveBeenCalledTimes(1);
    });

    it("ends when the last card leaves, and starts again for a new one", async () => {
        const { card, hass, subscribeMessage, unsubscribe, open } = await start();
        const other = await join(hass);
        await show(card);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        await frame(card);
        card.remove();
        await settle(other);
        expect(unsubscribe).not.toHaveBeenCalled();
        open[0]?.send({ ...RUNNING, left: -6 });
        await frame(other);
        expect(first(other)).toBe("−6 dB");
        other.remove();
        await settle(other);
        expect(unsubscribe).toHaveBeenCalledTimes(1);

        const third = await join(hass);
        // Only the new card, because the others are no longer on the page.
        seen.at(-1)?.(true);
        await settle(third);
        expect(subscribeMessage).toHaveBeenCalledTimes(2);
        open[1]?.settle();
        await frame(third);
        // The event of the old subscription is out of date.
        expect(first(third)).toBe("");
        open[1]?.send({ ...RUNNING, left: -3 });
        await frame(third);
        expect(first(third)).toBe("−3 dB");
        expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it("does not join the old one after a lost connection that a card notices later", async () => {
        const { card, hass, subscribeMessage, open, reconnect } = await start();
        const other = await join(hass);
        await show(card);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        await frame(card);
        const again = { ...hass, connected: true, states: { ...hass.states } };
        card.hass = { ...hass, connected: false };
        await settle(card);
        reconnect();
        // The first card is back before the other one has seen that anything was lost.
        card.hass = again;
        await settle(card);
        other.hass = { ...hass, connected: false };
        await settle(other);
        other.hass = again;
        await settle(other);
        expect(subscribeMessage).toHaveBeenCalledTimes(2);
        open[1]?.settle();
        open[1]?.send({ ...RUNNING, left: -9 });
        await frame(card);
        await frame(other);
        expect([first(card), first(other)]).toEqual(["−9 dB", "−9 dB"]);
    });

    it("starts again for cards that did not notice the lost connection", async () => {
        const { card, hass, subscribeMessage, unsubscribe, open, reconnect, ready } = await start();
        const other = await join(hass);
        await show(card);
        // It can be lost before the subscription exists, and also after it.
        reconnect();
        await settle(card);
        open[0]?.settle();
        await settle(card);
        // The old one can still have been sent over the new connection.
        expect(unsubscribe).toHaveBeenCalledTimes(1);
        open[1]?.settle();
        await settle(card);
        reconnect();
        await settle(card);
        await settle(other);
        expect(subscribeMessage).toHaveBeenCalledTimes(3);
        open[2]?.settle();
        open[2]?.send({ ...RUNNING, left: -9 });
        await frame(card);
        await frame(other);
        expect([first(card), first(other)]).toEqual(["−9 dB", "−9 dB"]);
        card.remove();
        other.remove();
        await settle(card);
        expect(unsubscribe).toHaveBeenCalledTimes(3);
        expect(ready.size).toBe(0);
    });

    it("is refused for every card, and is not kept", async () => {
        const { card, hass, subscribeMessage, unsubscribe, open } = await start();
        const other = await join(hass);
        await show(card);
        expect(subscribeMessage).toHaveBeenCalledTimes(1);
        open[0]?.settle({ code: "unknown_command" });
        await settle(card);
        await settle(other);
        expect(has(card, ".input-level")).toBe(false);
        expect(textOf(other, ".meter-state")).toBe("Unavailable");
        expect(unsubscribe).not.toHaveBeenCalled();

        const third = await join(hass);
        seen.at(-1)?.(true);
        await settle(third);
        expect(subscribeMessage).toHaveBeenCalledTimes(2);
        open[1]?.settle();
        open[1]?.send(RUNNING);
        await frame(third);
        expect(first(third)).toBe("−30 dB");
    });

    it("stays for the others if a card leaves before it exists", async () => {
        const { card, hass, subscribeMessage, unsubscribe, open } = await start();
        const other = await join(hass);
        await show(card);
        card.remove();
        open[0]?.settle();
        await settle(other);
        expect(unsubscribe).not.toHaveBeenCalled();
        open[0]?.send(RUNNING);
        await frame(other);
        expect(first(other)).toBe("−30 dB");
        expect(subscribeMessage).toHaveBeenCalledTimes(1);
        other.remove();
        await settle(other);
        expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it("is not shared between two devices", async () => {
        const hass = createFullHass({}, {});
        const { subscribeMessage, open } = connect(hass);
        const card = await join(hass);
        const other = await join(hass, LEVEL, OTHER_DEVICE);
        await show(card);
        expect(subscribeMessage.mock.calls.map((call) => call[1])).toEqual(
            [DEVICE, OTHER_DEVICE].map((device) => ({
                type: "topping_control/subscribe_input_level",
                entity_id: entityId("sensor.input", device),
            })),
        );
        open.forEach((line) => line.settle());
        open[1]?.send(RUNNING);
        await frame(other);
        expect([first(card), first(other)]).toEqual(["", "−30 dB"]);
    });
});

describe("the card with only the input level", () => {
    const all = (card: BaseCard, selector: string) => [
        ...(card.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
    ];

    it("is complete before there is a level", async () => {
        const { card } = await start({}, LEVEL);
        expect(textOf(card, "h2.name")).toBe("Input level");
        expect(find(card, ".input-level.large").classList.contains("idle")).toBe(true);
        expect(textOf(card, ".meter-state")).toBe("Waiting for the device");
        expect(all(card, ".meter-row")).toHaveLength(2);
        expect(all(card, ".bands .meter")).toHaveLength(30);
        expect(all(card, ".meter-value").map((item) => item.textContent)).toEqual(["", ""]);
        expect(has(card, "button, input, select")).toBe(false);
    });

    it("has a scale from 0 to −60 dB, and the frequencies of the device", async () => {
        const { card, open } = await start({}, LEVEL);
        const scale = all(card, ".levels span");
        expect(scale.map((item) => item.textContent)).toEqual(["0", "−20", "−40", "−60"]);
        const heights = scale.map((item) => Number(item.style.getPropertyValue("--y")));
        expect(heights[0]).toBeCloseTo(0, 9);
        expect(heights[1]).toBeCloseTo(1 / 3, 9);
        expect(heights[3]).toBeCloseTo(1, 9);
        await show(card);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        await frame(card);
        expect(find(card, ".input-level").classList.contains("idle")).toBe(false);
        expect(has(card, ".meter-state")).toBe(false);
        expect(textOf(card, ".meter-value")).toBe("−30 dB");
        expect(all(card, ".bands .meter")[0]?.title).toBe("39 Hz");
        expect(all(card, ".band-names span")[0]?.textContent).toBe("39");
        expect(all(card, ".bands .meter")[0]?.style.getPropertyValue("--level")).toBe("0.25");
    });

    it.each([
        ["standby", "The device is in standby. Turn it on to use the other controls."],
        ["no_connection", "There is no connection to the device."],
        ["fresh_connection", "The input level needs the persistent connection."],
        ["no_data", "The device is not sending an input level at the moment."],
        ["new_reason", "Unavailable"],
    ])("stays and says why there is no level: %s", async (reason, words) => {
        const { card, open } = await start({}, LEVEL, {
            "sensor.control_state": { state: "standby" },
        });
        await show(card);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        await frame(card);
        open[0]?.send({ state: "unavailable", reason });
        await frame(card);
        expect(textOf(card, ".meter-state")).toContain(words);
        expect(textOf(card, ".meter-value")).toBe("");
        expect(find(card, ".input-level").classList.contains("idle")).toBe(true);
        // The card itself does not say it a second time.
        expect(textOf(card, ".notice")).toBe("");
    });

    it("says that it is unavailable if the integration refuses it", async () => {
        const { card, open } = await start({}, LEVEL);
        await show(card);
        open[0]?.settle({ code: "unknown_command" });
        await settle(card);
        expect(textOf(card, ".meter-state")).toBe("Unavailable");
    });

    it("says that it is unavailable without the sensor of the input", async () => {
        const { card, subscribeMessage } = await start({}, LEVEL, { "sensor.input": null });
        await show(card);
        expect(textOf(card, ".meter-state")).toBe("Unavailable");
        expect(subscribeMessage).not.toHaveBeenCalled();
    });

    it("stays without a connection to Home Assistant, and says so", async () => {
        const { card, hass, open } = await start({}, LEVEL);
        await show(card);
        open[0]?.settle();
        open[0]?.send(RUNNING);
        await frame(card);
        card.hass = { ...hass, connected: false };
        await frame(card);
        expect(textOf(card, ".notice")).toContain("no connection to Home Assistant");
        expect(has(card, ".input-level.large.idle")).toBe(true);
        expect(textOf(card, ".meter-value")).toBe("");
    });
});
