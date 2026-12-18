import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The site's Worker (`src/worker.ts`, #1419 Phase 4; Shyden's ruling of
 * 2026-12-18: `@astrojs/cloudflare` with our own entry). It runs the gate on
 * every request and hands everything past it to Astro's `handle()`, which
 * serves the prerendered pages and the on-demand endpoints (the report
 * endpoints and the dev passes, `edge-endpoints.test.ts`). `handle` is a mock
 * here, so each call proves where a request went.
 */

// Production's private paths (the health check) need an Access sign-in,
// proven in access.test.ts; here it is signed, so the route is what is seen.
vi.mock('../../src/lib/edge/access.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/lib/edge/access.js')>()),
  accessOk: vi.fn(() => Promise.resolve(true)),
}));
const handle = vi.fn(() => Promise.resolve(new Response('astro')));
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

describe('the Worker hands a request past the gate to Astro', () => {
  it.each([
    ['/', 'GET'],
    ['/yeetalk-calculators/', 'GET'],
    ['/_astro/app.css', 'GET'],
    ['/api/report', 'POST'],
    ['/api/report/health', 'GET'],
    ['/go/yawelo', 'GET'],
  ])(
    '%s (%s) goes to handle() with the request, bindings and context',
    async (path, method) => {
      expect(await (await get(path, method)).text()).toBe('astro');
      expect(handle).toHaveBeenCalledTimes(1);
      const [request, bindings, context] = handle.mock.calls[0] as unknown as [
        Request,
        ReturnType<typeof env>,
        typeof ctx,
      ];
      expect(new URL(request.url).pathname).toBe(path);
      expect(request.method).toBe(method);
      expect(bindings.REPORTS).toBeDefined();
      expect(context).toBe(ctx);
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
    expect(handle).not.toHaveBeenCalled();
  });

  it('a dev request without a pass reaches nothing', async () => {
    const response = await worker.fetch(
      new Request('https://dev.shyden.co.uk/api/report/health'),
      env(),
      ctx,
    );
    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(handle).not.toHaveBeenCalled();
  });
});
