import { defineConfig } from '@playwright/test';
import { host } from './tests/e2e/environment';

const baseURL = `http://${host}:${process.env.NOOK_WEB_PORT}`;
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: { baseURL, browserName: 'chromium', channel: 'chromium', serviceWorkers: 'block' },
  webServer: {
    command: 'node --import tsx tests/e2e/server.ts',
    url: baseURL,
    reuseExistingServer: false,
  },
});
