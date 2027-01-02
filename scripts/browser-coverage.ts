/**
 * What the browser tests ran of the page scripts, as an lcov report
 * (#901). They run only in a browser, so the unit suite's report reads every
 * line of them as not run; `scripts/join-lcov.ts` joins the two.
 *
 *   node scripts/browser-coverage.ts <recordings dir> <out.lcov>
 *
 * The recordings and bundles are written by `playwright.coverage.config.ts`'s
 * run of the Chromium tests against `astro.coverage.config.mjs`'s build.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import convert, { type Options } from 'ast-v8-to-istanbul';
import { parseSync } from 'vite';
import {
  BUNDLES_DIR,
  INLINE_SCRIPTS,
  PAGES_DIR,
  SOURCES_DIR,
} from '../tests/browser-coverage/places.ts';
import { messageOf } from './errors.mjs';
import {
  add,
  addArm,
  hitsOf,
  lcovOf,
  pageScriptShare,
  writeReport,
  type FileHits,
} from './join-lcov.ts';

/** One script as one page ran it: V8's counts, and the text they count. */
export interface Recording {
  source: string;
  functions: Options['coverage']['functions'];
}

/** A bundle the coverage build wrote, with the map back to its sources. */
export interface Bundle {
  code: string;
  map: NonNullable<Options['sourceMap']>;
}

/** A script the build puts in the page as it is written. */
export interface InlineScript {
  path: string;
  code: string;
}

/** The repository path a map's source names, or undefined for anything else. */
const pageScript = (path: string): string | undefined =>
  /(?:^|\/)(src\/(?:scripts|lib)\/.+\.(?:ts|js))$/.exec(path)?.[1];

/** How many lines stand before the first character that is not a space. */
const linesBefore = (text: string): number =>
  text.slice(0, text.length - text.trimStart().length).split('\n').length - 1;

/**
 * The recordings as one lcov report. A script is known by its text: a bundle,
 * or a script the page holds as it is written. One that is neither (a handler
 * written in a page's own markup) is counted, for the caller to say.
 */
export async function browserLcov(
  recordings: readonly Recording[],
  known: {
    bundles: readonly Bundle[];
    inline: readonly InlineScript[];
  },
): Promise<{ lcov: string; unplaced: number }> {
  if (recordings.length === 0)
    throw new Error(
      'no page script was recorded, so this run measured nothing',
    );
  const bundles = new Map(known.bundles.map((b) => [b.code.trim(), b]));
  const inline = new Map(known.inline.map((s) => [s.code.trim(), s]));

  // Many pages run one script the same way: each way is converted once.
  const ways = new Map<string, { recording: Recording; times: number }>();
  for (const recording of recordings) {
    const key = JSON.stringify(recording);
    const way = ways.get(key);
    if (way) way.times += 1;
    else ways.set(key, { recording, times: 1 });
  }

  const files = new Map<string, FileHits>();
  let unplaced = 0;
  for (const { recording, times } of ways.values()) {
    const text = recording.source.trim();
    const bundle = bundles.get(text);
    const script = inline.get(text);
    if (!bundle && !script) {
      unplaced += times;
      continue;
    }
    const read = await convert({
      code: recording.source,
      ast: parseSync('page-script.js', recording.source).program as never,
      coverage: {
        url: `file:///${script?.path ?? 'src/scripts/bundle.js'}`,
        functions: recording.functions,
      },
      ...(bundle && { sourceMap: bundle.map }),
    });
    const shift = script
      ? linesBefore(script.code) - linesBefore(recording.source)
      : 0;
    for (const [source, found] of Object.entries(read)) {
      const path = pageScript(source);
      if (path === undefined) continue;
      const file = hitsOf(files, path);
      const data = 'toJSON' in found ? found.toJSON() : found;
      // A line holding several statements ran as often as its busiest one.
      const lines = new Map<number, number>();
      for (const [id, { start }] of Object.entries(data.statementMap)) {
        const line = start.line + shift;
        lines.set(line, Math.max(lines.get(line) ?? 0, data.s[id] ?? 0));
      }
      for (const [line, hits] of lines) add(file.lines, line, hits * times);
      for (const [id, { loc }] of Object.entries(data.branchMap))
        (data.b[id] ?? []).forEach((hits, arm) => {
          addArm(file, `${loc.start.line + shift},${id}`, arm, hits * times);
        });
    }
  }
  if (files.size === 0)
    throw new Error(
      `none of the ${recordings.length} recorded script(s) is one the coverage build wrote`,
    );
  return { lcov: lcovOf(files), unplaced };
}

/** One page script's run as the coverage run's `page` writes it: its text named by digest. */
type Written = Pick<Recording, 'functions'> & { digest: string };

const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(file, 'utf8')) as unknown;

const filesIn = (dir: string): string[] =>
  readdirSync(dir).map((file) => join(dir, file));

export async function main(args: readonly string[]): Promise<number> {
  const [dir, out] = args;
  if (dir === undefined || out === undefined) {
    console.error('usage: browser-coverage.ts <recordings dir> <out.lcov>');
    return 2;
  }
  try {
    const recordings = filesIn(join(dir, PAGES_DIR))
      .flatMap((file) => readJson(file) as Written[])
      .map(({ digest, functions }) => ({
        source: readFileSync(join(dir, SOURCES_DIR, digest), 'utf8'),
        functions,
      }));
    const { lcov, unplaced } = await browserLcov(recordings, {
      bundles: filesIn(join(dir, BUNDLES_DIR)).map(
        (file) => readJson(file) as Bundle,
      ),
      inline: INLINE_SCRIPTS.map((path) => ({
        path,
        code: readFileSync(path, 'utf8'),
      })),
    });
    writeReport(out, lcov);
    console.log(
      `browser-coverage: ${recordings.length} script run(s) read, ${pageScriptShare(lcov)}; ` +
        `${unplaced} were of a script no bundle holds`,
    );
    return 0;
  } catch (error) {
    console.error(`browser-coverage: ${messageOf(error)}`);
    return 1;
  }
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
