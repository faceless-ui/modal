import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PLAYWRIGHT_TEST_PORT || 4173);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './test',
  testMatch: '**/demo.test.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{
    name: 'chromium',
    use: { ...devices['Desktop Chrome'] },
  }],
  webServer: {
    command: `pnpm exec webpack serve --config webpack.build-demo.config.js --host 127.0.0.1 --port ${port} --no-hot --no-live-reload --no-client`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120000,
  },
});
