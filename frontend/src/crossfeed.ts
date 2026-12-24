/** The crossfeed as one list, although the device has one setting for each kind. */

import type { EntityRole } from "./entities";
import type { Value } from "./values";

/** The entry of the list that turns the crossfeed off. It is never sent. */
export const OFF = "Off";

export type CrossfeedKind = Extract<Value, "cPresets" | "sPresets">;

export interface CrossfeedPreset {
    /** The name that the device uses for the choice. */
    name: string;
    value: Value;
    kind: CrossfeedKind;
    role: Extract<EntityRole, "crossfeedCControl" | "crossfeedSControl">;
}

/** The options of the two selectors, of which only the one of the active kind is available. */
export const CROSSFEED_PRESETS: readonly CrossfeedPreset[] = [
    { name: "C1", value: "c1", kind: "cPresets", role: "crossfeedCControl" },
    { name: "C2", value: "c2", kind: "cPresets", role: "crossfeedCControl" },
    { name: "S1", value: "s1", kind: "sPresets", role: "crossfeedSControl" },
    { name: "S2", value: "s2", kind: "sPresets", role: "crossfeedSControl" },
    { name: "S3", value: "s3", kind: "sPresets", role: "crossfeedSControl" },
    { name: "S4", value: "s4", kind: "sPresets", role: "crossfeedSControl" },
];
