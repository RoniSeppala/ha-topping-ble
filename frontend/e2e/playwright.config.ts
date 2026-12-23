import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
    testDir: ".",
    outputDir: "../test-results/artefacts",
    globalSetup: "./setup.ts",
    reporter: "list",
    // The tests share one Home Assistant and its dashboard.
    workers: 1,
    forbidOnly: true,
    timeout: 30_000,
    use: { baseURL: "http://localhost:8123", storageState: "test-results/signed-in.json" },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"], deviceScaleFactor: 2 } },
        { name: "firefox", use: devices["Desktop Firefox"] },
        { name: "webkit", use: devices["Desktop Safari"] },
    ],
});
