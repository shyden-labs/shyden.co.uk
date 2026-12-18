import { ANDROID_RUN_FILES } from '../../scripts/phone-files.mjs';
import { DEVICE_DOWNLOADS } from '../device/device-downloads';
import {
  DUMP_FILE,
  SCREENSHOT_FILE,
} from '../device/chrome-javascript-setting';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { serversClosedAfterEach } from '../http-stand-in';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  confirmServesBuild,
  contained,
  exitCodeFor,
  once,
  playwrightVerdict,
  iosEvidenceReportOf,
  vitestVerdict,
  waitUntil,
  deviceRunGroups,
  adbCleanupCalls,
  tabsOpenedByRun,
  chromeProcessState,
  readTabsBefore,
  stopStarted,
  stopGroupRuns,
  desktopPlaywrightArgs,
  readStopReason,
} from '../../scripts/test-devices.mjs';

/**
 * `npm run test:devices` decides what a gauntlet proved, and until #390 none
 * of that decision was run by a test: the file was importable (#227) and its
 * verdicts, its device detection and its cleanup were each held only by being
 * read. Nothing here starts a build, a phone or a preview server. The HTTP
 * cases talk to a server this file starts on a free port of its own, so no
 * request leaves the machine and nothing already listening is touched.
 */

/** A server on a free port answering every request with `answer`. */
async function serving(
  answer: (method: string, url: string) => { status: number; body: string },
): Promise<{ server: Server; port: number; seen: string[] }> {
  const seen: string[] = [];
  const server = createServer((request, response) => {
    seen.push(`${String(request.method)} ${String(request.url)}`);
    const { status, body } = answer(request.method ?? '', request.url ?? '');
    response.writeHead(status, { 'content-type': 'text/html' });
    response.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string')
    throw new Error('expected the server to listen on a TCP port');
  return { server, port: address.port, seen };
}

const servers = serversClosedAfterEach();

describe('waitUntil: the timeout bounds the whole wait', () => {
  // On the test clock (#1205): paid in real time, this waited its whole
  // deadline inside the 1 s limit.
  it('abandons a predicate that never settles at the deadline', async () => {
    vi.useFakeTimers();
    try {
      let outcome: unknown = 'still waiting';
      const waiting = waitUntil(() => new Promise(() => {}), {
        timeoutMs: 50,
        describe: 'a request the server accepted and never answered',
      }).catch((error: unknown) => {
        outcome = error;
      });
      await vi.advanceTimersByTimeAsync(49);
      expect(outcome, 'gave up before its deadline').toBe('still waiting');
      await vi.advanceTimersByTimeAsync(1);
      await waiting;
      expect((outcome as Error).message).toContain(
        'Timed out after 50ms waiting for: a request the server accepted and never answered',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers the predicate’s own value, not a boolean', async () => {
    const answer = { ok: true };
    expect(
      await waitUntil(() => Promise.resolve(answer), {
        timeoutMs: 50,
        describe: 'x',
      }),
    ).toBe(answer);
  });

  it('keeps asking until the answer is truthy', async () => {
    let asked = 0;
    const answer = await waitUntil(() => (++asked === 3 ? 'ready' : ''), {
      timeoutMs: 1_000,
      describe: 'the third answer',
      intervalMs: 1,
    });
    expect([answer, asked]).toEqual(['ready', 3]);
  });

  it('takes a slow answer that arrives in time', async () => {
    const answer = await waitUntil(
      () =>
        new Promise((resolve) =>
          setTimeout(() => {
            resolve('late');
          }, 20),
        ),
      { timeoutMs: 1_000, describe: 'a slow answer' },
    );
    expect(answer).toBe('late');
  });

  it('names what it waited for when every answer is falsy', async () => {
    await expect(
      waitUntil(() => false, {
        timeoutMs: 20,
        describe: 'port 4321 to become free',
        intervalMs: 1,
      }),
    ).rejects.toThrow(
      'Timed out after 20ms waiting for: port 4321 to become free',
    );
  });
});

/** A Playwright JSON report's `stats`, clean unless a count is given. */
const stats = (counts: Partial<Record<string, unknown>> = {}) => ({
  stats: { expected: 40, flaky: 0, unexpected: 0, skipped: 5, ...counts },
});

describe('iosEvidenceReportOf: where the iOS report goes for the evidence page (#354)', () => {
  it('names vitest-report.json inside the evidence directory', () => {
    expect(iosEvidenceReportOf({ EVIDENCE_DIR: '/runs/ios' })).toBe(
      '/runs/ios/vitest-report.json',
    );
  });

  it('names nothing when the run asked for no evidence', () => {
    expect(iosEvidenceReportOf({})).toBeNull();
  });

  it('names nothing for an empty evidence directory', () => {
    expect(iosEvidenceReportOf({ EVIDENCE_DIR: '' })).toBeNull();
  });
});

describe('playwrightVerdict: what a Playwright group proved', () => {
  const REPORT = '/repo/test-results/desktop-report.json';
  const judge = (code: number | null, report: unknown) =>
    playwrightVerdict({
      name: 'desktop',
      code,
      report,
      reportFile: REPORT,
    });

  it('passes a clean report from a clean exit, counting its skips as the report does (#1179)', () => {
    expect(judge(0, stats())).toEqual({
      name: 'desktop',
      status: 'passed',
      passed: 40,
      failed: 0,
      skippedByDesign: 5,
      reason: undefined,
    });
  });

  it('fails a report with failures, saying how many', () => {
    expect(judge(1, stats({ unexpected: 2 }))).toMatchObject({
      status: 'failed',
      failed: 2,
      reason: '2 test(s) failed (process exit code 1)',
    });
  });

  it('fails a clean report from a failed exit, as a disagreement', () => {
    expect(judge(1, stats())).toMatchObject({
      status: 'failed',
      reason:
        'disagreement: process exit code 1 but the report says 0 failed -- treated as failed either way, since these should never disagree',
    });
  });

  it('fails a report with failures from a clean exit, as a disagreement', () => {
    expect(judge(0, stats({ unexpected: 1 }))).toMatchObject({
      status: 'failed',
      reason:
        'disagreement: process exit code 0 but the report says 1 failed -- treated as failed either way, since these should never disagree',
    });
  });

  // #502: Playwright calls a test `flaky` when it failed and then passed on a
  // retry, and exits 0. A retry is not a fix, so the group is failed, and the
  // test is counted with the failures rather than the passes.
  it('fails a test that passed only on a retry, from a clean exit', () => {
    expect(judge(0, stats({ flaky: 1 }))).toEqual({
      name: 'desktop',
      status: 'failed',
      passed: 40,
      failed: 1,
      skippedByDesign: 5,
      reason:
        '1 test(s) passed only on a retry -- a retry is not a fix, so this group is failed',
    });
  });

  it('names the failures before the retries when a group has both', () => {
    expect(judge(1, stats({ unexpected: 2, flaky: 3 }))).toMatchObject({
      status: 'failed',
      failed: 5,
      reason: '2 test(s) failed (process exit code 1)',
    });
  });

  it('fails a group killed by a signal, whose exit code is null', () => {
    expect(judge(null, stats()).status).toBe('failed');
  });

  it('fails a run in which nothing passed: it measured nothing', () => {
    expect(
      judge(0, stats({ expected: 0, flaky: 0, skipped: 40 })),
    ).toMatchObject({
      status: 'failed',
      passed: 0,
      reason:
        'no test passed, so this group proved nothing -- a run that measured nothing is not a pass',
    });
  });

  it('fails a report that was never written, naming it', () => {
    expect(judge(0, null)).toEqual({
      name: 'desktop',
      status: 'failed',
      passed: null,
      failed: null,
      skippedByDesign: null,
      reason: `the process exited with code 0 but its report (${REPORT}) was never written -- cannot verify real counts, so this cannot be reported as anything other than failed.`,
    });
  });

  it.each([
    [
      'a missing count',
      { unexpected: undefined },
      'stats.unexpected',
      'undefined',
    ],
    ['a count written as text', { expected: '40' }, 'stats.expected', '"40"'],
    ['a fractional count', { flaky: 1.5 }, 'stats.flaky', '1.5'],
    ['a missing retry count', { flaky: undefined }, 'stats.flaky', 'undefined'],
    ['a negative count', { skipped: -1 }, 'stats.skipped', '-1'],
  ])('refuses %s, naming the field', (_, counts, field, got) => {
    expect(() => judge(0, stats(counts))).toThrow(
      `expected desktop's Playwright report to carry a count at ${field} -- got ${got}`,
    );
  });

  it('refuses a report with no stats at all', () => {
    expect(() => judge(0, {})).toThrow(
      "expected desktop's Playwright report to carry a count at stats.expected -- got undefined",
    );
  });
});

// #1272 AC3: a failed settings walk interrupts the Android run and leaves its
// reason in a stop file; the group's verdict names that reason first.
describe('playwrightVerdict: a run stopped by a failed settings walk (#1272)', () => {
  const STOPPED =
    "Chrome's settings walk failed, so the run stopped: looked for Settings and never found it";
  const judgeStopped = (code: number | null, report: unknown) =>
    playwrightVerdict({
      name: 'android',
      code,
      report,
      reportFile: '/repo/test-results/android-report.json',
      stoppedBecause: STOPPED,
    });

  it('fails the group naming the walk, with the counts the report kept', () => {
    expect(judgeStopped(130, stats({ expected: 3, unexpected: 1 }))).toEqual({
      name: 'android',
      status: 'failed',
      passed: 3,
      failed: 1,
      skippedByDesign: 5,
      reason: `${STOPPED} (process exit code 130)`,
    });
  });

  it('names the walk even when the interrupted run wrote no report', () => {
    expect(judgeStopped(130, null)).toMatchObject({
      status: 'failed',
      passed: null,
      failed: null,
      reason: `${STOPPED} (process exit code 130)`,
    });
  });
});

describe('readStopReason: the reason a failed walk left (#1272)', () => {
  it('is undefined when no walk failed', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'stop-'));
    try {
      expect(readStopReason(path.join(dir, 'android-stop.txt'))).toBe(
        undefined,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is the text the walk wrote, trimmed', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'stop-'));
    try {
      const file = path.join(dir, 'android-stop.txt');
      writeFileSync(file, 'the walk failed\n');
      expect(readStopReason(file)).toBe('the walk failed');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// #1020: macOS WebKit can abort while a page closes, inside its own Screen
// Time observer. The run stays red (never a skip, never a retry), but the
// reason names which failures were that crash, by its exact text, so a red
// desktop group is not read as the site being wrong.
describe("playwrightVerdict: naming macOS WebKit's Screen Time crash (#1020)", () => {
  const CRASH =
    "browserContext.close: Test ended.\nBrowser logs:\n\n<launching>\n*** Terminating app due to uncaught exception 'NSInternalInconsistencyException', reason: 'Cannot remove an observer <WKScreenTimeConfigurationObserver 0x7b7> for the key path \"configuration.enforcesChildRestrictions\"'";
  const result = (
    status: string,
    message?: string,
    where: 'error' | 'errors' = 'errors',
  ) => ({
    status,
    ...(message === undefined
      ? {}
      : where === 'error'
        ? { error: { message } }
        : { errors: [{ message }] }),
  });
  const spec = (
    title: string,
    projectName: string,
    status: string,
    results: unknown[],
  ) => ({
    title,
    tests: [{ projectName, status, results }],
  });
  const report = (
    specs: unknown[],
    counts: Partial<Record<string, unknown>> = {},
  ) => ({
    ...stats(counts),
    suites: [
      {
        title: 'homepage.spec.ts',
        specs: [],
        suites: [{ title: 'layout', specs }],
      },
    ],
  });
  const judge = (code: number, r: unknown) =>
    playwrightVerdict({
      name: 'desktop',
      code,
      report: r,
      reportFile: 'r.json',
    });
  const NAMED =
    "; 1 of them crashed inside macOS WebKit's own Screen Time teardown, not the site (#1020): ";

  it('names a failed test whose browser logs carry the crash, and stays failed', () => {
    expect(
      judge(
        1,
        report(
          [
            spec('no scroll at 390px', 'webkit', 'unexpected', [
              result('failed', CRASH),
            ]),
          ],
          { unexpected: 1 },
        ),
      ),
    ).toMatchObject({
      status: 'failed',
      reason: `1 test(s) failed${NAMED}[webkit] no scroll at 390px (process exit code 1)`,
    });
  });

  it('reads the crash from a result’s single error too', () => {
    expect(
      judge(
        1,
        report(
          [
            spec('t', 'webkit', 'unexpected', [
              result('failed', CRASH, 'error'),
            ]),
          ],
          { unexpected: 1 },
        ),
      ).reason,
    ).toBe(`1 test(s) failed${NAMED}[webkit] t (process exit code 1)`);
  });

  it('names a test that crashed and then passed on a retry, still failed', () => {
    expect(
      judge(
        0,
        report(
          [
            spec('t', 'webkit', 'flaky', [
              result('failed', CRASH),
              result('passed'),
            ]),
          ],
          { flaky: 1 },
        ),
      ),
    ).toMatchObject({
      status: 'failed',
      reason: `1 test(s) passed only on a retry -- a retry is not a fix, so this group is failed${NAMED}[webkit] t`,
    });
  });

  it('leaves a failure without the crash unnamed', () => {
    expect(
      judge(
        1,
        report(
          [
            spec('t', 'webkit', 'unexpected', [
              result('failed', 'expected 0 got 5'),
            ]),
          ],
          { unexpected: 1 },
        ),
      ).reason,
    ).toBe('1 test(s) failed (process exit code 1)');
  });

  it('does not name a near-miss: another observer the same exception names', () => {
    const other = CRASH.replace(
      'WKScreenTimeConfigurationObserver',
      'NSKeyValueObservance',
    );
    expect(
      judge(
        1,
        report([spec('t', 'webkit', 'unexpected', [result('failed', other)])], {
          unexpected: 1,
        }),
      ).reason,
    ).toBe('1 test(s) failed (process exit code 1)');
  });

  it('does not name a test that passed, whatever its results say', () => {
    expect(
      judge(
        0,
        report([spec('t', 'webkit', 'expected', [result('passed', CRASH)])]),
      ).reason,
    ).toBeUndefined();
  });

  // A `test.fail()` test that failed as declared is `expected`, and keeps its
  // errors: it is not a red, so its crash is not one of the group's failures.
  it('does not name an expected failure beside a real one', () => {
    expect(
      judge(
        1,
        report(
          [
            spec('declared', 'webkit', 'expected', [result('failed', CRASH)]),
            spec('real', 'chromium', 'unexpected', [
              result('failed', 'timeout'),
            ]),
          ],
          { unexpected: 1 },
        ),
      ).reason,
    ).toBe('1 test(s) failed (process exit code 1)');
  });

  it('names only the crashed ones among several failures, counting them', () => {
    expect(
      judge(
        1,
        report(
          [
            spec('a', 'webkit', 'unexpected', [result('failed', CRASH)]),
            spec('b', 'chromium', 'unexpected', [result('failed', 'timeout')]),
            spec('c', 'webkit', 'unexpected', [result('failed', CRASH)]),
          ],
          { unexpected: 3 },
        ),
      ).reason,
    ).toBe(
      "3 test(s) failed; 2 of them crashed inside macOS WebKit's own Screen Time teardown, not the site (#1020): [webkit] a, [webkit] c (process exit code 1)",
    );
  });

  it('names nothing in a report that carries no suites', () => {
    expect(judge(1, stats({ unexpected: 1 })).reason).toBe(
      '1 test(s) failed (process exit code 1)',
    );
  });
});

/** A vitest JSON report's top-level counts, clean unless one is given. */
const vitestReport = (counts: Record<string, unknown> = {}) => ({
  numPassedTests: 30,
  numFailedTests: 0,
  numFailedTestSuites: 0,
  numPendingTests: 2,
  numTodoTests: 1,
  success: true,
  ...counts,
});

describe('vitestVerdict: what the iOS group proved', () => {
  const REPORT = '/repo/test-results/ios-report.json';
  const judge = (code: number | null, report: unknown) =>
    vitestVerdict({ name: 'ios', code, report, reportFile: REPORT });

  it('passes a clean report from a clean exit, todo counted as skipped', () => {
    expect(judge(0, vitestReport())).toEqual({
      name: 'ios',
      status: 'passed',
      passed: 30,
      failed: 0,
      skippedByDesign: 3,
      reason: undefined,
    });
  });

  it('fails failed tests, saying how many', () => {
    expect(
      judge(1, vitestReport({ numFailedTests: 2, success: false })),
    ).toMatchObject({
      status: 'failed',
      reason: '2 test(s) and 0 file(s) failed (process exit code 1)',
    });
  });

  it('names a file that failed to load, where no test failed', () => {
    // Measured: a test file throwing at import gives numFailedTests 0,
    // numFailedTestSuites 1, success false and exit 1. This read "0 test(s)
    // failed" before, which sends the reader looking for a test.
    expect(
      judge(
        1,
        vitestReport({
          numPassedTests: 0,
          numFailedTestSuites: 1,
          success: false,
        }),
      ),
    ).toMatchObject({
      status: 'failed',
      reason: '0 test(s) and 1 file(s) failed (process exit code 1)',
    });
  });

  it('fails a report that says it did not succeed, from a clean exit', () => {
    expect(judge(0, vitestReport({ success: false }))).toMatchObject({
      status: 'failed',
      reason:
        'disagreement: process exit code 0 but the report says 0 failed and success false -- treated as failed either way, since these should never disagree',
    });
  });

  it('fails a clean report from a failed exit, as a disagreement', () => {
    expect(judge(1, vitestReport())).toMatchObject({
      status: 'failed',
      reason:
        'disagreement: process exit code 1 but the report says 0 failed and success true -- treated as failed either way, since these should never disagree',
    });
  });

  it('fails a run in which nothing passed', () => {
    expect(judge(0, vitestReport({ numPassedTests: 0 }))).toMatchObject({
      status: 'failed',
      reason:
        'no test passed, so this group proved nothing -- a run that measured nothing is not a pass',
    });
  });

  it('fails a report that was never written, naming it', () => {
    expect(judge(1, null)).toMatchObject({
      status: 'failed',
      passed: null,
      reason: `the process exited with code 1 but its report (${REPORT}) was never written -- cannot verify real counts, so this cannot be reported as anything other than failed.`,
    });
  });

  it.each([
    ['numPassedTests'],
    ['numFailedTests'],
    ['numFailedTestSuites'],
    ['numPendingTests'],
    ['numTodoTests'],
  ])('refuses a report missing %s, naming it', (field) => {
    expect(() => judge(0, vitestReport({ [field]: undefined }))).toThrow(
      `expected ios's vitest report to carry a count at ${field} -- got undefined`,
    );
  });

  it('refuses a success flag that is not a boolean', () => {
    expect(() => judge(0, vitestReport({ success: 'true' }))).toThrow(
      `expected ios's vitest report to say true or false at success -- got "true"`,
    );
  });
});

describe('contained: one group that cannot report does not take the others with it', () => {
  it('turns a group that threw into a failed row naming why, and keeps its sibling', async () => {
    const sibling = { name: 'desktop', status: 'passed' };
    const [ios, desktop] = await Promise.all([
      contained('ios', () => {
        return Promise.reject(
          new Error('expected the iOS report to be valid JSON'),
        );
      }),
      contained('desktop', () => Promise.resolve(sibling)),
    ]);
    expect(desktop).toBe(sibling);
    expect(ios).toMatchObject({
      name: 'ios',
      status: 'failed',
      passed: null,
      failed: null,
      skippedByDesign: null,
      reason:
        'the group stopped before it could report: expected the iOS report to be valid JSON',
    });
    expect(ios.durationMs).toBeGreaterThanOrEqual(0);
  });
});

describe('confirmServesBuild: the preview serves the bytes this run built', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
  });

  const BUILT =
    '<!doctype html><script type="module" src="/_astro/page.B2x9.js"></script>';
  const builtFile = () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'device-runner-'));
    dirs.push(dir);
    const file = path.join(dir, 'index.html');
    writeFileSync(file, BUILT);
    return file;
  };

  it('accepts the page this run built, byte for byte', async () => {
    const { server, port } = await serving(() => ({
      status: 200,
      body: BUILT,
    }));
    servers.push(server);
    await expect(
      confirmServesBuild(
        `http://127.0.0.1:${port}/classroom-groups`,
        builtFile(),
      ),
    ).resolves.toBeUndefined();
  });

  it('refuses an older build, which carries the /_astro/ marker too', async () => {
    const older =
      '<!doctype html><script type="module" src="/_astro/page.A1b2.js"></script>';
    const { server, port } = await serving(() => ({
      status: 200,
      body: older,
    }));
    servers.push(server);
    const url = `http://127.0.0.1:${port}/classroom-groups`;
    await expect(confirmServesBuild(url, builtFile())).rejects.toThrow(
      `expected ${url} to serve the page this run just built -- it answered 200 with ${older.length} characters that differ from the ${BUILT.length} built`,
    );
  });

  it('refuses an error page, naming its status', async () => {
    const { server, port } = await serving(() => ({
      status: 404,
      body: BUILT,
    }));
    servers.push(server);
    await expect(
      confirmServesBuild(
        `http://127.0.0.1:${port}/classroom-groups`,
        builtFile(),
      ),
    ).rejects.toThrow('it answered 404');
  });
});

describe('once: a second caller waits for the run already under way', () => {
  it('runs the task once and hands every caller the same promise', async () => {
    let runs = 0;
    let finish = () => {};
    const task = once(
      () =>
        new Promise<void>((resolve) => {
          runs += 1;
          finish = resolve;
        }),
    );
    const first = task();
    const second = task();
    expect(second).toBe(first);
    let secondSettled = false;
    void second.then(() => {
      secondSettled = true;
    });
    await Promise.resolve();
    expect(secondSettled).toBe(false);
    finish();
    await second;
    expect([runs, secondSettled]).toEqual([1, true]);
  });
});

describe('exitCodeFor: an interrupted run exits as the shell would report it', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ] as const)('%s exits %i', (signal, code) => {
    expect(exitCodeFor(signal)).toBe(code);
  });
});

