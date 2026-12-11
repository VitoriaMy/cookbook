import { defineConfig, devices } from '@playwright/test';

const isPreview = process.env.PLAYWRIGHT_PREVIEW === 'true';
const isWebKit = process.env.PLAYWRIGHT_BROWSER === 'webkit';
const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5173/';

export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  use: {
    ...devices[isWebKit ? 'iPad (gen 11)' : 'iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    browserName: isWebKit ? 'webkit' : 'chromium',
    channel: isWebKit || process.env.CI ? undefined : 'chrome',
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: isPreview
      ? 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort'
      : 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI && !isPreview,
  },
});
