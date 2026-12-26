/** The general cards and the smaller extra cards in the real frontend. */

import { type Locator, type Page, expect, test } from "@playwright/test";

import {
    AWAKE,
    SOUND,
    fakeEditor,
    openCard,
    pointOf,
    saveDashboard,
    setStates,
    setVolume,
    typeInto,
    waitForHass,
    watch,
} from "./helpers";

const GENERAL = ["small", "dial", "medium", "large", "wide"];
const WIDE = "topping-control-wide-card";
const LEVEL = "topping-control-level-card";
const BUTTONS = "topping-control-buttons-card";
/** What an extra card shows instead of the volume. */
const PARTS: Record<string, string> = { level: ".input-level.large .bands", buttons: ".keys" };
const MUTED: typeof AWAKE = {
    "switch.mute_control": ["on"],
    "binary_sensor.mute": ["on"],
    "number.volume_control": ["unavailable"],
};
const NAMES = { peq_names: { EQ2: "HD 650" } };

function hasPeqNames(type: string): boolean {
    return /medium|large|wide/.test(type);
}

function optionsOf(type: string): object {
    return hasPeqNames(type) ? NAMES : {};
}

/** How much wider the content is than the card. */
async function overflowOf(card: Locator): Promise<number> {
    return card
        .locator("ha-card > .content")
        .evaluate((content) => content.scrollWidth - content.clientWidth);
}

async function picture(page: Page, card: Locator, name: string): Promise<void> {
    // The pointer could rest on a button.
    await page.mouse.move(0, 0);
    await card.screenshot({ path: `screenshots/${name}.png`, animations: "disabled" });
}

for (const short of [...GENERAL, ...Object.keys(PARTS)]) {
    const type = `topping-control-${short}-card`;
    const name = `TOPPING Control ${short === "level" ? "input level" : short}`;
    const part = PARTS[short];

    /** The card shows what it is for. */
    const expectContent = async (card: Locator) =>
        part
            ? expect(card.locator(part)).toBeVisible()
            : expect(card.locator(".level")).toHaveText("−40.0 dB");

    test(`adds the ${short} card with the visual editor`, async ({ page }) => {
        await fakeEditor(page);
        const seen = watch(page);
        await page.goto("/profile");
        await waitForHass(page);
        await setStates(page, { ...AWAKE, ...SOUND });
        await saveDashboard(page, []);
        await page.goto("/card-test/0?edit=1");
        await page.locator("hui-section .add").click();
        await page.locator("hui-dialog-create-card").getByText("By card").click();
        const picker = page.locator("hui-card-picker");
        await typeInto(picker.locator("ha-input-search input"), name);
        await expectContent(picker.locator(type));
        await page.screenshot({ path: `screenshots/${short}-picker.png` });
        await picker.getByRole("button", { name, exact: true }).click();
        const dialog = page.locator("hui-dialog-edit-card");
        const preview = dialog.locator(type);
        await expectContent(preview);
        await typeInto(dialog.locator("ha-selector-text input").first(), "Desk");
        await expect(preview.locator(".name")).toHaveText("Desk");
        if (hasPeqNames(type)) {
            await dialog.getByText("Names of the PEQ slots").click();
            await typeInto(dialog.locator("ha-form-expandable ha-selector-text input").nth(1), "HD 650");
            await expect(preview.locator("#peqSlotControl option:checked")).toHaveText(
                "HD 650 (EQ2)",
            );
            await page.screenshot({
                path: `screenshots/${short}-editor.png`,
                animations: "disabled",
            });
        }
        if (type === WIDE) {
            // The level is shown by default, and the form says so.
            const level = dialog.locator("ha-selector-boolean");
            await expect(level.getByRole("switch")).toBeChecked();
            await expect(preview.locator(".input-level")).toBeVisible();
            await level.locator("ha-switch").click();
            await expect(preview.locator(".input-level")).toHaveCount(0);
        }
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog.locator(type)).toHaveCount(0);
        await expect(page.locator(`hui-section ${type} .name`)).toHaveText("Desk");
        expect(seen).toEqual({ errors: [], calls: [] });
    });

    for (const colorScheme of ["light", "dark"] as const) {
        test(`takes pictures of the ${short} card, ${colorScheme}`, async ({
            page,
            browserName,
        }) => {
            test.skip(browserName !== "chromium", "One set of pictures is enough");
            await page.emulateMedia({ colorScheme });
            await page.setViewportSize({ width: 1280, height: 2000 });
            await fakeEditor(page);
            const seen = watch(page);
            const card = await openCard(page, type, optionsOf(type));
            if (/level|wide/.test(short)) {
                await expect(card.locator(".meters")).toContainText("−18");
            }
            await picture(page, card, `${short}-${colorScheme}`);
            if (!part) {
                await setStates(page, MUTED);
                await expect(card.locator(".level")).toContainText("Muted");
                await picture(page, card, `${short}-muted-${colorScheme}`);
                await setStates(page, AWAKE);
            }
            for (const width of [390, 320]) {
                await page.setViewportSize({ width, height: 2000 });
                await expectContent(card);
                await picture(page, card, `${short}-${width}-${colorScheme}`);
                expect(await overflowOf(card)).toBeLessThanOrEqual(0);
            }
            expect(seen).toEqual({ errors: [], calls: [] });
        });
    }
}

