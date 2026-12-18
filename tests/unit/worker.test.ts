import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The site's Worker (`src/worker.ts`, #1419 Phase 4; Shyden's ruling of
 * 2026-12-18: `@astrojs/cloudflare` with our own entry). It runs the gate on
 * every request and, behind it, sends the report endpoints and the dev passes
 * to their handlers and everything else to Astro's `handle()`, which serves
 * the prerendered pages. The
 * handlers are mocks here, so each call proves where a request went; what
 * each handler answers is its own unit's test.
 */

const handleReport = vi.fn(async () => new Response('report'));
const reportHealth = vi.fn(async () => new Response('health'));
const onGoRequest = vi.fn(async () => new Response('go'));
vi.mock('../../src/lib/report', () => ({ handleReport, reportHealth }));
vi.mock('../../src/lib/edge/dev-pass.js', () => ({ onGoRequest }));
const handle = vi.fn(async () => new Response('astro'));
vi.mock('@astrojs/cloudflare/handler', () => ({ handle }));

const { default: worker } = await import('../../src/worker.ts');

const env = () => ({ REPORTS: {} });
const ctx = {} as Parameters<typeof worker.fetch>[2];

beforeEach(() => {
  vi.clearAllMocks();
});

const get = (path: string, method = 'GET') =>
  worker.fetch(
    new Request(`https://shyden.co.uk${path}`, { method }),
    env(),
    ctx,
  );

describe('the Worker routes a request past the gate', () => {
  it('a report is handed to handleReport with the bindings', async () => {
    const response = await get('/api/report', 'POST');
    expect(await response.text()).toBe('report');
    expect(handleReport).toHaveBeenCalledTimes(1);
    const [request, bindings] = handleReport.mock.calls[0] as unknown as [
      Request,
      ReturnType<typeof env>,
    ];
    expect(request.method).toBe('POST');
    expect(bindings.REPORTS).toBeDefined();
    expect(handle).not.toHaveBeenCalled();
  });

  it('the health check is handed to reportHealth', async () => {
    expect(await (await get('/api/report/health')).text()).toBe('health');
    expect(reportHealth).toHaveBeenCalledTimes(1);
    expect(handleReport).not.toHaveBeenCalled();
  });

  it.each(['/go/shytalk', '/go/yawelo'])(
    '%s is handed to the dev pass',
    async (path) => {
      expect(await (await get(path)).text()).toBe('go');
      expect(onGoRequest).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['/', '/yeetalk-calculators/', '/_astro/app.css', '/go/other'])(
    '%s is handed to Astro, which serves the built pages',
    async (path) => {
      expect(await (await get(path)).text()).toBe('astro');
      expect(handle).toHaveBeenCalledTimes(1);
      expect(handleReport).not.toHaveBeenCalled();
      expect(onGoRequest).not.toHaveBeenCalled();
    },
  );

  it('the gate runs first: www answers its redirect and reaches nothing', async () => {
    const response = await worker.fetch(
      new Request('https://www.shyden.co.uk/api/report', { method: 'POST' }),
      env(),
      ctx,
    );
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe(
      'https://shyden.co.uk/api/report',
    );
    expect(handleReport).not.toHaveBeenCalled();
    expect(handle).not.toHaveBeenCalled();
  });

  it('a dev request without a pass reaches nothing', async () => {
    const response = await worker.fetch(
      new Request('https://dev.shyden.co.uk/api/report/health'),
      env(),
      ctx,
    );
    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(reportHealth).not.toHaveBeenCalled();
    expect(handle).not.toHaveBeenCalled();
  });
});
