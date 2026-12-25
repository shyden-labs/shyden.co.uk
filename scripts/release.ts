/**
 * The scripts repo-template's release workflows call (#1375, #1419; its
 * docs/adopting.md, "The script contract"):
 *
 *   node scripts/release.ts build
 *   node scripts/release.ts bookmark|migrate|restore|deploy|smoke test|prod
 *   node scripts/release.ts migrate|deploy dev|preview
 *
 * A release is built once and deployed unchanged to TEST, then PROD
 * (Twelve-Factor App, V. Build, release, run). Only Cloudflare's settings
 * files differ between the two: the Worker's name and its bindings. So
 * `release/build.tgz` holds production's build beside each environment's
 * settings files, written by the Cloudflare plugin itself, and a deploy puts
 * its own environment's in place. cf refuses a build whose settings name
 * another mode.
 *
 * Dev and each pull request's preview are built where they deploy. A preview
 * runs on dev's Worker under its own name, `$PREVIEW_NAME`, with the database
 * made for it, `$DATABASE_NAME` and `$DATABASE_ID`.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cloudflareConfig } from '../cloudflare.config.ts';
import { messageOf } from './errors.mjs';
import { ASTRO_CLI, CF_CLI, NODE, PLAYWRIGHT_CLI, TAR } from './programs.mjs';

export interface Ran {
  status: number | null;
  stdout: string;
}
export type Run = (
  program: string,
  args: readonly string[],
  env?: Readonly<Record<string, string>>,
) => Ran;
export interface Setting {
  env: Readonly<Record<string, string | undefined>>;
  root: string;
  run: Run;
}

/** Each release environment, by the name the workflows give it. */
const ENVIRONMENTS = {
  test: { mode: 'test', url: 'https://test.shyden.co.uk' },
  prod: { mode: 'production', url: 'https://shyden.co.uk' },
} as const;
type Environment = keyof typeof ENVIRONMENTS;
type NonRelease = 'dev' | 'preview';

/**
 * The other products' dev addresses, which every dev build links to, so a
 * visitor to dev never crosses into production.
 */
export const DEV_LINKS = {
  PUBLIC_SHYTALK_URL: 'https://dev.shytalk.app',
  PUBLIC_YAWELO_IDLE_URL: 'https://dev.yaweloidle.com',
  PUBLIC_YAWELO_MEDIA_URL: 'https://dev-media.yaweloidle.com',
  PUBLIC_SHYDESK_URL: 'https://shydesk.shydesk-non-prod.workers.dev',
};

/** Where Astro leaves a build, and cf deploys it from. */
const OUTPUT = '.cloudflare/output';
const RELEASE = 'release';
const BUILD_FILE = `${RELEASE}/build.tgz`;

const USAGE =
  'usage: release.ts build | release.ts bookmark|migrate|restore|deploy|smoke test|prod | release.ts migrate|deploy dev|preview';

/** Runs `program`, shows what it printed, and throws unless it succeeded. */
const must = (
  { run }: Setting,
  what: string,
  ...call: Parameters<Run>
): string => {
  const { status, stdout } = run(...call);
  if (status !== 0) throw new Error(`${what} ended ${String(status)}`);
  return stdout;
};

const cf = (setting: Setting, what: string, args: readonly string[]) =>
  must(setting, `cf ${what}`, NODE, [CF_CLI, ...args]);

const needed = ({ env }: Setting, task: string, name: string): string => {
  const value = env[name];
  if (!value) throw new Error(`${task} needs $${name}`);
  return value;
};

/** The id of the database the Worker of `mode` keeps its reports in. */
const databaseOf = (mode: string): string => {
  const reports = cloudflareConfig(mode).env?.REPORTS;
  if (
    !reports ||
    typeof reports !== 'object' ||
    !('id' in reports) ||
    typeof reports.id !== 'string'
  )
    throw new Error(`cloudflare.config: ${mode} names no REPORTS database id`);
  return reports.id;
};

/** Cloudflare's settings files in a build: its JSON outside the Worker's code and pages. */
const settingsFiles = (output: string): string[] =>
  readdirSync(output, { recursive: true, encoding: 'utf8' }).filter(
    (file) => file.endsWith('.json') && !/(^|\/)(assets|bundle)\//.test(file),
  );

const replace = (from: string, to: string) => {
  rmSync(to, { recursive: true, force: true });
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
};

function build(setting: Setting) {
  const { root } = setting;
  const output = join(root, OUTPUT);
  const tree = join(root, RELEASE, 'tree');
  rmSync(join(root, RELEASE), { recursive: true, force: true });
  for (const [name, { mode }] of Object.entries(ENVIRONMENTS)) {
    must(setting, `the ${mode} build`, NODE, [
      ASTRO_CLI,
      'build',
      '--mode',
      mode,
    ]);
    for (const file of settingsFiles(output))
      cpSync(join(output, file), join(tree, 'settings', name, file));
    if (name === 'prod') replace(output, join(tree, 'output'));
  }
  must(setting, 'the placeholder check', NODE, [
    'scripts/placeholders.mjs',
    join(tree, 'output/v1/workers/default/assets'),
  ]);
  must(setting, 'tar', TAR, ['-czf', join(root, BUILD_FILE), '-C', tree, '.']);
}

