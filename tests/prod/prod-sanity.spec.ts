import { tapOn } from '../real-touch';
import { PRIVACY_EN, PRIVACY_ID } from '../../src/lib/legal/privacy';
import { localisePath } from '../../src/lib/i18n';
import { typeInto } from '../real-typing';
import { test, expect } from '@playwright/test';
import { makeGroups } from '../make-groups';
import { deployedRoutes } from '../site-pages';
import { expectDocsRendered } from '../api-docs-pages';
import { PRODUCTS, expectHomepageLinksAt } from '../product-links';
import { expectNoHorizontalScroll } from '../viewport';
import { expectTheSwitchPersists } from '../themes';
import { expectReportsBound } from '../report-health';
import { accessServiceHeaders } from '../access-service-token';
import { LEGACY_REDIRECTS, expectMovedTo } from '../legacy-redirect';
import { atViewport } from '../viewport-at';

/**
 * Every route the site serves, derived. #49.
 *
 * Both lists below were hand-written `/id/*` triples, and each carried a
 * comment saying a dropped locale would deploy green -- which is what happened
 * the moment #22 added zh, vi and th: nine routes, never requested here, while
 * the gate stayed green. Extending the list by hand is how it broke the first
 * time, so it is derived now and a sixth language is covered the day it joins
 * LOCALES. The PAGE axis stayed hand-written until #89 — three literals, so a
 * fourth page was smoked by curl in deploy-prod.yml and never rendered in a
 * browser here. Both axes are derived now.
 */
const ROUTES = deployedRoutes();

/**
 * Production, verified in a real browser before `prod-verified` is posted.
 *
 * Every check here is one the previous `curl` smoke could not make. curl proved
 * that bytes arrived with a 200 and that certain strings were among them. It
 * could not tell whether the stylesheet loaded, whether the calculators' script
 * ran, or whether the page fits the screen — and this repo has shipped, for a
 * whole release, a bug that only geometry could see.
 *
 * So the rule for this file: if `curl` could already prove it, it does not
 * belong here. Status codes and page inventory stay in the smoke; this suite
 * asserts things that require rendering.
 *
 * Deliberately does NOT assert homepage copy. The wording is being replaced,
 * and a release gate that fails because marketing text changed teaches everyone
 * to ignore it.
 */

test('the homepage renders, and its stylesheet actually applied', async ({
  page,
}) => {
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toBeVisible();

  // A deploy that drops or 404s the CSS still returns 200 with all its text
  // intact — curl cannot tell the difference. The rendered background can:
  // unstyled, it is the browser default (transparent/white).
  //
  // Read on the ROOT, where the ground is painted (`tokens.css`: `html {
  // background: var(--bg) }`). This read `document.body` until Aurora moved
  // the ground to `html`, after which `body` is transparent on every CORRECT
  // deploy and the test failed on a page whose stylesheet had applied (#338).
  const background = await page.evaluate(
    () => getComputedStyle(document.documentElement).backgroundColor,
  );
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
  expect(background).not.toBe('');
});

test('the Glory Points calculator computes, not just loads', async ({
  page,
}) => {
  await page.goto('/yeetalk-calculators');
  await expect(page.locator('#glory-input')).toBeVisible();

  // The script is what makes this a calculator rather than a form. If the
  // bundle 404s after a partial deploy, the page still serves 200 and still
  // contains every label — and this is where that shows.
  await typeInto(page.locator('#glory-input'), '1000');
  await tapOn(page.locator('#glory-submit'));

  // The handler fills exactly one of the two boxes. Wait for its answer,
  // whichever it is, so the no-error invariant below runs even when the
  // calculation fails — asserted after the result instead, a failed
  // calculation would stop the test on the result and never name the error.
  await expect(
    page.locator('#glory-result:not(:empty), #glory-error:not(:empty)'),
  ).toHaveCount(1);

  // "No error shown" is an EMPTY error box, not a hidden one. `.error` keeps a
  // `min-height` so the line is reserved and the layout does not jump when an
  // error arrives, so the empty box is visible by design and `toBeHidden()`
  // failed on every correct calculation (#338). A box holding text is an error
  // shown; an empty one is not, whatever space it takes.
  await expect(
    page.locator('#glory-error'),
    'a valid amount must show no error',
  ).toHaveText('');
  await expect(page.locator('#glory-result')).toBeVisible();
  await expect(page.locator('#glory-result')).not.toBeEmpty();
});

test('the Classroom Group Creator forms groups', async ({ page }) => {
  await page.goto('/classroom-groups');
  await expect(page.locator('#cg-form')).toBeVisible();

  await makeGroups(page, '8', '4');

  await expect(page.locator('#cg-results .student')).toHaveCount(8);
});

// Geometry, which no text assertion can reach. `#cg-io-toggle`'s intrinsic
// minimum once propagated up a grid whose items default to `min-width: auto`
// and pinned a track wide enough to force 74px of horizontal scroll at 320px —
// while every text-based test stayed green.
//
// 320px because that is the narrowest viewport the working agreement supports.
test.describe('no page scrolls sideways at 320px', () => {
  for (const { path } of ROUTES) {
    test(`${path} fits a 320px viewport`, async ({ page }) => {
      await atViewport(page, { width: 320, height: 720 });
      await page.goto(path);
      await expectNoHorizontalScroll(page, path);
    });
  }
});

