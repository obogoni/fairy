import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
import { e2eSettings } from './scripts/worktree-env.ts';
import { installedPlaywright, screensBrowser } from './tests/screens/browser.ts';

// 3100 and fairy_e2e, unless a worktree's .env or the shell names its own (worktrees.md).
const e2e = e2eSettings(process.env, existsSync('.env') ? readFileSync('.env', 'utf8') : undefined);
const PORT = e2e.port;
// The server script and the tests' own database helper (tests/e2e/support.ts) read it from here.
process.env.E2E_DATABASE = e2e.database;

// Screenshots are taken only by the browser in the Playwright Docker image (ADR 0024).
const screens = screensBrowser(installedPlaywright());
// At the sizes and scale the screens are drawn at, so a baseline sits beside its drawing.
const screensUse = { connectOptions: { wsEndpoint: screens.wsEndpoint }, deviceScaleFactor: 2 };

export default defineConfig({
  // testDir is tests/, so the reporter prints e2e/<file>.
  testDir: 'tests',
  testMatch: 'e2e/**/*.spec.ts',
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // CI never writes a baseline: a missing or changed picture fails there.
  updateSnapshots: process.env.CI ? 'none' : 'missing',
  snapshotPathTemplate: '{testDir}/screens/__screens__/{arg}-{projectName}{ext}',
  // Any pixel past the per-pixel threshold fails: a 2 px move must not pass.
  // At device scale, the design exports' size.
  expect: { toHaveScreenshot: { maxDiffPixels: 0, scale: 'device' } },
  // The browser sits in another zone than any tenant, so a date or a time read from the device's
  // clock instead of the tenant's zone fails a test.
  use: { baseURL: `http://localhost:${String(PORT)}`, timezoneId: 'Asia/Tokyo' },
  // Every e2e test runs at a phone and a desktop width (D10). Both are Chromium.
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'screens-browser', testMatch: 'screens/browser.setup.ts' },
    {
      name: 'screens-phone',
      testMatch: 'screens/**/*.spec.ts',
      dependencies: ['screens-browser'],
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, ...screensUse },
    },
    {
      name: 'screens-desktop',
      testMatch: 'screens/**/*.spec.ts',
      dependencies: ['screens-browser'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, ...screensUse },
    },
  ],
  webServer: {
    command: `node scripts/e2e-server.mjs ${String(PORT)}`,
    url: `http://localhost:${String(PORT)}/health/live`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
