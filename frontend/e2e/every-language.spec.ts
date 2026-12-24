/** Every card in every language: nothing is missing, cut off or covers something else. */

import { type Page, expect, test } from "@playwright/test";

import { AWAKE, SOUND, saveDashboard, setStates, waitForHass } from "./helpers";

const CARDS = ["", "compact-", "medium-", "expanded-", "dial-", "remote-"].map(
    (name) => `topping-ble-${name}card`,
);
const MUTED: typeof AWAKE = {
    "switch.mute_control": ["on"],
    "binary_sensor.mute": ["on"],
    "number.volume_control": ["unavailable"],
    "select.headphone_gain_control": ["high", { options: ["low", "high"] }],
    "select.crossfeed_type_control": ["off", { options: ["off", "c_presets", "s_presets"] }],
    "switch.peq_control": ["off"],
};
const STANDBY: typeof AWAKE = {
    ...Object.fromEntries(
        [...Object.keys(AWAKE), ...Object.keys(SOUND)]
            .filter((key) => /^button\.|control$/.test(key) && key !== "switch.power_control")
            .map((key) => [key, ["unavailable"] as [string]]),
    ),
    "switch.power_control": ["off"],
    "binary_sensor.power": ["off"],
    "sensor.control_state": ["standby"],
};

const UNREACHABLE: typeof AWAKE = Object.fromEntries(
    [...Object.keys(AWAKE), ...Object.keys(SOUND)].map((key) => [key, ["unavailable"]]),
);

/**
 * Describe every text of the cards that a user could not read, or not as intended. Lists
 * are left out: they shorten a long name, also in English, and show all of it when open.
 */
async function findProblems(page: Page): Promise<string[]> {
    return page.evaluate(async (cards) => {
        // The new size and states are drawn.
        await new Promise((resolve) => setTimeout(resolve, 60));
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const found: string[] = [];
        for (const name of cards) {
            const root = document.querySelector("home-assistant")?.shadowRoot && findCard(document, name);
            const frame = root?.shadowRoot?.querySelector("ha-card");
            if (!root?.shadowRoot || !frame) {
                found.push(`${name}: missing`);
                continue;
            }
            const report = (problem: string, text: string) =>
                found.push(`${name.slice(12)}: ${problem}: ${text.trim()}`);
            const outer = frame.getBoundingClientRect();
            const texts: { text: string; lines: DOMRect[]; parent: Element }[] = [];
            const walker = document.createTreeWalker(root.shadowRoot, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                const parent = node.parentElement;
                const text = node.textContent ?? "";
                // The coloured part of the slider repeats the level that is below it.
                if (!text.trim() || !parent || parent.closest("style, option, .fill")) {
                    continue;
                }
                const range = document.createRange();
                range.selectNodeContents(node);
                const box = range.getBoundingClientRect();
                if (!box.width || !parent.checkVisibility({ visibilityProperty: true })) {
                    continue;
                }
                // Only for screen readers.
                if (parent.getBoundingClientRect().width <= 1) {
                    continue;
                }
                texts.push({ text, lines: [...range.getClientRects()], parent });
                if (/[{}]|undefined|^\s*[a-z0-9]+(_[a-z0-9]+)+\s*$/.test(text)) {
                    report("not translated", text);
                }
                if (box.left < outer.left - 1 || box.right > outer.right + 1) {
                    report("sticks out of the card", text);
                }
                const ring = parent.closest(".dial")?.getBoundingClientRect();
                if (ring && box.width > ring.width * 0.68) {
                    report("covers the dial", text);
                }
                for (let up: Element | null = parent; up && up !== frame; up = up.parentElement) {
                    const limit: DOMRect = up.getBoundingClientRect();
                    const clips: boolean = getComputedStyle(up).overflowX !== "visible";
                    if (
                        (clips || up.matches("button, label, .pills")) &&
                        (box.left < limit.left - 1 || box.right > limit.right + 1)
                    ) {
                        report(clips ? "cut off" : `wider than its ${up.localName}`, text);
                        break;
                    }
                }
            }
            const meets = (first: DOMRect[], second: DOMRect[]) =>
                first.some((a) =>
                    second.some(
                        (b) =>
                            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                            // Lines of some scripts are higher than their letters.
                            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >
                                Math.min(a.height, b.height) / 3,
                    ),
                );
            texts.forEach((one, index) => {
                for (const other of texts.slice(index + 1)) {
                    if (meets(one.lines, other.lines)) {
                        report("covers another text", `${one.text.trim()} / ${other.text}`);
                    }
                }
                for (const control of root.shadowRoot?.querySelectorAll("button, select") ?? []) {
                    if (
                        !control.contains(one.parent) &&
                        control.checkVisibility({ visibilityProperty: true }) &&
                        meets(one.lines, [control.getBoundingClientRect()])
                    ) {
                        report("covers a control", one.text);
                    }
                }
            });
        }
        return found;

        function findCard(root: ParentNode, name: string): Element | undefined {
            for (const element of root.querySelectorAll("*")) {
                if (element.localName === name) {
                    return element;
                }
                const inner = element.shadowRoot && findCard(element.shadowRoot, name);
                if (inner) {
                    return inner;
                }
            }
            return undefined;
        }
    }, CARDS);
}

