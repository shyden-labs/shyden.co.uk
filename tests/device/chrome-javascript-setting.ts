import { present } from '../../src/lib/present';
import { itemAt } from '../../src/lib/item-at.ts';
import { ANDROID_RUN_FILES } from '../../scripts/phone-files.mjs';
import { join } from 'node:path';
import { adb } from '../../scripts/adb.mjs';
import { CHROME_PACKAGE } from './chrome-foreground';
import {
  centreOf,
  findNode,
  parseUiDump,
  radioBefore,
  type NodeQuery,
  type UiNode,
} from './ui-dump';

/**
 * Blocks and restores JavaScript through Chrome's OWN Settings > Site settings > JavaScript,
 * by real taps on the phone (#1047, Shyden's ruling 2026-11-06). `test.use({ javaScriptEnabled:
 * false })` is inert on the phone's one adopted context, and the DevTools switch
 * (`Emulation.setScriptExecutionDisabled`) was offered and not chosen: a tester's real
 * visitor turns it off here.
 *
 * Every control is found in a `uiautomator dump` by what it says and tapped at the centre of
 * its bounds with `adb shell input tap`; the page's controls are never set by script. A
 * screen that does not show what the walk expects fails naming the control it looked for.
 */

const SETTLE_MS = 600;
/** How many dumps one wait may take before it fails naming what it waited for. */
const WAIT_DUMPS = 20;
/** How many swipes a scroll-to-find may make before it fails naming what it looked for. */
const MAX_SWIPES = 12;

const ALLOW_LABEL = 'Sites can use JavaScript';
const BLOCK_LABEL = "Don't allow sites to use JavaScript";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const DUMP_FILE = ANDROID_RUN_FILES.uiDump;
/** Killed by a signal (128 + SIGKILL's 9), as `uiautomator` is after it has written the file. */
const KILLED = 137;

/**
 * Whether `uiautomator dump` wrote the file, though it exited non-zero.
 * Measured on the OPPO (2026-11-08, #1027): it printed "UI hierchary dumped
 * to: /sdcard/ui.xml" (the tool's own spelling) and then exited 137, killed
 * after it had finished. Only that exact pair counts; any other failure is
 * thrown as it came.
 */
function wroteBeforeKilled(error: unknown): boolean {
  const cause = error instanceof Error ? error.cause : undefined;
  if (!(cause instanceof Error)) return false;
  const { status, stdout } = cause as Error & {
    status?: number;
    stdout?: string | Buffer | null;
  };
  return (
    status === KILLED &&
    (stdout ?? '')
      .toString()
      .split('\n')
      .some((line) => line.trim() === `UI hierchary dumped to: ${DUMP_FILE}`)
  );
}

/** Writes the phone's screen to DUMP_FILE on the phone with `uiautomator dump`. */
function writeDump(): void {
  try {
    adb(['shell', 'uiautomator', 'dump', DUMP_FILE]);
  } catch (error) {
    if (!wroteBeforeKilled(error)) throw error;
  }
}

/** What the phone's screen shows now, read by `uiautomator dump`. */
export function dump(): UiNode[] {
  writeDump();
  return parseUiDump(adb(['shell', 'cat', DUMP_FILE]));
}

/** A node the screen really shows: a dump can still hold the screens behind this one. */
function shown(nodes: readonly UiNode[], query: NodeQuery): UiNode | undefined {
  const screen = itemAt(nodes, 0).bounds;
  return nodes.find(
    (node) =>
      findNode([node], query) !== undefined &&
      node.bounds.top >= screen.top &&
      node.bounds.bottom <= screen.bottom &&
      node.bounds.right <= screen.right,
  );
}

function describe(query: NodeQuery): string {
  return JSON.stringify(query);
}

async function waitFor(query: NodeQuery, why: string): Promise<UiNode[]> {
  for (let i = 0; i < WAIT_DUMPS; i++) {
    const nodes = dump();
    if (shown(nodes, query)) return nodes;
    await sleep(SETTLE_MS);
  }
  throw new Error(
    `Chrome's settings walk: waited for ${describe(query)} (${why}) and the screen never showed it`,
  );
}

/** A real tap at the centre of `node`, sent with adb. */
export function tap(node: UiNode): void {
  const { x, y } = centreOf(node);
  adb(['shell', 'input', 'tap', String(x), String(y)]);
}

/** Taps the node the screen shows for `query`, swiping the list up until it appears. */
async function scrollToAndTap(query: NodeQuery, why: string): Promise<void> {
  for (let i = 0; i <= MAX_SWIPES; i++) {
    const nodes = dump();
    const node = shown(nodes, query);
    if (node) {
      tap(node);
      await sleep(SETTLE_MS);
      return;
    }
    const { right, bottom } = itemAt(nodes, 0).bounds;
    adb([
      'shell',
      'input',
      'swipe',
      String(Math.round(right / 2)),
      String(Math.round(bottom * 0.75)),
      String(Math.round(right / 2)),
      String(Math.round(bottom * 0.3)),
      '300',
    ]);
    await sleep(SETTLE_MS);
  }
  throw new Error(
    `Chrome's settings walk: looked for ${describe(query)} (${why}) through ${MAX_SWIPES} swipes and never found it`,
  );
}

