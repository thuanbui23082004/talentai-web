import { defineConfig, devices } from '@playwright/test';

// Run after npm run build. Keep authoring tests isolated from the development gateway.
process.env.BLOG_E2E_MOCK = '1';
export default defineConfig({
  testDir: './tests/e2e', testMatch: ['blog.spec.ts'], workers: 1, retries: 0, timeout: 60000,
  use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:3100', locale: 'vi-VN', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100',
    url: 'http://127.0.0.1:3100/cam-nang-nghe-nghiep',
    env: { PLAYWRIGHT_TEST: '0', DATA_MODE: 'mock', BLOG_DATA_MODE: 'mock', JOB_DATA_MODE: 'mock',
      APPLICATION_DATA_MODE: 'mock', COMPANY_DATA_MODE: 'mock', PROFILE_DATA_MODE: 'mock',
      MATCHING_DATA_MODE: 'mock', SUBSCRIPTION_DATA_MODE: 'mock', ADMIN_DATA_MODE: 'mock',
      ADMIN_CATALOG_DATA_MODE: 'mock', BACKEND_API_URL: 'http://127.0.0.1:3388/api/v1' },
  },
});
