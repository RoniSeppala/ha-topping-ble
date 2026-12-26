/** The setup and the options in every language, as Home Assistant shows them. */

import { type Locator, type Page, expect, test } from "@playwright/test";

import { listLanguages, showLanguage, waitForHass } from "./helpers";

const ADDRESS = "AA:BB:CC:DD:EE:02";
const PAGE = "/config/integrations/integration/topping_control";

/** The texts of a category, by their key without the common beginning. */
async function loadTexts(
    page: Page,
    language: string,
    category: string,
): Promise<Record<string, string>> {
    return page.evaluate(
        async ([language, category]) => {
            const { hass } = document.querySelector("home-assistant") as unknown as {
                hass: {
                    callWS(message: object): Promise<{ resources: Record<string, string> }>;
                };
            };
            const { resources } = await hass.callWS({
                type: "frontend/get_translations",
                language,
                category,
                integration: ["topping_control"],
            });
            const start = `component.topping_control.${category}.`;
            return Object.fromEntries(
                Object.entries(resources).map(([key, text]) => [key.replace(start, ""), text]),
            );
        },
        [language, category] as const,
    );
}

/** Find a button of Home Assistant by its translated name, which arrives a little later. */
async function findButton(page: Page, key: string): Promise<Locator> {
    const name = await page.waitForFunction(
        (key) =>
            (
                document.querySelector("home-assistant") as unknown as {
                    hass: { localize(key: string): string };
                }
            ).hass.localize(key),
        `ui.panel.config.integrations.${key}`,
    );
    return page.getByRole("button", { name: await name.jsonValue(), exact: true }).first();
}

/** Every text that is visible in a dialog. */
async function readTexts(dialog: Locator): Promise<string[]> {
    if ((await dialog.count()) === 0) {
        return [];
    }
    return dialog.evaluate((element) => {
        const texts: string[] = [];
        read(element);
        return texts;

        function read(node: Node): void {
            if (node instanceof Element && !node.checkVisibility({ visibilityProperty: true })) {
                // An element without its own box can still show something.
                if (getComputedStyle(node).display !== "contents") {
                    return;
                }
            }
            if (node.nodeType === Node.TEXT_NODE) {
                texts.push((node.textContent ?? "").trim());
            }
            const root = node instanceof Element ? node.shadowRoot : null;
            const inner = node instanceof HTMLSlotElement ? node.assignedNodes() : [];
            for (const child of [...(root ?? node).childNodes, ...inner]) {
                read(child);
            }
        }
    });
}

/** Open a dialog in every language, and check that each of its texts is there. */
async function checkDialog(
    page: Page,
    button: string,
    name: string,
    category: string,
    keys: RegExp,
): Promise<void> {
    const dialog = page.locator("dialog-data-entry-flow");
    await page.goto(PAGE);
    await waitForHass(page);
    for (const language of await listLanguages(page)) {
        // Home Assistant loads the texts of a dialog when it opens.
        await showLanguage(page, language);
        await (await findButton(page, button)).click({ timeout: 5_000 });
        const texts = Object.entries(await loadTexts(page, language, category)).filter(([key]) =>
            keys.test(key),
        );
        expect(texts.length).toBeGreaterThan(2);
        const missing = async () => {
            const shown = await readTexts(dialog);
            return texts
                .map(([key, text]) => [key, text.replace("{address}", ADDRESS)] as const)
                .filter(([, text]) => !shown.includes(text))
                .map(([key, text]) => `${language}: ${key}: ${text}`);
        };
        await expect.poll(missing, { message: `Missing in ${language}` }).toEqual([]);
        await page.screenshot({ path: `screenshots/${name}/${language}.png`, scale: "css" });
        await page.keyboard.press("Escape");
        await expect.poll(() => readTexts(dialog)).toEqual([]);
    }
}

test.beforeEach(async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The texts are the same in every browser");
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 480, height: 2400 });
});

test("shows the options in every language", async ({ page }) => {
    await checkDialog(
        page,
        "config_entry.configure",
        "options",
        "options",
        /^step\.init\.(title|description|data)/,
    );
});

for (const [step, schema] of Object.entries({
    user: [
        {
            name: "address",
            required: true,
            type: "select",
            options: [[ADDRESS, "TOPPING DX5 II"]],
        },
    ],
    bluetooth_confirm: [],
})) {
    test(`shows the setup in every language: ${step}`, async ({ page }) => {
        // Without a Bluetooth adapter, the integration offers no form. The answer is
        // invented, and Home Assistant shows it with the real texts.
        await page.route("**/api/config/config_entries/flow", (route) =>
            route.fulfill({
                json: {
                    type: "form",
                    flow_id: "invented",
                    handler: "topping_control",
                    step_id: step,
                    data_schema: schema,
                    errors: { base: "response_timeout" },
                    description_placeholders: { address: ADDRESS },
                    last_step: null,
                    preview: null,
                },
            }),
        );
        await checkDialog(
            page,
            "integration_page.add_device",
            `setup-${step}`,
            "config",
            new RegExp(`^step\\.${step}\\.|^error\\.response_timeout$`),
        );
    });
}
