/**
 * Several lcov reports joined into one (#901): the unit suite's and each
 * browser coverage shard's, so a line either ran reads as run.
 *
 *   node scripts/join-lcov.ts <out.lcov> <report.lcov>...
 *
 * Imports no package, so the CI job that runs it installs none.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { messageOf } from './errors.mjs';

/** A file's hits: by line, and by branch (`line,block` to each arm's). */
export interface FileHits {
  lines: Map<number, number>;
  branches: Map<string, number[]>;
}

export const add = <K>(to: Map<K, number>, key: K, hits: number): void => {
  to.set(key, (to.get(key) ?? 0) + hits);
};

export const hitsOf = (
  files: Map<string, FileHits>,
  path: string,
): FileHits => {
  const known = files.get(path);
  if (known) return known;
  const fresh: FileHits = { lines: new Map(), branches: new Map() };
  files.set(path, fresh);
  return fresh;
};

export const addArm = (
  file: FileHits,
  branch: string,
  arm: number,
  hits: number,
): void => {
  const arms = file.branches.get(branch) ?? [];
  arms[arm] = (arms[arm] ?? 0) + hits;
  file.branches.set(branch, arms);
};

export const lcovOf = (files: ReadonlyMap<string, FileHits>): string =>
  Array.from(files)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([path, { lines, branches }]) => {
      const byLine = Array.from(lines).sort(([a], [b]) => a - b);
      const ran = byLine.filter(([, hits]) => hits > 0).length;
      return [
        'TN:',
        `SF:${path}`,
        ...Array.from(branches).flatMap(([branch, arms]) =>
          Array.from(
            arms.keys(),
            // An arm no report named is a hole in the list.
            (arm) => `BRDA:${branch},${arm},${arms[arm] ?? 0}`,
          ),
        ),
        ...byLine.map(([line, hits]) => `DA:${line},${hits}`),
        `LF:${byLine.length}`,
        `LH:${ran}`,
        'end_of_record',
        '',
      ].join('\n');
    })
    .join('');

/**
 * Several lcov reports as one, their hits added. Each report numbers a file's
 * branches its own way, so a branch is matched by its place on its line.
 */
export function joinLcov(reports: readonly string[]): string {
  const files = new Map<string, FileHits>();
  reports.forEach((report, index) => {
    let listed = 0;
    let file: FileHits | undefined;
    /** Each line's blocks in this report's own numbers, in order. */
    let blocks = new Map<string, string[]>();
    for (const row of report.split('\n')) {
      const [, kind, rest = ''] = /^(SF|DA|BRDA):(.+)$/.exec(row) ?? [];
      if (kind === 'SF') {
        listed += 1;
        file = hitsOf(files, rest);
        blocks = new Map();
      } else if (kind === 'DA' && file) {
        const [line, hits] = rest.split(',');
        add(file.lines, Number(line), Number(hits));
      } else if (kind === 'BRDA' && file) {
        const [line = '', block = '', arm, taken] = rest.split(',');
        const onLine = blocks.get(line) ?? [];
        if (!onLine.includes(block)) onLine.push(block);
        blocks.set(line, onLine);
        addArm(
          file,
          `${line},${onLine.indexOf(block)}`,
          Number(arm),
          taken === '-' ? 0 : Number(taken),
        );
      }
    }
    if (listed === 0)
      throw new Error(
        `report ${index + 1} of ${reports.length} lists no file, so it measured nothing`,
      );
  });
  return lcovOf(files);
}

/** How much of the page scripts a report says ran, in words. */
export const pageScriptShare = (lcov: string): string => {
  let scripts = 0;
  let lines = 0;
  let ran = 0;
  let counting = false;
  for (const row of lcov.split('\n')) {
    if (row.startsWith('SF:')) {
      counting = row.startsWith('SF:src/scripts/');
      if (counting) scripts += 1;
    } else if (counting && row.startsWith('DA:')) {
      lines += 1;
      if (!row.endsWith(',0')) ran += 1;
    }
  }
  return `${scripts} page script(s), ${ran} of ${lines} lines run`;
};

/** Writes `text` to `file`, making its folder. */
export const writeReport = (file: string, text: string): void => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

export function main(args: readonly string[]): number {
  const [out, ...reports] = args;
  if (out === undefined || reports.length === 0) {
    console.error('usage: join-lcov.ts <out.lcov> <report.lcov>...');
    return 2;
  }
  try {
    const joined = joinLcov(reports.map((file) => readFileSync(file, 'utf8')));
    writeReport(out, joined);
    console.log(
      `join-lcov: ${reports.length} reports joined, ${pageScriptShare(joined)}`,
    );
    return 0;
  } catch (error) {
    console.error(`join-lcov: ${messageOf(error)}`);
    return 1;
  }
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
