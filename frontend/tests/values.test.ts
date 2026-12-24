import { describe, expect, it } from "vitest";

import { choiceName, findOption, isValue } from "../src/values";

describe("option values", () => {
    it.each([
        ["off", "Off"],
        ["low", "Low"],
        ["high", "High"],
        ["cPresets", "C presets"],
        ["s4", "S4: bs2b-JanMeier"],
        ["preamp", "PRE"],
        ["dac", "DAC"],
    ] as const)("%s is known by its old label", (value, label) => {
        expect(isValue(label, value)).toBe(true);
        expect(findOption(["Other", label], value)).toBe(label);
    });

    it("finds only what the entity offers", () => {
        expect(findOption(["low", "high"], "high")).toBe("high");
        expect(findOption(["Low", "High"], "high")).toBe("High");
        expect(findOption(["low"], "high")).toBeUndefined();
        expect(findOption(undefined, "high")).toBeUndefined();
        expect(isValue(undefined, "high")).toBe(false);
        expect(isValue("HIGH", "high")).toBe(false);
    });

    it.each([
        ["F-1: Minimum Phase (Default)", "F-1"],
        ["f_8", "F-8"],
        ["C2: Studio", "C2"],
        ["c2", "C2"],
        ["s4", "S4"],
        ["EQ10", "EQ10"],
        ["HPA BAL", "HPA BAL"],
        ["USB", "USB"],
    ])("names %s as the device does: %s", (option, name) => {
        expect(choiceName(option)).toBe(name);
    });
});