describe('deviceRunGroups: every group, or the iPhone alone (#623)', () => {
  it('runs all three groups when given nothing', () => {
    expect(deviceRunGroups([])).toEqual(['desktop', 'android', 'ios']);
  });

  it('runs the iOS group alone for --ios, the floor record of the iPhone journeys', () => {
    expect(deviceRunGroups(['--ios'])).toEqual(['ios']);
  });

  it('refuses an argument it does not know, naming it', () => {
    expect(deviceRunGroups(['--android'])).toBe(
      'usage: test-devices.mjs [--ios] (got --android)',
    );
  });

  it('refuses --ios given twice, or with anything beside it', () => {
    expect(deviceRunGroups(['--ios', '--ios'])).toBe(
      'usage: test-devices.mjs [--ios] (got --ios --ios)',
    );
  });
});

describe('adbCleanupCalls: only a run with the Android group touches adb (#1163)', () => {
  it('makes no adb call for an iOS-only run, so the USB phones stay free for another session', () => {
    expect(adbCleanupCalls(['ios'])).toEqual([]);
  });

  it('removes both tunnels and every file the run wrote on the phone when the Android group is in the run (#1326)', () => {
    expect(adbCleanupCalls(['desktop', 'android', 'ios'])).toEqual([
      ['forward', '--remove-all'],
      ['reverse', '--remove-all'],
      [
        'shell',
        'rm',
        '-f',
        ANDROID_RUN_FILES.uiDump,
        ANDROID_RUN_FILES.walkScreenshot,
      ],
      ['shell', 'rm', '-rf', ANDROID_RUN_FILES.downloads],
      ['shell', 'rm', '-rf', ANDROID_RUN_FILES.uiautomatorCache],
    ]);
  });
});

