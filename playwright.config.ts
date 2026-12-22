import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright's bundled Chromium is blocked by Windows Smart App Control on some
 * developer machines, so Windows runs use the installed signed Chrome build.
 * Set E2E_BROWSER_CHANNEL=msedge (or another Playwright channel) to override.
 */
const browserChannel =
  process.env.E2E_BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'chrome' : undefined)

/**
 * End-to-end suite. Web servers start from the built output where possible so
 * the same commands run locally and in CI. The API is started separately with
 * its own environment because it needs the MongoDB connection string.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'storefront',
      testDir: './e2e/storefront',
      use: {
        ...devices['Desktop Chrome'],
        ...(browserChannel === undefined ? {} : { channel: browserChannel }),
      },
    },
    {
      name: 'admin',
      testDir: './e2e/admin',
      use: {
        ...devices['Desktop Chrome'],
        ...(browserChannel === undefined ? {} : { channel: browserChannel }),
        baseURL: process.env.E2E_ADMIN_URL ?? 'http://localhost:5174',
      },
    },
  ],
  webServer: process.env.E2E_SKIP_SERVER
    ? undefined
    : [
        {
          // Run the API without --watch so Playwright can shut it down cleanly,
          // and start it fresh every run so auth throttling is deterministic.
          command: 'node --env-file-if-exists=.env src/server.ts',
          cwd: 'apps/api',
          url: 'http://127.0.0.1:4000/api/v1/health',
          reuseExistingServer: false,
          timeout: 120_000,
          // The suite signs in several times; auth throttling would make it flaky.
          env: { RATE_LIMIT_DISABLED: 'true' },
        },
        {
          // Call the Vite binary directly; a package-manager wrapper would leave
          // the dev server orphaned on Windows when Playwright tears down.
          command: 'node ../../node_modules/vite/bin/vite.js',
          cwd: 'apps/storefront',
          url: 'http://localhost:5173',
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
        {
          command: 'node ../../node_modules/vite/bin/vite.js',
          cwd: 'apps/admin',
          url: 'http://localhost:5174',
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      ],
})
