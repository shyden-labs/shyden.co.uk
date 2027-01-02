/**
 * The deal's timing and its seeded randomness, as pure data and functions.
 * The sounds themselves live in `dealSound.ts` (#1339); the synthesiser that
 * used to live here was replaced by real recordings and removed with it.
 */

/** The two dealing paces `classroom-groups.ts`'s `animate()` and the
 *  board's travelling deal (`travel.ts`) offer, one step per student
 *  (`skip` deals at once and plays no sound). */
export const FAST_STEP_S = 0.045;
export const NORMAL_STEP_S = 0.11;

/**
 * A small, fast, deterministic PRNG (mulberry32) -- NOT `Math.random()`,
 * so every pure module that draws at random (dealSound.ts, celebrationPlan.ts)
 * is reproducible from a seed alone and a test can assert an exact output.
 * `classroom-groups.ts` seeds one instance from `Math.random()`, in the
 * wiring, and threads it through, the way `grouping.ts`'s `buildGroups`
 * takes a `random` function rather than calling `Math.random()` itself.
 */
export function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
