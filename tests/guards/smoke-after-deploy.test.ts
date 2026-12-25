import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { itemAt } from '../../src/lib/item-at';
import { searched } from '../source-files';
import { parseCleanYaml } from '../workflow-jobs';
import { smokeTarget } from '../smoke/target';

/**
 * A smoke check runs right after a deploy, against the site just deployed, and
 * nothing that runs before a merge is called one (#1374, global rule
 * 2026-11-30).
 */

interface Step {
  name?: string;
  if?: string;
  run?: string;
  env?: Record<string, string>;
  'continue-on-error'?: unknown;
}
const jobsOf = (file: string) =>
  (
    parseCleanYaml(readFileSync(`.github/workflows/${file}`, 'utf8'), file) as {
      jobs: Record<string, { needs?: string | string[]; steps?: Step[] }>;
    }
  ).jobs;

const SMOKE =
  'node_modules/.bin/playwright test --config=playwright.smoke.config.ts';

describe('each deploy is smoke-checked first of all its live checks', () => {
  it.each([
    {
      file: 'deploy-dev.yml',
      job: 'verify-dev',
      deploy: 'deploy-dev',
      environment: 'dev',
      fuller: 'playwright.dev.config.ts',
    },
    {
      file: 'deploy-test.yml',
      job: 'smoke-test',
      deploy: 'deploy-test',
      environment: 'test',
      fuller: 'playwright.prod.config.ts',
    },
    {
      file: 'deploy-prod.yml',
      job: 'smoke-and-verify',
      deploy: 'deploy-prod',
      environment: 'prod',
      fuller: 'playwright.prod.config.ts',
    },
  ])(
    '$file smokes $environment',
    ({ file, job, deploy, environment, fuller }) => {
      const { needs, steps = [] } = itemAt(jobsOf(file), job);
      expect(needs).toContain(deploy);
      const smoke = steps.findIndex(({ run }) => run?.trim() === SMOKE);
      const full = steps.findIndex(({ run }) => run?.includes(fuller));
      expect(smoke, `${file} runs no smoke step`).toBeGreaterThanOrEqual(0);
      expect(full, 'the fuller check comes after').toBeGreaterThan(smoke);
      const step = itemAt(steps, smoke);
      // The same address as the fuller check, so both judge one deploy.
      expect(step.env).toEqual({
        SMOKE_ENVIRONMENT: environment,
        WEB_BASE_URL: itemAt(steps, full).env?.WEB_BASE_URL,
      });
      expect([step.if, step['continue-on-error']]).toEqual([
        undefined,
        undefined,
      ]);
    },
  );
});

describe('nothing before a merge is a smoke check', () => {
  it('no step of ci.yml is named or runs one', () => {
    const steps = Object.values(jobsOf('ci.yml')).flatMap(
      ({ steps = [] }) => steps,
    );
    const smokes = steps.filter(({ name = '', run = '' }) =>
      /smoke/i.test(`${name}\n${run}`),
    );
    expect(searched(smokes, { of: steps, what: "ci.yml's steps" })).toEqual([]);
  });

  it.each(['tests/e2e', 'tests/dev', 'tests/prod', 'tests/functions'])(
    'no spec in %s, which a pull request runs, is called smoke',
    (folder) => {
      const files = readdirSync(folder);
      const smokes = files.filter((file) => /smoke/i.test(file));
      expect(searched(smokes, { of: files, what: folder })).toEqual([]);
    },
  );
});

describe('the smoke suite reads a deployed site, never a build of its own', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  const config = async (env: Record<string, string | undefined>) => {
    for (const name of [
      'SMOKE_ENVIRONMENT',
      'WEB_BASE_URL',
      'SMOKE_BROWSER_CHANNEL',
      'DEV_PASS',
    ])
      vi.stubEnv(name, env[name]);
    return (await import('../../playwright.smoke.config')).default;
  };

  it('asks the address it is given, once, with no server and no retry', async () => {
    const read = await config({
      SMOKE_ENVIRONMENT: 'test',
      WEB_BASE_URL: 'https://test.shyden.co.uk',
    });
    expect(read).toMatchObject({
      testDir: './tests/smoke',
      retries: 0,
      use: { baseURL: 'https://test.shyden.co.uk' },
    });
    expect(read.webServer).toBeUndefined();
    expect(read.projects ?? []).toHaveLength(1);
    expect(read.use?.storageState).toBeUndefined();
  });

  it('carries the DEV pass to dev alone', async () => {
    const read = await config({
      SMOKE_ENVIRONMENT: 'dev',
      WEB_BASE_URL: 'https://dev.shyden.co.uk',
      DEV_PASS: 'a-pass',
    });
    expect(read.use?.storageState).toMatchObject({
      cookies: [{ value: 'a-pass', domain: 'dev.shyden.co.uk', secure: true }],
    });
  });

  it.each([
    { SMOKE_ENVIRONMENT: 'staging', WEB_BASE_URL: 'https://shyden.co.uk' },
    { WEB_BASE_URL: 'https://shyden.co.uk' },
    { SMOKE_ENVIRONMENT: 'prod' },
  ])(
    'a run given %j is refused before any test, naming what is wrong',
    async (env) => {
      const read = await config(env);
      expect(read.globalSetup).toBe('./tests/smoke/target.ts');
      expect(() => smokeTarget(env)).toThrow(/SMOKE_ENVIRONMENT|WEB_BASE_URL/);
    },
  );

  it('names each environment it accepts', () => {
    expect(
      ['dev', 'test', 'prod'].map(
        (where) =>
          smokeTarget({
            SMOKE_ENVIRONMENT: where,
            WEB_BASE_URL: 'https://x.example',
          }).environment,
      ),
    ).toEqual(['dev', 'test', 'prod']);
  });
});
