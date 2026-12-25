import { present } from '../../src/lib/present';
import { itemAt } from '../../src/lib/item-at.ts';
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { withoutYamlComments, withoutYamlQuotes } from '../unit/source-text';
import { filesUnder, nonEmpty, searched } from '../source-files';
import { parseCleanYaml } from '../workflow-jobs';

/**
 * The CI supply chain is pinned, and something keeps it current.
 *
 * Two failure modes, and they pull in opposite directions:
 *
 * 1. A MUTABLE TAG is not a version. `actions/checkout@v4` resolves to
 *    whatever the tag points at today, and a tag can be repointed by anyone
 *    who can push to that repo. A compromised or coerced maintainer moves the
 *    tag and every workflow in this repo runs their code, with our secrets,
 *    on the next push. Pinning to a full commit SHA is the only form of this
 *    reference that cannot be changed underneath us.
 *
 * 2. A PIN THAT NOBODY BUMPS rots. shyden.co.uk sat three majors behind on
 *    both of its actions with no mechanism to notice. So the SHA is only half
 *    the control — Dependabot is the other half, and the version comment
 *    beside each SHA is what makes a bump reviewable by a human instead of an
 *    opaque hex swap.
 *
 * SOURCE TEXT, comment-stripped: these checks ask whether a `uses:` line is
 * pinned and whether one group sits above another, which text answers. When a
 * question turns structural, parse instead — `yaml` is declared for exactly
 * that (tests/workflow-jobs.ts, #157).
 */

const WORKFLOWS = '.github/workflows';
const DEPENDABOT = '.github/dependabot.yml';

const workflowFiles = () =>
  nonEmpty(
    readdirSync(WORKFLOWS).filter(
      (f) => f.endsWith('.yml') || f.endsWith('.yaml'),
    ),
    `workflow files in ${WORKFLOWS}`,
  );

/**
 * Every `uses:` naming a THIRD-PARTY action.
 *
 * Local references (`./.github/actions/x`, `./.github/workflows/y.yml`) are
 * excluded deliberately: they are this repo's own code, already reviewed at
 * the commit that introduced them, and have no upstream SHA to pin.
 */
const externalUses = () =>
  workflowFiles().flatMap((file) =>
    readFileSync(join(WORKFLOWS, file), 'utf8')
      .split('\n')
      .map((text, i) => ({ where: `${file}:${i + 1}`, text: text.trim() }))
      .filter(({ text }) => /^(-\s*)?uses:\s*[^.\s]/.test(text)),
  );

const dependabot = () =>
  existsSync(DEPENDABOT) ? readFileSync(DEPENDABOT, 'utf8') : '';

/**
 * The config with its YAML comments removed. ASSERT ON THIS, never on the
 * raw text.
 *
 * These checks read source text, and this file DOCUMENTS the very patterns it
 * is checked for — the sub-path note spells out `patterns: ["actions/cache*"]`
 * verbatim. Matched against the raw text, that prose SATISFIES the sub-path
 * guard on its own: the repo could reference `actions/cache` at three
 * sub-paths with no group whatsoever and still go green.
 */
const configBody = () => withoutYamlComments(dependabot());

/**
 * Every Dependabot group that would take another group's packages.
 *
 * Dependabot scores the groups a package fits, whatever their order, and a
 * group with no patterns outscores any wildcard (dependabot-core#13098), so it
 * must exclude each pattern group's patterns, spelled the same (#881).
 */
const swallowedGroups = (text: string): string[] => {
  const known = new Set(['patterns', 'update-types', 'exclude-patterns']);
  const config = parseCleanYaml(text, DEPENDABOT) as {
    updates: {
      'package-ecosystem': string;
      groups?: Record<
        string,
        { patterns?: string[]; 'exclude-patterns'?: string[] }
      >;
    }[];
  };
  return config.updates.flatMap((entry) => {
    const groups = Object.entries(entry.groups ?? {});
    const claimed = groups.flatMap(([, group]) => group.patterns ?? []);
    return groups.flatMap(([name, group]) => {
      const at = `${entry['package-ecosystem']}: ${name}`;
      const unknown = Object.keys(group)
        .filter((rule) => !known.has(rule))
        .map((rule) => `${at} uses ${rule}, which this check does not know`);
      const taken = group.patterns
        ? []
        : claimed
            .filter((p) => !group['exclude-patterns']?.includes(p))
            .map((p) => `${at} does not exclude ${p}`);
      return [...unknown, ...taken];
    });
  });
};

