import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { itemAt } from '../../src/lib/item-at.ts';
import { startCelebration } from '../../src/scripts/celebration';
import { createPrng } from '../../src/lib/sfx';

/** Stand-ins for the few DOM pieces celebration.ts touches; the browser's
 *  own behaviour is the e2e suite's (classroom-groups-projector.spec.ts). */
class FakeClassList {
  readonly names = new Set<string>();
  add(...names: string[]): void {
    names.forEach((n) => this.names.add(n));
  }
  remove(...names: string[]): void {
    names.forEach((n) => this.names.delete(n));
  }
  contains(name: string): boolean {
    return this.names.has(name);
  }
}

class FakeEl {
  readonly classList = new FakeClassList();
  readonly dataset: Record<string, string> = {};
  readonly attributes: Record<string, string> = {};
  readonly style = {
    props: {} as Record<string, string>,
    setProperty(name: string, value: string) {
      this.props[name] = value;
    },
  };
  className = '';
  width = 0;
  height = 0;
  removed = false;
  constructor(readonly tag: string) {}
  setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }
  remove(): void {
    this.removed = true;
  }
}

class FakeContext2D {
  readonly drawn: string[] = [];
  globalAlpha = 1;
  fillStyle = '';
  setTransform(): void {}
  clearRect(): void {}
  save(): void {}
  restore(): void {}
  translate(): void {}
  rotate(): void {}
  beginPath(): void {}
  lineTo(): void {}
  fillRect(): void {
    this.drawn.push('rect');
  }
  arc(): void {
    this.drawn.push('arc');
  }
  fill(): void {
    this.drawn.push('fill');
  }
}

const setUp = () => {
  const groups = [new FakeEl('section'), new FakeEl('section')];
  const marks = [new FakeEl('div'), new FakeEl('div')];
  const appended: FakeEl[] = [];
  const context = new FakeContext2D();
  const host = {
    dataset: {} as Record<string, string | undefined>,
    offsetWidth: 800,
    append: (el: FakeEl) => appended.push(el),
    getBoundingClientRect: () => ({ width: 800, height: 600 }),
    querySelectorAll: (selector: string) => {
      if (selector === '.group') return groups;
      if (selector === '.group-mark') return marks;
      const name = selector.slice(1);
      return [...groups, ...marks].filter((el) => el.classList.contains(name));
    },
  };
  const frames: ((now: number) => void)[] = [];
  vi.stubGlobal('document', {
    createElement: (tag: string) =>
      Object.assign(new FakeEl(tag), { getContext: () => context }),
  });
  vi.stubGlobal('window', {
    devicePixelRatio: 2,
    setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
  });
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: (name: string) => (name === '--group-1' ? '#c62828' : ''),
  }));
  vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => {
    frames.push(run);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const begin = (reduceMotion: boolean) =>
    startCelebration(host as unknown as HTMLElement, {
      reduceMotion,
      rng: createPrng(1339),
    });
  const canvas = () => itemAt(appended, 0);
  /** Runs the newest requested frame, as the browser would. */
  const runFrame = () => frames.at(-1)?.(performance.now() + 2000);
  return { host, groups, marks, canvas, context, frames, begin, runFrame };
};

const classes = (els: FakeEl[]) => els.map((el) => [...el.classList.names]);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a celebration starting', () => {
  it('marks the host and lays a canvas over it that takes no part in the page', () => {
    const { host, canvas, begin } = setUp();
    begin(false);
    expect(host.dataset.celebrating).toBe('');
    expect(canvas().className).toBe('cel');
    expect(canvas().attributes['aria-hidden']).toBe('true');
  });

  it('sizes the canvas to the host at the device pixel ratio', () => {
    const { canvas, begin } = setUp();
    begin(false);
    expect([canvas().width, canvas().height]).toEqual([1600, 1200]);
  });

  it('fires nothing before the reveal', () => {
    const { host, groups, begin } = setUp();
    begin(false);
    vi.advanceTimersByTime(1690);
    expect(host.dataset.celebrationStage).toBeUndefined();
    expect(classes(groups)).toEqual([[], []]);
  });
});

describe('the stages', () => {
  it('waves the cards, shines the bars and glows on the first stage', () => {
    const { host, groups, marks, begin } = setUp();
    begin(false);
    vi.advanceTimersByTime(1700);
    expect(host.dataset.celebrationStage).toBe('1');
    expect(classes(groups)).toEqual([
      ['cel-wave', 'cel-glow'],
      ['cel-wave', 'cel-glow'],
    ]);
    expect(classes(marks)).toEqual([['cel-shine'], ['cel-shine']]);
  });

  it('staggers each card by its place', () => {
    const { groups, begin } = setUp();
    begin(false);
    vi.advanceTimersByTime(1700);
    expect(groups.map((g) => g.style.props['--cel-k'])).toEqual(['0', '1']);
  });

  it('reaches the third stage a second after the first', () => {
    const { host, begin } = setUp();
    begin(false);
    vi.advanceTimersByTime(2700);
    expect(host.dataset.celebrationStage).toBe('3');
  });

  it('draws confetti, sparks and stars on the canvas', () => {
    const { context, begin, runFrame } = setUp();
    begin(false);
    vi.advanceTimersByTime(1700);
    runFrame();
    expect(context.drawn).toContain('rect');
    expect(context.drawn).toContain('arc');
    expect(context.drawn).toContain('fill');
  });

  it('lets the glow go six seconds after the reveal', () => {
    const { groups, begin } = setUp();
    begin(false);
    vi.advanceTimersByTime(7700);
    expect(groups.some((g) => g.classList.contains('cel-glow'))).toBe(false);
  });
});

describe('with reduced motion', () => {
  it('only glows', () => {
    const { groups, marks, begin } = setUp();
    begin(true);
    vi.advanceTimersByTime(2700);
    expect(classes(groups)).toEqual([['cel-glow'], ['cel-glow']]);
    expect(classes(marks)).toEqual([[], []]);
  });

  it('never asks for a frame, so the canvas stays empty', () => {
    const { frames, context, begin } = setUp();
    begin(true);
    vi.advanceTimersByTime(2700);
    expect(frames).toHaveLength(0);
    expect(context.drawn).toEqual([]);
  });

  it('still marks each stage', () => {
    const { host, begin } = setUp();
    begin(true);
    vi.advanceTimersByTime(2700);
    expect(host.dataset.celebrationStage).toBe('3');
  });
});

describe('ending', () => {
  it('clears itself when the sound has rung out', () => {
    const { host, groups, marks, canvas, begin } = setUp();
    begin(false);
    vi.advanceTimersByTime(9200);
    expect(host.dataset.celebrating).toBeUndefined();
    expect(host.dataset.celebrationStage).toBeUndefined();
    expect(canvas().removed).toBe(true);
    expect(classes([...groups, ...marks]).flat()).toEqual([]);
  });

  it('stops at once, and nothing fires after', () => {
    const { host, groups, canvas, begin } = setUp();
    const celebration = begin(false);
    vi.advanceTimersByTime(1700);
    celebration.stop();
    expect(host.dataset.celebrating).toBeUndefined();
    expect(canvas().removed).toBe(true);
    expect(classes(groups).flat()).toEqual([]);
    vi.advanceTimersByTime(3000);
    expect(host.dataset.celebrationStage).toBeUndefined();
  });
});
