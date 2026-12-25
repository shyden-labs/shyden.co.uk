import { present } from '../../src/lib/present';
import { itemAt } from '../../src/lib/item-at.ts';
import { tabTo } from '../tab-to';
import { setCheckedOn, tapAt, tapOn } from '../real-touch';
import { typeInto } from '../real-typing';
import { openBoard } from '../board-settled';
import { test, expect } from './fixtures';
import { GROUP_ONLY } from '../group-tags';
import { chooseSpeed, makeGroups } from '../make-groups';
import {
  withGroups,
  rosterForSpillover,
  rosterOf,
  namesByGroup,
  buildRoster,
  giveEveryoneASex,
  refuseFullscreen,
  holdFirstGrantUntilTheNext,
  holdTheTidyUpExit,
  openWaitingBoard,
  leaveBoard,
  contrastRatio,
} from './helpers';
import { searched } from '../source-files';
import { FLOOR_PX } from '../../src/scripts/projector';
import { measureBoard, measureCover } from '../board-geometry';
import { coverGaps } from '../device-pixels';
import { recorded, shoot } from './evidence';
import { atViewport, measuredViewport } from '../viewport-at';
import { eachWidth } from '../each-width';
import { rectAtLeast44Soft } from '../viewport';
import { THEMES } from '../palette';
import { emulateTheme } from '../themes';
import {
  installSourceRecorder,
  markSources,
  markedStillSounding,
} from './audio-sources';

test.use(recorded);

/**
 * Stage 5, Task 5. The projector view. Z-01…Z-06, Z-10…Z-20, Z-24.
 *
 * The board MOVES `#cg-results` rather than copying it, so several claims
 * here are about one element being in two places at different times -- see
 * projector.ts's own doc comment for why that is the design rather than an
 * implementation detail.
 *
 * `#cg-results`, never `#cg-groups`: that id belongs to the "how many
 * groups" number input. The plan's own snippet for this task used the wrong
 * one twice, the fifth and sixth occurrence across stages 3-5.
 */

const bar = (page: import('@playwright/test').Page) =>
  page.locator('#cg-board-bar');

/**
 * Wait for the bar to fade.
 *
 * Explicit, generous timeout because this waits on a PRODUCT TIMER of
 * 2500ms (`FADE_AFTER_MS`, src/scripts/projector.ts) and the default
 * assertion window is 5000ms -- barely 2x headroom. That is enough on an
 * idle laptop and not enough on one also driving 350 tests on a real phone,
 * where it failed exactly once in the full gauntlet and never in a
 * standalone run. Still condition-based: it waits for the class, never for
 * a fixed time.
 */
const expectFaded = (page: import('@playwright/test').Page) =>
  expect.soft(bar(page)).toHaveClass(/faded/, { timeout: 15000 });

/** Fails, naming why, on an engine with no element fullscreen to race (#1048). */
const expectElementFullscreen = async (
  page: import('@playwright/test').Page,
) => {
  expect(
    await page.evaluate(() => 'requestFullscreen' in Element.prototype),
    'this engine has no element fullscreen (Element.prototype.requestFullscreen), so there is no grant to race',
  ).toBe(true);
};

/**
 * Wait until the page can actually be clicked again after leaving the board.
 *
 * Chromium GRANTS fullscreen here, and coming back out of it is not
 * instantaneous: for a moment the DOM already reports
 * `fullscreenElement === null` and the board is already `hidden`, but the
 * compositor has not finished, and a hit test at any coordinate still
 * returns `<html>`. That is a browser characteristic, not a product defect
 * -- `exitFullscreen` is asynchronous by specification and nothing on the
 * page can make it otherwise.
 *
 * Condition-based, never a sleep: this waits for the exact fact the next
 * click depends on -- that the button is the topmost element at its own
 * centre -- rather than for a number of milliseconds that would be wrong on
 * a slower machine.
 */
const clickable = async (
  page: import('@playwright/test').Page,
  selector: string,
) => {
  await page.waitForFunction((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el || el.hidden) return false;
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    );
    return el.contains(top) || el === top;
  }, selector);
};

