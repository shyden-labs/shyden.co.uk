import { defineConfig, devices } from '@playwright/test';
import { devPassState } from './tests/dev-pass-cookie';

/**
 * The smoke check run right after each deploy, against the site just deployed
 * (#1374, global rule 2026-11-30): a few fast checks that it is healthy, in
 * one browser. Never before a merge, and never against a build of its own.
 *
 * `SMOKE_ENVIRONMENT` (dev, test or prod) and `WEB_BASE_URL` say which site;
 * `tests/smoke/target.ts` refuses a run without them before any test. Dev's
 * door wants the DEV pass, `DEV_PASS`, sent to dev's host alone.
 * `SMOKE_BROWSER_CHANNEL` picks the runner's own Chrome where no Playwright
 * browser is installed (GitHub's Ubuntu image ships Google Chrome).
 */
const environment = process.env.SMOKE_ENVIRONMENT;
const baseURL = process.env.WEB_BASE_URL;
const pass = process.env.DEV_PASS;
const channel = process.env.SMOKE_BROWSER_CHANNEL;

export default defineConfig({
  testDir: './tests/smoke',
  globalSetup: './tests/smoke/target.ts',
  // A stray `test.only` fails the run in CI rather than narrowing it (#390).
  forbidOnly: !!process.env.CI,
  // A retry is not a fix (#445): a failure against a deployed site is read.
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    colorScheme: 'dark',
    // Screenshots alone, never a trace: a trace records request headers, and
    // these runs carry credentials (#1233).
    screenshot: 'only-on-failure',
    ...(environment === 'dev' &&
      pass &&
      baseURL && { storageState: devPassState(pass, baseURL) }),
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(channel && { channel }) },
    },
  ],
});
