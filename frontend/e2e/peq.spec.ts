/** The PEQ card and the editor in the window of other cards, against an invented integration. */

import { type Locator, type Page, expect, test } from "@playwright/test";

import {
    CHANNEL,
    QUIETER,
    SOUND,
    fakeEditor,
    findPeqEntity,
    openCard,
    saveDashboard,
    setStates,
    typeInto,
    waitForHass,
    watch,
} from "./helpers";

const PEQ = "topping-control-peq-card";
const LARGE = "topping-control-large-card";
const WIDE = "topping-control-wide-card";
const WITH_LEVEL = { input_level: true };
const [BOOST, ATTRIBUTES] = SOUND["sensor.peq_boost"] as [string, Record<string, unknown>];

async function picture(page: Page, card: Locator, name: string): Promise<void> {
    await page.mouse.move(0, 0);
    await card.screenshot({ path: `screenshots/${name}.png`, animations: "disabled" });
}

async function widerThan(part: Locator): Promise<number> {
    return part.evaluate((element) => element.scrollWidth - element.clientWidth);
}

/** The place of a position between 0 and 1 on a slider. */
async function placeOf(slider: Locator, share: number): Promise<{ x: number; y: number }> {
    const box = await slider.boundingBox();
    if (!box) {
        throw new Error("The slider is not visible");
    }
    return { x: box.x + 10 + share * (box.width - 20), y: box.y + box.height / 2 };
}

test("adds the PEQ card with the visual editor", async ({ page }) => {
    const fake = await fakeEditor(page);
    const seen = watch(page);
    await openCard(page, PEQ);
    await saveDashboard(page, []);
    await page.goto("/card-test/0?edit=1");
    await waitForHass(page);
    await page.locator("hui-section .add").click();
    await page.locator("hui-dialog-create-card").getByText("By card").click();
    const picker = page.locator("hui-card-picker");
    await typeInto(picker.locator("ha-input-search input"), "topping control peq");
    await expect(picker.locator(`${PEQ} .curve.large`)).toBeVisible();
    await picker.getByRole("button", { name: "TOPPING Control PEQ" }).click();
    const dialog = page.locator("hui-dialog-edit-card");
    const preview = dialog.locator(PEQ);
    await expect(preview.locator(".curve.large")).toBeVisible();
    // The level is not shown by default, and the form says so.
    const level = dialog.locator("ha-selector-boolean").getByRole("switch");
    await expect(level).not.toBeChecked();
    await expect(preview.locator(".input-level")).toHaveCount(0);
    await dialog.locator("ha-selector-boolean ha-switch").click();
    await expect(preview.locator(".input-level")).toBeVisible();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.locator(PEQ)).toHaveCount(0);
    await expect(page.locator(`hui-section ${PEQ} .curve.large`)).toBeVisible();
    await expect(page.locator(`hui-section ${PEQ} .input-level`)).toBeVisible();
    expect(fake.calls).toEqual([]);
    expect(seen.errors).toEqual([]);
});

for (const colorScheme of ["light", "dark"] as const) {
    test(`takes pictures of the PEQ card and the dialog, ${colorScheme}`, async ({
        page,
        browserName,
    }) => {
        test.skip(browserName !== "chromium", "One set of pictures is enough");
        await fakeEditor(page);
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: 1280, height: 2000 });
        const card = await openCard(page, PEQ, WITH_LEVEL);
        await card.locator(".mark").nth(1).click();
        await expect(card.locator(".meters")).toContainText("−18");
        await picture(page, card, `peq-${colorScheme}`);
        for (const width of [420, 320]) {
            await page.setViewportSize({ width, height: 2000 });
            await picture(page, card, `peq-${width}-${colorScheme}`);
            expect(await widerThan(card.locator(".content"))).toBeLessThanOrEqual(0);
        }
        await setStates(page, {
            "sensor.peq_boost": [BOOST, { ...ATTRIBUTES, right: QUIETER }],
        });
        await expect(card.locator(".curve .second")).toHaveCount(1);
        await picture(page, card, `peq-channels-${colorScheme}`);
        for (const kind of ["new", "load"]) {
            await card.locator(`.profile-${kind}`).click();
            await picture(page, card, `peq-profile-${kind}-${colorScheme}`);
            expect(await widerThan(card.locator(".content"))).toBeLessThanOrEqual(0);
            await card.locator(".profile-close").click();
        }
        await setStates(page, { "sensor.control_state": ["standby"] });
        await expect(card.locator(".notice")).toContainText("standby");
        await picture(page, card, `peq-standby-${colorScheme}`);

        await page.setViewportSize({ width: 420, height: 2600 });
        const large = await openCard(page, LARGE);
        await picture(page, large, `large-narrow-${colorScheme}`);
        await large.locator(".open-editor").click();
        for (const width of [1280, 320]) {
            await page.setViewportSize({ width, height: 900 });
            await page.screenshot({ path: `screenshots/dialog-${width}-${colorScheme}.png` });
            expect(await widerThan(large.locator("dialog"))).toBeLessThanOrEqual(0);
        }
    });
}

