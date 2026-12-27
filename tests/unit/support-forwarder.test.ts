// The support.shyden.co.uk forwarder (#1265): it passes ShyDesk's public paths
// through unchanged to ShyDesk, with the visitor's address and the forwarder's
// secret, and nothing else. The forward is a stub: no test reaches Cloudflare.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLIENT_IP_HEADER,
  SECRET_HEADER,
  forwardToShyDesk,
  type ForwarderEnv,
} from '../../workers/support-forwarder/forward.ts';

const env: ForwarderEnv = {
  SHYDESK_URL: 'https://shydesk.example.workers.dev',
  FORWARDER_SECRET: 'forwarder-secret',
};
const HOST = 'https://support.shyden.co.uk';

const answering = (response = new Response('ok')) =>
  vi.fn((_: Request) => Promise.resolve(response));
const sentBy = (forward: ReturnType<typeof answering>): Request => {
  const sent = forward.mock.calls[0]?.[0];
  if (!sent) throw new Error('nothing was forwarded');
  return sent;
};

afterEach(() => vi.restoreAllMocks());

describe('only ShyDesk public paths are forwarded', () => {
  it.each([
    '/embed.js',
    '/health',
    '/support-api/config?product=shyden-co-uk',
    '/support-api/uploads/abc/parts/1',
    '/api/v1/tickets/7',
  ])('%s reaches ShyDesk, path and query unchanged', async (path) => {
    const forward = answering();
    await forwardToShyDesk(new Request(`${HOST}${path}`), env, forward);
    expect(sentBy(forward).url).toBe(`${env.SHYDESK_URL}${path}`);
  });

  it.each([
    '/',
    '/desk',
    '/desk/tickets',
    '/admin',
    '/api/docs',
    '/api/v2/tickets',
    '/support-api',
    '/support-api/',
    '/api/v1/',
    '/embed.js.map',
    '/support-api/../desk',
    '/support-api/%2E%2E/desk',
    '/support-api/..%2Fdesk',
    '/support-api%2F..%2Fdesk',
    '/support-api/x%5C..%5Cdesk',
    '//desk',
    '/support-api//desk',
    '//evil.example/support-api/x',
  ])('%s gets the forwarder’s 404 and never reaches ShyDesk', async (path) => {
    const forward = answering();
    const response = await forwardToShyDesk(
      new Request(`${HOST}${path}`),
      env,
      forward,
    );
    expect([response.status, forward.mock.calls.length]).toEqual([404, 0]);
  });
});

describe('a forwarded request is ShyDesk’s to read unchanged', () => {
  it('keeps the method, query and headers, and never follows a redirect', async () => {
    const forward = answering();
    await forwardToShyDesk(
      new Request(`${HOST}/support-api/uploads/abc/parts/2?try=1`, {
        method: 'PUT',
        headers: {
          'content-type': 'application/octet-stream',
          'content-length': '3',
          authorization: 'Bearer token',
          origin: 'https://shyden.co.uk',
          'shydesk-appeal': 'appeal-token',
        },
        body: 'abc',
      }),
      env,
      forward,
    );
    const sent = sentBy(forward);
    expect({
      method: sent.method,
      url: sent.url,
      redirect: sent.redirect,
      type: sent.headers.get('content-type'),
      length: sent.headers.get('content-length'),
      authorization: sent.headers.get('authorization'),
      origin: sent.headers.get('origin'),
      appeal: sent.headers.get('shydesk-appeal'),
    }).toEqual({
      method: 'PUT',
      url: `${env.SHYDESK_URL}/support-api/uploads/abc/parts/2?try=1`,
      redirect: 'manual',
      type: 'application/octet-stream',
      length: '3',
      authorization: 'Bearer token',
      origin: 'https://shyden.co.uk',
      appeal: 'appeal-token',
    });
  });

  it.each([
    ['an 8 MiB upload part', 8 * 1024 * 1024],
    ['a 1 MiB thumbnail', 1024 * 1024],
  ])('streams %s through without reading it', async (_, size) => {
    const forward = answering();
    const request = new Request(`${HOST}/support-api/uploads/abc/parts/1`, {
      method: 'PUT',
      body: new Uint8Array(size).fill(7),
    });
    const read = ['arrayBuffer', 'text', 'blob', 'formData', 'json', 'bytes']
      .filter((method) => method in request)
      .map((method) => vi.spyOn(request, method as 'text'));
    await forwardToShyDesk(request, env, forward);
    expect(read.filter((spy) => spy.mock.calls.length > 0)).toEqual([]);
    const sent = sentBy(forward);
    expect(sent.body).toBeInstanceOf(ReadableStream);
    expect((await sent.arrayBuffer()).byteLength).toBe(size);
  });

  it('returns ShyDesk’s answer as it came, a preflight’s 204 and CORS headers included', async () => {
    const answer = new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': 'https://shyden.co.uk',
        vary: 'Origin',
      },
    });
    const response = await forwardToShyDesk(
      new Request(`${HOST}/support-api/config`, {
        method: 'OPTIONS',
        headers: {
          origin: 'https://shyden.co.uk',
          'access-control-request-method': 'GET',
        },
      }),
      env,
      answering(answer),
    );
    expect(response).toBe(answer);
  });

  it('passes a redirect back to the visitor rather than following it', async () => {
    const answer = new Response(null, {
      status: 302,
      headers: { location: '/support-api/next' },
    });
    const response = await forwardToShyDesk(
      new Request(`${HOST}/support-api/config`),
      env,
      answering(answer),
    );
    expect([response.status, response.headers.get('location')]).toEqual([
      302,
      '/support-api/next',
    ]);
  });

  it('forwards a WebSocket upgrade like any other request (ShyDesk uses none)', async () => {
    const forward = answering();
    await forwardToShyDesk(
      new Request(`${HOST}/support-api/live`, {
        headers: { upgrade: 'websocket', connection: 'Upgrade' },
      }),
      env,
      forward,
    );
    expect(sentBy(forward).headers.get('upgrade')).toBe('websocket');
  });
});

