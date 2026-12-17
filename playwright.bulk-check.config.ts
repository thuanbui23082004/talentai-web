import { defineConfig } from "@playwright/test";
import config from "./playwright.interviews.config";

const server = config.webServer;
if (!server || Array.isArray(server)) throw new Error("Expected local server");
export default defineConfig({
    ...config,
    testMatch: ["bulk-status.spec.ts", "chat.spec.ts"],
    grep: /bulk status|bulk chat/,
    webServer: { ...server, timeout: 120000, env: { ...server.env, PLAYWRIGHT_TEST: "1" } },
    timeout: 90000,
    expect: { timeout: 15000 },
});
