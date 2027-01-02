import type { CDPSession, Locator, Page } from '@playwright/test';
import { adb } from '../scripts/adb.mjs';
import { onRealDevice } from './device/device-downloads';

/**
 * Taps the way a visitor's finger does (shyden-labs/shyden.co.uk#996).
 *
 * On the real Android phone, Playwright's `click()` sends mouse events and
 * first scrolls the element into view by protocol, so neither the tap nor the
 * scroll is what a finger does. Here the page is dragged with real touches
 * (CDP `Input.dispatchTouchEvent`) until the point to tap sits inside the
 * view, clear of its top and bottom tenth, with nothing over it; the page is
 * left to come to rest; and the tap is a touch at that point. Nothing falls
 * back to a script scroll or a mouse click: a point that cannot be brought
 * into view, or that another element covers, fails the test, naming why. The
 * iPhone run does the same through WebDriverAgent
 * (`tests/device/ios/interaction.ts`).
 *
 * On the desktop engines, real mouse wheel turns bring the element into view
 * the same way, never a protocol or page-script scroll (#1004), and the tap
 * is then Playwright's real `click()`.
 */

/** Drags allowed beyond the ones the distance itself needs. */
export const SPARE_SWIPES = 6;
/** A drag moves at most this share of the view, so it never overshoots. */
const SWIPE_SHARE = 0.6;
/** Shorter drags than this are read by Chrome as a tap, not a scroll. */
const MIN_SWIPE_PX = 40;
/** The tap point must sit this share of the view clear of its top and bottom. */
const EDGE_SHARE = 0.1;
/** A drag that moves the point less than this has stopped moving it. */
export const STILL_PX = 4;

/**
 * The wheel or finger distance that takes the page past an edge `px` away:
 * scrollOver accepts a turn that lands within STILL_PX of what it asked, and
 * WebKit landed 1.4 px short of a turn asked 1 px past the homepage band, so
 * the band stayed 0.42 px on screen (#1531). Asking one whole pixel more than
 * that tolerance puts every accepted landing past the edge.
 */
export function beyond(px: number): number {
  const reach = Math.ceil(Math.abs(px)) + STILL_PX + 1;
  return px < 0 ? -reach : reach;
}
/** Touch moves per drag, and the pause before the finger lifts (no fling). */
const DRAG_STEPS = 10;
const DRAG_HOLD_MS = 120;
const DRAG_STEP_MS = 16;
/** A flick: few, fast moves and no hold, for a point more than two views away. */
const FLICK_STEPS = 4;
const FLICK_STEP_MS = 8;
const FLICK_BEYOND_VIEWS = 2;

export interface Prepared {
  /** The point to tap, in the view's coordinates. */
  point: { x: number; y: number };
  viewTop: number;
  viewHeight: number;
  viewWidth: number;
  /** The point is inside the view. */
  inView: boolean;
  /** The element's whole box is inside the view. */
  boxInView: boolean;
  /** What a finger at the point would touch instead, or null. */
  hit: string | null;
  /** A field has the focus, so its on-screen keyboard may be up. */
  keyboard: boolean;
}

/**
 * On a desktop engine, true while the element is not wholly in view (a click
 * would then scroll it by protocol) or is covered. Unlike a finger, a click
 * needs no margin from the view's edges: a fixed bar's button sits in one
 * (#1004).
 */
export function wheelMustMove(p: Prepared): boolean {
  return !p.boxInView || p.hit !== null;
}

/** True while the point is out of view, too near an edge, or covered. */
export function mustMove(p: Prepared): boolean {
  if (!p.inView || p.hit !== null) return true;
  const edge = p.viewHeight * EDGE_SHARE;
  return (
    p.point.y < p.viewTop + edge || p.point.y > p.viewTop + p.viewHeight - edge
  );
}

const reachOf = (p: Prepared): number => p.viewHeight * SWIPE_SHARE;
const needOf = (p: Prepared): number =>
  p.point.y - (p.viewTop + p.viewHeight / 2);

/** The drags a point may take: as many as its distance needs, and six more. */
export function swipeCeiling(p: Prepared): number {
  return Math.ceil(Math.abs(needOf(p)) / reachOf(p)) + SPARE_SWIPES;
}