test.describe('the projector view', () => {
  // #743 AC1: the board can be put up before a shuffle, to deal with the
  // class watching, so its button follows the page's own Shuffle -- the
  // same fact, both ways -- rather than waiting for groups to exist.
  test('the button is there whenever the page Shuffle can run, and not otherwise', async ({
    page,
  }) => {
    const open = page.getByRole('button', { name: 'Full screen', exact: true });
    // getByRole leaves hidden elements out, so a hidden button can never
    // count 1 through `open`; the absence checks read the page's own button
    // by id. A name match with includeHidden also finds the closed board's
    // "Exit full screen", since names match by substring unless exact.
    const openEvenHidden = page.locator('#cg-board-open');
    const go = page.locator('#cg-go');
    await page.goto('/classroom-groups');
    await expect(go).toBeEnabled();
    await expect(open).toBeVisible();
    await typeInto(page.locator('#cg-count'), '25');
    await typeInto(page.locator('#cg-numbers-absent'), '26');
    await expect(go).toBeDisabled();
    await expect(openEvenHidden).toHaveCount(1);
    await expect(openEvenHidden).toBeHidden();
    await typeInto(page.locator('#cg-numbers-absent'), '7');
    await expect(go).toBeEnabled();
    await expect(open).toBeVisible();
  });

  test('a refused requestFullscreen lands in the overlay, not in nothing', async ({
    page,
  }) => {
    await refuseFullscreen(page);
    await withGroups(page);
    await openBoard(page);
    await expect(page.locator('#cg-board')).toBeVisible();
    // The viewport is read from the PAGE, not from `page.viewportSize()`.
    // On a real device over CDP there is no emulated viewport and that
    // returns `null` -- found on the real Android gauntlet, where this was
    // the only failure in 339. And it is judged in device pixels, not
    // against `innerHeight` to half a CSS pixel: `innerHeight` is the
    // window's height FLOORED, so the real phone's 1084 device pixels
    // (309.714 CSS px at a ratio of 3.5) read as 309 and failed a board that
    // covered the screen exactly (#837).
    const cover = await page.evaluate(measureCover);
    const { checked, gaps } = coverGaps(cover);
    expect(
      searched(gaps, {
        of: checked,
        what: 'checks of the board against the window',
      }),
      JSON.stringify(cover),
    ).toEqual([]);
    // …and the groups are actually ON it, which is the point of falling
    // back rather than merely showing an empty layer.
    await expect(page.locator('#cg-board #cg-results')).toBeVisible();
  });

  // One showing, walked once: nothing of the page behind it, the bar fading,
  // waking to a tap, and its Exit still there to tap when faded.
  test('the board shows no page chrome, and its bar fades, wakes to a tap, and leaves by Exit', async ({
    page,
  }) => {
    await withGroups(page);
    await openBoard(page);
    // The board covers the page rather than hiding its parts one at a time,
    // so this asserts what a teacher can SEE and reach: nothing behind the
    // overlay is visible at the board's own coordinates, and the page
    // cannot be scrolled out from under it.
    await expect.soft(page.locator('#cg-board')).toBeVisible();
    expect
      .soft(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).overflow,
        ),
      )
      .toBe('hidden');
    const boardZ = await page
      .locator('#cg-board')
      .evaluate((board) => getComputedStyle(board).zIndex);
    expect.soft(Number(boardZ)).toBeGreaterThan(0);

    await expectFaded(page); // condition, not a sleep
    await tapOn(page.locator('#cg-board'), { position: { x: 50, y: 300 } });
    await expect.soft(bar(page)).not.toHaveClass(/faded/);
    await expectFaded(page);
    // Faded, the bar is still there to tap: it fades with opacity, never
    // out of reach.
    await tapOn(bar(page).getByRole('button', { name: 'Exit full screen' }));
    await expect.soft(page.locator('#cg-board')).toBeHidden();
  });

  // Split from the test above (#1369): the pointer, a key, and the Tab walk
  // through the faded bar are desktop input.
  test(
    'the faded bar wakes to a pointer and a key, stays reachable by Tab, holds while focused, and Enter leaves',
    {
      tag: '@desktop',
      annotation: {
        type: GROUP_ONLY,
        description:
          'a mouse and a hardware keyboard: the phones have no pointer and no Tab key',
      },
    },
    async ({ page }) => {
      await withGroups(page);
      await openBoard(page);
      await expect(page.locator('#cg-board')).toBeVisible();
      await expectFaded(page);
      // Two moves: a move to where the pointer already is dispatches no
      // event at all, and the pointer starts at (0,0).
      await page.mouse.move(200, 300);
      await page.mouse.move(220, 320);
      await expect.soft(bar(page)).not.toHaveClass(/faded/);
      await expectFaded(page);
      await page.keyboard.press('a');
      await expect.soft(bar(page)).not.toHaveClass(/faded/);

      // Even faded, the bar is still REACHABLE -- it fades with opacity, never
      // out of the tab order. Fading it out of existence would strand a
      // keyboard user mid-Tab with no visible way out.
      await expectFaded(page);
      await tabTo(bar(page).getByRole('button', { name: 'Exit full screen' }));
      await expect.soft(bar(page)).not.toHaveClass(/faded/);

      // It does NOT fade while a control inside it has focus.
      await tabTo(
        bar(page).getByRole('button', { name: 'Shuffle again' }),
        'backwards',
      );
      await expect.soft(bar(page)).not.toHaveClass(/faded/);
      // …and it STAYS that way. A keyboard user must not lose the control
      // they are standing on. Proved by waiting past the same fade delay that
      // hides it otherwise, rather than by asserting once and moving on.
      await page.waitForFunction(
        () =>
          document
            .getElementById('cg-board-bar')
            ?.classList.contains('faded') === false,
        null,
        { timeout: 5000 },
      );
      await expect.soft(bar(page)).not.toHaveClass(/faded/);

      await tabTo(bar(page).getByRole('button', { name: 'Exit full screen' }));
      await page.keyboard.press('Enter');
      await expect.soft(page.locator('#cg-board')).toBeHidden();
    },
  );

  // A stray `fullscreenchange` from a PREVIOUS showing must not close the
  // current one. Entering, leaving at once, and entering again is the
  // sequence that produced it: the first grant lands after the exit, the
  // tidy-up exit fires `fullscreenchange`, and the second board -- already
  // open by then -- closed itself. Found by probing, because the visible
  // symptom was a bar that never faded: there was no board to fade on.
  test('a second showing survives the first one tidying up after itself', async ({
    page,
  }) => {
    await withGroups(page);
    // A bare tap, not `openBoard` (#1429): this test drives the grant race itself, so it must not wait for the board to settle.
    await tapOn(page.getByRole('button', { name: 'Full screen' }));
    // Out immediately, while the grant is still in flight.
    await leaveBoard(page);
    await expect(page.locator('#cg-board')).toBeHidden();
    await clickable(page, '#cg-board-open');

    // A bare tap, not `openBoard` (#1429): this test drives the grant race itself, so it must not wait for the board to settle.
    await tapOn(page.getByRole('button', { name: 'Full screen' }));
    await expect(page.locator('#cg-board')).toBeVisible();
    // …and it STAYS open. The stray event arrives after the fact, so a
    // single assertion the instant it opens would pass either way. Waited
    // out on a condition of the RACE itself -- the browser settling into or
    // out of fullscreen -- rather than on the bar fading, which is a
    // different mechanism and does not fire on a second showing on every
    // device.
    await page.waitForFunction(
      () =>
        document.fullscreenElement !== null ||
        document.getElementById('cg-board')?.hidden === false,
    );
    await expect(page.locator('#cg-board')).toBeVisible();
    await expect(page.locator('#cg-board #cg-results')).toBeVisible();
  });

  // #231. The other order of the same race, and the one a real Android phone
  // gives: the first showing's grant lands only once the board is up again,
  // just ahead of the second showing's own. The fullscreen it brings is the
  // one the board on screen asked for, so the open showing keeps it: undoing
  // it as a leftover took the document out of fullscreen under the second
  // board, and the page's own `fullscreenchange` handler then closed that
  // board with nobody asking. Measured on CPH2653: 7 of 40 runs of the
  // leaving test below.
  test('a grant that lands during the next showing leaves that showing open', async ({
    page,
  }) => {
    // Every target this suite runs on (the desktop engines and Android
    // Chrome) has element fullscreen; an iPhone has none, and runs its own
    // journeys (#1048). An engine without it fails here, naming why.
    await expectElementFullscreen(page);
    await holdFirstGrantUntilTheNext(page);
    await withGroups(page);
    // A bare tap, not `openBoard` (#1429): this test drives the grant race itself, so it must not wait for the board to settle.
    await tapOn(page.getByRole('button', { name: 'Full screen' }));
    await leaveBoard(page);
    await expect(page.locator('#cg-board')).toBeHidden();
    await clickable(page, '#cg-board-open');
    const race = () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __fullscreenRace: { answered: number; exitsAsked: number };
            }
          ).__fullscreenRace,
      );
    const { exitsAsked: exitsBefore } = await race();

    // A bare tap, not `openBoard` (#1429): this test drives the grant race itself, so it must not wait for the board to settle.
    await tapOn(page.getByRole('button', { name: 'Full screen' }));
    // Both answers delivered, and the page's handler for each has run.
    await page.waitForFunction(
      () =>
        (window as unknown as { __fullscreenRace: { answered: number } })
          .__fullscreenRace.answered === 2,
    );
    // The page asked for no exit while its board was up, so nothing is left
    // in flight to close it: checked here because the close it caused came
    // one frame after the answers, where a visibility check alone could pass
    // before it landed.
    expect((await race()).exitsAsked).toBe(exitsBefore);
    await expect(page.locator('#cg-board')).toBeVisible();
    await expect(page.locator('#cg-board #cg-results')).toBeVisible();
    // …and it is still FULLSCREEN, which is what the teacher asked for. On
    // an engine that refused both requests the lines above would pass with
    // nothing raced, so this is also the proof that the race was run.
    expect(
      await page.evaluate(() => document.fullscreenElement?.id ?? null),
    ).toBe('cg-board');
  });

  // The neighbouring order: the first showing's grant lands in the gap,
  // while the board is closed, and the page undoes it. Were the board
  // reopened while that exit is in flight, with the second grant settled
  // first, the exit's `fullscreenchange` would find a showing that got
  // fullscreen and close it. The window is the in-flight exit, and for all
  // of it the document is in fullscreen over a hidden board, so the question
  // is whether a teacher's click can reach the Full screen button there.
  test('a reopen cannot reach the page while the last showing is still being undone', async ({
    page,
  }) => {
    await expectElementFullscreen(page);
    await holdTheTidyUpExit(page);
    await withGroups(page);
    // A bare tap, not `openBoard` (#1429): this test drives the grant race itself, so it must not wait for the board to settle.
    const open = page.getByRole('button', { name: 'Full screen' });
    await tapOn(open);
    await leaveBoard(page);
    await expect(page.locator('#cg-board')).toBeHidden();
    // Read here, not before the click: on a phone the click scrolls the button
    // into view, and a box read before it points off the screen afterwards.
    const box = present(await open.boundingBox(), 'open.boundingBox()');

    type Race = {
      firstAnswered: boolean;
      exitsAsked: number;
      exitHeld: boolean;
    };
    const race = () =>
      page.evaluate(
        () =>
          (window as unknown as { __tidyUpRace: { race: Race } }).__tidyUpRace
            .race,
      );
    await page.evaluate(() => {
      (
        window as unknown as { __tidyUpRace: { landFirst: () => void } }
      ).__tidyUpRace.landFirst();
    });
    await page.waitForFunction(
      () =>
        (window as unknown as { __tidyUpRace: { race: Race } }).__tidyUpRace
          .race.firstAnswered,
    );
    // The order is reached: a real grant, on the closed board, with the page's
    // exit for it asked for and still in flight.
    expect(await race()).toEqual({
      firstAnswered: true,
      exitsAsked: 1,
      exitHeld: true,
    });
    expect(
      await page.evaluate(() => document.fullscreenElement?.id ?? null),
    ).toBe('cg-board');

    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const hit = await page.evaluate(({ x, y }) => {
      const top = document.elementFromPoint(x, y);
      return top === null ? null : top.id || top.tagName;
    }, centre);
    test
      .info()
      .annotations.push({ type: 'hit-in-flight', description: String(hit) });
    // A teacher's click, where the button was: a raw pointer, with no
    // actionability wait, which would hold it until the window had closed.
    await tapAt(page, centre.x, centre.y);
    const reopened = await page.evaluate(
      () => document.getElementById('cg-board')?.hidden === false,
    );
    test.info().annotations.push({
      type: 'reopened-in-flight',
      description: String(reopened),
    });

    await page.evaluate(() => {
      (
        window as unknown as { __tidyUpRace: { releaseExit: () => void } }
      ).__tidyUpRace.releaseExit();
    });
    await page.waitForFunction(() => document.fullscreenElement === null);
    test.info().annotations.push({
      type: 'open-after-exit',
      description: String(
        await page.evaluate(
          () => document.getElementById('cg-board')?.hidden === false,
        ),
      ),
    });
    expect(hit).toBe('HTML');
    expect(reopened).toBe(false);
    await expect(page.locator('#cg-board')).toBeHidden();
  });

  // The claim is EXIT LEAVES, twice over: straight away, and again after
  // the board has been sitting there. Exit is the tap a phone visitor makes;
  // the keyboard's Escape has its own desktop test below (#1367).
  // One page, three showings: Exit on a fresh board, Exit on a settled
  // one, and a board Shuffle pressed twice whose result the page shows on exit.
  test('Exit puts the results back, fresh or settled, and a shuffle done on the board is what the page shows', async ({
    page,
  }) => {
    await withGroups(page);
    const before = await page.locator('#cg-results').innerText();

    // The claim is ESCAPE EXITS, twice over: straight away, and again after
    // the board has been sitting there.
    await openBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeVisible();
    await expect.soft(page.locator('#cg-board #cg-results')).toBeVisible();
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeHidden();
    // Leaving puts the results back on the page.
    await expect.soft(page.locator('#cg-board #cg-results')).toHaveCount(0);
    await expect.soft(page.locator('#cg-results')).toBeVisible();
    await expect.soft(page.locator('#cg-results .group').first()).toBeVisible();
    await clickable(page, '#cg-board-open');

    await openBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeVisible();
    // "Settled" means the reveal has finished and the bar has faded.
    // Both were once dropped from here because neither landed on a
    // SECOND showing on a real Android phone. The cause was #231: the
    // first showing's late grant was undone under the second board,
    // which then closed itself, and a closed board neither finishes a
    // reveal nor fades its bar. With that fixed, both returned and
    // passed 20 of 20 on that phone.
    await expect.soft(page.locator('#cg-board #cg-results')).toBeVisible();
    await expect
      .soft(page.locator('#cg-board .group').last())
      .toHaveClass(/revealed/);
    await expectFaded(page);
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeHidden();
    await clickable(page, '#cg-board-open');

    // The board's Shuffle refuses only a roster the page cannot deal: the
    // deal button's enabled state, which a deal in progress never changes.
    // A press mid-deal starts a new deal from the top, so this journey
    // does not need the first deal to have finished.
    await openBoard(page);
    await expect.soft(page.locator('#cg-go')).toBeEnabled();
    const shuffle = bar(page).getByRole('button', { name: 'Shuffle again' });
    await tapOn(shuffle);
    // Mid-deal the button stays usable — that is the change (operator,
    // 2026-08-13): pressing Shuffle again during a deal starts a new one
    // from the top, and what is protected is that exactly one arrangement
    // survives a re-press (two overlapping deals doubled the land sounds
    // and dealt onto cards a later render had already detached).
    await expect.soft(page.locator('#cg-go')).toBeEnabled();
    // …and a second press is ACCEPTED rather than swallowed.
    await tapOn(shuffle);
    await expect.soft(page.locator('#cg-go')).toBeEnabled();
    // #744: a board Shuffle deals by travelling from the waiting list, which
    // it shows again first; read the board once that list has folded away,
    // or its heading is among the names.
    const listOnBoard = page.locator('#cg-board #cg-waiting');
    await expect.soft(listOnBoard).toBeVisible();
    await expect.soft(listOnBoard).toHaveCount(1);
    await expect.soft(listOnBoard).toBeHidden();
    // One arrangement, every student once, nothing dealt twice.
    await expect.soft(page.locator('#cg-board .student')).toHaveCount(12);
    const names = await page
      .locator('#cg-board .student')
      .evaluateAll((els) => els.map((e) => e.textContent));
    expect.soft(new Set(names).size).toBe(names.length);
    expect.soft(names).toHaveLength(12);
    // The deal has finished and the button is still usable.
    await expect.soft(page.locator('#cg-go')).toBeEnabled();
    // Each group's names, read from the names themselves: the board shows
    // more than the page (#1338: a shape, a group number, each student's
    // number), so the two pages' whole text no longer compares like with like.
    const onBoard = await namesByGroup(page.locator('#cg-board #cg-results'));
    await leaveBoard(page);
    const after = await page.locator('#cg-results').innerText();
    expect
      .soft((await namesByGroup(page.locator('#cg-results'))).flat().sort())
      .toEqual(onBoard.flat().sort());
    // The shuffle actually happened -- otherwise the equality above holds
    // trivially by nothing having changed at all.
    expect.soft(after).not.toBe(before);
  });

  // The keyboard's own way out (#1367): a teacher at a laptop presses Escape,
  // on a fresh board and on one that has sat long enough for its bar to fade.
  // The phones have no Escape key, so this one test is the desktop group's.
  test(
    "a keyboard's Escape leaves the board, fresh or settled, and puts the results back",
    {
      tag: '@desktop',
      annotation: {
        type: GROUP_ONLY,
        description: 'a hardware keyboard: the phones have no Escape key',
      },
    },
    async ({ page }) => {
      await withGroups(page);
      await openBoard(page);
      await expect.soft(page.locator('#cg-board #cg-results')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect.soft(page.locator('#cg-board')).toBeHidden();
      await expect.soft(page.locator('#cg-board #cg-results')).toHaveCount(0);
      await expect.soft(page.locator('#cg-results')).toBeVisible();
      await clickable(page, '#cg-board-open');

      await openBoard(page);
      await expect.soft(page.locator('#cg-board')).toBeVisible();
      await expectFaded(page);
      await page.keyboard.press('Escape');
      await expect.soft(page.locator('#cg-board')).toBeHidden();
      await expect.soft(page.locator('#cg-results')).toBeVisible();
    },
  );

  test('a warning raised by a board shuffle appears on the board', async ({
    page,
  }) => {
    await rosterForSpillover(page); // six boys, two girls, separate, groups of 4
    await giveEveryoneASex(page);
    await tapOn(page.getByRole('button', { name: 'Make Groups' }));
    await openBoard(page);
    await expect(page.locator('#cg-go')).toBeEnabled();
    await tapOn(bar(page).getByRole('button', { name: 'Shuffle again' }));
    await expect(page.locator('#cg-board')).toContainText(
      'have joined a group of boys',
    );
  });

  test('the board speaks the page own language', async ({ page }) => {
    await withGroups(page, 12, '/id/classroom-groups');
    await expect(
      page.getByRole('button', { name: 'Layar penuh' }),
    ).toBeVisible();
    await tapOn(page.getByRole('button', { name: 'Layar penuh' }));
    await expect(
      bar(page).getByRole('button', { name: 'Acak lagi' }),
    ).toBeVisible();
    await expect(
      bar(page).getByRole('button', { name: 'Keluar dari layar penuh' }),
    ).toBeVisible();
  });
});

