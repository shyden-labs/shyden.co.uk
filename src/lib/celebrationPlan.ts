/**
 * The "All together" celebration (#1339), as pure data: what fires on each
 * of the Jackpot ending's three fanfare stages, with positions as fractions
 * of the board (0 left/top, 1 right/bottom). `src/scripts/celebration.ts`
 * draws it. Values are the approved preview's: confetti cannons from the
 * bottom corners, one firework then two then four, 60 gold stars, the cards
 * waving and their bars shining on every stage, and a glow that fades six
 * seconds after the reveal. With reduced motion, only the glow.
 */
import { FANFARE_STAGES_S, REVEAL_AT_S, RING_OUT_S } from './dealSound';

export const CELEBRATION_EFFECTS = [
  'cannons',
  'fireworks',
  'wave',
  'shine',
  'twinkles',
  'glow',
] as const;
export type CelebrationEffect = (typeof CELEBRATION_EFFECTS)[number];

/** One confetti cannon: where it stands, which way it fires (1 to the
 *  right, -1 to the left), and how many pieces. */
export interface Volley {
  x: number;
  y: number;
  dir: 1 | -1;
  count: number;
}

/** One firework: where it bursts, and how many sparks. */
export interface Burst {
  x: number;
  y: number;
  count: number;
}

export interface CelebrationStage {
  /** Seconds after the last student lands. */
  atS: number;
  effects: readonly CelebrationEffect[];
  cannons: readonly Volley[];
  fireworks: readonly Burst[];
  twinkles: number;
}

/** The cards' glow fades this long after the last landing. */
export const GLOW_END_S = REVEAL_AT_S + 6;
/** Everything is gone when the sound has rung out. */
export const CELEBRATION_END_S = REVEAL_AT_S + RING_OUT_S;

const round = (seconds: number): number => Math.round(seconds * 1000) / 1000;

export function celebrationPlan(
  reduceMotion: boolean,
  rng: () => number,
): CelebrationStage[] {
  const first = round(REVEAL_AT_S + FANFARE_STAGES_S[0]);
  const second = round(REVEAL_AT_S + FANFARE_STAGES_S[1]);
  const third = round(REVEAL_AT_S + FANFARE_STAGES_S[2]);
  if (reduceMotion) {
    const still = { cannons: [], fireworks: [], twinkles: 0 };
    return [
      { atS: first, effects: ['glow'], ...still },
      { atS: second, effects: [], ...still },
      { atS: third, effects: [], ...still },
    ];
  }
  return [
    {
      atS: first,
      effects: ['cannons', 'fireworks', 'wave', 'shine', 'twinkles', 'glow'],
      cannons: [
        { x: 0, y: 1, dir: 1, count: 90 },
        { x: 1, y: 1, dir: -1, count: 90 },
      ],
      fireworks: [{ x: 0.5, y: 0.35, count: 90 }],
      twinkles: 60,
    },
    {
      atS: second,
      effects: ['cannons', 'fireworks', 'wave', 'shine'],
      cannons: [
        { x: 0.1, y: 1, dir: 1, count: 50 },
        { x: 0.9, y: 1, dir: -1, count: 50 },
      ],
      fireworks: [
        { x: 0.25, y: 0.3, count: 70 },
        { x: 0.75, y: 0.3, count: 70 },
      ],
      twinkles: 0,
    },
    {
      atS: third,
      effects: ['cannons', 'fireworks', 'wave', 'shine'],
      cannons: [
        { x: 0, y: 0.9, dir: 1, count: 120 },
        { x: 1, y: 0.9, dir: -1, count: 120 },
      ],
      fireworks: Array.from({ length: 4 }, () => ({
        x: 0.15 + 0.7 * rng(),
        y: 0.2 + 0.3 * rng(),
        count: 80,
      })),
      twinkles: 0,
    },
  ];
}
