/**
 * `@playwright/test` for the coverage run alone (#901): the same module, whose
 * `page` records which of the page scripts' code each test ran.
 * `tests/browser-coverage/tsconfig.recording.json` puts it in the real one's place, so no spec
 * knows, and an ordinary run never loads it.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as base } from 'playwright/test';
import { PAGES_DIR, RECORDINGS_DIR, SOURCES_DIR } from './places.ts';

export * from 'playwright/test';

export const test = base.extend({
  page: async ({ page, baseURL, javaScriptEnabled }, use, testInfo) => {
    // With JavaScript off no page script runs, and Chromium refuses to be
    // asked which did ("Script execution is prohibited").
    if (!javaScriptEnabled) {
      await use(page);
      return;
    }
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    // A test that closed its page took its counts with it.
    if (page.isClosed()) return;
    const ran = await page.coverage.stopJSCoverage();
    const pages = join(RECORDINGS_DIR, PAGES_DIR);
    const sources = join(RECORDINGS_DIR, SOURCES_DIR);
    mkdirSync(pages, { recursive: true });
    mkdirSync(sources, { recursive: true });
    const scripts = ran
      .filter(({ url }) => baseURL !== undefined && url.startsWith(baseURL))
      .flatMap(({ source, functions }) => {
        if (source === undefined) return [];
        const digest = createHash('sha256').update(source).digest('hex');
        writeFileSync(join(sources, digest), source);
        return [{ digest, functions }];
      });
    writeFileSync(
      join(pages, `${testInfo.testId}-${String(testInfo.retry)}.json`),
      JSON.stringify(scripts),
    );
  },
});
