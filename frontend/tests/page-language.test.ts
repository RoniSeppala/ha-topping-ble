// @vitest-environment happy-dom

import { expect, it, vi } from "vitest";

it("uses the language that the page had before the cards were loaded", async () => {
    vi.stubGlobal("fetch", async () => new Response('{"card": {"name": "TOPPING Control suomeksi"}}'));
    document.documentElement.lang = "fi";
    // Only now, because the import is what this test is about.
    await import("../src/topping-control-card");
    const entry = window.customCards?.find(({ type }) => type === "topping-control-card");
    await vi.waitFor(() => expect(entry?.name).toBe("TOPPING Control suomeksi"));
});
