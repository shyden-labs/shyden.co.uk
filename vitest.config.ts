import { defineConfig } from 'vitest/config';
import { SHARED_SETUP, UNIT_ONLY_SETUP } from './tests/setup-files.ts';

export default defineConfig({
  test: {
    // Every suite that starts no process: the unit tests, the guards over the
    // whole tree and the runs of the engine (repo-template's "Where each kind
    // of test runs", #1419).
    include: ['tests/{unit,guards,simulation}/**/*.test.ts'],
    // In every worker: forget the repository the run was handed, so no git
    // process a test starts can act on it (#377), and refuse a worker whose
    // TMPDIR is not the run's own (#390 F56); then, for the unit suite alone,
    // refuse every process and every connection off this machine (#632).
    setupFiles: [...UNIT_ONLY_SETUP, ...SHARED_SETUP],
    // A temporary directory of the run's own: anything a test leaves in it
    // fails the run, and it is removed either way (#390 F56). Then the run's
    // one reading of the tree, which every test reads in place of starting git
    // (#631); it must come second, into that directory.
    globalSetup: ['tests/temporary-files.ts', 'tests/tree-reading-setup.ts'],
    // One second a test and a hook, never raised (#632).
    testTimeout: 1_000,
    hookTimeout: 1_000,
    pool: 'forks',
    // One overall figure, enforced by CI's `npm run test:coverage` (global
    // rule 2026-10-30: one percentage per repo, no per-file floors).
    coverage: {
      provider: 'v8',
      // .astro pages are rendered by the e2e suite, not this one.
      include: ['{src,functions,scripts,workers}/**/*.{ts,js,mjs}'],
      // The figure, plus the lcov FILE SonarCloud's scan reads (#851).
      // `lcovonly`, not `lcov`: `lcov` also writes an HTML report, whose
      // scripts land where `astro check` reads them.
      reporter: ['text-summary', 'lcovonly'],
      // Measured 55.4% of lines on 2026-10-30 (#992).
      thresholds: { lines: 55 },
    },
  },
});
