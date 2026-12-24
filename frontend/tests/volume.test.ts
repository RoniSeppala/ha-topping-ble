import { describe, expect, it } from "vitest";

import { formatDb, formatNumber } from "../src/text";
import { clampLevel, readVolume, stepTarget } from "../src/volume";

function read(state: string, attributes: Record<string, unknown>) {
    return readVolume({
        entity_id: "number.volume",
        state,
        attributes: { min: -99, max: -20, step: 0.5, effective_maximum_db: -20, ...attributes },
    });
}

describe("the volume range", () => {
    it.each([
        // max, effective maximum, step, expected ceiling
        [-20, -20, 0.5, -20],
        [-20, -30, 0.5, -30],
        [-30, -20, 0.5, -30],
        [-20.5, -20.5, 0.5, -20.5],
        [-20.5, -20.5, 1, -21],
        [0, -0.5, 1, -1],
        [0, 0, 0.5, 0],
        [-20, -20.3, 0.5, -20.5],
        [-99, -99, 1, -99],
    ])("max %d, limit %d and step %d give the ceiling %d", (max, limit, step, ceiling) => {
        expect(read("-60", { max, effective_maximum_db: limit, step })?.ceiling).toBe(ceiling);
    });

    it.each([
        ["no limit", null],
        ["a missing limit", undefined],
        ["a limit that is text", "-10"],
        ["a limit that is not a number", Number.NaN],
    ])("permits no increase with %s", (_name, limit) => {
        const range = read("-40", { max: -30, effective_maximum_db: limit });
        expect(range?.ceiling).toBe(-40);
        expect(range?.limited).toBe(false);
    });

    it.each([
        { min: "-99" },
        { min: undefined },
        { max: "-20" },
        { max: Number.NaN },
        { max: Number.POSITIVE_INFINITY },
        { max: null },
        { step: "0.5" },
        { step: 0 },
        { step: -1 },
        { step: undefined },
        { max: -100 },
    ])("is unusable with %j", (attributes) => {
        expect(read("-40", attributes)).toBeUndefined();
    });

    it.each(["", " ", "loud", "NaN", "Infinity", "-40 dB", "0x10", "1e1"])(
        "is unusable with the state %j",
        (state) => {
            expect(read(state, {})).toBeUndefined();
        },
    );
});

describe("targets", () => {
    const range = { min: -99, step: 0.5, ceiling: -20, level: -40, limited: true };

    it.each([
        [-40, 1, -39.5],
        [-40, -1, -40.5],
        [-20.5, 1, -20],
        [-20, 1, undefined],
        [-10, 1, undefined],
        [-10, -1, -20],
        [-20, -1, -20.5],
        [-19.5, -1, -20],
        [-99, -1, undefined],
        [-98.5, -1, -99],
        [-40.25, 1, -40],
    ] as const)("a step from %d in direction %d is %s", (from, direction, target) => {
        expect(stepTarget(range, from, direction)).toBe(target);
    });

    it.each([
        [-10, -20],
        [0, -20],
        [-20, -20],
        [-30.3, -30.5],
        [-120, -99],
    ])("a release at %d asks for %d", (value, target) => {
        expect(clampLevel(range, value)).toBe(target);
    });

    it("does not drift with a step that is not a binary fraction", () => {
        const fine = { min: -99, step: 0.1, ceiling: -20, level: -40, limited: true };
        expect(stepTarget(fine, -40.3, 1)).toBe(-40.2);
        expect(stepTarget(fine, -40.2, 1)).toBe(-40.1);
        expect(stepTarget(fine, -40.1, 1)).toBe(-40);
    });
});

describe("the level text", () => {
    it.each([
        [-35.5, 0.5, "en-GB", "−35.5\u00a0dB"],
        [-35, 0.5, "en-GB", "−35.0\u00a0dB"],
        [-35, 1, "en-GB", "−35\u00a0dB"],
        [-35.5, 1, "en-GB", "−35.5\u00a0dB"],
        [-35, undefined, "en-GB", "−35.0\u00a0dB"],
        [-35.5, 0.5, "fi", "−35,5\u00a0dB"],
        [-35.5, 0.5, "not a language", "−35.5\u00a0dB"],
        [0, 0.5, "en-GB", "0.0\u00a0dB"],
    ])("formats %d with step %s in %s", (value, step, language, expected) => {
        expect(formatDb(value, step, { language })).toBe(expected);
    });

    // What the frontend of Home Assistant 2026.12.2 shows for each setting of the profile.
    it.each([
        ["language", "de", "−1.234,5", "1.234,57"],
        ["comma_decimal", "de", "−1,234.5", "1,234.57"],
        ["decimal_comma", "en", "−1.234,5", "1.234,57"],
        ["space_comma", "en", "−1\u202f234,5", "1\u202f234,57"],
        ["quote_decimal", "en", "−1'234.5", "1'234.57"],
        ["none", "de", "−1234.5", "1234.57"],
        ["something new", "de", "−1.234,5", "1.234,57"],
        [undefined, "de", "−1.234,5", "1.234,57"],
        ["none", "not a language", "−1234.5", "1234.57"],
    ])("follows the number format %s of a user with %s", (number_format, language, db, number) => {
        const locale = { language, ...(number_format && { number_format }) };
        // The kind of apostrophe depends on the version of the language data.
        expect(formatDb(-1234.5, 0.5, locale).replace("’", "'")).toBe(`${db}\u00a0dB`);
        expect(formatNumber(1234.567, 0, 2, locale).replace("’", "'")).toBe(number);
    });

    it.each([[{ language: "de", number_format: "system" }], [undefined]])(
        "uses the format of the browser for %j",
        (locale) => {
            const browser = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1 });
            expect(formatDb(1234.5, 0.5, locale)).toBe(`${browser.format(1234.5)}\u00a0dB`);
        },
    );

    it("shows no sign for what is rounded to zero", () => {
        expect(formatDb(-0.04, undefined, { language: "en" })).toBe("0.0\u00a0dB");
        expect(formatDb(-0.05, undefined, { language: "en" })).toBe("−0.1\u00a0dB");
    });
});
