/**
 * develop takes squashed tickets, and one kind of merge commit alone: one
 * whose merged side brings in commits from main that develop lacked, so main's
 * history stays inside develop (#1375; ported from shyden-labs/repo-template
 * scripts/develop-history.ts at 9dad5e8d, shyden-labs/repo-template#236;
 * Shyden 2026-12-06: every branch takes main in, and whatever reaches develop
 * from main lands as a merge commit, the git-flow standard). Each commit a push
 * brings to develop is judged.
 *
 *   node scripts/develop-history.mjs <before sha> <after sha>
 *
 * Run by the dev deploy's gate (`.github/workflows/deploy-dev.yml`) on every
 * push to develop, after `git fetch origin main`. A branch's first push has no
 * earlier commit (GitHub sends forty zeros), so only the pushed commit is
 * judged.
 *
 * @typedef {object} Deps
 * @property {(args: string[]) => string} git
 * @property {(first: string, second: string) => boolean} bringsFromMain
 *   Whether `second` holds commits of origin/main that `first` lacks.
 * @property {(line: string) => void} log
 */
import { execFileSync } from 'node:child_process';
import { GIT } from './programs.mjs';

const RULE = 'develop takes a merge commit only when it brings in main';
const NO_COMMIT = /^0{40}$/;

export const USAGE =
  'usage: node scripts/develop-history.mjs <before sha> <after sha>';

/**
 * Each wrong merge among `commits`, each given as its SHA then its parents.
 *
 * @param {string[][]} commits
 * @param {(first: string, second: string) => boolean} bringsFromMain
 * @returns {string[]}
 */
export function judge(commits, bringsFromMain) {
  return commits.flatMap((commit) => {
    const short = String(commit[0]).slice(0, 7);
    const parents = commit.slice(1);
    if (parents.length < 2) return [];
    if (parents.length > 2)
      return [`${short} has ${parents.length} parents: ${RULE}`];
    // Exactly two parents: the first is develop, the second what was merged in.
    const [first, merged] = /** @type {[string, string]} */ (parents);
    return bringsFromMain(first, merged)
      ? []
      : [
          `${short} merges ${merged.slice(0, 7)}, which brings nothing from main: ${RULE}`,
        ];
  });
}

/**
 * @param {string[]} args
 * @param {Deps} deps
 * @returns {number}
 */
export function main(args, deps = realDeps()) {
  const [before, after] = args;
  if (args.length !== 2 || before === undefined || after === undefined) {
    deps.log(USAGE);
    return 2;
  }
  const range = NO_COMMIT.test(before)
    ? ['-1', after]
    : [`${before}..${after}`];
  const commits = deps
    .git(['rev-list', '--parents', ...range])
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => line.split(' '));
  const problems = judge(commits, (first, second) =>
    deps.bringsFromMain(first, second),
  );
  for (const problem of problems)
    deps.log(
      `::error title=develop took a merge that does not bring in main::${problem}`,
    );
  if (problems.length > 0) return 1;
  deps.log(
    `Commits judged on develop: ${commits.length}. Every merge commit brings in main.`,
  );
  return 0;
}

/** @type {import('node:child_process').ExecFileSyncOptionsWithStringEncoding} */
const OPTIONS = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };

/** @returns {Deps} */
export function realDeps() {
  return {
    git: (args) => execFileSync(GIT, args, OPTIONS),
    bringsFromMain: (first, second) => {
      // The main commits `second` holds are those up to its merge base with origin/main.
      let base;
      try {
        base = execFileSync(
          GIT,
          ['merge-base', second, 'origin/main'],
          OPTIONS,
        ).trim();
      } catch (error) {
        // git exits 1 when the two share no history, and otherwise for a real failure.
        if (/** @type {{ status?: unknown }} */ (error).status === 1)
          return false;
        throw error;
      }
      return (
        Number(
          execFileSync(
            GIT,
            ['rev-list', '--count', base, `^${first}`],
            OPTIONS,
          ).trim(),
        ) > 0
      );
    },
    log: (line) => {
      console.log(line);
    },
  };
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
