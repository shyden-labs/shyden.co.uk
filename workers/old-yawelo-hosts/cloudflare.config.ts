import { defineConfig, triggers } from 'cf/config';

/**
 * The old Yawelo Idle hosts' Worker (#1419 Phase 4 Step 4: moved from its
 * former config file, which deployed exactly this). It answers the game's old
 * addresses in the production zone with permanent redirects, so the custom
 * domain and the three routes must never be dropped.
 */
export default defineConfig({
  accountId: '9315582c39b627dca58dfa83602db385',
  worker: {
    name: 'shyden-old-yawelo-hosts',
    entrypoint: './index.js',
    compatibilityDate: '2026-11-01',
    workersDev: false,
    previewUrls: false,
    domains: ['yawelo-idle.shyden.co.uk'],
    triggers: [
      triggers.fetch({
        pattern: 'dev.yawelo-idle.shyden.co.uk/*',
        zone: 'shyden.co.uk',
      }),
      triggers.fetch({
        pattern: 'dev-api.yawelo-idle.shyden.co.uk/*',
        zone: 'shyden.co.uk',
      }),
      triggers.fetch({
        pattern: 'dev-holding.yawelo-idle.shyden.co.uk/*',
        zone: 'shyden.co.uk',
      }),
    ],
  },
});