function deploy(setting: Setting, environment: Environment) {
  const { root } = setting;
  const file = needed(setting, 'deploy', 'BUILD');
  const tree = join(root, RELEASE, 'unpacked');
  rmSync(tree, { recursive: true, force: true });
  mkdirSync(tree, { recursive: true });
  must(setting, 'tar', TAR, ['-xzf', file, '-C', tree]);
  const settings = join(tree, 'settings', environment);
  if (!existsSync(settings))
    throw new Error(`the build holds no settings for ${environment}`);
  replace(join(tree, 'output'), join(root, OUTPUT));
  cpSync(settings, join(root, OUTPUT), { recursive: true });
  cf(setting, 'deploy', [
    'deploy',
    '--prebuilt',
    '--mode',
    ENVIRONMENTS[environment].mode,
  ]);
}

/** Prints a point to restore the database to, on its last line. */
function bookmark(setting: Setting, environment: Environment) {
  const answer = JSON.parse(
    cf(setting, 'd1 time-travel get-bookmark', [
      'd1',
      'time-travel',
      'get-bookmark',
      databaseOf(ENVIRONMENTS[environment].mode),
      '--mode',
      ENVIRONMENTS[environment].mode,
    ]),
  ) as { bookmark?: unknown };
  if (typeof answer.bookmark !== 'string' || answer.bookmark === '')
    throw new Error(`cf answered no bookmark for ${environment}`);
  console.log(answer.bookmark);
}

const applyMigrations = (setting: Setting, database: string, mode: string) =>
  cf(setting, 'd1 migrations', [
    'd1',
    'migrations',
    'apply',
    database,
    '--mode',
    mode,
  ]);

function migrate(setting: Setting, environment: Environment) {
  const { mode } = ENVIRONMENTS[environment];
  applyMigrations(setting, databaseOf(mode), mode);
}

function migrateNonRelease(setting: Setting, environment: NonRelease) {
  const database =
    environment === 'preview'
      ? needed(setting, 'migrate', 'DATABASE_ID')
      : databaseOf('dev');
  applyMigrations(setting, database, 'dev');
}

/** Builds for dev, as a preview when it is one, then deploys that build. */
function deployNonRelease(setting: Setting, environment: NonRelease) {
  const preview =
    environment === 'preview'
      ? needed(setting, 'deploy', 'PREVIEW_NAME')
      : undefined;
  must(
    setting,
    `the ${environment} build`,
    NODE,
    [ASTRO_CLI, 'build', '--mode', 'dev'],
    // What cf itself sets when it builds a preview.
    { ...DEV_LINKS, ...(preview && { CLOUDFLARE_PREVIEW_BUILD: 'true' }) },
  );
  const prebuilt = ['--prebuilt', '--mode', 'dev'];
  if (preview)
    cf(setting, 'previews deploy', [
      'previews',
      'deploy',
      ...prebuilt,
      '--preview-name',
      preview,
    ]);
  else cf(setting, 'deploy', ['deploy', ...prebuilt]);
}

function restore(setting: Setting, environment: Environment) {
  cf(setting, 'd1 time-travel restore', [
    'd1',
    'time-travel',
    'restore',
    databaseOf(ENVIRONMENTS[environment].mode),
    '--bookmark',
    needed(setting, 'restore', 'BOOKMARK'),
    '--force',
    '--mode',
    ENVIRONMENTS[environment].mode,
  ]);
}

/**
 * The smoke check of the site just deployed (#1374), in the runner's own
 * Chrome: the release runner has no Playwright browser installed.
 */
function smoke(setting: Setting, environment: Environment) {
  must(
    setting,
    'the smoke test',
    NODE,
    [PLAYWRIGHT_CLI, 'test', '--config=playwright.smoke.config.ts'],
    {
      SMOKE_ENVIRONMENT: environment,
      WEB_BASE_URL: ENVIRONMENTS[environment].url,
      SMOKE_BROWSER_CHANNEL: 'chrome',
    },
  );
}

const TASKS = new Map([
  ['deploy', deploy],
  ['bookmark', bookmark],
  ['migrate', migrate],
  ['restore', restore],
  ['smoke', smoke],
]);
const NON_RELEASE_TASKS = new Map([
  ['deploy', deployNonRelease],
  ['migrate', migrateNonRelease],
]);

const isNonRelease = (name: string | undefined): name is NonRelease =>
  name === 'dev' || name === 'preview';

const isEnvironment = (name: string | undefined): name is Environment =>
  name !== undefined && Object.hasOwn(ENVIRONMENTS, name);

const runProgram: Run = (program, args, env) => {
  const { status, stdout, error } = spawnSync(program, args, {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (error) throw error;
  process.stdout.write(stdout);
  return { status, stdout };
};

export function main(
  args: readonly string[],
  setting: Setting = {
    env: process.env,
    root: process.cwd(),
    run: runProgram,
  },
): number {
  const [task = '', environment] = args;
  const work = TASKS.get(task);
  const nonRelease = NON_RELEASE_TASKS.get(task);
  try {
    if (task === 'build') build(setting);
    else if (work && isEnvironment(environment)) work(setting, environment);
    else if (nonRelease && isNonRelease(environment))
      nonRelease(setting, environment);
    else {
      console.error(USAGE);
      return 2;
    }
    return 0;
  } catch (error) {
    console.error(`release: ${messageOf(error)}`);
    return 1;
  }
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