/**
 * #743. The board put up BEFORE the first shuffle: the results heading, one
 * empty card per group the deal will make, and every student waiting, so
 * the class watches the shuffle. Inside `#cg-results`, the one element the
 * board ever shows.
 */
test.describe('the board before a shuffle (#743)', () => {
  const board = (page: import('@playwright/test').Page) =>
    page.locator('#cg-board #cg-results');

  test('a named roster waits: empty cards, and every student by number and name', async ({
    page,
  }) => {
    await buildRoster(page, [
      ['M', 'Ada'],
      ['F', 'Ben'],
      ['M', 'Cleo'],
      ['F', 'Dev'],
      ['M', 'Eli'],
      ['F', 'Fay'],
    ]);
    await typeInto(page.locator('#cg-size'), '3');
    await openBoard(page);
    await expect(board(page)).toBeVisible();
    await expect(board(page).locator('#cg-results-h')).toHaveText(
      'Your groups',
    );
    await expect(board(page).locator('.group h3')).toHaveText([
      'Group 1',
      'Group 2',
    ]);
    await expect(board(page).locator('.group .student')).toHaveCount(0);
    await expect(
      board(page).getByRole('heading', { name: 'Waiting to be grouped' }),
    ).toBeVisible();
    const waiting = board(page).locator('.waiting-student');
    await expect(waiting.locator('.number')).toHaveText([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
    ]);
    await expect(waiting.locator('.who')).toHaveText([
      'Ada',
      'Ben',
      'Cleo',
      'Dev',
      'Eli',
      'Fay',
    ]);
    // The number and the name sit apart on screen, not only in the text: a
    // flex row discards a space between its children (the page's CLAUDE.md).
    const [number, who] = await Promise.all([
      waiting.first().locator('.number').boundingBox(),
      waiting.first().locator('.who').boundingBox(),
    ]);
    expect(present(who, 'who').x).toBeGreaterThan(
      present(number, 'number').x + present(number, 'number').width,
    );
  });

  // One anonymous class (10 students, groups of 4), one journey: the waiting
  // board, leaving it untouched, then the board's own Shuffle filling it.
  test('a bare count waits by number, leaving changes nothing, and the board Shuffle fills it', async ({
    page,
  }) => {
    await page.goto('/classroom-groups');
    await typeInto(page.locator('#cg-count'), '10');
    await typeInto(page.locator('#cg-size'), '4');
    const settleMs = await openBoard(page);
    test.info().annotations.push({
      type: 'board-settle-ms',
      description: settleMs.toFixed(0),
    });
    await expect
      .soft(board(page).locator('.group h3'))
      .toHaveText(['Group 1', 'Group 2']);
    const waiting = board(page).locator('.waiting-student');
    await expect
      .soft(waiting.locator('.number'))
      .toHaveText(Array.from({ length: 10 }, (_, i) => String(i + 1)));
    await expect.soft(waiting.locator('.who')).toHaveCount(0);

    // Leaving without a shuffle leaves the page as it was.
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board #cg-results')).toHaveCount(0);
    await expect.soft(page.locator('#cg-results')).toHaveCount(1);
    await expect.soft(page.locator('#cg-results')).toBeHidden();
    await expect.soft(page.locator('#cg-results .group')).toHaveCount(0);
    await expect.soft(page.locator('#cg-waiting-list li')).toHaveCount(0);
    await expect
      .soft(page.getByRole('button', { name: 'Full screen' }))
      .toBeVisible();
    await clickable(page, '#cg-board-open');

    await chooseSpeed(page, 'skip');
    await openBoard(page);
    // Nothing has been shuffled yet, so the board's button says what the
    // page's does, not "again".
    await tapOn(bar(page).getByRole('button', { name: 'Make Groups' }));
    await expect.soft(board(page).locator('.group')).toHaveCount(2);
    await expect
      .soft(board(page).locator('.group .student.dealt'))
      .toHaveCount(10);
    await expect.soft(board(page).locator('#cg-waiting')).toHaveCount(1);
    await expect.soft(board(page).locator('#cg-waiting')).toBeHidden();
    await expect
      .soft(bar(page).getByRole('button', { name: 'Shuffle again' }))
      .toBeVisible();
    // The same arrangement, group by group (#1338: the board also shows
    // shapes and numbers the page does not, so whole text cannot compare).
    const onBoard = await namesByGroup(board(page));
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-results')).toBeVisible();
    expect
      .soft(await namesByGroup(page.locator('#cg-results')))
      .toEqual(onBoard);
  });

  test('a refused deal keeps the waiting board up and says why on it', async ({
    page,
  }) => {
    await page.goto('/classroom-groups');
    await typeInto(page.locator('#cg-count'), '0');
    await typeInto(page.locator('#cg-size'), '4');
    await chooseSpeed(page, 'skip');
    await openBoard(page);
    await tapOn(bar(page).getByRole('button', { name: 'Make Groups' }));
    const said = board(page).locator('#cg-waiting-error');
    await expect(said).toBeVisible();
    await expect(said).toHaveText(
      (await page.locator('#cg-error').textContent()) ?? '',
    );
    await expect(said).not.toHaveText('');
    await expect(board(page).locator('#cg-waiting')).toBeVisible();
  });
});

/**
 * Stage 5, Task 6. Z-21, Z-22, Z-23, E-15, E-16, E-17.
 */
test.describe('the reveal', () => {
  // Leaving MID-reveal must cancel what is still pending. Left running, the
  // remaining timers fire against groups that are back on the page, and a
  // second showing has the first showing's timers re-adding `revealed`
  // behind the new one. Caught by self-review, not by a test that lets the
  // reveal finish -- which is every other test in this block.
  test('leaving mid-reveal cancels the rest of it', async ({ page }) => {
    await withGroups(page, 24);
    await openBoard(page);
    await expect(page.locator('#cg-board .group').first()).toHaveClass(
      /revealing/,
    );
    // Out again immediately, while later groups are still queued.
    await leaveBoard(page);
    await expect(page.locator('#cg-board')).toBeHidden();
    // The groups are back on the page and none of them is left mid-reveal:
    // a pending timer firing now would add `revealed` to a card that is no
    // longer on the board at all.
    const stuck = await page
      .locator('#cg-results .group')
      .evaluateAll(
        (els) =>
          els.filter(
            (e) =>
              e.classList.contains('revealing') &&
              !e.classList.contains('revealed'),
          ).length,
      );
    expect(stuck).toBe(0);
  });

  // One showing at the default speed, then one at Skip: the reveal plays, and
  // the Sound & animation switch suppresses it.
  test('the reveal plays on the board, and the Sound & animation switch suppresses it', async ({
    page,
  }) => {
    await withGroups(page);
    await openBoard(page);
    await expect
      .soft(page.locator('#cg-board .group').first())
      .toHaveClass(/revealing/);
    await expect
      .soft(page.locator('#cg-board .group').last())
      .toHaveClass(/revealed/);
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeHidden();
    await clickable(page, '#cg-board-open');

    // AFTER the roster is built, not before: `withGroups` navigates (it
    // goes to the page and opens Student details), so a setting made first
    // is thrown away by that navigation. The plan's own snippet set it
    // first and would have passed only if suppression never worked.
    // A <select>, not a checkbox — the plan's snippet used `.check()` on a
    // label that is an <option>. The real control is `#cg-speed`.
    await chooseSpeed(page, 'skip');
    // A bare tap, not `openBoard` (#1429): the reveal's suppression is read in the first frames of the opening, which a wait would skip.
    await tapOn(page.getByRole('button', { name: 'Full screen' }));
    await expect
      .soft(page.locator('#cg-board .group').first())
      .not.toHaveClass(/revealing/);
    // …and they are on screen, which is what "suppressed" has to mean: a
    // board of permanently invisible groups would also satisfy the line
    // above.
    await expect
      .soft(page.locator('#cg-board .group').first())
      .toHaveClass(/revealed/);
    await expect.soft(page.locator('#cg-board .group').first()).toBeVisible();
  });

  test('prefers-reduced-motion suppresses it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await withGroups(page);
    // A bare tap, not `openBoard` (#1429): the reveal's suppression is read in the first frames of the opening, which a wait would skip.
    await tapOn(page.getByRole('button', { name: 'Full screen' }));
    await expect(page.locator('#cg-board .group').first()).not.toHaveClass(
      /revealing/,
    );
    await expect(page.locator('#cg-board .group').first()).toBeVisible();
  });
});

