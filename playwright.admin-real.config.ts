import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/integration',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 30_000 },
  outputDir: 'test-results/admin-real',
  reporter: [['list']],
  use: {
    baseURL: process.env.TALENTAI_FRONTEND_URL ?? 'http://localhost:3000',
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 900 },
    actionTimeout: 30_000, navigationTimeout: 60_000,
    // Credentials must never enter trace/video/failure screenshot artifacts.
    trace: 'off', video: 'off', screenshot: 'off',
  },
  projects: [{ name: 'chromium' }],
});
