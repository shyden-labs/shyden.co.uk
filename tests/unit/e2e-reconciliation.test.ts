import { itemAt } from '../../src/lib/item-at.ts';
import { describe, it, expect } from 'vitest';
import {
  parseListTotal,
  isFilteredRun,
  countExecuted,
  reconcile,
  mergeReporters,
  NAV_TIMING_REPORTER,
  enumerationArgs,
  enumerationMode,
  listSuite,
  runSuite,
  main,
} from '../../scripts/test-e2e.mjs';
import { PROBES } from '../script-entry-shared';
import { searched } from '../source-files';
import { NODE, PLAYWRIGHT_CLI } from '../../scripts/programs.mjs';

/**
 * A green e2e run must mean the whole suite ran, not that some of it did.
 *
 * This file exists because of a real observation that was misdiagnosed: a run
 * reported roughly 850 passing tests when the suite holds 2094, and the
 * shortfall was attributed to stale browser binaries. That theory was tested
 * and is false — a missing browser revision makes Playwright fail loudly, per
 * test, printing the exact `npx playwright install` remedy. Reproduced by
 * moving `webkit-2359` aside: `browserType.launch: Executable doesn't exist`,
 * 1 failed. It cannot produce a green partial run.
 *
 * So the cause of that particular shortfall is unknown, and that is precisely
 * why the guard here is written to be CAUSE-INDEPENDENT. It does not detect
 * stale browsers, an interrupted worker, an accidental `--project`, or a spec
 * that stopped matching. It detects the only thing that matters and the one
 * thing all of those share: fewer tests ran than the suite contains.
 *
 * The comparison MUST come from outside the run. A Playwright reporter is
 * handed the already-filtered test list, so a reporter comparing what it saw
 * against what it was given compares a number with itself and can only ever
 * agree — a guard that cannot fail. The enumeration therefore comes from a
 * separate, unfiltered `playwright test --list`.
 *
 * A deliberately narrowed run is not a defect. It is ANNOUNCED, never failed,
 * because a guard that cries wolf on `--project=chromium` is a guard people
 * learn to ignore.
 */

describe('reading the suite size from `playwright test --list`', () => {
  it('reads the total off the footer', () => {
    const listing = [
      '  [webkit] › smoke.spec.ts:3:1 › homepage responds with the Shyden title',
      'Total: 2094 tests in 18 files',
    ].join('\n');

    expect(parseListTotal(listing)).toBe(2094);
  });

  it('refuses to guess when the footer is missing', () => {
    // Returning 0 here would make every comparison below trivially satisfied:
    // "executed >= 0" is true of every run, including one that ran nothing.
    expect(
      parseListTotal('Error: no tests found'),
      'a missing footer must be an absent answer, never a zero',
    ).toBeNull();
  });
});

describe('telling a deliberate subset from a full run', () => {
  it('treats an unadorned invocation as the full suite', () => {
    expect(isFilteredRun([])).toBe(false);
  });

  it.each([
    ['--project=chromium'],
    ['--project', 'chromium'],
    ['--grep=@smoke'],
    ['-g', '@smoke'],
    ['--grep-invert=@slow'],
    ['--shard=1/3'],
    ['--last-failed'],
    ['--only-changed'],
  ])('recognises %s as narrowing the run', (...argv) => {
    expect(
      isFilteredRun(argv),
      `${argv.join(' ')} reduces the run and must not be judged against the full total`,
    ).toBe(true);
  });

  it('recognises a positional spec path as narrowing the run', () => {
    expect(isFilteredRun(['tests/e2e/smoke.spec.ts'])).toBe(true);
  });

  it.each([
    ['--workers=2'],
    ['--reporter=line'],
    ['--retries=1'],
    ['--headed'],
  ])('does not mistake %s for a filter', (...argv) => {
    expect(
      isFilteredRun(argv),
      `${argv.join(' ')} changes how the suite runs, not which tests run — ` +
        'treating it as a filter would silently disable the guard',
    ).toBe(false);
  });
});

describe('counting what actually ran', () => {
  it('counts every outcome a test can end in', () => {
    // Skipped tests were still accounted for. Omitting them would make the
    // guard fire on a suite that legitimately skips, and the fix for that
    // false alarm would be to weaken the guard.
    expect(
      countExecuted({ expected: 2080, unexpected: 0, flaky: 0, skipped: 14 }),
    ).toBe(2094);
  });
});

