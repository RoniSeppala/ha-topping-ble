/** The settings card in the real frontend, with invented states. */

import { type Locator, type Page, expect, test } from "@playwright/test";

import {
    changeLanguage,
    openCard,
    saveDashboard,
    setStates,
    showLanguage,
    typeInto,
    waitForHass,
    watch,
} from "./helpers";

const SETTINGS_CARD = "topping-control-settings-card";
const TABS = ["input", "output", "display", "advanced"] as const;

/** What every list of a tab shows, by its name. */
async function shownIn(card: Locator): Promise<Record<string, string>> {
    return card.locator("[role=tabpanel]").evaluate((panel) =>
        Object.fromEntries(
            [...panel.querySelectorAll("select")].map((list) => [
                list.getAttribute("aria-label"),
                list.selectedOptions[0]?.textContent?.trim().replace(/\s/g, " "),
            ]),
        ),
    );
}

async function picture(page: Page, card: Locator, name: string): Promise<void> {
    await page.mouse.move(0, 0);
    await card.screenshot({ path: `screenshots/${name}.png`, animations: "disabled" });
}

test("adds the settings card with the visual editor", async ({ page }) => {
    const seen = watch(page);
    await openCard(page, SETTINGS_CARD);
    await saveDashboard(page, []);
    await page.goto("/card-test/0?edit=1");
    await waitForHass(page);
    await page.locator("hui-section .add").click();
    await page.locator("hui-dialog-create-card").getByText("By card").click();
    const picker = page.locator("hui-card-picker");
    await typeInto(picker.locator("ha-input-search input"), "topping control settings");
    await expect(picker.locator(`${SETTINGS_CARD} [role=tablist]`)).toBeVisible();
    await picker.getByRole("button", { name: "TOPPING Control settings" }).click();
    const dialog = page.locator("hui-dialog-edit-card");
    await expect(dialog.locator(`${SETTINGS_CARD} [role=tablist]`)).toBeVisible();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.locator(SETTINGS_CARD)).toHaveCount(0);
    await expect(page.locator(`hui-section ${SETTINGS_CARD} [role=tablist]`)).toBeVisible();
    expect(seen.calls).toEqual([]);
    expect(seen.errors).toEqual([]);
});

test("shows the reported values with the names of Home Assistant", async ({ page }) => {
    const seen = watch(page);
    const card = await openCard(page, SETTINGS_CARD);
    const shown: Record<string, Record<string, string>> = {};
    for (const tab of TABS) {
        await card.locator(`#tab-${tab}`).click();
        shown[tab] = await shownIn(card);
    }
    expect(shown).toEqual({
        input: {
            "Input switching": "Auto Detect",
            "USB mode": "UAC 2.0",
            "Bluetooth audio": "On",
            "S/PDIF input": "1",
        },
        output: {
            "PCM filter": "F-3: Linear Phase Fast Roll-Off",
            Balance: "−1.5 dB",
            "Volume step control": "0.5 dB",
            Polarity: "Normal",
            "Line out mode": "Preamp",
        },
        display: {
            "Display language": "English",
            "Display theme": "Aurora",
            "Display mode": "VU",
            "Display brightness": "Medium",
            "Dim screen delay": "30 Seconds",
            "Dim screen style": "Completely Off",
            "VU meter reference level": "+4dBu",
            "VU meter display": "Normal page",
        },
        advanced: {
            "Power trigger": "12V",
            "Trigger output": "Follow Line Out",
            "Volume memory control": "Follow output",
            "PEQ memory": "Disabled",
            "Crossfeed memory": "Disabled",
            "Knob press function": "Home",
            "Knob double press function": "Mute",
            "Remote mute": "Device Mute",
            "Remote button A function": "Input Select",
            "Remote button B function": "Previous Track",
        },
    });
    await card.locator("#tab-input").click();
    await expect(card.locator(".enabledInputs .label")).toHaveText("Enabled inputs");
    await showLanguageOf(page, "fi");
    await card.locator("#tab-input").click();
    const names = Object.keys(await shownIn(card));
    expect(names).not.toContain("USB mode");
    await expect(card.locator(".enabledInputs .label")).not.toHaveText("Enabled inputs");
    expect(names).toHaveLength(4);
    expect(seen.calls).toEqual([]);
    expect(seen.errors).toEqual([]);
});

/** Without the small card, whose texts another helper waits for. */
async function showLanguageOf(page: Page, language: string): Promise<void> {
    await showLanguage(page, language);
    await expect(page.locator(`${SETTINGS_CARD} #tab-input`)).toHaveText("Tulo");
}