/**
 * Export and Print each refuse on their own, and say their own reason. A shared
 * helper asserting "one of them refused" would pass while two of them quietly
 * succeeded, and each of those two puts a wrong answer in front of a class.
 * The two journeys below check every entry point's own refusal, in order.
 */
test.describe('out-of-date groups: Export and Print refuse, Full screen deals fresh', () => {
  const board = (page: import('@playwright/test').Page) =>
    page.locator('#cg-board #cg-results');
  const goStale = async (page: import('@playwright/test').Page) => {
    await rosterOf(page, 12);
    await tapOn(page.locator('#cg-go'));
    await setCheckedOn(
      page.locator('.cg-student').first().getByLabel('Absent'),
    );
    await expect(page.getByText(/These groups are out of date/)).toBeVisible();
  };

  // I1. `refuse()` was the only writer of #cg-refusal AND its only clearer,
  // so the alert outlived the staleness that produced it: the page said the
  // groups were out of date in a role="alert" while everything else on it
  // said they were fine.
  test('Export and Print refuse and say why, and the refusal clears when the change is undone', async ({
    page,
  }) => {
    await goStale(page);
    await tapOn(page.locator('#cg-io-toggle'));
    await tapOn(page.getByRole('button', { name: 'Export groups' }));
    await expect
      .soft(
        page.getByText(
          'These groups are out of date. Shuffle again before saving them.',
        ),
      )
      .toBeVisible();

    await tapOn(page.getByRole('button', { name: 'Print' }));
    await expect.soft(page.locator('#cg-print-panel')).toBeHidden();
    await expect
      .soft(
        page.getByText(
          'These groups are out of date. Shuffle again before printing them.',
        ),
      )
      .toBeVisible();

    // The pattern the undo check below counts is the one that matched while
    // the groups were stale, so a count of 0 there means "cleared", not
    // "never matched".
    await expect
      .soft(page.getByText(/Shuffle again before printing them/))
      .toBeVisible();

    // UNDO, rather than reshuffle: the staleness goes away by itself, and
    // nothing else on the page is touched.
    await setCheckedOn(
      page.locator('.cg-student').first().getByLabel('Absent'),
      false,
    );
    await expect
      .soft(page.getByText(/Shuffle again before printing them/))
      .toHaveCount(0);
  });

  // #1376 (Shyden, 2026-11-30: "don't block opening full screen"): Full
  // screen is not refused. Out-of-date groups never reach the class: the
  // board opens on the waiting cards, as before a first deal (#743), and its
  // Shuffle deals fresh ones. Leaving without a deal puts the page back.
  // Print, refused above, works again once the deal has made them fresh.
  test('Full screen opens on out-of-date groups with empty cards, its Shuffle deals fresh ones, and Print works again', async ({
    page,
  }) => {
    await goStale(page);
    await chooseSpeed(page, 'skip');
    const before = await namesByGroup(page.locator('#cg-results'));

    await openBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeVisible();
    await expect
      .soft(page.getByText(/Shuffle again before showing them/))
      .toHaveCount(0);
    await expect.soft(board(page).locator('#cg-waiting')).toBeVisible();
    await expect.soft(board(page).locator('.group .student')).toHaveCount(0);
    // Student 1 is absent: the other eleven wait to be dealt, and 1 is on
    // the list marked absent, as the class sees every number (#999; Shyden's
    // ruling on #1376, 2026-12-01).
    await expect
      .soft(board(page).locator('.waiting-student:not(.absent) .number'))
      .toHaveText(Array.from({ length: 11 }, (_, i) => String(i + 2)));
    await expect
      .soft(board(page).locator('.waiting-student.absent .number'))
      .toHaveText(['1']);

    // Leaving without a deal: the page is as it was, still out of date.
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeHidden();
    await expect.soft(page.locator('#cg-results')).toBeVisible();
    expect
      .soft(await namesByGroup(page.locator('#cg-results')))
      .toEqual(before);
    await expect
      .soft(page.getByText(/These groups are out of date/))
      .toBeVisible();

    // Back on the board, its Shuffle deals fresh groups without student 1.
    await openBoard(page);
    await expect.soft(board(page).locator('#cg-waiting')).toBeVisible();
    await tapOn(bar(page).getByRole('button', { name: 'Make Groups' }));
    await expect
      .soft(board(page).locator('.group .student.dealt'))
      .toHaveCount(11);
    // The absent student is in no group (Shyden, 2026-12-01): the cards hold
    // exactly the eleven present students, 2-12.
    expect
      .soft(
        (
          await board(page)
            .locator('.group .student')
            .evaluateAll((els) =>
              els.map((el) => Number((el as HTMLElement).dataset.number)),
            )
        ).sort((a, b) => a - b),
        'the numbers dealt into the groups',
      )
      .toEqual(Array.from({ length: 11 }, (_, i) => i + 2));
    await expect.soft(board(page).locator('#cg-waiting')).toBeHidden();
    await leaveBoard(page);
    await expect
      .soft(page.getByText(/These groups are out of date/))
      .toHaveCount(0);

    await clickable(page, '#cg-print-open');
    await tapOn(page.getByRole('button', { name: 'Print' }));
    await expect.soft(page.locator('#cg-print-panel')).toBeVisible();
    await tapOn(
      page.locator('#cg-print-panel').getByRole('button', { name: 'Cancel' }),
    );
  });
});

// ── The board, with a name long enough to matter ───────────────────────────
test.describe('the projector board holds a real name', () => {
  test('a long name wraps at word boundaries, not mid-word', async ({
    page,
  }) => {
    // Every student carries a sex: "Make Groups" does not enable until they
    // all do (operator, 2026-08-13). This test is about how a long NAME wraps
    // on the board, so the sex is just the price of reaching the board. The
    // board opens as the overlay: a granted fullscreen resizes Firefox's
    // window after it opens, mid-measurement (#758).
    await refuseFullscreen(page);
    await buildRoster(page, [
      ['M', 'Christopher Wetherington-Smythe'],
      ['M', 'Bob'],
      ['F', 'Dewi'],
      ['M', 'Eko'],
    ]);
    await tapOn(page.locator('#cg-go'));
    await expect(page.locator('#cg-results .group').first()).toBeVisible();
    await tapOn(
      page.getByRole('button', { name: /Full screen|Layar penuh/ }).first(),
    );
    await expect(page.locator('#cg-board')).not.toHaveAttribute('hidden', /.*/);

    const board = await page.evaluate(() => {
      const card = document.querySelector('#cg-results .group');
      if (!card) throw new Error('no group is drawn in #cg-results');
      const who = [...document.querySelectorAll('#cg-results .who')].sort(
        (a, b) => (b.textContent || '').length - (a.textContent || '').length,
      )[0];
      if (!who) throw new Error('no name is drawn in #cg-results');
      return {
        cardWidth: card.getBoundingClientRect().width,
        wrap: getComputedStyle(who).overflowWrap,
        nameWidth: who.getBoundingClientRect().width,
        fontSize: parseFloat(getComputedStyle(who).fontSize),
      };
    });

    // `#cg-tables`' track was `minmax(15rem, 1fr)` — rem is relative to the
    // ROOT font, so the column stayed 242px while the board tripled the type
    // to 40px, and `overflow-wrap: anywhere` broke the name into
    // "Christoph / er / Wethering / ton- / Smythe".
    expect(
      board.cardWidth,
      `board card is ${board.cardWidth.toFixed(0)}px for ${board.fontSize}px type`,
    ).toBeGreaterThan(board.fontSize * 8);
    expect(
      board.wrap,
      'a board name may only break a word as a last resort',
    ).toBe('break-word');
  });
});
// ─────────────────────────── #189: nothing on the board may be clipped ───────────────────────────

/**
 * The shapes, DERIVED into cases rather than checked one at a time.
 *
 * A hand-written list of things to check will miss the one that breaks --
 * this repo has the scar: the no-horizontal-scroll tests opened every
 * disclosure except `#cg-io-toggle`, the only one holding a native file
 * input, and that was the one that broke.
 *
 * Split in two: the four shapes below never ask for a size, and the short
 * boards ask for one through `atViewport`, which a real phone leaves alone, so
 * the short boards are measured at the phone's own size (#1046).
 */
const BOARD_SHAPES = [
  { what: 'five groups wrapping onto a second row', count: '25', size: '5' },
  { what: 'twelve groups wrapping onto a third row', count: '60', size: '5' },
  {
    what: 'a last group far smaller than its siblings',
    count: '26',
    size: '5',
  },
  // DERIVED, not picked. A sweep of ten shapes found this is the ONLY one
  // that reaches the correction at all: every other shape either fits at full
  // size or lands straight on the readable floor, where there is nothing left
  // to shrink. Without it the correction is a branch no test ever enters, and
  // a branch that has never matched anything is itself vacuous (#118).
  {
    what: 'a small class in pairs, the only shape that is corrected',
    count: '8',
    size: '2',
  },
] as const;

/**
 * The same question, on a board too short to be generous: 25 in fives on a
 * landscape phone and on a 720p projector. One class at two sizes is one
 * journey with the widths inside (#1086), so a real phone walks it once.
 */
const SHORT_BOARD = { count: '25', size: '5' } as const;
const SHORT_VIEWPORTS = [
  { width: 740, height: 360 },
  { width: 1280, height: 720 },
] as const;

/**
 * Open the board on the anonymous count/size path.
 *
 * Deliberately NOT the roster: 25 named students is 25 form interactions per
 * case per engine, and what is asserted below is geometry, which does not
 * care whose name is in the card. The long name has its own test above.
 *
 * Animation off, so nothing is read mid-transition. A revealing card carries
 * `opacity: 0` and a `translateY`, and while neither affects layout, a test
 * about geometry should not have to depend on that being true.
 */
const boardOf = async (
  page: import('@playwright/test').Page,
  count: string,
  size: string,
) => {
  // Geometry, not fullscreen, is the subject, so the board opens as the
  // overlay (`refuseFullscreen`): granted, Firefox grows the window to the
  // runner's screen after the board has opened, and a reading taken in that
  // gap describes neither layout (#758). The granted path keeps its own
  // test, which waits for the grant to settle.
  await refuseFullscreen(page);
  await page.goto('/classroom-groups');
  await makeGroups(page, count, size);
  await expect(page.locator('#cg-results .group').first()).toBeVisible();
  await tapOn(
    page.getByRole('button', { name: /Full screen|Layar penuh/ }).first(),
  );
  await expect(page.locator('#cg-board')).not.toHaveAttribute('hidden', /.*/);
};

