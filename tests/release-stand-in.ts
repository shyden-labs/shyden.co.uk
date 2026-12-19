import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import type { Ran, Run } from '../scripts/release.ts';
import { ASTRO_CLI, CF_CLI } from '../scripts/programs.mjs';

/** The Worker's folder in a build. */
export const WORKER = 'v1/workers/default';
/** Where Astro leaves a build and cf deploys it from. */
export const OUTPUT = '.cloudflare/output';

const put = (file: string, text: string) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

/** What Astro writes for `mode`: settings that differ, code stamped with the mode it was built for. */
const build = (root: string, mode: string) => {
  const at = join(root, OUTPUT);
  put(join(at, 'v1/config.json'), `{"mode":"${mode}"}`);
  put(join(at, WORKER, 'worker.config.json'), `{"worker":"${mode}"}`);
  put(join(at, WORKER, 'bundle/entry.mjs'), `// built for ${mode}`);
  put(join(at, WORKER, 'assets/data.json'), `{"asset":"${mode}"}`);
};

export interface Call {
  program: string;
  args: string[];
  env: Readonly<Record<string, string>> | undefined;
}

/**
 * A `run` for `scripts/release.ts` that starts nothing: Astro writes a small
 * build, `tar` copies a folder instead of packing it, and everything else
 * succeeds, unless `answer` says otherwise.
 */
export function standIn(
  root: string,
  answer?: (call: Call) => Ran | undefined,
): { run: Run; calls: Call[] } {
  const calls: Call[] = [];
  const run: Run = (program, args, env) => {
    const call = { program, args: [...args], env };
    calls.push(call);
    const given = answer?.(call);
    if (given) return given;
    if (args[0] === ASTRO_CLI) build(root, String(args.at(-1)));
    if (program.endsWith('/tar')) {
      const [flag, file, , folder] = args.map(String);
      const [from, to] = flag === '-czf' ? [folder, file] : [file, folder];
      cpSync(String(from), String(to), { recursive: true });
    }
    return { status: 0, stdout: '' };
  };
  return { run, calls };
}

/** The calls that went to cf, each as its words after `cf`. */
export const toCf = (calls: readonly Call[]): string[] =>
  calls
    .filter(({ args }) => args[0] === CF_CLI)
    .map(({ args }) => args.slice(1).join(' '));

/** A built or deployed file's text, or why there is none. */
export const textAt = (root: string, path: string): string =>
  existsSync(join(root, path))
    ? readFileSync(join(root, path), 'utf8')
    : `no file at ${path}`;
