import { tapOn } from '../real-touch';
import { PRIVACY_EN, PRIVACY_ID } from '../../src/lib/legal/privacy';
import { typeInto } from '../real-typing';
import { chooseOption } from '../real-select';
import { supportTestAddress } from './support-address';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { makeGroups } from '../make-groups';
import {
  LOCALES,
  localisePath,
  getStrings,
  isBetaLocale,
  getSiteStrings,
} from '../../src/lib/i18n/index';
import { expectReportsBound } from '../report-health';
import { expectedBadges } from '../beta-badges';
import { deployedRoutes, docsPaths } from '../site-pages';
import { expectDocsRendered } from '../api-docs-pages';
import { PRODUCTS, expectHomepageLinksAt } from '../product-links';
import { expectTheSwitchPersists } from '../themes';
import { LEGACY_REDIRECTS, expectMovedTo } from '../legacy-redirect';
import { robotsDirectives } from '../robots-directives';
import { expectNotFoundServed } from '../not-found-served';
import { atLeast44Soft, expectNoScrollSoft } from '../viewport';
import { contrastRatio } from '../e2e/helpers';
import { eachWidth } from '../each-width';
import {
  PIECE_BANDS,
  readyPieceHeights,
  recordPieceHeights,
} from '../piece-heights';

// Runs against the REAL deployed dev site behind the DEV pass (#1262 AC2).
// baseURL + the pass header are supplied by playwright.dev.config.ts (env-driven).
// A pull request also runs it against a preview of its own build (#335),
// leaving out the tests tagged @deployed-only; BASE is read only by one of
// those, the raw fetch that must reach the deployed gate.
const BASE = process.env.WEB_BASE_URL ?? 'https://dev.shyden.co.uk';

test('dev homepage loads behind the DEV pass', async ({ page }) => {
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toBeVisible();
});

test('an unknown path answers 404 with the not-found page', async ({
  request,
}) => {
  await expectNotFoundServed(request);
});

test('the Glory Points calculator loads on dev', async ({ page }) => {
  const res = await page.goto('/yeetalk-calculators');
  expect(res?.status()).toBe(200);
  await expect(page.locator('#glory-input')).toBeVisible();
});

test('the Classroom Group Creator loads on dev', async ({ page }) => {
  const res = await page.goto('/classroom-groups');
  expect(res?.status()).toBe(200);
  await expect(page.locator('#cg-form')).toBeVisible();
  // The script is what makes this page a tool rather than a form that leaks.
  // If the bundle 404s after a partial deploy, this is where it shows.
  await makeGroups(page, '8', '4');
  await expect(page.locator('#cg-results .student')).toHaveCount(8);
});

/**
 * Every locale the site CLAIMS to serve is actually on the deployed host.
 *
 * This block used to be a hand-written list of three `/id/*` paths, and its own
 * comment recorded that the same gap had already happened once: "Half the
 * routes on this site are /id/* and none of them were checked here." It was
 * fixed by extending the list, so it broke again the moment #22 added zh, vi
 * and th — nine routes, the entire point of that ticket, never requested from
 * the deployed site while `dev-verified` went green anyway. See #49.
 *
 * `dev-verified` is a REQUIRED status on main's branch protection. It is the
 * gate between develop and production, so a list that silently stops covering
 * new routes is not a coverage gap, it is a gate that stopped gating.
 *
 * DERIVED ON BOTH AXES, so a sixth language is covered the day it joins
 * LOCALES and a fourth page the day it appears under `src/pages/` — nobody has
 * to remember this file. The page axis was hand-written until #89, which is
 * how a new page could be smoked by curl and never rendered in a browser. The expected heading comes from the same
 * catalogue the page renders from, which closes the "second hand-written
 * table" drift but opens a smaller hole: a catalogue accidentally left as
 * English would agree with itself and pass. The differs-from-English check
 * below is the independent half.
 */
const ROUTES = deployedRoutes();