/**
 * Every `owner/repo` referenced at MORE THAN ONE sub-path, with the distinct
 * refs seen for it — the ones Dependabot would otherwise bump one sub-path at
 * a time, leaving the siblings behind.
 */
const subPathRepos = (): [string, Set<string>][] => {
  const refs = new Map<string, Set<string>>();
  for (const { text } of externalUses()) {
    const ref = text.match(/uses:\s*([^@\s]+)@/)?.[1];
    if (!ref) continue;
    const [owner, repo] = ref.split('/');
    const key = `${String(owner)}/${String(repo)}`;
    if (!refs.has(key)) refs.set(key, new Set());
    present(refs.get(key), 'refs.get(key)').add(ref);
  }
  return [...refs.entries()].filter(([, seen]) => seen.size > 1);
};

describe('the CI supply chain is pinned', () => {
  it('there is something to check', () => {
    expect(externalUses().length).toBeGreaterThan(0);
  });

  it('every third-party action is pinned to a full commit SHA', () => {
    const unpinned = externalUses()
      .filter(({ text }) => !/@[0-9a-f]{40}(?=\s|$)/.test(text))
      .map(({ where, text }) => `${where} ${text}`);

    const actions = externalUses();
    expect(
      searched(unpinned, { of: actions, what: 'third-party actions' }),
      'a mutable tag can be repointed under us',
    ).toEqual([]);
  });

  it('every pinned action names the version its SHA resolves to', () => {
    const opaque = externalUses()
      .filter(({ text }) => !/@[0-9a-f]{40}\s+#\s*v\d/.test(text))
      .map(({ where, text }) => `${where} ${text}`);

    const actions = externalUses();
    expect(
      searched(opaque, { of: actions, what: 'third-party actions' }),
      'a bare SHA bump is unreviewable by a human',
    ).toEqual([]);
  });
});

const GROUP = { cache: { patterns: ['actions/cache*'] } };
const CATCH_ALL = { 'patch-updates': { 'update-types': ['patch'] } };
const excluding = (pattern: string) => ({
  'patch-updates': {
    'update-types': ['patch'],
    'exclude-patterns': [pattern],
  },
});

describe('Dependabot keeps the pins from rotting', () => {
  /**
   * ShyTalk shipped this bug, so it is guarded here before it can happen.
   *
   * Dependabot treats `actions/cache`, `actions/cache/restore` and
   * `actions/cache/save` as three SEPARATE dependencies. Ungrouped, they
   * arrive as three PRs, each moving one sub-path's SHA while its siblings
   * lag — a one-SHA-per-repo violation by construction, and for codeql-action
   * a runtime version mismatch ("Loaded a configuration file for version
   * '4.36.3', but running version '4.37.1'"). ShyTalk's SHY-0226.
   *
   * Dormant today: this repo uses no sub-path actions. It fails the moment
   * one is added without a matching Dependabot group. Verified by mutation,
   * not by watching it pass.
   */
  it('an action repo used at more than one sub-path is grouped into one PR', () => {
    const config = configBody();
    const ungrouped = subPathRepos()
      .filter(([key]) => !withoutYamlQuotes(config).includes(`${key}*`))
      .map(([key, refs]) => `${key} used at ${refs.size} sub-paths, ungrouped`);

    const actions = externalUses();
    expect(
      // The population is every external action, NOT `subPathRepos()`. This
      // repo uses no sub-path actions today, so naming that as the subject
      // would rightly refuse -- and the guard would look broken rather than
      // dormant. Every action was still examined for a sub-path.
      searched(ungrouped, { of: actions, what: 'third-party actions' }),
      'separate PRs per sub-path break the one-SHA-per-repo invariant',
    ).toEqual([]);
  });

  it('every group with no patterns leaves each pattern group its packages (#881)', () => {
    expect(swallowedGroups(dependabot())).toEqual([]);
  });

  it.each([
    ['excluded, group first', [GROUP, excluding('actions/cache*')], []],
    ['excluded, group last', [excluding('actions/cache*'), GROUP], []],
    ['no pattern group at all', [CATCH_ALL], []],
    [
      'not excluded, group first',
      [GROUP, CATCH_ALL],
      ['npm: patch-updates does not exclude actions/cache*'],
    ],
    [
      'excluded in other words',
      [GROUP, excluding('actions/cache/*')],
      ['npm: patch-updates does not exclude actions/cache*'],
    ],
    [
      'a rule this check does not know',
      [{ dev: { 'dependency-type': 'development', patterns: ['a'] } }],
      ['npm: dev uses dependency-type, which this check does not know'],
    ],
  ])('reads a config with %s', (_case, groups, findings) => {
    const entry = {
      'package-ecosystem': 'npm',
      groups: Object.assign({}, ...groups) as object,
    };
    expect(swallowedGroups(JSON.stringify({ updates: [entry] }))).toEqual(
      findings,
    );
  });

  it('a Dependabot config exists', () => {
    expect(existsSync(DEPENDABOT)).toBe(true);
  });

  it('watches npm AND the GitHub Actions themselves', () => {
    const config = configBody();

    expect(config, 'npm dependencies unwatched').toMatch(
      /package-ecosystem:\s*["']?npm["']?/,
    );
    expect(config, 'the actions that run CI are unwatched').toMatch(
      /package-ecosystem:\s*["']?github-actions["']?/,
    );
  });

  it('opens every PR against develop, never straight at main', () => {
    const config = configBody();
    const ecosystems = (config.match(/package-ecosystem:/g) ?? []).length;
    const onDevelop = config.match(/target-branch:\s*["']?develop["']?/g) ?? [];

    expect(ecosystems, 'no ecosystems declared').toBeGreaterThan(0);
    expect(
      onDevelop.length,
      'an ecosystem defaults to the default branch, bypassing the develop gate',
    ).toBe(ecosystems);
    expect(config).not.toMatch(/target-branch:\s*["']?main["']?/);
  });
});

/**
 * A container image CI runs is pinned, and something keeps it current. #95.
 *
 * The back-translation engine is the first image CI runs that no npm version
 * moves (the visual job's Playwright image follows the installed Playwright).
 * Its pin lives in a Dockerfile, not in the workflow, because Dependabot reads
 * no image out of a workflow file: a digest written there is exactly the pin
 * nobody bumps. Both halves are derived from disk, so a Dockerfile added
 * anywhere is held to them the day it appears.
 */
describe('a container image CI runs is pinned, and watched', () => {
  const dockerfiles = () =>
    filesUnder('.', (path) => basename(path) === 'Dockerfile');
  /** Comment lines start with `#`, so an anchored FROM never reads one. */
  const fromLines = () =>
    dockerfiles().flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((text, i) => ({ where: `${file}:${i + 1}`, text: text.trim() }))
        .filter(({ text }) => /^FROM\s/i.test(text)),
    );

  it('builds every Dockerfile FROM a digest, beside the version it names', () => {
    const loose = fromLines()
      .filter(
        ({ text }) =>
          !/^FROM\s+\S+:[^\s:@/]+@sha256:[0-9a-f]{64}(\s+AS\s+\S+)?$/i.test(
            text,
          ),
      )
      .map(({ where, text }) => `${where} ${text}`);

    const lines = fromLines();
    expect(
      searched(loose, { of: lines, what: 'FROM lines' }),
      'a tag can be repointed under us, and a bare digest is unreviewable',
    ).toEqual([]);
  });

  it('has Dependabot watching every directory that holds a Dockerfile', () => {
    const config = parseCleanYaml(dependabot(), DEPENDABOT) as {
      updates?: { 'package-ecosystem'?: string; directory?: string }[];
    };
    const watched = new Set(
      (config.updates ?? [])
        .filter((entry) => entry['package-ecosystem'] === 'docker')
        .map((entry) => (entry.directory ?? '').replace(/(.)\/+$/, '$1')),
    );
    const unwatched = dockerfiles()
      .map((file) => dirname(file))
      .map((dir) => (dir === '.' ? '/' : `/${dir}`))
      .filter((dir) => !watched.has(dir));

    const files = dockerfiles();
    expect(
      searched(unwatched, { of: files, what: 'Dockerfiles' }),
      'a digest nobody bumps rots',
    ).toEqual([]);
  });
});

/**
 * The majors a peer range admits, for a range written as `^X.Y.Z` terms
 * joined by `||`. Every term is read before any answer is given, and a term
 * in any other form throws: a range this cannot read is a question for a
 * person, and a guess would either hold TypeScript back for nothing or let
 * the hold outlive its reason.
 */
const admittedMajors = (range: string): number[] =>
  range.split('||').map((term) => {
    const caret = /^\^(\d+)\.\d+\.\d+$/.exec(term.trim());
    if (!caret)
      throw new Error(`cannot read "${term.trim()}" in peer range "${range}"`);
    return Number(caret[1]);
  });

/** The range an INSTALLED package declares for one of its peers. */
const installedPeerRange = (pkg: string, peer: string): string => {
  const manifest = JSON.parse(
    readFileSync(join('node_modules', pkg, 'package.json'), 'utf8'),
  ) as { peerDependencies?: Record<string, string> };
  const range = manifest.peerDependencies?.[peer];
  if (range === undefined)
    throw new Error(
      `${pkg} declares no ${peer} peer: judge the hold again (#177)`,
    );
  return range;
};

/** Dependabot's `ignore` rules for one npm dependency, from the PARSED config. */
const npmIgnoresFor = (name: string): unknown[] => {
  const config = parseCleanYaml(dependabot(), DEPENDABOT) as {
    updates?: {
      'package-ecosystem'?: string;
      ignore?: { 'dependency-name'?: string }[];
    }[];
  };
  return (config.updates ?? [])
    .filter((entry) => entry['package-ecosystem'] === 'npm')
    .flatMap((entry) => entry.ignore ?? [])
    .filter((rule) => rule['dependency-name'] === name);
};

/**
 * TypeScript is held at 6 (#177), and the hold is tied to what lifts it.
 *
 * Two reasons, measured 2026-09-15 on Dependabot's 7.0.2 PR (#169).
 * `@astrojs/check`, which `astro check` runs on, peers `^5.0.0 || ^6.0.0`, so
 * 7 cannot install. And 7 moved the compiler API to `typescript/unstable/*`,
 * leaving its `typescript` import with only `version` and
 * `versionMajorMinor`, while six files under tests/ call `createSourceFile`
 * and 30 more names through it.
 *
 * The rule is PARSED, not matched: which update types it covers is
 * structure, and a parsed tree carries no comment that could satisfy it. The
 * second test fails the day `@astrojs/check` accepts 7, so the hold is judged
 * again when its install blocker goes, not when somebody remembers it.
 */
describe('TypeScript is held at 6 until it can move', () => {
  it('ignores TypeScript majors, and only majors', () => {
    expect(
      npmIgnoresFor('typescript'),
      'without it, every 7.x release opens a PR that cannot install',
    ).toEqual([
      {
        'dependency-name': 'typescript',
        'update-types': ['version-update:semver-major'],
      },
    ]);
  });

  it('is judged again once @astrojs/check accepts TypeScript 7', () => {
    const majors = admittedMajors(
      installedPeerRange('@astrojs/check', 'typescript'),
    );

    expect(majors, 'the reader must see the major this repo runs').toContain(6);
    expect(
      searched(
        majors.filter((major) => major >= 7),
        { of: majors, what: 'TypeScript majors @astrojs/check admits' },
      ),
      '@astrojs/check now accepts TypeScript 7 or later: port the six files under tests/ off the TypeScript 6 compiler API (7 moved it to typescript/unstable/*), then delete the typescript ignore in dependabot.yml and this describe block',
    ).toEqual([]);
  });
});

/**
 * CI's exact Node lives in one Dockerfile Dependabot's docker ecosystem
 * watches, so each release arrives as a pull request into develop and a new
 * major is chosen by hand (#990, shyden-labs/repo-template#143).
 */
describe("CI's Node arrives as a Dependabot pull request against one pin", () => {
  it('watches docker/node with docker, into develop, ignoring node majors', () => {
    const config = parseCleanYaml(dependabot(), DEPENDABOT) as {
      updates?: Record<string, unknown>[];
    };
    const entries = (config.updates ?? []).filter(
      (update) =>
        update['package-ecosystem'] === 'docker' &&
        update.directory === '/docker/node',
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]?.['target-branch']).toBe('develop');
    expect(entries[0]?.ignore).toEqual([
      {
        'dependency-name': 'node',
        'update-types': ['version-update:semver-major'],
      },
    ]);
  });
});

/**
 * `@types/node` follows the pinned Node (`docker/node/Dockerfile`), not the newest Node (#646, global rule
 * 2026-10-08). Every Node major ships its types the day it ships, odd and
 * even alike, so without a hold Dependabot would move the types to a Node this
 * repo does not run, and a type check would pass over an API CI never has.
 * The major moves by hand, with the pin (`node-contract.test.ts` pins that
 * the two agree). Majors only, so 26.x patches and minors still arrive.
 */
describe('@types/node is held to the pinned Node major', () => {
  it('ignores @types/node majors, and only majors', () => {
    expect(
      npmIgnoresFor('@types/node'),
      'without it, Node 27 types would arrive while CI runs Node 26',
    ).toEqual([
      {
        'dependency-name': '@types/node',
        'update-types': ['version-update:semver-major'],
      },
    ]);
  });
});

describe('admittedMajors reads a caret peer range, and refuses any other', () => {
  it('reads each caret term to its major', () => {
    expect(admittedMajors('^5.0.0 || ^6.0.0')).toEqual([5, 6]);
    expect(admittedMajors('^7.1.0')).toEqual([7]);
  });

  it('throws on any other form, even beside a term it can read', () => {
    for (const range of [
      '>=5.0.0',
      '~6.0.0',
      '6.x',
      '*',
      '',
      '^6.0.0 || >=7.0.0',
    ]) {
      expect(() => admittedMajors(range), `"${range}"`).toThrow(/cannot read/);
    }
  });
});

/** The version `package.json` itself declares for one of its devDependencies. */
const declaredDevVersion = (name: string): string => {
  const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as {
    devDependencies?: Record<string, string>;
  };
  const declared = manifest.devDependencies?.[name];
  if (declared === undefined)
    throw new Error(`package.json declares no devDependency ${name}`);
  return declared;
};

/** The version `package-lock.json` resolves for one installed package. */
const lockedVersion = (name: string): string => {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as {
    packages?: Record<string, { version?: string }>;
  };
  const version = lock.packages?.[`node_modules/${name}`]?.version;
  if (version === undefined)
    throw new Error(`package-lock.json resolves no ${name}`);
  return version;
};

/**
 * prettier-plugin-astro is pinned to one exact version: the one the lockfile
 * resolves.
 *
 * The plugin's output is part of what `npm run format:check` checks, so a new
 * release can dirty files no pull request touched. 1.0.1 did worse (#296): it
 * re-indented multi-line CSS comments in `.astro` `<style>` blocks on EVERY
 * `--write`, so no commit could satisfy the format gate, and the repo held at
 * 1.0.0 behind a Dependabot ignore naming 1.0.1 alone. The next release, 1.1.0,
 * arrived as PR #374. Measured on that tree (#458): two `--write` passes with
 * 1.1.0 changed 0 files, while 1.0.1 changed 8 on each pass, with a different
 * diff each time. So the hold lifted, and its ignore rule went with it,
 * because Dependabot never proposes a downgrade.
 *
 * The exact pin stays. Under a range, `npm install` on a laptop can resolve a
 * release that CI's `npm ci` has never run, and files go dirty with no pull
 * request to explain them. A new release reaches this repo only as a
 * Dependabot pull request, where the format gate judges it.
 */
describe('prettier-plugin-astro is pinned to the version the lockfile resolves', () => {
  it('declares an exact version, never a range', () => {
    expect(
      declaredDevVersion('prettier-plugin-astro'),
      'a range lets `npm install` resolve a release the format gate never judged (#296)',
    ).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('declares the version the lockfile resolves', () => {
    expect(
      declaredDevVersion('prettier-plugin-astro'),
      'package.json and package-lock.json name different releases, so `npm install` and `npm ci` install different plugins (#458)',
    ).toBe(lockedVersion('prettier-plugin-astro'));
  });
});

/**
 * vitest and its coverage provider move as one (#896).
 *
 * `@vitest/coverage-v8` declares a peer dependency on its own vitest release,
 * so the two at different versions refuse to install together (measured: npm
 * refused 5.0.1 beside vitest 5.0.3 with ERESOLVE). The provider is pinned
 * exactly to the vitest the lockfile resolves, and Dependabot updates both in
 * one pull request. Its catch-all excludes the group's patterns, because
 * Dependabot scores groups rather than reading them in order (2026-10-20).
 */
describe('vitest and @vitest/coverage-v8 move together', () => {
  it('pins the coverage provider to the vitest the lockfile resolves', () => {
    expect(
      declaredDevVersion('@vitest/coverage-v8'),
      'the provider must be the exact vitest release, or npm refuses the pair',
    ).toBe(lockedVersion('vitest'));
  });

  it('updates vitest and every @vitest package in one npm group, which the catch-all leaves alone', () => {
    const config = parseCleanYaml(dependabot(), DEPENDABOT) as {
      updates?: {
        'package-ecosystem'?: string;
        groups?: Record<
          string,
          { patterns?: string[]; 'exclude-patterns'?: string[] }
        >;
      }[];
    };
    const groups =
      config.updates?.find((entry) => entry['package-ecosystem'] === 'npm')
        ?.groups ?? {};
    expect([
      groups.vitest?.patterns,
      groups['patch-updates']?.['exclude-patterns'],
    ]).toEqual([
      ['vitest', '@vitest/*'],
      ['vitest', '@vitest/*'],
    ]);
  });
});

/** Whether a plain `x.y.z` release is at least `floor`; anything else throws. */
const atLeast = (version: string, floor: string): boolean => {
  const parts = (v: string) => {
    if (!/^\d+\.\d+\.\d+$/.test(v))
      throw new Error(`not a plain x.y.z release: ${v}`);
    return v.split('.').map(Number);
  };
  const [have, need] = [parts(version), parts(floor)];
  const differs = have.findIndex((n, i) => n !== need[i]);
  return differs === -1 || itemAt(have, differs) > itemAt(need, differs);
};

/**
 * Every copy of sharp the lockfile installs is 0.35.5 or later (#595).
 *
 * Dependabot alert 15, CVE-2026-96889: sharp below 0.35.5 bundles a
 * vulnerable librsvg. Astro accepts the fixed release; miniflare (now under cf
 * and the Cloudflare Vite plugin, #1419) pinned sharp
 * EXACTLY at 0.35.4, so `package.json`'s `overrides` holds it at 0.35.5
 * (operator, 2026-10-07).
 * Read from the lockfile, which is what `npm ci` installs, and derived: every
 * `node_modules/sharp` at any depth, so a nested copy a later bump brings in
 * is judged the day it appears.
 */
describe('no installed sharp carries CVE-2026-96889', () => {
  it('locks every sharp at 0.35.5 or later', () => {
    const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as {
      packages?: Record<string, { version?: string }>;
    };
    const sharps = Object.entries(lock.packages ?? {}).filter(
      ([path]) =>
        path === 'node_modules/sharp' || path.endsWith('/node_modules/sharp'),
    );
    const vulnerable = sharps
      .filter(([, { version }]) => !atLeast(version ?? '', '0.35.5'))
      .map(([path, { version }]) => `${path} = ${String(version)}`);
    expect(
      searched(vulnerable, { of: sharps, what: 'locked copies of sharp' }),
      'a sharp below 0.35.5 bundles the librsvg of CVE-2026-96889 (#595)',
    ).toEqual([]);
  });
});

describe('atLeast reads a plain release against a floor', () => {
  it.each([
    ['0.35.5', true],
    ['0.35.4', false],
    ['0.35.10', true],
    ['0.36.0', true],
    ['0.34.9', false],
    ['1.0.0', true],
  ])('%s against 0.35.5 is %s', (version, expected) => {
    expect(atLeast(version, '0.35.5')).toBe(expected);
  });

  it('refuses a release it cannot read, never guessing', () => {
    expect(() => atLeast('0.35.5-rc.1', '0.35.5')).toThrow(
      'not a plain x.y.z release: 0.35.5-rc.1',
    );
  });
});

/**
 * Every copy of ws the lockfile installs is 8.23.0 or later (#1392).
 *
 * GHSA-37g9-w4hg-h9qr (high): ws below 8.23.0 answers pings with pongs it
 * never bounds, so a peer can exhaust its memory. miniflare (now under cf and
 * the Cloudflare Vite plugin, #1419) pinned ws EXACTLY at 8.21.0, and the newest miniflare, 5.20261129.0-beta,
 * still did on 2026-12-02, so `package.json`'s `overrides` holds it at
 * 8.23.1. Derived like sharp's check above: every `node_modules/ws` at any
 * depth.
 */
describe('no installed ws carries GHSA-37g9-w4hg-h9qr', () => {
  it('locks every ws at 8.23.0 or later', () => {
    const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as {
      packages?: Record<string, { version?: string }>;
    };
    const copies = Object.entries(lock.packages ?? {}).filter(
      ([path]) =>
        path === 'node_modules/ws' || path.endsWith('/node_modules/ws'),
    );
    const vulnerable = copies
      .filter(([, { version }]) => !atLeast(version ?? '', '8.23.0'))
      .map(([path, { version }]) => `${path} = ${String(version)}`);
    expect(
      searched(vulnerable, { of: copies, what: 'locked copies of ws' }),
      'a ws below 8.23.0 has the unbounded pong of GHSA-37g9-w4hg-h9qr (#1392)',
    ).toEqual([]);
  });
});
