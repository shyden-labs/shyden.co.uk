import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import {
  LOCALES,
  getSiteStrings,
  localisePath,
} from '../../src/lib/i18n/index';
import { SHYDESK_LIVE } from '../../src/lib/shydesk';
import { eachWidth } from '../each-width';
import { THEMES } from '../palette';

/**
 * The support page and the ticket page (#1032) carry ShyDesk's support piece
 * as ShyDesk's contract asks (shydesk `0a2abc8`, docs/embedding.md): one
 * classic, deferred `embed.js` from ShyDesk's own host, and one
 * `<shydesk-support>` naming this site's product. The e2e suite measures a
 * production build, which names live ShyDesk. The form itself draws in a
 * shadow DOM from ShyDesk's host; a real message through it is dev-sanity's
 * job, against dev ShyDesk.
 */
/**
 * Every height the piece takes from the moment it is parsed (#1504). ShyDesk
 * draws a one-line loading notice, then its message or the form, and each
 * change of height moves everything below it: a tap aimed at the footer's
 * report form landed on the page instead, in Firefox at 320px, CI run
 * 52363957239. Recorded by a ResizeObserver from before the first paint, so
 * the change from nothing to the notice counts too.
 */
const recordPieceHeights = (page: Page) =>
  page.addInitScript(() => {
    const heights: number[] = [];
    (window as Window & { __pieceHeights?: number[] }).__pieceHeights = heights;
    const watch = (piece: Element) =>
      new ResizeObserver(() => {
        const height = Math.round(piece.getBoundingClientRect().height);
        if (heights.at(-1) !== height) heights.push(height);
      }).observe(piece);
    new MutationObserver((records, observer) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node instanceof Element && node.localName === 'shydesk-support') {
            watch(node);
            observer.disconnect();
          }
    }).observe(document, { childList: true, subtree: true });
  });

/** The heights once the piece has left its loading notice. */
const settledPieceHeights = async (page: Page): Promise<number[]> => {
  const piece = page.locator('shydesk-support');
  await expect(piece).toHaveAttribute('data-state', /./);
  await expect(piece).not.toHaveAttribute('data-state', 'loading');
  return page.evaluate(
    () =>
      (window as Window & { __pieceHeights?: number[] }).__pieceHeights ?? [],
  );
};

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
