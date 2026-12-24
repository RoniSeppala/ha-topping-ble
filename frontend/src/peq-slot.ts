/**
 * The active PEQ slot as the sensor describes it, what an edit makes of it, and which
 * edits the integration accepts. The integration decides in the end. The cards calculate
 * the same only to say it before something is sent.
 */

import { type PeqResponse, isNumber, readResponse } from "./peq-curve";

/** The names of the filter types, for the actions and in the attributes. */
export const TYPES = {
    peaking: "Peaking",
    low_pass: "Low-pass",
    high_pass: "High-pass",
    low_shelf: "Low shelf",
    high_shelf: "High shelf",
} as const;

export type FilterType = keyof typeof TYPES;

/** A value that can be set with a slider. */
export type Field = "frequency" | "gain" | "q";

/** One filter, or the preamp, which has only a gain. What is not known is undefined. */
export interface Filter {
    enabled?: boolean | undefined;
    type?: FilterType | undefined;
    frequency?: number | undefined;
    gain?: number | undefined;
    q?: number | undefined;
}

/** The preamp, and then the filters by their number. */
export type Channel = readonly Filter[];

export type ChannelChoice = "both" | "left" | "right";

export interface PeqSlot {
    slot: string;
    left: Channel;
    right: Channel;
}

export interface Range {
    min: number;
    max: number;
    step: number;
}

export type Limits = Record<Field, Range> & { types: FilterType[]; maximumBoost: number };

/** One request to change a filter, or the preamp with the number 0. */
export interface Edit {
    slot: string;
    channel: ChannelChoice;
    number: number;
    changes: Filter;
}

