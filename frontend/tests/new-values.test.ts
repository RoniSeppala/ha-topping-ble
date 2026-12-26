// @vitest-environment happy-dom
/** Every test of the cards again, with the option values since v0.9.0. */
import { afterEach, describe, expect, it } from "vitest";

import { createFullHass, DEVICE, find, mount, settle, useNewValues } from "./helpers";

useNewValues();
await import("./card.test");
await import("./themed-cards.test");

afterEach(() => document.body.replaceChildren());

// The other tests take the values from the helpers, so these are written out.
describe("new values", () => {
    it("are sent for gain and crossfeed, and shown with their text", async () => {
        const hass = createFullHass();
        const card = await mount(hass, { device_id: DEVICE }, "topping-control-medium-card");
        find(card, ".chip.gain").click();
        find(card, ".chip.crossfeed").click();
        await settle(card);
        expect(hass.callService.mock.calls.map((call) => call[2])).toEqual([
            { option: "high" },
            { option: "off" },
        ]);
        const expanded = await mount(hass, { device_id: DEVICE }, "topping-control-expanded-card");
        const filter = find<HTMLOptionElement>(expanded, "#filterControl option");
        expect([filter.value, filter.textContent?.trim()]).toEqual([
            "f_1",
            "F-1: Minimum Phase (Default)",
        ]);
    });
});
