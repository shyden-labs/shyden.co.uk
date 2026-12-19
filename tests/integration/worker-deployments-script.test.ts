import { itemAt } from '../../src/lib/item-at.ts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';

/**
 * `scripts/worker-deployments.mjs` as the deploy and fall-back jobs run it
 * (#748, moved from Pages to Workers in #1419), against a stand-in Cloudflare
 * API: what it asks, what it prints, how it exits.
 */

const SCRIPT = join(process.cwd(), 'scripts/worker-deployments.mjs');
const ACCOUNT = '0123456789abcdef0123456789abcdef';
const DEPLOYMENTS = `/accounts/${ACCOUNT}/workers/scripts/shyden-site/deployments`;
const LIVE = '023e105f-2a42-4f8b-a1c1-73f6a2a30c0f';
const EARLIER = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
const FAILED = 'f00dbabe-0000-4000-8000-000000000000';

type Reply = { status: number; body: unknown };
const received: {
  method: string;
  url: string;
  auth: string;
  body: string;
}[] = [];
let routes: Record<string, Reply[]>;
let server: Server;
let api = '';

const serving = (id: string): Reply => ({
  status: 200,
  body: {
    success: true,
    result: {
      deployments: [
        {
          id: 'dep-1',
          strategy: 'percentage',
          versions: [{ version_id: id, percentage: 100 }],
        },
      ],
    },
  },
});

beforeAll(async () => {
  const answer = async (
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> => {
    const key = `${String(request.method)} ${String(request.url)}`;
    let body = '';
    for await (const chunk of request) body += (chunk as Buffer).toString();
    received.push({
      method: request.method ?? '',
      url: request.url ?? '',
      auth: request.headers.authorization ?? '',
      body,
    });
    const reply = routes[key]?.shift() ?? {
      status: 404,
      body: {
        success: false,
        errors: [{ code: 8000007, message: 'not found' }],
      },
    };
    response.writeHead(reply.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(reply.body));
  };
  server = createServer((request, response) => void answer(request, response));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(
  () =>
    new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => {
        resolve();
      });
    }),
);
beforeEach(() => {
  received.length = 0;
  routes = {};
});

const run = (
  args: string[],
  overrides: Record<string, string> = {},
): Promise<{ code: number | null; out: string }> =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, [SCRIPT, ...args], {
      env: {
        PATH: process.env.PATH,
        CLOUDFLARE_API_BASE: api,
        CLOUDFLARE_ACCOUNT_ID: ACCOUNT,
        CLOUDFLARE_API_TOKEN: 'cf-token',
        ...overrides,
      },
    });
    let out = '';
    child.stdout.on('data', (chunk: Buffer) => (out += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (out += chunk.toString()));
    child.on('close', (code) => {
      resolve({ code, out });
    });
  });

const asked = () => received.map(({ method, url }) => `${method} ${url}`);

describe('live: the version a Worker serves', () => {
  it('prints the live id alone, from one read with the token', async () => {
    routes[`GET ${DEPLOYMENTS}`] = [serving(LIVE)];
    const { code, out } = await run(['live', 'shyden-site']);
    expect(code, out).toBe(0);
    expect(out).toBe(`${LIVE}\n`);
    expect(asked()).toEqual([`GET ${DEPLOYMENTS}`]);
    expect(itemAt(received, 0).auth).toBe('Bearer cf-token');
  });

  it('prints none for a Worker Cloudflare does not have yet', async () => {
    routes[`GET ${DEPLOYMENTS}`] = [
      {
        status: 404,
        body: {
          success: false,
          errors: [{ code: 10007, message: 'This Worker does not exist' }],
        },
      },
    ];
    const { code, out } = await run(['live', 'shyden-site']);
    expect(code, out).toBe(0);
    expect(out).toBe('none\n');
  });

  it('a refused read exits 1 naming the status, and prints no id', async () => {
    routes[`GET ${DEPLOYMENTS}`] = [
      {
        status: 403,
        body: {
          success: false,
          errors: [{ code: 10000, message: 'Authentication error' }],
        },
      },
    ];
    const { code, out } = await run(['live', 'shyden-site']);
    expect(code).toBe(1);
    expect(out).toContain('Cloudflare answered HTTP 403');
  });
});

