/**
 * Every text that the cards show or announce. English is built in. The other languages
 * are files next to the card, and the one of the user is loaded when it is needed.
 */

import english from "../../custom_components/topping_control/frontend/translations/en.json";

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

/** Which numbers a user of Home Assistant wants to see, from hass.locale. */
export interface Locale {
    language: string;
    number_format?: string;
}

/** The locales of a number format, as the frontend of Home Assistant chooses them. */
function numberLocales({ language, number_format: format }: Locale): string | string[] | undefined {
    switch (format) {
        case "comma_decimal":
            return ["en-US", "en"];
        case "decimal_comma":
            return ["de", "es", "it"];
        case "space_comma":
            return ["fr", "sv", "cs"];
        case "quote_decimal":
            return ["de-CH"];
        case "none":
            return "en-US";
        case "system":
            return undefined;
        default:
            return language;
    }
}

function numberFormat(locale: Locale | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
    const all = locale?.number_format === "none" ? { ...options, useGrouping: false } : options;
    try {
        return new Intl.NumberFormat(locale && numberLocales(locale), all);
    } catch {
        // The language is not a valid tag.
        return new Intl.NumberFormat("en-GB", all);
    }
}

/** Format a number as the user has chosen it in the profile, with a real minus sign. */
export function formatNumber(
    value: number,
    minDigits: number,
    maxDigits: number,
    locale?: Locale,
    more: Intl.NumberFormatOptions = {},
): string {
    const format = numberFormat(locale, {
        ...more,
        minimumFractionDigits: minDigits,
        maximumFractionDigits: maxDigits,
    });
    // A small negative number that is shown as zero has no sign.
    const zero = value <= 0 && format.format(-value) === format.format(0);
    return format.format(zero ? 0 : value).replace("-", "−");
}

/**
 * Read a number that a user typed: in the own format, or with a point or comma for the
 * decimals. Digits in groups of three are read as such only with the user's separator.
 */
export function parseNumber(typed: string, locale?: Locale): number | undefined {
    const format = numberFormat(locale, { useGrouping: true });
    const digits = Array.from({ length: 10 }, (_, digit) => format.format(digit));
    const group = format.formatToParts(1234567).find(({ type }) => type === "group")?.value;
    let plain = [...typed.trim()]
        .map((sign) => (digits.includes(sign) ? String(digits.indexOf(sign)) : sign))
        .join("")
        // Marks for the direction of the text, and the ways to write a minus sign.
        .replace(/[\u061c\u200e\u200f]/g, "")
        .replace(/^[−–]/, "-")
        .replace("٫", ".");
    const space = (value: string) => value.replace(/[\s\u00a0\u202f]/g, " ").replace("’", "'");
    const parts = group ? space(plain).split(space(group)) : [];
    const [first = "", ...others] = parts;
    const last = others.at(-1) ?? "";
    if (
        /^[-+]?[1-9]\d{0,2}$/.test(first) &&
        others.slice(0, -1).every((part) => /^\d{3}$/.test(part)) &&
        /^\d{3}([.,]\d+)?$/.test(last)
    ) {
        plain = parts.join("");
    }
    return /^[-+]?(\d+([.,]\d*)?|[.,]\d+)$/.test(plain) ? Number(plain.replace(",", ".")) + 0 : undefined;
}

/** Format a level in decibels. */
export function formatDb(value: number, step: number | undefined, locale?: Locale): string {
    const digits = step !== undefined && Number.isInteger(step) && Number.isInteger(value) ? 0 : 1;
    return `${formatNumber(value, digits, digits, locale)}\u00a0dB`;
}