/** Switch only this page, and wait until both sources of texts have arrived. */
async function showLanguage(page: Page, language: string): Promise<void> {
    await page.evaluate(async (language) => {
        interface Hass {
            language: string;
            localize(key: string): string;
            callWS(message: object): Promise<{ resources: Record<string, string> }>;
        }
        const home = document.querySelector("home-assistant") as unknown as {
            hass: Hass;
            _selectLanguage(language: string, save: boolean): void;
        };
        home._selectLanguage(language, false);
        const { resources } = await home.hass.callWS({
            type: "frontend/get_translations",
            language,
            category: "entity",
            integration: ["topping_ble"],
        });
        const key = "component.topping_ble.entity.select.filter_control.state.f_3";
        const file = await (await fetch(`/topping_ble/translations/${language}.json`)).json();
        const card = findCard(document) as Element;
        const until = Date.now() + 10_000;
        const ready = () =>
            home.hass.language === language &&
            home.hass.localize(key) === resources[key] &&
            card.shadowRoot?.querySelector(".volume")?.getAttribute("aria-label") === file.volume;
        while (!ready()) {
            if (Date.now() > until) {
                throw new Error(`The texts of ${language} did not arrive`);
            }
            await new Promise((resolve) => setTimeout(resolve, 10));
        }

        function findCard(root: ParentNode): Element | undefined {
            for (const element of root.querySelectorAll("*")) {
                const found =
                    element.localName === "topping-ble-card"
                        ? element
                        : element.shadowRoot && findCard(element.shadowRoot);
                if (found) {
                    return found;
                }
            }
            return undefined;
        }
    }, language);
}

test("shows every card in every language", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The texts are the same in every browser");
    test.setTimeout(300_000);
    await page.goto("/profile");
    await waitForHass(page);
    await saveDashboard(page, CARDS.map((type) => ({ type: `custom:${type}` })));
    await page.goto("/card-test/0");
    await waitForHass(page);
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    const languages = await page.evaluate(() => {
        const { hass } = document.querySelector("home-assistant") as unknown as {
            hass: { translationMetadata: { translations: Record<string, unknown> } };
        };
        return Object.keys(hass.translationMetadata.translations);
    });
    expect(languages.length).toBeGreaterThan(60);
    const problems: string[] = [];
    const states = { awake: {}, muted: MUTED, standby: STANDBY, unreachable: UNREACHABLE };
    await setStates(page, { ...AWAKE, ...SOUND });
    await page.locator("topping-ble-expanded-card summary").click();
    for (const [state, change] of Object.entries(states)) {
        await setStates(page, { ...AWAKE, ...SOUND, ...change });
        for (const language of languages) {
            await showLanguage(page, language);
            for (const width of [1280, 320]) {
                await page.setViewportSize({ width, height: 4200 });
                const found = await findProblems(page);
                problems.push(...found.map((text) => `${language}, ${state}, ${width}: ${text}`));
                if (state === "muted") {
                    // For the review of a translation.
                    await page.screenshot({
                        path: `screenshots/languages/${language}-${width}.png`,
                        scale: "css",
                    });
                }
            }
        }
    }
    expect(problems).toEqual([]);
});
