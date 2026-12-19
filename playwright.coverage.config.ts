import { rmSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import base from './playwright.config';
import { RECORDINGS_DIR } from './tests/browser-coverage/places';

/**
 * The Chromium tests once more, to measure which page-script lines they run
 * (#901). Not the suite's verdict on the site: that is `playwright.config.ts`,
 * on the production build. This one serves a build that is not minified,
 * because a minified bundle's map names only 62% of the scripts' lines
 * (measured 2026-12-19), and only Chromium can say what it ran.
 */
// The main process alone clears the last run's parts: a worker loads this file
// too, and the build has written its bundles by then.
if (process.env.TEST_WORKER_INDEX === undefined)
  rmSync(RECORDINGS_DIR, { recursive: true, force: true });

export default defineConfig({
  ...base,
  tsconfig: './tests/browser-coverage/tsconfig.recording.json',
  outputDir: 'test-results/coverage',
  webServer: {
    command:
      'npx astro build --config astro.coverage.config.mjs && npm run preview',
    url: 'http://localhost:4321',
    reuseExistingServer: false,
  },
  projects: (base.projects ?? []).filter(({ name }) => name === 'chromium'),
});