/**
 * What the board is actually showing, measured.
 *
 * Visibility is judged by `getClientRects().length`, never by an element's
 * own computed `display`: `display: none` on an ANCESTOR leaves a
 * descendant's computed display untouched, so a per-element check reports
 * hidden content as rendered -- a bug in the guard that reads exactly like a
 * bug in the page.
 *
 * "Clipped" is not the same question as "outside the box". Content below the
 * fold of a stage that SCROLLS is reachable, and the board is allowed to
 * scroll once it has shrunk to the readable floor. What may never happen is
 * content that is outside the box AND cannot be scrolled to.
 */
const boardGeometry = async (page: import('@playwright/test').Page) =>
  page.evaluate(measureBoard);

/**
 * THE INVARIANT. Asserted FIRST, and derived rather than proxied.
 *
 * An assertion ordered after a brittle proxy is only ever evaluated while the
 * proxy holds (#156), so the question that matters -- can a teacher see every
 * name -- runs before anything about counts or rows.
 */
const expectNothingOutOfReach = async (
  page: import('@playwright/test').Page,
  what: string,
  sized = false,
) => {
  // A reading means what it says only at the viewport the test names (#758).
  // Granted fullscreen, Firefox grows the window to the runner's whole screen
  // (1366x768 on CI, from a 740x360 phone), asynchronously, and no context
  // option holds it: measured in every engine on run 38376192900.
  // Read once the board is open (Shyden, 2026-11-07, #1046): on a real
  // phone the open board hides Chrome's address bar, so the screen really
  // grows; an emulated target still answers with the size the test set.
  if (sized) {
    const named = await measuredViewport(page);
    const at = await page.evaluate(() => ({
      width: innerWidth,
      height: innerHeight,
    }));
    expect(
      at,
      `${what}: measured at ${at.width}x${at.height}, not the viewport the test names`,
    ).toEqual(named);
  }
  const seen = await boardGeometry(page);
  const where =
    `${seen.rows} row(s) at ${seen.font}: a ${seen.scrollHeight}px sheet ` +
    `in a ${seen.clientHeight}px stage with overflow-y: ${seen.overflowY}`;
  expect(searched(seen.unreachable, { of: seen.cards, what }), where).toEqual(
    [],
  );
  await shoot(
    page,
    `nothing below the fold -- ${seen.rows} row(s) at ${seen.font}`,
    page.locator('#cg-board'),
  );
  // ...and the property behind it: either the sheet fits, or the stage
  // genuinely scrolls. Never how many things there are.
  expect(
    seen.scrollHeight <= seen.clientHeight || seen.scrollable,
    `${where} -- content nobody can reach`,
  ).toBe(true);
  await shoot(
    page,
    `reachable -- a ${seen.scrollHeight}px sheet in a ${seen.clientHeight}px stage, overflow-y: ${seen.overflowY}`,
    page.locator('#cg-board'),
  );

  // ...and the CONVERSE, which is what makes the verdict honest rather than
  // merely safe. `.scrolls` used to be PREDICTED before the layout it
  // describes; a prediction that errs towards scrolling hides nothing, so
  // every assertion above stays green while the board offers a scrollbar it
  // does not need. Measured on ten shapes, the predicted and measured
  // verdicts disagree on five of them.
  if (seen.scrollHeight <= seen.clientHeight) {
    expect(
      seen.scrollable,
      `${where} -- the sheet fits, so the stage must not be scrollable`,
    ).toBe(false);
    await shoot(
      page,
      `the sheet fits at ${seen.font} and the stage does not scroll`,
      page.locator('#cg-board'),
    );
  }

  // ...and the property that says the shrinking actually happened: a board
  // may scroll ONLY once it has come down to the readable floor. Anything
  // above the floor that still does not fit had somewhere left to go.
  //
  // This is the assertion the mutation sweep was missing. Deleting the
  // correction step left every test above GREEN, because a board that
  // scrolls is a board whose content is still reachable -- true, and not the
  // whole contract. One pixel of tolerance because the correction solves to
  // a fractional font, not because the floor is negotiable.
  if (seen.scrollHeight > seen.clientHeight) {
    expect(
      parseFloat(seen.font),
      `${where} -- scrolling at ${seen.font}, above the ${FLOOR_PX}px floor: ` +
        'it had further to shrink before scrolling was the honest answer',
    ).toBeLessThanOrEqual(FLOOR_PX + 1);
    await shoot(
      page,
      `scrolling only at the readable floor -- ${seen.font}`,
      page.locator('#cg-board'),
    );
  }
};

test.describe('the projector board never hides a name', () => {
  // #743 AC6: the waiting list and its empty cards are read from the back of
  // the room too, through the same fit as the dealt board.
  for (const shape of BOARD_SHAPES) {
    test(`nothing waiting is out of reach -- ${shape.what}`, async ({
      page,
    }) => {
      await refuseFullscreen(page);
      await openWaitingBoard(page, shape.count, shape.size);
      await expectNothingOutOfReach(page, 'the waiting board');
    });
  }

  test('nothing waiting is out of reach on a short board', async ({ page }) => {
    await refuseFullscreen(page);
    await eachWidth(page, SHORT_VIEWPORTS, async () => {
      await openWaitingBoard(page, SHORT_BOARD.count, SHORT_BOARD.size);
      await expectNothingOutOfReach(page, 'the waiting board, short', true);
    });
  });

  test('the waiting board does not scroll sideways at 320px', async ({
    page,
  }) => {
    const narrow = await atViewport(page, { width: 320, height: 568 });
    await refuseFullscreen(page);
    await openWaitingBoard(page, '25', '5');
    const stage = page.locator('#cg-board-stage');
    const { scrollWidth, clientWidth } = await stage.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(clientWidth).toBeGreaterThan(0);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    await expectNothingOutOfReach(
      page,
      `the waiting board at ${narrow.width}px`,
      true,
    );
  });

  for (const shape of BOARD_SHAPES) {
    test(`nothing is out of reach -- ${shape.what}`, async ({ page }) => {
      await boardOf(page, shape.count, shape.size);
      await expectNothingOutOfReach(page, 'group cards on the board');
      if (shape === BOARD_SHAPES[0]) {
        // iOS Safari never grants fullscreen on an arbitrary element, and the
        // board is the same layer either way -- so a fix proved on only one
        // path is proved on neither. `boardOf` already opens the board as the
        // refused-grant overlay, so the refused-grant claim is this same
        // 25-by-5 board read again under its own name.
        await expectNothingOutOfReach(
          page,
          'group cards on the refused-grant board',
        );
      }
    });
  }

  test('nothing is out of reach on a short board', async ({ page }) => {
    await eachWidth(page, SHORT_VIEWPORTS, async () => {
      await boardOf(page, SHORT_BOARD.count, SHORT_BOARD.size);
      await expectNothingOutOfReach(page, 'group cards on a short board', true);
    });
  });

  test('the stage scrolls exactly when its sheet overflows, before and after the fonts land', async ({
    page,
  }) => {
    // #674. Measured on CI (firefox, 8 students in pairs, fonts not yet
    // landed): a 705px sheet in a 705px stage with `.scrolls` ON at
    // 37.6875px. `refit` took its verdict while the stage was still
    // `overflow: hidden`, where Firefox read the exact fit as overflowing.
    // The invariant holds for any shape in any engine: the class is on
    // exactly when the stage, as rendered, has more sheet than box. The font
    // files are held back until the board is open and measured, so the first
    // reading is of the fallback face by construction.
    let held = 0;
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/*.woff2', async (route) => {
      held += 1;
      await released;
      await route.continue();
    });
    // The overlay, so both readings are of the viewport the test sets and
    // not of a window Firefox is still growing into fullscreen (#758).
    await refuseFullscreen(page);
    await page.goto('/classroom-groups', { waitUntil: 'domcontentloaded' });
    await makeGroups(page, '8', '2');
    await expect(page.locator('#cg-results .group').first()).toBeVisible();
    await tapOn(
      page.getByRole('button', { name: /Full screen|Layar penuh/ }).first(),
    );
    await expect(page.locator('#cg-board')).not.toHaveAttribute('hidden', /.*/);

    // Liveness: the first reading really is taken with fonts outstanding.
    expect(held, 'no font request was held back').toBeGreaterThan(0);
    expect(
      await page.evaluate(() => document.fonts.status),
      'the fonts had already loaded when the board opened',
    ).toBe('loading');

    const where = (seen: Awaited<ReturnType<typeof boardGeometry>>) =>
      `${seen.rows} row(s) at ${seen.font}: a ${seen.scrollHeight}px sheet ` +
      `in a ${seen.clientHeight}px stage with overflow-y: ${seen.overflowY}`;

    const fallback = await boardGeometry(page);
    expect(
      fallback.scrollable,
      `${where(fallback)} -- fonts held back; the stage scrolls only if the sheet overflows`,
    ).toBe(fallback.scrollHeight > fallback.clientHeight);

    release();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    const landed = await boardGeometry(page);
    expect(
      landed.scrollable,
      `${where(landed)} -- fonts landed; the stage scrolls only if the sheet overflows`,
    ).toBe(landed.scrollHeight > landed.clientHeight);
    await shoot(
      page,
      `the stage scrolls only when the sheet overflows: ${landed.font} after the fonts landed`,
      page.locator('#cg-board'),
    );
  });

  test('a granted fullscreen settles with nothing out of reach and no needless scrollbar', async ({
    page,
  }) => {
    // #758. Granted, Firefox grows the window to the runner's screen
    // (740x360 -> 1366x768 on CI) AFTER the board has opened: its
    // `fullscreenchange` arrives with the old `scrolls`, and the `resize`
    // that refits the board comes ~30 ms later (run 38376192900). The
    // reading is therefore taken once the grant has resolved AND, if the
    // window changed size, once a resize has followed -- a condition of the
    // race itself, never a delay. A refused or unavailable grant (iOS) is
    // settled at once: that board is the overlay.
    await page.addInitScript(() => {
      const w = window as unknown as { __grant?: string; __resized?: boolean };
      addEventListener('resize', () => (w.__resized = true));
      const { requestFullscreen: real } = Element.prototype as Partial<Element>;
      if (!real) {
        w.__grant = 'unavailable';
        return;
      }
      Element.prototype.requestFullscreen = function (
        this: Element,
        ...args: Parameters<Element['requestFullscreen']>
      ) {
        w.__grant = 'pending';
        const asked = real.apply(this, args);
        asked.then(
          () => (w.__grant = 'granted'),
          () => (w.__grant = 'refused'),
        );
        return asked;
      };
    });
    await page.goto('/classroom-groups');
    await makeGroups(page, '25', '5');
    await expect(page.locator('#cg-results .group').first()).toBeVisible();
    const before = await page.evaluate(() => ({
      width: innerWidth,
      height: innerHeight,
    }));
    await tapOn(
      page.getByRole('button', { name: /Full screen|Layar penuh/ }).first(),
    );
    await expect(page.locator('#cg-board')).not.toHaveAttribute('hidden', /.*/);
    const grant = await page.waitForFunction(({ width, height }) => {
      const w = window as unknown as { __grant?: string; __resized?: boolean };
      if (w.__grant === 'refused' || w.__grant === 'unavailable')
        return w.__grant;
      if (w.__grant !== 'granted') return false;
      const sameSize = innerWidth === width && innerHeight === height;
      return sameSize || w.__resized === true ? w.__grant : false;
    }, before);
    // Two frames, so the refit the last resize ran has been laid out.
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );

    const seen = await boardGeometry(page);
    const where =
      `${String(await grant.jsonValue())} grant, ${seen.rows} row(s) at ${seen.font}: ` +
      `a ${seen.scrollHeight}px sheet in a ${seen.clientHeight}px stage, overflow-y: ${seen.overflowY}`;
    expect(
      searched(seen.unreachable, { of: seen.cards, what: 'group cards' }),
      where,
    ).toEqual([]);
    expect(
      seen.scrollable,
      `${where} -- the stage scrolls exactly when its sheet overflows`,
    ).toBe(seen.scrollHeight > seen.clientHeight);
    await shoot(
      page,
      `a settled ${String(await grant.jsonValue())} board: nothing out of reach, scrolls only if it overflows`,
      page.locator('#cg-board'),
    );
  });
});

