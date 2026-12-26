import { describe, expect, it } from "vitest";

import { type PeqFilter, levelAt, readResponse } from "../src/peq-curve";
import {
    type Channel,
    type Filter,
    type PeqSlot,
    applyEdit,
    boostOf,
    isPermitted,
    positionOf,
    readLimits,
    readSlot,
    sameChannels,
    snap,
    valueAt,
    valueByKeys,
} from "../src/peq-slot";

const LIMITS = {
    gain: { min: -12, max: 12, step: 0.1 },
    frequency: { min: 20, max: 20000, step: 1 },
    q: { min: 0.1, max: 15, step: 0.01 },
    types: ["peaking", "low_pass", "high_pass", "low_shelf", "high_shelf"],
    maximum_boost: 0.0,
};

function on(type: Filter["type"], gain: number, q: number): Filter {
    return { enabled: true, type, frequency: 1000, gain, q };
}

function slotOf(left: Channel, right: Channel = left): PeqSlot {
    return { slot: "EQ1", left, right };
}

describe("low-pass and high-pass", () => {
    const one = (type: PeqFilter["type"], q: number) => ({
        gain: 0,
        filters: [{ type, gain: 0, frequency: 1000, q }],
    });

    it.each(["low_pass", "high_pass"] as const)("%s has 20 log Q at its corner", (type) => {
        expect(levelAt(one(type, 0.7071), 1000)).toBeCloseTo(-3.01, 2);
        for (const [q, level] of [
            [1, 0],
            [2, 6.0206],
            [0.5, -6.0206],
            [10, 20],
        ] as const) {
            expect(levelAt(one(type, q), 1000)).toBeCloseTo(level, 3);
        }
    });

    it("let their own side through and fall with 12 dB per octave on the other one", () => {
        expect(levelAt(one("low_pass", 0.7071), 1)).toBeCloseTo(0, 6);
        expect(levelAt(one("high_pass", 0.7071), 1e6)).toBeCloseTo(0, 6);
        // Butterworth: -10 log(1 + 10^4) one decade away.
        expect(levelAt(one("low_pass", Math.SQRT1_2), 10_000)).toBeCloseTo(-40.0004, 3);
        expect(levelAt(one("high_pass", Math.SQRT1_2), 100)).toBeCloseTo(-40.0004, 3);
    });

    it("are read from the attributes", () => {
        const filters = [
            { enabled: true, type: "low_pass", gain: 0, frequency: 1000, q: 1 },
        ];
        expect(readResponse({ preamp: { enabled: true, gain: 0 }, filters })?.filters).toHaveLength(1);
    });
});

describe("the boost", () => {
    // The table of the contract with the integration.
    it.each<[string, Channel, number]>([
        ["-6, PK +6, LS +3", [{ enabled: true, gain: -6 }, on("peaking", 6, 1), on("low_shelf", 3, 0.7)], 3],
        ["-6 off, PK +6", [{ enabled: false, gain: -6 }, on("peaking", 6, 1)], 6],
        ["LP Q 1", [{ enabled: true, gain: 0 }, on("low_pass", 0, 1)], 3.0103],
        ["-4, LS +3 Q 1", [{ enabled: true, gain: -4 }, on("low_shelf", 3, 1)], 2.0103],
        ["HS -3 Q 0.71", [{ enabled: true, gain: 0 }, on("high_shelf", -3, 0.71)], 0.0355],
        ["-12, PK +6", [{ enabled: true, gain: -12 }, on("peaking", 6, 1)], 0],
        ["+2 off", [{ enabled: false, gain: 2 }, on("peaking", -6, 1)], 2],
    ])("of %s", (_name, channel, boost) => {
        expect(boostOf(channel)).toBeCloseTo(boost, 3);
    });

    it("is not known with a filter that is on and not known", () => {
        const preamp = { enabled: true, gain: 0 };
        for (const change of [{ type: undefined }, { gain: undefined }, { q: 0 }, { enabled: undefined }]) {
            expect(boostOf([preamp, { ...on("peaking", 0, 1), ...change }])).toBeUndefined();
        }
        expect(boostOf([preamp, { enabled: false }])).toBe(0);
        expect(boostOf([{ enabled: true }, on("peaking", 0, 1)])).toBeUndefined();
    });

    it("decides for each channel by itself", () => {
        const quiet = [{ enabled: true, gain: 0 }, on("peaking", 0, 1)];
        const loud = [{ enabled: true, gain: 0 }, on("peaking", 6, 1)];
        const louder = [{ enabled: true, gain: 0 }, on("peaking", 6.1, 1)];
        const unknown = [{ enabled: true, gain: 0 }, on(undefined, 0, 1)];
        expect(isPermitted(slotOf(quiet), slotOf(loud), 0)).toBe(false);
        expect(isPermitted(slotOf(quiet), slotOf(loud), 6)).toBe(true);
        expect(isPermitted(slotOf(loud), slotOf(quiet), 0)).toBe(true);
        // Not higher than it is, though above the limit.
        expect(isPermitted(slotOf(loud), slotOf(loud), 0)).toBe(true);
        expect(isPermitted(slotOf(loud), slotOf(louder), 0)).toBe(false);
        // The loud right channel does not permit the left one to rise.
        expect(isPermitted(slotOf(quiet, loud), slotOf(loud, loud), 0)).toBe(false);
        expect(isPermitted(slotOf(quiet), slotOf(unknown), 12)).toBe(false);
        // Rounded to 0.1 dB, 0.036 is within 0.
        const shelf = [{ enabled: true, gain: 0 }, on("high_shelf", -3, 0.71)];
        expect(isPermitted(slotOf(quiet), slotOf(shelf), 0)).toBe(true);
    });
});