test("takes pictures of other states", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "One set of pictures is enough");
    await page.setViewportSize({ width: 1280, height: 2600 });
    const medium = await openCard(page, "topping-control-medium-card", NAMES);
    await setStates(page, {
        "select.headphone_gain_control": ["high", { options: ["low", "high"] }],
        "switch.peq_control": ["unknown"],
        "select.output_control": [
            "HPA BAL",
            { options: ["ALL", "HPA ALL", "LO ALL", "HPA SE", "HPA BAL", "LO SE", "LO BAL"] },
        ],
        "select.input_control": ["USB", { options: ["USB", "OPT", "COAX", "BT"] }],
    });
    await expect(medium.locator(".output button")).toHaveCount(7);
    await picture(page, medium, "medium-all-outputs");

    // The level card says itself why there is no level.
    const names = [...GENERAL, "buttons"];
    await saveDashboard(page, names.map((name) => ({ type: `custom:topping-control-${name}-card` })));
    const large = page.locator("topping-control-large-card");
    await expect(large.locator(".output button")).toHaveCount(7);
    await picture(page, large, "large-all-outputs");

    await setStates(page, {
        ...Object.fromEntries(
            [...Object.keys(AWAKE), ...Object.keys(SOUND)]
                .filter((key) => /^button\.|control$/.test(key) && key !== "switch.power_control")
                .map((key) => [key, ["unavailable"] as [string]]),
        ),
        "switch.power_control": ["off"],
        "binary_sensor.power": ["off"],
        "sensor.control_state": ["standby"],
    });
    for (const name of names) {
        const card = page.locator(`topping-control-${name}-card`);
        await expect(card.locator(".notice")).toContainText("standby");
        await picture(page, card, `${name}-standby`);
    }
});

for (const name of ["medium", "large"]) {
    test(`sends one action for each control of the ${name} card`, async ({ page }) => {
        const seen = watch(page);
        const card = await openCard(page, `topping-control-${name}-card`);
        await card.getByRole("button", { name: "OPT", exact: true }).click();
        await card.getByRole("button", { name: "LO SE", exact: true }).click();
        await card.locator(".muteControl").click();
        await expect.poll(() => seen.calls.length).toBe(3);
        expect(
            seen.calls.map(({ domain, service, service_data }) => [domain, service, service_data]),
        ).toEqual([
            ["select", "select_option", { option: "OPT" }],
            ["select", "select_option", { option: "LO SE" }],
            ["switch", "turn_on", {}],
        ]);
        expect(seen.errors).toEqual([]);
    });
}