describe('the reconciliation itself', () => {
  const full = { enumerated: 2094, filtered: false, playwrightExitCode: 0 };

  it('fails a green run that executed less than the whole suite', () => {
    const result = reconcile({ ...full, executed: 861 });

    expect(
      result.exitCode,
      'this is the entire point: green must never mean "some of it passed"',
    ).toBe(1);
    expect(result.message).toContain('861');
    expect(result.message).toContain('2094');
  });

  it('passes a run that executed the whole suite', () => {
    expect(reconcile({ ...full, executed: 2094 }).exitCode).toBe(0);
  });

  /**
   * ZERO is a broken measurement, not a suite size.
   *
   * Measured by execution, not argued: `reconcile({enumerated: 0, executed: 0,
   * filtered: false, playwrightExitCode: 0})` returned exitCode 0 -- a full run
   * that enumerated nothing, ran nothing and exited clean, reported as a PASS
   * by the guard whose own message calls that "the single outcome this guard
   * exists to reject".
   *
   * The neighbours were all correct, which is what hid it: `{0, 12}` fails on
   * the inequality and `{null, *}` fails on the type check. Only the number
   * zero is both a valid `number` and equal to an executed count of zero.
   *
   * The state is reachable -- a run immediately after `npm ci` printed
   * "PARTIAL RUN — 12 of 0 tests", so the listing really did emit a footer
   * reading zero. The trigger was never reproduced and is not claimed here
   * (#150).
   */
  it.each([
    ['the listing said zero and the run did nothing', 0, 0],
    ['the listing said zero while the run did work', 0, 12],
    ['the listing was believable but nothing ran', 2094, 0],
  ])('refuses to pass when %s', (_what, enumerated, executed) => {
    const result = reconcile({
      enumerated,
      executed,
      filtered: false,
      playwrightExitCode: 0,
    });

    expect(
      result.exitCode,
      'a run of zero tests is the vacuous pass this file exists to stop',
    ).toBe(1);
    // The operator has to be able to tell WHICH input was unbelievable.
    expect(result.message).toMatch(/enumerat|suite size|executed|ran/i);
  });

  it('leaves a genuinely failing run failing', () => {
    const result = reconcile({
      ...full,
      executed: 2094,
      playwrightExitCode: 1,
    });

    expect(
      result.exitCode,
      'the guard adds a reason to fail and must never remove one',
    ).toBe(1);
  });

  it('announces a deliberately narrowed run instead of failing it', () => {
    const result = reconcile({
      enumerated: 2094,
      executed: 852,
      filtered: true,
      playwrightExitCode: 0,
    });

    expect(result.exitCode).toBe(0);
    expect(result.partial).toBe(true);
    expect(result.message).toContain('852');
    expect(result.message).toContain('2094');
  });

  it('fails when more tests ran than the suite contains', () => {
    // Not a pedantic case: it means the enumeration and the run disagree about
    // what the suite IS, so every other comparison here is unsound. Louder
    // than a shortfall, not quieter.
    expect(reconcile({ ...full, executed: 2095 }).exitCode).toBe(1);
  });

  it('fails when the suite size could not be established', () => {
    expect(
      reconcile({ ...full, enumerated: null, executed: 2094 }).exitCode,
      'an unknown total must block the run, not wave it through',
    ).toBe(1);
  });
});

describe('the listing fails before anything reads its output (#1053)', () => {
  /** A stood-in spawn that answers with `result` and records its call. */
  function spawnAnswering(result: Record<string, unknown>) {
    const calls: { command: string; args: readonly string[] }[] = [];
    const spawn = ((command: string, args: readonly string[]) => {
      calls.push({ command, args });
      return {
        pid: 1,
        output: [],
        stdout: '',
        stderr: '',
        signal: null,
        ...result,
      };
    }) as unknown as Parameters<typeof listSuite>[1];
    return { spawn, calls };
  }

  it('names the exit status and quotes the listing’s own stderr', () => {
    // PR #1052: a load error made every shard say "10 shards for 0 spec
    // files", because the shard plan read the listing's empty stdout before
    // anything read its status or stderr, which held Playwright's own words.
    const { spawn } = spawnAnswering({
      status: 1,
      stderr: 'Error: Cannot use({ launchOptions }) in a describe group',
    });

    expect(() => listSuite([], spawn)).toThrow(/exited 1/);
    expect(() => listSuite([], spawn)).toThrow(
      'Cannot use({ launchOptions }) in a describe group',
    );
  });

  it('names the cause when the listing was killed rather than exiting', () => {
    // #438: a listing past spawnSync's buffer is killed, so it has no exit
    // status, an `error` of ENOBUFS and an empty stderr.
    const { spawn } = spawnAnswering({
      status: null,
      signal: 'SIGTERM',
      error: Object.assign(new Error('spawnSync npx ENOBUFS'), {
        code: 'ENOBUFS',
      }),
    });

    expect(() => listSuite([], spawn)).toThrow(/ENOBUFS, SIGTERM/);
    expect(() => listSuite([], spawn)).toThrow(/printed nothing on stderr/);
  });

  it('hands a listing that exited 0 back unchanged', () => {
    const { spawn, calls } = spawnAnswering({
      status: 0,
      stdout: 'Total: 3 tests in 1 file\n',
    });

    const listing = listSuite([], spawn);

    expect(listing.stdout).toBe('Total: 3 tests in 1 file\n');
    // Playwright's own entry file under the running node, never `npx` found
    // on PATH (SonarCloud S4036, #1295).
    expect(calls).toEqual([
      { command: NODE, args: [PLAYWRIGHT_CLI, 'test', '--list'] },
    ]);
  });
});

