import { NODE, PLAYWRIGHT_CLI } from '../scripts/programs.mjs';
import { spawnSync } from 'node:child_process';
import { posix } from 'node:path';
import type { JSONReport } from '@playwright/test/reporter';
import {
  repoFolder,
  testsByTarget,
  type TargetTests,
} from '@shyden-labs/playwright-devices';

/**
 * The e2e suite as Playwright itself lists it (`--list --reporter=json`),
 * by target (project): every test with its tags and annotations as the
 * runner resolves them (a describe's included). Playwright names each file
 * relative to its config's `rootDir`, which differs by config
 * (`tests/e2e` for the desktop browsers, `tests` for the phone), so each id
 * is made relative to the repository (playwright-devices' `repoFolder`,
 * shyden-labs/playwright-devices#85): one test, one id, in every listing.
 * A project whose `testDir` is outside its config's folder is listed through
 * `..` (the dev config's private-docs projects, #1419), so the path is then
 * written plainly.
 * It starts a process, so only the integration suite calls it. `env` is added
 * to this process's own.
 */
export function listedTargets(
  config: string,
  env: Record<string, string> = {},
): Map<string, TargetTests> {
  const run = spawnSync(
    NODE,
    [PLAYWRIGHT_CLI, 'test', '-c', config, '--list', '--reporter=json'],
    {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, ...env },
    },
  );
  if (run.status !== 0)
    throw new Error(
      `playwright --list -c ${config} exited ${String(run.status)}:\n${run.stderr}${run.stdout.slice(0, 2000)}`,
    );
  const report = JSON.parse(run.stdout) as JSONReport;
  const targets = testsByTarget(
    report,
    '',
    repoFolder(process.cwd(), report.config.rootDir),
  );
  return new Map(
    [...targets].map(([name, { tests }]) => [
      name,
      { tests: tests.map((test) => ({ ...test, id: plainId(test.id) })) },
    ]),
  );
}

/** A test's id with its file's path free of `..`. */
function plainId(id: string): string {
  const [file = '', ...titles] = id.split(' › ');
  return [posix.normalize(file), ...titles].join(' › ');
}
