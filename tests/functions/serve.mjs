#!/usr/bin/env node
/**
 * Build the site in the dev mode, reset the local D1, apply every migration,
 * then serve the build with the real Worker on workerd through `astro
 * preview` (#97; moved to `cf` in #1419: Astro's Cloudflare adapter, "Local
 * preview"). Playwright's webServer runs this for every run, never reusing a
 * server, so each run and each mutation meets a fresh build and a fresh
 * database. The first test proves the binding and the migration.
 */
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { LOCAL_SETTINGS_ENV } from '../../cloudflare.config.ts';
import {
  DEV_PASS_SECRET_YAWELO,
  MODE,
  TEST_PASS_KEYS_ENV,
  PERSIST,
  PORT,
  SECRET,
  migrate,
} from './local.mjs';

// This script is measured for coverage, and nothing it starts is (#913): the
// build loads src/ through Vite (#914's), and the preview is not our code.
// Node fixed this process's coverage folder at startup, so only the children,
// which inherit this environment, lose it. First, before any process starts
// (`web-server-coverage.ts` holds it there).
delete process.env.NODE_V8_COVERAGE;

/** The public half of this run's throwaway DEV pass key, set by the config (#1262 AC2). */
function testPassKeys() {
  const keys = process.env[TEST_PASS_KEYS_ENV];
  if (!keys)
    throw new Error(
      `${TEST_PASS_KEYS_ENV} is not set: run this through playwright.functions.config.ts, which makes the run's key`,
    );
  return keys;
}

/**
 * @param {string} command
 * @param {string[]} args
 * @param {Record<string, string>} [env] added to this process's own
 */
const step = (command, args, env = {}) => {
  const run = spawnSync(command, args, {
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (run.status !== 0) {
    console.error(`${command} ${args.join(' ')} exited ${String(run.status)}`);
    process.exit(run.status ?? 1);
  }
};

/**
 * The Worker's local settings and secrets, where the Cloudflare Vite plugin
 * reads them (Astro's Cloudflare adapter docs: `.dev.vars` in the project
 * root). Written for this run and removed when it ends; a file already there
 * is someone's own, so the run stops rather than overwrite it.
 */
const DEV_VARS = '.dev.vars';
if (existsSync(DEV_VARS)) {
  console.error(
    `${DEV_VARS} already exists: move it aside, the functions suite writes its own`,
  );
  process.exit(1);
}
const removeDevVars = () => {
  rmSync(DEV_VARS, { force: true });
};
/** The settings only this suite gives the Worker; the build declares them. */
const LOCAL_SETTINGS = {
  DEV_PASS_KEYS: testPassKeys(),
  // #872: the limits on, at their defaults, so every report below runs
  // the counting batch on real D1.
  REPORT_LIMITS: 'on',
  // #1192: Yawelo Idle's dev-pass secret only; ShyTalk's stays unset.
  DEV_PASS_SECRET_YAWELO,
};
writeFileSync(
  DEV_VARS,
  Object.entries({ ...LOCAL_SETTINGS, REPORT_COUNTER_SECRET: SECRET })
    .map(([name, value]) => `${name}=${value}\n`)
    .join(''),
);
process.on('exit', removeDevVars);

rmSync(PERSIST, { recursive: true, force: true });
step('npx', ['astro', 'build', '--mode', MODE], {
  [LOCAL_SETTINGS_ENV]: Object.keys(LOCAL_SETTINGS).join(','),
});
migrate();

const server = spawn(
  // `npm run preview` keeps it in the foreground, where Playwright owns it:
  // Astro moves a preview it thinks an agent started to the background.
  'npm',
  ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(PORT)],
  {
    stdio: 'inherit',
    // The preview otherwise loads .env and .env.local unasked, which on a
    // developer's machine hands its secrets (the DeepL key) to the code under
    // test. The suite's values come from .dev.vars alone.
    //
    // The tests reach D1 through this server's own D1 object, on the local
    // explorer (`query` in local.mjs, #737). Saying so here keeps it on if
    // that default changes; were it dropped, the first query would fail in
    // the server's own words, never quietly fall back to a second process.
    env: {
      ...process.env,
      CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false',
      X_LOCAL_EXPLORER: 'true',
    },
  },
);
for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM']))
  process.on(signal, () => server.kill(signal));
server.on('exit', (code) => process.exit(code ?? 1));