test.describe('every locale the site claims to serve is deployed', () => {
  for (const { locale, path, heading, englishHeading } of ROUTES) {
    test(`${path} is served in ${locale}`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status(), `${path} did not return 200`).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('h1')).toContainText(heading);

      if (locale !== 'en') {
        // Independent of the catalogue above: a build that fell back to
        // English would still match its own strings if the catalogue were the
        // thing that regressed. This asserts against the ENGLISH copy instead,
        // so the two checks cannot fail together silently.
        await expect(page.locator('h1')).not.toHaveText(englishHeading);
      }

      // #102. `dev-verified` proved the marker was BUILT and that wrangler did
      // not error -- not that the deployed site serves it. Asserted on THIS
      // page load rather than in a loop of its own, so full locale x page
      // coverage costs no extra navigation.
      //
      // The status assertion above is load-bearing here: a failed request
      // yields an empty document, and an empty document contains zero badges,
      // which is indistinguishable from the marker having been removed. Counted
      // only after the page is known to be a real 200.
      await expect(
        page.locator('[data-beta]'),
        `${path}: expected one BETA badge per unverified locale, and one more when ${locale} is one`,
      ).toHaveCount(expectedBadges(locale));
      await expect(
        page.locator('[data-beta-notice]'),
        `${path}: ${locale === 'en' ? 'English is verified and must carry no notice' : 'the beta notice is missing'}`,
      ).toHaveCount(isBetaLocale(locale) ? 1 : 0);
    });
  }
});

test(
  'robots.txt disallows all crawling on the dev site',
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        'the functions suite proves functions/_middleware.js serves this robots.txt before the merge (#394); only the deployed site proves dev.shyden.co.uk itself serves it',
    },
  },
  async ({ request }) => {
    // Served before the auth gate, so this holds with or without creds.
    const body = await (await request.get('/robots.txt')).text();
    // Every directive, whole: `Disallow: /private` contains `Disallow: /`.
    expect(robotsDirectives(body)).toEqual(['User-agent: *', 'Disallow: /']);
  },
);

// The homepage's Yawelo Idle preview plays from Yawelo Idle's DEV media host
// itself, the real files, not the suite's stand-ins (#835, #1193). The host
// sends `Cross-Origin-Resource-Policy: cross-origin`, so this runs on the
// pull request's own build too. The dev build points it at the dev host; a
// poster or video from the production host is the cross-environment leak the
// product links below are checked for.
test("the homepage's Yawelo Idle preview plays from Yawelo Idle's dev media host", async ({
  page,
  browserName,
}) => {
  await page.goto('/');
  const video = page.locator('#yawelo-idle video');
  await expect(video).toBeVisible();
  // Muted, so no engine's autoplay rule refuses a play that is not a tap.
  await video.evaluate((v: HTMLVideoElement) => {
    v.muted = true;
    return v.play();
  });
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.paused))
    .toBe(false);
  // CI's Linux WebKit never advances the clock after play() (measured
  // 2026-10-20; the e2e suite's ruling, Shyden 2026-11-18, #1048), so the
  // clock is the engine's and is asserted where the engine moves it.
  if (browserName !== 'webkit')
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0.5);
  expect(
    await video.evaluate((v: HTMLVideoElement) => ({
      video: new URL(v.currentSrc).origin,
      poster: new URL(v.poster).origin,
    })),
  ).toEqual({
    video: 'https://dev-media.yaweloidle.com',
    poster: 'https://dev-media.yaweloidle.com',
  });
});

// The support page (#1032) loads ShyDesk's piece from Non-Prod on dev, and
// only on dev: dev ShyDesk accepts dev.shyden.co.uk alone, and live ShyDesk
// is the production build's. Checked on the pull request's own dev build
// too, so a missing build variable is caught before a deploy.
test("the support page loads ShyDesk's piece from dev ShyDesk", async ({
  page,
}) => {
  await page.goto('/support');
  await expect(page.locator('shydesk-support')).toHaveAttribute(
    'product',
    'shyden-co-uk',
  );
  await expect(page.locator('script[src$="/embed.js"]')).toHaveAttribute(
    'src',
    'https://shydesk.shydesk-non-prod.workers.dev/embed.js',
  );
});

// A real message from the support page reaches dev ShyDesk and shows in its
// thread (#1032 AC5): typed with real key presses, a photo attached through
// the file chooser a real press opened, sent with a real press. STAND-IN: the
// photo is handed to that chooser, because the system file dialog is outside
// the browser (as `upload` in tests/e2e/helpers.ts). Dev ShyDesk sends no
// email (its monthly share is 0), so the private link is read off the page.
// The field names are ShyDesk's (embed.js at shydesk `0a2abc8`).
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  'base64',
);