for (const [button, value] of [
    ["minus", -40.5],
    ["plus", -39.5],
] as const) {
    test(`changes the volume of the dial card by one step: ${button}`, async ({ page }) => {
        const seen = watch(page);
        const card = await openCard(page, "topping-control-dial-card");
        await card.locator(`.${button}`).click();
        await expect.poll(() => seen.calls.length).toBe(1);
        expect(seen.calls[0]).toEqual({
            domain: "number",
            service: "set_value",
            service_data: { value },
        });
        expect(seen.errors).toEqual([]);
    });
}

test("sends one action for each button of the buttons card", async ({ page }) => {
    const seen = watch(page);
    const card = await openCard(page, BUTTONS);
    // The states are invented, so the integration behind them ignores the presses.
    for (const [index, name] of ["A Input Select", "B Previous Track", "C1 Scene", "C2 Scene"].entries()) {
        const button = card.getByRole("button", { name, exact: true });
        await expect(button).toHaveAttribute("aria-disabled", "false");
        await button.click();
        await expect.poll(() => seen.calls.length).toBe(index + 1);
    }
    expect(seen.calls.map(({ domain, service, service_data }) => [domain, service, service_data]))
        .toEqual(Array(4).fill(["button", "press", {}]));
    expect(seen.errors).toEqual([]);
});

for (const type of ["topping-control-small-card", "topping-control-medium-card"]) {
    test(`sends the volume of ${type} once, on release`, async ({ page }) => {
        const seen = watch(page);
        const slider = (await openCard(page, type)).locator("input");
        const from = await pointOf(slider, -40);
        const to = await pointOf(slider, -60);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 5 });
        expect(seen.calls).toEqual([]);
        await page.mouse.up();
        await expect.poll(() => seen.calls.length).toBe(1);
        const value = seen.calls[0]?.service_data["value"] as number;
        expect(Math.abs(value + 60)).toBeLessThanOrEqual(1);
    });
}

/** A point on the dial, whose arc covers 270 degrees from the lower left. */
async function dialPoint(card: Locator, level: number): Promise<{ x: number; y: number }> {
    const box = await card.locator(".dial svg").boundingBox();
    if (!box) {
        throw new Error("The dial is not visible");
    }
    const angle = ((135 + ((level + 99) / 79) * 270) * Math.PI) / 180;
    const radius = (92 / 240) * box.width;
    return {
        x: box.x + box.width / 2 + radius * Math.cos(angle),
        y: box.y + box.height / 2 + radius * Math.sin(angle),
    };
}

for (const type of ["topping-control-dial-card", "topping-control-large-card", WIDE]) {
    test(`turns the dial of ${type} by its handle, and sends the volume on release`, async ({ page }) => {
        const seen = watch(page);
        const card = await openCard(page, type);
        const to = await dialPoint(card, -60);
        // A tap or a drag elsewhere on the dial changes nothing.
        await page.mouse.click(to.x, to.y);
        const from = await dialPoint(card, -40);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        for (let level = -41; level >= -60; level--) {
            const { x, y } = await dialPoint(card, level);
            await page.mouse.move(x, y);
        }
        await expect(card.locator(".level")).toHaveText("−60.0 dB");
        expect(seen.calls).toEqual([]);
        await page.mouse.up();
        await expect.poll(() => seen.calls.map((call) => call.service_data)).toEqual([{ value: -60 }]);
        await setVolume(page, "-60");
        await setVolume(page, "-70");
        await expect(card.locator(".level")).toHaveText("−70.0 dB");
        expect(seen.errors).toEqual([]);
    });
}

