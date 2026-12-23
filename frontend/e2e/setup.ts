/** Prepares the new Home Assistant: one user, one dashboard and a signed-in browser. */

import { chromium, expect, request } from "@playwright/test";

const HOME = "http://localhost:8123";
const CLIENT = `${HOME}/`;

export default async function setup(): Promise<void> {
    const api = await request.newContext({ baseURL: HOME });
    await expect
        .poll(async () => (await api.get("/api/onboarding").catch(() => null))?.status(), {
            timeout: 120_000,
        })
        .toBe(200);

    const user = await api.post("/api/onboarding/users", {
        data: {
            client_id: CLIENT,
            name: "Test",
            username: "test",
            password: "test-only",
            language: "en",
        },
    });
    const { auth_code: code } = await user.json();
    const login = await api.post("/auth/token", {
        form: { grant_type: "authorization_code", code, client_id: CLIENT },
    });
    const token = await login.json();
    const headers = { Authorization: `Bearer ${token.access_token}` };
    const steps = {
        core_config: {},
        analytics: {},
        integration: { client_id: CLIENT, redirect_uri: CLIENT },
    };
    for (const [step, data] of Object.entries(steps)) {
        const response = await api.post(`/api/onboarding/${step}`, { headers, data });
        expect(response.ok(), step).toBe(true);
    }
    await api.dispose();

    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.addInitScript((tokens) => localStorage.setItem("hassTokens", tokens), JSON.stringify({
        ...token,
        hassUrl: HOME,
        clientId: CLIENT,
        expires: Date.now() + token.expires_in * 1000,
    }));
    await page.goto(`${HOME}/profile`);
    await page.waitForFunction(() => {
        const home = document.querySelector("home-assistant") as unknown as {
            hass?: { entities?: object };
        } | null;
        return Boolean(home?.hass?.entities);
    });
    await page.evaluate(async () => {
        const { hass } = document.querySelector("home-assistant") as unknown as {
            hass: { callWS(message: object): Promise<unknown> };
        };
        await hass.callWS({
            type: "lovelace/dashboards/create",
            url_path: "card-test",
            title: "Card",
            mode: "storage",
            require_admin: false,
            show_in_sidebar: true,
        });
    });
    await page.context().storageState({ path: "test-results/signed-in.json" });
    await browser.close();
}
