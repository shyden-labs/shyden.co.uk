import { describe, expect, it } from 'vitest';
import oldYaweloHosts from '../../workers/old-yawelo-hosts/cloudflare.config';
import devSignin from '../../workers/dev-signin/cloudflare.config';
import devSigninDoor from '../../workers/dev-signin-door/cloudflare.config';

/**
 * The three helper Workers move to `cf` (#1419 Phase 4 Step 4;
 * global rule 2026-12-17). Each `cloudflare.config.ts` keeps exactly what its
 * former config file deployed (read 2026-12-19): the account, name, entry,
 * runtime date, addresses and bindings. A route or domain lost here would
 * take a live address offline on the next deploy.
 */

type Config = {
  accountId?: string;
  worker?: {
    name?: string;
    entrypoint?: unknown;
    compatibilityDate?: string;
    workersDev?: boolean;
    previewUrls?: boolean;
    domains?: unknown[];
    triggers?: unknown[];
    env?: Record<string, unknown>;
  };
};

const resolved = (config: unknown): Config =>
  (typeof config === 'function'
    ? (config as (ctx: object) => Config)({})
    : config) as Config;

const PROD_ACCOUNT = '9315582c39b627dca58dfa83602db385';
const NONPROD_ACCOUNT = 'ed8dcf3e1ce9159757f7492bc2d4930d';

describe('the old Yawelo Idle hosts Worker keeps its four addresses', () => {
  const config = resolved(oldYaweloHosts);

  it("is the production account's shyden-old-yawelo-hosts, on its runtime date", () => {
    expect(config.accountId).toBe(PROD_ACCOUNT);
    expect(config.worker?.name).toBe('shyden-old-yawelo-hosts');
    expect(config.worker?.entrypoint).toBe('./index.js');
    expect(config.worker?.compatibilityDate).toBe('2026-11-01');
    expect(config.worker?.workersDev).toBe(false);
    expect(config.worker?.previewUrls).toBe(false);
  });

  it('serves the old game host as a custom domain and the three dev hosts as routes', () => {
    expect(config.worker?.domains).toEqual(['yawelo-idle.shyden.co.uk']);
    expect(config.worker?.triggers).toEqual(
      [
        'dev.yawelo-idle.shyden.co.uk/*',
        'dev-api.yawelo-idle.shyden.co.uk/*',
        'dev-holding.yawelo-idle.shyden.co.uk/*',
      ].map(
        (pattern) =>
          expect.objectContaining({ pattern, zone: 'shyden.co.uk' }) as unknown,
      ),
    );
  });
});

describe('the DEV sign-in Worker keeps its account, store and settings', () => {
  const config = resolved(devSignin);

  it("is the non-prod account's shyden-dev-signin, on workers.dev", () => {
    expect(config.accountId).toBe(NONPROD_ACCOUNT);
    expect(config.worker?.name).toBe('shyden-dev-signin');
    expect(config.worker?.entrypoint).toBe('./index.ts');
    expect(config.worker?.compatibilityDate).toBe('2026-11-01');
    expect(config.worker?.workersDev).toBe(true);
    expect(config.worker?.previewUrls).toBe(false);
  });

  it('binds its codes store, its three settings and its two secrets', () => {
    const env = config.worker?.env ?? {};
    expect(Object.keys(env).sort()).toEqual([
      'ACCESS_AUD',
      'ACCESS_TEAM_DOMAIN',
      'CODES',
      'DEV_PASS_KID',
      'DEV_PASS_PRIVATE_JWK',
      'DOOR_SECRET',
    ]);
    expect(env.CODES).toEqual(
      expect.objectContaining({
        id: 'fdbdaa524e9a44d98ecc437921fcd77c',
      }) as unknown,
    );
    expect(env.DEV_PASS_PRIVATE_JWK).toEqual(
      expect.objectContaining({ type: 'secret' }) as unknown,
    );
    expect(env.DOOR_SECRET).toEqual(
      expect.objectContaining({ type: 'secret' }) as unknown,
    );
  });
});

describe('the DEV sign-in door keeps its address in the production zone', () => {
  const config = resolved(devSigninDoor);

  it("is the production account's shyden-dev-signin-door at dev-signin.shyden.co.uk", () => {
    expect(config.accountId).toBe(PROD_ACCOUNT);
    expect(config.worker?.name).toBe('shyden-dev-signin-door');
    expect(config.worker?.entrypoint).toBe('./index.ts');
    expect(config.worker?.compatibilityDate).toBe('2026-11-01');
    expect(config.worker?.workersDev).toBe(false);
    expect(config.worker?.previewUrls).toBe(false);
    expect(config.worker?.domains).toEqual(['dev-signin.shyden.co.uk']);
  });

  it('points at the sign-in Worker and requires the shared door secret', () => {
    const env = config.worker?.env ?? {};
    expect(Object.keys(env).sort()).toEqual(['DOOR_SECRET', 'SIGNIN_URL']);
    expect(env.DOOR_SECRET).toEqual(
      expect.objectContaining({ type: 'secret' }) as unknown,
    );
  });
});