// The original note here said a heading assertion must not be able to redden
// a release gate, because the COPY is changing and a hand-written table of
// headings would drift from it. That concern is answered rather than
// overridden: the expectation comes from the SAME catalogue the page renders
// from, so a copy change updates both in one commit and cannot drift.
//
// What it cannot catch on its own is a catalogue left as English -- it would
// agree with itself. The comparison against the English string is the
// independent half, so the two cannot fail together silently. One test per
// route, as dev-sanity.spec.ts already does (#422).
for (const { locale, path, heading, englishHeading } of ROUTES)
  test(`${path} is live, and in ${locale}`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status(), `${path} did not return 200`).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('h1')).toContainText(heading);
    if (locale !== 'en') {
      await expect(page.locator('h1')).not.toHaveText(englishHeading);
    }
  });

// The mirror of dev-sanity's cross-env check. Each URL is env-derived
// (PUBLIC_SHYTALK_URL, PUBLIC_YAWELO_IDLE_URL) precisely so the two environments
// never cross, and a production page sending visitors to a dev host is a leak,
// not a typo.
//
// Every outbound link is checked, by the host it resolves to. This took the
// first `a[href*="shytalk"]`, which became the header's in-page `/#shytalk`
// anchor and failed before any outbound link was read (#338). The production
// Yawelo Idle host has no DNS record yet, by the operator's choice (#403); its
// links are read here, never followed. One test per product.
for (const product of PRODUCTS)
  test(`the outbound ${product.name} link points at PROD ${product.name}, never dev`, async ({
    page,
  }) => {
    await expectHomepageLinksAt(page, product, product.prod);
  });

// The switch is a rendering fact, so the deployed site's browser run proves
// it (#142 §6.2): it changes the page, and the choice survives a reload.
test('the theme switch changes the page, and the choice survives a reload', async ({
  page,
}) => {
  await expectTheSwitchPersists(page);
});

test(
  'the report endpoint is bound to its migrated database',
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        'the report endpoint needs its migrated D1 database, which only the deployed site holds; a preview of the build has an empty local one',
    },
  },
  async ({ request }) => {
    // Health only: automation never writes to the production database. The
    // route is private on production (#782): the service token signs in.
    await expectReportsBound(request, accessServiceHeaders(process.env));
  },
);

// #635: the Glory Points page moved; the old address answers 301 on production.
for (const [from, to] of LEGACY_REDIRECTS)
  test(
    `${from} answers 301 to ${to}`,
    {
      tag: '@deployed-only',
      annotation: {
        type: 'deployed-only',
        description:
          'the functions suite proves the redirect, src/lib/edge/gate.ts, before the merge (#394); only the deployed site proves shyden.co.uk itself answers it',
      },
    },
    async ({ request }) => {
      const res = await request.get(from, { maxRedirects: 0 });
      expectMovedTo(res.status(), res.headers()['location'] ?? null, to);
    },
  );

// #781: the public API docs render; production lets nothing be written from them.
test('the public API docs render on production', async ({ page }) => {
  await expectDocsRendered(page, '/api/docs/');
});

test(
  'the public API docs offer no Try it out for the report form on production',
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        "Try it out is switched by the page's hostname (src/lib/api-docs.ts), and a preview is not served from production's",
    },
  },
  async ({ page }) => {
    await page.goto('/api/docs/');
    await tapOn(page.locator('#swagger .opblock-summary-control').first());
    await expect(
      page.locator('#swagger .opblock-post .opblock-body'),
    ).toBeVisible();
    await expect(page.locator('#swagger .try-out__btn')).toHaveCount(0);
  },
);

// Production's private paths (#781, #782), each asked with no sign-in.
for (const [what, path] of [
  ['the private API docs page', '/api/docs/private/'],
  ['the report health check', '/api/report/health'],
  // Encoded twice (#1419 security review): the gate decodes until stable.
  ['the report health check, encoded twice', '/api/report/%2568ealth'],
] as const)
  // The production build's own Worker refuses both (#1419): its preview runs
  // the Worker, so this runs on the pull request's build as well as live.
  test(`${what} refuses a request with no sign-in`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    // Access, once set up, sends the visitor to its sign-in; until then, and
    // behind it, the site's own gate answers 403 with nothing in the body.
    if (response.status() === 302)
      expect(new URL(response.headers()['location'] ?? '').hostname).toMatch(
        /\.cloudflareaccess\.com$/,
      );
    else {
      expect(response.status()).toBe(403);
      expect(await response.text()).toBe('');
    }
  });

// #1082: the Indonesian privacy page, which governs for residents of Indonesia.
test('the Indonesian privacy page is served on production', async ({
  page,
}) => {
  expect((await page.goto(localisePath('/privacy/', 'id')))?.status()).toBe(
    200,
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    PRIVACY_ID.heading,
  );
  await expect(page.locator('main')).toContainText(PRIVACY_ID.updated);
});

// #1080: the English privacy page every footer links to.
test('the privacy page is served on production', async ({ page }) => {
  expect((await page.goto('/privacy/'))?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    PRIVACY_EN.heading,
  );
  await expect(page.locator('main')).toContainText(PRIVACY_EN.updated);
});
