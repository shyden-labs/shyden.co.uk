import { test, expect } from '@playwright/test';
import { expectNotFoundServed } from '../not-found-served';
import { PRODUCTS } from '../product-links';
import { smokeTarget } from './target';

/**
 * A few fast checks that the site just deployed is healthy (#1374), run right
 * after each deploy of dev, TEST and production. The fuller live checks
 * (`tests/dev`, `tests/prod`) run after it.
 */
const { environment } = smokeTarget();

/** The pages a visitor most needs, each answering with a real page. */
const KEY_PAGES = [
  '/',
  '/classroom-groups',
  '/yeetalk-calculators',
  '/support',
  '/privacy',
];

for (const path of KEY_PAGES)
  test(`${path} answers 200 with a real page`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status(), `${path} HTTP status`).toBe(200);
    // A Cloudflare error page or an empty build is a 200 too.
    expect((await response.text()).length, `${path} bytes`).toBeGreaterThan(
      2000,
    );
  });

test('an unknown path answers 404 with the not-found page', async ({
  request,
}) => {
  await expectNotFoundServed(request);
});

// A partial deploy that dropped a bundle leaves a tool that looks right and
// does nothing.
for (const tool of ['/classroom-groups', '/yeetalk-calculators'])
  test(`${tool} serves every script it loads`, async ({ request }) => {
    const html = await (await request.get(tool)).text();
    const sources = [...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map(
      (match) => match[1] ?? '',
    );
    expect(sources.length, `${tool} loads no script`).toBeGreaterThan(0);
    for (const source of sources) {
      const response = await request.get(source);
      expect(response.status(), source).toBe(200);
      expect(response.headers()['content-type'], source).toMatch(/javascript/);
    }
  });

// Dev links the other products' dev sites; TEST and production, which share
// production's build, link their live sites.
for (const product of PRODUCTS)
  test(`the homepage links ${environment} ${product.name}`, async ({
    request,
  }) => {
    const [want, never] =
      environment === 'dev'
        ? [product.dev, product.prod]
        : [product.prod, product.dev];
    const html = await (await request.get('/')).text();
    expect(html).toContain(`https://${want}`);
    expect(html, `a link to ${never}`).not.toContain(`https://${never}/`);
  });

// The support form is ShyDesk's piece, which says how it is through
// `data-state` alone; it settles on `ready` or `failed`, and a smoke fails at
// once on `failed` (ShyDesk's docs/embedding.md, "Testing the piece").
test('the support form loads', async ({ page }) => {
  await page.goto('/support');
  const piece = page.locator('shydesk-support');
  await expect(piece).toHaveAttribute('data-state', /^(ready|failed)$/, {
    timeout: 20_000,
  });
  await expect(piece).toHaveAttribute('data-state', 'ready');
});
