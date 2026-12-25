import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASTRO_CLI, PLAYWRIGHT_CLI } from '../../scripts/programs.mjs';
import { main, type Ran } from '../../scripts/release.ts';
import {
  type Call,
  OUTPUT,
  WORKER,
  standIn,
  textAt,
  toCf,
} from '../release-stand-in';
import { scratchDir } from '../scratch-dir';

/**
 * The scripts repo-template's release workflows call (#1375, #1419): one
 * build, deployed unchanged to TEST and then PROD, and each environment's
 * database bookmarked, migrated and restored by its own id.
 */

const DATABASE = {
  test: '849af3e8-cb5d-4ea0-ba1e-1b9c6c87dfbe',
  prod: '7173b328-44fc-4fee-930a-846e784e12d5',
};
const said: string[] = [];
const failed: string[] = [];

beforeEach(() => {
  said.length = 0;
  failed.length = 0;
  vi.spyOn(console, 'log').mockImplementation((line) =>
    said.push(String(line)),
  );
  vi.spyOn(console, 'error').mockImplementation((line) =>
    failed.push(String(line)),
  );
});
afterEach(() => vi.restoreAllMocks());

const started = (
  args: readonly string[],
  env: Record<string, string> = {},
  answer?: (call: Call) => Ran | undefined,
  root = scratchDir('release-'),
) => {
  const { run, calls } = standIn(root, answer);
  return { status: main(args, { env, root, run }), calls, root };
};

describe('each environment is reached by its own database id', () => {
  it.each([
    ['test', 'test'],
    ['prod', 'production'],
  ] as const)('%s is migrated, bookmarked and restored', (name, mode) => {
    const id = DATABASE[name];
    const bookmark = started(['bookmark', name], {}, () => ({
      status: 0,
      stdout: '{\n  "bookmark": "0000-01"\n}\n',
    }));
    const migrate = started(['migrate', name]);
    const restore = started(['restore', name], { BOOKMARK: '0000-01' });
    expect([bookmark, migrate, restore].map(({ status }) => status)).toEqual([
      0, 0, 0,
    ]);
    expect(
      [bookmark, migrate, restore].flatMap(({ calls }) => toCf(calls)),
    ).toEqual([
      `d1 time-travel get-bookmark ${id} --mode ${mode}`,
      `d1 migrations apply ${id} --mode ${mode}`,
      `d1 time-travel restore ${id} --bookmark 0000-01 --force --mode ${mode}`,
    ]);
    expect(said.at(-1)).toBe('0000-01');
  });

  it('refuses a bookmark answer that holds none', () => {
    const { status } = started(['bookmark', 'test'], {}, () => ({
      status: 0,
      stdout: '{"bookmark":""}',
    }));
    expect([status, failed]).toEqual([
      1,
      ['release: cf answered no bookmark for test'],
    ]);
  });

  it('refuses to restore with no bookmark', () => {
    const { status, calls } = started(['restore', 'test']);
    expect([status, calls, failed]).toEqual([
      1,
      [],
      ['release: restore needs $BOOKMARK'],
    ]);
  });

  it('fails when cf fails', () => {
    const { status } = started(['migrate', 'prod'], {}, () => ({
      status: 3,
      stdout: '',
    }));
    expect([status, failed]).toEqual([
      1,
      ['release: cf d1 migrations ended 3'],
    ]);
  });
});

describe('one build goes to TEST and to PROD', () => {
  it.each([
    ['test', 'test'],
    ['prod', 'production'],
  ])('%s gets the production code with its own settings', (name, mode) => {
    const { root, status: built } = started(['build']);
    const BUILD = join(root, 'release/build.tgz');
    const { status, calls } = started(
      ['deploy', name],
      { BUILD },
      undefined,
      root,
    );
    expect([built, status]).toEqual([0, 0]);
    expect(toCf(calls)).toEqual([`deploy --prebuilt --mode ${mode}`]);
    expect(
      [
        'v1/config.json',
        `${WORKER}/worker.config.json`,
        `${WORKER}/bundle/entry.mjs`,
        `${WORKER}/assets/data.json`,
      ].map((file) => textAt(root, `${OUTPUT}/${file}`)),
    ).toEqual([
      `{"mode":"${mode}"}`,
      `{"worker":"${mode}"}`,
      '// built for production',
      '{"asset":"production"}',
    ]);
  });

  it('checks the built pages for a placeholder left in, before packing', () => {
    const { status, calls } = started(['build'], {}, ({ args }) =>
      String(args[0]).endsWith('placeholders.mjs')
        ? { status: 1, stdout: '' }
        : undefined,
    );
    expect(status).toBe(1);
    expect(calls.filter(({ program }) => program.endsWith('/tar'))).toEqual([]);
  });

  it('refuses a build that holds no settings for the environment', () => {
    const root = scratchDir('release-');
    const { status, calls } = started(
      ['deploy', 'test'],
      { BUILD: join(root, 'other.tgz') },
      ({ program }) =>
        program.endsWith('/tar') ? { status: 0, stdout: '' } : undefined,
      root,
    );
    expect([status, toCf(calls), failed]).toEqual([
      1,
      [],
      ['release: the build holds no settings for test'],
    ]);
  });

  it('refuses to deploy with no build named', () => {
    const { status } = started(['deploy', 'test']);
    expect([status, failed]).toEqual([1, ['release: deploy needs $BUILD']]);
  });
});

