/**
 * Every text that the cards show or announce. English is built in. The other languages
 * are files next to the card, and the one of the user is loaded when it is needed.
 */

import english from "../../custom_components/topping_ble/frontend/translations/en.json";

interface Texts {
    [key: string]: string | Texts;
}

type English = Omit<typeof english, "form" | "controlState"> & {
    form: Record<string, string>;
    /** Reasons by the code of the Control state sensor. */
    controlState: Record<string, string>;
};

/** The name of a device without one. Names are the same in every language. */
export const DEFAULT_NAME = "TOPPING DX5 II";

/** The texts in the present language. Read them when they are shown, never before. */
export const text: English = translate(english, undefined);

/** The address that this module was loaded from. */
const CARD = new URL(import.meta.url);

/** How long to wait before a file that could not be loaded is requested again. */
const RETRY_MS = 30_000;

let wanted = "en";
let retryAt = Infinity;
let newestRequest = 0;
const listeners = new Set<() => void>();

/** Call a function after every change of the texts. Returns how to stop that. */
export function onTextChange(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Change the texts to a language of Home Assistant, unless that has happened already. */
export function useLanguage(language: string | undefined): void {
    // The language becomes part of an address.
    const tag = language && /^[a-z]+(-[a-z0-9]+)*$/i.test(language) ? language : "en";
    if (tag === wanted && Date.now() < retryAt) {
        return;
    }
    wanted = tag;
    retryAt = Infinity;
    void loadTexts(tag);
}

async function loadTexts(tag: string): Promise<void> {
    const request = ++newestRequest;
    let translation: unknown;
    let failed = false;
    if (tag !== "en") {
        try {
            // With the version of the card, so that an update also loads new texts.
            const response = await fetch(new URL(`translations/${tag}.json${CARD.search}`, CARD));
            if (response.ok) {
                translation = await response.json();
            } else {
                // A missing file stays missing until the next update.
                failed = response.status !== 404;
            }
        } catch {
            failed = true;
        }
    }
    // The language can have changed again in the meantime, even back to this one.
    if (request !== newestRequest) {
        return;
    }
    retryAt = failed ? Date.now() + RETRY_MS : Infinity;
    Object.assign(text, translate(english, translation));
    for (const listener of listeners) {
        listener();
    }
}

/** The English texts, replaced by every usable text of a translation. */
function translate<T extends object>(base: T, translation: unknown): T {
    return Object.fromEntries(
        Object.entries(base).map(([key, value]) => {
            const own = isTexts(translation) && Object.hasOwn(translation, key) ? translation[key] : undefined;
            if (typeof value !== "string") {
                return [key, translate(value, own)];
            }
            return [key, isUsable(own, value) ? own : value];
        }),
    ) as T;
}

function isTexts(value: unknown): value is Texts {
    return typeof value === "object" && value !== null;
}

/** A text without a value that belongs in it would hide something. */
function isUsable(own: unknown, base: string): own is string {
    return typeof own === "string" && own.trim() !== "" && placeholders(own) === placeholders(base);
}

function placeholders(template: string): string {
    return [...new Set(template.match(/\{\w+\}/g))].sort().join();
}

/** Put values into a text. The result is only text, so it is never read as HTML. */
export function fill(template: string, values: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
        Object.hasOwn(values, key) ? (values[key] as string) : placeholder,
    );
}

/** Format a level in decibels, with a real minus sign. */
export function formatDb(value: number, step: number | undefined, language?: string): string {
    const digits = step !== undefined && Number.isInteger(step) && Number.isInteger(value) ? 0 : 1;
    const options = { minimumFractionDigits: digits, maximumFractionDigits: digits };
    let number: string;
    try {
        number = new Intl.NumberFormat(language, options).format(value);
    } catch {
        // The language is not a valid tag.
        number = new Intl.NumberFormat("en-GB", options).format(value);
    }
    return `${number.replace("-", "−")}\u00a0dB`;
}