test(
  'a message typed on /support reaches dev ShyDesk and shows in its thread',
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        'dev ShyDesk accepts https://dev.shyden.co.uk alone as an origin, so a preview of the build cannot send to it',
    },
  },
  async ({ page }, testInfo) => {
    // The form, Turnstile and the send used most of the default 30 s on
    // deploy-dev run 44883439826 (#1032), leaving the ticket page's own 30 s
    // wait no room. Measured on Chromium in deploy-dev run 44885513312: sent
    // at 30.4 s, thread shown at 32.9 s. Each stage's time is printed per
    // engine, so a slower engine names the stage it spent.
    // The ticket's heights add eight more visits (#1511).
    test.setTimeout(180_000);
    const started = Date.now();
    const engine = testInfo.project.name;
    const stage = (name: string) =>
      process.stdout.write(
        `[support journey ${engine}] ${name} at ${((Date.now() - started) / 1000).toFixed(1)} s\n`,
      );
    const words = `Support page check ${engine} ${started}`;
    await recordPieceHeights(page);
    await page.goto('/support');
    const form = page.locator('shydesk-support');
    await typeInto(
      form.getByLabel('Email', { exact: true }),
      supportTestAddress(engine, started),
    );
    await typeInto(
      form.getByLabel('Subject', { exact: true }),
      'Support page check',
    );
    // Category's label wraps its <select>, so its accessible name carries the
    // chosen option ("Category Question"): an exact label never matches it.
    await chooseOption(selectNamed(form, 'Category'), 'question');
    await typeInto(form.getByLabel('Message', { exact: true }), words);
    page.on('filechooser', () => {});
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      tapOn(form.getByLabel('Photos and videos', { exact: true })),
    ]);
    await chooser.setFiles({
      name: 'support-photo.png',
      mimeType: 'image/png',
      buffer: ONE_PIXEL_PNG,
    });
    stage('form filled');
    await tapOn(form.getByRole('button', { name: 'Send', exact: true }));
    await expect(
      form.getByText('Request sent. Keep this private link to follow it:'),
    ).toBeVisible({ timeout: 30_000 });
    stage('request sent');
    // ShyDesk names the link "Private link" (its aria-label), not its URL.
    const link = await form
      .getByRole('link', { name: 'Private link', exact: true })
      .getAttribute('href');
    expect(link).toMatch(/\/support\/ticket\/?#t=/);
    const thread = new URL(link ?? '', page.url()).toString();
    await page.goto(thread);
    await expect(page.locator('shydesk-support').getByText(words)).toBeVisible({
      timeout: 30_000,
    });
    stage('thread shown');
    // The ticket page's piece holds one height to its ready thread (#1511).
    await expectOneHeightToReady(page, thread, engine, 'the ticket page', {
      fitsContent: true,
    });
    stage('ticket heights read');
  },
);

// The form speaks the page's language (#1301): the page hands ShyDesk's piece
// its locale, and the piece draws itself in ShyDesk's own words for it
// (shyden-labs/shydesk#309). The expected words are the list ShyDesk serves, keyed
// by the English, so a reworded label is not a failure here; each must differ
// from its English, so a list of English cannot pass. The words are held back
// until the loading line is read, because on a fast line it is gone first.

/**
 * The piece holds ONE height from its first paint to its ready form (#1511),
 * at the narrowest width of each band and in both themes, so nothing below it
 * moves when the form appears. Each height list is printed with its engine,
 * page, width and theme: those prints are AC1's measurements, the figures
 * `ShydeskPiece.astro` reserves.
 */
