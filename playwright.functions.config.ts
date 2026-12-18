import { defineConfig } from '@playwright/test';
import { BASE_URL } from './tests/functions/local.mjs';
import { launchEnvWithoutPass, localRunPass } from './tests/local-pass';
import { engineProjects } from './tests/engines';

const pass = await localRunPass();
const launchEnv = launchEnvWithoutPass();

/**
 * The Functions-runtime suite (#97, spec 10): real submissions to the real
 * Worker on workerd, through `astro preview` of the dev build (#1419). One worker,
 * because every test shares one server and one local database. Every engine
 * the e2e suite renders on (#350): a form posted by a real browser is the
 * claim, and each engine posts it its own way.
 */
export default defineConfig({
  testDir: './tests/functions',
  workers: 1,
  forbidOnly: !!process.env.CI,
  webServer: {
    // Measured, unlike every other web server: the script clears the
    // measurement for everything it starts (#913).
    command: 'node tests/functions/serve.mjs',
    // webServer sends no pass, and the dev gate answers 401 without one,
    // which Playwright counts as up. So readiness only means "serving";
    // the health test, first in the file with one worker, is what proves the
    // binding and the migration.
    url: `${BASE_URL}/`,
    // Never reuse: a server left running would hold an older build, and a
    // mutation would then be tested against code it never reached.
    reuseExistingServer: false,
    timeout: 240_000,
    // Without this Playwright SIGKILLs the server, and a killed process never
    // writes its coverage (#913). serve.mjs passes SIGTERM on to the preview and
    // exits when it does; past 10 s Playwright still kills it.
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
  },
  use: {
    baseURL: BASE_URL,
    colorScheme: 'dark',
    extraHTTPHeaders: { 'X-Dev-Pass': pass },
  },
  projects: engineProjects(launchEnv),
});
