/**
 * Each script that decides whether it was run directly, run as a script with
 * an input it refuses. A refusal is the cheapest proof that `main()` ran: a
 * non-zero exit carrying the script's own words, where a skipped `main()` is
 * a silent 0.
 */
export interface Probe {
  readonly args: readonly string[];
  /** Variables to set; `undefined` removes one the parent had. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly status: number;
  /** Words only the script's own refusal prints. */
  readonly says: string;
}

export const PROBES: Readonly<Record<string, Probe>> = {
  // With no file to check there is nothing it could report, so it refuses.
  // That refusal is also the only cheap proof its entry point ran at all: a
  // skipped `main()` exits 0 in silence, which reads exactly like a clean
  // message (#278).
  'wrong-door.mjs': {
    args: [],
    env: { ACCESS_CLIENT_ID: undefined, ACCESS_CLIENT_SECRET: undefined },
    status: 1,
    says: 'set ACCESS_CLIENT_ID and ACCESS_CLIENT_SECRET',
  },
  // With no folder to read and no file to write, each says how it is used (#901).
  'browser-coverage.ts': {
    args: [],
    status: 2,
    says: 'usage: browser-coverage.ts',
  },
  'join-lcov.ts': { args: [], status: 2, says: 'usage: join-lcov.ts' },
  'changelog.mjs': {
    args: [],
    status: 1,
    says: 'node scripts/changelog.mjs <pre|live> <vX.Y.Z tag> <notes file>',
  },
  'closing-keywords.mjs': {
    args: [],
    status: 1,
    says: 'usage: node scripts/closing-keywords.mjs',
  },
  // Without a context and a description it prints its usage and refuses
  // (#444).
  'commit-status.mjs': {
    args: [],
    status: 2,
    says: 'usage: node scripts/commit-status.mjs',
  },
  // Without a project to set it prints its usage and refuses before any
  // request reaches Cloudflare (#907, #1258).
  'pages-runtime.mjs': {
    args: [],
    status: 2,
    says: 'usage: node scripts/pages-runtime.mjs',
  },
  // It takes no arguments, and refuses one before it reads the run or asks
  // GitHub anything (#725, #1258).
  // Without a before and an after commit it prints its usage and refuses (#1375).
  'develop-history.mjs': {
    args: [],
    status: 2,
    says: 'usage: node scripts/develop-history.mjs',
  },
  'deploy-failure.mjs': {
    args: ['--no-such-flag'],
    status: 2,
    says: 'usage: node scripts/deploy-failure.mjs',
  },
  // Without a command and a project it prints its usage and refuses (#748).
  'pages.mjs': {
    args: [],
    status: 2,
    says: 'usage: node scripts/pages.mjs',
  },
  // Without a directory to scan it prints its usage and refuses (#1040).
  'placeholders.mjs': {
    args: [],
    status: 2,
    says: 'usage: node scripts/placeholders.mjs',
  },
  // Without its three paths it prints its usage and refuses.
  'build-evidence-page.mjs': {
    args: [],
    status: 2,
    says: 'usage: build-evidence-page.mjs',
  },
  // With no plan and no listing it has nothing to pair, so it refuses before
  // reading anything. Its refusal is also the only cheap proof its entry point
  // ran: a skipped `main()` exits 0 in silence.
  'upload-evidence-assets.mjs': {
    args: [],
    status: 2,
    says: 'usage: upload-evidence-assets.mjs',
  },
  // With no page and no sign-off to read it can give no verdict, so it
  // refuses with 2, which is neither a sign-off nor an out-of-date one (#197).
  'signoff-status.mjs': {
    args: [],
    status: 2,
    says: 'usage: signoff-status.mjs',
  },
  // With no evidence directory there is no run to judge, so it refuses; a
  // skipped main() would exit 0 and read as every case pictured (#774).
  'capture-coverage.mjs': {
    args: [],
    status: 2,
    says: 'usage: node scripts/capture-coverage.mjs',
  },
  // With nowhere to hand its verdict on, it refuses rather than decide
  // nothing, which would leave the browser jobs to a missing output (#582).
  // With no report to read there is no verdict, so it refuses (#851).
  'sonar-verdict.mjs': {
    args: [],
    status: 1,
    says: 'usage: node scripts/sonar-verdict.mjs',
  },
  'docs-only.mjs': {
    args: [],
    env: { GITHUB_OUTPUT: undefined },
    status: 1,
    says: 'GITHUB_OUTPUT is not set',
  },
  // Without the API it can prove nothing, so it refuses to proceed.
  'deploy-gate.mjs': {
    args: [],
    env: { GITHUB_REPOSITORY: undefined, GITHUB_TOKEN: undefined },
    status: 1,
    says: 'GITHUB_REPOSITORY and GITHUB_TOKEN are required',
  },
  // With no run named and no logs, there are no timings to write, so it
  // prints its usage and leaves the committed timings alone (#607).
  'e2e-shard-timings.mjs': {
    args: [],
    env: {},
    status: 2,
    says: 'usage: node scripts/e2e-shard-timings.mjs',
  },
  // With no needs to read and no shard accounts, build-and-test's verdict has
  // nothing to vouch for, so it refuses rather than pass on nothing (#163).
  'e2e-shards.mjs': {
    args: [],
    env: { NEEDS_JSON: undefined },
    status: 1,
    says: 'build-and-test REFUSED',
  },
  // It refuses a shard it could not account for before it lists or runs
  // anything (#163). The probe once passed an option only Playwright rejects,
  // which started the Playwright CLI twice per probe and timed out under load
  // (#572).
  'test-e2e.mjs': {
    args: ['--shard=0/8'],
    status: 1,
    says: '--shard=0/8 is not a shard',
  },
  // Neither of these takes an argument it does not know, so one is a mistake
  // they refuse before doing any work (#227; `test-devices.mjs` knows `--ios`
  // alone since #623). They earned probes by gaining an entry decision: until
  // then each called `main()` unconditionally, so importing either ran it --
  // which is why `dashboard.mjs` kept its own copies of three helpers rather
  // than importing them.
  'dashboard.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'dashboard.mjs takes no arguments',
  },
  'test-devices.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'usage: test-devices.mjs [--ios] (got --no-such-flag)',
  },
  // The three that did all their work at module scope until #276. Each refuses
  // on `argv` alone, before it reads the cache or the catalogue, so the probe
  // proves the entry point ran without touching either.
  'i18n-scaffold.mjs': {
    args: [],
    status: 1,
    says: 'name a locale: npm run i18n:scaffold -- zh',
  },
  'i18n-translate.mjs': {
    args: [],
    status: 1,
    says: 'usage: npm run i18n:translate -- <locale>',
  },
  // With no engine it could read nothing back, so it refuses before any
  // request (#95) -- and a skipped `main()` would exit 0 in silence.
  // Without a database to read it has nothing to review, so it refuses with
  // the usage before it reaches for wrangler or the network (#348).
  'reports-review.mjs': {
    args: [],
    status: 2,
    says: 'usage: npm run reports:review <shyden-reports-dev|shyden-reports>',
  },
  // Refuses before it reads a file, so no Pages API answer is needed (#406).
  'rollback-target.mjs': {
    args: [],
    status: 1,
    says: 'usage: node scripts/rollback-target.mjs',
  },
  'i18n-back-translate.mjs': {
    args: [],
    env: { BACK_TRANSLATE_URL: undefined },
    status: 1,
    says: 'BACK_TRANSLATE_URL must be the engine',
  },
  // Refuses an argument before it reads the key, the store or the network,
  // so the probe proves the entry point ran without spending a character of
  // Google's quota (#754).
  'i18n-google-read-back.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'i18n-google-read-back.mjs takes no arguments',
  },
  // Refuses an unknown flag before it reads the store, a key or the
  // network, so the probe writes nothing and sends nothing (#754 AC10).
  'i18n-second-read.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: "Unknown option '--no-such-flag'",
  },
  // Refuses an argument before it reads the store, so the probe writes
  // nothing (#754).
  'i18n-read-back-verdicts.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'i18n-read-back-verdicts.mjs takes no arguments',
  },
  // Takes no arguments either, and refuses one before it reads the config or
  // reaches for `gh` -- so the probe proves the entry point ran without a
  // token, a network call or a repository (#299).
  'dependabot-labels.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'usage: node scripts/dependabot-labels.mjs',
  },
  // Without a token, its account id and the dev account it has nothing to
  // prove, so it refuses with the usage before any request reaches
  // Cloudflare (#415, #501).
  'token-reach.mjs': {
    args: [],
    env: {
      CLOUDFLARE_API_TOKEN: undefined,
      CLOUDFLARE_ACCOUNT_ID: undefined,
      DEV_CLOUDFLARE_ACCOUNT_ID: undefined,
    },
    status: 1,
    says: 'usage: CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… DEV_CLOUDFLARE_ACCOUNT_ID=… node scripts/token-reach.mjs',
  },
  // An unknown mode is refused with the usage before any token is read or
  // any request leaves (#1280).
  'access-expiry.mjs': {
    args: ['--no-such-mode'],
    status: 2,
    says: 'usage: node scripts/access-expiry.mjs [report-failure]',
  },
  'waiting-reports.mjs': {
    args: ['--no-such-mode'],
    status: 2,
    says: 'usage: node scripts/waiting-reports.mjs [report-failure]',
  },
  // It takes no arguments, and refuses one before it reads the lockfile or
  // asks mcr.microsoft.com anything (#454).
  'playwright-image.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'usage: node scripts/playwright-image.mjs (takes no arguments)',
  },
  // It had no refusal at all, being written never to fail an install, so #276
  // gave it the one the other argument-free scripts have. `prepare` passes
  // nothing, so nothing that is not already a mistake reaches it.
  'install-hooks.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'install-hooks.mjs takes no arguments',
  },
  // It measures the iPhone files and takes nothing else, so an argument is a
  // mistake it refuses before reading anything (#858).
  'record-ios-ceilings.mjs': {
    args: ['--no-such-flag'],
    status: 1,
    says: 'usage: node scripts/record-ios-ceilings.mjs (takes no arguments)',
  },
  // With no head commit it has nothing to judge or post a status on, so it
  // refuses before asking git anything (#941, #944).
  'release-cut.mjs': {
    args: [],
    env: { HEAD_REF: undefined, HEAD_SHA: undefined },
    status: 1,
    says: '::error::release-cut: HEAD_SHA is not set',
  },
  // With no range and no --tests it has nothing to read, so it refuses (#362).
  'release-inventory.mjs': {
    args: [],
    status: 2,
    says: 'usage: release-inventory.mjs',
  },
  // Without a release file and a head it can build nothing, so it refuses (#362).
  'build-release-content.mjs': {
    args: [],
    status: 2,
    says: 'usage: build-release-content.mjs',
  },
  // Without its four paths it prints its usage and refuses (#654).
  'visual-capture.mjs': {
    args: [],
    status: 1,
    says: 'usage: visual-capture.mjs',
  },
  // It takes no arguments, so any argument is refused with its usage before
  // it builds anything or starts a server (#1158).
  'capture-previews.mjs': {
    args: ['--refuse-me'],
    status: 2,
    says: 'usage: node scripts/capture-previews.mjs',
  },
  // Without `--inside` it is not the container's entry, so it refuses with
  // its usage before it installs anything or opens a port (#1027).
  'desktop-container.mjs': {
    args: [],
    status: 1,
    says: 'usage: node scripts/desktop-container.mjs',
  },
};