const expectOneHeightToReady = async (
  page: Page,
  path: string,
  engine: string,
  // What the prints and failures call the page: a ticket's address holds
  // its private token, which a public CI log must never show.
  label = path,
  // The ticket page's reserve is fitted to its ready content (#1514): the
  // piece's own height is the reserve, so only the content's shows a gap.
  { fitsContent = false }: { fitsContent?: boolean } = {},
): Promise<void> => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await eachWidth(page, PIECE_BANDS, async (took) => {
      // A blank page first, so a ticket's address, which differs from the
      // page already open only after its #, still opens a new document.
      await page.goto('about:blank');
      await page.goto(path);
      const heights = await readyPieceHeights(page);
      process.stdout.write(
        `[piece heights ${engine}] ${label} at ${took.width}px, ${colorScheme}: ${JSON.stringify(heights)}\n`,
      );
      const at = `${label} at ${took.width}px, ${colorScheme}`;
      expect.soft(heights, at).toHaveLength(1);

      // The ready form, as ShyDesk draws it, adds no sideways scroll, and
      // nothing it draws escapes the piece (#1511 AC4). Page-level
      // scrollWidth is not containment (CLAUDE.md), so every element in the
      // piece's shadow trees is measured against the piece's own box.
      await expectNoScrollSoft(page, at);
      const { drawn, escaped, pieceHeight, contentHeight, leafHeight } =
        await page.locator('shydesk-support').evaluate((piece) => {
          const edge = piece.getBoundingClientRect();
          const style = getComputedStyle(piece);
          const below =
            Number.parseFloat(style.paddingBottom) +
            Number.parseFloat(style.borderBottomWidth);
          const all: Element[] = [];
          const walk = (root: ParentNode): void => {
            for (const el of root.querySelectorAll('*')) {
              all.push(el);
              if (el.shadowRoot) walk(el.shadowRoot);
            }
          };
          walk(piece);
          if (piece.shadowRoot) walk(piece.shadowRoot);
          const shown = all.filter(
            (el) => el.getBoundingClientRect().width > 0,
          );
          // The content's height: from the piece's top to the lowest drawn
          // element, plus the piece's own padding and border below it. The
          // leaves' figure is printed beside it, so a wrapper stretched to
          // the reserve cannot pass for content (#1514).
          const reach = (els: Element[]): number =>
            Math.max(
              0,
              ...els.map((el) => el.getBoundingClientRect().bottom - edge.top),
            ) + below;
          return {
            pieceHeight: edge.height,
            contentHeight: reach(shown),
            leafHeight: reach(shown.filter((el) => el.childElementCount === 0)),
            drawn: shown.length,
            escaped: shown
              .filter((el) => {
                const box = el.getBoundingClientRect();
                return (
                  box.right > edge.right + 0.5 || box.left < edge.left - 0.5
                );
              })
              .map(
                (el) =>
                  `${el.localName}: ${(el.textContent ?? '').trim().slice(0, 40)}`,
              ),
          };
        });
      expect
        .soft(drawn, `${at}: elements drawn in the piece`)
        .toBeGreaterThan(0);
      expect.soft(escaped, `${at}: nothing escapes the piece`).toEqual([]);
      process.stdout.write(
        `[content height ${engine}] ${label} at ${took.width}px, ${colorScheme}: piece ${pieceHeight.toFixed(2)}, content ${contentHeight.toFixed(2)}, leaves ${leafHeight.toFixed(2)}\n`,
      );
      if (fitsContent) {
        // Both ways (#1514): the reserve must hold the ready content, and
        // leave no strip under it. The engines draw the same ticket up to
        // 0.80px apart (deploy-dev run 52561555450: 762.36, 761.63 and
        // 761.56px at 320 and 375; 736.77, 736.03 and 735.97px at 768 and
        // 1280, Chromium, Firefox and WebKit), and the reserve is the
        // tallest rounded up to a whole pixel, so the shortest leaves up to
        // 1.44px: under 2px is no strip.
        expect
          .soft(
            contentHeight - pieceHeight,
            `${at}: the ready content fits inside the reserve`,
          )
          .toBeLessThanOrEqual(0.5);
        expect
          .soft(
            pieceHeight - contentHeight,
            `${at}: the reserve leaves no empty strip under the ready content`,
          )
          .toBeLessThan(2);
      }
    });
  }
};

const FORM_FIELDS = ['Subject', 'Message', 'Photos and videos'];

/**
 * A select whose label wraps it, found by how its name starts: the label's
 * text holds every option, and the select's own name ends with the chosen one
 * (ShyDesk measured it on five browsers, shyden-labs/shydesk#363).
 */
const selectNamed = (form: Locator, name: string): Locator =>
  form.getByRole('combobox', {
    name: new RegExp(
      `^${name.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)}`,
    ),
  });

