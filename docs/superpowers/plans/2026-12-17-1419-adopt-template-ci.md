# #1419 Adopt repo-template's CI and move to Workers with `cf`: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** shyden.co.uk runs repo-template v0.3.1's CI on one `main` branch, and is served by Cloudflare Workers deployed with `cf` in DEV, TEST and PROD, its releases built once and promoted from TEST to PROD.

**Architecture:** Follow repo-template `docs/adopting.md` at tag `v0.3.1`, section "A live web app's switch order". Each phase below is one pull request; no phase may leave a pull request unable to merge or the site unable to deploy to DEV or PROD, or to roll back. The Pages site becomes one Worker built by `@astrojs/cloudflare` (pages stay prerendered; the 9 Pages Function files become Astro endpoints and middleware), configured by `cloudflare.config.ts` with one mode per environment, and deployed by `cf`. The release build follows shyden-labs/repo-template#359 (aa13f01): `cf build` once per mode, byte-identical code checked, one attested artifact holding each mode's `config.json` and `worker.config.json`.

**Tech Stack:** Astro 7.5, `@astrojs/cloudflare` 15 (through `@cloudflare/vite-plugin` 2.x), `cf` 1.1+, D1, Playwright, Vitest, GitHub Actions copied from repo-template v0.3.1.

**Spec:** shyden.co.uk#1419 (ACs 1-9 and its comments, especially 2026-12-17's "Plan inputs"); repo-template `docs/superpowers/specs/2026-12-07-ci-and-environments-design.md`; repo-template `docs/adopting.md` and `docs/release-process.md` at `v0.3.1`; #1436 (folded in).

## Global Constraints

