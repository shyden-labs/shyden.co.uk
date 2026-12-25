import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { travel } from '../../src/scripts/board-travel';

/** Stand-ins for the rows, chips and cards the board's deal touches; the
 *  real layout is the e2e suite's (classroom-groups-board-travel.spec.ts). */
class El {
  readonly classes = new Set<string>();
  readonly classList = {
    add: (...n: string[]) => {
      n.forEach((c) => this.classes.add(c));
    },
    remove: (...n: string[]) => {
      n.forEach((c) => this.classes.delete(c));
    },
  };
  animated = 0;
  animate(): never {
    this.animated += 1;
    throw new Error('a still deal animates nothing');
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 10, height: 10, right: 10, bottom: 10 };
  }
}

const setUp = (count: number) => {
  const rows = Array.from({ length: count }, () => new El());
  const chips = Array.from({ length: count }, () => new El());
  const order = rows.map((_, i) => i + 1);
  const at = (selector: string, from: El[]) =>
    from[Number(/data-number="(\d+)"/.exec(selector)?.[1]) - 1] ?? null;
  const landed: number[] = [];
  let hidden = 0;
  let refits = 0;
  const controller = new AbortController();
  const run = () =>
    travel({
      list: { querySelector: (s: string) => at(s, chips) } as never,
      tables: {
        querySelector: (s: string) => at(s, rows),
        querySelectorAll: () => [],
        closest: () => null,
      } as never,
      order,
      schedule: {
        starts: order.map((_, i) => i * 110),
        flightMs: 300,
        foldMs: 200,
        totalMs: 0,
      },
      signal: controller.signal,
      hideList: () => {
        hidden += 1;
      },
      refit: () => {
        refits += 1;
      },
      onLand: (i) => landed.push(i),
      still: true,
    });
  const dealt = () => rows.filter((r) => r.classes.has('dealt')).length;
  return {
    rows,
    chips,
    run,
    controller,
    landed,
    dealt,
    folded: () => [hidden, refits],
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (run: () => void) =>
    setTimeout(run, 16),
  );
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  vi.stubGlobal('getComputedStyle', () => ({ fontSize: '16px' }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the still deal (reduced motion)', () => {
  it('seats each student on their turn, sounding each one', async () => {
    const { run, landed, dealt } = setUp(3);
    const done = run();
    await vi.advanceTimersByTimeAsync(20);
    expect(dealt()).toBe(1);
    await vi.advanceTimersByTimeAsync(110);
    expect(dealt()).toBe(2);
    await vi.advanceTimersByTimeAsync(110);
    expect(await done).toBe('dealt');
    expect(landed).toEqual([0, 1, 2]);
  });

  it('animates nothing, rows or chips', async () => {
    const { run, rows, chips } = setUp(3);
    const done = run();
    await vi.advanceTimersByTimeAsync(400);
    await done;
    expect([...rows, ...chips].map((el) => el.animated)).toEqual([
      0, 0, 0, 0, 0, 0,
    ]);
  });

  it('marks each chip as left and each row as landed', async () => {
    const { run, rows, chips } = setUp(2);
    const done = run();
    await vi.advanceTimersByTimeAsync(400);
    await done;
    expect(chips.every((c) => c.classes.has('left'))).toBe(true);
    expect(rows.every((r) => r.classes.has('landed'))).toBe(true);
  });

  it('hides the emptied list and refits the board once', async () => {
    const { run, folded } = setUp(2);
    const done = run();
    await vi.advanceTimersByTimeAsync(400);
    await done;
    expect(folded()).toEqual([1, 1]);
  });

  it('asked to finish, seats everyone at once and sounds no more', async () => {
    const { run, controller, landed, dealt } = setUp(3);
    const done = run();
    await vi.advanceTimersByTimeAsync(20);
    controller.abort('finish');
    expect(await done).toBe('dealt');
    expect(dealt()).toBe(3);
    expect(landed).toEqual([0]);
  });

  it('superseded, stops where it is and leaves the rest to the newer deal', async () => {
    const { run, controller, dealt, folded } = setUp(3);
    const done = run();
    await vi.advanceTimersByTimeAsync(20);
    controller.abort('superseded');
    expect(await done).toBe('superseded');
    await vi.advanceTimersByTimeAsync(400);
    expect(dealt()).toBe(1);
    expect(folded()).toEqual([0, 0]);
  });
});
