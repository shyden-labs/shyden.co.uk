/**
 * The whole-test limit of each e2e run, in one home: `playwright.config.ts`
 * sets it and `scripts/test-e2e.mjs` prints it under its timings tables, so a
 * table is read against the limit its own run used.
 *
 * An ordinary run keeps Playwright's default, 30 s, and the config sets no
 * limit for it: a test that comes close is #44, not a merely slow page.
 *
 * A capture run (EVIDENCE_DIR set) also records video and takes a screenshot
 * after a paint at each shot. On WebKit on CI that took approved-copy's
 * classroom-tool journey to 34.3 s, against 18-23 s for the same journey and
 * every assertion without the capture (#1493, run 51987231561). Shyden chose a
 * longer limit for the capture runs alone (#1493, option d). 50 s leaves 25%
 * spare over that time plus 10%, the spread between the journey's three
 * locales in one shard (28.9 to 32.0 s).
 */
export const TEST_BUDGET_MS = 30000;
export const CAPTURE_BUDGET_MS = 50000;

/**
 * The limit a run with this environment uses.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {number}
 */
export function testBudget(env) {
  return env.EVIDENCE_DIR ? CAPTURE_BUDGET_MS : TEST_BUDGET_MS;
}
