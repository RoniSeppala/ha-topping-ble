/** The small card in the real frontend, and what every card has in common. */

import { type WebSocketRoute, expect, test } from "@playwright/test";

import {
    AWAKE,
    openCard,
    pointOf,
    saveDashboard,
    setStates,
    setVolume,
    typeInto,
    waitForHass,
    watch,
} from "./helpers";

/** The controls that are not disabled: two buttons, the slider and two lists. */
const USABLE = ":is(button, input, select):enabled";

test("adds the card with the visual editor", async ({ page }) => {
    const seen = watch(page);
    await page.goto("/profile");
    await waitForHass(page);
    await setStates(page, AWAKE);
    await saveDashboard(page, []);
    await page.goto("/card-test/0?edit=1");
    await page.locator("hui-section .add").click();
    await page.locator("hui-dialog-create-card").getByText("By card").click();
    const picker = page.locator("hui-card-picker");
    await typeInto(picker.locator("ha-input-search input"), "topping");
    await expect(picker.locator("topping-control-small-card .level")).toHaveText("−40.0 dB");
    await page.screenshot({ path: "screenshots/picker.png" });
    await picker.getByRole("button", { name: "TOPPING Control small", exact: true }).click();

    // The only device is selected already, so the preview shows it.
    const dialog = page.locator("hui-dialog-edit-card");
    const preview = dialog.locator("topping-control-small-card");
    await expect(preview.locator(".level")).toHaveText("−40.0 dB");
    await expect(dialog.locator("ha-device-picker")).toContainText("TOPPING DX5 II");
    await page.screenshot({ path: "screenshots/editor.png" });
    await typeInto(dialog.locator("ha-selector-text input"), "Desk");
    await expect(preview.locator(".name")).toHaveText("Desk");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.locator("topping-control-small-card")).toHaveCount(0);
    await expect(page.locator("hui-section topping-control-small-card .name")).toHaveText("Desk");
    expect(seen).toEqual({ errors: [], calls: [] });
});

for (const colorScheme of ["light", "dark"] as const) {
    test(`takes pictures in the ${colorScheme} theme`, async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "One set of pictures is enough");
        await page.emulateMedia({ colorScheme });
        const card = await openCard(page);
        await card.screenshot({ path: `screenshots/card-${colorScheme}.png` });
        await setStates(page, {
            "switch.mute_control": ["on"],
            "binary_sensor.mute": ["on"],
            "number.volume_control": ["unavailable"],
        });
        await expect(card.locator(".level")).toHaveText("Muted −40.0 dB");
        await card.screenshot({ path: `screenshots/muted-${colorScheme}.png` });
        await setStates(page, AWAKE);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.screenshot({ path: `screenshots/phone-${colorScheme}.png` });
    });
}

test("shows the device and follows it", async ({ page }) => {
    const seen = watch(page);
    const card = await openCard(page);
    await expect(card.locator("#input")).toHaveValue("USB");
    await setVolume(page, "-52.5");
    await expect(card.locator(".level")).toHaveText("−52.5 dB");
    await expect(card.locator("input")).toHaveValue("-52.5");
    await setStates(page, { "sensor.control_state": ["no_connection"] });
    await expect(card.locator(".notice")).toHaveText("There is no connection to the device.");
    // The sensor gives a key, and the card shows the name of its entity.
    await setStates(page, { "sensor.control_state": ["unsupported_setting", { detail: "step" }] });
    await expect(card.locator(".notice")).toHaveText(
        "Control is not supported with the present settings of the device: Volume step control",
    );
    expect(seen).toEqual({ errors: [], calls: [] });
});

test("sends one action for each control", async ({ page }) => {
    const seen = watch(page);
    const card = await openCard(page);
    await card.locator(".muteControl").click();
    await card.locator("#input").selectOption("COAX");
    await card.locator("#output").selectOption("LO SE");
    await expect.poll(() => seen.calls.length).toBe(3);
    expect(seen.calls.map(({ domain, service, service_data }) => [domain, service, service_data]))
        .toEqual([
            ["switch", "turn_on", {}],
            ["select", "select_option", { option: "COAX" }],
            ["select", "select_option", { option: "LO SE" }],
        ]);
    expect(seen.errors).toEqual([]);
});

test("sends the volume once, when the slider is released", async ({ page }) => {
    const seen = watch(page);
    const slider = (await openCard(page)).locator("input");
    const from = await pointOf(slider, -40);
    const to = await pointOf(slider, -60);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    // The hand can leave the slider before it lets go.
    await page.mouse.move(to.x, to.y + 100);
    expect(seen.calls).toEqual([]);
    await page.mouse.up();
    await expect.poll(() => seen.calls.length).toBe(1);
    await page.waitForTimeout(300);
    expect(seen.calls).toHaveLength(1);
    const value = seen.calls[0]?.service_data["value"] as number;
    expect(Math.abs(value + 60)).toBeLessThanOrEqual(1);
});

test("follows the device again after a drag back to the start", async ({ page }) => {
    const seen = watch(page);
    const card = await openCard(page);
    const slider = card.locator("input");
    const from = await pointOf(slider, -40);
    const to = await pointOf(slider, -60);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.move(from.x, from.y, { steps: 5 });
    await page.mouse.up();
    await setVolume(page, "-70");
    await expect(card.locator(".level")).toHaveText("−70.0 dB");
    await expect(slider).toHaveValue("-70");
    expect(seen.calls).toEqual([]);
});

test("changes the volume with the keys of the slider", async ({ page }) => {
    const seen = watch(page);
    const slider = (await openCard(page)).locator("input");
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => seen.calls.map((call) => call.service_data)).toEqual([{ value: -40.5 }]);
});

test("does not change the output with the arrow keys alone", async ({ page }) => {
    const seen = watch(page);
    const output = (await openCard(page)).locator("#output");
    await output.focus();
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(300);
    expect(seen.calls).toEqual([]);
});

test("pauses control while Home Assistant is not connected", async ({ page }) => {
    let socket: WebSocketRoute | undefined;
    let reachable = true;
    await page.routeWebSocket(/\/api\/websocket/, (route) => {
        if (reachable) {
            socket = route;
            route.connectToServer();
        } else {
            void route.close();
        }
    });
    const card = await openCard(page);
    await expect(card.locator(USABLE)).toHaveCount(5);
    reachable = false;
    await socket?.close();
    await expect(card.locator(".notice")).toContainText("no connection to Home Assistant");
    await expect(card.locator(USABLE)).toHaveCount(0);
    await setVolume(page, "-60");
    await page.waitForTimeout(1500);
    await expect(card.locator(".level")).toHaveText("−40.0 dB");
    reachable = true;
    await expect(card.locator(".level")).toHaveText("−60.0 dB", { timeout: 20_000 });
    await expect(card.locator(USABLE)).toHaveCount(5);
});
