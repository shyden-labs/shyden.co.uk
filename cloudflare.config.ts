import { bindings, defineConfig, type WorkerConfig } from 'cf/config';

/**
 * The site's Worker in each environment, deployed with `cf deploy --mode
 * <mode>` (#1419 Phase 4; global rule 2026-12-17: Cloudflare work uses `cf`).
 *
 * - `production` runs in the production account; `test` and `dev` in the
 *   non-prod one. The account comes from the deploy's token, never from here.
 * - Each mode's `REPORTS` database is named and pinned by id, as Cloudflare's
 *   D1 docs commit it, so a deploy binds the database that already holds the
 *   reports and never provisions an empty one by name. The ids were read
 *   from the dashboard on 2026-12-18.
 * - `workersDev` is off in production only: the front door forwards
 *   `dev.` and `test.` to the non-prod Workers' workers.dev addresses
 *   (global rule, DEV behind Cloudflare Access).
 * - `previewUrls` is on for dev only: its pull-request previews. A preview
 *   binds the database made for it, never dev's shared one (#1419).
 * - Every mode runs the Worker before static assets, as Pages ran
 *   its middleware on every request: dev's sign-in, the www redirect and
 *   production's private API docs check (`/api/docs/private` is a static
 *   page) must stand in front of every file, in every spelling of its path.
 * - A Worker receives only the settings declared here. `REPORT_COUNTER_SECRET`
 *   is a secret the report form needs in every mode, so a deploy to a Worker
 *   without it is refused rather than left to fail on the first report.
 */
const ENVIRONMENTS = {
  dev: {
    worker: 'shyden-site-dev',
    database: 'shyden-reports-dev',
    databaseId: 'a39e3310-fb92-4147-8239-71feb613ab18',
  },
  test: {
    worker: 'shyden-site-test',
    database: 'shyden-reports-test',
    databaseId: '849af3e8-cb5d-4ea0-ba1e-1b9c6c87dfbe',
  },
  production: {
    worker: 'shyden-site',
    database: 'shyden-reports',
    databaseId: '7173b328-44fc-4fee-930a-846e784e12d5',
  },
} as const;

type Mode = keyof typeof ENVIRONMENTS;

const isMode = (mode: string | undefined): mode is Mode =>
  mode !== undefined && Object.hasOwn(ENVIRONMENTS, mode);

/**
 * The environment variable in which the local suites name, comma separated,
 * the settings only they give the Worker (`tests/functions/serve.mjs`): a
 * throwaway pass key and the report limits' switch, say. The values stay in
 * `.dev.vars`; only dev accepts them, and no deploy sets this.
 */
export const LOCAL_SETTINGS_ENV = 'LOCAL_WORKER_SETTINGS';

/** The bindings of the settings a local suite names, refused outside dev. */
function localSettings(mode: Mode, names: string) {
  if (names === '') return {};
  if (mode !== 'dev')
    throw new Error(
      `cloudflare.config: mode ${mode} takes no local settings, given ${names}`,
    );
  return Object.fromEntries(
    names.split(',').map((name) => [name, bindings.secret()]),
  );
}

/** A preview's own database, as repo-template's preview workflow names it. */
export interface PreviewSettings {
  DATABASE_NAME?: string | undefined;
  DATABASE_ID?: string | undefined;
}

/** The database `mode` keeps its reports in: the preview's own, for one. */
function reportsDatabase(mode: Mode, preview: PreviewSettings | undefined) {
  const { database, databaseId } = ENVIRONMENTS[mode];
  if (!preview) return bindings.d1({ name: database, id: databaseId });
  if (mode !== 'dev')
    throw new Error(`cloudflare.config: mode ${mode} has no preview`);
  const { DATABASE_NAME: name, DATABASE_ID: id } = preview;
  if (!name || !id)
    throw new Error(
      'cloudflare.config: a preview needs DATABASE_NAME and DATABASE_ID',
    );
  return bindings.d1({ name, id });
}

export function cloudflareConfig(
  mode: string | undefined,
  localNames = '',
  preview?: PreviewSettings,
): WorkerConfig {
  if (!isMode(mode)) {
    throw new Error(
      `cloudflare.config: unknown mode "${String(mode)}"; expected one of ${Object.keys(ENVIRONMENTS).join(', ')}`,
    );
  }
  const environment = ENVIRONMENTS[mode];
  return {
    name: environment.worker,
    // Our own entry in front of Astro's handler (Shyden, 2026-12-18): the
    // gate, then the report and dev-pass handlers, then the built pages.
    entrypoint: './src/worker.ts',
    compatibilityDate: '2026-10-20',
    workersDev: mode !== 'production',
    previewUrls: mode === 'dev',
    assets: { runWorkerFirst: true },
    env: {
      // The environment, told rather than guessed from a hostname
      // (Twelve-Factor App, III. Config): the gate reads it (#1419).
      ENVIRONMENT: bindings.text(mode),
      REPORTS: reportsDatabase(mode, preview),
      REPORT_COUNTER_SECRET: bindings.secret(),
      ...localSettings(mode, localNames),
    },
  };
}

export default defineConfig((ctx) => ({
  worker: cloudflareConfig(
    ctx.mode,
    process.env[LOCAL_SETTINGS_ENV],
    ctx.isPreview ? process.env : undefined,
  ),
}));