describe('tabsOpenedByRun: only the Chrome tabs this run opened are closed (#1326)', () => {
  const RUN = 'http://localhost:4321';
  const tab = (id: string, url = `${RUN}/x`, type = 'page') => ({
    id,
    type,
    url,
  });

  it("names each new page tab on the run's own origin, and the run's blank keeper", () => {
    expect(
      tabsOpenedByRun(
        ['a'],
        [tab('a'), tab('b'), tab('c', 'about:blank'), tab('d', `${RUN}/id/`)],
        RUN,
      ),
    ).toEqual(['b', 'c', 'd']);
  });

  it("leaves a tab of the phone owner's that came back with a new id: it is not on the run's origin", () => {
    // 2026-11-28 proof run: 50 tabs before, 49 after, one "closed" by id.
    expect(
      tabsOpenedByRun(
        ['a'],
        [
          tab('x', 'https://www.example.com/'),
          tab('y', 'http://localhost:4322/'),
        ],
        RUN,
      ),
    ).toEqual([]);
  });

  it('leaves every tab that was open before the run, on any origin', () => {
    expect(
      tabsOpenedByRun(['a', 'b'], [tab('a'), tab('b', 'about:blank')], RUN),
    ).toEqual([]);
  });

  it('closes no target that is not a page (service workers, the browser itself)', () => {
    expect(
      tabsOpenedByRun(
        [],
        [tab('w', `${RUN}/sw.js`, 'service_worker'), tab('p')],
        RUN,
      ),
    ).toEqual(['p']);
  });

  it('throws on a listing that is not a list of targets, rather than closing nothing silently', () => {
    expect(() => tabsOpenedByRun([], { error: 'x' }, RUN)).toThrow(
      /DevTools target list/,
    );
  });
});