for (const type of [PEQ, LARGE, WIDE]) {
    test(`edits filters with the pointer: ${type}`, async ({ page }) => {
        const fake = await fakeEditor(page);
        const seen = watch(page);
        const card = await openCard(page, type);
        if (type !== PEQ) {
            await card.locator(".open-editor").click();
        }
        await card.locator(".mark").nth(2).click();
        await expect(card.locator(".filter-name")).toHaveText("Filter 3");
        const slider = card.locator(".frequency .track");
        await slider.scrollIntoViewIfNeeded();
        const from = await placeOf(slider, Math.log10(3200 / 20) / 3);
        const to = await placeOf(slider, 0.5);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 6 });
        const shown = await card.locator(".frequency .exact").inputValue();
        expect(Math.abs(Number(shown) - 632)).toBeLessThan(30);
        expect(fake.calls).toEqual([]);
        await page.mouse.up();
        await expect.poll(() => fake.calls).toEqual([
            {
                service: "set_peq_filter",
                data: { slot: "EQ2", channel: "both", filter: 3, frequency: Number(shown) },
            },
        ]);
        await card.locator(".segments .left").click();
        await card.locator(".filters .preamp").click();
        await card.locator(".gain .exact").fill("-5");
        await card.locator(".gain .exact").press("Enter");
        await expect.poll(() => fake.calls.length).toBe(2);
        expect(fake.calls[1]).toEqual({
            service: "set_peq_preamp",
            data: { slot: "EQ2", channel: "left", gain: -5 },
        });
        expect(seen.errors).toEqual([]);
    });

    test(`lets go of a slider when the filter changes elsewhere: ${type}`, async ({ page }) => {
        const fake = await fakeEditor(page);
        const card = await openCard(page, type);
        if (type !== PEQ) {
            await card.locator(".open-editor").click();
        }
        const slider = card.locator(".gain .track");
        await slider.scrollIntoViewIfNeeded();
        const from = await placeOf(slider, 17.5 / 24);
        const to = await placeOf(slider, 0.25);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 4 });
        const filters = CHANNEL.filters.map((filter, i) => (i ? filter : { ...filter, gain: 2 }));
        const changed = { ...CHANNEL, filters };
        await setStates(page, {
            "sensor.peq_boost": ["1", { ...ATTRIBUTES, left: changed, right: changed }],
        });
        await expect(card.locator(".gain .exact")).toHaveValue("2.0");
        await page.mouse.move(from.x, from.y, { steps: 4 });
        await expect(card.locator(".gain .exact")).toHaveValue("2.0");
        await page.mouse.up();
        await page.waitForTimeout(300);
        expect(fake.calls).toEqual([]);
    });
}

