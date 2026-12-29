import { test, expect } from './fixtures';
import {
  LOCALES,
  getSiteStrings,
  localisePath,
} from '../../src/lib/i18n/index';
import { SHYDESK_LIVE } from '../../src/lib/shydesk';
import { eachWidth } from '../each-width';
import { THEMES } from '../palette';
import { recordPieceHeights, settledPieceHeights } from '../piece-heights';

/**
 * The support page and the ticket page (#1032) carry ShyDesk's support piece
 * as ShyDesk's contract asks (shydesk `0a2abc8`, docs/embedding.md): one
 * classic, deferred `embed.js` from ShyDesk's own host, and one
 * `<shydesk-support>` naming this site's product. The e2e suite measures a
 * production build, which names live ShyDesk. The form itself draws in a
 * shadow DOM from ShyDesk's host; a real message through it is dev-sanity's
 * job, against dev ShyDesk.
 */
for (const locale of LOCALES)
  for (const theme of THEMES) {
    const path = localisePath('/support', locale);
    test(`${path} in the ${theme} theme: the heading, the line and ShyDesk's contact form, loaded from live ShyDesk`, async ({
      page,
    }) => {
      const strings = getSiteStrings(locale).support;
      await page.emulateMedia({ colorScheme: theme });
      await recordPieceHeights(page);
      await page.goto(path);
      await expect
        .soft(page.getByRole('heading', { level: 1 }))
        .toHaveText(strings.heading);
      await expect.soft(page.getByText(strings.intro)).toBeVisible();
      const piece = page.locator('shydesk-support');
      await expect.soft(piece).toHaveCount(1);
      await expect.soft(piece).toHaveAttribute('product', 'shyden-co-uk');
      await expect.soft(piece).toHaveAttribute('view', 'contact');
      await expect.soft(piece).toHaveAttribute('lang', locale);
      const script = page.locator('script[src$="/embed.js"]');
      await expect.soft(script).toHaveCount(1);
      await expect
        .soft(script)
        .toHaveAttribute('src', `${SHYDESK_LIVE}/embed.js`);
      expect.soft(await script.getAttribute('defer')).not.toBeNull();
      expect.soft(await script.getAttribute('type')).toBeNull();
      // The piece holds one height from its first paint to its settled state,
      // so nothing below it moves (#1504), at a laptop width and at 320px, in
      // each theme, and the page never scrolls sideways. Each width is a step of
      // this one test; a real phone walks it once, at its own.
      await eachWidth(
        page,
        [
          { width: 1280, height: 800 },
          { width: 320, height: 900 },
        ],
        async () => {
          await page.goto(path);
          expect.soft(await settledPieceHeights(page)).toHaveLength(1);
          const { scrollWidth, clientWidth } = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));
          expect.soft(scrollWidth).toBeLessThanOrEqual(clientWidth);
        },
      );
    });
  }

test("/support/ticket/: English, not indexed, out of the sitemap, with ShyDesk's ticket view", async ({
  page,
}) => {
  await page.goto('/support/ticket/');
  await expect
    .soft(page.getByRole('heading', { level: 1 }))
    .toHaveText('Your support conversation');
  await expect.soft(page).toHaveTitle('Your support conversation — Shyden');
  await expect.soft(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect
    .soft(page.locator('meta[name="robots"]'))
    .toHaveAttribute('content', 'noindex');
  const piece = page.locator('shydesk-support');
  await expect.soft(piece).toHaveCount(1);
  await expect.soft(piece).toHaveAttribute('product', 'shyden-co-uk');
  await expect.soft(piece).toHaveAttribute('view', 'ticket');
  await expect
    .soft(page.locator('script[src$="/embed.js"]'))
    .toHaveAttribute('src', `${SHYDESK_LIVE}/embed.js`);
  const sitemap = await (await page.request.get('/sitemap-0.xml')).text();
  expect.soft(sitemap).toContain('/support');
  expect.soft(sitemap).not.toContain('/support/ticket');
});

// The recorder behind every piece-height check (#1511 AC6) watches a piece
// that arrives inside an added subtree, not only one added by itself. A
// recorder that missed it read `[]` on a deploy (run 52536194281), which a
// length check can only report as a wrong count.
test('the piece-height recorder sees a piece that arrives inside an added subtree', async ({
  page,
}) => {
  await recordPieceHeights(page);
  await page.goto('/');
  await page.evaluate(() => {
    const wrapper = document.createElement('div');
    wrapper.innerHTML =
      '<shydesk-support data-state="ready" style="display:block;height:40px"></shydesk-support>';
    document.body.append(wrapper);
  });
  // Two frames: a ResizeObserver delivers in the rendering update after the
  // first, so a watched piece has reported by the second.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  expect(await settledPieceHeights(page)).toEqual([40]);
});
