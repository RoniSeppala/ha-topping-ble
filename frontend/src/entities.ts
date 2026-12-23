/** Finds the entities of a device and reads their states. */

import type { HassEntity, HomeAssistant } from "./types";

const PLATFORM = "topping_ble";

/** The domain and translation key of every entity that the card uses. */
const ENTITIES = {
    powerControl: "switch.power_control",
    muteControl: "switch.mute_control",
    volumeControl: "number.volume_control",
    inputControl: "select.input_control",
    outputControl: "select.output_control",
    power: "binary_sensor.power",
    mute: "binary_sensor.mute",
    volume: "sensor.volume",
    input: "sensor.input",
    output: "sensor.output",
    outputMode: "sensor.output_mode",
    controlState: "sensor.control_state",
} as const;

export type EntityRole = keyof typeof ENTITIES;

export function isControl(role: EntityRole): boolean {
    return role.endsWith("Control");
}

/** The entity IDs of a device. A disabled entity is missing. */
export type EntityIds = Partial<Record<EntityRole, string>>;

const ROLES = new Map(
    Object.entries(ENTITIES).map(([role, key]) => [key as string, role as EntityRole]),
);

export function findEntities(entities: HomeAssistant["entities"], deviceId: string): EntityIds {
    const ids: EntityIds = {};
    for (const entity of Object.values(entities)) {
        if (entity?.device_id !== deviceId || entity.platform !== PLATFORM) {
            continue;
        }
        const domain = entity.entity_id.split(".", 1)[0];
        const role = ROLES.get(`${domain}.${entity.translation_key}`);
        if (role) {
            ids[role] ??= entity.entity_id;
        }
    }
    return ids;
}

/** The first device with an entity of the integration, for the card picker. */
export function findDevice(entities: HomeAssistant["entities"]): string | undefined {
    return Object.values(entities).find(
        (entity) => entity?.platform === PLATFORM && entity.device_id,
    )?.device_id;
}

/** Return the entity only if it has a value. */
export function withValue(entity: HassEntity | undefined): HassEntity | undefined {
    return entity && !["unavailable", "unknown", ""].includes(entity.state) ? entity : undefined;
}

export function isPending(entity: HassEntity | undefined): boolean {
    return entity?.attributes["pending"] === true;
}
