import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NO_DEPLOYMENT,
  confirmServes,
  liveVersionOf,
} from '../../src/lib/worker-deployments';
import { workersApi } from '../../scripts/worker-deployments.mjs';

/**
 * A release that fails its live check falls back to the version that was
 * live before it (#748, moved from Pages to Workers in #1419). The live
 * version is the one the Worker's newest deployment sends all traffic to,
 * read before the deploy; the fall-back is one deployment of that version at
 * 100%, then one read confirming it is live again.
 */

const VERSION = '023e105f-2a42-4f8b-a1c1-73f6a2a30c0f';
const EARLIER = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const FAILED = 'f00dbabe-0000-4000-8000-000000000000';

const deployments = (
  ...versions: { version_id: unknown; percentage: number }[][]
) => ({
  success: true,
  result: {
    deployments: versions.map((each, i) => ({
      id: `dep-${i}`,
      strategy: 'percentage',
      versions: each,
    })),
  },
});
const serving = (id: unknown) =>
  deployments([{ version_id: id, percentage: 100 }]);

describe('liveVersionOf reads the version a Worker serves', () => {
  it('reads the version the newest deployment sends all traffic to', () => {
    expect(
      liveVersionOf(
        deployments(
          [{ version_id: VERSION, percentage: 100 }],
          [{ version_id: EARLIER, percentage: 100 }],
        ),
      ),
    ).toBe(VERSION);
  });

  it('answers none for a Worker with no deployment yet: its first deploy', () => {
    expect(liveVersionOf(deployments())).toBe(NO_DEPLOYMENT);
  });

  it('refuses a split deployment: no single version to fall back to', () => {
    expect(() =>
      liveVersionOf(
        deployments([
          { version_id: VERSION, percentage: 50 },
          { version_id: EARLIER, percentage: 50 },
        ]),
      ),
    ).toThrow('the live deployment splits traffic across 2 versions');
  });

  it('refuses an id that is not a version id, without echoing it', () => {
    expect(() => liveVersionOf(serving('../evil'))).toThrow(
      'the live version id is not a Workers version id',
    );
  });

  it('refuses an answer that is not a deployment list', () => {
    expect(() => liveVersionOf({ success: true, result: {} })).toThrow(
      'the answer is not a list of Worker deployments',
    );
  });
});

describe('confirmServes says whether the fall-back took', () => {
  it('passes when the Worker now serves the version asked for', () => {
    expect(() => confirmServes(serving(EARLIER), EARLIER)).not.toThrow();
  });

  it('fails naming both when the Worker serves another', () => {
    expect(() => confirmServes(serving(FAILED), EARLIER)).toThrow(
      `the Worker serves ${FAILED}, not ${EARLIER}`,
    );
  });
});

describe('workersApi makes one request per read, and two for a fall-back', () => {
  const calls: {
    method: string;
    url: string;
    auth: string | null;
    body: unknown;
  }[] = [];
  const answers: { status: number; body: unknown }[] = [];
  const stub = () =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({
          method: init.method ?? 'GET',
          url,
          auth: new Headers(init.headers).get('authorization'),
          body:
            init.body === undefined ? undefined : JSON.parse(String(init.body)),
        });
        const next = answers.shift() ?? { status: 500, body: {} };
        return new Response(JSON.stringify(next.body), { status: next.status });
      }),
    );
  const ok = (body: unknown) => answers.push({ status: 200, body });
  const api = () =>
    workersApi({
      base: 'https://cf.test/client/v4',
      account: 'acct',
      token: 'tok',
      timeoutMs: 1000,
    });
  const DEPLOYMENTS =
    'https://cf.test/client/v4/accounts/acct/workers/scripts/shyden-site/deployments';

  afterEach(() => {
    vi.unstubAllGlobals();
    calls.length = 0;
    answers.length = 0;
  });

  it('live reads the deployments once and answers the live version', async () => {
    stub();
    ok(serving(VERSION));
    expect(await api().live('shyden-site')).toBe(VERSION);
    expect(calls).toEqual([
      { method: 'GET', url: DEPLOYMENTS, auth: 'Bearer tok', body: undefined },
    ]);
  });

  it('live answers none when Cloudflare has no such Worker yet', async () => {
    stub();
    answers.push({
      status: 404,
      body: {
        success: false,
        errors: [{ code: 10007, message: 'This Worker does not exist' }],
      },
    });
    expect(await api().live('shyden-site')).toBe(NO_DEPLOYMENT);
  });

  it('live fails on any other refusal, naming the status', async () => {
    stub();
    answers.push({
      status: 404,
      body: { success: false, errors: [{ code: 7003, message: 'no route' }] },
    });
    await expect(api().live('shyden-site')).rejects.toThrow(
      'Cloudflare answered HTTP 404',
    );
  });

  it('restore deploys the version at 100% once, then reads once to confirm', async () => {
    stub();
    ok({ success: true, result: { id: 'dep-new' } });
    ok(serving(EARLIER));
    await api().restore('shyden-site', EARLIER);
    expect(calls).toEqual([
      {
        method: 'POST',
        url: DEPLOYMENTS,
        auth: 'Bearer tok',
        body: {
          strategy: 'percentage',
          versions: [{ version_id: EARLIER, percentage: 100 }],
        },
      },
      { method: 'GET', url: DEPLOYMENTS, auth: 'Bearer tok', body: undefined },
    ]);
  });

  it('restore fails when the Worker still serves the failed release', async () => {
    stub();
    ok({ success: true, result: { id: 'dep-new' } });
    ok(serving(FAILED));
    await expect(api().restore('shyden-site', EARLIER)).rejects.toThrow(
      `the Worker serves ${FAILED}, not ${EARLIER}`,
    );
  });

  it('restore of none refuses before any request: there was nothing live before', async () => {
    stub();
    await expect(api().restore('shyden-site', NO_DEPLOYMENT)).rejects.toThrow(
      'the Worker had no deployment before this one, so there is nothing to fall back to',
    );
    expect(calls).toEqual([]);
  });

  it('restore refuses an id that is not a version id, before any request', async () => {
    stub();
    await expect(api().restore('shyden-site', '../x')).rejects.toThrow(
      'the version to restore is not a Workers version id',
    );
    expect(calls).toEqual([]);
  });

  it('refuses a Worker name outside its shape, before any request', async () => {
    stub();
    await expect(api().live('../other')).rejects.toThrow(
      'the Worker name is not a Workers script name',
    );
    expect(calls).toEqual([]);
  });
});
