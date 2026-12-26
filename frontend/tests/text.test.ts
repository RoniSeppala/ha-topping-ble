// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import english from "../../custom_components/topping_control/frontend/translations/en.json";
import type { BaseCard } from "../src/base-card";
import { fill, formatDb, onTextChange, parseNumber, text, useLanguage } from "../src/text";
import "../src/topping-control-card";
import { DEVICE, createHass } from "./helpers";

type Reply = object | string | number | Error;

/** What the server has: the texts, a broken file, a status or no answer. */
let files: Record<string, Reply>;
let requests: string[];
/** Requests of these languages wait until the test releases them. */
let held: Record<string, () => void>;
let hold: string[];

const FINNISH = {
    mute: "Mykistä",
    input: "Tulo",
    cards: { small: { name: "TOPPING Control suomeksi" } },
    peqName: "{name}, {slot}",
    controlState: { standby: "Laite on valmiustilassa." },
};

beforeEach(() => {
    files = { fi: FINNISH, sv: { input: "Ingång" } };
    requests = [];
    held = {};
    hold = [];
    vi.stubGlobal("fetch", async (address: URL) => {
        const language = /\/translations\/([^/]+)\.json$/.exec(address.pathname)?.[1] as string;
        requests.push(language);
        if (hold.includes(language)) {
            await new Promise<void>((resolve) => {
                held[language] = resolve;
            });
        }
        const reply = files[language] ?? 404;
        if (reply instanceof Error) {
            throw reply;
        }
        return typeof reply === "number"
            ? new Response("", { status: reply })
            : new Response(typeof reply === "string" ? reply : JSON.stringify(reply));
    });
});

afterEach(async () => {
    await change("en");
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
});

/** Let every pending request and its answer run. */
async function settle(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await Promise.resolve();
    }
    await new Promise<void>((resolve) => setTimeout(resolve));
}

async function change(language: string | undefined): Promise<void> {
    useLanguage(language);
    await settle();
}

describe("the texts", () => {
    it("are English without a request", async () => {
        await change("en");
        await change(undefined);
        expect(requests).toEqual([]);
        expect(text).toEqual(english);
    });

    it("come from the file of the language, and from English where a text is missing", async () => {
        await change("fi");
        expect(text.input).toBe("Tulo");
        expect(text.output).toBe("Output");
        expect(text.cards.small.name).toBe("TOPPING Control suomeksi");
        expect(text.cards.small.description).toBe(english.cards.small.description);
        expect(text.cards.dial).toEqual(english.cards.dial);
        expect(text.controlState["standby"]).toBe("Laite on valmiustilassa.");
        expect(text.controlState["confirming"]).toBe(english.controlState.confirming);
    });

    it("leave nothing of the previous language behind", async () => {
        await change("fi");
        await change("sv");
        expect(text.input).toBe("Ingång");
        expect(text.mute).toBe("Mute");
        await change("en");
        expect(text).toEqual(english);
    });

    it("are requested once, however often the state of the home changes", async () => {
        await change("fi");
        await change("fi");
        files = {};
        await change("cs");
        await change("cs");
        expect(requests).toEqual(["fi", "cs"]);
    });

    it.each([
        ["a missing file", 404],
        ["a server error", 500],
        ["no answer", new Error("offline")],
        ["a file that is no JSON", "{"],
        ["a file with something else", "[1, 2]"],
        ["an empty file", "null"],
    ])("fall back to English with %s", async (_, reply) => {
        await change("fi");
        files["sv"] = reply;
        await change("sv");
        expect(text).toEqual(english);
    });

    it("ignore unusable entries of a file", async () => {
        files["fi"] = {
            input: 5,
            output: "",
            mute: { on: "x" },
            cards: "x",
            notice: null,
            unsupportedSetting: "Asetus",
            curveOf: "{lowest} {lowest}",
            peqName: "{slot}: {name}",
            extra: "x",
            volume: "Äänenvoimakkuus",
        };
        await change("fi");
        expect(text).toEqual({ ...english, peqName: "{slot}: {name}", volume: "Äänenvoimakkuus" });
    });

    it("request a file again some time after a failure, but not a missing one", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        files["fi"] = 503;
        await change("fi");
        await change("fi");
        expect(requests).toEqual(["fi"]);
        files["fi"] = FINNISH;
        vi.setSystemTime(Date.now() + 31_000);
        await change("fi");
        expect(text.input).toBe("Tulo");
        await change("cs");
        vi.setSystemTime(Date.now() + 31_000);
        await change("cs");
        expect(requests).toEqual(["fi", "fi", "cs"]);
    });

    it("follow the last choice when an earlier file arrives late", async () => {
        hold = ["fi"];
        await change("fi");
        await change("sv");
        held["fi"]?.();
        await settle();
        expect(text.input).toBe("Ingång");
    });

    it("ignore an earlier request of the same language that fails late", async () => {
        hold = ["fi"];
        await change("fi");
        const releaseFirst = held["fi"];
        await change("en");
        hold = [];
        await change("fi");
        files["fi"] = 503;
        releaseFirst?.();
        await settle();
        expect(requests).toEqual(["fi", "fi"]);
        expect(text.input).toBe("Tulo");
    });

    it.each(["../../secret", "fi/../en", "fi?x", "", "a b"])(
        "never request an address made of %j",
        async (language) => {
            await change(language);
            expect(requests).toEqual([]);
        },
    );

    it("tell only those who still listen", async () => {
        const listener = vi.fn();
        const stop = onTextChange(listener);
        await change("fi");
        expect(listener).toHaveBeenCalledTimes(1);
        stop();
        await change("sv");
        expect(listener).toHaveBeenCalledTimes(1);
    });
});

