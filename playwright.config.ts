import { defineConfig, devices } from '@playwright/test';

/**
 * Specs that assert HTTP responses and DOM text, and never render.
 *
 * A sitemap's URLs, a canonical tag, whether two words come out touching:
 * `textContent` is spec-defined, so these bytes do not vary by engine. Running
 * them on all five projects cost four extra runs each and returned nothing the
 * first run had not already proven.
 *
 * The boundary is mechanical, not editorial -- a spec is content-only exactly
 * when it never drives the viewport -- so it is enforced rather than trusted:
 * tests/unit/browser-matrix.test.ts fails if anything listed here calls
 * `setViewportSize` or carries `@emulated-viewport`, if a name here stops
 * matching a real file, or if any engine project stops ignoring these.
 *
 * `site-meta.spec.ts` is deliberately NOT here. It mixes three content
 * assertions with a parameterised 404 layout test that does resize, and the
 * layout half has to keep running everywhere.
 */
export const CONTENT_ONLY_SPECS = [
  'head-and-sitemap.spec.ts',
  'seo.spec.ts',
  'baseurl-guard.spec.ts',
  'rendered-text.spec.ts',
  'locale-parity.spec.ts',
  'copy-reaches-a-page.spec.ts',
];

const contentOnly = new RegExp(
  `(?:${CONTENT_ONLY_SPECS.map((s) => s.replace(/\./g, '\\.')).join('|')})$`,
);

/**
 * The visual-regression suite, scoped to its own single-engine project (#33).
 *
 * It cannot join `content`: that project's specs are guarded as ones which
 * never drive the viewport, and a baseline needs a desktop width AND a mobile
 * one. It must not join the five engines either -- that would demand five sets
 * of baselines for a question about OUR css, not about WebKit's.
 */
// Anchored on a path boundary, not just the suffix. `/visual\.spec\.ts$/`
// also claims `audiovisual.spec.ts` -- and because the five engines IGNORE
// this pattern, a spec so named would silently stop running everywhere.
// Same substring trap as `/glory-points` matching `/id/glory-points` in
// #21 Stage 4; caught here by the guard rather than in production.
const visualOnly = /(?:^|\/)visual\.spec\.ts$/;

/**
 * One engine, one set of baselines -- and OPT-IN, behind `VISUAL=1`.
 *
 * Exported so `tests/unit/browser-matrix.test.ts` can pin its shape without
 * the env var set, and conditional so the ordinary `npm run test:e2e` run is
 * unchanged: a bare GitHub runner and the pinned container render text
 * differently, and comparing container-made baselines on a bare runner fails
 * for a reason that has nothing to do with the site.
 *
 * A wrong env var cannot make this pass vacuously. `--project=visual` against
 * a config that does not declare it is a hard Playwright error, not an empty
 * run -- the liveness control is the tool's own.
 *
 * The widths come from `test.use` inside the spec rather than from a device
 * here, so the two viewports sit beside the assertions that depend on them.
 */
export const VISUAL_PROJECT = {
  name: 'visual',
  use: { ...devices['Desktop Chrome'] },
  testMatch: visualOnly,
};

