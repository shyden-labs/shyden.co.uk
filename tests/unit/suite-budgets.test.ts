import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import integration from '../../vitest.integration.config';
import logs from '../../vitest.logs.config';
import unit from '../../vitest.config';
import { workflowJobs } from '../workflow-jobs';

/**
 * The per-test budget of each suite that is not the unit suite: one table, so
 * the rule every suite shares has one home and a suite added later meets all
 * of it (the unit suite's own budget is `unit-budget.test.ts`).
 *
 * Each suite gets ONE limit, written where the suite is run
 * (`npm run test:<suite>`, a CI step of its own) and never in a config file or
 * on a test: a test that names its own limit has chosen a number nobody
 * measured. Each limit is pinned here as a literal, because a value asserted
 * against the script it was read from would move with it and pin nothing.
 *
 * The guards and the simulations had a suite each until repo-template's CI
 * (#1419): they start no process, so they are unit tests and meet the unit
 * suite's 1 s (repo-template's "Where each kind of test runs").
 *
 * integration (#630). Every test that starts a process lives in
 * `tests/integration/`, not in the unit suite (operator, 2026-10-08: "No
 * processes in unit"). Process start-up is the one cost load stretches without
 * limit. Measurement (2026-10-08, the 318 tests as moved): the slowest test on
 * the CI runner took 5.2s (run 37747897477, `git-env`: a child vitest over the
 * scratch-repository tests); on a laptop running the whole suite at once the
 * slowest took 16.7s (the same test), the next 6.9s. 30s is 1.8x the laptop's
 * worst and 5.8x the runner's, and it is the limit the unit suite already gave
 * these same tests, so moving them raises nothing: a figure at 3x the laptop
 * (51s) would have been a raise, and the operator rule is that none is ever
 * made.
 *
 * logs (#822). Every check of a log line or an audit trail, run on the release
 * pull request alone (Shyden, 2026-10-16: "separate test suite for logging
 * and auditing. run in ci as a pre-requisite to a release"). Its tests came
 * from the unit suite, where each met the 1 s limit and the 0.1 s CPU check,
 * and the ones added here are the same calls on more inputs. 1 s is that same
 * limit, so moving them raises nothing; the suite is measured on its first
 * runs like every other.
 */
const SUITES = [
  {
    suite: 'integration',
    config: integration,
    command:
      'vitest run --configLoader native --config vitest.integration.config.ts --testTimeout=30000',
    // Its started processes write raw V8 coverage, its forks do not (#936).
    own: [],
  },
  {
    suite: 'logs',
    config: logs,
    command:
      'vitest run --configLoader native --config vitest.logs.config.ts --testTimeout=1000',
    own: [],
  },
] as const;

const scripts = (): Record<string, string> =>
  (
    JSON.parse(readFileSync('package.json', 'utf8')) as {
      scripts: Record<string, string>;
    }
  ).scripts;

describe.each(SUITES)(
  'the $suite suite budget',
  ({ suite, config, command, own }) => {
    it('gives every test one limit, set on the command that runs the suite', () => {
      expect(scripts()[`test:${suite}`]).toBe(command);
    });

    it('sets no limit in its config, where a test run by hand would escape it', () => {
      expect({
        test: config.test?.testTimeout,
        hook: config.test?.hookTimeout,
      }).toEqual({ test: undefined, hook: undefined });
    });

    it(`reads tests/${suite} and nothing else`, () => {
      expect(config.test?.include).toEqual([`tests/${suite}/**/*.test.ts`]);
    });

    it("has the shared setup files, its own, and the unit suite's global setup, so a run is as isolated", () => {
      expect({
        setup: config.test?.setupFiles,
        global: config.test?.globalSetup,
      }).toEqual({
        setup: [
          'tests/git-env-setup.ts',
          'tests/temporary-files-setup.ts',
          ...own,
        ],
        global: unit.test?.globalSetup,
      });
    });
  },
);

describe('the suites beside the unit suite', () => {
  it('are not read by the unit suite, which holds every in-process one', () => {
    expect(unit.test?.include).toEqual([
      'tests/{unit,guards,simulation}/**/*.test.ts',
    ]);
  });

  // Only unit tests, formatters and type checks run on the laptop; every other
  // suite runs in CI alone (operator, 2026-10-09, a global rule; #653). `npm
  // test` is the laptop's whole check, so it runs exactly those three, in this
  // order.
  it('are not run by npm test, which runs only what the laptop may run', () => {
    expect(scripts()['test']).toBe(
      'npm run format:check && npm run typecheck && npm run test:unit',
    );
  });

  // Read from the parsed workflow, step by step: a match in the raw text
  // could be satisfied by a comment, by another job, or by a longer script
  // name that merely contains this one.
  it('each run by a step of its own in the checks job, straight after the unit suite', () => {
    const checks = workflowJobs(
      readFileSync('.github/workflows/ci.yml', 'utf8'),
      'ci.yml',
    ).find(({ id }) => id === 'checks');
    const runs = checks?.runs ?? [];
    const unitAt = runs.indexOf('npm run test:unit');
    expect(runs.slice(unitAt)).toEqual([
      'npm run test:unit',
      'npm run test:integration',
    ]);
  });
});