for (const locale of LOCALES.filter((l) => l !== 'en'))
  test(
    `the support form on dev speaks ${locale}`,
    {
      tag: '@deployed-only',
      annotation: {
        type: 'deployed-only',
        description:
          'dev ShyDesk accepts https://dev.shyden.co.uk alone as an origin, so a preview of the build cannot draw its form',
      },
    },
    async ({ page }, testInfo) => {
      test.setTimeout(180_000);
      await recordPieceHeights(page);
      let release = () => {};
      const loadingRead = new Promise<void>((done) => (release = done));
      await page.route(/\/embed-text\//, async (route) => {
        await loadingRead;
        await route.continue();
      });
      const answered = page.waitForResponse(/\/embed-text\//, {
        timeout: 20_000,
      });
      await page.goto(localisePath('/support', locale));
      const form = page.locator('shydesk-support');
      const loading = await form.getByText(/…$/).innerText();
      release();

      const answer = await answered;
      expect(answer.url()).toContain(`/embed-text/${locale}.json`);
      const words = (await answer.json()) as Record<string, string>;
      const inLocale = (english: string): string => {
        const word = words[english];
        expect(word, `${locale} has words for "${english}"`).toBeTruthy();
        expect(word, `"${english}" in ${locale}`).not.toBe(english);
        return word ?? '';
      };

      expect.soft(loading).toBe(inLocale('Loading the support form…'));
      const fields = [
        { english: 'Category', field: selectNamed(form, inLocale('Category')) },
        ...FORM_FIELDS.map((english) => ({
          english,
          field: form.getByLabel(inLocale(english), { exact: true }),
        })),
      ];
      for (const { english, field } of fields)
        await expect
          .soft(field, `the "${english}" field, named in ${locale}`)
          .toBeVisible({ timeout: 10_000 });
      await expect
        .soft(
          form.getByRole('button', { name: inLocale('Send'), exact: true }),
          `the Send button, named in ${locale}`,
        )
        .toBeEnabled({ timeout: 20_000 });
      await expectOneHeightToReady(
        page,
        localisePath('/support', locale),
        testInfo.project.name,
      );
    },
  );

// AC5's other half (#1032): the support form as dev ShyDesk draws it, in its
// shadow DOM, takes a 44 px touch on every control, adds no sideways scroll
// at 320 px and paints its text at AA, in the light theme and the dark. The
// e2e suite cannot see it: its production build loads live ShyDesk, which
// does not serve yet. One visit per theme; each width is a step.
test(
  'the support form fits 320 px, takes a 44 px touch and reads at AA in both themes',
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        'dev ShyDesk accepts https://dev.shyden.co.uk alone as an origin, so a preview of the build cannot draw its form',
    },
  },
  async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await recordPieceHeights(page);
    const form = page.locator('shydesk-support');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await eachWidth(page, [{ width: 320, height: 900 }], async (took) => {
        await page.goto('/support');
        // Measured once Turnstile has passed and Send is live: WCAG's
        // contrast rule exempts an inactive control, and before then Send
        // read 2.96:1 (light) and 3.26:1 (dark) on every engine (run
        // 44975475265).
        await expect(
          form.getByRole('button', { name: 'Send', exact: true }),
        ).toBeEnabled({ timeout: 20_000 });
        // No saved choice, so the page follows the system's scheme.
        expect(
          await page.evaluate(
            () => matchMedia('(prefers-color-scheme: dark)').matches,
          ),
          `the page is showing its ${colorScheme} theme`,
        ).toBe(colorScheme === 'dark');
        await expectNoScrollSoft(
          page,
          `/support at ${took.width} px, ${colorScheme}`,
        );

        const controls = await form
          .locator('input:not([type="hidden"]), select, textarea, button')
          .filter({ visible: true })
          .all();
        expect(controls.length, 'controls drawn in the form').toBeGreaterThan(
          0,
        );
        for (const [i, control] of controls.entries())
          await atLeast44Soft(
            control,
            `${colorScheme}: control ${i} (${await control.evaluate((el) => el.outerHTML.slice(0, 80))})`,
          );

        const texts = await form
          .locator('label, legend, button, p, h1, h2, h3, a, span')
          .filter({ visible: true, hasText: /\S/ })
          .all();
        expect(texts.length, 'text drawn in the form').toBeGreaterThan(0);
        for (const text of texts)
          expect
            .soft(
              await contrastRatio(text),
              `${colorScheme}: "${(await text.innerText()).slice(0, 40)}" contrast`,
            )
            .toBeGreaterThanOrEqual(4.5);
      });
    }
    await expectOneHeightToReady(page, '/support', testInfo.project.name);
  },
);

