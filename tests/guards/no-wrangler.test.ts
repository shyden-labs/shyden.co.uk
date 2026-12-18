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

/**
 * The one allowance: cf and Cloudflare's Vite plugin keep their build cache
 * in a `.wrangler/` folder, whatever they are configured with (measured
 * 2026-12-19, #1419), so `.gitignore` ignores it. Ignoring a tool's cache is
 * not using Wrangler; that exact line alone is left out.
 */
export const withoutToolCacheLine = (text: string) =>
  text
    .split('\n')
    .filter((line) => line.trim() !== '.wrangler/')
    .join('\n');

const files = committableFiles(
  (path) =>
    !RECORDS.test(path) &&
    !LEFT_OUT.has(path) &&
    /\.(ts|mts|mjs|js|jsonc?|toml|ya?ml|md|astro|sh)$|^\.gitignore$|(^|\/)\.githooks\//.test(
      path,
    ),
).map((path) => ({
  path,
  text:
    path === '.gitignore'
      ? withoutToolCacheLine(readFileSync(path, 'utf8'))
      : readFileSync(path, 'utf8'),
}));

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

describe('the tool cache allowance', () => {
  it('leaves out the exact cache line and nothing else', () => {
    expect(withoutToolCacheLine('a\n.wrangler/\nb')).toBe('a\nb');
    expect(withoutToolCacheLine('# wrangler state\n.wrangler/')).toBe(
      '# wrangler state',
    );
    expect(withoutToolCacheLine('.wrangler/tmp/')).toBe('.wrangler/tmp/');
  });
});
