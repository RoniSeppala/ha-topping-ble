import { describe, expect, it } from "vitest";

import { type PeqFilter, levelAt, readResponse, sameResponse, sample } from "../src/peq-curve";

function filter(type: PeqFilter["type"], gain: number, frequency: number, q: number): PeqFilter {
    return { type, gain, frequency, q };
}

function level(item: PeqFilter, frequency: number): number {
    return levelAt({ gain: 0, filters: [item] }, frequency);
}

describe("filters", () => {
    it.each([-12, -3.5, 0, 6, 12])("a peak of %d dB has its gain only at the centre", (gain) => {
        const peak = filter("peaking", gain, 1000, 1.41);
        expect(level(peak, 1000)).toBeCloseTo(gain, 9);
        expect(level(peak, 0.01)).toBeCloseTo(0, 6);
        expect(level(peak, 1e8)).toBeCloseTo(0, 6);
    });

    it("a peak has half its gain at the edges of the bandwidth that Q gives", () => {
        // The edges f1 and f2 satisfy f1 * f2 = f0 * f0 and f2 - f1 = f0 / Q.
        const q = 2;
        const upper = 1000 * (1 / (2 * q) + Math.sqrt(1 + 1 / (4 * q * q)));
        const lower = upper - 1000 / q;
        const peak = filter("peaking", 8, 1000, q);
        expect(level(peak, upper)).toBeCloseTo(4, 9);
        expect(level(peak, lower)).toBeCloseTo(4, 9);
    });

    it.each([-9, 6])("a shelf of %d dB acts on its own side", (gain) => {
        for (const q of [0.5, 0.71, 1.5]) {
            const low = filter("low_shelf", gain, 100, q);
            expect(level(low, 0.001)).toBeCloseTo(gain, 6);
            expect(level(low, 100)).toBeCloseTo(gain / 2, 9);
            expect(level(low, 1e7)).toBeCloseTo(0, 6);
            const high = filter("high_shelf", gain, 8000, q);
            expect(level(high, 0.01)).toBeCloseTo(0, 6);
            expect(level(high, 8000)).toBeCloseTo(gain / 2, 9);
            expect(level(high, 1e9)).toBeCloseTo(gain, 6);
        }
    });

    // Calculated with the digital filters of the cookbook at 48 MHz, in another program.
    it.each([
        [filter("peaking", -6, 1000, 1.41), 500, -1.1406],
        [filter("peaking", 8, 1000, 2), 1500, 2.2156],
        [filter("low_shelf", 6, 105, 0.7), 200, 0.477],
        [filter("low_shelf", -5, 105, 0.71), 60, -4.5085],
        [filter("high_shelf", 4, 8000, 0.7), 5000, 0.5612],
        [filter("high_shelf", -3, 8000, 1.2), 12000, -3.4359],
    ])("%j has the known level at %d Hz", (item, frequency, expected) => {
        expect(level(item, frequency)).toBeCloseTo(expected, 3);
    });

    it("adds the filters and the gain", () => {
        const filters = [filter("peaking", 5, 1000, 1), filter("peaking", -2, 1000, 3)];
        expect(levelAt({ gain: -4, filters }, 1000)).toBeCloseTo(-1, 9);
    });

    it("samples from 20 Hz to 20 kHz", () => {
        const response = { gain: 1, filters: [filter("peaking", 6, 632.4555, 1)] };
        const levels = sample(response, 3);
        expect(levels).toHaveLength(3);
        expect(levels[0]).toBeCloseTo(levelAt(response, 20), 9);
        expect(levels[1]).toBeCloseTo(7, 5);
        expect(levels[2]).toBeCloseTo(levelAt(response, 20_000), 9);
    });
});

describe("reading the sensor", () => {
    const valid = { enabled: true, type: "peaking", gain: 3, frequency: 1000, q: 1 };

    it("skips filters that are off, whatever they contain", () => {
        const filters = [valid, { enabled: false, type: null, q: 0 }];
        expect(readResponse({ preamp: { enabled: true, gain: -3 }, filters })).toEqual({
            gain: -3,
            filters: [filter("peaking", 3, 1000, 1)],
        });
    });

    it("ignores a gain that is off", () => {
        expect(readResponse({ preamp: { enabled: false, gain: 9 }, filters: [] })?.gain).toBe(0);
        expect(readResponse({ preamp: { enabled: false, gain: null }, filters: [] })?.gain).toBe(0);
    });

    it.each([
        undefined,
        null,
        "text",
        {},
        { preamp: { enabled: true, gain: 1 } },
        { preamp: { enabled: true, gain: null }, filters: [] },
        { preamp: { gain: 1 }, filters: [] },
        { preamp: null, filters: [] },
        { gain_enabled: true, gain_db: 1, filters: [] },
        { preamp: { enabled: false }, filters: "none" },
    ])("knows no response for %j", (channel) => {
        expect(readResponse(channel)).toBeUndefined();
    });

    it.each([
        null,
        {},
        { ...valid, enabled: null },
        { ...valid, type: null },
        { ...valid, type: "Peaking" },
        { ...valid, gain: null },
        { ...valid, gain: Number.NaN },
        { ...valid, frequency: 0 },
        { ...valid, frequency: "1000" },
        { ...valid, q: 0 },
        { ...valid, q: -1 },
    ])("knows no response with the filter %j", (item) => {
        expect(
            readResponse({ preamp: { enabled: false, gain: 0 }, filters: [valid, item] }),
        ).toBeUndefined();
    });

    it("compares channels", () => {
        const one = { gain: 1, filters: [filter("peaking", 3, 1000, 1)] };
        expect(sameResponse(one, structuredClone(one))).toBe(true);
        expect(sameResponse(one, { ...one, gain: 2 })).toBe(false);
    });
});
