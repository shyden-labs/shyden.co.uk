import { present } from '../../src/lib/present';
import { itemAt } from '../../src/lib/item-at.ts';
import { recordDealTimes, dealSpread } from './deal-times';
import { tapOn } from '../real-touch';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { leaveBoard, openWaitingBoard } from './helpers';
import { onRealDevice } from '../device/device-downloads';
import { recorded } from './evidence';
import { searched } from '../source-files';
import { measureBoard } from '../board-geometry';
import { FLOOR_PX } from '../../src/scripts/projector';
import {
  FLIGHT_NORMAL_MS,
  FOLD_MS,
  travelSchedule,
} from '../../src/lib/travel';
import { atViewport } from '../viewport-at';
import { BOARD_SETTLE_CEILING_MS, openBoard } from '../board-settled';

/**
 * The board deals by moving each student from the waiting list into their
 * seat (spec 2026-10-14-board-students-travel-design.md). Twelve students in
 * groups of four: three cards, a deal of 11 x 110 + 500 + 350 = 2,060 ms at
 * Normal. What a viewer sees is read frame by frame by an in-page sampler,
 * because a moving state has no single moment a locator could wait for.
 */
test.use(recorded);

const COUNT = 12;
/** The class the mid-deal Shuffle test deals: long enough for a real tap to land mid-deal (#1045). */
const MID_DEAL_COUNT = 30;

const bar = (page: Page) => page.locator('#cg-board-bar');
const board = (page: Page) => page.locator('#cg-board');
const press = (page: Page, name: 'Make Groups' | 'Shuffle again') =>
  tapOn(bar(page).getByRole('button', { name }));

/**
 * One frame in which a student was seen nowhere, or twice: what the board,
 * the list, the chip and the row looked like then. A failure carries these,
 * so it says whether one frame blanked the whole board (every student shares
 * a frame) or each student blinked at their own takeoff (their row's
 * animations still pending), instead of only a count (#806).
 */
type Sighting = {
  frame: number;
  ms: number;
  board: boolean;
  list: boolean;
  chip: string;
  row: string;
};
type Tally = {
  chip: number;
  row: number;
  none: number;
  both: number;
  odd: Sighting[];
};
/** One frame with a student travelling: who, and what the board looked like. */
type Flight = {
  flying: number[];
  listHeight: number;
  cards: string;
  overflow: number;
};
/**
 * The longest the browser went without drawing while sampled, and when: the
 * frame times either side, in ms from the sampler's start. A blank shorter
 * than this can fall between two frames and never be seen.
 */
type Gap = { ms: number; before: number; after: number };
type Samples = {
  students: [number, Tally][];
  flights: Flight[];
  /**
   * Every student whose row the page set travelling, from a MutationObserver
   * (#940): the page's own changes, which no frame rate can miss.
   */
  took: number[];
  gap: Gap;
  /** The same, counted only from the first student's flight on: the deal itself. */
  flightGap: Gap;
  /** The most one frame of the sampler's own work took, in ms. */
  slowestTick: number;
  /**
   * When, in ms from the sampler's start, the deal's click reached the page
   * and its first student was seen travelling, and the page's long tasks
   * (`start+duration`, where the engine reports them): what places a gap
   * in the click's own work or in the flight.
   */
  timeline: {
    click: number | null;
    firstFlight: number | null;
    longTasks: string[];
  };
};

/**
 * The longest gap between two drawn frames, from the first flight on, the
 * frame test accepts (Shyden, 2026-10-20, #856: one limit for every engine,
 * 250 ms). With every in-flight gap within it, a whole-board blank of 250 ms
 * or more during the deal is drawn in some frame and seen. Over five CI runs
 * the worst in-flight gaps were chromium 33, firefox 34, mobile-chrome 17,
 * mobile-safari 130 and webkit 188 ms, WebKit varying up to 2x run to run.
 * The longer gap before any student moves, the click's own work, is #883's.
 */
const FRAME_GAP_CEILING_MS = 250;

/**
 * Every animation frame until stopped: for each student, whether their chip
 * (laid out and not `visibility: hidden`) and their row (laid out, computed
 * opacity above 0) can be seen, and for a frame that shows a student nowhere
 * or twice, what it showed (`Sighting`); while any row travels, which rows do, the
 * list's height, every card's box and the stage's sideways overflow. The overflow is read by
 * `measureBoard`, handed to the page as it stands, so the stage is
 * measured in its one home (`tests/guards/board-geometry.test.ts`).
 */
