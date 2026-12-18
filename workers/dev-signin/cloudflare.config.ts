import { bindings, defineConfig } from 'cf/config';

/**
 * The DEV sign-in Worker (#1262; #1419 Phase 4 Step 4: moved from its
 * former config file, which deployed exactly this), in the non-prod account and
 * reached through the door in the production zone (`../dev-signin-door`).
 * Its two secrets are set outside this file (docs/dev-signin.md).
 */
export default defineConfig({
  accountId: 'ed8dcf3e1ce9159757f7492bc2d4930d',
  worker: {
    name: 'shyden-dev-signin',
    entrypoint: './index.ts',
    compatibilityDate: '2026-11-01',
    workersDev: true,
    previewUrls: false,
    env: {
      CODES: bindings.kv({ id: 'fdbdaa524e9a44d98ecc437921fcd77c' }),
      DEV_PASS_KID: bindings.text('2026-11'),
      ACCESS_TEAM_DOMAIN: bindings.text('https://shyden.cloudflareaccess.com'),
      ACCESS_AUD: bindings.text(
        'e5c082bb53e48f667ae95dc8d77d8c11c9afc6c1bfc19a67bd14197ec84359a0',
      ),
      DEV_PASS_PRIVATE_JWK: bindings.secret(),
      DOOR_SECRET: bindings.secret(),
    },
  },
});
