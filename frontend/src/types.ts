/** The parts of the Home Assistant frontend API that the card uses. */

export interface HassEntity {
    entity_id: string;
    state: string;
    attributes: Record<string, unknown>;
}

export interface HomeAssistant {
    states: Record<string, HassEntity | undefined>;
}

export interface CardConfig {
    type: string;
    [key: string]: unknown;
}

export interface GridOptions {
    columns: number;
    min_columns: number;
}

export interface CustomCard {
    type: string;
    name: string;
    description: string;
    documentationURL: string;
}

declare global {
    interface Window {
        customCards?: CustomCard[];
    }
}