/**
 * One drag that moves the point toward the middle of the view: the finger
 * travels up the page to bring content below into view, down for content
 * above, near the view's right-hand edge.
 */
export function planSwipe(p: Prepared): {
  from: { x: number; y: number };
  to: { x: number; y: number };
} {
  const need = needOf(p);
  const distance =
    Math.sign(need) *
    Math.max(MIN_SWIPE_PX, Math.min(Math.abs(need), reachOf(p)));
  const x = Math.round(p.viewWidth * 0.9);
  const middle = p.viewTop + p.viewHeight / 2;
  return {
    from: { x, y: Math.round(middle + distance / 2) },
    to: { x, y: Math.round(middle - distance / 2) },
  };
}

/** What moves the page: a finger's drag on the phone, the mouse wheel elsewhere. */
export type ScrollInput = 'swipe' | 'wheel';

const INPUT_NAMES: Record<ScrollInput, { one: string; many: string }> = {
  swipe: { one: 'a real swipe', many: 'real swipes' },
  wheel: { one: 'a real wheel turn', many: 'real wheel turns' },
};

/** Why a tap cannot be made once the drags have stopped, or null when it can. */
/** Where the point is against the view, as every failure here names it. */
const whereOf = (p: Prepared): string =>
  `(the point is at y ${Math.round(p.point.y)}, the view is ${Math.round(p.viewHeight)} tall)`;

export function whyNotTappable(
  selector: string,
  p: Prepared,
  swipes: number,
  ceiling: number,
  input: ScrollInput = 'swipe',
): string | null {
  const where = whereOf(p);
  const named = INPUT_NAMES[input];
  if (!p.inView)
    return swipes >= ceiling
      ? `${selector} did not come into view after ${ceiling} ${named.many} ${where}`
      : `${selector} did not come into view: ${named.one} no longer moves it ${where}`;
  if (p.hit !== null)
    return `${selector} is covered: a finger there would touch ${p.hit}`;
  return null;
}

export class TapNotPossibleError extends Error {
  override name = 'TapNotPossibleError';
}

