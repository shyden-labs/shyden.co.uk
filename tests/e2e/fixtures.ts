import { mkdirSync, writeFileSync } from 'node:fs';
import { refuseMouseOnPhone } from '../device/no-mouse-on-phone';
import {
  test as base,
  expect,
  chromium,
  type BrowserContext,
  type Download,
  type Page,
  type APIRequestContext,
} from '@playwright/test';
import {
  CHROME_PACKAGE,
  checkChromeForeground,
} from '../device/chrome-foreground';
import { adb, renderedScreen } from '../../scripts/adb.mjs';
import {
  type ClockProbe,
  chromeRelaunchFailure,
  clockProbeFailure,
  emulatedScreenFailure,
} from '../device/harness-checks';
import { openTabsAsAVisitor } from '../device/visitor-tab';
import {
  DEVICE_DOWNLOAD_BEHAVIOUR,
  emptyDeviceDownloads,
  onRealDevice,
} from '../device/device-downloads';
import type { BaseUrlAwareApi } from '../base-url-calls';
import {
  disposeAll,
  type InitScriptDisposable,
} from '../device/init-script-disposals';
import { refuseUndeclaredClock } from '../device/clock-declaration';
import { servingYaweloMedia } from './yawelo-media';
import { setChromeJavaScript } from '../device/chrome-javascript-setting';
import { STOP_FILE_ENV, stopRunOnWalkFailure } from '../device/walk-stop';
import { closeAllBut, keepATab } from '../device/keep-a-tab';

/** A test carrying this tag needs JavaScript switched off (#1047). */
const JAVASCRIPT_BLOCKED_TAG = '@javascript-blocked';

/** Room for the settings walks around a `@javascript-blocked` test, and for a worker's first. */
const SETTINGS_WALKS_MS = 120_000;

const CDP_URL = process.env.ANDROID_CDP_URL ?? 'http://127.0.0.1:9222';

/** HTTP-verb methods this suite wraps on `page.request` (== `context.request`; see below). */
const REQUEST_METHODS = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'fetch',
] as const;

/**
 * Every Playwright API this suite reaches for whose behaviour depends on `baseURL` -- confirmed
 * by reading Playwright's own source, not assumed: `page.goto`, `page.request.*`,
 * `expect(page).toHaveURL(string)` and `page.route`'s glob matching all read
 * `browserContext._options.baseURL`, empty for the device's adopted context (see the
 * `context`/`page` fixtures below, which were never created through `newContext({ baseURL })`).
 * The bare `request` fixture is the one exception -- Playwright builds it via
 * `playwright.request.newContext()` (`playwright/lib/index.js`), independently of any
 * `browser`/`context` override, so it does not automatically share the adopted context's gap;
 * see its own row for the mechanism and the on-device measurement that confirmed it.
 *
 * `resolved: true` means a relative URL is safe on-device, whether because the fixtures
 * below patch it or because it was measured to already work through its own mechanism.
 * `resolved: false` means `tests/e2e/baseurl-guard.spec.ts` fails on a relative URL -- or on one
 * it cannot resolve, and says which -- naming this row's callee, rather than the gap surfacing
 * later as a confusing device-only failure with no signpost. A row is matched by the SHAPE of a
 * call and its URL judged by what it resolves to (`tests/base-url-calls.ts`), so a constant, a
 * comment or a line break cannot fool it (#215). This is the single source of truth for the patches and the guard together: add a
 * row here whenever this suite starts calling a new baseURL-aware API, and the two cannot drift
 * apart -- an unlisted API is invisible to both.
 */