describe("placeholders", () => {
    it("are replaced in any order, and once", () => {
        expect(fill("{b} {a} {a}", { a: "{b}", b: "$&" })).toBe("$& {b} {b}");
    });

    it("stay when there is no value", () => {
        expect(fill("{a} {toString}", {})).toBe("{a} {toString}");
    });
});

it("keeps the sign of a level readable from right to left", () => {
    // The number format puts a direction mark before the minus sign.
    expect(formatDb(-60, 1, { language: "he" })).toBe("\u200e−60\u00a0dB");
});

describe("a card", () => {
    async function mount(type: string, language: string): Promise<BaseCard> {
        const card = document.createElement(type) as BaseCard;
        card.setConfig({ type: `custom:${type}`, device_id: DEVICE });
        card.hass = { ...createHass(), locale: { language } };
        document.body.append(card);
        await settle();
        await card.updateComplete;
        return card;
    }

    const shown = (card: BaseCard) => card.renderRoot.textContent ?? "";

    it.each([
        "topping-control-small-card",
        "topping-control-dial-card",
        "topping-control-medium-card",
        "topping-control-large-card",
        "topping-control-wide-card",
    ])("%s follows the language while it is open", async (type) => {
        const card = await mount(type, "fi");
        expect(shown(card)).toContain("Tulo");
        card.hass = { ...createHass(), locale: { language: "sv" } };
        await settle();
        await card.updateComplete;
        expect(shown(card)).toContain("Ingång");
        expect(shown(card)).not.toContain("Tulo");
    });

    it("shows a language that arrived while it was not on the page", async () => {
        const card = await mount("topping-control-small-card", "en");
        card.remove();
        await change("fi");
        document.body.append(card);
        await card.updateComplete;
        expect(shown(card)).toContain("Tulo");
    });

    it("shows a translation as text, never as HTML", async () => {
        files["fi"] = { input: "<img src=x>" };
        const card = await mount("topping-control-small-card", "fi");
        expect(shown(card)).toContain("<img src=x>");
        expect(card.renderRoot.querySelector("img")).toBeNull();
    });

    it("has its name in the picker in the language of the page", async () => {
        const entry = window.customCards?.find(({ type }) => type === "topping-control-small-card");
        expect(entry?.name).toBe("TOPPING Control small");
        document.documentElement.lang = "fi";
        await vi.waitFor(() => expect(entry?.name).toBe("TOPPING Control suomeksi"));
        document.documentElement.lang = "en";
        await vi.waitFor(() => expect(entry?.name).toBe("TOPPING Control small"));
    });
});

describe("parseNumber", () => {
    const comma = { language: "de", number_format: "language" };
    it.each<[string, Parameters<typeof parseNumber>[1], number | undefined]>([
        ["1000", undefined, 1000],
        [" 1,250 ", { language: "en" }, 1250],
        ["1,250.5", { language: "en" }, 1250.5],
        ["0,125", { language: "en" }, 0.125],
        ["1,25", { language: "en" }, 1.25],
        ["1.250", comma, 1250],
        ["1.25", comma, 1.25],
        ["1,5", comma, 1.5],
        ["12 500", { language: "fr" }, 12500],
        ["1.250", { language: "en" }, 1.25],
        ["−3.5", undefined, -3.5],
        ["-0", undefined, 0],
        ["+2", undefined, 2],
        ["١٢٫٥", { language: "ar-EG" }, 12.5],
        ["۱۲۵۰", { language: "fa" }, 1250],
        ["", undefined, undefined],
        ["-", undefined, undefined],
        ["1.2.3", undefined, undefined],
        ["1,25,000", { language: "en" }, undefined],
        ["1e3", undefined, undefined],
        ["Infinity", undefined, undefined],
        ["1,250", { language: "en", number_format: "none" }, 1.25],
        ["0x10", undefined, undefined],
        ["10 Hz", undefined, undefined],
    ])("reads %j", (typed, locale, value) => {
        expect(parseNumber(typed, locale)).toBe(value);
    });
});