describe('ShyDesk learns who is asking, and from where', () => {
  it('sends the visitor’s address and the secret, replacing any copy a visitor sent', async () => {
    const forward = answering();
    await forwardToShyDesk(
      new Request(`${HOST}/support-api/config`, {
        headers: {
          'cf-connecting-ip': '203.0.113.9',
          [CLIENT_IP_HEADER]: '198.51.100.1',
          [SECRET_HEADER]: 'guess',
        },
      }),
      env,
      forward,
    );
    const sent = sentBy(forward);
    expect([
      sent.headers.get(CLIENT_IP_HEADER),
      sent.headers.get(SECRET_HEADER),
    ]).toEqual(['203.0.113.9', 'forwarder-secret']);
  });

  it('sends no visitor address when Cloudflare gave none, never a forged one', async () => {
    const forward = answering();
    await forwardToShyDesk(
      new Request(`${HOST}/health`, {
        headers: { [CLIENT_IP_HEADER]: '198.51.100.1' },
      }),
      env,
      forward,
    );
    expect(sentBy(forward).headers.has(CLIENT_IP_HEADER)).toBe(false);
  });

  it('refuses to forward without its secret, naming why', async () => {
    const forward = answering();
    const response = await forwardToShyDesk(
      new Request(`${HOST}/health`),
      { ...env, FORWARDER_SECRET: '' },
      forward,
    );
    expect([
      response.status,
      await response.text(),
      forward.mock.calls.length,
    ]).toEqual([503, 'The support forwarder has no secret set.', 0]);
  });

  it('never shows the secret in its answer', async () => {
    const response = await forwardToShyDesk(
      new Request(`${HOST}/health`),
      env,
      answering(new Response('fine', { headers: { 'x-a': 'b' } })),
    );
    const shown = `${[...response.headers].join()} ${await response.text()}`;
    expect(shown).not.toContain(env.FORWARDER_SECRET);
  });
});

describe('the forwarder logs one line a request, with no body and no secret', () => {
  it('logs the method, path, status and time of an upload, and nothing it carried', async () => {
    const lines: string[] = [];
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const)
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        lines.push(args.map(String).join(' '));
      });
    const body = 'PRIVATE-PHOTO-BYTES'.repeat(1000);
    await forwardToShyDesk(
      new Request(`${HOST}/support-api/uploads/abc/parts/1?token=t0ken`, {
        method: 'PUT',
        body,
      }),
      env,
      answering(new Response(null, { status: 201 })),
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(
      /^PUT \/support-api\/uploads\/abc\/parts\/1 201 \d+ ms$/,
    );
    const all = lines.join('\n');
    for (const secret of ['PRIVATE-PHOTO-BYTES', 'forwarder-secret', 't0ken'])
      expect(all).not.toContain(secret);
  });
});