export const BASE_URL_AWARE_APIS: readonly BaseUrlAwareApi[] = [
  {
    callee: 'page.goto',
    resolved: true,
    reason:
      'the page fixture resolves the URL against baseURL before calling the real goto',
  },
  ...REQUEST_METHODS.map((method) => ({
    callee: `page.request.${method}`,
    resolved: true,
    reason:
      'the page fixture resolves string URL arguments against baseURL before calling the ' +
      'real method',
  })),
  ...REQUEST_METHODS.map((method) => ({
    callee: `context.request.${method}`,
    resolved: true,
    reason:
      "page.request and context.request are the same APIRequestContext instance (Playwright's " +
      'own docs: "page.request ... returns the same instance as browserContext.request"), so ' +
      'patching page.request resolves this call shape too',
  })),
  ...REQUEST_METHODS.map((method) => ({
    callee: `request.${method}`,
    bare: true,
    resolved: true,
    reason:
      "measured directly on the physical device (tests/e2e/head-and-sitemap.spec.ts's " +
      '"the bare request fixture..." test): Playwright builds the `request` fixture via ' +
      '`playwright.request.newContext()` (playwright/lib/index.js), a construction path ' +
      "independent of this file's `browser`/`context` overrides entirely, and it resolved a " +
      'relative literal correctly with no patch from this file',
  })),
  {
    callee: 'page.route',
    glob: true,
    resolved: false,
    reason:
      'not patched -- a glob starting with `*` skips baseURL resolution entirely ' +
      '(`resolveGlobBase`\'s own `!match.startsWith("*")` check in coreBundle.js), which is ' +
      'why `glob` exempts that shape; a glob NOT starting with `*` goes through the same ' +
      'resolveBaseURL joining as goto and would not resolve',
  },
  {
    callee: 'context.route',
    glob: true,
    resolved: false,
    reason: 'not patched, same gap and same `*`-prefix exemption as page.route',
  },
  {
    callee: 'page.waitForURL',
    resolved: false,
    reason:
      'not patched -- no current call site, but reads context baseURL the same way goto does',
  },
  {
    callee: 'page.waitForRequest',
    resolved: false,
    reason: 'not patched -- no current call site',
  },
  {
    callee: 'page.waitForResponse',
    resolved: false,
    reason: 'not patched -- no current call site',
  },
  {
    callee: 'toHaveURL',
    resolved: false,
    reason:
      'not patched -- existing call sites all pass a regex, which never consults baseURL, so ' +
      'they are unaffected; a future call passing a plain relative string would read the same ' +
      'empty context baseURL that goto does',
  },
];

// Marks an APIRequestContext whose methods this module has already wrapped. `page.request` is
// the same long-lived, context-scoped object on every test in the worker (unlike `page`
// itself, which context.newPage() recreates fresh each test), so without this guard every test
// would wrap the previous test's wrapper again, nesting deeper each time.
const REQUEST_PATCHED = Symbol('shyden-baseurl-request-patch');

/** Guards the one-time `context.addInitScript` patch below, same role and same reasoning as REQUEST_PATCHED. */
const INIT_SCRIPT_PATCHED = Symbol('shyden-context-addinitscript-patch');

/**
 * Reassigned to a fresh array at the TOP of every test's `context` fixture invocation (below)
 * and drained at the bottom of the same invocation -- the patched `context.addInitScript`
 * (installed once, the first time any test needs it) always pushes into whichever array is
 * current, so each test's own disposals stay its own even though the patch itself is installed
 * only once. Safe as plain module state, not fixture-threaded: real-device runs are always
 * `workers: 1`, `fullyParallel: false` (playwright.device.config.ts's own comment: "One phone,
 * one shared context, one localStorage origin"), so exactly one test's array is ever live.
 */
let currentTestInitScriptDisposals: InitScriptDisposable[] = [];

// One blank tab kept open for the whole run: closing Chrome's last tab puts the Launcher in
// front, and the next test's foreground check fails on it (#1215, tests/device/keep-a-tab.ts).
let keptTab: Page | undefined;

/**
 * Whether the running test declares the clock it installs (`installsAClock`, #854), set at the
 * top of every test's `context` fixture and read by the clock guard installed once on the
 * shared context. Plain module state for the same reason as the array above.
 */
let currentTestDeclaresClock = false;

/**
 * The harness's once-per-worker checks (#1178) run on the worker's first test, which is the
 * first point where the site's own origin is known (`baseURL` is a test option). Plain module
 * state: a worker is its own process, so each worker starts at `false`.
 */
let workerChecked = false;
/** The origin the worker's tests ran against, kept for the clock worker's closing check. */
let workerBaseURL: string | undefined;

