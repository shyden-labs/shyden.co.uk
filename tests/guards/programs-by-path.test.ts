import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { trackedFiles } from '../source-files';
import { nodesIn, parseSource, where } from '../unit/ast';

/**
 * A test starts a program by its absolute path, as the scripts do (#1275,
 * #1343): a bare name runs whichever program comes first on PATH. The paths
 * live in `scripts/programs.mjs`.
 */
const STARTERS = new Set(['spawn', 'spawnSync', 'execFile', 'execFileSync']);
const STARTS = new RegExp(`\\b(?:${[...STARTERS].join('|')})\\s*\\(`);

/** Every call in `text` that starts a program named by a string with no folder in it. */
const bareStarts = (file: string, text: string): string[] => {
  if (!STARTS.test(text)) return [];
  const sf = parseSource(text, file);
  return nodesIn(sf, ts.isCallExpression).flatMap((node) => {
    const call = node as ts.CallExpression;
    const name = ts.isPropertyAccessExpression(call.expression)
      ? call.expression.name.text
      : call.expression.getText(sf);
    const [program] = call.arguments;
    return STARTERS.has(name) &&
      program !== undefined &&
      ts.isStringLiteralLike(program) &&
      !program.text.includes('/')
      ? [`${where(sf, call)} starts ${program.text}`]
      : [];
  });
};

describe('a test starts no program by its bare name (#1343)', () => {
  it.each([
    ["spawnSync('git', ['status']);", 1],
    ["cp.execFileSync('npx', []);", 1],
    ["spawn('/usr/bin/git', []);", 0],
    ['spawnSync(GIT, []);', 0],
    ['// spawnSync("git")', 0],
  ])('reads %s', (text, count) => {
    expect(bareStarts('case.ts', text)).toHaveLength(count);
  });

  const files = trackedFiles(
    (path) => path.startsWith('tests/') && /\.(ts|mts|mjs)$/.test(path),
  ).filter((file) => STARTS.test(readFileSync(file, 'utf8')));

  it.each(files)('in %s', (file) => {
    expect(bareStarts(file, readFileSync(file, 'utf8'))).toEqual([]);
  });

  it('in some file that starts one at all', () => {
    expect(files).toContain('tests/git-env.ts');
  });
});
