/** Calculates the frequency response of a PEQ slot from the filters that the device reports. */

/** The names of the filter types, in the attributes and in the actions. */
const FILTER_TYPES = ["peaking", "low_pass", "high_pass", "low_shelf", "high_shelf"] as const;

export type FilterType = (typeof FILTER_TYPES)[number];

export interface PeqFilter {
    type: FilterType;
    gain: number;
    frequency: number;
    q: number;
}

export interface PeqResponse {
    gain: number;
    filters: PeqFilter[];
}

export const MIN_HZ = 20;
export const MAX_HZ = 20_000;

/**
 * Read one channel of the sensor. A filter that is on and cannot be calculated
 * makes the whole curve unknown, because a wrong curve is worse than none.
 */
export function readResponse(channel: unknown): PeqResponse | undefined {
    if (typeof channel !== "object" || channel === null) {
        return undefined;
    }
    const { preamp, filters } = channel as Record<string, unknown>;
    const { enabled: isOn, gain: level } = (preamp ?? {}) as Record<string, unknown>;
    if (typeof isOn !== "boolean" || !Array.isArray(filters) || (isOn && !isNumber(level))) {
        return undefined;
    }
    const response: PeqResponse = { gain: isOn ? (level as number) : 0, filters: [] };
    for (const item of filters as (Record<string, unknown> | null)[]) {
        if (item?.["enabled"] === false) {
            continue;
        }
        const { enabled, type, gain, frequency, q } = item ?? {};
        if (
            enabled !== true ||
            !isFilterType(type) ||
            !isNumber(gain) ||
            !isNumber(frequency) ||
            !isNumber(q) ||
            frequency <= 0 ||
            q <= 0
        ) {
            return undefined;
        }
        response.filters.push({ type, gain, frequency, q });
    }
    return response;
}

export function isFilterType(value: unknown): value is FilterType {
    return (FILTER_TYPES as readonly unknown[]).includes(value);
}

export function isNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

/**
 * The level of the response at a frequency, in decibels. The filters are the
 * analogue prototypes of the RBJ audio EQ cookbook, so the result does not depend
 * on the sampling rate.
 */
export function levelAt(response: PeqResponse, frequency: number): number {
    return response.filters.reduce(
        (sum, filter) => sum + filterLevel(filter, frequency),
        response.gain,
    );
}

function filterLevel({ type, gain, frequency: centre, q }: PeqFilter, frequency: number): number {
    const w = frequency / centre;
    const w2 = w * w;
    if (type === "low_pass" || type === "high_pass") {
        const passed = type === "low_pass" ? 1 : w2;
        return 20 * Math.log10(passed / Math.hypot(1 - w2, w / q));
    }
    const a = 10 ** (gain / 40);
    // Numerator and denominator at s = jw, as real and imaginary part.
    let above: [number, number];
    let below: [number, number];
    if (type === "peaking") {
        above = [1 - w2, (w * a) / q];
        below = [1 - w2, w / (a * q)];
    } else {
        const slope = (Math.sqrt(a) / q) * w;
        const low: [number, number] = [a - w2, slope];
        const high: [number, number] = [1 - a * w2, slope];
        [above, below] = type === "low_shelf" ? [low, high] : [high, low];
    }
    const ratio = Math.hypot(...above) / Math.hypot(...below);
    return 20 * Math.log10(ratio * (type === "peaking" ? 1 : a));
}

/** Levels at evenly spaced points of a logarithmic frequency axis. */
export function sample(response: PeqResponse, points: number): number[] {
    return Array.from({ length: points }, (_, i) =>
        levelAt(response, MIN_HZ * (MAX_HZ / MIN_HZ) ** (i / (points - 1))),
    );
}

export function sameResponse(a: PeqResponse, b: PeqResponse): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
}
