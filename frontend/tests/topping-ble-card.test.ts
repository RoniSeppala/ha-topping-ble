// @vitest-environment happy-dom
import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { ToppingBleCard } from "../src/topping-ble-card";
import type { CardConfig } from "../src/types";
import { createHass } from "./helpers";

// npm runs the tests from frontend/.
const bundle = readFileSync(
    "../custom_components/topping_ble/frontend/topping-ble-card.js",
    "utf8",
);

function createCard(): ToppingBleCard {
    return document.createElement("topping-ble-card") as ToppingBleCard;
}

describe("registration", () => {
    it("registers the custom element", () => {
        expect(customElements.get("topping-ble-card")).toBe(ToppingBleCard);
    });

    it("stays registered once when the module is loaded again", async () => {
        vi.resetModules();
        const reloaded = await import("../src/topping-ble-card");
        expect(reloaded.ToppingBleCard).not.toBe(ToppingBleCard);
        expect(customElements.get("topping-ble-card")).toBe(ToppingBleCard);
        const shared = {
            documentationURL: "https://github.com/RoniSeppala/ha-topping-ble",
            preview: true,
        };
        expect(window.customCards).toEqual([
            {
                type: "topping-ble-card",
                name: "TOPPING BLE",
                description: "Controls a TOPPING DX5 II.",
                ...shared,
            },
            {
                type: "topping-ble-compact-card",
                name: "TOPPING BLE compact",
                description: "Power, volume, input and output in little space.",
                ...shared,
            },
            {
                type: "topping-ble-medium-card",
                name: "TOPPING BLE medium",
                description: "Adds the PEQ with its curve, high gain and crossfeed.",
                ...shared,
            },
            {
                type: "topping-ble-expanded-card",
                name: "TOPPING BLE expanded",
                description:
                    "A full control panel with a volume dial, sound and display settings.",
                ...shared,
            },
            {
                type: "topping-ble-dial-card",
                name: "TOPPING BLE dial",
                description: "A large volume dial with power and mute.",
                ...shared,
            },
            {
                type: "topping-ble-remote-card",
                name: "TOPPING BLE remote",
                description: "Works like a remote control, with the buttons A, B, C1 and C2.",
                ...shared,
            },
            {
                type: "topping-ble-peq-card",
                name: "TOPPING BLE PEQ",
                description: "Shows and changes the filters of the active PEQ slot, and shows the input level.",
                ...shared,
            },
            {
                type: "topping-ble-settings-card",
                name: "TOPPING BLE settings",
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
            const config = { type: "custom:topping-ble-card", ...options };
            expect(() => createCard().setConfig(config as unknown as CardConfig)).toThrow(
                "must be text",
            );
        },
    );

    it("accepts a configuration without a device", () => {
        expect(() => createCard().setConfig({ type: "custom:topping-ble-card" })).not.toThrow();
    });

    it("accepts frozen configurations again and again, also without hass", async () => {
        const card = createCard();
        document.body.append(card);
        const config = { type: "custom:topping-ble-card", device_id: "device-a" };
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
        const form = ToppingBleCard.getConfigForm();
        expect(form.schema).toEqual([
            {
                name: "device_id",
                required: true,
                selector: { device: { filter: { integration: "topping_ble" } } },
            },
            { name: "name", selector: { text: {} } },
        ]);
        expect(form.schema.map((field) => form.computeLabel(field))).toEqual(["Device", "Name"]);
        expect(form.computeLabel({ name: "other" })).toBeUndefined();
    });

    it("suggests the first device of the integration", () => {
        expect(ToppingBleCard.getStubConfig(createHass({}, {}))).toEqual({
            device_id: "device-b",
        });
        const hass = createHass();
        expect(ToppingBleCard.getStubConfig(hass)).toEqual({ device_id: "device-a" });
        hass.entities = { "number.decoy": hass.entities["number.decoy"] };
        expect(ToppingBleCard.getStubConfig(hass)).toEqual({});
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
        expect(code).toContain("topping-ble-card");
        // import.meta is only the address of the bundle, next to which the texts are.
        expect(code).not.toMatch(/\bimport\b(?!\.meta\.url\b)|\bfrom\s*["'`]/);
    });
});