it.each([
  ['test', 'https://test.shyden.co.uk'],
  ['prod', 'https://shyden.co.uk'],
])(
  "the smoke test of %s asks its own address, in the runner's Chrome",
  (name, url) => {
    const { status, calls } = started(['smoke', name]);
    expect(status).toBe(0);
    expect(calls.map(({ args, env }) => ({ args, env }))).toEqual([
      {
        args: [PLAYWRIGHT_CLI, 'test', '--config=playwright.smoke.config.ts'],
        env: {
          SMOKE_ENVIRONMENT: name,
          WEB_BASE_URL: url,
          SMOKE_BROWSER_CHANNEL: 'chrome',
        },
      },
    ]);
  },
);

it.each([
  [[]],
  [['deploy']],
  [['deploy', 'staging']],
  [['bookmark', 'dev']],
  [['restore', 'preview']],
  [['smoke', 'dev']],
  [['promote', 'test']],
  [['toString', 'test']],
])('refuses %j with its usage', (args) => {
  const { status, calls } = started(args);
  expect([status, calls]).toEqual([2, []]);
  expect(failed.join('\n')).toContain('usage: release.ts');
});

/** The other products' dev addresses, which every dev build links to. */
const DEV_LINKS = {
  PUBLIC_SHYTALK_URL: 'https://dev.shytalk.app',
  PUBLIC_YAWELO_IDLE_URL: 'https://dev.yaweloidle.com',
  PUBLIC_YAWELO_MEDIA_URL: 'https://dev-media.yaweloidle.com',
  PUBLIC_SHYDESK_URL: 'https://shydesk.shydesk-non-prod.workers.dev',
};
const PREVIEW = {
  PREVIEW_NAME: 't1419',
  DATABASE_NAME: 'shyden-site-dev-t1419',
  DATABASE_ID: '00000000-0000-4000-8000-000000001419',
};
const builds = (calls: readonly Call[]) =>
  calls
    .filter(({ args }) => args[0] === ASTRO_CLI)
    .map(({ args, env }) => ({ args: args.slice(1), env }));

describe('dev and the pull-request previews are built where they deploy', () => {
  it('dev is built for dev, linking dev products, then deployed', () => {
    const { status, calls } = started(['deploy', 'dev']);
    expect([status, failed]).toEqual([0, []]);
    expect(builds(calls)).toEqual([
      { args: ['build', '--mode', 'dev'], env: DEV_LINKS },
    ]);
    expect(toCf(calls)).toEqual(['deploy --prebuilt --mode dev']);
  });

  it('a preview is built as one and deployed under its own name', () => {
    const { status, calls } = started(['deploy', 'preview'], PREVIEW);
    expect([status, failed]).toEqual([0, []]);
    expect(builds(calls)).toEqual([
      {
        args: ['build', '--mode', 'dev'],
        env: { ...DEV_LINKS, CLOUDFLARE_PREVIEW_BUILD: 'true' },
      },
    ]);
    expect(toCf(calls)).toEqual([
      'previews deploy --prebuilt --mode dev --preview-name t1419',
    ]);
  });

  it('a preview with no name is refused before it is built', () => {
    const { status, calls } = started(['deploy', 'preview']);
    expect([status, calls, failed]).toEqual([
      1,
      [],
      ['release: deploy needs $PREVIEW_NAME'],
    ]);
  });

  it('nothing is deployed when the build fails', () => {
    const { status, calls } = started(['deploy', 'dev'], {}, ({ args }) =>
      args[0] === ASTRO_CLI ? { status: 1, stdout: '' } : undefined,
    );
    expect([status, toCf(calls), failed]).toEqual([
      1,
      [],
      ['release: the dev build ended 1'],
    ]);
  });

  it.each([
    ['dev', {}, 'a39e3310-fb92-4147-8239-71feb613ab18'],
    ['preview', PREVIEW, PREVIEW.DATABASE_ID],
  ])('%s migrates its own database', (name, env, id) => {
    const { status, calls } = started(['migrate', name], env);
    expect(status).toBe(0);
    expect(toCf(calls)).toEqual([`d1 migrations apply ${id} --mode dev`]);
  });

  it('a preview with no database is refused, never given the shared one', () => {
    const { status, calls } = started(['migrate', 'preview']);
    expect([status, calls, failed]).toEqual([
      1,
      [],
      ['release: migrate needs $DATABASE_ID'],
    ]);
  });
});