test(
  'a request without a DEV pass is refused, and a page is sent to sign in',
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        'the functions suite proves the DEV pass gate, functions/_middleware.js, before the merge (#394, #1262); only the deployed site proves dev.shyden.co.uk itself is gated',
    },
  },
  async () => {
    // Raw fetch — NOT a Playwright request context, which would carry the
    // config's pass and get through (making this pass a 200 as if ungated).
    const page = await fetch(`${BASE}/`, {
      redirect: 'manual',
      headers: { Accept: 'text/html' },
    });
    expect.soft(page.status).toBe(302);
    const signin = new URL(page.headers.get('location') ?? '');
    expect
      .soft(signin.origin + signin.pathname)
      .toBe('https://dev-signin.shyden.co.uk/pass');
    expect.soft(signin.searchParams.get('for')).toBe('dev.shyden.co.uk');
    expect.soft(page.headers.get('www-authenticate')).toBeNull();

    const api = await fetch(`${BASE}/`, { redirect: 'manual' });
    expect.soft(api.status).toBe(401);
  },
);

// #635: the Glory Points page moved. The redirect answers BEFORE the auth gate
// (like www), so a bookmark never meets a 401: raw fetch, no credentials.
for (const [from, to] of LEGACY_REDIRECTS)
  test(
    `${from} answers 301 to ${to} with no credentials`,
    {
      tag: '@deployed-only',
      annotation: {
        type: 'deployed-only',
        description:
          'the functions suite proves the redirect, functions/_middleware.js, before the merge (#394); only the deployed site proves dev.shyden.co.uk itself answers it',
      },
    },
    async () => {
      const res = await fetch(`${BASE}${from}`, { redirect: 'manual' });
      expectMovedTo(res.status, res.headers.get('location'), to);
    },
  );

// The dev build sets each product's variable (PUBLIC_SHYTALK_URL,
// PUBLIC_YAWELO_IDLE_URL) to its dev host, so EVERY outbound link to that
// product must resolve there. The mirror of prod-sanity's check; the selection
// and the liveness control live in `tests/product-links.ts`. One test per
// product (#403).
for (const product of PRODUCTS)
  test(`every outbound ${product.name} link points at DEV ${product.name}, never prod (no cross-env leak)`, async ({
    page,
  }) => {
    await expectHomepageLinksAt(page, product, product.dev);
  });

/**
 * The v2 surfaces, on the deployed dev site.
 *
 * Dev is the MERGE GATE now, so this suite is what stands between a broken
 * build and `main`. It stays a smoke, not a second copy of the e2e suite:
 * each of these asks only "did this part of the tool arrive at all", which is
 * the question a deploy can answer wrongly. Behaviour is proven by the e2e
 * suite, which already ran before the deploy.
 */
