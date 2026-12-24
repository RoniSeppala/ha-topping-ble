/** Explains in plain language why something cannot be controlled. */

import { type EntityRole, withValue } from "./entities";
import { fill, text } from "./text";
import type { HassEntity } from "./types";
import { isValue } from "./values";
import { readVolume } from "./volume";

const CONTROLS = [
    "powerControl",
    "muteControl",
    "volumeControl",
    "inputControl",
    "outputControl",
] as const;

export function describeNotice(
    entity: (role: EntityRole) => HassEntity | undefined,
): string | undefined {
    const controlState = withValue(entity("controlState"));
    const code = controlState?.state;
    if (controlState && code !== "available") {
        const detail = controlState.attributes["detail"];
        if (code === "unsupported_setting" && typeof detail === "string" && detail) {
            return fill(text.unsupportedSetting, { detail });
        }
        return Object.hasOwn(text.controlState, code ?? "")
            ? text.controlState[code ?? ""]
            : text.notice.unknownState;
    }
    if (!controlState && !CONTROLS.some((role) => withValue(entity(role)))) {
        return text.notice.unreachable;
    }

    // The device can be controlled, but single controls have their own rules.
    const volume = readVolume(withValue(entity("volumeControl")));
    if (entity("volumeControl") && !volume) {
        // Unmuting does not help while the volume is fixed, so check that first.
        if (isValue(entity("outputMode")?.state, "dac")) {
            return text.notice.fixedVolume;
        }
        if ((withValue(entity("muteControl")) ?? entity("mute"))?.state === "on") {
            return text.notice.muted;
        }
    }
    // A control that is disabled in Home Assistant is missing, not unavailable.
    if (CONTROLS.some((role) => entity(role) && !withValue(entity(role)))) {
        return (withValue(entity("powerControl")) ?? entity("power"))?.state === "off"
            ? text.controlState["standby"]
            : text.notice.unavailable;
    }
    if (entity("volumeControl") && !volume) {
        return text.notice.unavailable;
    }
    return volume && !volume.limited ? text.notice.noLimit : undefined;
}
