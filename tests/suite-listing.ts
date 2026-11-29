import { spawnSync } from 'node:child_process';
import { relative } from 'node:path';
import type { JSONReport } from '@playwright/test/reporter';
import {
  testsByTarget,
  type TargetTests,
} from '@shyden-labs/playwright-devices';

/**
 * The e2e suite as Playwright itself lists it (`--list --reporter=json`),
 * by target (project): every test with its tags and annotations as the
 * runner resolves them (a describe's included). Playwright names each file
 * relative to its config's `rootDir`, which differs by config
 * (`tests/e2e` for the desktop browsers, `tests` for the phone), so each id
 * is made relative to the repository: one test, one id, in every listing.
 * It starts a process, so only the integration suite calls it.
 */
export function listedTargets(config: string): Map<string, TargetTests> {
  const run = spawnSync(
    'npx',
    ['playwright', 'test', '-c', config, '--list', '--reporter=json'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (run.status !== 0)
    throw new Error(
      `playwright --list -c ${config} exited ${run.status}:\n${run.stderr}${run.stdout.slice(0, 2000)}`,
    );
  const report = JSON.parse(run.stdout) as JSONReport;
  const root = relative(process.cwd(), report.config.rootDir);
  return new Map(
    [...testsByTarget(report, '')].map(([target, { tests }]) => [
      target,
      // Joined as text: `path.join` would normalise a `/` inside a title.
      { tests: tests.map((test) => ({ ...test, id: `${root}/${test.id}` })) },
    ]),
  );
}
