import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { committableFiles, searched } from '../source-files';
import { DOCS_ONLY_FILES } from '../../scripts/docs-only.mjs';

/**
 * Cloudflare work uses `cf`, never Wrangler again (global rule 2026-12-17;
 * #1419 Phase 4). Every file that runs, configures, tests or documents the
 * site today is read, case ignored. Left out: dated records of what was true
 * then (`docs/superpowers/`, `docs/reviews/`), the documentation-only files
 * outside docs/ (the session handover, `DOCS_ONLY_FILES`), the lockfile (a dependency's own metadata), and this file, which must name the
 * tool to look for it.
 */
const RECORDS = /^(docs\/superpowers\/|docs\/reviews\/)/;
const LEFT_OUT = new Set([
  ...DOCS_ONLY_FILES,
  'package-lock.json',
  'tests/guards/no-wrangler.test.ts',
]);

const files = committableFiles(
  (path) =>
    !RECORDS.test(path) &&
    !LEFT_OUT.has(path) &&
    /\.(ts|mts|mjs|js|jsonc?|toml|ya?ml|md|astro|sh)$|^\.gitignore$|(^|\/)\.githooks\//.test(
      path,
    ),
).map((path) => ({ path, text: readFileSync(path, 'utf8') }));

describe('Cloudflare work uses cf', () => {
  it('no workflow, script, test, config or doc names wrangler', () => {
    expect(
      searched(files, {
        of: files,
        what: 'workflows, scripts, tests, configs and docs',
      })
        .filter(({ text }) => /wrangler/i.test(text))
        .map(({ path }) => path),
    ).toEqual([]);
  });
});
