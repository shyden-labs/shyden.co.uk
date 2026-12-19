import { expect } from '@playwright/test';
import { PUBLISHED_ROUTES } from '../published-paths';
import type { PageCheck } from '../page-checks';

/**
 * Nothing inside a `<summary>` is what a click lands on (#1125). Safari starts
 * the next Tab from what was clicked: land on a child of the summary, or on
 * its bare text, and keyboard focus never leaves it (WebKit bug 319162). So
 * every summary holds its words in an element, and that element lets the
 * pointer through. Hidden summaries are judged too: a panel may open later.
 */
export const SUMMARY_CHECKS: readonly PageCheck[] = [
  {
    name: 'a click on a summary lands on the summary, not on something inside it',
    routes: () => PUBLISHED_ROUTES,
    themes: ['dark'],
    run: async ({ page, route }) => {
      const found = await page.locator('summary').evaluateAll((summaries) =>
        summaries.map((summary) => ({
          name: (
            summary.getAttribute('aria-label') ??
            summary.textContent ??
            ''
          ).trim(),
          bareText: [...summary.childNodes].some(
            (node) =>
              node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
          ),
          takesTheClick: [...summary.querySelectorAll('*')].some(
            (el) => getComputedStyle(el).pointerEvents !== 'none',
          ),
        })),
      );
      for (const { name, ...held } of found)
        expect
          .soft(held, `${route}: ${name}`)
          .toEqual({ bareText: false, takesTheClick: false });
    },
  },
];
