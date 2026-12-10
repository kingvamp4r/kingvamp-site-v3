import { defineConfig } from '@playwright/test';

const allBrowsers = process.env.PLAYWRIGHT_ALL_BROWSERS === '1';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4399',
    trace: 'off',
  },
  projects: allBrowsers
    ? [
        { name: 'chromium', use: { browserName: 'chromium' } },
        { name: 'firefox', use: { browserName: 'firefox' } },
        { name: 'webkit', use: { browserName: 'webkit' } },
      ]
    : [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'node tests/static-server.mjs',
    url: 'http://127.0.0.1:4399/',
    reuseExistingServer: false,
    timeout: 15000,
  },
});