describe("an edit", () => {
    const slot = slotOf([{ enabled: true, gain: -3 }, on("peaking", 5, 1)]);
    const edit = { slot: "EQ1", channel: "both", number: 1 } as const;

    it("changes only its values and channels", () => {
        const after = applyEdit(slot, { ...edit, channel: "left", changes: { q: 2 } });
        expect(after.left[1]).toEqual({ ...slot.left[1], q: 2 });
        expect(after.left[0]).toEqual(slot.left[0]);
        expect(after.right).toEqual(slot.right);
        expect(sameChannels(after)).toBe(false);
        expect(applyEdit(slot, { ...edit, slot: "EQ2", changes: { q: 2 } })).toBe(slot);
    });

    it("of the type sets the gain to 0, as the device does", () => {
        for (const type of ["low_shelf", "low_pass"] as const) {
            expect(applyEdit(slot, { ...edit, changes: { type } }).left[1]?.gain).toBe(0);
        }
        expect(applyEdit(slot, { ...edit, changes: { type: "peaking" } }).left[1]?.gain).toBe(5);
    });
});

describe("the attributes", () => {
    const channel = { preamp: { enabled: true, gain: 0 }, filters: [{ enabled: true, type: "high_shelf", gain: 1, frequency: 100, q: 1 }] };

    it("give the slot", () => {
        expect(readSlot({ slot: "EQ3", left: channel, right: channel })).toEqual({
            slot: "EQ3",
            left: [{ enabled: true, gain: 0 }, { enabled: true, type: "high_shelf", gain: 1, frequency: 100, q: 1 }],
            right: [{ enabled: true, gain: 0 }, { enabled: true, type: "high_shelf", gain: 1, frequency: 100, q: 1 }],
        });
        for (const bad of [
            undefined,
            {},
            { slot: null, left: channel, right: channel },
            { slot: 1, left: channel, right: channel },
            { slot: "EQ1", left: channel, right: null },
            { slot: "EQ1", left: channel, right: { ...channel, filters: [] } },
            { slot: "EQ1", left: channel, right: { ...channel, filters: "x" } },
        ]) {
            expect(readSlot(bad)).toBeUndefined();
        }
    });

    it("give the limits, or nothing if one is missing or impossible", () => {
        expect(readLimits(LIMITS)?.maximumBoost).toBe(0);
        expect(readLimits({ ...LIMITS, types: ["peaking", "notch", 3] })?.types).toEqual(["peaking"]);
        for (const bad of [
            undefined,
            null,
            {},
            { ...LIMITS, maximum_boost: null },
            { ...LIMITS, gain: { min: 1, max: 1, step: 1 } },
            { ...LIMITS, frequency: { min: 0, max: 100, step: 1 } },
            { ...LIMITS, q: { min: 0.1, max: 15, step: 0 } },
            { ...LIMITS, types: undefined },
        ]) {
            expect(readLimits(bad)).toBeUndefined();
        }
    });
});

describe("the slider", () => {
    it("is logarithmic for the frequency", () => {
        expect(positionOf("frequency", LIMITS.frequency, 632.4555)).toBeCloseTo(0.5, 6);
        expect(valueAt("frequency", LIMITS.frequency, 0.5)).toBe(632);
        expect(valueAt("frequency", LIMITS.frequency, 0)).toBe(20);
        expect(valueAt("frequency", LIMITS.frequency, 1)).toBe(20000);
        expect(valueAt("gain", LIMITS.gain, 0.5)).toBe(0);
    });

    it("gives only values of the device", () => {
        expect(snap(LIMITS.gain, 0.30000001)).toBe(0.3);
        expect(snap(LIMITS.gain, 99)).toBe(12);
        expect(Object.is(snap(LIMITS.gain, -0.01), 0)).toBe(true);
        for (let i = 0; i <= 1000; i++) {
            const gain = valueAt("gain", LIMITS.gain, i / 1000);
            expect(gain).toBe(Number(gain.toFixed(1)));
        }
    });

    it("moves by at least one step with a key", () => {
        expect(valueByKeys("frequency", LIMITS.frequency, 20, 1)).toBe(21);
        expect(valueByKeys("frequency", LIMITS.frequency, 1000, -1)).toBe(990);
        expect(valueByKeys("gain", LIMITS.gain, 0, 1)).toBe(0.1);
        expect(valueByKeys("q", LIMITS.q, 0.1, -1)).toBe(0.1);
        expect(valueByKeys("q", LIMITS.q, 0.71, 1)).toBe(0.72);
    });
});