/**
 * Chrome's menu button, found by its view id: its label changes with the
 * phone's language, and the 2026-11-28 run failed every Android test when an
 * en-GB phone said "Customise" (#1272).
 */
export const MENU_BUTTON = { resourceId: 'com.android.chrome:id/menu_button' };

/**
 * Chrome's own notification-permission dialog ("Chrome notifications make things easier"),
 * found by its view id. It covers the page and hides the menu button: the 2026-12-05 run met
 * it and failed the walk (#1272).
 */
export const NOTIFICATION_DIALOG = {
  resourceId: 'com.android.chrome:id/notification_permission_rationale_title',
};

/**
 * Taps the browser's menu button. With no tab open Chrome shows its tab switcher instead, which
 * has no menu button: a real tap on its New tab button opens one, as a visitor would. Chrome's
 * notification dialog is closed with a real Back key press, which answers neither "No, thanks"
 * nor "Continue", so the phone's owner keeps that choice (measured on the phone: the dialog
 * closed and the notification permission was unchanged).
 */
async function openBrowserMenu(): Promise<void> {
  for (let i = 0; i < WAIT_DUMPS; i++) {
    const nodes = dump();
    const menu = shown(nodes, MENU_BUTTON);
    if (menu) {
      tap(menu);
      await sleep(SETTLE_MS);
      return;
    }
    if (shown(nodes, NOTIFICATION_DIALOG)) {
      adb(['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
      await sleep(SETTLE_MS);
      continue;
    }
    const newTab = shown(nodes, { description: 'New tab' });
    if (newTab && shown(nodes, { description: 'Manage open tabs' }))
      tap(newTab);
    await sleep(SETTLE_MS);
  }
  throw new Error(
    `Chrome's settings walk: waited for ${describe(MENU_BUTTON)} (the browser menu button) and the screen never showed it`,
  );
}

export const SCREENSHOT_FILE = ANDROID_RUN_FILES.walkScreenshot;
/** How many walks have failed in this worker, so each keeps its own files. */
let failures = 0;

/**
 * Keeps what the phone's screen shows (a screenshot and a uiautomator dump) in `dir`, and
 * says where, or why it could not (#1272: a walk that kept nothing left its cause unknown).
 */
function keepTheScreen(dir: string): string {
  failures += 1;
  const png = join(dir, `chrome-settings-walk-${failures}.png`);
  const xml = join(dir, `chrome-settings-walk-${failures}.xml`);
  try {
    adb(['shell', 'screencap', '-p', SCREENSHOT_FILE]);
    adb(['pull', SCREENSHOT_FILE, png]);
    writeDump();
    adb(['pull', DUMP_FILE, xml]);
    return `the screen it met: ${png} and ${xml}`;
  } catch (error) {
    return `the screen could not be captured: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Puts Chrome's JavaScript setting to `allowed`, then returns to the page. Reads the setting
 * back from the screen and throws, naming it, when it is not what was asked for. When the
 * walk fails and `evidenceDir` is given, the error names a screenshot and a UI dump of the
 * screen it failed on, kept there (#1272).
 */
export async function setChromeJavaScript(
  allowed: boolean,
  { evidenceDir }: { evidenceDir?: string } = {},
): Promise<void> {
  try {
    await walkToJavaScript(allowed);
  } catch (error) {
    if (!evidenceDir) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}; ${keepTheScreen(evidenceDir)}`, {
      cause: error,
    });
  }
}

async function walkToJavaScript(allowed: boolean): Promise<void> {
  adb([
    'shell',
    'am',
    'start',
    '-n',
    `${CHROME_PACKAGE}/com.google.android.apps.chrome.Main`,
  ]);
  await openBrowserMenu();
  await scrollToAndTap({ text: 'Settings' }, 'the menu entry');
  await waitFor({ text: 'Search settings' }, 'the Settings screen');
  await scrollToAndTap({ text: 'Site settings' }, 'a Settings entry');
  await waitFor({ text: 'All sites' }, 'the Site settings screen');
  await scrollToAndTap({ text: 'JavaScript' }, 'a Site settings entry');
  await waitFor({ text: ALLOW_LABEL }, 'the JavaScript setting');

  const wanted = allowed ? ALLOW_LABEL : BLOCK_LABEL;
  const before = dump();
  if (!radioBefore(before, wanted).checked) {
    tap(
      present(
        shown(before, { text: wanted }),
        'shown(before, { text: wanted })',
      ),
    );
    await sleep(SETTLE_MS);
  }
  const after = dump();
  if (!radioBefore(after, wanted).checked)
    throw new Error(
      `Chrome's JavaScript setting: tapped "${wanted}" and the screen still shows it unchosen`,
    );

  // Back out with the real Back key, three times: to Site settings, to Settings, to the page.
  for (let i = 0; i < 3; i++) {
    adb(['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
    await sleep(SETTLE_MS);
  }
}
