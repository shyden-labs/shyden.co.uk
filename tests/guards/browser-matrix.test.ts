import { itemAt } from '../../src/lib/item-at.ts';
import { beforeAll, describe, it, expect, vi } from 'vitest';
import type { PlaywrightTestConfig } from '@playwright/test';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve, sep } from 'node:path';
import {
  ignoredByGit,
  nonEmpty,
  searched,
  specFilesUnder,
  trackedFiles,
} from '../source-files';
import { NEW_BASELINE, STRAY_SNAPSHOT } from '../git-questions';
import { ENGINES } from '../engines';
import { withoutCommentLines, withoutTsComments } from '../unit/source-text';
import { workflowJobs } from '../workflow-jobs';
import { TEST_PASS_ENV, TEST_PASS_KEYS_ENV } from '../functions/local.mjs';

type PlaywrightConfigModule = typeof import('../../playwright.config');

/*
 * The Playwright config is loaded before the first test, never while this
 * file loads (#731). Measured on the runner (run 38304695925, nine loads):
 * `@playwright/test`, which the config imports, was most of loading this
 * file, against the 700 ms the guards files are cut to. Every reader of these
 * bindings is a test, so each finds them set.
 */
let config: PlaywrightConfigModule['default'];
let VISUAL_PROJECT: PlaywrightConfigModule['VISUAL_PROJECT'];
let VISUAL_MEASURE_PROJECT: PlaywrightConfigModule['VISUAL_MEASURE_PROJECT'];

beforeAll(async () => {
  const playwright = await import('../../playwright.config');
  config = playwright.default;
  ({ VISUAL_PROJECT, VISUAL_MEASURE_PROJECT } = playwright);
});

/**
 * Every spec runs on every engine (#1067). Six specs that read only bytes and
 * DOM text once ran on Desktop Chrome alone, as a project of their own;
 * Shyden's rule of 2026-11-05 is one suite, run unchanged on every browser,
 * with no engine carved out.
 */

/**
 * A project as Playwright itself resolves it.
 *
 * Asked of Playwright rather than re-derived here: `FullConfigInternal` fills
 * in what a project inherits (its `testDir`, and the default `testMatch` when
 * it names none), and `createFileMatcher` is the function a run applies to
 * every file. Both are internal, so an upgrade that moves them fails this file
 * loudly, where a copy of their rules would drift in silence.
 */
type ResolvedProject = {
  name: string;
  testDir: string;
  testMatch: unknown;
  testIgnore: unknown;
  use: {
    colorScheme?: unknown;
    installsAClock?: unknown;
    browserName?: string;
    defaultBrowserType?: string;
    launchOptions?: { env?: Record<string, unknown> };
  };
  grep: RegExp | RegExp[];
};

const requireCjs = createRequire(import.meta.url);
const { FullConfigInternal } = requireCjs('playwright/lib/common') as {
  FullConfigInternal: new (
    location: { resolvedConfigFile: string; configDir: string },
    userConfig: PlaywrightTestConfig,
    cliOverrides: Record<string, never>,
    metadata: undefined,
  ) => { projects: Array<{ project: ResolvedProject }> };
};
const { createFileMatcher } = requireCjs('playwright/lib/util') as {
  createFileMatcher: (patterns: unknown) => (file: string) => boolean;
};

const resolvedProjects = (
  userConfig: PlaywrightTestConfig,
  configFile: string,
): ResolvedProject[] => {
  const resolvedConfigFile = resolve(configFile);
  return new FullConfigInternal(
    { resolvedConfigFile, configDir: dirname(resolvedConfigFile) },
    userConfig,
    {},
    undefined,
  ).projects.map(({ project }) => project);
};

/** Whether a run of `project` collects the repo-relative file at `path`. */
const claims = (project: ResolvedProject, path: string): boolean => {
  const file = resolve(path);
  return (
    file.startsWith(project.testDir + sep) &&
    createFileMatcher(project.testMatch)(file) &&
    !createFileMatcher(project.testIgnore)(file)
  );
};

