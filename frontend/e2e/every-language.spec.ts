/** Every card in every language: nothing is missing, cut off or covers something else. */

import { type Page, expect, test } from "@playwright/test";

import {
    AWAKE,
    QUIETER,
    SETTINGS,
    SOUND,
    fakeEditor,
    findPeqEntity,
    listLanguages,
    saveDashboard,
    setStates,
    showLanguage,
    waitForHass,
} from "./helpers";

const [BOOST, ATTRIBUTES] = SOUND["sensor.peq_boost"] as [string, Record<string, unknown>];
/** Every card except the one for the settings, whose tabs have an own test. */
const CARDS = ["small", "dial", "medium", "large", "wide", "peq", "level", "buttons"].map(
    (name) => `topping-control-${name}-card`,
);
/** Enough for all of these cards below each other. */
const HEIGHT = 6000;
const MUTED: typeof AWAKE = {
    "switch.mute_control": ["on"],
    "binary_sensor.mute": ["on"],
    "number.volume_control": ["unavailable"],
    "select.headphone_gain_control": ["high", { options: ["low", "high"] }],
    "select.crossfeed_type_control": ["off", { options: ["off", "c_presets", "s_presets"] }],
    "switch.peq_control": ["off"],
    // Both channels differ, and there is no room for another profile. Two more texts explain it.
    "sensor.peq_boost": [BOOST, { ...ATTRIBUTES, right: QUIETER, profiles: 10 }],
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
async function findProblems(
    page: Page,
    cards = CARDS,
    part: "ha-card" | "dialog" = "ha-card",
): Promise<string[]> {
    return page.evaluate(async ([cards, part]) => {
        // The new size and states are drawn.
        await new Promise((resolve) => setTimeout(resolve, 60));
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const found: string[] = [];
        for (const name of cards) {
            const root = document.querySelector("home-assistant")?.shadowRoot && findCard(document, name);
            const frame = root?.shadowRoot?.querySelector(part);
            if (!root?.shadowRoot || !frame) {
                found.push(`${name}: missing`);
                continue;
            }
            const report = (problem: string, text: string) =>
                found.push(`${name.slice(16)}: ${problem}: ${text.trim()}`);
            const outer = frame.getBoundingClientRect();
            const texts: { text: string; lines: DOMRect[]; parent: Element }[] = [];
            const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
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
                for (const control of frame.querySelectorAll("button, select, .exact, .track")) {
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
    }, [cards, part] as const);
}

test("shows every card in every language", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The texts are the same in every browser");
    test.setTimeout(600_000);
    await fakeEditor(page);
    await page.goto("/profile");
    await waitForHass(page);
    await saveDashboard(page, CARDS.map((type) => ({
        type: `custom:${type}`,
        // By default, it leaves the level out.
        ...(type.includes("-peq-") && { input_level: true }),
    })));
    await page.goto("/card-test/0");
    await waitForHass(page);
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    const languages = await listLanguages(page);
    const problems: string[] = [];
    await setStates(page, { ...AWAKE, ...SOUND });
    // Every card is in view, so the level is there.
    await page.setViewportSize({ width: 1280, height: HEIGHT });
    await expect(page.locator(".input-level:not(.idle)")).toHaveCount(3);
    const states: Record<string, typeof AWAKE> = {
        awake: {},
        muted: MUTED,
        standby: STANDBY,
        unreachable: UNREACHABLE,
    };
    for (const [state, change] of Object.entries(states)) {
        await setStates(page, { ...AWAKE, ...SOUND, ...change });
        for (const language of languages) {
            await showLanguage(page, language);
            for (const width of [1280, 320]) {
                await page.setViewportSize({ width, height: HEIGHT });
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

test("shows the wide card with two and three columns in every language", async ({
    page,
    browserName,
}) => {
    test.skip(browserName !== "chromium", "The texts are the same in every browser");
    test.setTimeout(600_000);
    await fakeEditor(page);
    await page.goto("/profile");
    await waitForHass(page);
    const type = "topping-control-wide-card";
    await saveDashboard(page, [{ type: `custom:${type}` }], "panel");
    await page.goto("/card-test/0");
    await waitForHass(page);
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    const languages = await listLanguages(page);
    const problems: string[] = [];
    for (const [state, change] of Object.entries({ awake: {}, muted: MUTED })) {
        await setStates(page, { ...AWAKE, ...SOUND, ...change });
        await expect(page.locator(`${type} .input-level:not(.idle)`)).toBeVisible();
        for (const language of languages) {
            await showLanguage(page, language);
            for (const width of [1400, 800]) {
                await page.setViewportSize({ width, height: 1600 });
                const found = await findProblems(page, [type]);
                problems.push(...found.map((text) => `${language}, ${state}, ${width}: ${text}`));
            }
        }
    }
    expect(problems).toEqual([]);
});

test("shows the editor in every language", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The texts are the same in every browser");
    test.setTimeout(600_000);
    await page.goto("/profile");
    await waitForHass(page);
    await setStates(page, { ...AWAKE, ...SOUND });
    // The first card tells when the texts of a language have arrived.
    const types = ["topping-control-large-card", "topping-control-small-card"];
    await saveDashboard(page, types.map((type) => ({ type: `custom:${type}` })));
    await page.goto("/card-test/0");
    await waitForHass(page);
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    const languages = await listLanguages(page);
    const card = page.locator("topping-control-large-card");
    await card.locator(".open-editor").click();
    // Too much boost and a wrong number bring the longest texts.
    const gain = card.locator(".gain .exact");
    await gain.fill("12");
    await gain.press("Enter");
    await expect(card.locator("dialog .editor-status")).toContainText("6.0 dB");
    await gain.fill("99");
    await gain.press("Enter");
    await expect(card.locator(".invalid")).toBeVisible();
    const problems: string[] = [];
    for (const language of languages) {
        await showLanguage(page, language);
        for (const width of [1280, 320]) {
            await page.setViewportSize({ width, height: 1400 });
            const found = await findProblems(page, [types[0] as string], "dialog");
            problems.push(...found.map((text) => `${language}, ${width}: ${text}`));
            await page.screenshot({
                path: `screenshots/languages/${language}-${width}-editor.png`,
                scale: "css",
            });
        }
    }
    expect(problems).toEqual([]);
});

test("shows the settings in every language", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The texts are the same in every browser");
    test.setTimeout(600_000);
    await page.goto("/profile");
    await waitForHass(page);
    const states = { ...AWAKE, ...SOUND, ...SETTINGS };
    await setStates(page, states);
    // The last card tells when the texts of a language have arrived.
    const type = "topping-control-settings-card";
    await saveDashboard(page, [{ type: `custom:${type}` }, { type: "custom:topping-control-small-card" }]);
    await page.goto("/card-test/0");
    await waitForHass(page);
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    const languages = await listLanguages(page);
    const card = page.locator(type);
    const problems: string[] = [];
    for (const [state, change] of [
        ["awake", {}],
        // A single one that is not available brings its explanation.
        [
            "unavailable",
            {
                "select.usb_mode_control": ["unavailable"],
                "select.polarity_control": ["unavailable"],
                "select.theme_control": ["unavailable"],
                "select.remote_mute_control": ["unavailable"],
            },
        ],
    ] as [string, typeof AWAKE][]) {
        await setStates(page, { ...states, ...change });
        for (const language of languages) {
            await showLanguage(page, language);
            for (const tab of ["input", "output", "display", "advanced"]) {
                await card.locator(`#tab-${tab}`).evaluate((button: HTMLElement) => button.click());
                for (const width of [1280, 320]) {
                    await page.setViewportSize({ width, height: 2400 });
                    const found = await findProblems(page, [type]);
                    problems.push(
                        ...found.map((text) => `${language}, ${tab}, ${state}, ${width}: ${text}`),
                    );
                }
            }
        }
    }
    expect(problems).toEqual([]);
});

test("shows the forms of the PEQ profiles in every language", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The texts are the same in every browser");
    test.setTimeout(600_000);
    const fake = await fakeEditor(page);
    await page.goto("/profile");
    await waitForHass(page);
    await setStates(page, { ...AWAKE, ...SOUND });
    // The second card tells when the texts of a language have arrived.
    const types = ["topping-control-peq-card", "topping-control-small-card"];
    await saveDashboard(page, types.map((type) => ({ type: `custom:${type}` })));
    await page.goto("/card-test/0");
    await waitForHass(page);
    await expect(page.locator("#ha-launch-screen")).toHaveCount(0);
    const languages = await listLanguages(page);
    const card = page.locator(types[0] as string);
    const id = await findPeqEntity(card);
    fake.response = { [id]: { slot: "EQ2", name: "Bright", text: "Preamp: -4.0 dB" } };
    const problems: string[] = [];
    for (const kind of ["new", "load", "rename", "export"]) {
        await setStates(page, SOUND);
        await card.locator(`.profile-${kind}`).click();
        if (kind === "export") {
            await card.locator(".profile-copy").click();
            await expect(card.locator(".profile-status p")).toBeVisible();
        } else {
            await card.locator(".profile-name").fill("Studio");
        }
        if (kind === "load") {
            // Without a known error, the card says itself that the profile may have been added.
            fake.error = { code: "unknown_error", message: "" };
            await card.locator(".profile-text").fill("Preamp: -4.0 dB");
            await card.locator(".profile-confirm").click();
            await expect(card.locator(".profile-dismiss")).toBeVisible();
            fake.error = undefined;
        }
        if (kind === "rename") {
            // Another profile has moved into the slot, which one more text explains.
            await setStates(page, {
                "sensor.peq_boost": [BOOST, { ...ATTRIBUTES, names: { EQ2: "Other" } }],
            });
            await expect(card.locator(".profile-reason")).toBeVisible();
        }
        for (const language of languages) {
            await showLanguage(page, language);
            for (const width of [1280, 320]) {
                await page.setViewportSize({ width, height: 2000 });
                const found = await findProblems(page, [types[0] as string]);
                problems.push(...found.map((text) => `${language}, ${kind}, ${width}: ${text}`));
                await page.screenshot({
                    path: `screenshots/languages/${language}-${width}-profile-${kind}.png`,
                    scale: "css",
                });
            }
        }
        await card.locator(".profile-close").click();
        await expect(card.locator(".profile-form")).toHaveCount(0);
    }
    expect(problems).toEqual([]);
});
