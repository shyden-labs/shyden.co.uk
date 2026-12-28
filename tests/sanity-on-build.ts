import type { PlaywrightTestConfig } from '@playwright/test';
import { BASE_URL as FUNCTIONS_BASE_URL } from './functions/local.mjs';

/**
 * The deployed-site suites, run against a pull request's own build (#335).
 *
 * `tests/dev` and `tests/prod` were written for a deployed site, so a stale
 * fact in either used to surface only after a merge, when the deploy's
 * verification failed. Both configs take their base URL from the
 * environment, and against a production build of this tree every test holds
 * except the few that need something `dist/` does not contain. This file is
 * the one home of the switch that points them at that build.
 *
 * Those few are marked where they are written, as details in the literal form
 * `tests/playwright-declarations.ts` can read, with the reason beside the tag:
 *
 *     test('...', {
 *       tag: '@deployed-only',
 *       annotation: { type: 'deployed-only', description: '<why>' },
 *     }, async () => { ... });
 *
 * `tests/integration/sanity-on-build.test.ts` refuses the tag without a reason.
 *
 * `SANITY_ON_BUILD=1` is set by `npm run test:sanity`, which is what CI's
 * `sanity-on-build` job runs. Off, which is every deploy's run, nothing here
 * changes either config.
 */

/** What a sanity config takes from `onBuild` when the switch is on. */
export interface OnBuild {
  webServer: NonNullable<PlaywrightTestConfig['webServer']>;
  grepInvert: RegExp;
  baseURL: string;
}

/**
 * With the switch on, the fragment that makes a sanity config build this
 * tree and preview it on `port`; `undefined` with it off.
 *
 * It is not spread whole into a config: `baseURL` belongs inside the config's
 * own `use`, and a top-level `use` would replace that one, taking
 * `colorScheme` and the dev config's credentials with it.
 *
 * `buildEnv` is ADDED to the environment the build inherits, never swapped
 * for it: Playwright spreads `webServer.env` over `process.env`. A config
 * that must not build with a variable has to refuse it, not unset it.
 *
 * `npm run preview` keeps the server in the foreground, where Playwright owns
 * it and stops it. The lock it leaves in `.astro/preview.json` names a dead
 * process by then, and Astro discards such a lock itself, so the second
 * config's preview starts (measured: the run passes with a lock left behind).
 * A lock naming a LIVE preview stops the run, which is the right answer: two
 * previews of one project is what the lock exists to prevent.
 */
export function onBuild(
  port: number,
  buildEnv: Record<string, string>,
): OnBuild | undefined {
  if (process.env.SANITY_ON_BUILD !== '1') return undefined;
  const baseURL = `http://localhost:${port}`;
  return {
    webServer: {
      command: `npm run build && npm run preview -- --port ${port}`,
      url: baseURL,
      env: buildEnv,
      reuseExistingServer: false,
    },
    grepInvert: /@deployed-only/,
    baseURL,
  };
}

/**
 * The dev config's fragment (#1419): the dev build is gated by the Worker,
 * so it is built and served as the functions suite serves it
 * (`tests/functions/serve.mjs`: `astro build --mode dev`, its local reports
 * database migrated, and a throwaway pass key the config's pass is signed
 * with), with `buildEnv` added to the build's environment as `onBuild` adds
 * it. `undefined` with the switch off.
 */
export function onDevBuild(
  buildEnv: Record<string, string>,
): OnBuild | undefined {
  if (process.env.SANITY_ON_BUILD !== '1') return undefined;
  return {
    webServer: {
      command: 'node tests/functions/serve.mjs',
      url: `${FUNCTIONS_BASE_URL}/`,
      env: buildEnv,
      reuseExistingServer: false,
      timeout: 240_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    grepInvert: /@deployed-only/,
    baseURL: FUNCTIONS_BASE_URL,
  };
}

/**
 * The private API docs' page checks (#1419, Shyden's ruling 2026-12-19): the
 * production Worker refuses `/api/docs/private/` without a Cloudflare Access
 * sign-in, so the e2e suite's checks of that page run in the dev sanity run on
 * a build (`onDevBuild`), on the build that
 * serves it as dev serves it. `playwright.config.ts` leaves them out, and
 * `playwright.dev.config.ts` runs them, by this one pattern, in one project
 * per engine, named here.
 */
export const privateDocsProject = (engine: string): string =>
  `${engine} private docs`;

/** The tests {@link privateDocsProject} runs, by title. */
export const PRIVATE_DOCS_TITLE = /\/api\/docs\/private\//;