const E2E = 'tests/e2e';
const VISUAL_SPEC = join(E2E, 'visual.spec.ts');
/** The six specs the `content` project once ran on Desktop Chrome alone. */
const ONCE_CONTENT_ONLY = [
  'head-and-sitemap.spec.ts',
  'seo.spec.ts',
  'baseurl-guard.spec.ts',
  'locale-parity.spec.ts',
  'copy-reaches-a-page.spec.ts',
  'theme-script.spec.ts',
];

describe('every engine runs the whole suite (#1067)', () => {
  it('runs each once content-only spec on every engine', () => {
    // Asked of what a project MATCHES, as Playwright resolves it (#33, #194).
    const projects = resolvedProjects(config, 'playwright.config.ts');
    for (const spec of ONCE_CONTENT_ONLY)
      expect(
        projects.filter((p) => claims(p, join(E2E, spec))).map((p) => p.name),
        spec,
      ).toEqual(ENGINES.map((engine) => engine.name));
  });

  it('excuses no project from proving the navigation collector alive (#355)', () => {
    expect(
      (config.projects ?? [])
        .filter((p) => p.metadata?.requiresNavigation === false)
        .map((p) => p.name),
    ).toEqual([]);
  });

  it('has the engines as its projects, and no other', () => {
    expect(
      (config.projects ?? [])
        .map((p) => p.name)
        .filter((n) => n !== VISUAL_PROJECT.name),
    ).toEqual(ENGINES.map((engine) => engine.name));
  });
});

/**
 * No desktop browser poses as a phone (#1181; Shyden 2026-11-17: emulated
 * phones are dropped, and a phone result only ever comes from a real phone).
 * Asked of every project both browser configs declare, so a phone profile
 * cannot come back through either one or through a project added beside the
 * engines. A width stepped inside a test is not a project's default and is
 * untouched by this.
 */
describe('no desktop browser poses as a phone (#1181)', () => {
  /** Narrower than this, a default view is a phone's or a tablet's. */
  const DESKTOP_MIN_WIDTH = 1024;

  function posing(projects: PlaywrightTestConfig['projects']): string[] {
    return (projects ?? []).flatMap((p) => {
      const use = p.use ?? {};
      const why = [
        use.isMobile ? 'isMobile' : '',
        use.hasTouch ? 'hasTouch' : '',
        use.viewport && use.viewport.width < DESKTOP_MIN_WIDTH
          ? `a ${use.viewport.width}px-wide default view`
          : '',
      ].filter(Boolean);
      return why.length ? [`${String(p.name)}: ${why.join(', ')}`] : [];
    });
  }

  it('the e2e config declares no project with a phone profile', () => {
    expect(posing(config.projects)).toEqual([]);
  });

  it('the Functions config declares no project with a phone profile', async () => {
    const functions = (await import('../../playwright.functions.config'))
      .default;
    expect(posing(functions.projects)).toEqual([]);
  });
});

/**
 * The visual-regression wiring (#33).
 *
 * A screenshot suite fails in two directions and only one of them is loud.
 * It can go red on a font-rendering difference nobody caused -- which gets it
 * switched off within a week -- or it can quietly stop asserting, which is
 * this repo's recurring defect in a new medium. Both are wiring, so both are
 * pinned here rather than left to whoever next edits the config.
 */
