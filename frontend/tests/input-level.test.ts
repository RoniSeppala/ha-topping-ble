// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import type { BaseCard } from "../src/base-card";
import { DEVICE, type FakeHass, createFullHass, entityId, find, has, mount, settle, textOf, unavailable, update } from "./helpers";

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
    hass.connection = { subscribeMessage };
    return { subscribeMessage, unsubscribe, open };
}

async function start(config = {}) {
    const hass = createFullHass();
    const line = connect(hass);
    const card = await mount(hass, { device_id: DEVICE, ...config }, "topping-control-peq-card");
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
        expect(unsubscribe).toHaveBeenCalledTimes(2);
        setHidden(false);
        open[2]?.settle();
        await settle(card);
        card.remove();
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

    it("does nothing if it is switched off", async () => {
        const { card, subscribeMessage } = await start({ level: false });
        await show(card);
        expect(subscribeMessage).not.toHaveBeenCalled();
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