const sessions = new WeakMap<Page, Promise<CDPSession>>();
function session(page: Page): Promise<CDPSession> {
  const found = sessions.get(page) ?? page.context().newCDPSession(page);
  sessions.set(page, found);
  return found;
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The clock the helper waits on: the test process's own, never the page's.
 * A test that installs Playwright's clock freezes the page's
 * `requestAnimationFrame` and `Date.now()`, so a wait timed inside the page
 * never ends there (#1044).
 */
export interface WaitClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}
const ownClock: WaitClock = { now: () => Date.now(), sleep: wait };

/** Samples in a row that must match for the element and page to be at rest. */
export const STILL_SAMPLES = 6;
/** Time between two samples: about one frame. */
export const STILL_GAP_MS = 16;
/** How long the element and page may take to come to rest. */
export const STILL_CEILING_MS = 3_000;

/**
 * Samples a shape until it matches itself STILL_SAMPLES times in a row, or the
 * ceiling passes on the given clock.
 */
export async function waitUntilStill(
  sample: () => Promise<string>,
  {
    gapMs,
    ceilingMs,
    clock,
  }: { gapMs: number; ceilingMs: number; clock: WaitClock },
): Promise<{ still: boolean; waitedMs: number }> {
  const started = clock.now();
  let last = await sample();
  let still = 0;
  for (;;) {
    await clock.sleep(gapMs);
    const now = await sample();
    still = now === last ? still + 1 : 0;
    last = now;
    const waitedMs = clock.now() - started;
    if (still >= STILL_SAMPLES) return { still: true, waitedMs };
    if (waitedMs >= ceilingMs) return { still: false, waitedMs };
  }
}

/**
 * How long a wheel turn's scroll may take to start. CI's WebKit lands it late
 * (#1004): 2-184 ms over 436 turns, and once 1,039 ms, which a 1,000 ms
 * ceiling failed (#1235, deploy-dev run 44786623542). About three times the
 * slowest start measured.
 */
export const MOVE_CEILING_MS = 3_000;

/**
 * How long a turn that missed its ceiling is watched, with no further input,
 * only to name whether its scroll began late or never (#1235). Ceiling plus
 * watch is 6 s, what a turn that can move nothing (a page at its end, #1237)
 * already cost.
 */
export const LATE_WATCH_MS = 3_000;

/**
 * Samples a shape until it differs from `from`, the shape before an input, or
 * the ceiling passes on the given clock. `differs` says what counts as moved:
 * any change, unless given.
 */
export async function waitUntilMoved<T>(
  sample: () => Promise<T>,
  from: T,
  {
    gapMs,
    ceilingMs,
    clock,
    differs = (now, before) => now !== before,
  }: {
    gapMs: number;
    ceilingMs: number;
    clock: WaitClock;
    differs?: (now: T, before: T) => boolean;
  },
): Promise<{ moved: boolean; waitedMs: number }> {
  const started = clock.now();
  for (;;) {
    const waitedMs = clock.now() - started;
    if (differs(await sample(), from)) return { moved: true, waitedMs };
    if (waitedMs >= ceilingMs) return { moved: false, waitedMs };
    await clock.sleep(gapMs);
  }
}

/** Where the element and the page are: what a still or moved check compares. */
const shapeOf = (target: Locator): Promise<string> =>
  target.evaluate((el) => {
    const vv = window.visualViewport;
    const b = el.getBoundingClientRect();
    return [
      b.x,
      b.y,
      b.width,
      b.height,
      vv ? vv.offsetTop : 0,
      vv ? vv.height : window.innerHeight,
      window.scrollX,
      window.scrollY,
      // How far the page can scroll down: where a turn past the end stops.
      document.documentElement.scrollHeight - window.innerHeight,
    ].join(',');
  });

/**
 * How far the page has moved down since `before`, and how far a turn of `dy`
 * from there can move it, clamped to the page's top and end (#1448).
 */
export function travel(
  now: string,
  before: string,
  dy: number,
): { moved: number; wanted: number } {
  const a = now.split(',').map(Number);
  const b = before.split(',').map(Number);
  const startY = b[7]!;
  const end = Math.max(0, b[8]!);
  const wanted = Math.min(end, Math.max(0, startY + dy)) - startY;
  return { moved: a[7]! - startY, wanted };
}

/**
 * True once the page has covered a turn of `dy`, within STILL_PX: the end of a
 * wheel scroll, which one still frame is not. CI's WebKit held a frame 8 px
 * into a 59 px turn, long enough to pass for rest (#1448).
 */
export function travelled(now: string, before: string, dy: number): boolean {
  const { moved, wanted } = travel(now, before, dy);
  return Math.abs(wanted - moved) < STILL_PX;
}

/**
 * True once a wheel turn's scroll has begun: the element or the page has
 * travelled at least STILL_PX between two shapes. A smaller change is a
 * restyle, not a scroll: a theme switch shifted the page by 1 px while
 * WebKit had not yet begun a turn's scroll, and ended the wait (#1296).
 */
export function scrolled(now: string, before: string): boolean {
  const a = now.split(',').map(Number);
  const b = before.split(',').map(Number);
  // The element's y, then the page's scrollX and scrollY.
  return [1, 6, 7].some((i) => Math.abs(a[i]! - b[i]!) >= STILL_PX);
}

/**
 * Waits for the element AND the page to come to rest (a sticky element holds
 * still while the page behind it still coasts, and a tap then only stops the
 * scroll), then measures the point to tap and what a finger there would touch.
 * Fails at STILL_CEILING_MS, naming the wait, when they never come to rest.
 */
async function prepare(
  target: Locator,
  offset: { x: number; y: number } | undefined,
): Promise<Prepared> {
  const { still, waitedMs } = await waitUntilStill(() => shapeOf(target), {
    gapMs: STILL_GAP_MS,
    ceilingMs: STILL_CEILING_MS,
    clock: ownClock,
  });
  if (!still)
    throw new TapNotPossibleError(
      `${String(target)} and the page did not come to rest: ${STILL_SAMPLES} matching samples ${STILL_GAP_MS} ms apart were not seen within ${waitedMs} ms`,
    );
  return measure(target, offset);
}

/** The point to tap and what a finger there would touch, read once. */
function measure(
  target: Locator,
  offset: { x: number; y: number } | undefined,
): Promise<Prepared> {
  return target.evaluate(
    (el, { offset }) => {
      const vv = window.visualViewport;
      const v = {
        top: vv ? vv.offsetTop : 0,
        left: vv ? vv.offsetLeft : 0,
        height: vv ? vv.height : window.innerHeight,
        width: vv ? vv.width : window.innerWidth,
      };
      const describe = (node: Element) =>
        node.tagName.toLowerCase() +
        (node.id ? `#${node.id}` : '') +
        (typeof node.className === 'string' && node.className.trim()
          ? `.${node.className.trim().split(/\s+/).join('.')}`
          : '');
      const r = el.getBoundingClientRect();
      const point = {
        x: r.x + (offset ? offset.x : r.width / 2),
        y: r.y + (offset ? offset.y : r.height / 2),
      };
      const inView =
        point.x >= v.left &&
        point.x <= v.left + v.width &&
        point.y >= v.top &&
        point.y <= v.top + v.height;
      const boxInView =
        r.left >= v.left &&
        r.right <= v.left + v.width &&
        r.top >= v.top &&
        r.bottom <= v.top + v.height;
      let hit: string | null = null;
      if (inView) {
        const top = document.elementFromPoint(point.x, point.y);
        const labels =
          'labels' in el
            ? Array.from((el as HTMLInputElement).labels ?? [])
            : [];
        if (top === null) hit = 'nothing (the point is outside the page)';
        else if (
          top !== el &&
          !el.contains(top) &&
          !labels.some((l) => l === top || l.contains(top))
        )
          hit = describe(top);
      }
      const active = document.activeElement;
      const typing =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable);
      return {
        point,
        viewTop: v.top,
        viewHeight: v.height,
        viewWidth: v.width,
        inView,
        boxInView,
        hit,
        keyboard: typing,
      };
    },
    { offset },
  );
}