test("edits filters with the keyboard in the dialog", async ({ page }) => {
    const fake = await fakeEditor(page);
    const card = await openCard(page, LARGE);
    const opener = card.locator(".open-editor");
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = card.locator("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(":focus")).toHaveCount(1);

    await card.locator(".q .track").focus();
    await page.keyboard.down("ArrowUp");
    await page.keyboard.down("ArrowUp");
    await expect(card.locator(".q .exact")).toHaveValue("0.72");
    expect(fake.calls).toEqual([]);
    await page.keyboard.up("ArrowUp");
    await expect.poll(() => fake.calls.length).toBe(1);

    const gain = card.locator(".gain .exact");
    await gain.focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("1.5");
    expect(fake.calls).toHaveLength(1);
    await page.keyboard.press("Enter");
    await expect.poll(() => fake.calls.length).toBe(2);
    expect(fake.calls.map(({ data }) => data)).toEqual([
        { slot: "EQ2", channel: "both", filter: 1, q: 0.72 },
        { slot: "EQ2", channel: "both", filter: 1, gain: 1.5 },
    ]);

    // What was typed and not confirmed is dropped.
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("-9");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await page.waitForTimeout(200);
    expect(fake.calls).toHaveLength(2);
});

test("shows a refusal, and does not send too much boost", async ({ page }) => {
    const fake = await fakeEditor(page);
    const card = await openCard(page, PEQ);
    const gain = card.locator(".gain .exact");
    await gain.fill("12");
    await gain.press("Enter");
    await expect(card.locator(".editor-status")).toContainText("6.0 dB");
    expect(fake.calls).toEqual([]);
    fake.refuse = true;
    await gain.fill("-1");
    await gain.press("Enter");
    await expect(card.locator(".editor-status")).toHaveText("Invented refusal");
    await expect(gain).toHaveValue("5.5");
});

test("follows the input level only while the card is visible", async ({ page }) => {
    const fake = await fakeEditor(page);
    await openCard(page, PEQ, WITH_LEVEL);
    await expect.poll(() => fake.open.size).toBe(1);
    await page.setViewportSize({ width: 800, height: 600 });
    await page.locator(PEQ).evaluate((card) => card.style.setProperty("display", "none"));
    await expect.poll(() => fake.open.size).toBe(0);
    await page.locator(PEQ).evaluate((card) => card.style.removeProperty("display"));
    await expect.poll(() => fake.open.size).toBe(1);
    // Another page of Home Assistant.
    await page.evaluate(() => {
        history.pushState(null, "", "/profile");
        window.dispatchEvent(new Event("location-changed"));
    });
    await expect.poll(() => fake.open.size).toBe(0);
});

test("works with an older integration", async ({ page }) => {
    const fake = await fakeEditor(page);
    fake.isOld = true;
    const seen = watch(page);
    const card = await openCard(page, PEQ, WITH_LEVEL);
    const { limits: _limits, channels: _channels, ...old } = ATTRIBUTES;
    await setStates(page, { "sensor.peq_boost": [BOOST, old] });
    await expect(card.locator(".editor-status")).toContainText("update TOPPING Control");
    await expect(card.locator(".curve.large")).toBeVisible();
    await expect(card.locator(".panel.filter")).toHaveCount(0);
    await expect(card.locator(".input-level")).toHaveCount(0);
    expect(seen).toEqual({ errors: [], calls: [] });
    expect(fake.calls).toEqual([]);
});

test("mirrors the page from right to left, but not the axes", async ({ page }) => {
    const fake = await fakeEditor(page);
    const card = await openCard(page, PEQ);
    await page.evaluate(() => {
        document.documentElement.dir = "rtl";
    });
    const slider = card.locator(".frequency .track");
    await slider.focus();
    await page.keyboard.press("End");
    await expect.poll(() => fake.calls.length).toBe(1);
    expect(fake.calls[0]?.data["frequency"]).toBe(20000);
    const mark = await card.locator(".mark.chosen").boundingBox();
    const plot = await card.locator(".plot").boundingBox();
    // Filter 1 at 105 Hz is on the left side in every language.
    expect(((mark?.x ?? 0) + 14 - (plot?.x ?? 0)) / (plot?.width ?? 1)).toBeLessThan(0.5);
});

for (const type of ["topping-control-medium-card", WIDE, PEQ]) {
    test(`draws a line for each channel: ${type}`, async ({ page }) => {
        const card = await openCard(page, type);
        await setStates(page, { "sensor.peq_boost": [BOOST, { ...ATTRIBUTES, right: QUIETER }] });
        await expect(card.locator(".curve path.line")).toHaveCount(2);
        const drawn = await card.locator(".curve path.line").evaluateAll((lines) =>
            lines.map((line) => {
                const { display, stroke, strokeWidth } = getComputedStyle(line);
                return display === "inline" && stroke !== "none" && parseFloat(strokeWidth) > 0;
            }),
        );
        expect(drawn).toEqual([true, true]);
    });
}

for (const type of [PEQ, LARGE]) {
    test(`sends no number when the page is left: ${type}`, async ({ page }) => {
        const fake = await fakeEditor(page);
        const card = await openCard(page, type);
        if (type !== PEQ) {
            await card.locator(".open-editor").click();
        }
        await card.locator(".gain .exact").click();
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.type("-5");
        await card.evaluate((element) => element.remove());
        await page.waitForTimeout(300);
        expect(fake.calls).toEqual([]);
    });
}

for (const [type, part] of [
    [PEQ, ".gain .track"],
    ["topping-control-medium-card", "input"],
] as const) {
    test(`sends nothing when a held slider loses the focus: ${type}`, async ({ page }) => {
        const fake = await fakeEditor(page);
        const seen = watch(page);
        const card = await openCard(page, type);
        const slider = card.locator(part).first();
        await slider.scrollIntoViewIfNeeded();
        const [from, to, end] = [
            await placeOf(slider, 0.7),
            await placeOf(slider, 0.3),
            await placeOf(slider, 0.9),
        ];
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 4 });
        const next = card.locator(type === PEQ ? ".filters .preamp" : "button").first();
        await next.focus();
        if (type === PEQ) {
            await page.keyboard.press("Enter");
            await expect(card.locator(".filter-name")).toHaveText("Preamp");
        }
        await page.mouse.move(end.x, end.y, { steps: 4 });
        await page.mouse.up();
        await page.waitForTimeout(300);
        expect(fake.calls).toEqual([]);
        expect(seen.calls).toEqual([]);
        expect(seen.errors).toEqual([]);
    });

    test(`sends once when a finger leaves a slider: ${type}`, async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "Only Chromium offers a finger that moves");
        const fake = await fakeEditor(page);
        const seen = watch(page);
        const slider = (await openCard(page, type)).locator(part).first();
        await slider.scrollIntoViewIfNeeded();
        const [from, to] = [await placeOf(slider, 0.7), await placeOf(slider, 0.3)];
        const client = await page.context().newCDPSession(page);
        const touch = (kind: string, touchPoints: object[]) =>
            client.send("Input.dispatchTouchEvent", { type: kind, touchPoints } as never);
        await client.send("Emulation.setTouchEmulationEnabled", { enabled: true });
        await touch("touchStart", [from]);
        for (let i = 1; i <= 5; i++) {
            await touch("touchMove", [{ ...from, x: from.x + ((to.x - from.x) * i) / 5 }]);
        }
        expect([...fake.calls, ...seen.calls]).toEqual([]);
        await touch("touchEnd", []);
        await expect.poll(() => fake.calls.length + seen.calls.length).toBe(1);
        await page.waitForTimeout(300);
        expect(fake.calls.length + seen.calls.length).toBe(1);
    });
}