/**
 * #999. Every number on the board, the absent ones in amber with the word
 * "absent" beside them; before the first shuffle a sentence says who is
 * absent, and after it a row under the groups lists them. Real clicks and
 * key presses throughout (global rule, 2026-10-31).
 */
test.describe('absent students on the board (#999)', () => {
  const board = (page: import('@playwright/test').Page) =>
    page.locator('#cg-board #cg-results');

  const absentClass = async (
    page: import('@playwright/test').Page,
    path = '/classroom-groups',
  ) => {
    await page.goto(path);
    await typeInto(page.locator('#cg-count'), '12');
    await typeInto(page.locator('#cg-size'), '4');
    await typeInto(page.locator('#cg-numbers-absent'), '3, 7');
  };

  // One class (12 students, groups of 4, numbers 3 and 7 absent), one journey:
  // the waiting board first, then the shuffle on the board, then leaving. The
  // speed is Skip from the start, which the waiting board does not read.
  test('the absent are marked while waiting, and listed under the groups after the shuffle', async ({
    page,
  }) => {
    await absentClass(page);
    await chooseSpeed(page, 'skip');
    await openBoard(page, page.locator('#cg-board-open'));
    const waiting = board(page).locator('#cg-waiting-list .waiting-student');
    await expect
      .soft(waiting.locator('.number'))
      .toHaveText(Array.from({ length: 12 }, (_, i) => String(i + 1)));
    const absent = board(page).locator('#cg-waiting-list .absent');
    await expect.soft(absent.locator('.number')).toHaveText(['3', '7']);
    await expect
      .soft(absent.locator('.absent-tag'))
      .toHaveText(['absent', 'absent']);
    await expect
      .soft(board(page).locator('#cg-waiting-absent'))
      .toHaveText('Numbers 3 and 7 are absent.');
    // The word sits apart from the number on screen, not only in the text:
    // a flex row discards a space between its children (the page's CLAUDE.md).
    const [number, tag] = await Promise.all([
      absent.first().locator('.number').boundingBox(),
      absent.first().locator('.absent-tag').boundingBox(),
    ]);
    expect
      .soft(present(tag, 'tag').x)
      .toBeGreaterThan(
        present(number, 'number').x + present(number, 'number').width,
      );

    await tapOn(
      page
        .locator('#cg-board-bar')
        .getByRole('button', { name: 'Make groups' }),
    );
    await expect.soft(board(page).locator('.group .student')).toHaveCount(10);
    const row = board(page).locator('#cg-absent');
    await expect.soft(row).toBeVisible();
    await expect
      .soft(row.getByRole('heading', { name: 'Absent' }))
      .toBeVisible();
    await expect.soft(row.locator('.number')).toHaveText(['3', '7']);
    await expect
      .soft(row.locator('.absent-tag'))
      .toHaveText(['absent', 'absent']);
    // Under the groups, as ruled.
    const [lastGroup, rowBox] = await Promise.all([
      board(page).locator('.group').last().boundingBox(),
      row.boundingBox(),
    ]);
    expect
      .soft(present(rowBox, 'rowBox').y)
      .toBeGreaterThanOrEqual(
        present(lastGroup, 'lastGroup').y +
          present(lastGroup, 'lastGroup').height,
      );
    // The grouped note takes over from the waiting sentence.
    await expect.soft(board(page).locator('#cg-waiting-absent')).toBeHidden();
    await expect
      .soft(board(page).locator('#cg-grouped-note'))
      .toHaveText('10 of 12 grouped — numbers 3 and 7 are absent.');
    // The row is the board's: back on the page it is not shown.
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board #cg-results')).toHaveCount(0);
    await expect.soft(page.locator('#cg-results .group').first()).toBeVisible();
    await expect.soft(page.locator('#cg-absent')).toBeHidden();
  });

  // One absentee ticked on a named roster: the waiting sentence reads in the
  // singular, the shuffle puts the name in the Absent row, and a rename made
  // back on the page reaches that row.
  test('one absentee reads in the singular, and a rename after the shuffle reaches the Absent row', async ({
    page,
  }) => {
    await buildRoster(page, [
      ['M', 'Ada'],
      ['F', 'Ben'],
      ['M', 'Cleo'],
      ['F', 'Dev'],
    ]);
    await tapOn(page.locator('.cg-student').nth(1).getByLabel('Absent'));
    await typeInto(page.locator('#cg-size'), '2');
    await chooseSpeed(page, 'skip');
    await openBoard(page, page.locator('#cg-board-open'));
    await expect
      .soft(board(page).locator('#cg-waiting-absent'))
      .toHaveText('Number 2 is absent.');
    const absent = board(page).locator('#cg-waiting-list .absent');
    await expect.soft(absent.locator('.number')).toHaveText(['2']);
    await expect.soft(absent.locator('.who')).toHaveText(['Ben']);

    await tapOn(
      page
        .locator('#cg-board-bar')
        .getByRole('button', { name: 'Make groups' }),
    );
    const row = board(page).locator('#cg-absent');
    await expect.soft(row.locator('.who')).toHaveText(['Ben']);
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board #cg-results')).toHaveCount(0);
    const name = page
      .locator('.cg-student')
      .nth(1)
      .getByLabel('Name', { exact: true });
    await typeInto(name, 'Bea');
    await tapOn(page.locator('#cg-board-open'));
    await expect.soft(row.locator('.who')).toHaveText(['Bea']);
  });

  // An anonymous class with nobody absent: the waiting board carries no
  // sentence and no marked number, and after the shuffle there is no Absent
  // row.
  test('with nobody absent the board has no sentence, no marked number and no Absent row', async ({
    page,
  }) => {
    await page.goto('/classroom-groups');
    await typeInto(page.locator('#cg-count'), '10');
    await typeInto(page.locator('#cg-size'), '5');
    await chooseSpeed(page, 'skip');
    await tapOn(page.locator('#cg-board-open'));
    await expect.soft(board(page).locator('.waiting-student')).toHaveCount(10);
    await expect.soft(board(page).locator('#cg-waiting-absent')).toBeHidden();
    await expect
      .soft(board(page).locator('.waiting-student.absent'))
      .toHaveCount(0);

    await tapOn(
      page
        .locator('#cg-board-bar')
        .getByRole('button', { name: 'Make groups' }),
    );
    await expect.soft(board(page).locator('.group .student')).toHaveCount(10);
    await expect.soft(board(page).locator('#cg-absent')).toBeHidden();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`an absent chip clears AA in the ${scheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await absentClass(page);
      await tapOn(page.locator('#cg-board-open'));
      const chip = board(page).locator('#cg-waiting-list .absent').first();
      await expect(chip).toBeVisible();
      expect(
        await contrastRatio(chip.locator('.number')),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        await contrastRatio(chip.locator('.absent-tag')),
      ).toBeGreaterThanOrEqual(4.5);
    });
  }

  test('at 320px the marked board does not scroll sideways', async ({
    page,
  }) => {
    await atViewport(page, { width: 320, height: 640 });
    await absentClass(page);
    await tapOn(page.locator('#cg-board-open'));
    await expect(board(page).locator('#cg-waiting-absent')).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    // Containment, not only the page: every chip inside the board's stage.
    const stage = present(
      await page.locator('#cg-board-stage').boundingBox(),
      'stage',
    );
    for (const box of await board(page)
      .locator('#cg-waiting-list .waiting-student')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right)))
      expect(box).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
  });

  // English is not here: the first journey above opens this same class on
  // the English page and reads this same sentence, so an English test here
  // walked that journey's opening again for a check it already makes (#1086).
  const sentences = {
    id: ['/id/classroom-groups', 'Nomor 3 dan 7 tidak hadir.'],
    zh: ['/zh/classroom-groups', '学号 3和7 缺席。'],
    vi: ['/vi/classroom-groups', 'Số 3 và 7 vắng mặt.'],
    th: ['/th/classroom-groups', 'หมายเลข 3 และ 7 ขาดเรียน'],
  } as const;
  for (const [locale, [path, sentence]] of Object.entries(sentences)) {
    test(`the board says who is absent in ${locale}`, async ({ page }) => {
      await absentClass(page, path);
      await tapOn(page.locator('#cg-board-open'));
      await expect(board(page).locator('#cg-waiting-absent')).toHaveText(
        sentence,
      );
    });
  }
});

/**
 * #1338: students read their group from their seats. Each group card on the
 * board carries a coloured header bar with a shape and the group's number,
 * the board switches light and dark from its own bar, and a roster with no
 * names shows the students' numbers first. Measured at three projector sizes,
 * in both themes, in every language, with ten groups.
 */
test.describe('the projected board reads from the back of the room (#1338)', () => {
  const PROJECTORS = [
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1920, height: 1080 },
  ] as const;
  const SHAPES = ['●', '▲', '■', '◆', '★', '✚'];
  const PATHS = {
    en: '/classroom-groups',
    id: '/id/classroom-groups',
    zh: '/zh/classroom-groups',
    vi: '/vi/classroom-groups',
    th: '/th/classroom-groups',
  } as const;
  const boardSwitch = (page: import('@playwright/test').Page) =>
    page.locator('#cg-board-bar [data-theme-toggle]');
  const px = (loc: import('@playwright/test').Locator) =>
    loc.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

  /** Every part of each card stays inside the card's own box. */
  const escapes = (page: import('@playwright/test').Page) =>
    page.locator('#cg-board .group').evaluateAll((cards) =>
      cards.flatMap((card, i) => {
        const box = card.getBoundingClientRect();
        return Array.from(card.querySelectorAll('*')).flatMap((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) return [];
          // Each side it crosses, and by how far, so a failure says where.
          const sides = [
            ['left', box.left - r.left],
            ['right', r.right - box.right],
            ['top', box.top - r.top],
            ['bottom', r.bottom - box.bottom],
          ].filter(([, by]) => (by as number) > 0.5);
          return sides.length
            ? [
                `group ${i + 1}: ${el.className || el.tagName} (${sides
                  .map(
                    ([side, by]) =>
                      `${String(side)} ${(by as number).toFixed(1)}px`,
                  )
                  .join(', ')})`,
              ]
            : [];
        });
      }),
    );

  test('the board switches light and dark from its own bar, and the page keeps the choice', async ({
    page,
  }) => {
    await withGroups(page, 12);
    await openBoard(page);
    const toggle = boardSwitch(page);
    const html = page.locator('html');
    await test.step('the switch is on the board, a real target', async () => {
      await expect.soft(toggle).toBeVisible();
      const box = await toggle.boundingBox();
      expect.soft(box).not.toBeNull();
      if (box) rectAtLeast44Soft(box, 'the board theme switch');
    });
    const ground = () =>
      page
        .locator('#cg-board')
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    const startTheme = await html.getAttribute('data-theme');
    const startGround = await ground();
    await test.step('a real click switches the board at once', async () => {
      await tapOn(toggle);
      await expect
        .soft(html)
        .not.toHaveAttribute('data-theme', startTheme ?? '');
      expect.soft(await ground()).not.toBe(startGround);
    });
    await test.step('a second tap switches it back', async () => {
      await tapOn(toggle);
      expect.soft(await ground()).toBe(startGround);
    });
    await test.step('dark chosen on the board stays after closing it, and after a reload', async () => {
      if ((await html.getAttribute('data-theme')) !== 'dark')
        await tapOn(toggle);
      await expect.soft(html).toHaveAttribute('data-theme', 'dark');
      await leaveBoard(page);
      await expect.soft(page.locator('#cg-board')).toBeHidden();
      await expect.soft(html).toHaveAttribute('data-theme', 'dark');
      await page.reload();
      await expect.soft(html).toHaveAttribute('data-theme', 'dark');
    });
  });

  // Split from the test above (#1369): Tab and Space are desktop input.
  test(
    "the board's theme switch is reached by Tab, and Space switches it back",
    {
      tag: '@desktop',
      annotation: {
        type: GROUP_ONLY,
        description: 'a hardware keyboard: the phones have no Tab key',
      },
    },
    async ({ page }) => {
      await withGroups(page, 12);
      await openBoard(page);
      const toggle = boardSwitch(page);
      const html = page.locator('html');
      const ground = () =>
        page
          .locator('#cg-board')
          .evaluate((el) => getComputedStyle(el).backgroundColor);
      await tabTo(toggle);
      await expect.soft(toggle).toBeFocused();
      // The page may start with no saved choice (it follows the device), so
      // the switch is judged by the ground it paints and by the choice the
      // first press saves, which the second press must flip.
      const startGround = await ground();
      await page.keyboard.press('Space');
      expect.soft(await ground()).not.toBe(startGround);
      const chosen = await html.getAttribute('data-theme');
      expect
        .soft(chosen, 'the first Space saves a choice')
        .toMatch(/^(light|dark)$/);
      await page.keyboard.press('Space');
      await expect
        .soft(html)
        .toHaveAttribute('data-theme', chosen === 'dark' ? 'light' : 'dark');
      expect.soft(await ground()).toBe(startGround);
    },
  );

  for (const [locale, path] of Object.entries(PATHS)) {
    test(`${locale}: every group's number reads from the back, in light and dark, at every projector size`, async ({
      page,
    }) => {
      // One class per projector size, both themes read from the board's own
      // switch: a fresh page per theme as well doubled the setup, and WebKit
      // ran past the 30s test budget (31.1s on CI, run 46130040267).
      for (const size of PROJECTORS) {
        await test.step(`${size.width}x${size.height}: the class is built`, async () => {
          await atViewport(page, size);
          await page.goto(path);
          await makeGroups(page, '40', '4');
          await openBoard(page, page.locator('#cg-board-open'));
        });
        for (const theme of ['light', 'dark'] as const) {
          await test.step(`${size.width}x${size.height}, ${theme}`, async () => {
            const html = page.locator('html');
            if ((await html.getAttribute('data-theme')) !== theme)
              await tapOn(boardSwitch(page));
            await expect.soft(html).toHaveAttribute('data-theme', theme);

            const cards = page.locator('#cg-board .group');
            await expect.soft(cards).toHaveCount(10);
            await expect
              .soft(page.locator('#cg-tables'))
              .toHaveAttribute('data-numbers-only', '');
            for (const i of [0, 6, 9]) {
              const card = cards.nth(i);
              await expect
                .soft(card)
                .toHaveAttribute('data-tone', String((i % 6) + 1));
              await expect
                .soft(card.locator('.group-shape'))
                .toHaveText(itemAt(SHAPES, i % 6));
              await expect
                .soft(card.locator('.group-no'))
                .toHaveText(String(i + 1));
            }
            for (const i of [0, 1, 2, 3, 4, 5]) {
              const card = cards.nth(i);
              const no = card.locator('.group-no');
              const student = card.locator('.student-no').first();
              await expect.soft(no).toBeVisible();
              await expect.soft(student).toBeVisible();
              await expect.soft(card.locator('.who').first()).toBeHidden();
              const noPx = await px(no);
              if (size.width === 1024)
                expect.soft(noPx).toBeGreaterThanOrEqual(48);
              expect
                .soft(noPx)
                .toBeGreaterThanOrEqual(
                  2 * (await px(card.locator('.who').first())),
                );
              expect.soft(await contrastRatio(no)).toBeGreaterThanOrEqual(4.5);
              expect
                .soft(await contrastRatio(student))
                .toBeGreaterThanOrEqual(4.5);
              // Visually hidden, not removed: Playwright counts its 1px
              // box as visible, so the box itself is what is measured.
              const labelBox = await card.locator('.group-label').boundingBox();
              expect.soft(labelBox?.width ?? 0).toBeLessThanOrEqual(1);
              expect.soft(labelBox?.height ?? 0).toBeLessThanOrEqual(1);
              await expect
                .soft(card.getByRole('heading', { level: 3 }))
                .toHaveAccessibleName(/\d/);
            }
            expect.soft(await escapes(page)).toEqual([]);
            expect
              .soft(
                await page.evaluate(
                  () => document.documentElement.scrollWidth - innerWidth,
                ),
              )
              .toBeLessThanOrEqual(0);
          });
        }
        await test.step(`${size.width}x${size.height}: the page keeps its own look`, async () => {
          await leaveBoard(page);
          await expect.soft(page.locator('#cg-board')).toBeHidden();
          await expect
            .soft(page.locator('#cg-results .group-mark').first())
            .toBeHidden();
          await expect
            .soft(page.locator('#cg-results .group-label').first())
            .toBeVisible();
        });
      }
    });
  }

  // #1377 (Shyden, 2026-11-30): the rows the cards need are even, a shorter
  // last row is centred, and the set of cards sits in the middle of the screen.
  for (const groups of [2, 6, 7, 11]) {
    test(`${groups} groups stand in even rows, in the middle of the screen, in light and dark, at every projector size`, async ({
      page,
    }) => {
      const pageColumns = () =>
        page
          .locator('#cg-tables')
          .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
      const cardBoxes = () =>
        page.locator('#cg-board .group').evaluateAll((cards) =>
          cards.map((card) => {
            const { left, right, top, bottom, width } =
              card.getBoundingClientRect();
            return { left, right, top, bottom, width };
          }),
        );

      // The overlay, never a granted full screen: Firefox's own fills the
      // runner's whole display, so all three sizes measured one (CI run
      // 50491802096).
      await refuseFullscreen(page);
      for (const size of PROJECTORS) {
        let before = '';
        await test.step(`${size.width}x${size.height}: the class is built`, async () => {
          await atViewport(page, size);
          await page.goto(PATHS.en);
          await makeGroups(page, String(groups * 4), '4');
          before = await pageColumns();
          await openBoard(page, page.locator('#cg-board-open'));
        });
        for (const theme of ['light', 'dark'] as const) {
          await test.step(`${size.width}x${size.height}, ${theme}`, async () => {
            const html = page.locator('html');
            if ((await html.getAttribute('data-theme')) !== theme)
              await tapOn(boardSwitch(page));
            await expect.soft(html).toHaveAttribute('data-theme', theme);

            const cards = await cardBoxes();
            expect.soft(cards).toHaveLength(groups);
            const board = await page.locator('#cg-tables').evaluate((el) => {
              const stage = el.closest('#cg-board-stage');
              const sheet = document.getElementById('cg-results');
              if (!stage || !sheet) throw new Error('the board is not open');
              const box = el.getBoundingClientRect();
              const frame = stage.getBoundingClientRect();
              const style = getComputedStyle(stage);
              const gap = parseFloat(getComputedStyle(el).columnGap);
              const card = 10.5 * parseFloat(getComputedStyle(el).fontSize);
              return {
                left: box.left,
                right: box.right,
                // As many as fit at this font: the row count Shyden kept.
                fit: Math.max(
                  1,
                  Math.floor((box.width + gap + 0.01) / (card + gap)),
                ),
                screen: innerHeight,
                // What bounds the cards' move: the sheet's end against the
                // stage's, and what stands above the cards against them.
                room:
                  frame.bottom -
                  parseFloat(style.paddingBottom) -
                  sheet.getBoundingClientRect().bottom,
                // What was added above the cards, however it was added.
                drop:
                  parseFloat(getComputedStyle(el).marginTop) +
                  parseFloat(getComputedStyle(el).paddingTop),
              };
            });

            // The rows as painted: how many cards stand on each.
            const tops = [...new Set(cards.map((c) => Math.round(c.top)))];
            const rows = tops.map((top) =>
              cards.filter((c) => Math.round(c.top) === top),
            );
            const rowCount = Math.ceil(groups / board.fit);
            const columns = Math.ceil(groups / rowCount);
            const wanted = Array.from({ length: rowCount }, (_, i) =>
              Math.min(columns, groups - i * columns),
            );
            expect
              .soft(
                rows.map((row) => row.length),
                `${board.fit} fit`,
              )
              .toEqual(wanted);

            const middle = (board.left + board.right) / 2;
            for (const [i, row] of rows.entries()) {
              const first = itemAt(row, 0);
              const last = itemAt(row, row.length - 1);
              expect
                .soft(
                  Math.abs((first.left + last.right) / 2 - middle),
                  `row ${i + 1} is centred`,
                )
                .toBeLessThanOrEqual(1);
              for (const card of row)
                expect
                  .soft(Math.abs(card.width - itemAt(cards, 0).width))
                  .toBeLessThanOrEqual(1);
            }
            // The cards widen to fill: a whole row runs edge to edge.
            expect
              .soft(Math.abs(itemAt(cards, 0).left - board.left))
              .toBeLessThanOrEqual(1);

            const top = Math.min(...cards.map((c) => c.top));
            const bottom = Math.max(...cards.map((c) => c.bottom));
            const off = (top + bottom) / 2 - board.screen / 2;
            // In the middle, or as near as the sheet lets them: above it with
            // no room left below, below it with nothing added above.
            if (off < -1)
              expect
                .soft(board.room, `${off}px above the middle`)
                .toBeLessThanOrEqual(1);
            else if (off > 1)
              expect
                .soft(board.drop, `${off}px below the middle`)
                .toBeLessThanOrEqual(1);
            expect.soft(await escapes(page)).toEqual([]);
          });
        }
        await test.step(`${size.width}x${size.height}: the page keeps its own columns`, async () => {
          await leaveBoard(page);
          await expect.soft(page.locator('#cg-board')).toBeHidden();
          expect.soft(await pageColumns()).toBe(before);
        });
      }
    });
  }

  test('a named class shows names under the bar, the long one inside its card, the number twice their size', async ({
    page,
  }) => {
    await atViewport(page, PROJECTORS[0]);
    await buildRoster(page, [
      ['M', 'Christopher Wetherington-Smythe'],
      ['F', 'Ayu Lestari'],
      ['M', 'Budi Santoso'],
      ['F', 'Citra Dewi'],
      ['M', 'Dimas Pratama'],
      ['F', 'Eka Putri'],
      ['M'],
      ['F'],
    ]);
    await tapOn(page.getByRole('button', { name: 'Make Groups', exact: true }));
    await openBoard(page);
    await expect
      .soft(page.locator('#cg-tables'))
      .not.toHaveAttribute('data-numbers-only');
    const cards = page.locator('#cg-board .group');
    for (const i of [0, 1]) {
      const card = cards.nth(i);
      const who = card.locator('.who').first();
      await expect.soft(who).toBeVisible();
      // Shyden, 2026-11-28: a named student's number shows beside the name,
      // smaller than it.
      const studentNo = card.locator('.student-no').first();
      await expect.soft(studentNo).toBeVisible();
      await expect
        .soft(studentNo)
        .toHaveText(
          (await card
            .locator('.student')
            .first()
            .getAttribute('data-number')) ?? '',
        );
      expect.soft(await px(studentNo)).toBeLessThan(await px(who));
      const noBox = await studentNo.boundingBox();
      const whoBox = await who.boundingBox();
      expect.soft((noBox?.x ?? 0) < (whoBox?.x ?? 0)).toBe(true);
      const noPx = await px(card.locator('.group-no'));
      expect.soft(noPx).toBeGreaterThanOrEqual(48);
      expect.soft(noPx).toBeGreaterThanOrEqual(2 * (await px(who)));
      expect.soft(await px(who)).toBeGreaterThanOrEqual(FLOOR_PX);
    }
    await expect
      .soft(
        page.locator('#cg-board .who', {
          hasText: 'Christopher Wetherington-Smythe',
        }),
      )
      .toBeVisible();
    expect.soft(await escapes(page)).toEqual([]);
  });

  // Shyden, 2026-11-28: "i still need to keep the other design pieces.
  // things like absent students, class name, student numbers etc."
  test('the new board keeps the class name, the absent note and every avatar, in light and dark', async ({
    page,
  }) => {
    await page.goto('/classroom-groups');
    await typeInto(page.locator('#cg-class'), 'Year 7 Blue');
    await typeInto(page.locator('#cg-numbers-absent'), '3, 7');
    await makeGroups(page, '24', '4');
    await openBoard(page);
    const html = page.locator('html');
    for (const theme of ['light', 'dark'] as const) {
      await test.step(theme, async () => {
        if ((await html.getAttribute('data-theme')) !== theme)
          await tapOn(boardSwitch(page));
        await expect
          .soft(page.locator('#cg-board #cg-results-h'))
          .toContainText('Year 7 Blue');
        await expect
          .soft(page.locator('#cg-board #cg-grouped-note'))
          .toBeVisible();
        await expect
          .soft(page.locator('#cg-board #cg-grouped-note'))
          .toContainText('3');
        await expect
          .soft(page.locator('#cg-board #cg-grouped-note'))
          .toContainText('7');
        const students = page.locator('#cg-board .student');
        await expect.soft(students).toHaveCount(22);
        await expect
          .soft(page.locator('#cg-board .student .avatar'))
          .toHaveCount(22);
        await expect
          .soft(page.locator('#cg-board .student .avatar').first())
          .toBeVisible();
        for (const target of [
          page.locator('#cg-board #cg-results-h'),
          page.locator('#cg-board #cg-grouped-note'),
        ])
          expect.soft(await contrastRatio(target)).toBeGreaterThanOrEqual(4.5);
      });
    }
  });
});

