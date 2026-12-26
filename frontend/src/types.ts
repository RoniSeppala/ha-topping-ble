/** The parts of the Home Assistant frontend API that the card uses. */

import type { Locale } from "./text";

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
    /** The name in the language of the server, or the one that the user gave it. */
    name?: string | null;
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
    locale?: Locale;
    /** The language of the server. */
    config?: { language?: string };
    localize?(key: string): string | undefined;
    /** The state of an entity, or another one that it could have, in the user's language. */
    formatEntityState(entity: HassEntity, state?: string): string;
    /** Missing only in tests. */
    connection?: {
        subscribeMessage(
            callback: (event: unknown) => void,
            message: { type: string; entity_id: string },
            options?: { resubscribe?: boolean },
        ): Promise<() => unknown>;
        /** It is told each time that the connection has returned. */
        addEventListener(type: "ready", listener: () => void): void;
        removeEventListener(type: "ready", listener: () => void): void;
    };
    callService(
        domain: string,
        service: string,
        data: Record<string, unknown>,
        target: { entity_id: string },
        notifyOnError?: boolean,
        /** Whether the action answers with data, which is then in `response`. */
        returnResponse?: boolean,
    ): Promise<unknown>;
    /** Load texts of an integration in the language of the user. Missing only in tests. */
    loadBackendTranslation?(
        category: "exceptions",
        integration: string,
    ): Promise<(key: string, values?: Record<string, unknown>) => string>;
}

export interface CardConfig {
    type: string;
    device_id?: string;
    name?: string;
    /** Own names of the PEQ slots, by EQ1 to EQ10. */
    peq_names?: Record<string, string>;
    [key: string]: unknown;
}

export interface GridOptions {
    /** Of the 12 columns for each unit of width that a section has, or all of them. */
    columns: number | "full";
    min_columns: number;
}

export interface FormField {
    name: string;
    required?: boolean;
    default?: unknown;
    selector: Record<string, unknown>;
}

/** Fields that the editor shows in a section, and stores under its name. */
export interface FormSection {
    name: string;
    type: "expandable";
    title: string;
    schema: FormField[];
}

export interface ConfigForm {
    schema: (FormField | FormSection)[];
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