/**
 * One real drag: a finger down, moved in steps, held still, lifted. A flick
 * moves fast and lifts at once, so the page coasts on, as a visitor's thumb
 * sends a long page past (measured: 40+ careful drags to cross 19,000 px ran
 * past a test's 30 s).
 */
async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  flick = false,
): Promise<void> {
  const steps = flick ? FLICK_STEPS : DRAG_STEPS;
  const cdp = await session(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [from],
  });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: Math.round(from.x + ((to.x - from.x) * i) / steps),
          y: Math.round(from.y + ((to.y - from.y) * i) / steps),
        },
      ],
    });
    await wait(flick ? FLICK_STEP_MS : DRAG_STEP_MS);
  }
  if (!flick) await wait(DRAG_HOLD_MS);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

/**
 * Closes the on-screen keyboard the way a visitor does, with the phone's
 * Back key, sent only once Android itself says the keyboard is shown (Back
 * with no keyboard up would leave the page).
 */
function closeKeyboard(): boolean {
  const shown = /mInputShown=true/.test(
    // Filtered on the phone: the whole dump overflows adb's output buffer.
    adb(['shell', 'dumpsys input_method | grep mInputShown || true']),
  );
  if (shown) adb(['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
  return shown;
}

/**
 * One wheel turn covering the whole distance that brings the point to the
 * middle of the view, like a trackpad flick (Shyden, 2026-11-19, #1004); then
 * waits for the engine to start the scroll, which CI's WebKit does late.
 * The mouse is moved over the view first, near its right-hand edge, so the
 * turn scrolls what a visitor's pointer there would scroll.
 *
 * Returns null when the scroll began within its ceiling. Otherwise it watches
 * on, sending nothing, and returns what it saw, so the failure says whether
 * the engine started the scroll late or never (#1235).
 */
async function wheelTurn(
  target: Locator,
  p: Prepared,
): Promise<MissedTurn | null> {
  const page = target.page();
  const need = needOf(p);
  const before = await shapeOf(target);
  const sample = () => shapeOf(target);
  const watch = (ceilingMs: number) =>
    waitUntilMoved(sample, before, {
      gapMs: STILL_GAP_MS,
      ceilingMs,
      clock: ownClock,
      differs: scrolled,
    });
  await page.mouse.move(
    Math.round(p.viewWidth * 0.9),
    Math.round(p.viewTop + p.viewHeight / 2),
  );
  const dy =
    Math.sign(need) * Math.max(MIN_SWIPE_PX, Math.round(Math.abs(need)));
  await page.mouse.wheel(0, dy);
  const first = await watch(MOVE_CEILING_MS);
  if (first.moved) {
    // Then for the whole turn: a frame held part-way reads as rest, and a
    // second turn sent then lands on top of this one's remainder (#1487,
    // the same hold #1448 met in scrollOver).
    let last = before;
    const whole = await waitUntilMoved(
      async () => (last = await sample()),
      before,
      {
        gapMs: STILL_GAP_MS,
        ceilingMs: MOVE_CEILING_MS,
        clock: ownClock,
        differs: (now) => travelled(now, before, dy),
      },
    );
    if (!whole.moved) {
      const t = travel(last, before, dy);
      throw new TapNotPossibleError(
        `${String(target)}: the page moved ${t.moved} of ${t.wanted} px the wheel turn asked for within ${MOVE_CEILING_MS} ms`,
      );
    }
    return null;
  }
  const later = await watch(LATE_WATCH_MS);
  return later.moved
    ? {
        late: true,
        note: `did not move it within ${MOVE_CEILING_MS} ms: it began moving ${first.waitedMs + later.waitedMs} ms after the turn`,
      }
    : {
        late: false,
        note: `no longer moves it: nothing moved in the ${MOVE_CEILING_MS + LATE_WATCH_MS} ms after the turn`,
      };
}

/** A wheel turn that missed its ceiling: whether it began late, in words. */
interface MissedTurn {
  late: boolean;
  note: string;
}

/**
 * Moves the page with real input until the point can be tapped, or fails
 * naming why: real touch drags on the phone, real wheel turns elsewhere.
 */
async function bringIntoView(
  target: Locator,
  offset: { x: number; y: number } | undefined,
  forATap: boolean,
  input: ScrollInput = 'swipe',
): Promise<Prepared> {
  const page = target.page();
  const selector = String(target);
  // The wheel also moves a point something covers (a sticky header) toward
  // the middle, for a scroll as for a tap; only a tap fails on a cover.
  const moves = (q: Prepared) =>
    input === 'wheel'
      ? wheelMustMove(q)
      : forATap
        ? mustMove(q)
        : mustMove({ ...q, hit: null });
  // On a desktop engine a point already in view needs no turn: one read
  // decides it, and Playwright's click keeps its own wait for a still,
  // uncovered element. Waiting for rest on every tap tripled the WebKit
  // suite's longest tests (#1004).
  if (input === 'wheel') {
    const first = await measure(target, offset);
    if (!moves(first)) return first;
  }
  let p = await prepare(target, offset);
  // A field has the focus: ask Android whether its keyboard is up (the
  // page cannot tell reliably: Chrome may shrink the window with it).
  if (input === 'swipe' && p.keyboard && closeKeyboard())
    p = await prepare(target, offset);
  const ceiling = swipeCeiling(p);
  let swipes = 0;
  let missed: MissedTurn | null = null;
  const missedWhy = (q: Prepared, turn: MissedTurn) =>
    `${selector} did not come into view: ${INPUT_NAMES.wheel.one} ${turn.note} ${whereOf(q)}`;
  while (moves(p) && swipes < ceiling) {
    const before = p.point.y;
    if (input === 'wheel') {
      missed = await wheelTurn(target, p);
      // A scroll that began only after its ceiling is #1235's evidence, so it
      // fails even where the point ended up tappable.
      if (missed?.late)
        throw new TapNotPossibleError(
          missedWhy(await prepare(target, offset), missed),
        );
    } else {
      const { from, to } = planSwipe(p);
      await drag(
        page,
        from,
        to,
        Math.abs(needOf(p)) > p.viewHeight * FLICK_BEYOND_VIEWS,
      );
    }
    swipes++;
    p = await prepare(target, offset);
    if (Math.abs(p.point.y - before) < STILL_PX) break;
  }
  const why = whyNotTappable(
    selector,
    forATap ? p : { ...p, hit: null },
    swipes,
    ceiling,
    input,
  );
  // A turn that moved nothing stops the loop like any other still page: the
  // point may already be tappable, on a page at its end (#1237). Only when it
  // is out of view does the failure carry what the watch saw (#1235).
  if (why !== null)
    throw new TapNotPossibleError(
      missed !== null && !p.inView ? missedWhy(p, missed) : why,
    );
  return p;
}

/** A touch down and up at one point of the view. */
async function touchAt(page: Page, x: number, y: number): Promise<void> {
  const cdp = await session(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

export interface TapOptions {
  /** A point inside the element, from its top-left corner, as `click({ position })`. */
  position?: { x: number; y: number };
  /**
   * The page runs no script (a test under `@javascript-blocked`, #1047), so no listener can
   * report where the touch landed. The touch is as real; its landing is proved by what the
   * test asserts next (a field's value, the URL a submit wrote), never skipped.
   */
  byEffect?: boolean;
}

/**
 * A real tap on the phone. Everywhere else, real wheel turns bring the
 * element into view (#1004), then Playwright's real `click()`, which keeps
 * its own checks that the element is enabled, still and not covered.
 */
export async function tapOn(
  target: Locator,
  options: TapOptions = {},
): Promise<void> {
  if (!onRealDevice()) {
    await target.waitFor({ state: 'visible' });
    await bringIntoView(target, options.position, false, 'wheel');
    await target.click(options.position ? { position: options.position } : {});
    return;
  }
  await target.waitFor({ state: 'visible' });
  const { point } = await bringIntoView(target, options.position, true);
  if (options.byEffect) {
    await touchAt(target.page(), point.x, point.y);
    return;
  }
  await armLanding(target);
  await touchAt(target.page(), point.x, point.y);
  const why = await landed(target.page());
  if (why !== null)
    throw new TapNotPossibleError(
      `a real tap on ${String(target)} at (${Math.round(point.x)}, ${Math.round(point.y)}) did not land: ${why}`,
    );
}

/** A tap that reaches nothing within this long did not land. */
export const LANDING_CEILING_MS = 2_000;

/**
 * Listens for what the coming touch reaches: its pointerdown names a stray
 * target, and only a trusted click on the element counts as landed. A touch
 * Chrome takes as stopping a scroll still sends pointerdown, but no click.
 */
async function armLanding(target: Locator): Promise<void> {
  await target.evaluate((el) => {
    const record: {
      at: string | null;
      stray: string | null;
      clicked: boolean;
    } = {
      at: null,
      stray: null,
      clicked: false,
    };
    (window as unknown as { __realTouch: typeof record }).__realTouch = record;
    const labels =
      'labels' in el ? Array.from((el as HTMLInputElement).labels ?? []) : [];
    document.addEventListener(
      'pointerdown',
      (e) => {
        const t = e.target as Element;
        const mine =
          t === el ||
          el.contains(t) ||
          labels.some((l) => l === t || l.contains(t));
        if (mine && e.isTrusted && e.pointerType === 'touch') record.at = 'ok';
        else
          record.stray = `${t.tagName.toLowerCase()}${t.id ? `#${t.id}` : ''} (${e.pointerType}, trusted ${e.isTrusted})`;
      },
      { capture: true, once: true },
    );
    document.addEventListener(
      'click',
      (e) => {
        const t = e.target as Element;
        const mine =
          t === el ||
          el.contains(t) ||
          labels.some((l) => l === t || l.contains(t));
        if (mine && e.isTrusted) record.clicked = true;
      },
      { capture: true, once: true },
    );
  });
}

/**
 * Null once the armed touch reached the element as a trusted touch, else
 * why not. A tap that sends the page elsewhere has landed on something that
 * navigates, so a page torn down before the read counts as landed.
 */
async function landed(page: Page): Promise<string | null> {
  const started = ownClock.now();
  try {
    for (;;) {
      const record = await page.evaluate(
        () =>
          (window as unknown as { __realTouch?: LandingRecord }).__realTouch,
      );
      const verdict = landingVerdict(
        record,
        ownClock.now() - started,
        LANDING_CEILING_MS,
      );
      if (verdict !== 'wait') return verdict;
      await ownClock.sleep(STILL_GAP_MS);
    }
  } catch (error) {
    if (
      /context was destroyed|navigation|Target page.*closed/i.test(
        String(error),
      )
    )
      return null;
    throw error;
  }
}

/** What the armed listeners saw of the coming touch. */
export interface LandingRecord {
  at: string | null;
  stray: string | null;
  clicked: boolean;
}

/**
 * Null once a trusted click reached the element, why not once that is known,
 * or 'wait' while nothing has arrived inside the ceiling.
 */
export function landingVerdict(
  record: LandingRecord | undefined,
  elapsedMs: number,
  ceilingMs: number,
): string | null | 'wait' {
  if (record?.clicked) return null;
  if (record?.stray) return `the touch reached ${record.stray} instead`;
  if (elapsedMs <= ceilingMs) return 'wait';
  return record?.at === 'ok'
    ? `the touch reached it but no click followed within ${ceilingMs / 1000} s (Chrome may have taken it as stopping a scroll)`
    : `no touch reached it within ${ceilingMs / 1000} s`;
}

/**
 * A real tap at a point of the view, with no wait for any element: a touch
 * on the phone, Playwright's real `mouse.click` everywhere else.
 */
export async function tapAt(page: Page, x: number, y: number): Promise<void> {
  if (!onRealDevice()) {
    await page.mouse.click(x, y);
    return;
  }
  await touchAt(page, x, y);
}

/** Two real taps in a row on the phone, Playwright's real `dblclick()` everywhere else. */
export async function doubleTapOn(target: Locator): Promise<void> {
  if (!onRealDevice()) {
    await target.dblclick();
    return;
  }
  await tapOn(target);
  await tapOn(target);
}

/**
 * Brings an element into view with no tap: real drags on the phone, real
 * wheel turns everywhere else (#1004).
 */
export async function scrollToOn(target: Locator): Promise<void> {
  await target.waitFor({ state: 'visible' });
  await bringIntoView(
    target,
    undefined,
    false,
    onRealDevice() ? 'swipe' : 'wheel',
  );
}

/**
 * Scrolls the page by `dy` px with the target under the input, the way that
 * target's visitor does (#1048): the real mouse wheel over it on a desktop
 * engine, once real wheel turns have brought it into view (#1004), and a real
 * finger dragged from its centre the opposite way on the phone (a finger
 * pulled up the screen sends the page down).
 */
export async function scrollOver(target: Locator, dy: number): Promise<void> {
  if (!onRealDevice()) {
    const { point } = await bringIntoView(target, undefined, false, 'wheel');
    const page = target.page();
    await page.mouse.move(Math.round(point.x), Math.round(point.y));
    const before = await shapeOf(target);
    await page.mouse.wheel(0, dy);
    // The wheel returns before the page has scrolled, and CI's WebKit starts
    // the scroll late (#1004): wait for it to start, then for it to come to
    // rest, so the caller reads where it landed.
    await waitUntilMoved(() => shapeOf(target), before, {
      gapMs: STILL_GAP_MS,
      ceilingMs: MOVE_CEILING_MS,
      clock: ownClock,
      differs: scrolled,
    });
    // Then for the whole turn: a smooth scroll can hold a frame part-way
    // (#1448), so rest is the distance covered, not one still frame.
    let last = before;
    const { moved } = await waitUntilMoved(
      async () => (last = await shapeOf(target)),
      before,
      {
        gapMs: STILL_GAP_MS,
        ceilingMs: MOVE_CEILING_MS,
        clock: ownClock,
        differs: (now) => travelled(now, before, dy),
      },
    );
    if (!moved) {
      const t = travel(last, before, dy);
      throw new TapNotPossibleError(
        `${String(target)}: the page moved ${t.moved} of ${t.wanted} px the wheel turn asked for within ${MOVE_CEILING_MS} ms`,
      );
    }
    await prepare(target, undefined);
    return;
  }
  const box = await target.boundingBox();
  if (box === null)
    throw new TapNotPossibleError(
      `${String(target)} has no box to put a finger on`,
    );
  // A finger starts on the screen (#1241): the element is brought into view
  // with real swipes first, as the wheel path brings it under the mouse.
  // Measured on the phone, a drag from the heading's centre 3,673 px above
  // the screen left the page 64 px short of its top. Only a point off the
  // screen is moved: the caller sized dy from where the element is, and the
  // swipe path's edge rule would move one near an edge.
  const seen = await measure(target, undefined);
  if (!seen.inView) await bringIntoView(target, undefined, false, 'swipe');
  await strokesOver(target, dy);
}

/** Strokes allowed to cover one scrollOver distance on the phone. */
const SCROLL_OVER_STROKES = 6;

/**
 * Covers dy with finger strokes that start and end on the screen (#1242).
 * Each starts on the element where it is on screen, else at the edge the
 * finger moves away from; after each, the page's own scroll position says how
 * far it went, and the next stroke is what is left plus the touch slop the
 * last one lost (measured 7.86 px on the phone, #1243). It stops when the
 * distance is covered or the page moves no further (its end).
 */
async function strokesOver(target: Locator, dy: number): Promise<void> {
  const page = target.page();
  const scrollY = () => page.evaluate(() => window.scrollY);
  const settled = async () => {
    await waitUntilStill(async () => String(await scrollY()), {
      gapMs: STILL_GAP_MS,
      ceilingMs: STILL_CEILING_MS,
      clock: ownClock,
    });
    return scrollY();
  };
  let moved = 0;
  let slop = 0;
  for (let stroke = 0; stroke < SCROLL_OVER_STROKES; stroke++) {
    const left = dy - moved;
    if (Math.abs(left) < 1) return;
    const dir = Math.sign(left);
    const q = await measure(target, undefined);
    const top = q.viewTop;
    const bottom = q.viewTop + q.viewHeight;
    const want = Math.abs(left) + slop;
    let fromY = q.inView ? q.point.y : dir > 0 ? bottom : top;
    if ((dir > 0 ? fromY - top : bottom - fromY) < Math.min(want, MIN_SWIPE_PX))
      fromY = dir > 0 ? bottom : top;
    const room = dir > 0 ? fromY - top : bottom - fromY;
    const length = Math.min(want, room);
    const from = { x: Math.round(q.point.x), y: Math.round(fromY) };
    const to = { x: from.x, y: Math.round(fromY - dir * length) };
    const before = await scrollY();
    await drag(page, from, to);
    const went = (await settled()) - before;
    if (Math.abs(went) < 1) return;
    moved += went;
    slop = Math.max(0, Math.abs(from.y - to.y) - Math.abs(went));
  }
}

/**
 * Goes Back the way the visitor does (#1048): the phone's own Back key on the
 * phone, the browser's history Back everywhere else. It waits only for the
 * navigation to commit: a page restored from the back-forward cache fires no
 * `load`, which held a `goBack()` to its 30 s timeout on the phone (#807).
 */
export async function backOn(page: Page): Promise<void> {
  if (!onRealDevice()) {
    await page.goBack({ waitUntil: 'commit' });
    return;
  }
  adb(['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
}

/**
 * Sets a checkbox or radio the way a finger does: a tap when it is not
 * already as wanted, then the state read back. Elsewhere, Playwright's real
 * `check()`/`uncheck()`/`setChecked()`.
 */
export async function setCheckedOn(
  target: Locator,
  checked = true,
): Promise<void> {
  if (!onRealDevice()) {
    await target.setChecked(checked);
    return;
  }
  if ((await target.isChecked()) !== checked) await tapOn(target);
  if ((await target.isChecked()) !== checked)
    throw new TapNotPossibleError(
      `a real tap on ${String(target)} left it ${checked ? 'unchecked' : 'checked'}`,
    );
}
