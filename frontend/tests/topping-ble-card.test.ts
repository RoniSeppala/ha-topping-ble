// @vitest-environment happy-dom
import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { ToppingBleCard } from "../src/topping-ble-card";
import type { CardConfig } from "../src/types";

// npm runs the tests from frontend/.
const bundle = readFileSync(
    "../custom_components/topping_ble/frontend/topping-ble-card.js",
    "utf8",
);

function createCard(): ToppingBleCard {
    return document.createElement("topping-ble-card") as ToppingBleCard;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe("registration", () => {
    it("registers the custom element", () => {
        expect(customElements.get("topping-ble-card")).toBe(ToppingBleCard);
    });

    it("stays registered once when the module is loaded again", async () => {
        vi.resetModules();
        const reloaded = await import("../src/topping-ble-card");
        expect(reloaded.ToppingBleCard).not.toBe(ToppingBleCard);
        expect(customElements.get("topping-ble-card")).toBe(ToppingBleCard);
        expect(window.customCards).toEqual([
            {
                type: "topping-ble-card",
                name: "TOPPING BLE",
                description: "Controls a TOPPING DX5 II.",
                documentationURL: "https://github.com/RoniSeppala/ha-topping-ble",
            },
        ]);
    });
});

describe("configuration", () => {
    it.each([undefined, null, "text", 1, []])("rejects %j", (config) => {
        expect(() => createCard().setConfig(config as unknown as CardConfig)).toThrow(
            "must be an object",
        );
    });

    it("accepts an object", () => {
        expect(() => createCard().setConfig({ type: "custom:topping-ble-card" })).not.toThrow();
    });
});

describe("layout", () => {
    it("reports its size", () => {
        expect(createCard().getCardSize()).toBe(1);
        expect(createCard().getGridOptions()).toEqual({ columns: 12, min_columns: 6 });
    });

    it("renders the placeholder", async () => {
        const card = createCard();
        card.setConfig({ type: "custom:topping-ble-card" });
        document.body.append(card);
        await card.updateComplete;
        expect(card.shadowRoot?.querySelector("ha-card")?.textContent).toBe("TOPPING DX5 II");
    });
});

describe("committed bundle", () => {
    it("starts with the generated-file notice and keeps the Lit licence", () => {
        expect(bundle).toMatch(/^\/\* Generated from frontend\/ .* Do not edit\. \*\/\n/);
        expect(bundle).toContain("SPDX-License-Identifier: BSD-3-Clause");
    });

    it("imports nothing at runtime", () => {
        const end = bundle.indexOf("\n/*! Bundled license information:");
        expect(end).toBeGreaterThan(0);
        const code = bundle.slice(bundle.indexOf("\n") + 1, end);
        expect(code).toContain("topping-ble-card");
        expect(code).not.toMatch(/\bimport\b|\bfrom\s*["'`]/);
    });
});