describe('the visual-regression project', () => {
  it('matches its own spec and nothing else', () => {
    expect(VISUAL_PROJECT.testMatch.test('visual.spec.ts')).toBe(true);
    expect(VISUAL_PROJECT.testMatch.test('tests/e2e/visual.spec.ts')).toBe(
      true,
    );
    // Not a spec that merely CONTAINS the word, and not the whole corpus.
    expect(VISUAL_PROJECT.testMatch.test('audiovisual.spec.ts')).toBe(false);
    expect(VISUAL_PROJECT.testMatch.test('seo.spec.ts')).toBe(false);
  });

  it('runs on exactly one engine, so one set of baselines exists', () => {
    expect(VISUAL_PROJECT.name).toBe('visual');
    expect(VISUAL_PROJECT.use.defaultBrowserType).toBe('chromium');
  });

  it('is excluded from every OTHER project', () => {
    // Measured, not assumed: with the spec present and this exclusion absent,
    // `playwright test --list` grows by 40 tests -- the same 8 claimed by all
    // five engines, demanding five sets of baselines for a question about our
    // CSS rather than about WebKit's.
    //
    // Resolved by Playwright, not re-derived. The hand-written check this
    // replaced looked for `visual` inside the stringified `testIgnore`, which
    // an `audiovisual` pattern also satisfies, and read a `testMatch` ARRAY as
    // claiming nothing. Both let the five engines claim the suite with the
    // whole unit suite green (#194).
    const others = resolvedProjects(config, 'playwright.config.ts').filter(
      (p) => p.name !== 'visual',
    );
    expect(existsSync(VISUAL_SPEC), `${VISUAL_SPEC} has moved`).toBe(true);
    const claimants = others
      .filter((p) => claims(p, VISUAL_SPEC))
      .map((p) => p.name);

    const otherNames = others.map((p) => p.name);
    expect(
      searched(claimants, {
        of: otherNames,
        what: 'projects other than visual',
      }),
      'each would demand its own set of baselines',
    ).toEqual([]);
  });

  it('states its flake policy rather than discovering it', () => {
    const shot = config.expect?.toHaveScreenshot;
    expect(shot, 'no screenshot policy at all').toBeDefined();
    // ZERO, and pinned exactly rather than to a range (#134).
    //
    // A range was the original shape here, guarding against the value being
    // left unset -- "a policy nobody chose". The range itself then became the
    // policy nobody chose: 0.002 is a fraction of the IMAGE, and on a
    // full-page 390x2250 screenshot it permitted 1,755 differing pixels,
    // while a 1px border around a button is ~456. #133 recoloured THIRTEEN
    // control borders and seven of eight screenshots reported green.
    //
    // Zero is safe because the render is deterministic, and that was
    // measured: two consecutive `--update-snapshots=all` runs in the pinned
    // container rewrote all eight baselines byte-identically. Proven in both
    // directions on one 1px border -- red on exactly the four screenshots
    // containing it at 0, entirely green on the same mutation at 0.002.
    //
    // `toBe(0)` and not `toBeLessThan`: `undefined` is not 0, and an absent
    // ratio applies no limit at all.
    expect(shot?.maxDiffPixelRatio).toBe(0);
    // The per-pixel half. Without it the ratio bounds how many pixels may
    // differ while each one differs almost arbitrarily -- measured: at the
    // default 0.2, recolouring the accent green-to-blue changed NO screenshot.
    expect(shot?.threshold).toBeGreaterThan(0);
    expect(shot?.threshold).toBeLessThanOrEqual(0.1);
    expect(shot?.animations).toBe('disabled');
    expect(shot?.caret).toBe('hide');
    // Pins the device-pixel ratio, so a HiDPI runner and a normal one produce
    // comparable images rather than a doubled one.
    expect(shot?.scale).toBe('css');
  });

  it('keeps the platform in the baseline filename', () => {
    // macOS and Linux rasterise text differently, so a laptop-made baseline
    // is not the one CI compares against. Spelling the platform into the path
    // makes that visible in a diff instead of surfacing as a missing snapshot
    // on a runner nobody was watching.
    expect(config.snapshotPathTemplate).toContain('{platform}');
  });

  it('refuses to write a baseline nobody asked for', () => {
    // Playwright 1.63 defaults `updateSnapshots` to 'missing'
    // (`runner/index.js:583`). Under that default a run whose baseline is
    // absent WRITES the PNG first and only then fails on a soft error, so
    // nothing is silently accepted -- but CI produces a baseline no one
    // reviewed, and the only guard on that behaviour watches the
    // `--update-snapshots` FLAG in the workflow. The config default is a
    // second door into the same room, and it was unwatched.
    //
    // 'none' refuses outright and writes nothing, and it is the only value
    // for which `applySuggestedRebaselines` returns early rather than being
    // willing to rewrite expectations during an ordinary run.
    expect(config.updateSnapshots).toBe('none');
  });
});

