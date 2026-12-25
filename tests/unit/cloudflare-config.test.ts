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

  // Config lives in the environment (Twelve-Factor App, III. Config): each
  // mode tells its Worker which environment it is, so the gate never guesses
  // from a hostname. A hostname rule gated test.shyden.co.uk, which is public
  // by rule, and cannot tell a local production build from dev (#1419).
  it.each(Object.keys(EXPECTED))(
    'tells its Worker it is the %s environment',
    (mode) => {
      expect(cloudflareConfig(mode).env?.ENVIRONMENT).toEqual({
        type: 'text',
        value: mode,
      });
    },
  );

  // Our own entry in front of Astro's handler (Shyden, 2026-12-18): the
  // adapter keeps an `entrypoint` set here (its cloudflare-config.js:86).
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

  // A Worker is handed only the settings its config declares (miniflare's
  // `resolveLocalBindings`), and `cf deploy` refuses to deploy without a
  // declared secret. Undeclared, the report counter's secret would be missing
  // with nothing said until the first report was refused (#1419).
  it.each(Object.keys(EXPECTED))(
    'declares the report counter secret, its value kept out of the config (%s)',
    (mode) => {
      expect(cloudflareConfig(mode).env?.REPORT_COUNTER_SECRET).toEqual({
        type: 'secret',
      });
    },
  );

  it('declares a local suite setting only when the suite names it', () => {
    expect(Object.keys(cloudflareConfig('dev').env ?? {})).toEqual([
      'ENVIRONMENT',
      'REPORTS',
      'REPORT_COUNTER_SECRET',
    ]);
    const env = cloudflareConfig('dev', 'DEV_PASS_KEYS,REPORT_LIMITS').env;
    expect(env?.DEV_PASS_KEYS).toEqual({ type: 'secret' });
    expect(env?.REPORT_LIMITS).toEqual({ type: 'secret' });
  });

  it('refuses a local suite setting outside dev, so no deploy can be loosened', () => {
    expect(() => cloudflareConfig('production', 'DEV_PASS_KEYS')).toThrow(
      /production.*DEV_PASS_KEYS/,
    );
    expect(() => cloudflareConfig('test', 'DEV_PASS_KEYS')).toThrow(
      /test.*DEV_PASS_KEYS/,
    );
  });

  const own = { DATABASE_NAME: 'shyden-site-dev-t7', DATABASE_ID: 'own-id' };

  it("binds a preview to its own database, on dev's Worker", () => {
    const { name, env } = cloudflareConfig('dev', '', own);
    expect([name, env?.REPORTS]).toEqual([
      'shyden-site-dev',
      {
        ...cloudflareConfig('dev').env?.REPORTS,
        name: own.DATABASE_NAME,
        id: 'own-id',
      },
    ]);
  });

  it.each(['DATABASE_NAME', 'DATABASE_ID'])(
    "refuses a preview without %s, so it never writes to dev's reports",
    (missing) => {
      expect(() =>
        cloudflareConfig('dev', '', { ...own, [missing]: undefined }),
      ).toThrow(missing);
    },
  );

  it('refuses a preview of any mode but dev', () => {
    expect(() => cloudflareConfig('production', '', own)).toThrow(
      /production.*preview/,
    );
  });

  it('refuses a mode it does not know, naming it', () => {
    expect(() => cloudflareConfig('staging')).toThrow(/staging/);
  });
});
