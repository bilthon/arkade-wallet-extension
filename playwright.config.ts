import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './dev/browser-automation',
  testMatch: '**/*.spec.mjs',
  outputDir: '.local/browser-automation/test-results',
  workers: 1,
  retries: 0,
  timeout: 60000,
  reporter: [['list']],
  use: { headless: true },
});