describe('chromeProcessState: whether Chrome runs on the phone, read from pidof (#1337)', () => {
  it('reads a pid as running', () => {
    expect(chromeProcessState('12345\nexit=0\n')).toBe('running');
  });

  it("reads pidof's exit 1 with nothing printed as stopped", () => {
    expect(chromeProcessState('exit=1\n')).toBe('stopped');
  });

  it('throws on anything else, quoting it, rather than guessing', () => {
    expect(() => chromeProcessState('pidof: not found\nexit=127\n')).toThrow(
      /pidof: not found/,
    );
  });
});

describe('readTabsBefore: the tabs to leave after the run (#1337)', () => {
  const page = (id: string) => ({ id, type: 'page', url: 'about:blank' });

  it('records no tab when Chrome is not running, without asking DevTools', async () => {
    const list = vi.fn(() => {
      return Promise.reject(new Error('fetch failed'));
    });
    expect(
      await readTabsBefore({ chromeState: () => 'stopped', list }),
    ).toEqual({ ids: [] });
    expect(list).not.toHaveBeenCalled();
  });

  it("records each page tab's id when Chrome is running", async () => {
    expect(
      await readTabsBefore({
        chromeState: () => 'running',
        list: () => Promise.resolve([page('a'), page('b')]),
      }),
    ).toEqual({ ids: ['a', 'b'] });
  });

  it('leaves the tabs unknown, naming why, when Chrome runs but its list cannot be read', async () => {
    expect(
      await readTabsBefore({
        chromeState: () => 'running',
        list: () => {
          return Promise.reject(new Error('fetch failed'));
        },
      }),
    ).toEqual({ unknown: 'fetch failed' });
  });

  it("leaves the tabs unknown, naming why, when Chrome's process cannot be read", async () => {
    expect(
      await readTabsBefore({
        chromeState: () => {
          throw new Error('adb shell gave no answer');
        },
        list: () => Promise.resolve([]),
      }),
    ).toEqual({ unknown: 'adb shell gave no answer' });
  });
});

