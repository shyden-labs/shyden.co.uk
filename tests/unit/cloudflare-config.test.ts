import { describe, expect, it } from 'vitest';
import { cloudflareConfig } from '../../cloudflare.config';

/**
 * The Worker each environment runs (#1419 Phase 4; plan
 * docs/superpowers/plans/2026-12-17-1419-adopt-template-ci.md).
 *
 * The database ids were read from the Cloudflare dashboard on 2026-12-18
 * (Shyden approved the read): `shyden-reports` is the production account's
 * only D1, and `shyden-reports-test` and `shyden-reports-dev` sit in the
 * non-prod account. Each id is written here as the expectation, so a config
 * that swaps two environments' databases fails by name.
 */
const EXPECTED = {
  dev: {
    worker: 'shyden-site-dev',
    database: 'shyden-reports-dev',
    id: 'a39e3310-fb92-4147-8239-71feb613ab18',
  },
  test: {
    worker: 'shyden-site-test',
    database: 'shyden-reports-test',
    id: '849af3e8-cb5d-4ea0-ba1e-1b9c6c87dfbe',
  },
  production: {
    worker: 'shyden-site',
    database: 'shyden-reports',
    id: '7173b328-44fc-4fee-930a-846e784e12d5',
  },
} as const;

describe('the Worker config of each environment', () => {
  it.each(Object.entries(EXPECTED))('%s names its own Worker', (mode, want) => {
    expect(cloudflareConfig(mode).name).toBe(want.worker);
  });

  it.each(Object.entries(EXPECTED))(
    'each mode binds REPORTS to its own database id (%s)',
    (mode, want) => {
      expect(cloudflareConfig(mode).env?.REPORTS).toEqual({
        type: 'd1',
        name: want.database,
        id: want.id,
      });
    },
  );

  it('production sets workersDev false, and the others keep it for the front door', () => {
    expect(cloudflareConfig('production').workersDev).toBe(false);
    expect(cloudflareConfig('test').workersDev).toBe(true);
    expect(cloudflareConfig('dev').workersDev).toBe(true);
  });

  it('only dev sets previewUrls true', () => {
    expect(cloudflareConfig('dev').previewUrls).toBe(true);
    expect(cloudflareConfig('test').previewUrls).toBe(false);
    expect(cloudflareConfig('production').previewUrls).toBe(false);
  });

  // A plain Worker in front of the static build (Shyden, 2026-12-18): cf
  // runs `src/worker.ts`, which hands what it does not answer to ASSETS.
  it.each(Object.keys(EXPECTED))(
    'runs src/worker.ts as its entry (%s)',
    (mode) => {
      expect(cloudflareConfig(mode).entrypoint).toBe('./src/worker.ts');
    },
  );

  // Pages ran `_middleware.js` on every request, assets included, and that
  // is what kept the www redirect and production's private API docs check
  // (`/api/docs/private`, a static page) in front of the files. Workers
  // serve a matching asset before any code unless told otherwise, so every
  // mode runs the Worker first: the same per-request cost as Pages today.
  it.each(Object.keys(EXPECTED))(
    'runs the Worker before static assets, so its checks guard every file (%s)',
    (mode) => {
      expect(cloudflareConfig(mode).assets?.runWorkerFirst).toBe(true);
    },
  );

  it('refuses a mode it does not know, naming it', () => {
    expect(() => cloudflareConfig('staging')).toThrow(/staging/);
  });
});