for (const name of ["dial", "large", "wide"]) {
    test(`turns the dial of the ${name} card with a finger, and scrolls beside the handle`, async ({
        page,
        browserName,
    }) => {
        test.skip(browserName !== "chromium", "Only Chromium offers a finger that moves");
        const seen = watch(page);
        await page.setViewportSize({ width: 884, height: 460 });
        const card = await openCard(page, `topping-control-${name}-card`);
        const client = await page.context().newCDPSession(page);
        await client.send("Emulation.setTouchEmulationEnabled", { enabled: true });
        const touch = (type: string, touchPoints: object[]) =>
            client.send("Input.dispatchTouchEvent", { type, touchPoints } as never);
        const scrolled = () => page.evaluate(() => document.scrollingElement?.scrollTop ?? 0);

        const box = await card.locator(".dial svg").boundingBox();
        const middle = { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
        await touch("touchStart", [middle]);
        for (let i = 1; i <= 15; i++) {
            await touch("touchMove", [{ ...middle, y: middle.y - 4 * i }]);
        }
        await touch("touchEnd", []);
        await expect.poll(scrolled).toBeGreaterThan(20);
        expect(seen.calls).toEqual([]);

        // The page can still move for a moment after the finger is gone.
        await page.waitForTimeout(500);
        await card.locator(".dial").evaluate((dial) => dial.scrollIntoView({ block: "center" }));
        const before = await scrolled();
        await touch("touchStart", [await dialPoint(card, -40)]);
        for (let level = -41; level >= -60; level--) {
            await touch("touchMove", [await dialPoint(card, level)]);
        }
        await expect(card.locator(".dial .level")).toHaveText("−60.0 dB");
        expect(seen.calls).toEqual([]);
        await touch("touchEnd", []);
        await expect.poll(() => seen.calls.length).toBe(1);
        expect(seen.calls[0]).toMatchObject({ service: "set_value", service_data: { value: -60 } });
        expect(await scrolled()).toBe(before);
    });
}

test("does not wrap the dial from quiet to loud", async ({ page }) => {
    const seen = watch(page);
    const card = await openCard(page, "topping-control-large-card");
    await setVolume(page, "-95");
    await expect(card.locator(".level")).toHaveText("−95.0 dB");
    const from = await dialPoint(card, -95);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    // Down past the quiet end, and across the gap to the loud end.
    for (let level = -96; level >= -132; level--) {
        const { x, y } = await dialPoint(card, level);
        await page.mouse.move(x, y);
    }
    await expect(card.locator(".level")).toHaveText("−99.0 dB");
    await page.mouse.up();
    await expect.poll(() => seen.calls.map((call) => call.service_data)).toEqual([{ value: -99 }]);
});

test("shows the present choices as soon as it is drawn", async ({ page }) => {
    const card = await openCard(page, "topping-control-large-card");
    // Only the enabled ones are offered.
    await expect(card.locator("#filterControl option")).toHaveCount(2);
    // The name of the profile on the device.
    await expect(card.locator("#peqSlotControl option:checked")).toHaveText("Bright (EQ2)");
    const values = await card.evaluate(async (element) => {
        type Card = HTMLElement & {
            hass: unknown;
            _config: unknown;
            setConfig(config: unknown): void;
            updateComplete: Promise<unknown>;
        };
        const shown = element as Card;
        const fresh = document.createElement(shown.localName) as Card;
        fresh.setConfig(shown._config);
        fresh.hass = shown.hass;
        document.body.append(fresh);
        await fresh.updateComplete;
        const lists = [...(fresh.shadowRoot?.querySelectorAll("select") ?? [])];
        const result = lists.map((list) => list.value);
        fresh.remove();
        return result;
    });
    expect(values).toEqual(["EQ2", "S2", "f_3"]);
});

test("shows an extra card with only a title", async ({ page }) => {
    await fakeEditor(page);
    await openCard(page, BUTTONS);
    const titles = {
        peq: "PEQ",
        level: "Input level",
        settings: "Settings",
        buttons: "Buttons of the remote control",
    };
    const names = Object.keys(titles);
    await saveDashboard(page, names.map((name) => ({ type: `custom:topping-control-${name}-card` })));
    for (const [name, title] of Object.entries(titles)) {
        const card = page.locator(`topping-control-${name}-card`);
        await expect(card.locator(".name")).toHaveText(title);
        await expect(card.locator(".powerControl, .status")).toHaveCount(0);
    }
});

test("arranges the wide card by its own width", async ({ page }) => {
    await fakeEditor(page);
    await page.setViewportSize({ width: 1400, height: 1600 });
    const card = await openCard(page, WIDE, NAMES);
    /** Where the volume, the PEQ and the level with the buttons start. */
    const places = () =>
        card.locator(".areas > .area").evaluateAll((areas) =>
            areas.map((area) => {
                const { x, y } = area.getBoundingClientRect();
                return { x: Math.round(x), y: Math.round(y) };
            }),
        );
    const columns = async () => new Set((await places()).map(({ x }) => x)).size;
    await expect(card.locator(".areas > .area")).toHaveCount(3);
    await expect(card.locator(".meters")).toContainText("−18");
    // The window is wide, but the section is not.
    await expect.poll(columns).toBe(1);

    await saveDashboard(page, [{ type: `custom:${WIDE}`, ...NAMES }], "panel");
    for (const [width, count] of [
        [1400, 3],
        [800, 2],
        [390, 1],
    ] as const) {
        await page.setViewportSize({ width, height: 1600 });
        await expect.poll(columns).toBe(count);
        const [volume, peq, side] = await places();
        expect(volume?.y === peq?.y).toBe(count > 1);
        expect(volume?.y === side?.y).toBe(count > 2);
        expect(await overflowOf(card)).toBeLessThanOrEqual(0);
        await picture(page, card, `wide-${count}-columns`);
    }
});

test("shows the level and the spectrum on the level card", async ({ page }) => {
    const fake = await fakeEditor(page);
    const seen = watch(page);
    const card = await openCard(page, LEVEL);
    await expect(card.locator(".input-level.large:not(.idle)")).toBeVisible();
    await expect(card.locator(".meter-value")).toHaveText(["−18 dB", "−21 dB"]);
    await expect(card.locator(".levels span")).toHaveText(["0", "−20", "−40", "−60"]);
    await expect(card.locator(".meter-state")).toHaveCount(0);
    // The louder a band is, the higher is its bar.
    const heights = await card
        .locator(".bands .meter > div")
        .evaluateAll((bars) => bars.map((bar) => bar.getBoundingClientRect().height));
    expect(heights).toHaveLength(30);
    expect(Math.min(...heights)).toBeGreaterThan(0);
    // The invented signal is loud at this band, and quiet at the last one.
    expect(heights[8]).toBeGreaterThan((heights[29] as number) * 2);

    // An older integration does not know the level. The card stays, and says so.
    fake.isOld = true;
    await page.reload();
    await expect(card.locator(".meter-state")).toHaveText("Unavailable");
    await expect(card.locator(".input-level.large.idle")).toBeVisible();
    expect(seen).toEqual({ errors: [], calls: [] });
});

test("follows the input level once for all cards of a page", async ({ page }) => {
    const fake = await fakeEditor(page);
    await page.setViewportSize({ width: 1280, height: 3000 });
    const level = await openCard(page, LEVEL);
    const wide = page.locator(WIDE);
    await saveDashboard(page, [LEVEL, WIDE].map((type) => ({ type: `custom:${type}` })));
    for (const card of [level, wide]) {
        await expect(card.locator(".input-level:not(.idle) .meters")).toContainText("−18");
    }
    await expect.poll(() => fake.open.size).toBe(1);
    // It goes on for the card that is left.
    await level.evaluate((card) => card.remove());
    await page.waitForTimeout(300);
    expect(fake.open.size).toBe(1);
    await expect(wide.locator(".input-level:not(.idle)")).toBeVisible();
    await wide.evaluate((card) => card.remove());
    await expect.poll(() => fake.open.size).toBe(0);
});