const startSampler = async (page: Page) =>
  page.evaluate(
    ({ measure }) => {
      const tally = new Map<number, Tally>();
      const flights: Flight[] = [];
      // Every row the page sets travelling, from its own class changes (#940).
      // A record's old value still holds the class when the page added and
      // removed it within one task, before any frame or this callback ran.
      const took = new Set<number>();
      const travelling = (el: Element, classes: string | null) =>
        el.classList.contains('student') &&
        (el.classList.contains('travelling') ||
          (classes ?? '').split(/\s+/).includes('travelling'));
      const observer = new MutationObserver((records) => {
        for (const r of records)
          if (
            r.target instanceof HTMLElement &&
            travelling(r.target, r.oldValue)
          )
            took.add(Number(r.target.dataset.number));
      });
      const board = document.getElementById('cg-board');
      if (!board) throw new Error('#cg-board is missing');
      observer.observe(board, {
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
        attributeOldValue: true,
      });
      let on = true;
      let frame = 0;
      const start = performance.now();
      let last = start;
      let gap: Gap = { ms: 0, before: 0, after: 0 };
      let flightGap: Gap = { ms: 0, before: 0, after: 0 };
      let slowestTick = 0;
      const since = (at: number) => Math.round(at - start);
      const timeline: Samples['timeline'] = {
        click: null,
        firstFlight: null,
        longTasks: [],
      };
      document.addEventListener(
        'click',
        () => (timeline.click ??= since(performance.now())),
        { capture: true },
      );
      if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            timeline.longTasks.push(
              `${since(entry.startTime)}+${Math.round(entry.duration)}`,
            );
        }).observe({ type: 'longtask' });
      // The first few odd frames per student: enough to tell one blank frame
      // from a blink per takeoff, and a small report when every frame is odd.
      const kept = 3;
      const laidOut = (el: Element | null) =>
        !!el && el.getClientRects().length > 0;
      const describe = (el: Element | null, prop: 'visibility' | 'opacity') =>
        !el
          ? 'absent'
          : [
              laidOut(el) ? 'laid out' : 'no box',
              `${prop} ${getComputedStyle(el)[prop]}`,
              `class "${el.className}"`,
              `animations [${el
                .getAnimations()
                .map((a) => a.playState + (a.pending ? ' pending' : ''))
                .join(', ')}]`,
            ].join(', ');
      const tick = (drawn: DOMHighResTimeStamp) => {
        if (!on) return;
        const began = performance.now();
        frame++;
        // Timed by the frame's own timestamp, so the gap is between frames the
        // browser drew, not between this callback's turns.
        const between: Gap = {
          ms: Math.round(drawn - last),
          before: Math.round(last - start),
          after: Math.round(drawn - start),
        };
        if (between.ms > gap.ms) gap = between;
        // Set by an earlier frame, so this gap began with a student in flight.
        if (timeline.firstFlight !== null && between.ms > flightGap.ms)
          flightGap = between;
        last = drawn;
        const numbers = new Set(
          Array.from(
            document.querySelectorAll<HTMLElement>('#cg-board [data-number]'),
            (e) => Number(e.dataset.number),
          ),
        );
        for (const n of numbers) {
          const chipEl = document.querySelector(
            `#cg-board .waiting-student[data-number="${n}"]`,
          );
          const rowEl = document.querySelector(
            `#cg-board .student[data-number="${n}"]`,
          );
          // Both places judged the same way, for both ways to blank (#856
          // AC4): visibility is inherited, so the element's own value already
          // says whether a hidden container hides it; opacity is not, so a
          // container faded to nothing is found by walking up to the board.
          const visible = (el: Element | null) => {
            if (
              !el ||
              !laidOut(el) ||
              getComputedStyle(el).visibility === 'hidden'
            )
              return false;
            for (let up: Element | null = el; up; up = up.parentElement) {
              if (Number(getComputedStyle(up).opacity) === 0) return false;
              if (up.id === 'cg-board') break;
            }
            return true;
          };
          const chip = visible(chipEl);
          const row = visible(rowEl);
          const t = tally.get(n) ?? {
            chip: 0,
            row: 0,
            none: 0,
            both: 0,
            odd: [],
          };
          if (chip && row) t.both++;
          else if (chip) t.chip++;
          else if (row) t.row++;
          else t.none++;
          if (chip === row && t.odd.length < kept)
            t.odd.push({
              frame,
              ms: Math.round(performance.now() - start),
              board: laidOut(document.getElementById('cg-board')),
              list: laidOut(document.getElementById('cg-waiting')),
              chip: describe(chipEl, 'visibility'),
              row: describe(rowEl, 'opacity'),
            });
          tally.set(n, t);
        }
        const flying = Array.from(
          document.querySelectorAll<HTMLElement>(
            '#cg-board .student.travelling',
          ),
          (e) => Number(e.dataset.number),
        );
        if (flying.length) timeline.firstFlight ??= since(performance.now());
        const waiting = document.getElementById('cg-waiting');
        if (!waiting) throw new Error('#cg-waiting is missing');
        if (flying.length)
          flights.push({
            flying,
            listHeight: waiting.offsetHeight,
            cards: Array.from(
              document.querySelectorAll('#cg-board .group'),
              (g) => {
                const r = g.getBoundingClientRect();
                return `${r.left},${r.top},${r.width},${r.height}`;
              },
            ).join(';'),
            overflow: measure().overflowX,
          });
        slowestTick = Math.max(slowestTick, performance.now() - began);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      (window as unknown as { stopSampler: () => Samples }).stopSampler =
        () => {
          on = false;
          for (const r of observer.takeRecords())
            if (
              r.target instanceof HTMLElement &&
              travelling(r.target, r.oldValue)
            )
              took.add(Number(r.target.dataset.number));
          observer.disconnect();
          return {
            students: [...tally],
            flights,
            took: [...took].sort((a, b) => a - b),
            gap,
            flightGap,
            slowestTick: Math.round(slowestTick),
            timeline,
          };
        };
    },
    await page.evaluateHandle<{ measure: typeof measureBoard }>(
      `({ measure: ${measureBoard.toString()} })`,
    ),
  );

