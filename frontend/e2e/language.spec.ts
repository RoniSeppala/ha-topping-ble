/** The texts of the cards in the language of the user, in the real frontend. */

import { type Page, expect, test } from "@playwright/test";

import { openCard, watch } from "./helpers";

/** Invented files, so that this test does not depend on real translations. */
const FILES: Record<string, object> = {
    fi: { input: "Tulo (testi)", output: "Lähtö (testi)" },
    ar: { input: "اختبار الإدخال", output: "اختبار الإخراج" },
    // Longer than the column of these labels in English, and one longer than the other.
    ka: { input: "Test of an input", output: "Test of an output" },
};

/** Change the language of the user, as the profile page does. */
async function changeLanguage(page: Page, language: string): Promise<void> {
    await page.evaluate(async (language) => {
        const { hass } = document.querySelector("home-assistant") as unknown as {
            hass: { callWS(message: object): Promise<unknown> };
        };
        await hass.callWS({
            type: "frontend/set_user_data",
            key: "language",
            value: { language, number_format: "language", time_format: "language" },
        });
    }, language);
}

test("keeps the buttons clear of long labels", async ({ page }) => {
    await page.route("**/topping_ble/translations/ka.json*", (route) =>
        route.fulfill({ json: FILES.ka }),
    );
    const card = await openCard(page, "topping-ble-compact-card");
    const edges = (route: string) =>
        card.locator(`.line.${route}`).evaluate((line) => {
            const text = document.createRange();
            text.selectNodeContents(line.querySelector(".label") as Element);
            return {
                label: text.getBoundingClientRect().right,
                buttons: line.querySelector("button")?.getBoundingClientRect().left ?? 0,
            };
        });
    try {
        await changeLanguage(page, "ka");
        await page.reload();
        await expect(card.locator(".line.output .label")).toHaveText("Test of an output");
        const [input, output] = [await edges("input"), await edges("output")];
        expect(input.label).toBeLessThan(input.buttons);
        expect(output.label).toBeLessThan(output.buttons);
        expect(input.buttons).toBeCloseTo(output.buttons, 0);
    } finally {
        await changeLanguage(page, "en");
    }
});

test("follows the language of the user, also from right to left", async ({ page }) => {
    const seen = watch(page);
    const requests: URL[] = [];
    await page.route("**/topping_ble/translations/*.json*", async (route) => {
        const url = new URL(route.request().url());
        requests.push(url);
        const file = FILES[/([^/]+)\.json$/.exec(url.pathname)?.[1] ?? ""];
        await (file ? route.fulfill({ json: file }) : route.fulfill({ status: 404 }));
    });
    const card = await openCard(page, "topping-ble-medium-card");
    const label = card.locator(".group.input .label");
    await expect(label).toHaveText("Input");
    try {
        await changeLanguage(page, "fi");
        await page.reload();
        await expect(label).toHaveText("Tulo (testi)");
        // The version in the address makes browsers load the texts after an update.
        const version = await page.evaluate(
            () => performance.getEntriesByType("resource").find((entry) => entry.name.includes("topping-ble-card.js"))?.name,
        );
        expect(requests.at(-1)?.search).toBe(new URL(version as string).search);
        expect(requests.at(-1)?.search).toMatch(/^\?v=\d/);

        await changeLanguage(page, "ar");
        await page.reload();
        await expect(label).toHaveText("اختبار الإدخال");
        const box = async (selector: string) => {
            const found = await card.locator(selector).first().boundingBox();
            return found as NonNullable<typeof found>;
        };
        // Mirrored: the name is right of the power button. The curve is not.
        expect((await box(".name")).x).toBeGreaterThan((await box(".round")).x);
        const [low, high] = [card.getByText("20", { exact: true }), card.getByText("10k")];
        expect((await low.boundingBox())?.x).toBeLessThan((await high.boundingBox())?.x ?? 0);
        // Nothing sticks out of the card.
        expect(
            await card.locator("ha-card").evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        ).toBe(true);
        await card.screenshot({ path: "screenshots/medium-ar.png", animations: "disabled" });
    } finally {
        await changeLanguage(page, "en");
    }
    await page.reload();
    await expect(label).toHaveText("Input");
    expect(seen.errors.filter((error) => !/status of 404/.test(error))).toEqual([]);
    expect(seen.calls).toEqual([]);
});