test("sends a choice, but nothing by moving through the card", async ({ page, browserName }) => {
    // The paused integration would answer nothing useful.
    await page.routeWebSocket(/\/api\/websocket/, (socket) => {
        const server = socket.connectToServer();
        socket.onMessage((data) => {
            const messages = [JSON.parse(String(data))].flat();
            const others = messages.filter(({ id, type, service }) => {
                const isChange = type === "call_service" && /^(select_option|set_value)$/.test(service);
                if (isChange) {
                    calls.push(messages.find((message) => message.id === id));
                    const error = { code: "home_assistant_error", message: "Invented refusal" };
                    socket.send(JSON.stringify({ id, type: "result", success: false, error }));
                }
                return !isChange;
            });
            if (others.length > 0) {
                server.send(JSON.stringify(others.length === 1 ? others[0] : others));
            }
        });
    });
    const calls: { service: string; service_data: Record<string, unknown> }[] = [];
    const seen = watch(page);
    const card = await openCard(page, SETTINGS_CARD);
    const tab = card.locator("[role=tab][aria-selected=true]");
    await tab.focus();
    for (const [key, id] of [
        ["ArrowRight", "tab-output"],
        ["ArrowRight", "tab-display"],
        ["End", "tab-advanced"],
        ["ArrowRight", "tab-input"],
        ["ArrowLeft", "tab-advanced"],
        ["Home", "tab-input"],
        ["ArrowRight", "tab-output"],
    ] as const) {
        await page.keyboard.press(key);
        await expect(tab).toHaveId(id);
        await expect(tab).toBeFocused();
    }
    if (browserName !== "webkit") {
        // Safari leaves out buttons, unless the user changes a setting of the system.
        for (let i = 0; i < 12; i++) {
            await page.keyboard.press("Tab");
            await expect(card.locator("[role=tab]:focus")).toHaveCount(0);
        }
    }
    expect([...seen.calls, ...calls]).toEqual([]);
    await card.locator("#polarityControl").selectOption("inverted");
    await card.locator("#balanceControl").selectOption("0");
    await expect
        .poll(() => calls.map(({ service, service_data }) => [service, service_data]))
        .toEqual([
            ["select_option", expect.objectContaining({ option: "inverted" })],
            ["set_value", expect.objectContaining({ value: 0 })],
        ]);
    await expect(card.locator(".editor-status")).toContainText("Invented refusal");
    await expect(card.locator("#polarityControl")).toHaveValue("normal");
    await expect(card.locator("#balanceControl")).toHaveValue("-1.5");
});

test("changes the enabled choices of the device", async ({ page }) => {
    const seen = watch(page);
    const card = await openCard(page, SETTINGS_CARD);
    await card.locator("#tab-output").click();
    // Only the enabled ones are offered.
    await expect(card.locator("#filterControl option")).toHaveCount(2);
    await card.locator("#tab-input").click();
    const group = card.locator(".choice-group.enabledInputs");
    await expect(group.getByRole("button", { name: "USB" })).toBeDisabled();
    await group.getByRole("button", { name: "BT" }).click();
    await expect.poll(() => seen.calls.length).toBe(1);
    expect(seen.calls[0]).toEqual({
        domain: "topping_control",
        service: "set_enabled_choices",
        service_data: { choices: ["USB", "OPT", "COAX", "BT"] },
    });
});

test("mirrors the tabs from right to left", async ({ page }) => {
    await openCard(page, SETTINGS_CARD);
    await changeLanguage(page, "he");
    try {
        await page.reload();
        await waitForHass(page);
        const card = page.locator(SETTINGS_CARD);
        await expect(card.locator("[role=tablist]")).toHaveCSS("direction", "rtl");
        const tab = card.locator("[role=tab][aria-selected=true]");
        await tab.focus();
        await page.keyboard.press("ArrowLeft");
        await expect(tab).toHaveId("tab-output");
        const [first, second] = [
            await card.locator("#tab-input").boundingBox(),
            await card.locator("#tab-output").boundingBox(),
        ];
        expect(first?.x).toBeGreaterThan(second?.x ?? Infinity);
    } finally {
        await changeLanguage(page, "en");
    }
});

for (const colorScheme of ["light", "dark"] as const) {
    test(`takes pictures of the settings card, ${colorScheme}`, async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "One set of pictures is enough");
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width: 420, height: 2000 });
        const card = await openCard(page, SETTINGS_CARD);
        for (const width of [420, 320]) {
            await page.setViewportSize({ width, height: 2000 });
            for (const tab of TABS) {
                await card.locator(`#tab-${tab}`).click();
                await picture(page, card, `settings-${tab}-${width}-${colorScheme}`);
                const content = card.locator(".content");
                expect(
                    await content.evaluate((part) => part.scrollWidth - part.clientWidth),
                ).toBeLessThanOrEqual(0);
            }
        }
        await card.locator("#tab-output").click();
        await setStates(page, {
            "select.headphone_gain_control": ["high", { options: ["low", "high"] }],
            "select.polarity_control": ["unavailable"],
        });
        await expect(card.locator(".segments.gain.high")).toBeVisible();
        await picture(page, card, `settings-high-${colorScheme}`);
    });
}