describe('the files a run writes on the Android phone are the ones its cleanup removes (#1326)', () => {
  it('names the four paths the harness writes', () => {
    expect(ANDROID_RUN_FILES).toEqual({
      uiDump: '/sdcard/ui.xml',
      walkScreenshot: '/sdcard/chrome-settings-walk.png',
      downloads: '/sdcard/Download/shyden-gauntlet',
      uiautomatorCache: '/data/local/tmp/dalvik-cache',
    });
  });

  it('the harness writes to exactly those paths', () => {
    expect(DEVICE_DOWNLOADS).toBe(ANDROID_RUN_FILES.downloads);
    expect(DUMP_FILE).toBe(ANDROID_RUN_FILES.uiDump);
    expect(SCREENSHOT_FILE).toBe(ANDROID_RUN_FILES.walkScreenshot);
  });
});

describe('stopStarted: an interrupted run still stops what it started (#1326)', () => {
  it('stops every WebDriverAgent still registered, even after one stop fails, and names the failure', async () => {
    const stopped: string[] = [];
    const written: string[] = [];
    const running = new Set([
      {
        stop: () => {
          stopped.push('first');
          return Promise.reject(new Error('xcodebuild would not exit'));
        },
      },
      {
        stop: () => {
          stopped.push('second');
          return Promise.resolve();
        },
      },
    ]);
    await stopStarted(running, (line) => written.push(line));
    expect(stopped).toEqual(['first', 'second']);
    expect(running.size).toBe(0);
    expect(written).toEqual([
      'cleanup: failed to stop WebDriverAgent: xcodebuild would not exit\n',
    ]);
  });

  it('does nothing when no WebDriverAgent is running', async () => {
    const written: string[] = [];
    await stopStarted(new Set(), (line) => written.push(line));
    expect(written).toEqual([]);
  });
});

