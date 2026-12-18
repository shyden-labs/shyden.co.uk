import { bindings, defineConfig } from 'cf/config';

/**
 * The DEV sign-in door (#1262; #1419 Phase 4 Step 4: moved from its
 * former config file, which deployed exactly this): `dev-signin.shyden.co.uk` in
 * the production zone, forwarding to the sign-in Worker in the non-prod
 * account. Its secret is set outside this file (docs/dev-signin.md).
 */
export default defineConfig({
  accountId: '9315582c39b627dca58dfa83602db385',
  worker: {
    name: 'shyden-dev-signin-door',
    entrypoint: './index.ts',
    compatibilityDate: '2026-11-01',
    workersDev: false,
    previewUrls: false,
    domains: ['dev-signin.shyden.co.uk'],
    env: {
      SIGNIN_URL: bindings.text(
        'https://shyden-dev-signin.shyden-labs-dev.workers.dev',
      ),
      DOOR_SECRET: bindings.secret(),
    },
  },
});
