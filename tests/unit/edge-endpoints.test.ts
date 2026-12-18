import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The site's on-demand endpoints (#1419): the only routes Astro renders at
 * request time, which is also what makes the adapter build a Worker at all
 * (a fully prerendered site is built as assets only). Each one is plumbing:
 * it hands the request and the Worker's bindings (`cloudflare:workers`) to
 * the handler whose own unit tests say what it answers. The handlers are
 * mocks here, so each call proves where a request went.
 */

const bindings = { REPORTS: { name: 'reports' } };
vi.mock('cloudflare:workers', () => ({ env: bindings }));
const handleReport = vi.fn(() => Promise.resolve(new Response('report')));
const reportHealth = vi.fn(() => Promise.resolve(new Response('health')));
vi.mock('../../src/lib/report', () => ({ handleReport, reportHealth }));
const onGoRequest = vi.fn(() => Promise.resolve(new Response('go')));
vi.mock('../../src/lib/edge/dev-pass.js', () => ({ onGoRequest }));

const report = await import('../../src/pages/api/report/index.ts');
const health = await import('../../src/pages/api/report/health.ts');
const yawelo = await import('../../src/pages/go/yawelo.ts');
const shytalk = await import('../../src/pages/go/shytalk.ts');

beforeEach(() => {
  vi.clearAllMocks();
});

const call = (
  endpoint: { ALL: (context: never) => Response | Promise<Response> },
  path: string,
  method = 'GET',
) =>
  endpoint.ALL({
    request: new Request(`https://shyden.co.uk${path}`, { method }),
  } as never);

describe('each endpoint renders on demand and hands over to its handler', () => {
  it.each([
    ['/api/report', report],
    ['/api/report/health', health],
    ['/go/yawelo', yawelo],
    ['/go/shytalk', shytalk],
  ])('%s is not prerendered', (_path, endpoint) => {
    expect(endpoint.prerender).toBe(false);
  });

  it('/api/report hands every method to handleReport, with the bindings', async () => {
    expect(await (await call(report, '/api/report', 'POST')).text()).toBe(
      'report',
    );
    const [request, env] = handleReport.mock.calls[0] as unknown as [
      Request,
      typeof bindings,
    ];
    expect(request.method).toBe('POST');
    expect(env).toBe(bindings);
  });

  it('/api/report/health hands over to reportHealth, with the bindings', async () => {
    expect(await (await call(health, '/api/report/health')).text()).toBe(
      'health',
    );
    const [, env] = reportHealth.mock.calls[0] as unknown as [
      Request,
      typeof bindings,
    ];
    expect(env).toBe(bindings);
    expect(handleReport).not.toHaveBeenCalled();
  });

  it.each([
    ['/go/yawelo', yawelo],
    ['/go/shytalk', shytalk],
  ])(
    '%s hands over to the dev pass, with the bindings',
    async (path, endpoint) => {
      expect(await (await call(endpoint, path)).text()).toBe('go');
      const [context] = onGoRequest.mock.calls[0] as unknown as [
        { request: Request; env: typeof bindings },
      ];
      expect(new URL(context.request.url).pathname).toBe(path);
      expect(context.env).toBe(bindings);
    },
  );
});