/**
 * #1340: a device run stopped by SIGINT on 2026-11-28 exited 130, but the
 * Android group's Playwright (pid 22740) kept running, re-parented to pid 1,
 * still driving the phone. Every group test run the runner starts is now
 * signalled on cleanup, and awaited.
 */
describe('stopGroupRuns: an interrupted run stops every group test run it started (#1340)', () => {
  const child = (pid: number, exits: boolean) => {
    const signals: string[] = [];
    let resolve: () => void = () => {};
    const exited = new Promise<void>((r) => (resolve = r));
    return {
      pid,
      signals,
      kill: (signal: string) => {
        signals.push(signal);
        if (exits) resolve();
        return true;
      },
      exited,
    };
  };

  it('sends SIGINT to each running group and waits for it to exit', async () => {
    const a = child(101, true);
    const b = child(102, true);
    const running = new Set([a, b]);
    const written: string[] = [];
    await stopGroupRuns(running, {
      ceilingMs: 200,
      write: (l) => written.push(l),
    });
    expect(a.signals).toEqual(['SIGINT']);
    expect(b.signals).toEqual(['SIGINT']);
    expect(running.size).toBe(0);
    expect(written).toEqual([]);
  });

  it('names the pid, then sends SIGKILL, when a group outlives the ceiling', async () => {
    const stuck = child(22740, false);
    const written: string[] = [];
    // Fake timers, so the verdict is the ceiling's own arithmetic and no
    // load on the machine can move it (#1384): nothing is killed one
    // millisecond before the ceiling, and SIGKILL follows it at once.
    vi.useFakeTimers();
    try {
      let stopped = false;
      const stopping = stopGroupRuns(new Set([stuck]), {
        ceilingMs: 100,
        write: (l) => written.push(l),
      }).then(() => {
        stopped = true;
      });
      await vi.advanceTimersByTimeAsync(99);
      expect({ stopped, signals: [...stuck.signals] }).toEqual({
        stopped: false,
        signals: ['SIGINT'],
      });
      await vi.advanceTimersByTimeAsync(1);
      await stopping;
      expect(stopped).toBe(true);
    } finally {
      vi.useRealTimers();
    }
    expect(stuck.signals).toEqual(['SIGINT', 'SIGKILL']);
    expect(written).toEqual([
      'cleanup: group test run pid 22740 did not exit within 100 ms of SIGINT; sent SIGKILL\n',
    ]);
  });

  it('does nothing when no group is running', async () => {
    const written: string[] = [];
    await stopGroupRuns(new Set(), {
      ceilingMs: 100,
      write: (l) => written.push(l),
    });
    expect(written).toEqual([]);
  });
});

describe('the desktop group in its 2 GB Colima machine (#1341)', () => {
  it('runs one worker, so two browsers never share the memory at once', () => {
    const workers = desktopPlaywrightArgs().filter((arg) =>
      arg.startsWith('--workers'),
    );
    expect(workers).toEqual(['--workers=1']);
  });
});
