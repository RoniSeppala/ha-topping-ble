/** The crossfeed as one list, although the device has one setting for each kind. */

import type { EntityRole } from "./entities";

export const OFF = "Off";

export interface CrossfeedPreset {
    /** The name that the device uses for the choice. */
    name: string;
    label: string;
    type: "C presets" | "S presets";
    role: Extract<EntityRole, "crossfeedCControl" | "crossfeedSControl">;
}

function presets(
    type: CrossfeedPreset["type"],
    role: CrossfeedPreset["role"],
    labels: string[],
): CrossfeedPreset[] {
    return labels.map((label) => ({ name: shortName(label), label, type, role }));
}

/** The options of the two selectors, which are empty while their kind is not active. */
export const CROSSFEED_PRESETS: readonly CrossfeedPreset[] = [
    ...presets("C presets", "crossfeedCControl", ["C1: Small Room", "C2: Studio"]),
    ...presets("S presets", "crossfeedSControl", [
        "S1: Improved",
        "S2: bs2b-Default",
        "S3: bs2b-ChuMoy",
        "S4: bs2b-JanMeier",
    ]),
];

/** The part that names a choice, such as F-1 in "F-1: Minimum Phase (Default)". */
export function shortName(label: string): string {
    return label.split(":", 1)[0] as string;
}