/**
 * The students seen travelling, and those during whose flight `moved` held in
 * some frame. Judged per student, not per frame: how many frames a flight
 * spans is the engine's frame rate and the runner's load (103, 102, 73 and 80
 * frames in one record run, #744 pass 5), while every student travels on
 * every engine, so the students are the population a floor can hold. A
 * flight no frame caught leaves its student out, and the floor names that.
 */
const judgedPerStudent = (
  flights: Flight[],
  moved: (flight: Flight) => boolean,
): { travelled: number[]; during: number[] } => {
  const travelled = [...new Set(flights.flatMap((f) => f.flying))].sort(
    (a, b) => a - b,
  );
  const during = travelled.filter((n) =>
    flights.some((f) => f.flying.includes(n) && moved(f)),
  );
  return { travelled, during };
};

const stopSampler = (page: Page): Promise<Samples> =>
  page.evaluate(() =>
    (window as unknown as { stopSampler: () => Samples }).stopSampler(),
  );

/** The deal has ended: the list gone, every row seated, nothing moving. */
const expectDealt = async (page: Page, count = COUNT) => {
  await expect(board(page).locator('#cg-waiting')).toHaveCount(1);
  await expect(board(page).locator('#cg-waiting')).toBeHidden();
  await expect(board(page).locator('.student.dealt')).toHaveCount(count);
  await page.waitForFunction(() => document.getAnimations().length === 0);
};

/** The third row to land, which a test waits on before acting mid-travel. */
const expectThirdLanding = (page: Page) =>
  expect(board(page).locator('.student.landed').nth(2)).toBeAttached();

type Made = {
  on: 'row' | 'chip' | 'card' | 'other';
  delay: number;
  duration: number;
};

/**
 * Wraps `Element.animate` in the page, so a test reads exactly the flights
 * and folds this code made. `document.getAnimations()` cannot: it also holds
 * CSS transitions (`.dealt`'s fade, the bar's), and a travelling deal makes
 * its flights one frame AFTER the press, so a count read straight after the
 * click is 0 whether or not anything will move.
 */
