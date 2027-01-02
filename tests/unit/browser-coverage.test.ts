import { describe, expect, it } from 'vitest';
import { browserLcov, type Recording } from '../../scripts/browser-coverage.ts';
import { joinLcov } from '../../scripts/join-lcov.ts';

/** A page script of three lines, its second inside a function of its own. */
const SCRIPT = [
  'const said = [];',
  'function onTap() { said.push("tap"); }',
  'said.push("load");',
  '',
].join('\n');

const at = (text: string) => ({
  startOffset: SCRIPT.indexOf(text),
  endOffset: SCRIPT.indexOf(text) + text.length,
});

/** What V8 says of the script once it loaded, its function called `taps` times. */
const recording = (taps: number, source = SCRIPT): Recording => ({
  source,
  functions: [
    {
      functionName: '',
      isBlockCoverage: true,
      ranges: [{ startOffset: 0, endOffset: SCRIPT.length, count: 1 }],
    },
    {
      functionName: 'onTap',
      isBlockCoverage: true,
      ranges: [
        { ...at('function onTap() { said.push("tap"); }'), count: taps },
      ],
    },
  ],
});

/** The script as a bundle whose map says each line came from a `.ts` file. */
const BUNDLE = {
  code: SCRIPT,
  map: {
    version: 3 as const,
    sources: ['../../../src/scripts/tap.ts'],
    sourcesContent: [SCRIPT],
    names: [],
    mappings:
      'AAAA,MAAM,IAAI;AACV,SAAS,KAAK,GAAG,EAAE,IAAI,CAAC,IAAI,CAAC,KAAK,CAAC;AAClC,IAAI,CAAC,IAAI,CAAC,MAAM;',
  },
};

const INLINE = { path: 'src/scripts/theme.inline.js', code: SCRIPT };

/** One file's `DA` lines of a report, by line number. */
const linesOf = (lcov: string, path: string): Record<string, number> => {
  const record = lcov
    .split('end_of_record')
    .find((part) => part.includes(`SF:${path}\n`));
  return Object.fromEntries(
    Array.from((record ?? '').matchAll(/^DA:(\d+),(\d+)$/gm)).map(
      ([, line = '', hits]) => [line, Number(hits)],
    ),
  );
};

describe('a page script is measured while a browser runs it (#901)', () => {
  it('maps a bundle to its source, a line a test triggered reading as run', async () => {
    const { lcov } = await browserLcov([recording(2)], {
      bundles: [BUNDLE],
      inline: [],
    });
    expect(linesOf(lcov, 'src/scripts/tap.ts')).toEqual({ 1: 1, 2: 2, 3: 1 });
  });

  it('reads a line nothing triggered as not run', async () => {
    const { lcov } = await browserLcov([recording(0)], {
      bundles: [BUNDLE],
      inline: [],
    });
    expect(linesOf(lcov, 'src/scripts/tap.ts')).toEqual({ 1: 1, 2: 0, 3: 1 });
  });

  it('adds up every page that ran the same script', async () => {
    const { lcov } = await browserLcov([recording(0), recording(3)], {
      bundles: [BUNDLE],
      inline: [],
    });
    expect(linesOf(lcov, 'src/scripts/tap.ts')).toEqual({ 1: 2, 2: 3, 3: 2 });
  });

  it('knows a script inside the page by its text, its ends trimmed', async () => {
    const { lcov } = await browserLcov([recording(1, SCRIPT.trim())], {
      bundles: [],
      inline: [INLINE],
    });
    expect(linesOf(lcov, INLINE.path)).toEqual({ 1: 1, 2: 1, 3: 1 });
  });

  it('counts a script it cannot place, rather than dropping it unsaid', async () => {
    const read = await browserLcov([recording(1), recording(1, 'other();')], {
      bundles: [BUNDLE],
      inline: [],
    });
    expect(read.unplaced).toBe(1);
  });

  it('refuses a run that recorded nothing', async () => {
    await expect(
      browserLcov([], { bundles: [BUNDLE], inline: [] }),
    ).rejects.toThrow('no page script was recorded');
  });

  it('refuses a run whose every script is unknown', async () => {
    await expect(
      browserLcov([recording(1, 'other();')], { bundles: [], inline: [] }),
    ).rejects.toThrow('none of the 1 recorded script(s)');
  });
});

describe('the unit and browser reports join into one (#901)', () => {
  const report = (path: string, ...rows: string[]) =>
    `TN:\nSF:${path}\n${rows.join('\n')}\nend_of_record\n`;

  it('counts a line run in any report as run', () => {
    const joined = joinLcov([
      report('src/a.ts', 'DA:1,0', 'DA:2,4', 'DA:3,0'),
      report('src/a.ts', 'DA:1,2', 'DA:2,1', 'DA:3,0'),
    ]);
    expect(linesOf(joined, 'src/a.ts')).toEqual({ 1: 2, 2: 5, 3: 0 });
  });

  it('keeps a file only one report lists', () => {
    const joined = joinLcov([
      report('src/a.ts', 'DA:1,1'),
      report('src/b.ts', 'DA:7,0'),
    ]);
    expect(linesOf(joined, 'src/a.ts')).toEqual({ 1: 1 });
    expect(linesOf(joined, 'src/b.ts')).toEqual({ 7: 0 });
  });

  it('matches a branch by its place on the line, not by each report’s own number', () => {
    const joined = joinLcov([
      report('src/a.ts', 'DA:5,0', 'BRDA:5,12,0,0', 'BRDA:5,12,1,0'),
      report('src/a.ts', 'DA:5,3', 'BRDA:5,3,0,3', 'BRDA:5,3,1,0'),
    ]);
    expect(joined.match(/^BRDA:.*$/gm)).toEqual([
      'BRDA:5,0,0,3',
      'BRDA:5,0,1,0',
    ]);
  });

  it('reads a branch never reached as not taken', () => {
    const joined = joinLcov([
      report('src/a.ts', 'DA:5,0', 'BRDA:5,1,0,-'),
      report('src/a.ts', 'DA:5,1', 'BRDA:5,1,0,1'),
    ]);
    expect(joined).toContain('BRDA:5,0,0,1');
  });

  it('refuses a report that lists no file', () => {
    expect(() => joinLcov([report('src/a.ts', 'DA:1,1'), ''])).toThrow(
      'report 2 of 2 lists no file',
    );
  });
});
