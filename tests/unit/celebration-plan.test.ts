import { itemAt } from '../../src/lib/item-at.ts';
import { describe, it, expect } from 'vitest';
import {
  celebrationPlan,
  CELEBRATION_EFFECTS,
  GLOW_END_S,
  CELEBRATION_END_S,
  type CelebrationStage,
} from '../../src/lib/celebrationPlan';
import { REVEAL_AT_S, RING_OUT_S } from '../../src/lib/dealSound';
import { createPrng } from '../../src/lib/sfx';

const full = (): CelebrationStage[] => celebrationPlan(false, createPrng(1339));
const calm = (): CelebrationStage[] => celebrationPlan(true, createPrng(1339));

describe('the celebration, all together', () => {
  it('fires on the three fanfare stages', () => {
    expect(full().map(({ atS }) => atS)).toEqual([1.7, 2.2, 2.7]);
  });

  it('uses every effect across its stages', () => {
    const used = new Set(full().flatMap(({ effects }) => effects));
    expect([...used].sort()).toEqual([...CELEBRATION_EFFECTS].sort());
  });

  it('bursts one firework, then two, then four', () => {
    expect(full().map(({ fireworks }) => fireworks.length)).toEqual([1, 2, 4]);
  });

  it('fires a confetti volley from both bottom corners on every stage', () => {
    for (const { cannons } of full()) {
      expect(cannons).toHaveLength(2);
      const left = itemAt(cannons, 0);
      const right = itemAt(cannons, 1);
      expect(left.x).toBeLessThanOrEqual(0.1);
      expect(right.x).toBeGreaterThanOrEqual(0.9);
      expect(left.dir).toBe(1);
      expect(right.dir).toBe(-1);
      for (const { y, count } of cannons) {
        expect(y).toBeGreaterThanOrEqual(0.9);
        expect(count).toBeGreaterThan(0);
      }
    }
  });

  it('twinkles 60 gold stars, once', () => {
    expect(full().map(({ twinkles }) => twinkles)).toEqual([60, 0, 0]);
  });

  it('waves the cards and sweeps the bars on every stage', () => {
    for (const { effects } of full()) {
      expect(effects).toContain('wave');
      expect(effects).toContain('shine');
    }
  });

  it('places every firework over the board', () => {
    for (const { fireworks } of full()) {
      for (const { x, y, count } of fireworks) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(1);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(1);
        expect(count).toBeGreaterThan(0);
      }
    }
  });

  it('is the same from the same seed', () => {
    expect(full()).toEqual(full());
  });
});

describe('the celebration with reduced motion', () => {
  it('keeps the three stages, so the page can still mark them', () => {
    expect(calm().map(({ atS }) => atS)).toEqual([1.7, 2.2, 2.7]);
  });

  it('only glows', () => {
    expect(calm().flatMap(({ effects }) => effects)).toEqual(['glow']);
  });

  it('launches nothing', () => {
    for (const { cannons, fireworks, twinkles } of calm()) {
      expect(cannons).toEqual([]);
      expect(fireworks).toEqual([]);
      expect(twinkles).toBe(0);
    }
  });
});

describe('how long it lasts', () => {
  it('lets the glow fade six seconds after the reveal', () => {
    expect(GLOW_END_S).toBeCloseTo(REVEAL_AT_S + 6, 9);
  });

  it('ends with the sound', () => {
    expect(CELEBRATION_END_S).toBeCloseTo(REVEAL_AT_S + RING_OUT_S, 9);
  });
});