const ENGINES = [
  { name: 'chromium', device: 'Desktop Chrome' },
  { name: 'firefox', device: 'Desktop Firefox' },
  { name: 'webkit', device: 'Desktop Safari' },
  { name: 'mobile-chrome', device: 'Pixel 5' },
  { name: 'mobile-safari', device: 'iPhone 13' },
] as const;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // Measure the bytes that ship, not the ones the dev server improvises.
  // `astro dev` renders on request and skips build-time steps — compressHTML,
  // asset hashing, the sitemap — so a suite pointed at it can be entirely
  // green about a page nobody will ever receive. The build is ~1.5s; there is
  // no reason to test anything else.
  //
  // `reuseExistingServer` used to be hardcoded `false` for exactly that
  // reason: left on unconditionally, a dev server already listening on 4321
  // is silently adopted and the whole suite goes back to measuring the wrong
  // thing, with nothing in the output to say so. That hazard is still real —
  // this is now `!!process.env.PW_REUSE_SERVER` instead of always-false
  // because `scripts/test-devices.mjs` (`npm run test:devices`) needs desktop,
  // Android and iOS to share ONE build and ONE server rather than each
  // rebuilding and fighting over port 4321. The invariant this guards is now
  // upheld by the runner, not by this file: `PW_REUSE_SERVER` is set by
  // nothing else, and the runner sets it only after it has (a) freed port
  // 4321 itself, (b) run a fresh `npm run build`, (c) started
  // `astro preview` itself, and (d) fetched `/classroom-groups` and confirmed
  // the response references a hashed `/_astro/` asset — proof the server is
  // previewing a fresh build, not something already-running and stale. A run
  // of this config that does NOT go through the runner (e.g. a bare
  // `npx playwright test`) never has `PW_REUSE_SERVER` set, so it keeps the
  // original safe behaviour unchanged: refuse an already-listening server.
  /**
   * `{platform}` is in the path DELIBERATELY, not for tidiness.
   *
   * Playwright renders differently on macOS and Linux -- font rasterisation
   * and scrollbars alone are enough -- so a baseline captured on a laptop is
   * not the baseline CI compares against. Spelling the platform into the
   * filename makes that visible in the diff instead of surfacing as a missing
   * snapshot on a runner nobody was looking at.
   */
  snapshotPathTemplate: 'tests/e2e/__screenshots__/{arg}-{platform}{ext}',
  /**
   * Playwright 1.63 defaults this to `'missing'` (`runner/index.js:583`), and
   * under that default a run whose baseline is absent WRITES the PNG before
   * failing on a soft error. The failure means nothing is silently accepted --
   * but an ordinary CI run still produces a baseline nobody reviewed, and the
   * only guard on that behaviour watched the `--update-snapshots` flag in the
   * workflow. The flag and this default are two doors into the same room, and
   * only one of them was being watched.
   *
   * `'none'` refuses outright and writes nothing, and it is the only value for
   * which `applySuggestedRebaselines` returns early instead of being willing
   * to rewrite expectations during a normal run. Baselines change exactly one
   * way: `npm run test:visual:update`, reviewed as a diff in a PR.
   */
  updateSnapshots: 'none',
  expect: {
    toHaveScreenshot: {
      // The flake policy, MEASURED rather than assumed (#134).
      //
      // 0.002 sounds small and is not: it is a fraction of the IMAGE, and
      // these are full-page screenshots. On `home-en-mobile` (390x2250) it
      // permitted 1,755 differing pixels. A 1px border around a ~180x48
      // button is roughly 2*(180+48) = 456 pixels, so a recolour of every
      // control boundary on the page could never reach the allowance. That
      // is not hypothetical: 13 control borders were recoloured and SEVEN OF
      // EIGHT screenshots reported green, proven by regenerating every
      // baseline with `--update-snapshots=all` and asking git which files
      // actually changed -- all eight had.
      //
      // Zero, because the render is deterministic and that was measured too:
      // two consecutive `--update-snapshots=all` runs in the pinned container
      // on a clean tree rewrote all eight baselines byte-identically, `git
      // status` empty both times. An allowance only buys flake resistance if
      // there is flake to resist. `threshold` below still absorbs sub-visible
      // per-pixel noise -- it decides what COUNTS as a differing pixel, which
      // is the correct place for that tolerance.
      //
      // If a dependency bump ever changes text rasterisation, every
      // screenshot fails at once. That is the intended behaviour: it is a
      // real change to what users see, and it belongs in a reviewed diff.
      maxDiffPixelRatio: 0,
      // The PER-PIXEL tolerance, and the half that was nearly left defaulted.
      // Playwright scores pixels in YIQ space and allows 35215 * threshold^2;
      // the default 0.2 permits ~1409, while recolouring the accent from
      // #0a7d66 to #0a66c2 -- a green button turning blue -- scores only ~488.
      // Every screenshot passed on that change until this line existed. A
      // ratio without a threshold is half a policy: it bounds HOW MANY pixels
      // may differ while letting each one differ almost arbitrarily.
      threshold: 0.1,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4321',
    reuseExistingServer: !!process.env.PW_REUSE_SERVER,
  },
  use: {
    baseURL: 'http://localhost:4321',
    // #44. A test that times out inside `page.goto` leaves ONE LINE of text
    // behind, and the run is gone: `retries` is 0 and nothing is kept. Two
    // occurrences have now been reasoned about from a stack trace and a
    // memory of what the test does.
    //
    // What points away from load is the SIGNATURE, not the margin: the first
    // occurrence was "WebKit encountered an internal error" inside
    // `page.goto` — a browser-process failure, before any assertion ran —
    // and the failing test appears in no project's slowest three.
    //
    // The MARGIN no longer supports the comfort this comment used to claim.
    // It said mobile-safari's max "sits around 10-11.6s against a 30s
    // budget". Measured on the build CI actually runs — the Linux image
    // `mcr.microsoft.com/playwright:v1.63.0-noble` at `--workers=2`, which is
    // what a 4-core GitHub runner takes — whole-test maxima across two full
    // runs were **17.1s and 19.1s**: about 64% of the 30s budget, and roughly
    // twice every other project's tail. `page.goto: Test timeout of 30000ms
    // exceeded` is the TEST timeout, so that is the budget to compare with.
    //
    // A green run on this machine is not evidence either way: CI is
    // `ubuntu-latest`, so `webkit` and `mobile-safari` there are WebKit-GTK,
    // while a macOS checkout runs WebKit-Mac. Different binaries.
    //
    // None of that licenses raising a timeout. These are whole-test
    // durations: they bound the problem, they do not separate a slow
    // navigation from a slow test around one. The next occurrence needs to be
    // diagnosable, not re-argued. See #44 for the full table and the harness
    // that produced it.
    //
    // SINCE THEN THAT SEPARATION IS COLLECTED ON EVERY RUN.
    // `tests/reporters/nav-timing-reporter.ts` reads each navigation's own
    // duration out of the step tree -- it cannot come from the json report,
    // which strips every `pw:api` step -- and `npm run test:e2e` prints them
    // per project beside the whole-test table, into the job summary in CI.
    // So the next occurrence arrives with the navigation's own number
    // attached, and the paragraph above can be settled instead of repeated.
    //
    // `retain-on-failure`, not `on`: a trace per test across ~2200 tests is
    // hundreds of megabytes of artefact for runs that told us nothing. This
    // costs nothing on a green run.
    trace: 'retain-on-failure',

    // A video per journey is a standing requirement of the evidence page
    // (operator, 2026-08-22), and is worth nothing on a normal run: recording
    // ~2200 tests is minutes of wall clock and gigabytes of disk. Gated on the
    // same switch tests/e2e/evidence.ts uses, so an evidence run is exactly
    // `EVIDENCE_DIR=<dir> npx playwright test <spec>` and needs no second flag
    // anybody could forget.
    video: process.env.EVIDENCE_DIR ? 'on' : 'off',
  },
  projects: [
    // Bytes and DOM text are identical on every engine, so running these five
    // times bought four repeats of a result the first run already had. Once is
    // enough. See CONTENT_ONLY_SPECS.
    {
      name: 'content',
      use: { ...devices['Desktop Chrome'] },
      testMatch: contentOnly,
    },
    // Everything that renders, on every engine it has to render on. A collapsed
    // nav wrapper once pushed the header links off-screen and only a real
    // engine could see it -- this half of the matrix is not negotiable.
    ...ENGINES.map(({ name, device }) => ({
      name,
      use: { ...devices[device] },
      testIgnore: [contentOnly, visualOnly],
    })),
    ...(process.env.VISUAL === '1' ? [VISUAL_PROJECT] : []),
  ],
});
