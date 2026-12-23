/** The parts of the Home Assistant frontend API that the card uses. */

export interface HassEntity {
    entity_id: string;
    state: string;
    attributes: Record<string, unknown>;
}

/** An entity as the frontend keeps it, from the entity registry. */
export interface RegistryEntity {
    entity_id: string;
    device_id?: string;
    platform?: string;
    translation_key?: string;
}

export interface RegistryDevice {
    name?: string | null;
    name_by_user?: string | null;
}

export interface HomeAssistant {
    /** Whether the browser is connected to Home Assistant. */
    connected?: boolean;
    states: Record<string, HassEntity | undefined>;
    entities: Record<string, RegistryEntity | undefined>;
    devices: Record<string, RegistryDevice | undefined>;
    locale?: { language: string };
    callService(
        domain: string,
        service: string,
        data: Record<string, unknown>,
        target: { entity_id: string },
    ): Promise<unknown>;
}

export interface CardConfig {
    type: string;
    device_id?: string;
    name?: string;
    [key: string]: unknown;
}

export interface GridOptions {
    columns: number;
    min_columns: number;
}

export interface FormField {
    name: string;
    required?: boolean;
    selector: Record<string, unknown>;
}

export interface ConfigForm {
    schema: FormField[];
    computeLabel: (field: { name: string }) => string | undefined;
}

export interface CustomCard {
    type: string;
    name: string;
    description: string;
    documentationURL: string;
    preview: boolean;
}

declare global {
    interface Window {
        customCards?: CustomCard[];
    }
}
