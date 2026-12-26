// @vitest-environment happy-dom
import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { ToppingControlCard } from "../src/topping-control-card";
import type { CardConfig } from "../src/types";
import { createHass } from "./helpers";

// npm runs the tests from frontend/.
const bundle = readFileSync(
    "../custom_components/topping_control/frontend/topping-control-card.js",
    "utf8",
);

function createCard(): ToppingControlCard {
    return document.createElement("topping-control-card") as ToppingControlCard;
}

describe("registration", () => {
    it("registers the custom element", () => {
        expect(customElements.get("topping-control-card")).toBe(ToppingControlCard);
    });

    it("stays registered once when the module is loaded again", async () => {
        vi.resetModules();
        const reloaded = await import("../src/topping-control-card");
        expect(reloaded.ToppingControlCard).not.toBe(ToppingControlCard);
        expect(customElements.get("topping-control-card")).toBe(ToppingControlCard);
        const shared = {
            documentationURL: "https://github.com/RoniSeppala/ha-topping-control",
            preview: true,
        };
        expect(window.customCards).toEqual([
            {
                type: "topping-control-card",
                name: "TOPPING Control",
                description: "Controls a TOPPING DX5 II.",
                ...shared,
            },
            {
                type: "topping-control-compact-card",
                name: "TOPPING Control compact",
                description: "Power, volume, input and output in little space.",
                ...shared,
            },
            {
                type: "topping-control-medium-card",
                name: "TOPPING Control medium",
                description: "Adds the PEQ with its curve, high gain and crossfeed.",
                ...shared,
            },
            {
                type: "topping-control-expanded-card",
                name: "TOPPING Control expanded",
                description:
                    "A full control panel with a volume dial, sound and display settings.",
                ...shared,
            },
            {
                type: "topping-control-dial-card",
                name: "TOPPING Control dial",
                description: "A large volume dial with power and mute.",
                ...shared,
            },
            {
                type: "topping-control-remote-card",
                name: "TOPPING Control remote",
                description: "Works like a remote control, with the buttons A, B, C1 and C2.",
                ...shared,
            },
            {
                type: "topping-control-peq-card",
                name: "TOPPING Control PEQ",
                description: "Shows and changes the filters of the active PEQ slot, and shows the input level.",
                ...shared,
            },
            {
                type: "topping-control-settings-card",
                name: "TOPPING Control settings",
                description: "The settings of the device in four tabs.",
                ...shared,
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

    it.each([{ device_id: 1 }, { device_id: null }, { name: 5 }, { name: {} }])(
        "rejects %j",
        (options) => {
            const config = { type: "custom:topping-control-card", ...options };
            expect(() => createCard().setConfig(config as unknown as CardConfig)).toThrow(
                "must be text",
            );
        },
    );

    it("accepts a configuration without a device", () => {
        expect(() => createCard().setConfig({ type: "custom:topping-control-card" })).not.toThrow();
    });

    it("accepts frozen configurations again and again, also without hass", async () => {
        const card = createCard();
        document.body.append(card);
        const config = { type: "custom:topping-control-card", device_id: "device-a" };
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
        const form = ToppingControlCard.getConfigForm();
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
        expect(ToppingControlCard.getStubConfig(createHass({}, {}))).toEqual({
            device_id: "device-b",
        });
        const hass = createHass();
        expect(ToppingControlCard.getStubConfig(hass)).toEqual({ device_id: "device-a" });
        hass.entities = { "number.decoy": hass.entities["number.decoy"] };
        expect(ToppingControlCard.getStubConfig(hass)).toEqual({});
    });

    it("reports its size", () => {
        expect(createCard().getCardSize()).toBe(5);
        expect(createCard().getGridOptions()).toEqual({ columns: 12, min_columns: 9 });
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
        expect(code).toContain("topping-control-card");
        // import.meta is only the address of the bundle, next to which the texts are.
        expect(code).not.toMatch(/\bimport\b(?!\.meta\.url\b)|\bfrom\s*["'`]/);
    });
});