test.describe('the Classroom Group Creator v2 surfaces reached dev', () => {
  test('Student details builds a roster', async ({ page }) => {
    await page.goto('/classroom-groups');
    await tapOn(page.locator('#cg-students-toggle'));
    await tapOn(page.getByRole('button', { name: /Add student/ }));
    await expect(page.locator('.cg-student')).toHaveCount(1);
    // The roster's own controls, not just a row: a partial bundle can render
    // the table and wire nothing.
    await expect(
      page.locator('.cg-student').first().getByLabel('Name'),
    ).toBeVisible();
  });

  test('Import / export offers its controls', async ({ page }) => {
    await page.goto('/classroom-groups');
    await tapOn(page.locator('#cg-io-toggle'));
    await expect(
      page.getByRole('button', { name: 'Export class list' }),
    ).toBeVisible();
    await expect(page.locator('#cg-import')).toBeVisible();
  });

  test('the print panel and the projector are reachable once groups exist', async ({
    page,
  }) => {
    await page.goto('/classroom-groups');
    await makeGroups(page, '8', '4');
    await expect(page.locator('#cg-results .group').first()).toBeVisible();

    await tapOn(page.getByRole('button', { name: 'Print' }));
    await expect(page.locator('#cg-print-panel')).toBeVisible();
    await tapOn(
      page.locator('#cg-print-panel').getByRole('button', { name: 'Cancel' }),
    );

    await tapOn(page.getByRole('button', { name: 'Full screen' }));
    await expect(page.locator('#cg-board')).toBeVisible();
    await expect(page.locator('#cg-board #cg-results')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#cg-board')).toBeHidden();
  });

  // Was one test against `/id/classroom-groups` asserting the literal string
  // 'Ekspor daftar kelas' -- a hand-written copy expectation that could drift
  // from the catalogue, covering one of the four translated locales. Both the
  // path and the expected label are derived now, so this checks that each
  // locale's TOOL, not just its page shell, carries its own copy. #49.
  for (const locale of LOCALES.filter((l) => l !== 'en')) {
    test(`the ${locale} tool carries its own copy`, async ({ page }) => {
      await page.goto(localisePath('/classroom-groups', locale));
      await tapOn(page.locator('#cg-io-toggle'));
      await expect(
        page.getByRole('button', {
          name: getStrings(locale).ioExportClassList,
        }),
      ).toBeVisible();
    });
  }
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
        'the report endpoint is a Pages Function with a D1 binding, and a preview of dist/ runs no Pages Function',
    },
  },
  async ({ request }) => {
    await expectReportsBound(request);
  },
);

test(
  'a real report from the Vietnamese homepage reaches #report-sent',
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        'the report endpoint is a Pages Function with a D1 binding, and a preview of dist/ runs no Pages Function',
    },
  },
  async ({ page }) => {
    // Writes one row per dev deploy, in the dev database only. The runbook's
    // "automated dev check" statement clears them (docs/runbooks/translation-reports.md).
    const t = getSiteStrings('vi').report;
    const home = localisePath('/', 'vi');
    await page.goto(home);
    await tapOn(page.locator('[data-report] summary'));
    await typeInto(page.getByLabel(t.quoteLabel, { exact: true }), t.open);
    await typeInto(
      page.getByLabel(t.noteLabel, { exact: true }),
      `automated dev check ${process.env.GITHUB_SHA ?? 'local'}`,
    );
    await tapOn(page.getByRole('button', { name: t.send }));
    await expect(page).toHaveURL(
      (url) => url.pathname === home && url.hash === '#report-sent',
    );
    await expect(page.locator('#report-sent')).toBeVisible();
  },
);

// #781: the API docs, public and private; dev's own gate covers both.
for (const path of docsPaths())
  test(`the API docs at ${path} render on dev`, async ({ page }) => {
    await expectDocsRendered(page, path);
  });

test(
  "Try it out sends the report form from dev's docs, and dev answers sent",
  {
    tag: '@deployed-only',
    annotation: {
      type: 'deployed-only',
      description:
        'POST /api/report is a Pages Function, and a preview of dist/ runs no Pages Function',
    },
  },
  async ({ page }) => {
    await page.goto('/api/docs/');
    await tapOn(page.locator('#swagger .opblock-summary-control').first());
    await tapOn(page.locator('#swagger .try-out__btn'));
    await typeInto(page.getByPlaceholder('quote', { exact: true }), 'x');
    // The honeypot: dev answers sent and stores nothing.
    await typeInto(page.getByPlaceholder('website', { exact: true }), 'a bot');
    await tapOn(page.locator('#swagger .btn.execute'));
    const live = page.locator('#swagger .live-responses-table .response');
    await expect(live).toHaveCount(1);
    await expect(live.locator('.response-col_status')).toHaveText('200');
    await expect(live.locator('.response-col_description')).toContainText(
      '"outcome": "sent"',
    );
  },
);

// #1082: the Indonesian privacy page, which governs for residents of Indonesia.
test('the Indonesian privacy page is served on dev', async ({ page }) => {
  expect((await page.goto(localisePath('/privacy/', 'id')))?.status()).toBe(
    200,
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    PRIVACY_ID.heading,
  );
  await expect(page.locator('main')).toContainText(PRIVACY_ID.updated);
});

// #1080: the English privacy page every footer links to.
test('the privacy page is served on dev', async ({ page }) => {
  expect((await page.goto('/privacy/'))?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    PRIVACY_EN.heading,
  );
  await expect(page.locator('main')).toContainText(PRIVACY_EN.updated);
});
