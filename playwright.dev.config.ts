import { defineConfig } from '@playwright/test';
import { engineProjects } from './tests/engines';
import { DESKTOP_RUN_LEAVES_OUT } from './tests/group-tags';
import {
  PRIVATE_DOCS_TITLE,
  onDevBuild,
  privateDocsProject,
} from './tests/sanity-on-build';
import { launchEnvWithoutPass, localRunPass } from './tests/local-pass';
import { PASS_COOKIE } from './scripts/dev-pass/door.ts';

// Post-deploy sanity config: runs tests/dev/*.spec.ts against the REAL
// deployed dev site (no local webServer unless SANITY_ON_BUILD, below).
// baseURL + the DEV pass (#1262 AC2) come from env so CI — and a local
// run — can point at https://dev.shyden.co.uk. Kept separate from
// playwright.config.ts (testDir ./tests/e2e) so the normal
// `npm run test:e2e` never picks these remote specs up.
//
// With SANITY_ON_BUILD=1 (`npm run test:sanity`, CI's `sanity-on-build` job) it
// measures this tree's own build instead, built with the dev ShyTalk and
// Yawelo Idle URLs, Yawelo Idle's dev media host and dev ShyDesk as deploy-dev.yml builds it, and leaves out the
// @deployed-only tests (#335). That build is a Worker gated like dev
// (#1419), so it is served with a throwaway pass key and the run's pass goes
// in a header, as the functions suite sends it.
const build = onDevBuild({
  PUBLIC_SHYTALK_URL: 'https://dev.shytalk.app',
  PUBLIC_YAWELO_IDLE_URL: 'https://dev.yaweloidle.com',
  PUBLIC_YAWELO_MEDIA_URL: 'https://dev-media.yaweloidle.com',
  PUBLIC_SHYDESK_URL: 'https://shydesk.shydesk-non-prod.workers.dev',
});

const pass = build ? await localRunPass() : process.env.DEV_PASS;

const baseURL =
  build?.baseURL ?? process.env.WEB_BASE_URL ?? 'https://dev.shyden.co.uk';

/**
 * The machine pass, as the door's own host-only cookie: sent to the dev host
 * alone, never to the other products' hosts its pages load from (#1262 AC2).
 */
const passCookie = pass
  ? {
      cookies: [
        {
          name: PASS_COOKIE,
          value: pass,
          domain: new URL(baseURL).hostname,
          path: '/',
          expires: -1,
          httpOnly: true,
          secure: true,
          sameSite: 'Lax' as const,
        },
      ],
      origins: [],
    }
  : undefined;

export default defineConfig({
  testDir: './tests/dev',
  // A stray `test.only` fails the run in CI rather than narrowing it (#390).
  forbidOnly: !!process.env.CI,
  // Each test is named as it runs, as the prod check's are (#1450): CI's
  // default, dot, names a failure only in a closing summary, which a job cut
  // off at its time limit never prints.
  reporter: [['list']],
  ...(build && { webServer: build.webServer, grepInvert: build.grepInvert }),
  use: {
    baseURL,
    colorScheme: 'dark',
    // A failing test leaves its screenshot for the workflow to upload;
    // never a trace or a video: a trace records every
    // request's headers, these runs carry credentials, and this repository's
    // artifacts are public (#1233).
    screenshot: 'only-on-failure',
    ...(build
      ? { extraHTTPHeaders: { 'X-Dev-Pass': pass ?? '' } }
      : passCookie && { storageState: passCookie }),
  },
  // Every engine on every dev deploy (#1032 AC5, Shyden 2026-11-22).
  // The e2e suite's own three, WebKit into the silent audio sink (#919).
  projects: build
    ? [
        ...engineProjects(launchEnvWithoutPass()),
        ...engineProjects(launchEnvWithoutPass()).map((project) => ({
          ...project,
          name: privateDocsProject(project.name),
          testDir: './tests/e2e',
          grep: PRIVATE_DOCS_TITLE,
          grepInvert: DESKTOP_RUN_LEAVES_OUT,
        })),
      ]
    : engineProjects(process.env),
});