// #1339: the "All together" celebration, timed to the Jackpot ending's three
// fanfare stages. `#cg-results` carries `data-celebrating` while it runs and
// `data-celebration-stage` (1-3) as each stage fires; it moves to the board
// with the results, so the board's results are what is read here.
test.describe('the celebration when the results land', () => {
  const results = (page: import('@playwright/test').Page) =>
    page.locator('#cg-board #cg-results');
  /** Shuffle again from the bar, waking it first with a tap on the board
   *  when it has faded, as a teacher would. */
  const shuffleOnBoard = async (page: import('@playwright/test').Page) => {
    if (/\bfaded\b/.test((await bar(page).getAttribute('class')) ?? '')) {
      await tapOn(page.locator('#cg-board'), { position: { x: 50, y: 300 } });
      await expect(bar(page)).not.toHaveClass(/faded/);
    }
    await tapOn(bar(page).getByRole('button', { name: 'Shuffle again' }));
  };
  const celebrating = (page: import('@playwright/test').Page) =>
    expect(results(page)).toHaveAttribute('data-celebrating', '', {
      timeout: 20000,
    });

  // One board, three endings: one watched to its third stage, one cut short
  // by Shuffle again, one cut short by Exit. Each cut is checked against a
  // celebration and a sound proved running first.
  test('confetti, a wave, a shine and fireworks play, and Shuffle again or Exit stops them and the sound at once', async ({
    page,
  }) => {
    await installSourceRecorder(page);
    await withGroups(page);
    await openBoard(page);
    await shuffleOnBoard(page);
    await celebrating(page);
    await expect
      .soft(results(page))
      .toHaveAttribute('data-celebration-stage', '3', { timeout: 5000 });
    await expect.soft(results(page).locator('canvas.cel')).toBeVisible();
    await expect
      .soft(results(page).locator('.group.cel-wave'))
      .not.toHaveCount(0);
    await expect
      .soft(results(page).locator('.group-mark.cel-shine'))
      .not.toHaveCount(0);
    await expect
      .soft(results(page).locator('.group.cel-glow'))
      .not.toHaveCount(0);
    await shoot(
      page,
      'the board celebrating its results',
      page.locator('#cg-board'),
    );
    // The canvas never takes a tap: Shuffle again, under it, still works.
    await expect
      .soft(results(page).locator('canvas.cel'))
      .toHaveCSS('pointer-events', 'none');

    await markSources(page);
    expect(await markedStillSounding(page)).toBeGreaterThan(0);
    await shuffleOnBoard(page);
    await expect
      .soft(results(page))
      .not.toHaveAttribute('data-celebrating', { timeout: 1000 });
    await expect
      .soft(results(page).locator('.cel-wave, .cel-shine, .cel-glow'))
      .toHaveCount(0);
    await expect
      .poll(() => markedStillSounding(page), { timeout: 1000 })
      .toBe(0);

    await celebrating(page);
    await markSources(page);
    expect(await markedStillSounding(page)).toBeGreaterThan(0);
    await leaveBoard(page);
    await expect.soft(page.locator('#cg-board')).toBeHidden();
    await expect
      .soft(page.locator('#cg-results'))
      .not.toHaveAttribute('data-celebrating', { timeout: 1000 });
    await expect
      .soft(page.locator('.cel-wave, .cel-shine, .cel-glow, canvas.cel'))
      .toHaveCount(0);
    await expect
      .poll(() => markedStillSounding(page), { timeout: 1000 })
      .toBe(0);
  });

  test('with reduced motion, only the glow shows and the canvas draws nothing', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await withGroups(page);
    await openBoard(page);
    await shuffleOnBoard(page);
    await celebrating(page);
    await expect
      .soft(results(page))
      .toHaveAttribute('data-celebration-stage', '3', { timeout: 5000 });
    await expect
      .soft(results(page).locator('.group.cel-glow'))
      .not.toHaveCount(0);
    await expect
      .soft(results(page).locator('.cel-wave, .cel-shine'))
      .toHaveCount(0);
    const canvas = results(page).locator('canvas.cel');
    await expect.soft(canvas).toHaveCount(1);
    expect
      .soft(
        await canvas.evaluate((el) => {
          const c = el as HTMLCanvasElement;
          const ctx = c.getContext('2d');
          if (!ctx || c.width === 0 || c.height === 0) return -1;
          const { data } = ctx.getImageData(0, 0, c.width, c.height);
          let painted = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) painted++;
          return painted;
        }),
        'painted pixels on the canvas (-1: no canvas to read)',
      )
      .toBe(0);
  });

  for (const theme of THEMES) {
    test(`every name stays readable while the cards glow and after, in ${theme}`, async ({
      page,
    }) => {
      await withGroups(page);
      await emulateTheme(page, theme);
      await openBoard(page);
      await shuffleOnBoard(page);
      await celebrating(page);
      await expect
        .soft(results(page))
        .toHaveAttribute('data-celebration-stage', '3', { timeout: 5000 });
      const names = results(page).locator('.student');
      for (const target of await names.all()) {
        expect
          .soft(await contrastRatio(target), 'while glowing')
          .toBeGreaterThanOrEqual(4.5);
      }
      await expect(results(page)).not.toHaveAttribute('data-celebrating', {
        timeout: 15000,
      });
      for (const target of await names.all()) {
        expect
          .soft(await contrastRatio(target), 'after')
          .toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
