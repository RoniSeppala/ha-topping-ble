/** Calculates the frequency response of a PEQ slot from the filters that the device reports. */

const FILTER_TYPES = ["Peaking", "Low-pass", "High-pass", "Low shelf", "High shelf"] as const;

export interface PeqFilter {
    type: (typeof FILTER_TYPES)[number];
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
    const { gain_enabled: gainEnabled, gain_db: gainDb, filters } = channel as Record<string, unknown>;
    if (typeof gainEnabled !== "boolean" || !Array.isArray(filters)) {
        return undefined;
    }
    if (gainEnabled && !isNumber(gainDb)) {
        return undefined;
    }
    const response: PeqResponse = { gain: gainEnabled ? (gainDb as number) : 0, filters: [] };
    for (const item of filters as (Record<string, unknown> | null)[]) {
        if (item?.["enabled"] === false) {
            continue;
        }
        const { enabled, type, gain_db: gain, frequency_hz: frequency, q } = item ?? {};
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

function isFilterType(value: unknown): value is PeqFilter["type"] {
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
    if (type === "Low-pass" || type === "High-pass") {
        const passed = type === "Low-pass" ? 1 : w2;
        return 20 * Math.log10(passed / Math.hypot(1 - w2, w / q));
    }
    const a = 10 ** (gain / 40);
    // Numerator and denominator at s = jw, as real and imaginary part.
    let above: [number, number];
    let below: [number, number];
    if (type === "Peaking") {
        above = [1 - w2, (w * a) / q];
        below = [1 - w2, w / (a * q)];
    } else {
        const slope = (Math.sqrt(a) / q) * w;
        const low: [number, number] = [a - w2, slope];
        const high: [number, number] = [1 - a * w2, slope];
        [above, below] = type === "Low shelf" ? [low, high] : [high, low];
    }
    const ratio = Math.hypot(...above) / Math.hypot(...below);
    return 20 * Math.log10(ratio * (type === "Peaking" ? 1 : a));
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
