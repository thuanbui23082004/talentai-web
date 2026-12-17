import { defineConfig } from '@playwright/test';
import interviews from './playwright.interviews.config';

export default defineConfig({
    ...interviews,
    testMatch: ['recruiter-job-card.spec.ts'],
    outputDir: './tmp/job-cards/results',
});
