import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import type { PlaywrightTestConfig } from '@playwright/test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ENGINES } from '../engines';

/**
 * A capture run (EVIDENCE_DIR set) records video and takes a screenshot after
 * a paint at each shot, which added 10.8 s to approved-copy's classroom-tool
 * journey on WebKit: 34.3 s against Playwright's 30 s, while the same journey
 * without the capture took 18-23 s (#1493, measured from CI run 51987231561).
 * Shyden chose a longer limit for the capture runs alone (#1493, option d), so
 * an ordinary e2e run keeps Playwright's 30 s. Read from the projects
 * Playwright itself resolves, as `group-tags-configs.test.ts` reads them.
 */
type Resolved = { name: string; timeout: number };
const requireCjs = createRequire(import.meta.url);
const { FullConfigInternal } = requireCjs('playwright/lib/common') as {
  FullConfigInternal: new (
    location: { resolvedConfigFile: string; configDir: string },
    userConfig: PlaywrightTestConfig,
    cliOverrides: Record<string, never>,
    metadata: undefined,
  ) => { projects: Array<{ project: Resolved }> };
};

const engineTimeouts = async (): Promise<Record<string, number>> => {
  vi.resetModules();
  const config = (await import('../../playwright.config')).default;
  const resolvedConfigFile = resolve('playwright.config.ts');
  const projects = new FullConfigInternal(
    { resolvedConfigFile, configDir: dirname(resolvedConfigFile) },
    config,
    {},
    undefined,
  ).projects.map(({ project }) => project);
  return Object.fromEntries(
    ENGINES.map(({ name }) => [
      name,
      projects.find((project) => project.name === name)?.timeout ?? -1,
    ]),
  );
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('a capture run has a longer limit, an ordinary run keeps 30 s (#1493)', () => {
  it('every engine keeps Playwright’s 30 s when nothing is captured', async () => {
    vi.stubEnv('EVIDENCE_DIR', undefined);

    expect(await engineTimeouts()).toEqual({
      chromium: 30_000,
      firefox: 30_000,
      webkit: 30_000,
    });
  });

  it('every engine has 50 s in a capture run', async () => {
    vi.stubEnv('EVIDENCE_DIR', resolve('capture-timeout-evidence'));

    expect(await engineTimeouts()).toEqual({
      chromium: 50_000,
      firefox: 50_000,
      webkit: 50_000,
    });
  });
});