/**
 * The real-device config (#194).
 *
 * `playwright.device.config.ts` is one more place a spec can be claimed, and
 * it claimed the visual suite. Eight of the nine failures in #189's Android
 * run were `visual.spec.ts` asking for an `-android-chrome-darwin` baseline
 * that cannot exist: a baseline belongs to one project on one platform, and
 * CI never reads a phone's. Under Playwright's default `updateSnapshots:
 * 'missing'` the run then WROTE eight of them into the working tree.
 *
 * The ninth failure is why only the visual suite comes out. `rendered-text`'s
 * touching-words test reads layout, and the phone is the only run that has
 * ever measured it at phone width (#198). Taking the engines' whole ignore
 * list would have turned the device leg green by deleting that measurement.
 */
describe('the real-device config (#194)', () => {
  let device: PlaywrightTestConfig;
  let projects: ResolvedProject[];

  beforeAll(async () => {
    // The config sets PW_REAL_DEVICE as it loads: its job in a run, and a
    // leak into everything after it in a unit suite.
    const before = process.env.PW_REAL_DEVICE;
    try {
      device = (await import('../../playwright.device.config')).default;
    } finally {
      if (before === undefined) delete process.env.PW_REAL_DEVICE;
      else process.env.PW_REAL_DEVICE = before;
    }
    projects = resolvedProjects(device, 'playwright.device.config.ts');
  });

  const phone = (): ResolvedProject => {
    const found = projects.filter((p) => p.name === 'android-chrome');
    expect(found.map((p) => p.name)).toEqual(['android-chrome']);
    return itemAt(found, 0);
  };

  it('lets no device project claim the visual suite', () => {
    expect(existsSync(VISUAL_SPEC), `${VISUAL_SPEC} has moved`).toBe(true);
    const claimants = projects
      .filter((p) => claims(p, VISUAL_SPEC))
      .map((p) => p.name);

    const deviceNames = projects.map((p) => p.name);
    expect(
      searched(claimants, {
        of: deviceNames,
        what: 'device projects',
      }),
      'a phone has no baseline CI would read, so it must never be asked for one',
    ).toEqual([]);
  });

  it('still runs every other e2e spec on the phone', () => {
    const android = phone();
    const specs = specFilesUnder(E2E);
    expect(specs.filter((spec) => claims(android, spec))).toEqual(
      specs.filter((spec) => spec !== VISUAL_SPEC),
    );
  });

  it('excludes the visual project’s own pattern rather than a copy of it', () => {
    // Identity, not equality: a second regex with the same source passes an
    // equality check and drifts the day one of the two is edited.
    const declared = device.projects?.find((p) => p.name === 'android-chrome');
    expect([declared?.testIgnore].flat()).toContain(VISUAL_PROJECT.testMatch);
  });

  // A clock cannot be taken back out of the phone's one context, so the tests that install one
  // run in a project of their own, whose worker ends before any other test runs (#854).
  const selects = (project: ResolvedProject, title: string): boolean =>
    [project.grep].flat().some((pattern) => pattern.test(title));
  const byName = (name: string): ResolvedProject => {
    const found = projects.filter((p) => p.name === name);
    expect(found.map((p) => p.name)).toEqual([name]);
    return itemAt(found, 0);
  };

  it('runs the clock project before android-chrome, the order the real-device clock pair reads (#854)', () => {
    const names = projects.map((p) => p.name);
    expect(names.indexOf('android-chrome-clock')).toBeGreaterThan(-1);
    expect(names.indexOf('android-chrome-clock')).toBeLessThan(
      names.indexOf('android-chrome'),
    );
  });

  it('gives the clock option to the clock project alone (#854)', () => {
    expect(
      projects.filter((p) => p.use.installsAClock === true).map((p) => p.name),
    ).toEqual(['android-chrome-clock']);
  });

  it('takes a test tagged @installs-a-clock into the clock project, and nothing else (#854)', () => {
    const clock = byName('android-chrome-clock');
    expect(
      selects(clock, 'evidence-page.spec.ts a tick @installs-a-clock'),
    ).toBe(true);
    expect(selects(clock, 'evidence-page.spec.ts a tick')).toBe(false);
  });

  it('keeps every test tagged @installs-a-clock out of android-chrome, and takes the rest (#854)', () => {
    const android = byName('android-chrome');
    expect(
      selects(android, 'evidence-page.spec.ts a tick @installs-a-clock'),
    ).toBe(false);
    expect(selects(android, 'evidence-page.spec.ts a tick')).toBe(true);
  });

  it('claims no spec the engines do not also run: the phone has no tests of its own (#1178)', () => {
    // Shyden 2026-11-17: every target runs the same tests with the same total. A file only a
    // phone project claims is a test only the phone runs; the harness's own checks belong in
    // its fixtures (tests/device/harness-checks.ts), where they are not counted as tests.
    const names: string[] = ENGINES.map((engine) => engine.name);
    const engines = resolvedProjects(config, 'playwright.config.ts').filter(
      (p) => names.includes(p.name),
    );
    expect(engines.map((p) => p.name).sort()).toEqual([...names].sort());
    const phoneSuite = projects.filter((p) =>
      p.name.startsWith('android-chrome'),
    );
    const claimed = specFilesUnder('tests').filter((spec) =>
      phoneSuite.some((p) => claims(p, spec)),
    );
    const phoneOnly = claimed.filter(
      (spec) => !engines.every((p) => claims(p, spec)),
    );
    expect(
      searched(phoneOnly, {
        of: claimed,
        what: 'specs a phone project claims',
      }),
    ).toEqual([]);
  });

  it('writes no baseline a phone run was never asked for', () => {
    // The second door the main config closed (`refuses to write a baseline
    // nobody asked for`, above), still open here: Playwright's default
    // 'missing' is what wrote the eight.
    expect(device.updateSnapshots).toBe('none');
  });

  it('claims no spec that compares against a stored snapshot', () => {
    // The rule the visual exclusion is one case of, so a snapshot assertion
    // added to any other spec the phone runs is caught the day it lands.
    const claimed = specFilesUnder('tests').filter((spec) =>
      projects.some((p) => claims(p, spec)),
    );
    const comparing = claimed.filter((spec) =>
      /\.(?:toHaveScreenshot|toMatchSnapshot|toMatchAriaSnapshot)\(/.test(
        withoutTsComments(readFileSync(spec, 'utf8')),
      ),
    );

    expect(
      searched(comparing, {
        of: claimed,
        what: 'specs a device project claims',
      }),
    ).toEqual([]);
  });

  it('leaves git ignoring a snapshot a stray run writes beside a spec', () => {
    // Neither path is tracked, so git answers from its rules alone (see
    // `ignoredByGit`). The second is where a REAL new baseline would land.
    const stray = STRAY_SNAPSHOT;
    const baseline = NEW_BASELINE;
    const ignored = ignoredByGit([stray, baseline]);

    expect(
      ignored.has(stray),
      'an untracked stray baseline is one `git add -A` from becoming a real one',
    ).toBe(true);
    expect(ignored.has(baseline), 'real baselines must stay committable').toBe(
      false,
    );
  });
});

describe('the measuring twin cannot become a gate (#224)', () => {
  it('is absent from the config an ordinary run builds', () => {
    // The whole safety of a zero-tolerance project is that it is opt-in. If
    // it were declared by default, a font rasterised a shade differently
    // would fail every PR in the repository.
    const names = (config.projects ?? []).map((p) => p.name);
    expect(names).not.toContain('visual-measure');
  });

  it('reads the SAME baselines as the project it measures', () => {
    // `snapshotPathTemplate` carries no `{projectName}`, so both projects
    // resolve the same committed files -- which is the only reason the
    // measurement says anything about what the gate compares. A different
    // testMatch would measure a different set of pictures.
    expect(VISUAL_MEASURE_PROJECT.testMatch).toBe(VISUAL_PROJECT.testMatch);
    expect(config.snapshotPathTemplate ?? '').not.toContain('{projectName}');
  });

  it('is STRICTER than the gate, never looser', () => {
    const gate = config.expect?.toHaveScreenshot;
    expect(VISUAL_MEASURE_PROJECT.expect.toHaveScreenshot.threshold).toBe(0);
    // The direction is the assertion. A measuring project that relaxed the
    // tolerance could report a clean sheet while the gate was failing, and
    // the number it printed would be worse than no number at all.
    expect(
      VISUAL_MEASURE_PROJECT.expect.toHaveScreenshot.threshold,
    ).toBeLessThan(gate?.threshold ?? 0);
  });
});

/**
 * Every project in every Playwright config declares its colour scheme (#142
 * spec §6.2).
 *
 * No config set one, so every project ran under Playwright's default, light.
 * The day the site gains a light palette, every existing test would silently
 * start testing it. The configs are derived from the repository root, so a
 * fifth config cannot slip past. The main config declares its visual projects
 * only under an environment flag, so they are appended here, where no flag can
 * hide one.
 */
const CONFIG = /^playwright.*\.config\.[cm]?[jt]s$/;

/**
 * A config's module, freshly evaluated under `env` applied to the environment
 * (a variable given as `undefined` is removed, so a run under CI can still
 * load a config as the laptop does), with every variable put back afterwards,
 * including any its import sets. The module cache is reset first, because a
 * config reads the environment once, as it loads.
 */
const importConfig = async (
  file: string,
  env: Record<string, string | undefined> = {},
): Promise<PlaywrightTestConfig> => {
  const before = { ...process.env };
  try {
    for (const [key, value] of Object.entries(env))
      if (value === undefined) Reflect.deleteProperty(process.env, key);
      else process.env[key] = value;
    vi.resetModules();
    const loaded = (await import(resolve(file))) as {
      default: PlaywrightTestConfig;
    };
    return loaded.default;
  } finally {
    for (const key of Object.keys(process.env))
      if (!(key in before)) Reflect.deleteProperty(process.env, key);
    Object.assign(process.env, before);
  }
};

/** Every Playwright config at the repository root, by the name Playwright gives one. */
const rootConfigs = (): string[] =>
  nonEmpty(readdirSync('.'), 'entries at the repository root')
    .filter((name) => CONFIG.test(name))
    .sort();

describe('every project declares its colour scheme (#142)', () => {
  it('finds a config by the name Playwright gives one', () => {
    const names = [
      'playwright.config.ts',
      'playwright.dev.config.ts',
      'playwright-ct.config.ts',
      'playwright.x.config.mjs',
      'playwright.config.ts.bak',
      'my.playwright.config.ts',
      'playwright.ts',
    ];
    expect(names.filter((name) => CONFIG.test(name))).toEqual([
      'playwright.config.ts',
      'playwright.dev.config.ts',
      'playwright-ct.config.ts',
      'playwright.x.config.mjs',
    ]);
  });

  it('runs every resolved project light or dark, never the default', async () => {
    const configs = rootConfigs();
    const projects: string[] = [];
    const undeclared: string[] = [];
    for (const file of configs) {
      const loaded = await importConfig(file);
      const extra =
        file === 'playwright.config.ts'
          ? [VISUAL_PROJECT, VISUAL_MEASURE_PROJECT]
          : [];
      for (const project of resolvedProjects(
        { ...loaded, projects: [...(loaded.projects ?? []), ...extra] },
        file,
      )) {
        projects.push(`${file} › ${project.name}`);
        const scheme = project.use.colorScheme;
        if (scheme !== 'light' && scheme !== 'dark')
          undeclared.push(`${file} › ${project.name}: ${String(scheme)}`);
      }
    }
    expect(
      searched(undeclared, { of: projects, what: 'Playwright projects' }),
    ).toEqual([]);
  });
});

describe('WebKit plays its sound into a silent sink (#919)', () => {
  // Playwright's WebKit plays sound through its own GStreamer, which ranks a
  // real output first; a CI container has none, and on 1.64.1 a click that
  // started the deal's sound drew no frame for about 3.1 s, 4 times in 231
  // runs. With `fakeaudiosink` ranked first: 0 in 300, sound still playing.
  // Shyden ruled 2026-10-21: the sink for the WebKit projects, pinned here.
  type Reading = {
    id: string;
    engine: string;
    env: Record<string, unknown> | undefined;
  };
  const RUN_SECRETS = [TEST_PASS_ENV, TEST_PASS_KEYS_ENV];
  const webkit: Reading[] = [];
  const others: Reading[] = [];

  beforeAll(async () => {
    for (const file of rootConfigs()) {
      const loaded = await importConfig(file);
      const extra =
        file === 'playwright.config.ts'
          ? [VISUAL_PROJECT, VISUAL_MEASURE_PROJECT]
          : [];
      for (const project of resolvedProjects(
        { ...loaded, projects: [...(loaded.projects ?? []), ...extra] },
        file,
      )) {
        // Playwright's own default: `browserName`, else the device's, else
        // Chromium.
        const engine =
          project.use.browserName ??
          project.use.defaultBrowserType ??
          'chromium';
        (engine === 'webkit' ? webkit : others).push({
          id: `${file} › ${project.name}`,
          engine,
          env: project.use.launchOptions?.env,
        });
      }
    }
  });

  it('ranks the fake audio sink first for every WebKit project', () => {
    expect(
      searched(
        webkit
          .filter(
            ({ env }) => env?.GST_PLUGIN_FEATURE_RANK !== 'fakeaudiosink:MAX',
          )
          .map(
            ({ id, env }) =>
              `${id}: GST_PLUGIN_FEATURE_RANK ${String(env?.GST_PLUGIN_FEATURE_RANK)}`,
          ),
        { of: webkit, what: 'WebKit projects' },
      ),
    ).toEqual([]);
  });

  it('launches every WebKit project with the environment it would inherit', () => {
    // A launch's `env` replaces the browser's environment: one written as the
    // sink alone would start WebKit with no PATH, HOME or display.
    const inherited = nonEmpty(
      Object.entries(process.env).filter(
        ([name, value]) =>
          value !== undefined &&
          name !== 'GST_PLUGIN_FEATURE_RANK' &&
          // The Functions run's pass and key, which loading its config puts
          // in this process and no browser is ever given (next test).
          !RUN_SECRETS.includes(name),
      ),
      'variables in the environment a browser would inherit',
    );
    expect(
      searched(
        webkit.flatMap(({ id, env }) => {
          const missing = inherited.filter(
            ([name, value]) => env?.[name] !== value,
          );
          return missing.length === 0
            ? []
            : [
                `${id}: ${missing.length} of ${inherited.length} inherited variables not passed (${missing
                  .slice(0, 3)
                  .map(([name]) => name)
                  .join(', ')})`,
              ];
        }),
        { of: webkit, what: 'WebKit projects' },
      ),
    ).toEqual([]);
  });

  it("gives no browser the Functions run's DEV pass or its key (#1262)", () => {
    // Only the Functions config runs beside its pass. A config this file loads
    // after it copies the pass from this process, which no real run does.
    const functions = [...webkit, ...others].filter(({ id }) =>
      id.startsWith('playwright.functions.config.ts › '),
    );
    expect(
      searched(
        functions.flatMap(({ id, env }) =>
          RUN_SECRETS.filter((name) => env?.[name] !== undefined).map(
            (name) => `${id}: ${name}`,
          ),
        ),
        { of: functions, what: 'Functions projects' },
      ),
    ).toEqual([]);
  });

  it('gives no other engine the sink, as ruled', () => {
    expect(
      searched(
        others
          .filter(({ env }) => env?.GST_PLUGIN_FEATURE_RANK !== undefined)
          .map(
            ({ id, engine, env }) =>
              `${id} (${engine}): GST_PLUGIN_FEATURE_RANK ${String(env?.GST_PLUGIN_FEATURE_RANK)}`,
          ),
        { of: others, what: 'projects on other engines' },
      ),
    ).toEqual([]);
  });
});

describe('no CI run can be narrowed to the tests someone focused (#390)', () => {
  it('refuses test.only under CI, in every Playwright config', async () => {
    // `--list` ignores `.only` (measured 2026-10-01: 4,159 listed with one
    // test focused), so in the e2e suite a focused run no longer adds up to
    // the shards' accounting and fails. tests/dev and tests/prod keep no such
    // account: a stray `.only` let `sanity-on-build`, and the run that posts
    // `prod-verified`, run one test and pass. Only the functions config set
    // `forbidOnly`.
    const configs = rootConfigs();
    const lax: string[] = [];
    for (const file of configs) {
      const loaded = await importConfig(file, { CI: 'true' });
      if (loaded.forbidOnly !== true) lax.push(file);
    }
    expect(searched(lax, { of: configs, what: 'Playwright configs' })).toEqual(
      [],
    );
  });
});

describe('the functions suite renders on every engine (#350)', () => {
  it('declares the same engines as the e2e suite, each the same device', async () => {
    // A form posted by a real browser is the functions suite's claim, and each
    // engine posts it its own way. Both configs map one list (tests/engines.ts),
    // and only the e2e config's engines were pinned: a functions config cut
    // to Chromium alone kept every suite green (#390 F153).
    const devicesOf = (projects: PlaywrightTestConfig['projects']) =>
      (projects ?? [])
        .filter((p) => p.name !== 'content' && p.name !== 'visual')
        .map(({ name, use }) => [name, use]);
    const functions = await importConfig('playwright.functions.config.ts');

    expect(devicesOf(functions.projects)).toEqual(devicesOf(config.projects));
  });
});

describe('no test run retries (#445)', () => {
  // The operator's rule, 2026-10-02: "retries are not acceptable. if retries
  // are required that means it's flaky, adding a retry is NOT a fix". A retry
  // turns a failure into a pass: playwright.prod.config.ts's one let a check
  // that failed once verify a release.
  // Both environments, because a config can retry on one only: `retries:
  // process.env.CI ? 0 : 1` resolves to 0 under CI, and the device config
  // only ever runs on the laptop (#502, F168).
  it.each([
    ['under CI', { CI: 'true' }],
    ['without CI', { CI: undefined }],
  ] as const)(
    'resolves retries to 0 in every Playwright config and project, %s',
    async (_, env) => {
      const configs = rootConfigs();
      const retrying: string[] = [];
      for (const file of configs) {
        const loaded = await importConfig(file, env);
        if ((loaded.retries ?? 0) !== 0)
          retrying.push(`${file}: retries ${JSON.stringify(loaded.retries)}`);
        for (const project of loaded.projects ?? [])
          if ((project.retries ?? 0) !== 0)
            retrying.push(
              `${file} › ${String(project.name)}: retries ${JSON.stringify(project.retries)}`,
            );
      }
      expect(
        searched(retrying, { of: configs, what: 'Playwright configs' }),
      ).toEqual([]);
    },
  );

  it('passes no --retries but 0 in any workflow step or package script', () => {
    // `trackedFiles`, the walk's home for dot-directories, which proves its
    // list non-empty before anything is judged over it.
    const workflows = trackedFiles(
      (path) => path.startsWith('.github/workflows/') && path.endsWith('.yml'),
    );
    const steps = workflows.flatMap((path) =>
      workflowJobs(readFileSync(path, 'utf8'), path).flatMap(({ id, runs }) =>
        runs.map((run) => `${path} › ${id}: ${withoutCommentLines(run)}`),
      ),
    );
    const scripts = Object.entries(
      (
        JSON.parse(readFileSync('package.json', 'utf8')) as {
          scripts: Record<string, string>;
        }
      ).scripts,
    ).map(([name, script]) => `package.json › ${name}: ${script}`);
    const commands = [...steps, ...scripts];
    const retrying = commands.filter((command) =>
      /--retries(?:=|\s+)(?!0(?![\w.]))\S/.test(command),
    );
    expect(
      searched(retrying, {
        of: commands,
        what: 'workflow steps and package scripts',
      }),
    ).toEqual([]);
  });
});

describe('a failed check against a deployed site keeps a picture, never a trace (#1233)', () => {
  // Without a picture, a dev-sanity failure printed only "Test timeout of
  // 30000ms exceeded" and the fall-back had already replaced the page:
  // nothing said where the test stopped (deploy-dev run 44748953636). Never a
  // trace: it records every request's headers, these runs send the dev
  // password and production's Access credentials, and this repository's
  // artifacts are public.
  it.each(['playwright.dev.config.ts', 'playwright.prod.config.ts'])(
    '%s screenshots a test that fails and records no trace',
    async (file) => {
      const loaded = await importConfig(file, { CI: 'true' });
      expect(loaded.use?.screenshot).toBe('only-on-failure');
      expect(loaded.use?.trace ?? 'off').toBe('off');
      expect(loaded.use?.video ?? 'off').toBe('off');
      for (const project of loaded.projects ?? []) {
        expect(project.use?.trace ?? 'off').toBe('off');
        expect(project.use?.video ?? 'off').toBe('off');
      }
    },
  );
});
