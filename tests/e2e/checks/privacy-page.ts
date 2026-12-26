import { expect } from '@playwright/test';
import { THEMES } from '../../palette';
import { privacyPaths } from '../../site-pages';
import { expectNoHorizontalScroll, rectAtLeast44Soft } from '../../viewport';
import { contrastRatio } from '../helpers';
import { searched } from '../../source-files';
import { BAND_WIDTHS } from './homepage';
import type { PageCheck } from '../page-checks';

/**
 * What stays of a support request once its text is deleted (#1491, for
 * shyden-labs/shydesk#191 AC3), in Shyden's approved words of 2026-12-26.
 * Written out here rather than read from `privacy.ts`, so a page that lost
 * the line fails instead of agreeing with itself.
 */
const WHAT_STAYS: Readonly<Record<string, string>> = {
  '/privacy/':
    'After that, only a record without the text stays: the ticket ID, product, type, status and dates.',
  '/id/privacy/':
    'Setelah itu, yang tersisa hanya catatan tanpa teksnya: ID tiket, produk, jenis, status, dan tanggal-tanggalnya.',
};

/**
 * The privacy page meets the site's own floors (#1080 AC4): no sideways
 * scroll and nothing escaping its column at any width from 320px, every line
 * of text at WCAG AA in both themes, and the footer's links at least 44px.
 * The links inside its paragraphs are inline text, which WCAG 2.5.8 exempts
 * from the target size; the footer's stand alone, so they are measured.
 */
export const PRIVACY_PAGE_CHECKS: readonly PageCheck[] = [
  {
    name: "the privacy page says what stays after a support request's text is deleted",
    routes: () => privacyPaths(),
    themes: THEMES,
    run: async ({ page, route, theme }) => {
      const line = WHAT_STAYS[route];
      expect(line, `${route}: a sentence to look for`).toBeDefined();
      const item = page
        .locator('main article li')
        .filter({ hasText: line ?? '' });
      await expect.soft(item, `${route} ${theme}`).toHaveCount(1);
      await expect.soft(item, `${route} ${theme}`).toBeVisible();
      expect
        .soft(await contrastRatio(item), `${route} ${theme}: AA`)
        .toBeGreaterThanOrEqual(4.5);
    },
  },
  {
    name: 'the privacy page: no sideways scroll, nothing escapes its column, every line AA, footer links 44px',
    routes: () => privacyPaths(),
    themes: THEMES,
    widths: BAND_WIDTHS,
    run: async ({ page, route, took }) => {
      const at = `${route} ${took.width}px`;
      await expectNoHorizontalScroll(page, at);

      // Page-level scrollWidth is not containment (CLAUDE.md): a line can
      // overflow its article and scroll nothing.
      const escaped = await page.locator('main article').evaluate((article) => {
        const edge = article.getBoundingClientRect();
        return [...article.querySelectorAll('*')]
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.width > 0 &&
              (box.right > edge.right + 0.5 || box.left < edge.left - 0.5)
            );
          })
          .map(
            (el) =>
              `${el.tagName.toLowerCase()}: ${(el.textContent ?? '').slice(0, 40)}`,
          );
      });
      const blocks = page.locator('main article').locator('h1, h2, p, li, a');
      expect
        .soft(
          searched(escaped, {
            of: await blocks.all(),
            what: `${at} text blocks`,
          }),
          `${at}: escapes its column`,
        )
        .toEqual([]);

      const low: string[] = [];
      for (const block of await blocks.all()) {
        const ratio = await contrastRatio(block);
        if (ratio < 4.5)
          low.push(
            `${(await block.textContent())?.slice(0, 40)}: ${ratio.toFixed(2)}`,
          );
      }
      expect.soft(low, `${at}: text under AA (4.5:1)`).toEqual([]);

      const links = await page.locator('footer a').all();
      expect.soft(links.length, `${at}: footer links`).toBeGreaterThan(0);
      for (const link of links) {
        // Rounded to the device pixel, as every 44px check here is: Firefox
        // measured a declared 44px link at 43.9998 at 375px (#1082).
        rectAtLeast44Soft(
          (await link.boundingBox()) ?? { width: 0, height: 0 },
          `${at}: ${await link.textContent()}`,
        );
      }
    },
  },
];