describe('a flag and its value are one argument, not two', () => {
  it.each([
    ['--workers', '2'],
    ['--reporter', 'line'],
    ['--retries', '1'],
  ])('does not read the value of %s as a spec path', (...argv) => {
    // `--workers 2` splits into two tokens and `2` looks positional. Reading it
    // as a path filter would mark a FULL run as narrowed, which announces the
    // shortfall instead of failing it — the guard would still print, and still
    // never fire. Silently disabling the guard is the failure this prevents.
    expect(isFilteredRun(argv)).toBe(false);
  });

  it('still sees a spec path that follows a valueless flag', () => {
    expect(isFilteredRun(['--headed', 'tests/e2e/smoke.spec.ts'])).toBe(true);
  });
});

describe("keeping this repo's reporters without stealing the console one", () => {
  // Both are added, and both for the same reason: `--reporter` REPLACES
  // rather than appends, so the caller's flag passed through untouched would
  // leave the suite-size guard with no json and #44 with no navigation
  // durations. A guard with no numbers is a guard that cannot fire.
  const ADDED = `json,${NAV_TIMING_REPORTER}`;

  it('adds them alongside the default console reporter', () => {
    expect(mergeReporters([])).toEqual({
      passthrough: [],
      reporter: `list,${ADDED}`,
    });
  });

  it("keeps the caller's chosen reporter and adds them to it", () => {
    expect(mergeReporters(['--reporter=line'])).toEqual({
      passthrough: [],
      reporter: `line,${ADDED}`,
    });
  });

  it('handles the space-separated form and leaves other args alone', () => {
    expect(mergeReporters(['--reporter', 'dot', '--workers=2'])).toEqual({
      passthrough: ['--workers=2'],
      reporter: `dot,${ADDED}`,
    });
  });

  it('adds neither twice when the caller already asked for them', () => {
    expect(
      mergeReporters([`--reporter=line,json,${NAV_TIMING_REPORTER}`]).reporter,
    ).toBe(`line,json,${NAV_TIMING_REPORTER}`);
  });

  it('adds the missing one when the caller asked for only the other', () => {
    // The two are independent: asking for json must not suppress the nav
    // reporter, which is how a merge written as one `if` would behave.
    expect(mergeReporters(['--reporter=line,json']).reporter).toBe(
      `line,json,${NAV_TIMING_REPORTER}`,
    );
    expect(
      mergeReporters([`--reporter=line,${NAV_TIMING_REPORTER}`]).reporter,
    ).toBe(`line,${NAV_TIMING_REPORTER},json`);
  });
});

describe('what the enumeration is allowed to inherit', () => {
  it('forwards the config, because it defines which suite this is', () => {
    // Counting the default suite while the run executes a different config is
    // a guaranteed false alarm on a legitimate command.
    expect(enumerationArgs(['--config=playwright.dev.config.ts'])).toEqual([
      '--config=playwright.dev.config.ts',
    ]);
    expect(enumerationArgs(['-c', 'playwright.dev.config.ts'])).toEqual([
      '-c',
      'playwright.dev.config.ts',
    ]);
  });

  it('never forwards a filter, which would make the guard unfailable', () => {
    // This is the load-bearing assertion of the whole file. Forwarding
    // `--project` shrinks the enumeration to exactly what the run executes, so
    // the two always agree and the guard can never fire again — while still
    // appearing to be present and passing.
    const argv = ['--project=chromium', '--grep=@smoke', '--shard=1/3'];
    expect(
      searched(enumerationArgs(argv), {
        of: argv.filter((arg) => arg.startsWith('-')),
        what: 'flags offered to the enumeration',
      }),
      'the total must describe the whole suite, not the slice being run',
    ).toEqual([]);
  });

  it('ignores flags that change neither the suite nor its size', () => {
    const argv = ['--workers=2', '--headed', '--retries', '1'];
    expect(
      searched(enumerationArgs(argv), {
        of: argv.filter((arg) => arg.startsWith('-')),
        what: 'flags offered to the enumeration',
      }),
    ).toEqual([]);
  });
});

/**
 * A capture shard runs the release page's selection, not the suite (#774), so
 * the count build-and-test adds its shards up to is the SELECTION's. That
 * count only means something across shards: on one unsharded run it would
 * restate exactly what ran. So it is an opt-in, and refused unsharded.
 */
