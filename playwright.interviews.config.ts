import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './tests/e2e',
    testMatch: ['recruiter-interviews.spec.ts', 'recruiter-interview-filters.spec.ts', 'recruiter-interview-results.spec.ts', 'recruiter-header.spec.ts', 'recruiter-interview-design.spec.ts', 'recruiter-interview-picker.spec.ts', 'recruiter-interview-page.spec.ts', 'recruiter-interview-viewport.spec.ts', 'candidate-interviews.spec.ts', 'interview-flow-hardening.spec.ts', 'interview-reschedule.spec.ts', 'interview-stage-booking.spec.ts', 'recruiter-interview-grid-style.spec.ts', 'applicant-interview-access.spec.ts', 'notification-details.spec.ts'],
    outputDir: './tmp/interview-redesign/results', workers: 1, retries: 0, timeout: 45000, reporter: [['list']],
    use: { ...devices['Desktop Chrome'], locale: 'vi-VN', baseURL: 'http://127.0.0.1:3100', viewport: { width: 1440, height: 1000 }, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
    webServer: {
        command: 'node --import ./tests/support/interview-workspace-preload.mjs node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100',
        url: 'http://127.0.0.1:3100/jobs', reuseExistingServer: false, timeout: 60000,
        env: { PLAYWRIGHT_TEST: '0', DATA_MODE: 'mock', JOB_DATA_MODE: 'mock', APPLICATION_DATA_MODE: 'mock', COMPANY_DATA_MODE: 'mock', PROFILE_DATA_MODE: 'mock', MATCHING_DATA_MODE: 'mock', SUBSCRIPTION_DATA_MODE: 'mock', ADMIN_DATA_MODE: 'mock', BACKEND_API_URL: 'http://127.0.0.1:3388/api/v1' },
    },
});