const recordAnimations = (page: Page) =>
  page.evaluate(() => {
    const made: Made[] = [];
    const original = Reflect.get(Element.prototype, 'animate');
    Element.prototype.animate = function (
      this: Element,
      keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
      options?: number | KeyframeAnimationOptions,
    ) {
      const timing =
        typeof options === 'number' ? { duration: options } : (options ?? {});
      const c = this.classList;
      made.push({
        on: c.contains('group')
          ? 'card'
          : c.contains('student')
            ? 'row'
            : c.contains('waiting-student')
              ? 'chip'
              : 'other',
        delay: timing.delay ?? 0,
        duration: Number(timing.duration ?? 0),
      });
      return original.call(this, keyframes, options);
    };
    (window as unknown as { animationsMade: () => Made[] }).animationsMade =
      () => made;
  });

const animationsMade = (page: Page): Promise<Made[]> =>
  page.evaluate(() =>
    (window as unknown as { animationsMade: () => Made[] }).animationsMade(),
  );

test.describe('the board deals by moving students into their cards', () => {
  test.describe('frame by frame', () => {
    test('every student is seen exactly once at every frame, chip then row', async ({
      page,
    }) => {
      await openWaitingBoard(page, String(COUNT), '4');
      // The ratio the page really draws at is its project's own. A real
      // phone over CDP draws at its own ratio (3.5 on the Android) and no
      // ratio can be set there, so its project must name none (#908).
      const set = test.info().project.use.deviceScaleFactor;
      if (onRealDevice())
        expect(set, 'no ratio can be set on a real phone').toBeUndefined();
      else
        expect(await page.evaluate(() => window.devicePixelRatio)).toBe(
          set ?? 1,
        );
      await startSampler(page);
      await press(page, 'Make Groups');
      await expectDealt(page);
      const { students, gap, flightGap, slowestTick, timeline } =
        await stopSampler(page);
      const blindness =
        `${test.info().project.name}: no frame drawn for ${gap.ms} ms ` +
        `(frames at ${gap.before} and ${gap.after} ms); ` +
        `from the first flight on, ${flightGap.ms} ms ` +
        `(frames at ${flightGap.before} and ${flightGap.after} ms); ` +
        `the sampler's slowest frame of its own work took ${slowestTick} ms; ` +
        `click at ${String(timeline.click)} ms, first flight at ${String(timeline.firstFlight)} ms, ` +
        `long tasks [${timeline.longTasks.join(', ') || 'none reported'}]`;
      test.info().annotations.push({
        type: 'largest frame gap',
        description: blindness,
      });
      // Printed on a pass too, so every engine's gap is in the run's log.
      console.log(`largest frame gap: ${blindness}`);
      expect(
        searched(
          students.filter(([, t]) => t.both > 0),
          { of: students, what: 'students sampled' },
        ),
        'students seen twice in one frame',
      ).toEqual([]);
      expect(
        searched(
          students.filter(([, t]) => t.none > 0),
          { of: students, what: 'students sampled' },
        ),
        'students seen nowhere in one frame',
      ).toEqual([]);
      // The sampler's own liveness: it saw every student in both places.
      expect(
        searched(
          students.filter(([, t]) => t.chip === 0 || t.row === 0),
          { of: students, what: 'students sampled' },
        ),
        'students the sampler never saw as a chip and as a row',
      ).toEqual([]);
      // Last, so a frame the checks above saw is reported whatever this says:
      // a gap over the ceiling means a blank that long could have gone undrawn.
      // The in-flight gap is measured only once a flight is seen, so a run that
      // saw none would hold a gap of 0: it must have seen one.
      expect(timeline.firstFlight, blindness).not.toBeNull();
      expect(flightGap.ms, blindness).toBeLessThanOrEqual(FRAME_GAP_CEILING_MS);
    });
  });

  test("a deal holds the list and the cards still, a second Shuffle deals again, and the fit is a fresh board's", async ({
    page,
  }) => {
    await openWaitingBoard(page, String(COUNT), '4');
    await startSampler(page);
    await press(page, 'Make Groups');
    await expectDealt(page);
    const { flights, took } = await stopSampler(page);

    // Every dealt student travels, counted from the page's own class changes
    // (#940), never from frames: a flight that starts and lands between two
    // sampled frames is still counted.
    expect
      .soft(took, 'students the page set travelling')
      .toEqual(Array.from({ length: COUNT }, (_, i) => i + 1));
    const seen = new Set(flights.flatMap((f) => f.flying));
    const unsampled = took.filter((n) => !seen.has(n));
    if (unsampled.length > 0)
      test.info().annotations.push({
        type: 'flights no frame caught',
        description: `${unsampled.join(', ')} of ${took.length}: their in-flight checks below have no frame to judge`,
      });

    // The list keeps its size while students travel, then folds away.
    const firstHeight = flights[0]?.listHeight;
    const list = judgedPerStudent(flights, (f) => f.listHeight !== firstHeight);
    expect
      .soft(
        searched(list.during, {
          of: list.travelled,
          what: 'students seen travelling',
        }),
        'students during whose flight the list changed height',
      )
      .toEqual([]);

    // The cards hold still while students travel.
    const firstCards = flights[0]?.cards;
    const cards = judgedPerStudent(flights, (f) => f.cards !== firstCards);
    expect
      .soft(
        searched(cards.during, {
          of: cards.travelled,
          what: 'students seen travelling',
        }),
        'students during whose flight a card moved or changed size',
      )
      .toEqual([]);

    // A second Shuffle returns everyone to the list, then deals again.
    await startSampler(page);
    await press(page, 'Shuffle again');
    await expect.soft(board(page).locator('#cg-waiting')).toBeVisible();
    await expect
      .soft(board(page).locator('.waiting-student'))
      .toHaveCount(COUNT);
    await expectDealt(page);
    const { students } = await stopSampler(page);
    expect
      .soft(
        searched(
          students.filter(([, t]) => t.both > 0 || t.none > 0),
          { of: students, what: 'students sampled' },
        ),
        'students seen twice, or nowhere, in one frame',
      )
      .toEqual([]);

    // The fit after the fold is the fit a fresh board gets.
    const font = async () =>
      parseFloat((await page.evaluate(measureBoard)).font);
    const afterFold = await font();
    await leaveBoard(page);
    // Left, not merely tapped: the rows below are found on the page or the
    // board alike, so only this says the board closed (#1367's mutant).
    await expect.soft(page.locator('#cg-board')).toBeHidden();
    // Opened as every test opens the board (#1007): the page fits on opening
    // and again on the resize the fullscreen grant brings, so a read taken
    // between the two saw the floor (24px for ~10 ms, Firefox on CI, #1429).
    await openBoard(page);
    await expect.soft(board(page).locator('.student.dealt')).toHaveCount(COUNT);
    // Waited for, with the settle ceiling: a board that never refits fails.
    await expect.soft
      .poll(font, {
        message: "the reopened board's fit, against the fit after the fold",
        timeout: BOARD_SETTLE_CEILING_MS,
      })
      .toBe(afterFold);
    expect.soft(afterFold).toBeGreaterThanOrEqual(FLOOR_PX);
  });

  test('the schedule is the one travelSchedule states', async ({ page }) => {
    const schedule = present(
      travelSchedule(COUNT, 'normal'),
      "travelSchedule(COUNT, 'normal')",
    );
    await openWaitingBoard(page, String(COUNT), '4');
    await recordAnimations(page);
    const started = Date.now();
    await press(page, 'Make Groups');
    await expectDealt(page);
    const wall = Date.now() - started;
    const made = await animationsMade(page);
    const rows = made.filter((m) => m.on === 'row');
    expect(rows.map((m) => m.delay)).toEqual(schedule.starts);
    expect(
      Math.max(...rows.map((m) => m.delay + m.duration)),
      'the last landing',
    ).toBe(itemAt(schedule.starts, COUNT - 1) + FLIGHT_NORMAL_MS);
    expect(made.filter((m) => m.on === 'chip')).toHaveLength(COUNT);
    expect(
      made.filter((m) => m.on === 'card').map((m) => m.duration),
      'the fold: one move per card',
    ).toEqual([FOLD_MS, FOLD_MS, FOLD_MS]);
    expect(
      searched(
        made.filter((m) => m.on === 'other'),
        { of: made, what: 'animations made' },
      ),
      'animations made on anything but a row, a chip or a card',
    ).toEqual([]);
    test.info().annotations.push({
      type: 'travel-wall-ms',
      description: `${wall} ms against ${schedule.totalMs} ms scheduled`,
    });
    expect(wall).toBeGreaterThanOrEqual(schedule.totalMs);
  });

  test('a Shuffle pressed while students travel starts again, and nobody is seen twice', async ({
    page,
  }) => {
    await openWaitingBoard(page, String(COUNT), '4');
    await startSampler(page);
    await press(page, 'Make Groups');
    await expectThirdLanding(page);
    await press(page, 'Shuffle again');
    await expectDealt(page);
    const { students } = await stopSampler(page);
    expect(
      searched(
        students.filter(([, t]) => t.both > 0),
        { of: students, what: 'students sampled' },
      ),
      'students seen twice in one frame',
    ).toEqual([]);
    const numbers = await board(page)
      .locator('.student')
      .evaluateAll((rows) =>
        rows.map((r) => (r as HTMLElement).dataset.number),
      );
    expect(new Set(numbers).size).toBe(COUNT);
  });

  // #768: the board's Shuffle is not refused mid-deal (operator, 2026-10-14).
  // The press is a real one (#1003), and the reads around it run in the
  // press's own task: a capture listener on the document reads the rows
  // before the button's handler runs, and a bubbling one reads them after.
  // The handler supersedes the running deal before its first await, so the
  // rows read before are the abandoned deal's, the rows read after are the
  // new deal's, and no landing can fall between the two reads.
  test('a board Shuffle mid-deal starts from the top, and the abandoned deal lands nobody', async ({
    page,
  }) => {
    // A real tap on the phone takes about 1.2 s from call to touch, and a
    // deal of COUNT lands its last student about 1 s after the third
    // (measured, #1045): the press came after the deal. A class this size
    // deals for about 3.3 s, so the press still falls mid-deal.
    await openWaitingBoard(page, String(MID_DEAL_COUNT), '4');
    await press(page, 'Make Groups');
    await expectThirdLanding(page);
    const shuffle = bar(page).getByRole('button', { name: 'Shuffle again' });
    await shuffle.evaluate((button) => {
      type Pressed = {
        unlandedAtPress: number;
        freshDealt: number;
        chipsWaiting: number;
      };
      const state = window as unknown as {
        abandoned?: { old: HTMLElement[]; landed: boolean[] };
        pressed?: Pressed;
      };
      const rows = () =>
        Array.from(
          document.querySelectorAll<HTMLElement>('#cg-board .student'),
        );
      const mine = (e: Event) =>
        e.target instanceof Node && button.contains(e.target);
      const before = (e: Event) => {
        if (!mine(e)) return;
        document.removeEventListener('click', before, true);
        const old = rows();
        state.abandoned = {
          old,
          landed: old.map((row) => row.classList.contains('dealt')),
        };
      };
      const after = (e: Event) => {
        if (!mine(e) || !state.abandoned) return;
        document.removeEventListener('click', after);
        state.pressed = {
          unlandedAtPress: state.abandoned.landed.filter((l) => !l).length,
          freshDealt: rows().filter((row) => row.classList.contains('dealt'))
            .length,
          chipsWaiting: document.querySelectorAll(
            '#cg-board .waiting-student:not(.left)',
          ).length,
        };
      };
      document.addEventListener('click', before, true);
      document.addEventListener('click', after);
    });
    await tapOn(shuffle);
    const pressed = await page
      .waitForFunction(
        () =>
          (
            window as unknown as {
              pressed?: {
                unlandedAtPress: number;
                freshDealt: number;
                chipsWaiting: number;
              };
            }
          ).pressed,
      )
      .then(
        (handle) =>
          handle.jsonValue() as Promise<{
            unlandedAtPress: number;
            freshDealt: number;
            chipsWaiting: number;
          }>,
      );
    // The press fell mid-deal: some of the old deal had yet to land.
    expect(
      pressed.unlandedAtPress,
      `the press must land mid-deal, but all ${MID_DEAL_COUNT} students had landed before it arrived: the press was slower than the deal`,
    ).toBeGreaterThan(0);
    // From the top: nobody of the new deal is seated, everyone waits.
    expect(pressed.freshDealt).toBe(0);
    expect(pressed.chipsWaiting).toBe(MID_DEAL_COUNT);
    await expectDealt(page, MID_DEAL_COUNT);
    // A row of the abandoned deal that gains `.dealt` after the press was
    // landed by it, and its land sound plays in the same callback
    // (`board-travel.ts`, the flight's `finished` handler).
    const abandoned = await page.evaluate(() => {
      const { old, landed } = (
        window as unknown as {
          abandoned: { old: HTMLElement[]; landed: boolean[] };
        }
      ).abandoned;
      return old.map((row, i) => ({
        number: row.dataset.number,
        attached: row.isConnected,
        landedAfterPress: !landed[i] && row.classList.contains('dealt'),
      }));
    });
    expect(
      searched(
        abandoned.filter((row) => row.landedAfterPress),
        { of: abandoned, what: 'rows of the abandoned deal' },
      ),
      'rows the abandoned deal landed after the press',
    ).toEqual([]);
    expect(
      searched(
        abandoned.filter((row) => row.attached),
        { of: abandoned, what: 'rows of the abandoned deal' },
      ),
      'rows of the abandoned deal still on the board',
    ).toEqual([]);
  });

  test('leaving the board while students travel puts the groups on the page at once', async ({
    page,
  }) => {
    await openWaitingBoard(page, String(COUNT), '4');
    await press(page, 'Make Groups');
    await expectThirdLanding(page);
    await leaveBoard(page);
    // `#cg-results` is on the board while it is open, so the rows alone
    // cannot tell the board left (#1367's mutant): this does.
    await expect(page.locator('#cg-board')).toBeHidden();
    const rows = page.locator('#cg-results .student.dealt');
    await expect(rows).toHaveCount(COUNT);
    await expect(rows.first()).toBeVisible();
    await expect(rows.last()).toBeVisible();
    await expect(page.locator('#cg-waiting')).toHaveCount(1);
    await expect(page.locator('#cg-waiting')).toBeHidden();
    await page.waitForFunction(() => document.getAnimations().length === 0);
  });

  test('with Skip nothing moves: everyone is in their card at once', async ({
    page,
  }) => {
    await openWaitingBoard(page, String(COUNT), '4', 'skip');
    await recordAnimations(page);
    await press(page, 'Make Groups');
    await expect(board(page).locator('.student.dealt')).toHaveCount(COUNT);
    await expect(board(page).locator('#cg-waiting')).toBeHidden();
    // Two frames on, past the one a travelling deal waits before it flies.
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    const seated = await board(page)
      .locator('.student.dealt')
      .evaluateAll((rows) =>
        rows.map((r) => (r as HTMLElement).dataset.number),
      );
    expect(
      searched(await animationsMade(page), {
        of: seated,
        what: 'students seated',
      }),
      'animations made for a deal that must not move',
    ).toEqual([]);
  });

  test('with reduced motion nothing moves: each student appears in their card, one by one', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openWaitingBoard(page, String(COUNT), '4');
    await recordAnimations(page);
    await recordDealTimes(page);
    await press(page, 'Make Groups');
    await expect(board(page).locator('.student.dealt')).toHaveCount(COUNT);
    // Shyden, 2026-11-28 (#1339): the full deal, at its pace, each name
    // simply appearing -- so the cards are dealt over time, not at once.
    const spread = await dealSpread(page);
    expect.soft(spread.dealt, 'cards dealt one at a time').toBe(COUNT);
    expect
      .soft(spread.spanMs, 'ms from the first card to the last')
      .toBeGreaterThan(100);
    await expect(board(page).locator('#cg-waiting')).toBeHidden();
    // Two frames on, past the one a travelling deal waits before it flies.
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    const seated = await board(page)
      .locator('.student.dealt')
      .evaluateAll((rows) =>
        rows.map((r) => (r as HTMLElement).dataset.number),
      );
    expect(
      searched(await animationsMade(page), {
        of: seated,
        what: 'students seated',
      }),
      'animations made for a deal that must not move',
    ).toEqual([]);
  });

  test('at 320px nothing scrolls sideways while students travel', async ({
    page,
  }) => {
    await atViewport(page, { width: 320, height: 640 });
    await openWaitingBoard(page, String(COUNT), '4');
    await startSampler(page);
    await press(page, 'Make Groups');
    await expectDealt(page);
    const { flights } = await stopSampler(page);
    const { travelled, during } = judgedPerStudent(
      flights,
      (f) => f.overflow > 0,
    );
    expect(
      searched(during, { of: travelled, what: 'students seen travelling' }),
      'students during whose flight the board scrolled sideways',
    ).toEqual([]);
  });
});