describe('a sharded selection may enumerate itself, by opt-in only (#774)', () => {
  it('forwards the test ids, and still no flag, when asked to', () => {
    const argv = [
      '--shard=2/4',
      'tests/e2e/a.spec.ts:12',
      'tests/e2e/b.spec.ts:30',
    ];
    expect(enumerationArgs(argv, { selection: true })).toEqual([
      'tests/e2e/a.spec.ts:12',
      'tests/e2e/b.spec.ts:30',
    ]);
  });

  it("keeps a flag's own value out of the selection", () => {
    const argv = ['--shard', '2/4', '--workers', '2', 'tests/e2e/a.spec.ts:12'];
    expect(enumerationArgs(argv, { selection: true })).toEqual([
      'tests/e2e/a.spec.ts:12',
    ]);
  });

  it('still forwards the config, which says which suite this is', () => {
    const argv = ['-c', 'playwright.dev.config.ts', 'tests/dev/a.spec.ts'];
    expect(enumerationArgs(argv, { selection: true })).toEqual([
      '-c',
      'playwright.dev.config.ts',
      'tests/dev/a.spec.ts',
    ]);
  });

  it('forwards no test id unless asked to', () => {
    const argv = ['--shard=1/4', 'tests/e2e/a.spec.ts:12'];
    const ids = argv.filter((arg) => !arg.startsWith('-'));
    expect(
      searched(enumerationArgs(argv), { of: ids, what: 'test ids offered' }),
    ).toEqual([]);
  });

  it('enumerates the whole suite when nothing asks otherwise', () => {
    expect(enumerationMode(['--shard=1/4'], {})).toBe('suite');
  });

  it('enumerates the selection when a sharded run asks to', () => {
    expect(
      enumerationMode(['--shard=1/4', 'tests/e2e/a.spec.ts:12'], {
        E2E_ENUMERATE: 'selection',
      }),
    ).toBe('selection');
  });

  it('refuses the selection on an unsharded run, where it would assert nothing', () => {
    expect(() =>
      enumerationMode(['tests/e2e/a.spec.ts:12'], {
        E2E_ENUMERATE: 'selection',
      }),
    ).toThrow(/E2E_ENUMERATE=selection is refused on an unsharded run/);
  });

  it('refuses any other value, rather than guessing', () => {
    expect(() =>
      enumerationMode(['--shard=1/4'], { E2E_ENUMERATE: 'Selection' }),
    ).toThrow(/E2E_ENUMERATE must be unset or "selection", not "Selection"/);
  });
});

describe('flags that change the count without narrowing it', () => {
  it('does not judge a repeated run against a single-pass total', () => {
    // `--repeat-each=2` runs every test twice: executed legitimately EXCEEDS
    // the enumeration. Enforcing there fails a valid command, and the natural
    // fix for that false alarm would be to weaken the guard.
    expect(isFilteredRun(['--repeat-each=2'])).toBe(true);
  });
});

describe('the suite runs through the runner it is handed (#1295)', () => {
  it("runs Playwright's own entry file under node, with the run's arguments and env", () => {
    // SonarCloud S4036: `npx` found on PATH is whichever comes first there.
    const calls: {
      command: string;
      args: readonly string[];
      options: unknown;
    }[] = [];
    const spawn = ((
      command: string,
      args: readonly string[],
      options: unknown,
    ) => {
      calls.push({ command, args, options });
      return { status: 0 };
    }) as unknown as Parameters<typeof runSuite>[2];

    const run = runSuite(['test', '--reporter=line'], { A: '1' }, spawn);

    expect(run).toEqual({ status: 0 });
    expect(calls).toEqual([
      {
        command: NODE,
        args: [PLAYWRIGHT_CLI, 'test', '--reporter=line'],
        options: { stdio: 'inherit', env: { A: '1' } },
      },
    ]);
  });
});

describe("test-e2e's entry probe refuses before it runs anything (#572, #1295)", () => {
  it('never hands Playwright a run it is about to refuse', () => {
    // The probe once got its refusal from Playwright, starting its CLI twice
    // per probe, and timed out at 32-34 s under load (#572). A `npx` that
    // killed its caller guarded that while the script ran `npx`; it now runs
    // the runner it is handed, so the runner here records every call.
    const probe = itemAt(PROBES, 'test-e2e.mjs');
    const calls: unknown[] = [];
    const spawn = ((...args: unknown[]) => {
      calls.push(args);
      return { status: 0, stdout: '', stderr: '' };
    }) as unknown as NonNullable<Parameters<typeof main>[0]>['spawn'];

    expect(() => {
      main({ argv: [...probe.args], env: {}, spawn, pid: 1, tmp: '/nowhere' });
    }).toThrow(probe.says);
    expect(calls).toEqual([]);
  });
});
