import { availableParallelism } from 'node:os';
import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);
// The same browser suites run on both two-core and four-core hosted runners.
const timeScale = isCI && availableParallelism() <= 2 ? 2 : 1;
const shardMinutes = (process.env.PROJECT === 'webkit' ? 18 : 10) * timeScale;
const mobileWebKitTests = [
  '**/daily-entry.e2e.ts',
  '**/first-use-recovery.e2e.ts',
  '**/journal-entry.e2e.ts',
  '**/reflection-drafts.e2e.ts',
  '**/pwa-installation.e2e.ts',
  '**/storage-protection.e2e.ts',
];

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  testIgnore: '**/performance.e2e.ts',
  globalSetup: './e2e/global-setup.ts',
  timeout: 30_000 * timeScale,
  expect: { timeout: 5_000 * timeScale },
  // Reserve four more minutes in the CI job for setup and report upload.
  globalTimeout: isCI ? shardMinutes * 60_000 : undefined,
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 1 : undefined,
  maxFailures: isCI ? 3 : 0,
  reporter: isCI ? [['github'], ['blob'], ['./scripts/ci/browser-reporter.mjs']] : 'list',
  snapshotPathTemplate: '{testDir}/{testFilePath}-snapshots/{arg}-{projectName}{ext}',
  use: {
    baseURL: 'http://127.0.0.1:' + (process.env.E2E_PORT ?? 4173),
    trace: isCI ? 'retain-on-failure' : 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        permissions: ['clipboard-read', 'clipboard-write'],
      },
    },
    {
      name: 'mobile-webkit',
      testMatch: [...mobileWebKitTests, '**/telemetry-consent.e2e.ts', '**/landing.e2e.ts', '**/startup.e2e.ts'],
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'webkit',
      testIgnore: [
        '**/performance.e2e.ts',
        '**/pwa-update.e2e.ts',
        '**/today-visual.e2e.ts',
        '**/interface-visual.e2e.ts',
        ...mobileWebKitTests,
      ],
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
