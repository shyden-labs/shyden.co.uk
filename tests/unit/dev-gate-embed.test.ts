import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../functions/_middleware.js';
import {
  DEV_DOOR_HOST,
  EMBED_AUDIENCES,
} from '../../functions/_lib/dev-door.ts';
import { PASS_COOKIE, SIGNIN_ORIGIN } from '../../scripts/dev-pass/door.ts';
import { mintPass, type SigningKey } from '../../scripts/dev-pass/pass.ts';

/**
 * #1263 AC3: dev.shyden.co.uk's door is given the sign-in, so /support on dev
 * can swap the visitor's pass for an embed pass for ShyDesk's dev host, and
 * for no other audience. The sign-in is reached with fetch, stubbed here: a
 * unit test reaches no service.
 */

const SHYDESK_DEV = 'shydesk.shydesk-non-prod.workers.dev';
let key: SigningKey;
let testKeys: string;
const signin = vi.fn<(request: Request) => Promise<Response>>();

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey('Ed25519', true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  key = { kid: 'test-kid', privateKey: pair.privateKey };
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  testKeys = JSON.stringify({ 'test-kid': jwk.x ?? '' });
});

afterEach(() => {
  vi.unstubAllGlobals();
  signin.mockReset();
});

async function ask(audience: string) {
  signin.mockResolvedValue(
    new Response('{"pass":"embed-pass"}', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', signin);
  const pass = await mintPass(
    { aud: DEV_DOOR_HOST, sub: 'teacher@example.test', kind: 'browser' },
    key,
    Math.floor(Date.now() / 1000),
  );
  const next = vi.fn(async () => new Response('page'));
  const response = await onRequest({
    request: new Request(
      `https://${DEV_DOOR_HOST}/__devpass/embed?${new URLSearchParams({ for: audience }).toString()}`,
      {
        method: 'POST',
        headers: {
          origin: `https://${DEV_DOOR_HOST}`,
          cookie: `${PASS_COOKIE}=${pass}`,
        },
      },
    ),
    env: { DEV_PASS_KEYS: testKeys },
    next,
  });
  return { response, next };
}

describe("the dev door swaps a visitor's pass for an embed pass (#1263 AC3)", () => {
  it("names ShyDesk's dev host as the one embed audience", () => {
    expect(EMBED_AUDIENCES).toEqual([SHYDESK_DEV]);
  });

  it("asks the sign-in for ShyDesk's dev host and hands the page its embed pass", async () => {
    const { response, next } = await ask(SHYDESK_DEV);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('{"pass":"embed-pass"}');
    expect(signin).toHaveBeenCalledTimes(1);
    const request = signin.mock.calls[0]?.[0];
    expect(request?.url).toBe(`${SIGNIN_ORIGIN}/embed`);
    expect(request?.method).toBe('POST');
    expect(next).not.toHaveBeenCalled();
  });

  it('refuses any other audience with 403, without asking the sign-in', async () => {
    const { response, next } = await ask('dev-api.yaweloidle.com');
    expect(response.status).toBe(403);
    expect(await response.text()).toBe('');
    expect(signin).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});