/** Chrome's pid on the phone, as `pidof` prints it ('' when Chrome is not running). */
const chromePid = (): string => adb(['shell', 'pidof', CHROME_PACKAGE]).trim();

/** Whether `page` runs on Playwright's fake clock, read on the page itself (#854). */
const clockOnPage = (page: Page): Promise<ClockProbe> =>
  page.evaluate(() => ({
    fakeClock:
      typeof (globalThis as { __pwClock?: unknown }).__pwClock !== 'undefined',
    nativeFrames: requestAnimationFrame.toString().includes('[native code]'),
  }));

/** Throws `failure`, when there is one, so the fixture fails the test naming it. */
const failWith = (failure: string | null): void => {
  if (failure !== null) throw new Error(failure);
};

/**
 * Every fixture below that needs `baseURL` calls this instead of trusting it -- a bare `!`
 * assertion crashes with a generic, unnamed "Cannot read properties of undefined" if it is
 * ever wrong, and silently falling back to the unresolved URL (what the `goto`/`request`
 * patches did before this fix) reproduces the exact confusing device-only failure this whole
 * file exists to prevent, just one level further downstream and with no signpost pointing back
 * at the real cause. One named assertion, used everywhere, is the file's own "assert the end
 * state, name the cause" standard applied to itself.
 */
function requireBaseURL(baseURL: string | undefined): string {
  if (!baseURL) {
    throw new Error(
      'Real device fixtures need `use.baseURL` set (playwright.device.config.ts sets it to ' +
        'http://localhost:4321) -- without it there is nothing to resolve a relative URL ' +
        'against, and Chrome rejects a bare relative string outright.',
    );
  }
  return baseURL;
}

/**
 * Real-device runs are a separate Playwright invocation with its own config, so the choice
 * is made once, at module load, rather than per test. Desktop keeps `base` verbatim: an
 * override that merely *reproduced* the defaults would be one refactor away from dropping
 * an option an engine's device descriptor sets.
 *
 * `installsAClock` (#854) is set only by the phone's `android-chrome-clock` project
 * (playwright.device.config.ts), which runs the tests tagged `@installs-a-clock` in a worker
 * of their own. Playwright cannot take a clock back out of the phone's one context, so that
 * worker's CDP connection ends, and the clock with it, before any other test runs
 * (tests/device/clock-declaration.ts).
 */
const realDeviceTest = base.extend<
  { context: BrowserContext; page: Page },
  { installsAClock: boolean }