test("adds, imports, renames and exports PEQ profiles", async ({ page, browserName }) => {
    const fake = await fakeEditor(page);
    const seen = watch(page);
    const card = await openCard(page, PEQ);
    const part = (name: string) => card.locator(`.profile-${name}`);
    /** The device reports its profiles again, with another one active. */
    const report = (slot: string, profiles: number, names: Record<string, string>) =>
        setStates(page, {
            "sensor.peq_boost": [BOOST, { ...ATTRIBUTES, slot, profiles, names }],
            "select.peq_index_control": [
                slot,
                { options: Array.from({ length: profiles }, (_, i) => `EQ${i + 1}`) },
            ],
        });
    const focused = () =>
        card.evaluate((element) => element.shadowRoot?.activeElement?.className ?? "");

    await part("new").click();
    await expect(part("name")).toBeFocused();
    await expect(part("warning")).toContainText("can become louder");
    await page.keyboard.type("A name that is too long");
    await expect(part("name")).toHaveValue("A name that is");
    await part("name").fill("Studio");
    await page.keyboard.press("Enter");
    // An update of the state keeps the text and the focus.
    await report("EQ2", 7, { EQ2: "Brighter" });
    await expect(card.locator("#peqSlotControl")).toContainText("Brighter");
    await expect(part("name")).toHaveValue("Studio");
    await expect(part("name")).toBeFocused();
    expect(fake.calls).toEqual([]);
    await part("confirm").click();
    await expect(part("form")).toHaveCount(0);
    expect(fake.calls).toEqual([{ service: "add_peq_profile", data: { name: "Studio" } }]);
    expect(await focused()).toBe("profile-new");
    await report("EQ8", 8, { EQ8: "Studio" });

    // A file with a wrong line: the error names it, and everything stays for a correction.
    const wrong = "Preamp: -6.0 dB\nFilter 1: ON XX Fc 105 Hz";
    await part("load").click();
    await part("name").fill("Import");
    await part("file").evaluate((input: HTMLInputElement, content) => {
        const chosen = new DataTransfer();
        chosen.items.add(new File([content], "ParametricEQ.txt", { type: "text/plain" }));
        input.files = chosen.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
    }, wrong.replace("\n", "\r\n"));
    await expect(part("text")).toHaveValue(wrong);
    fake.error = {
        code: "service_validation_error",
        message: "Line 2 of the text is not supported, so nothing was changed.",
        translation_key: "peq_import_line",
    };
    await part("confirm").click();
    await expect(part("status")).toContainText("Line 2 of the text");
    await expect(part("name")).toHaveValue("Import");
    await expect(part("text")).toHaveValue(wrong);
    fake.error = undefined;
    const right = "Preamp: -6.0 dB\nFilter 1: ON PK Fc 105 Hz Gain 5.5 dB Q 0.7";
    await part("text").fill(right);
    await part("confirm").click();
    await expect(part("form")).toHaveCount(0);
    expect(fake.calls.slice(1)).toEqual([
        { service: "add_peq_profile", data: { name: "Import", text: wrong } },
        { service: "add_peq_profile", data: { name: "Import", text: right } },
    ]);
    await report("EQ9", 9, { EQ9: "Import" });

    await part("rename").click();
    await expect(part("name")).toHaveValue("Import");
    await part("name").fill("Living room");
    await page.keyboard.press("Enter");
    await expect(part("form")).toHaveCount(0);
    expect(fake.calls[3]).toEqual({
        service: "rename_peq_profile",
        data: { slot: "EQ9", name: "Living room" },
    });
    await report("EQ9", 9, { EQ9: "Living room" });
    await expect(card.locator("#peqSlotControl")).toContainText("Living room");

    const id = await findPeqEntity(card);
    fake.response = { [id]: { slot: "EQ9", name: "Living room", text: right } };
    await part("export").click();
    await expect(part("text")).toHaveValue(right);
    await part("copy").click();
    await expect(part("status")).toHaveText("The text was copied.");
    const [download] = await Promise.all([page.waitForEvent("download"), part("download").click()]);
    expect(download.suggestedFilename()).toBe("PEQ-Living-room.txt");
    // Copied without the clipboard of a secure context too, as with plain http.
    await page.evaluate(() =>
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }),
    );
    await part("copy").click();
    await expect(part("status")).toHaveText("The text was copied.");
    await part("close").click();
    expect(await focused()).toBe("profile-export");
    if (browserName === "chromium") {
        // What was copied last is really in the clipboard.
        await part("load").click();
        await part("text").focus();
        await page.keyboard.press("ControlOrMeta+v");
        await expect(part("text")).toHaveValue(right);
        await part("close").click();
    }

    await report("EQ10", 10, { EQ10: "Last" });
    await expect(part("new")).toBeDisabled();
    await expect(part("load")).toBeDisabled();
    await expect(part("reason")).toContainText("TOPPING app");
    expect(fake.calls).toHaveLength(5);
    expect(seen.errors).toEqual([]);
});
