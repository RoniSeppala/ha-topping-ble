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
        const peak = filter("Peaking", gain, 1000, 1.41);
        expect(level(peak, 1000)).toBeCloseTo(gain, 9);
        expect(level(peak, 0.01)).toBeCloseTo(0, 6);
        expect(level(peak, 1e8)).toBeCloseTo(0, 6);
    });

    it("a peak has half its gain at the edges of the bandwidth that Q gives", () => {
        // The edges f1 and f2 satisfy f1 * f2 = f0 * f0 and f2 - f1 = f0 / Q.
        const q = 2;
        const upper = 1000 * (1 / (2 * q) + Math.sqrt(1 + 1 / (4 * q * q)));
        const lower = upper - 1000 / q;
        const peak = filter("Peaking", 8, 1000, q);
        expect(level(peak, upper)).toBeCloseTo(4, 9);
        expect(level(peak, lower)).toBeCloseTo(4, 9);
    });

    it.each([-9, 6])("a shelf of %d dB acts on its own side", (gain) => {
        for (const q of [0.5, 0.71, 1.5]) {
            const low = filter("Low shelf", gain, 100, q);
            expect(level(low, 0.001)).toBeCloseTo(gain, 6);
            expect(level(low, 100)).toBeCloseTo(gain / 2, 9);
            expect(level(low, 1e7)).toBeCloseTo(0, 6);
            const high = filter("High shelf", gain, 8000, q);
            expect(level(high, 0.01)).toBeCloseTo(0, 6);
            expect(level(high, 8000)).toBeCloseTo(gain / 2, 9);
            expect(level(high, 1e9)).toBeCloseTo(gain, 6);
        }
    });

    // Calculated with the digital filters of the cookbook at 48 MHz, in another program.
    it.each([
        [filter("Peaking", -6, 1000, 1.41), 500, -1.1406],
        [filter("Peaking", 8, 1000, 2), 1500, 2.2156],
        [filter("Low shelf", 6, 105, 0.7), 200, 0.477],
        [filter("Low shelf", -5, 105, 0.71), 60, -4.5085],
        [filter("High shelf", 4, 8000, 0.7), 5000, 0.5612],
        [filter("High shelf", -3, 8000, 1.2), 12000, -3.4359],
    ])("%j has the known level at %d Hz", (item, frequency, expected) => {
        expect(level(item, frequency)).toBeCloseTo(expected, 3);
    });

    it("adds the filters and the gain", () => {
        const filters = [filter("Peaking", 5, 1000, 1), filter("Peaking", -2, 1000, 3)];
        expect(levelAt({ gain: -4, filters }, 1000)).toBeCloseTo(-1, 9);
    });

    it("samples from 20 Hz to 20 kHz", () => {
        const response = { gain: 1, filters: [filter("Peaking", 6, 632.4555, 1)] };
        const levels = sample(response, 3);
        expect(levels).toHaveLength(3);
        expect(levels[0]).toBeCloseTo(levelAt(response, 20), 9);
        expect(levels[1]).toBeCloseTo(7, 5);
        expect(levels[2]).toBeCloseTo(levelAt(response, 20_000), 9);
    });
});

describe("reading the sensor", () => {
    const valid = { enabled: true, type: "Peaking", gain_db: 3, frequency_hz: 1000, q: 1 };

    it("skips filters that are off, whatever they contain", () => {
        const filters = [valid, { enabled: false, type: null, q: 0 }];
        expect(readResponse({ gain_enabled: true, gain_db: -3, filters })).toEqual({
            gain: -3,
            filters: [filter("Peaking", 3, 1000, 1)],
        });
    });

    it("ignores a gain that is off", () => {
        expect(readResponse({ gain_enabled: false, gain_db: 9, filters: [] })?.gain).toBe(0);
        expect(readResponse({ gain_enabled: false, gain_db: null, filters: [] })?.gain).toBe(0);
    });

    it.each([
        undefined,
        null,
        "text",
        {},
        { gain_enabled: true, gain_db: 1 },
        { gain_enabled: true, gain_db: null, filters: [] },
        { gain_db: 1, filters: [] },
        { gain_enabled: false, filters: "none" },
    ])("knows no response for %j", (channel) => {
        expect(readResponse(channel)).toBeUndefined();
    });

    it.each([
        null,
        {},
        { ...valid, enabled: null },
        { ...valid, type: null },
        { ...valid, type: "Low pass" },
        { ...valid, gain_db: null },
        { ...valid, gain_db: Number.NaN },
        { ...valid, frequency_hz: 0 },
        { ...valid, frequency_hz: "1000" },
        { ...valid, q: 0 },
        { ...valid, q: -1 },
    ])("knows no response with the filter %j", (item) => {
        expect(
            readResponse({ gain_enabled: false, gain_db: 0, filters: [valid, item] }),
        ).toBeUndefined();
    });

    it("compares channels", () => {
        const one = { gain: 1, filters: [filter("Peaking", 3, 1000, 1)] };
        expect(sameResponse(one, structuredClone(one))).toBe(true);
        expect(sameResponse(one, { ...one, gain: 2 })).toBe(false);
    });
});
