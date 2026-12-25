import { describe, it, expect } from 'vitest';
import { itemAt } from '../../src/lib/item-at';
import { apartSweep } from '../apart-sweep';

/**
 * The full apart-letters sweep (#650): the real case the unit stand-in in
 * `tests/unit/grouping.test.ts` ('apart letters -- a stand-in of the sweep')
 * cannot afford. Every class size, eight seeds for each of three modes.
 *
 * Measured per size (attempts, successes): 4: 16, 16; 6, 9, 12, 16 and 20:
 * 24, 24 each; 25: 24, 21; 30: 24, 22. Together 184 attempts and 179
 * successes. The sweep is seeded, so each size's whole result is pinned in one
 * verdict: the attempts and successes beside the empty breach list are the
 * population that list was read over, so no size can pass on an empty run.
 */
describe('apart letters — the guarantee holds broadly, not just on hand-picked rosters (debt a)', () => {
  // Two seeds a test: all eight of a class of 30 took two seconds under
  // coverage on a busy laptop (#1419).
  const seedPairs = [1, 3, 5, 7];
  const sizes: [n: number, attempts: number, successes: number[]][] = [
    [4, 4, [4, 4, 4, 4]],
    [6, 6, [6, 6, 6, 6]],
    [9, 6, [6, 6, 6, 6]],
    [12, 6, [6, 6, 6, 6]],
    [16, 6, [6, 6, 6, 6]],
    [20, 6, [6, 6, 6, 6]],
    [25, 6, [6, 6, 6, 3]],
    [30, 6, [6, 4, 6, 6]],
  ];
  it.each(
    sizes.flatMap(([n, attempts, successes]) =>
      seedPairs.map((seed, i) => ({
        n,
        seed,
        attempts,
        successes: itemAt(successes, i),
      })),
    ),
  )(
    'holds in every mode for a class of $n, two seeds from $seed',
    ({ n, seed, attempts, successes }) => {
      expect(apartSweep(n, 2, seed)).toEqual({
        attempts,
        successes,
        breaches: [],
      });
    },
  );
});
