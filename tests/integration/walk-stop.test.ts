import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { scratchDir } from '../scratch-dir';

/**
 * #1272 AC3, run by a real Playwright: one stuck settings walk must not fail
 * every later test in milliseconds. Playwright ends a worker after a failed
 * test and gives the rest to a new worker, whose worker-scoped fixture walks
 * again; on 2026-11-28 a phone stuck on one screen failed 102 tests that way.
 * Only a run can say what Playwright does when a worker interrupts it, so this
 * one runs six tests behind a worker fixture whose walk always fails, wired
 * exactly as `tests/e2e/fixtures.ts` wires the real one.
 */
describe('a failed settings walk stops the device run (#1272)', () => {
  it('fails the first test with the walk error, runs no other, and leaves the reason', () => {
    const dir = scratchDir('walk-stop-');
    const playwright = resolve('node_modules/@playwright/test/index.mjs');
    const walkStop = resolve('tests/device/walk-stop.ts');
    writeFileSync(
      join(dir, 'walk.spec.ts'),
      [
        `import { test as base } from ${JSON.stringify(playwright)};`,
        `import { processWalkStopDeps, stopRunOnWalkFailure } from ${JSON.stringify(walkStop)};`,
        'const test = base.extend<{}, { walked: boolean }>({',
        '  walked: [async ({}, use) => {',
        '    try {',
        "      throw new Error('walk stuck on the same screen');",
        '    } catch (error) {',
        '      stopRunOnWalkFailure(error, processWalkStopDeps());',
        '    }',
        '    await use(true);',
        "  }, { scope: 'worker' }],",
        '});',
        'for (let i = 1; i <= 6; i++) {',
        '  test(`test ${i}`, ({ walked }) => { void walked; });',
        '}',
      ].join('\n'),
    );
    const report = join(dir, 'walk-report.json');
    writeFileSync(
      join(dir, 'playwright.config.mjs'),
      `export default ${JSON.stringify({
        testDir: dir,
        workers: 1,
        fullyParallel: false,
        reporter: [['json', { outputFile: report }]],
      })};`,
    );
    const stopFile = join(dir, 'android-stop.txt');

    const run = spawnSync(
      process.execPath,
      [
        resolve('node_modules/@playwright/test/cli.js'),
        'test',
        '-c',
        join(dir, 'playwright.config.mjs'),
      ],
      {
        cwd: dir,
        encoding: 'utf8',
        env: { ...process.env, DEVICE_RUN_STOP_FILE: stopFile },
      },
    );
    const output = `${run.stdout}${run.stderr}`;

    expect(run.status, output).not.toBe(0);
    expect(existsSync(stopFile), output).toBe(true);
    expect(readFileSync(stopFile, 'utf8')).toBe(
      "Chrome's settings walk failed, so the run stopped: walk stuck on the same screen",
    );
    const { stats } = JSON.parse(readFileSync(report, 'utf8')) as {
      stats: { unexpected: number; expected: number; flaky: number };
    };
    // One test met the walk and failed with it; no later worker walked again.
    expect(
      {
        unexpected: stats.unexpected,
        expected: stats.expected,
        flaky: stats.flaky,
      },
      output,
    ).toEqual({ unexpected: 1, expected: 0, flaky: 0 });
  });
});