- Templates are copied from tag `v0.3.1` unchanged, except where `adopting.md` says to edit; `gh actions-lock` after every `uses:` change, and every workflow onboarded to `actions.lock`.
- `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` live only in the `test` (Non-Prod account) and `prod` (production account) environments; smoke and suites get no Cloudflare credentials.
- No Wrangler afterwards: `wrangler` leaves `package.json`; no workflow, script, test or doc names it (global rule 2026-12-17).
- PROD Worker `workersDev: false`; every Worker `previewUrls: false` except the DEV Worker.
- Databases keep their names and ids per account (no renames).
- Strict TDD: each CI-only test committed alone and seen red on CI by name before its code (global rule, shyden.co.uk#1080).
- Nothing deploys PROD or TEST, cuts a tag or approves a deployment without Shyden asking in-session.
- Dev is never behind live: until PROD runs the Worker, DEV keeps every page and feature live has.

## Review Focus

1. **The DEV lockdown runs before static assets.** Workers serve assets before the Worker unless `run_worker_first`; without it DEV pages bypass the sign-in. Test: an unauthenticated request for `/` and for a static asset on the DEV build is challenged (Phase 4 functions suite).
2. **`_headers` survives the move.** `public/_headers` (CSP, caching) must still be served by Workers static assets. Test: the page walk's header check reads the CSP on a Worker-served page.
3. **The report endpoint keeps its D1 binding in each mode.** Test: each mode's `worker.config.json` binds `REPORTS` to that environment's database id (unit test over the config function).
4. **One build, three configs:** a release artifact whose `index.js` or assets differ between modes is refused. Test: the byte-identical check fails on a fixture with one changed asset.
5. **A merge to `main` never deploys PROD.** Test: the pipeline-wiring guard still passes for the copied workflows (no PROD job on `push`).

---

### Phase 1: List the old CI (no PR; a ticket comment)

- [ ] **Step 1:** Write into #1419 the inventory `adopting.md` step 1 and switch-order step 1 ask for: every workflow (14 today: access-expiry, ci, dependabot-failures, deploy-dev, deploy-prod, deploy-test, logs, pr-body, release-cut, release-tag, rollback, visual-capture, waiting-reports, wrong-door) with triggers and class (check / DEV deploy / PROD deploy or rollback / release maker / scheduled); `.github/actions/setup-node`; each script whose only caller is a workflow (`grep -rn "<script>" .github .githooks package.json` per file under `scripts/`); each test that only checks a workflow or those scripts; `.githooks/` and `core.hooksPath`; required checks on `main` and `develop`; each environment's deployment policy.
- [ ] **Step 2:** Read it back from the issue.

### Phase 2: `main` safe to merge into (PR into `develop`, old checks)

Already done: `deploy-prod.yml` and `rollback.yml` are `workflow_dispatch` from a `v*.*.*` tag (#1426).

**Files:** `.github/workflows/release-tag.yml` (remove: it tags on push to `main`), `.github/workflows/deploy-dev.yml` (push branches `[develop, main]`; gate's PR base → `main`; `scripts/develop-history.mjs` step `if: github.ref_name == 'develop'`), `.github/workflows/deploy-test.yml` (stays tag-triggered until Phase 6), `tests/guards/pipeline-wiring.test.ts`.

- [ ] **Step 1:** Guard tests, red on CI first: `deploy-dev runs on a push to main`, `the develop-history step runs on develop only`, `no workflow tags or releases on a push to main`.
- [ ] **Step 2:** Push the tests alone to a draft PR; read each failing by name.
- [ ] **Step 3:** Make the workflow edits; green on the PR; squash into `develop`.
- [ ] **Step 4 (Shyden):** move `develop` to `main` the old way, once (a release-cut PR; a merge to `main` deploys nothing since #1426). Read `git diff origin/develop origin/main` empty. develop's unreleased work is not released the old way first: `main` stops matching production until the first `vX.Y.Z` tag, which carries it through TEST and Shyden's approval (#1419 comment 7831660530).

### Phase 3: The checks PR against `main` (opened, not merged until Phase 3b)

**Files:** remove the old check workflows (`ci.yml`, `pr-body.yml`, `release-cut.yml`), their only-caller scripts and tests, `.githooks/`; copy from `v0.3.1`: `pull-request.yml`, `checks.yml`, `sonarcloud.yml`, `workflow-lint.yml` + `scripts/workflow-lint/`, `visual.yml`, `visual-capture.yml`, `scripts/playwright-image.ts`, `dependabot-automerge.yml`, `.github/dependabot.yml` (our ecosystems: npm, docker, github-actions), `scripts/npm-ci.ts`, `cli.ts`, `tools.ts`, `pr-title.ts`, `repo-setup.ts`, `docker/node/Dockerfile`, `.husky/pre-commit`, `lint-staged`; merge `eslint.config.js` / `.prettierrc.json` with the Astro plugins as `adopting.md` §3 shows; `actions.lock`. Keep `logs.yml`, `ci.yml`'s callers and every deploy/rollback/scheduled workflow and what they call; point `deploy-dev.yml`'s gate at the new check names.

- [ ] **Step 1:** Add ESLint (template's exact versions + `eslint-plugin-astro`) and husky/lint-staged; run `npm run format` once and commit that alone.
- [ ] **Step 2:** Fix every lint finding (no rule loosened; an exemption is Shyden's).
- [ ] **Step 3:** Copy the files above; `gh actions-lock`; every workflow onboarded.
- [ ] **Step 4:** The suites the old `ci.yml` ran (guards, simulation, integration, sharded e2e, visual, logs, coverage) each get a place under the new checks per repo-template#327's decided places; any without one is asked of repo-template-6e before this PR leaves draft.
- [ ] **Step 5:** All new checks green on the PR's head.
- [ ] **Step 6 (Shyden, Phase 3b):** run `repo-setup.ts shyden-labs/shyden.co.uk --kind web --release-app <App ID> --check …`; delete classic protection; make `main` default; `gh pr edit <n> --base main` for each open PR. **Question for Shyden before this step:** `adopting.md` deletes `develop` here; #1419 AC8 keeps it until the first release on the new process is live. Ask which holds.
- [ ] **Step 7:** Merge the checks PR; confirm the first merge after it deployed DEV.

### Phase 4: Pages → Workers through `@astrojs/cloudflare` and `cf` (#1436)

**Files:** `package.json` (+`@astrojs/cloudflare`, +`cf`, −`wrangler`; Astro ≥ 7.5.0 via #1434 first), `astro.config.mjs` (adapter; `output: 'static'` kept, server routes opt out with `export const prerender = false`), create `cloudflare.config.ts` (modes `dev`, `test`, `production`: Worker `shyden-site-dev` / `shyden-site-test` / `shyden-site`, `REPORTS` D1 by each environment's id, `workersDev` false on production, `previewUrls` true on dev only, `assets.runWorkerFirst: true` on dev), create `src/middleware.ts` (from `functions/_middleware.js`), `src/pages/api/report/index.ts`, `src/pages/api/report/health.ts`, `src/pages/go/shytalk.ts`, `src/pages/go/yawelo.ts` (each calls the existing `src/lib` handler), move `functions/_lib/*` to `src/lib/edge/`; delete `functions/`, `tests/functions/wrangler.toml`, `scripts/pages.mjs` Pages calls; `scripts/reports-review.mjs` → `cf d1 execute`; `scripts/pages-runtime.mjs` / `src/lib/pages-runtime.ts` read `cloudflare.config.ts`'s compatibility date; `tests/functions/serve.mjs` → `cf dev --mode dev`; `workers/*/wrangler.jsonc` → `cf migrate` (dry run first) to `cloudflare.config.ts` each; `deploy-dev.yml` deploys with `cf deploy --mode dev`; CLAUDE.md names `cf`.

**Interfaces:**
- Produces: `cloudflareConfig(mode: 'dev' | 'test' | 'production')` (the default export's function) — later phases read each mode's Worker name and D1 id from it.

- [ ] **Step 1:** Unit tests (red locally): `each mode binds REPORTS to its own database id`, `production sets workersDev false`, `only dev sets previewUrls true`, `dev runs the Worker first`; the middleware and endpoint unit tests moved from `functions/` targets to `src/` paths (red: modules absent).
- [ ] **Step 2:** CI-only tests, pushed alone and red on CI by name: functions suite against `cf dev` (`an unauthenticated request for / is challenged on dev`, `a static asset is challenged on dev`, report and health endpoints), guard `no workflow, script, test or doc names wrangler`, page walk reads the CSP from `_headers` on the Worker build.
- [ ] **Step 3:** Implement; green locally (unit) and on CI.
- [ ] **Step 4:** Migrate each `workers/*` with `cf migrate --dry-run`, read the diff, then for real; their deploy steps use `cf deploy`.
- [ ] **Step 5:** Merge; DEV deploys the Worker; measure on `dev.shyden.co.uk`: sign-in challenge, a page, `/api/report/health`, a report reaching dev's D1. **Ask Shyden** before changing `dev.shyden.co.uk`'s custom domain from the Pages project to the Worker.

### Phase 5: Scheduled jobs (one PR)

**Files:** `daily.yml`, `token-expiry.yml`, `.github/actions/heartbeat/` from `v0.3.1`; `access-expiry.yml`, `dependabot-failures.yml`, `waiting-reports.yml` become `workflow_call` jobs ending in `heartbeat`, called from `daily.yml`.

- [ ] **Step 1:** Guard test red on CI: `every scheduled job runs from daily.yml and ends in the heartbeat`.
- [ ] **Step 2:** Implement; green; merge.
- [ ] **Step 3 (Shyden):** create each Healthchecks.io check and its `HEALTHCHECK_<JOB>_URL` secret.

### Phase 6: Release, TEST, PROD and rollback (replaces `deploy-test.yml`, `deploy-prod.yml`, `rollback.yml`)

**Files:** copy `build-release.yml`, `release-web.yml`, `promote-web.yml`, `deploy-test.yml`, `promote-prod.yml`, `scripts/release-gate.ts`, `scripts/release-publish.ts` from the first template tag holding #359 (ask repo-template-6e which; `v0.3.1` does not); npm scripts per the contract: `db:bookmark` (`cf d1 time-travel get-bookmark <id>`, bookmark on its last line), `db:migrate` (`cf d1 migrations apply <id>`), `db:restore` (`cf d1 time-travel restore <id> --bookmark "$BOOKMARK" --force`), `deploy:release` (puts mode X's attested JSON files in place, then `cf deploy --prebuilt --mode X`), `test:smoke` (reads `RELEASE_TAG`; no Cloudflare API), `db:seed` if the contract requires it; each script picks its database id by the environment it is given.

- [ ] **Step 1:** Unit tests red: each npm script's command for `test` and `production` names that environment's database id; `deploy:release` refuses a mode whose JSON is absent from the artifact; smoke compares the live version to `RELEASE_TAG`.
- [ ] **Step 2:** Implement; delete the three old workflows and what only they call; green; merge.
- [ ] **Step 3 (Shyden):** `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` in `test` and `prod` environments; Codecov's App if the checks need it.
- [ ] **Step 4 (Shyden asks for the release):** first `v0.x.y` tag; measure TEST live (AC6, AC7); after 24 h and Shyden's approval, PROD live; send repo-template-6e the run ids of the first `release-web.yml` publish (and later the replaced-candidate redeploy).

### Later (blocked)

- AC3 previews, AC4 front door, AC5 Access: repo-template#312 and #981.
- AC8 `develop` deletion: by Shyden's answer in Phase 3 step 6.
- DoD: CLAUDE.md Branching and Releasing rewritten; progress page refreshed; #1436 retired with this evidence.
