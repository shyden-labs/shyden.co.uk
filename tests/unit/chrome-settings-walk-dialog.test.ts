import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * #1272 AC1: on 2026-12-05 the real phone's settings walk met Chrome's
 * notification-permission dialog ("Chrome notifications make things easier",
 * No, thanks / Continue) over the page, which hides the browser's menu
 * button, so the walk waited for a button the screen never showed. Measured
 * on the phone: one Back key press dismissed it, the menu button showed, and
 * Chrome's notification permission was unchanged. Both screens here are the
 * phone's own dumps from that run. adb is stood in, so no process starts.
 */

const DIALOG = readFileSync(
  'tests/unit/fixtures/android/chrome-notification-dialog.xml',
  'utf8',
);
const AFTER_BACK = readFileSync(
  'tests/unit/fixtures/android/chrome-after-back.xml',
  'utf8',
);
const BACK = ['shell', 'input', 'keyevent', 'KEYCODE_BACK'];
const STOP = 'the test ends the walk here';

afterEach(() => {
  vi.useRealTimers();
});

/** A phone that shows `screens` in turn, one per dump, and ends the walk after them. */
const phoneShowing = async (screens: string[]) => {
  const calls: string[][] = [];
  vi.resetModules();
  vi.doMock('../../scripts/adb.mjs', () => ({
    adb: (args: string[]) => {
      calls.push(args);
      if (args[1] === 'cat') {
        const screen = screens.shift();
        if (screen === undefined) throw new Error(STOP);
        return screen;
      }
      return '';
    },
  }));
  const { setChromeJavaScript } =
    await import('../device/chrome-javascript-setting');
  return { setChromeJavaScript, calls };
};

const walk = async (screens: string[]) => {
  vi.useFakeTimers();
  const phone = await phoneShowing(screens);
  const outcome = phone.setChromeJavaScript(true).catch((e: unknown) => e);
  await vi.runAllTimersAsync();
  return { error: await outcome, calls: phone.calls };
};

describe("Chrome's settings walk gets past Chrome's notification dialog (#1272)", () => {
  it('presses Back on the dialog, then taps the menu button the screen shows', async () => {
    const { error, calls } = await walk([DIALOG, AFTER_BACK]);

    const back = calls.findIndex((c) => c.join(' ') === BACK.join(' '));
    const menuTap = calls.findIndex(
      (c) => c.join(' ') === 'shell input tap 1017 194',
    );
    expect({ back: back >= 0, menuTap: menuTap >= 0 }).toEqual({
      back: true,
      menuTap: true,
    });
    expect(back).toBeLessThan(menuTap);
    expect((error as Error).message).toBe(STOP);
  });

  it('chooses neither of the dialog’s answers', async () => {
    const { calls } = await walk([DIALOG, AFTER_BACK]);

    // On that phone "No, thanks" is [488,1594][719,1720] and "Continue"
    // [740,1594][996,1720]: no tap may land in their row.
    const taps = calls
      .filter((c) => c[1] === 'input' && c[2] === 'tap')
      .map((c) => ({ x: Number(c[3]), y: Number(c[4]) }));
    expect(taps.filter(({ y }) => y >= 1594 && y <= 1720)).toEqual([]);
  });
});