describe('previous: the version to roll back to (#406)', () => {
  it('prints the version deployed before the live one first was, from one read', async () => {
    const at = (id: string) => ({
      id: `dep-${id}`,
      strategy: 'percentage',
      versions: [{ version_id: id, percentage: 100 }],
    });
    routes[`GET ${DEPLOYMENTS}`] = [
      {
        status: 200,
        body: {
          success: true,
          result: {
            deployments: [at(LIVE), at(FAILED), at(LIVE), at(EARLIER)],
          },
        },
      },
    ];
    const { code, out } = await run(['previous', 'shyden-site']);
    expect(code, out).toBe(0);
    expect(out).toBe(`${EARLIER}\n`);
    expect(asked()).toEqual([`GET ${DEPLOYMENTS}`]);
  });

  it('exits 1 naming why when nothing was deployed before the live version', async () => {
    routes[`GET ${DEPLOYMENTS}`] = [serving(LIVE)];
    const { code, out } = await run(['previous', 'shyden-site']);
    expect(code).toBe(1);
    expect(out).toContain('no version was deployed before the live one');
  });
});

describe('restore: fall back to an earlier version', () => {
  it('deploys the version at 100% once, confirms with one read, and says so', async () => {
    routes[`POST ${DEPLOYMENTS}`] = [
      { status: 200, body: { success: true, result: { id: 'dep-2' } } },
    ];
    routes[`GET ${DEPLOYMENTS}`] = [serving(EARLIER)];
    const { code, out } = await run(['restore', 'shyden-site', EARLIER]);
    expect(code, out).toBe(0);
    expect(asked()).toEqual([`POST ${DEPLOYMENTS}`, `GET ${DEPLOYMENTS}`]);
    expect(JSON.parse(itemAt(received, 0).body)).toEqual({
      strategy: 'percentage',
      versions: [{ version_id: EARLIER, percentage: 100 }],
    });
    expect(out).toBe(`shyden-site serves ${EARLIER} again.\n`);
  });

  it('a Worker still serving the failed release exits 1, naming both', async () => {
    routes[`POST ${DEPLOYMENTS}`] = [
      { status: 200, body: { success: true, result: { id: 'dep-2' } } },
    ];
    routes[`GET ${DEPLOYMENTS}`] = [serving(FAILED)];
    const { code, out } = await run(['restore', 'shyden-site', EARLIER]);
    expect(code).toBe(1);
    expect(out).toContain(`the Worker serves ${FAILED}, not ${EARLIER}`);
  });

  it('restoring none exits 1 before any request, naming why', async () => {
    const { code, out } = await run(['restore', 'shyden-site', 'none']);
    expect(code).toBe(1);
    expect(asked()).toEqual([]);
    expect(out).toContain('nothing to fall back to');
  });

  it('a refused deployment exits 1 without the confirming read', async () => {
    routes[`POST ${DEPLOYMENTS}`] = [
      { status: 409, body: { success: false, errors: [] } },
    ];
    const { code, out } = await run(['restore', 'shyden-site', EARLIER]);
    expect(code).toBe(1);
    expect(asked()).toEqual([`POST ${DEPLOYMENTS}`]);
    expect(out).toContain('Cloudflare answered HTTP 409');
  });
});

describe('what the script is given', () => {
  it('a missing token stops before any request', async () => {
    const { code, out } = await run(['live', 'shyden-site'], {
      CLOUDFLARE_API_TOKEN: '',
    });
    expect(code).toBe(1);
    expect(asked()).toEqual([]);
    expect(out).toContain('CLOUDFLARE_API_TOKEN is not set');
  });

  it('a wrong command is refused with the usage line and exit 2', async () => {
    const { code, out } = await run(['promote', 'shyden-site']);
    expect(code).toBe(2);
    expect(out).toContain('usage: node scripts/worker-deployments.mjs');
    expect(asked()).toEqual([]);
  });
});