function asObject(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function numberOf(value: unknown): number | undefined {
    return isNumber(value) ? value : undefined;
}

function booleanOf(value: unknown): boolean | undefined {
    return typeof value === "boolean" ? value : undefined;
}

function readChannel(value: unknown): Channel | undefined {
    const channel = asObject(value);
    const filters = channel?.["filters"];
    if (!channel || !Array.isArray(filters) || filters.length === 0 || filters.length > 10) {
        return undefined;
    }
    const names = Object.keys(TYPES) as FilterType[];
    return [
        { enabled: booleanOf(channel["gain_enabled"]), gain: numberOf(channel["gain_db"]) },
        ...filters.map((item: unknown): Filter => {
            const filter = asObject(item);
            return {
                enabled: booleanOf(filter?.["enabled"]),
                type: names.find((name) => TYPES[name] === filter?.["type"]),
                frequency: numberOf(filter?.["frequency_hz"]),
                gain: numberOf(filter?.["gain_db"]),
                q: numberOf(filter?.["q"]),
            };
        }),
    ];
}

export function readSlot(attributes: Record<string, unknown> | undefined): PeqSlot | undefined {
    const slot = attributes?.["slot"];
    const left = readChannel(attributes?.["left"]);
    const right = readChannel(attributes?.["right"]);
    return Number.isInteger(slot) && left && right && left.length === right.length
        ? { slot: `EQ${slot as number}`, left, right }
        : undefined;
}

function readRange(value: unknown): Range | undefined {
    const { min, max, step } = asObject(value) ?? {};
    return isNumber(min) && isNumber(max) && isNumber(step) && min < max && step > 0
        ? { min, max, step }
        : undefined;
}

/** The ranges of the integration, or nothing from one that cannot change filters. */
export function readLimits(value: unknown): Limits | undefined {
    const limits = asObject(value);
    const gain = readRange(limits?.["gain"]);
    const frequency = readRange(limits?.["frequency"]);
    const q = readRange(limits?.["q"]);
    const types = limits?.["types"];
    const maximumBoost = limits?.["maximum_boost"];
    if (!gain || !frequency || !q || !Array.isArray(types) || !isNumber(maximumBoost)) {
        return undefined;
    }
    if (frequency.min <= 0 || q.min <= 0) {
        return undefined;
    }
    const known = types.filter(
        (type): type is FilterType => typeof type === "string" && Object.hasOwn(TYPES, type),
    );
    return { gain, frequency, q, types: known, maximumBoost };
}

/** A low-pass or high-pass has no gain. */
export function hasGain(filter: Filter): boolean {
    return filter.type !== "low_pass" && filter.type !== "high_pass";
}

function change(filter: Filter, changes: Filter): Filter {
    const changed = { ...filter, ...changes };
    const newType = changes.type !== undefined && changes.type !== filter.type;
    if ((newType && changes.gain === undefined) || !hasGain(changed)) {
        changed.gain = 0;
    }
    return changed;
}

/** What a slot becomes with an edit. An edit of another slot changes nothing. */
export function applyEdit(slot: PeqSlot, { slot: name, channel, number, changes }: Edit): PeqSlot {
    if (name !== slot.slot) {
        return slot;
    }
    const edited = (filters: Channel): Channel =>
        filters.map((filter, i) => (i === number ? change(filter, changes) : filter));
    return {
        slot: slot.slot,
        left: channel === "right" ? slot.left : edited(slot.left),
        right: channel === "left" ? slot.right : edited(slot.right),
    };
}

export function sameFilter(a: Filter | undefined, b: Filter | undefined): boolean {
    const same = (x: number | undefined, y: number | undefined) =>
        x === y || (x !== undefined && y !== undefined && Math.abs(x - y) < 1e-6);
    return (
        a?.enabled === b?.enabled &&
        a?.type === b?.type &&
        same(a?.frequency, b?.frequency) &&
        same(a?.gain, b?.gain) &&
        same(a?.q, b?.q)
    );
}

/** Whether both channels have the same preamp and filters. */
export function sameChannels({ left, right }: PeqSlot): boolean {
    return left.every((filter, i) => sameFilter(filter, right[i]));
}

/** The largest boost that a channel can cause, in decibels, or nothing if it is not known. */
export function boostOf([preamp, ...filters]: Channel): number | undefined {
    if (preamp?.enabled === undefined || preamp.gain === undefined) {
        return undefined;
    }
    let sum = preamp.enabled || preamp.gain > 0 ? preamp.gain : 0;
    for (const { enabled, type, gain, q } of filters) {
        if (enabled === false) {
            continue;
        }
        if (enabled === undefined || !type || gain === undefined || q === undefined || q <= 0) {
            return undefined;
        }
        const overshoot = type === "peaking" ? 0 : Math.max(0, 20 * Math.log10(Math.SQRT2 * q));
        sum += Math.max(0, gain) + overshoot;
    }
    return Math.max(0, sum);
}

/** The boost of the louder channel. */
export function boostOfSlot({ left, right }: PeqSlot): number | undefined {
    const boosts = [boostOf(left), boostOf(right)];
    return boosts.includes(undefined) ? undefined : Math.max(...(boosts as number[]));
}

/** Whether every channel stays within the permitted boost, or does not get a higher one. */
export function isPermitted(before: PeqSlot, after: PeqSlot, maximum: number): boolean {
    return (["left", "right"] as const).every((channel) => {
        const old = boostOf(before[channel]);
        const boost = boostOf(after[channel]);
        return (
            boost !== undefined &&
            (Math.round(boost * 10) / 10 <= maximum || (old !== undefined && boost <= old + 1e-9))
        );
    });
}

/** The response of a channel, for the curve. */
export function responseOf([preamp, ...filters]: Channel): PeqResponse | undefined {
    return readResponse({
        gain_enabled: preamp?.enabled,
        gain_db: preamp?.gain,
        filters: filters.map(({ enabled, type, gain, frequency, q }) => ({
            enabled,
            type: type && TYPES[type],
            gain_db: gain,
            frequency_hz: frequency,
            q,
        })),
    });
}

/** The nearest value that the device can have. */
export function snap({ min, max, step }: Range, value: number): number {
    const nearest = min + Math.round((value - min) / step) * step;
    // Rounding removes the drift of steps such as 0.1.
    return Math.round(Math.min(max, Math.max(min, nearest)) * 1e6) / 1e6 + 0;
}

/** Hearing is logarithmic for the frequency, and Q is a ratio. */
function isLogarithmic(field: Field): boolean {
    return field !== "gain";
}

/** Where a value is on its slider, from 0 to 1. */
export function positionOf(field: Field, { min, max }: Range, value: number): number {
    const inside = Math.min(max, Math.max(min, value));
    return isLogarithmic(field)
        ? Math.log(inside / min) / Math.log(max / min)
        : (inside - min) / (max - min);
}

export function valueAt(field: Field, range: Range, position: number): number {
    const { min, max } = range;
    return snap(
        range,
        isLogarithmic(field) ? min * (max / min) ** position : min + position * (max - min),
    );
}

/** The value after a number of key presses: steps of the gain, and of about 1 % otherwise. */
export function valueByKeys(field: Field, range: Range, from: number, presses: number): number {
    const value = snap(
        range,
        isLogarithmic(field) ? from * 1.01 ** presses : from + presses * range.step,
    );
    // Close to the low end, 1 % is less than a step.
    return Math.abs(value - from) < range.step * 0.99
        ? snap(range, from + Math.sign(presses) * range.step)
        : value;
}
