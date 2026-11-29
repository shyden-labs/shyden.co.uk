/**
 * Device groups (#1182; Shyden's same-tests rule, 2026-11-17): every phone runs
 * the same tests as every other phone, and every desktop browser the same as
 * every other. A test belongs to one group only where the behaviour itself
 * differs by device kind, and says so: it carries `@phone` or `@desktop` and
 * a `group-only` annotation whose one-line reason names the input or feature
 * that differs. Untagged means shared: it runs on every target. The rule is
 * checked by playwright-devices' one-suite (#1187).
 *
 *   test('…', {
 *     tag: '@phone',
 *     annotation: { type: GROUP_ONLY, description: 'the on-screen keyboard' },
 *   }, async ({ page }) => { … });
 */

export const PHONE_TAG = '@phone';
export const DESKTOP_TAG = '@desktop';
/** The annotation type a group-only test gives its reason under. */
export const GROUP_ONLY = 'group-only';

/** What `playwright.config.ts` (the desktop browsers) leaves out. */
export const DESKTOP_RUN_LEAVES_OUT = new RegExp(`${PHONE_TAG}(?![\\w-])`);
/** What `playwright.device.config.ts` (the phones) leaves out. */
export const PHONE_RUN_LEAVES_OUT = new RegExp(`${DESKTOP_TAG}(?![\\w-])`);
