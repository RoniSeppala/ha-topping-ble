// @vitest-environment happy-dom
import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import "../src/topping-control-card";
import { ToppingControlSmallCard } from "../src/small-card";
import type { CardConfig } from "../src/types";
import { createHass } from "./helpers";

// npm runs the tests from frontend/.
const bundle = readFileSync(
    "../custom_components/topping_control/frontend/topping-control-card.js",
    "utf8",
);

function createCard(): ToppingControlSmallCard {
    return document.createElement("topping-control-small-card") as ToppingControlSmallCard;
}

/** Every card in the order of the picker. */
const CARDS = [
    ["small", "Power, volume, input and output in little space."],
    ["dial", "A large volume dial, with input and output."],
    ["medium", "Volume, input and output, and the PEQ with its curve, high gain and crossfeed."],
    [
        "large",
        "Everything for listening: a volume dial, inputs, outputs, sound and the buttons A, B, C1 and C2.",
    ],
    [
        "wide",
        "A control panel for a wide section or a whole page, with the PEQ curve and the input level.",
    ],
    ["peq", "Extra card: shows and changes the filters of the active PEQ slot.", "PEQ"],
    [
        "level",
        "Extra card: the level and the spectrum of the input signal, in large.",
        "input level",
    ],
    ["settings", "Extra card: the settings of the device in four tabs."],
    ["buttons", "Extra card: the buttons A, B, C1 and C2 of the remote control."],
] as const;

describe("registration", () => {
    it("registers the custom elements", () => {
        expect(customElements.get("topping-control-small-card")).toBe(ToppingControlSmallCard);
        for (const [name] of CARDS) {
            expect(customElements.get(`topping-control-${name}-card`)).toBeDefined();
        }
    });

    it.each(["", "compact-", "expanded-", "remote-"])("has no card with the old name %j", (name) => {
        expect(customElements.get(`topping-control-${name}card`)).toBeUndefined();
    });

    it("stays registered once when the module is loaded again", async () => {
        vi.resetModules();
        await import("../src/topping-control-card");
        const reloaded = await import("../src/small-card");
        expect(reloaded.ToppingControlSmallCard).not.toBe(ToppingControlSmallCard);
        expect(customElements.get("topping-control-small-card")).toBe(ToppingControlSmallCard);
        expect(window.customCards).toEqual(
            CARDS.map(([type, description, name = type]) => ({
                type: `topping-control-${type}-card`,
                name: `TOPPING Control ${name}`,
                description,
                documentationURL: "https://github.com/RoniSeppala/ha-topping-control",
                preview: true,
            })),
        );
    });
});

describe("configuration", () => {
    it.each([undefined, null, "text", 1, []])("rejects %j", (config) => {
        expect(() => createCard().setConfig(config as unknown as CardConfig)).toThrow(
            "must be an object",
        );
    });

    it.each([{ device_id: 1 }, { device_id: null }, { name: 5 }, { name: {} }])(
        "rejects %j",
        (options) => {
            const config = { type: "custom:topping-control-small-card", ...options };
            expect(() => createCard().setConfig(config as unknown as CardConfig)).toThrow(
                "must be text",
            );
        },
    );

    it("accepts a configuration without a device", () => {
        expect(() => createCard().setConfig({ type: "custom:topping-control-small-card" })).not.toThrow();
    });

    it("accepts frozen configurations again and again, also without hass", async () => {
        const card = createCard();
        document.body.append(card);
        const config = { type: "custom:topping-control-small-card", device_id: "device-a" };
        card.setConfig(Object.freeze({ ...config }));
        await card.updateComplete;
        expect(card.shadowRoot?.querySelector("ha-card")).toBeNull();
        card.hass = createHass();
        for (const name of ["First", "Second"]) {
            card.setConfig(Object.freeze({ ...config, name }));
            await card.updateComplete;
            expect(card.shadowRoot?.querySelector(".name")?.textContent).toBe(name);
        }
        card.remove();
    });

    it("describes the editor form", () => {
        const form = ToppingControlSmallCard.getConfigForm();
        expect(form.schema).toEqual([
            {
                name: "device_id",
                required: true,
                selector: { device: { filter: { integration: "topping_control" } } },
            },
            { name: "name", selector: { text: {} } },
        ]);
        expect(form.schema.map((field) => form.computeLabel(field))).toEqual(["Device", "Name"]);
        expect(form.computeLabel({ name: "other" })).toBeUndefined();
    });

    it("suggests the first device of the integration", () => {
        expect(ToppingControlSmallCard.getStubConfig(createHass({}, {}))).toEqual({
            device_id: "device-b",
        });
        const hass = createHass();
        expect(ToppingControlSmallCard.getStubConfig(hass)).toEqual({ device_id: "device-a" });
        hass.entities = { "number.decoy": hass.entities["number.decoy"] };
        expect(ToppingControlSmallCard.getStubConfig(hass)).toEqual({});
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
        for (const [name] of CARDS) {
            expect(code).toContain(`topping-control-${name}-card`);
        }
        // import.meta is only the address of the bundle, next to which the texts are.
        expect(code).not.toMatch(/\bimport\b(?!\.meta\.url\b)|\bfrom\s*["'`]/);
    });
});
