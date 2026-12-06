import base from "./playwright.config";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  ...base,
  use: { ...base.use, actionTimeout: 15_000 },
  testMatch: /cv-(editor|management|template)\.spec\.ts/,
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/jobs",
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      DATA_MODE: "mock",
      PROFILE_DATA_MODE: "mock",
      CV_EDITOR_DATA_MODE: "mock",
      COMPANY_DATA_MODE: "mock",
      JOB_DATA_MODE: "mock",
      APPLICATION_DATA_MODE: "mock",
      PLAYWRIGHT_TEST: "1",
      BACKEND_API_URL: "http://127.0.0.1:3388/api/v1",
    },
  },
});
