/**
 * The volume rules. A level that is too loud can injure a listener, so every
 * target is aligned down to the step grid and never exceeds the ceiling.
 */

import type { HassEntity } from "./types";

export interface VolumeRange {
    min: number;
    step: number;
    /** The loudest level that may be requested. */
    ceiling: number;
    /** The level of the entity, which can be above the ceiling. */
    level: number;
    /** Whether a maximum is set. Without one, the volume only goes down. */
    limited: boolean;
}

function finite(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** Read a state as a number, or nothing for any other text. */
export function parseLevel(state: string | undefined): number | undefined {
    // Adding 0 turns a negative zero into zero.
    return state !== undefined && /^-?\d+(\.\d+)?$/.test(state) ? Number(state) + 0 : undefined;
}

export function readStep(entity: HassEntity | undefined): number | undefined {
    const step = finite(entity?.attributes["step"]);
    return step !== undefined && step > 0 ? step : undefined;
}

function alignDown(value: number, min: number, step: number): number {
    // The small addition keeps a level that is on the grid from losing a step.
    const steps = Math.floor((value - min) / step + 1e-6);
    // Rounding removes the drift of steps such as 0.1.
    return Math.round((min + steps * step) * 1e6) / 1e6 + 0;
}

/** Read the range of the volume entity, or nothing if any part is unusable. */
export function readVolume(entity: HassEntity | undefined): VolumeRange | undefined {
    const level = parseLevel(entity?.state);
    const min = finite(entity?.attributes["min"]);
    const max = finite(entity?.attributes["max"]);
    const step = readStep(entity);
    if (level === undefined || min === undefined || max === undefined || step === undefined) {
        return undefined;
    }
    const limit = finite(entity?.attributes["effective_maximum_db"]);
    const ceiling = alignDown(Math.min(max, limit ?? level), min, step);
    return ceiling < min ? undefined : { min, step, ceiling, level, limited: limit !== undefined };
}

/** The level that a request may ask for: on the grid and within the range. */
export function clampLevel(range: VolumeRange, value: number): number {
    const aligned = alignDown(value, range.min, range.step);
    return Math.max(range.min, Math.min(aligned, range.ceiling));
}

/** The target of a step from a level, or nothing if there is no such step. */
export function stepTarget(
    range: VolumeRange,
    from: number,
    direction: 1 | -1,
): number | undefined {
    const target = clampLevel(range, from + direction * range.step);
    return (target - from) * direction > 0 ? target : undefined;
}
