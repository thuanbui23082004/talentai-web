import { defineConfig } from "@playwright/test";
import workspace from "./playwright.interviews.config";

// Same isolated company and auth stub as the applicant detail tests.
export default defineConfig({
    ...workspace,
    testMatch: ["chat.spec.ts"],
    outputDir: "./test-results/chat",
});
