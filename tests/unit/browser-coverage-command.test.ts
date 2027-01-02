import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../scripts/browser-coverage.ts';
import { main as joinMain } from '../../scripts/join-lcov.ts';
import { scratchDir } from '../scratch-dir';

const THEME = readFileSync('src/scripts/theme.inline.js', 'utf8');

/** A coverage run's folder, holding one page's run of `source`. */
const runOf = (source: string): string => {
  const dir = scratchDir('browser-coverage-');
  for (const part of ['pages', 'sources', 'bundles'])
    mkdirSync(join(dir, part));
  writeFileSync(join(dir, 'sources', 'abc'), source);
  writeFileSync(
    join(dir, 'pages', 'one-test.json'),
    JSON.stringify([
      {
        digest: 'abc',
        functions: [
          {
            functionName: '',
            isBlockCoverage: true,
            ranges: [{ startOffset: 0, endOffset: source.length, count: 1 }],
          },
        ],
      },
    ]),
  );
  return dir;
};

describe('the browser coverage command (#901)', () => {
  const said: string[] = [];
  beforeEach(() => {
    said.length = 0;
    for (const way of ['log', 'error'] as const)
      vi.spyOn(console, way).mockImplementation((line: string) => {
        said.push(line);
      });
  });
  afterEach(() => vi.restoreAllMocks());

  it('converts a run’s recordings into a report of the page scripts', async () => {
    const dir = runOf(THEME);
    const out = join(dir, 'made', 'browser.lcov');
    expect(await main([dir, out])).toBe(0);
    expect(readFileSync(out, 'utf8')).toContain(
      'SF:src/scripts/theme.inline.js\n',
    );
    expect(said.join('\n')).toMatch(/1 page script\(s\), \d+ of \d+ lines run/);
  });

  it('fails, writing nothing, when no recorded script is known', async () => {
    const dir = runOf('other();');
    const out = join(dir, 'browser.lcov');
    expect(await main([dir, out])).toBe(1);
    expect(said.join('\n')).toContain('none of the 1 recorded script(s)');
    expect(() => readFileSync(out)).toThrow('ENOENT');
  });

  it('joins reports into one file', async () => {
    const dir = scratchDir('browser-coverage-');
    const row = (hits: number) =>
      `SF:src/scripts/a.ts\nDA:1,${hits}\nend_of_record\n`;
    writeFileSync(join(dir, 'unit'), row(0));
    writeFileSync(join(dir, 'shard'), row(2));
    const out = join(dir, 'joined');
    expect(joinMain([out, join(dir, 'unit'), join(dir, 'shard')])).toBe(0);
    expect(readFileSync(out, 'utf8')).toContain('DA:1,2\n');
    expect(said).toEqual([
      'join-lcov: 2 reports joined, 1 page script(s), 1 of 1 lines run',
    ]);
  });

  it('refuses to join a report that lists no file, writing nothing', () => {
    const dir = scratchDir('browser-coverage-');
    writeFileSync(join(dir, 'empty'), '');
    const out = join(dir, 'joined');
    expect(joinMain([out, join(dir, 'empty')])).toBe(1);
    expect(said.join('\n')).toContain('report 1 of 1 lists no file');
    expect(() => readFileSync(out)).toThrow('ENOENT');
  });

  it.each([[[]], [['only-a-dir']]])(
    'says how converting is used when given %j',
    async (args: string[]) => {
      expect(await main(args)).toBe(2);
      expect(said.join('\n')).toContain('usage: browser-coverage.ts');
    },
  );

  it.each([[[]], [['only-an-out']]])(
    'says how joining is used when given %j',
    (args: string[]) => {
      expect(joinMain(args)).toBe(2);
      expect(said.join('\n')).toContain('usage: join-lcov.ts');
    },
  );
});