>({
  installsAClock: [false, { scope: 'worker', option: true }],
  browser: [
    async ({ installsAClock }, use, workerInfo) => {
      const browser = await chromium.connectOverCDP(CDP_URL);
      // Attached over plain CDP, Playwright points the phone's downloads at a folder on the
      // Mac, and every one of them ends `canceled` (#308). This points them at the phone's
      // own folder. Chrome keeps the download PATH per browser context but download EVENTS
      // per session, so Playwright's own session still sees every download; this session
      // stays open for the worker's life, because detaching may put the behaviour back.
      const downloads = await browser.newBrowserCDPSession();
      await downloads.send(
        'Browser.setDownloadBehavior',
        DEVICE_DOWNLOAD_BEHAVIOUR,
      );
      emptyDeviceDownloads();
      // A run that crashed with JavaScript blocked left it off in Chrome's own settings
      // (#1047): every worker puts it back before the first test.
      // A walk that fails keeps the screen it met in the project's results (#1272).
      mkdirSync(workerInfo.project.outputDir, { recursive: true });
      try {
        await setChromeJavaScript(true, {
          evidenceDir: workerInfo.project.outputDir,
        });
      } catch (error) {
        // Every later worker would walk again on the same stuck screen and fail
        // in milliseconds, so the walk stops the run and names why (#1272).
        stopRunOnWalkFailure(error, {
          stopFile: process.env[STOP_FILE_ENV],
          writeFile: (file, text) => writeFileSync(file, text),
          kill: (pid, signal) => process.kill(pid, signal),
          runnerPid: process.ppid,
        });
      }
      await use(browser);
      // The clock worker's tests installed a clock on the phone's one context, so a new page
      // must show it: that proves the probe, and so every other worker's "no clock" (#854).
      const context = browser.contexts()[0];
      if (installsAClock && context && workerBaseURL) {
        const probe = await context.newPage();
        try {
          await probe.goto(new URL('/', workerBaseURL).href);
          failWith(clockProbeFailure(await clockOnPage(probe), 'installed'));
        } finally {
          await probe.close();
        }
      }
      emptyDeviceDownloads();
      // Disconnects the client. It does not close Chrome on the phone.
      await browser.close();
    },
    // The first thing a worker does is a walk through Chrome's settings (above).
    { scope: 'worker', timeout: SETTINGS_WALKS_MS },
  ],

  context: async ({ browser, baseURL, installsAClock }, use, testInfo) => {
    // The phone has exactly one context and newContext() is unsupported, so every test
    // shares it -- which means state does not clear itself between tests the way it does
    // for a fresh desktop context.
    const context = browser.contexts()[0];
    if (!context)
      throw new Error('Real device exposed no browser context over CDP.');
    // Every tab below, and any a test opens, is one Chrome made for a VIEW intent: a tab
    // made over DevTools crashes Chrome when a <datalist> shows its suggestions (#807).
    openTabsAsAVisitor(context);

    const resolvedBaseURL = requireBaseURL(baseURL);
    keptTab = await keepATab(context, keptTab);
    const scratch = await context.newPage();
    const cdp = await context.newCDPSession(scratch);
    await cdp.send('Storage.clearDataForOrigin', {
      origin: new URL(resolvedBaseURL).origin,
      storageTypes: 'all',
    });
    await cdp.detach();
    if (!workerChecked) {
      workerChecked = true;
      workerBaseURL = resolvedBaseURL;
      // A page of the site's own, with its viewport meta, as the tests see it.
      await scratch.goto(new URL('/classroom-groups', resolvedBaseURL).href);
      // What the device itself says its screen is: adb cannot be fooled by an emulated profile.
      failWith(
        emulatedScreenFailure(
          await scratch.evaluate(() => ({
            ua: navigator.userAgent,
            touchPoints: navigator.maxTouchPoints,
            dpr: devicePixelRatio,
            cssWidth: innerWidth,
          })),
          renderedScreen(
            adb(['shell', 'wm', 'size']),
            adb(['shell', 'wm', 'density']),
          ),
        ),
      );
      // This worker's connection is new, so no earlier worker's clock may be on its pages.
      if (!installsAClock)
        failWith(clockProbeFailure(await clockOnPage(scratch), 'none'));
    }
    await scratch.close();
    await context.clearCookies();
    // Chrome crashing in a test (#807) is named in that test, not in the next one to connect.
    const chromeAtStart = chromePid();

    // Fresh bucket for THIS test -- see currentTestInitScriptDisposals's own comment for why
    // plain module state is safe here.
    currentTestInitScriptDisposals = [];
    // A clock installed on this context can never be removed (#854), so only a test that
    // declares one may install it; the guard is installed once and reads this per call.
    currentTestDeclaresClock = installsAClock;
    refuseUndeclaredClock(context.clock, () => currentTestDeclaresClock);
    const patchable = context as BrowserContext & {
      [INIT_SCRIPT_PATCHED]?: true;
    };
    if (!patchable[INIT_SCRIPT_PATCHED]) {
      // `context.addInitScript` is a real Playwright API that returns a `Disposable`
      // specifically so a caller can undo it (playwright-core's types.d.ts: "Disposable ...
      // returned ... to allow undoing the corresponding action" / "removes the init script").
      // No desktop test in this suite has ever needed to call `.dispose()` because Playwright
      // hands every desktop test a brand-new context -- the init script dies with it, for
      // free. The real device has exactly ONE adopted context for the WHOLE run
      // (`browser.newContext()` is unsupported -- see the `browser` fixture above), so without
      // this, an init script registered by one test has no supported way to be scoped to just
      // that test: it silently keeps running on every later test's page for the rest of the
      // run. Measured, not theorised -- reproduced live, in total isolation from the other
      // ~174 tests: running classroom-groups-privacy.spec.ts's "a mid-module failure still
      // cannot leak the class list" test (registers a context.addInitScript that makes
      // `matchMedia` throw) immediately before either "the tool still makes groups" (same
      // file) or "a muted choice survives a reload, and a full shuffle then fetches no audio at all" (a DIFFERENT file, 18 tests later in a
      // full run) reproduces that later test's exact full-run failure signature with nothing
      // else involved. Disposing every init script a test added, the instant that test ends,
      // is what a fresh desktop context gives every desktop test for free -- see
      // docs/superpowers/specs/2026-08-08-real-device-test-harness-design.md for the design
      // this fixture implements.
      const rawAddInitScript = context.addInitScript.bind(context) as (
        script: unknown,
        arg?: unknown,
      ) => Promise<InitScriptDisposable>;
      // Deliberately loosely typed, scoped to just this wrapper (mirrors the `request` patch
      // below): `addInitScript`'s generic `Arg` parameter does not survive being re-wrapped
      // through `Parameters<>`/`ReturnType<>` utility types cleanly, and the two shapes this
      // suite actually calls (a zero-arg function; a function with one plain-object arg) do
      // not need that generic to be preserved to stay correct at the JS level.
      context.addInitScript = (async (script: unknown, arg?: unknown) => {
        const disposable = await rawAddInitScript(script, arg);
        currentTestInitScriptDisposals.push(disposable);
        return disposable;
      }) as BrowserContext['addInitScript'];
      patchable[INIT_SCRIPT_PATCHED] = true;
    }

    // A test tagged `@javascript-blocked` runs with JavaScript off in Chrome's own Site
    // settings, set by real taps before and put back after, whatever the test did (#1047).
    const blocked = testInfo.tags.includes(JAVASCRIPT_BLOCKED_TAG);
    // Two walks through Chrome's settings, one each way, take longer than a test's own budget.
    if (blocked) testInfo.setTimeout(testInfo.timeout + SETTINGS_WALKS_MS);
    // A walk that fails keeps the screen it met in this test's results (#1272).
    const walk = { evidenceDir: testInfo.outputDir };
    if (blocked) mkdirSync(testInfo.outputDir, { recursive: true });
    if (blocked) await setChromeJavaScript(false, walk);
    try {
      await servingYaweloMedia(context, () => use(context));
    } finally {
      if (blocked) await setChromeJavaScript(true, walk);
    }

    // A clock this test paused would stay paused for the next test on the shared context: that
    // test's page then sees no time pass (measured on the phone: 0 ms in 1 s real, #1044). The
    // clock cannot be removed (#854), but resumed it runs at real speed again.
    if (installsAClock) await context.clock.resume();

    // Undo every init script THIS test added -- see the patch comment above. Order does not
    // matter: each disposal only ever removes its own script. A refusal fails the test once
    // the pages are closed, never in silence: a script left behind runs on every later page.
    try {
      await disposeAll(currentTestInitScriptDisposals.splice(0));
    } finally {
      // Leave the context open -- it belongs to the device, not to the test.
      keptTab = await keepATab(context, keptTab);
      await closeAllBut(context, keptTab);
    }
    failWith(chromeRelaunchFailure(chromeAtStart, chromePid()));
  },

  page: async ({ context, baseURL, colorScheme }, use, testInfo) => {
    // Chrome losing the foreground is a real, observed failure (147 and 62 failed in
    // otherwise-clean runs; see tests/device/chrome-foreground.ts). The preflight confirms it
    // once; this re-checks it before each test and fails the test naming the holder (#1073).
    checkChromeForeground(testInfo.title);

    const page = await context.newPage();
    // The theme is pinned per test (#142 §6.2). The phone's context was made
    // by Chrome, not by Playwright, so the `colorScheme` option never reaches
    // it by itself, and a run would follow the phone's own appearance setting.
    // Emulating it on each page applies the project's scheme, or a test's own
    // `test.use({ colorScheme })`, over CDP (Emulation.setEmulatedMedia).
    await page.emulateMedia({ colorScheme });
    // A tap on the phone is a touch and a scroll a finger drag (#996).
    refuseMouseOnPhone(page);
    // Every download a test causes must COMPLETE on the phone (#308). A test that checks only a
    // filename would otherwise pass over a download that never saved, which is how every export
    // in the phone run failed, `canceled` with 0 bytes, while its tests stayed green.
    const downloads: Download[] = [];
    page.on('download', (download) => downloads.push(download));
    const resolvedBaseURL = requireBaseURL(baseURL);

    // This context was never created via `newContext({ baseURL })` -- Chrome made it, not
    // Playwright, so the server-side `browserContext._options.baseURL` that `page.goto()`
    // normally reads is empty. Measured directly: calling `page.goto('/classroom-groups')`
    // against this context throws `Protocol error (Page.navigate): Cannot navigate to
    // invalid URL`, because Chrome receives the literal relative string with nothing to
    // resolve it against. There is no supported API to set baseURL on an existing context
    // after the fact, so this resolves it client-side before the call ever reaches the
    // browser. `new URL(url, baseURL)` passes an already-absolute `url` through unchanged,
    // so specs that pass a full URL are unaffected.
    const rawGoto = page.goto.bind(page);
    page.goto = (async (url: string, options?: Parameters<Page['goto']>[1]) =>
      rawGoto(
        new URL(url, resolvedBaseURL).toString(),
        options,
      )) as Page['goto'];

    // `page.request` has the identical gap, for the identical reason. Wrapped generically
    // over REQUEST_METHODS -- rather than seven hand-written near-duplicates -- so
    // BASE_URL_AWARE_APIS above and the patch loop below cannot silently drift apart: adding a
    // method to one without the other is either a dead guard row or an unlisted patch, not a
    // quiet gap. `fetch`'s first argument can be a Request object (from route interception),
    // not only a URL string, so only string arguments are resolved.
    //
    // BASE_URL_AWARE_APIS documents every other baseURL-aware API this suite could reach for
    // (the bare `request` fixture, `page.route`, `waitForURL`/`waitForRequest`/
    // `waitForResponse`, `toHaveURL`). Some are proven safe by their own mechanism, some are
    // not patched here and not currently called with a relative URL either (verified: see
    // BASE_URL_AWARE_APIS's `reason` fields) -- so a relative URL reaching any row marked
    // `resolved: false` would misbehave on-device exactly as goto did before this fixture
    // existed. tests/e2e/baseurl-guard.spec.ts fails the build the moment one is added, rather
    // than leaving it to be found as a confusing device-only failure.
    const request = page.request as APIRequestContext & {
      [REQUEST_PATCHED]?: true;
    };
    if (!request[REQUEST_PATCHED]) {
      // Every wrapped method has the same (url, options?) shape at the JS level even though
      // their TS signatures differ enough (get/post/.../head take `url: string`; fetch takes
      // `urlOrRequest: string | Request`) that a generic loop can't satisfy all seven at once.
      // `loose` is the one deliberately-untyped seam, scoped to just this loop.
      const loose = request as unknown as Record<
        string,
        (...args: unknown[]) => Promise<unknown>
      >;
      for (const method of REQUEST_METHODS) {
        const original = loose[method].bind(request);
        loose[method] = (urlOrRequest: unknown, options?: unknown) =>
          original(
            typeof urlOrRequest === 'string'
              ? new URL(urlOrRequest, resolvedBaseURL).toString()
              : urlOrRequest,
            options,
          );
      }
      request[REQUEST_PATCHED] = true;
    }

    await use(page);
    const unfinished = (
      await Promise.all(
        downloads.map(async (download) => ({
          name: download.suggestedFilename(),
          failure: await download.failure(),
        })),
      )
    ).filter(({ failure }) => failure !== null);
    await page.close().catch(() => {});
    if (unfinished.length > 0)
      throw new Error(
        `${unfinished.length} download(s) this test caused did not complete on the phone: ` +
          unfinished
            .map(({ name, failure }) => `"${name}" (${failure})`)
            .join(', '),
      );
  },
});

/**
 * The desktop engines' fixtures are Playwright's own, with one addition: the
 * media host is answered from the stand-ins (see yawelo-media.ts).
 */
const desktopTest = base.extend<{ context: BrowserContext }>({
  context: async ({ context }, use) =>
    servingYaweloMedia(context, () => use(context)),
});

export const test = onRealDevice() ? realDeviceTest : desktopTest;
export { expect };
