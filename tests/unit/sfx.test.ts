import { describe, it, expect } from 'vitest';
import * as sfx from '../../src/lib/sfx';
import { FAST_STEP_S, NORMAL_STEP_S, createPrng } from '../../src/lib/sfx';

describe('the module surface', () => {
  it('exports only the paces and the seeded generator', () => {
    expect(Object.keys(sfx).sort()).toEqual(
      ['FAST_STEP_S', 'NORMAL_STEP_S', 'createPrng'].sort(),
    );
  });
});

describe('timing constants', () => {
  it('FAST_STEP_S is strictly shorter than NORMAL_STEP_S, both positive and finite', () => {
    expect(FAST_STEP_S).toBeGreaterThan(0);
    expect(NORMAL_STEP_S).toBeGreaterThan(FAST_STEP_S);
    expect(Number.isFinite(FAST_STEP_S)).toBe(true);
    expect(Number.isFinite(NORMAL_STEP_S)).toBe(true);
  });
});

describe('createPrng (the seeded PRNG, not Math.random)', () => {
  it('is deterministic for a given seed -- two fresh instances draw the same sequence', () => {
    const a = createPrng(42);
    const b = createPrng(42);
    const drawsA = Array.from({ length: 10 }, () => a());
    const drawsB = Array.from({ length: 10 }, () => b());
    expect(drawsA).toEqual(drawsB);
  });

  it('produces different values across successive calls on the same instance', () => {
    const rng = createPrng(7);
    const draws = Array.from({ length: 5 }, () => rng());
    const distinct = new Set(draws);
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('produces a different sequence for a different seed', () => {
    const a = createPrng(1);
    const b = createPrng(2);
    expect(a()).not.toBe(b());
  });

  it('every draw stays within [0, 1)', () => {
    const rng = createPrng(123);
    for (let i = 0; i < 200; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
