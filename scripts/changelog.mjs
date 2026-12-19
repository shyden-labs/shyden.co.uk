/**
 * A release's two change logs (#1375; ported from shyden-labs/repo-template
 * scripts/changelog.ts at b2f491c, shyden-labs/repo-template#234; Shyden
 * 2026-11-29, "One release process, every project"): a technical one, listing
 * each squashed commit since the previous release with its ticket, and one in
 * plain English, giving each ticket's Story line. `pre` counts from the
 * previous release tag, for the tag's TEST pre-release; `live` counts from the
 * release that is live now, for the production release.
 *
 *   node scripts/changelog.mjs <pre|live> <vX.Y.Z tag> <notes file>
 *
 * Run by `.github/workflows/deploy-test.yml`, which reads the tickets with the
 * workflow's own token. A tag that is not `vX.Y.Z` is refused before anything
 * is written. GitHub is asked through `githubGet`, never `gh` (#1295).
 *
 * @typedef {object} Deps
 * @property {(args: string[]) => string} git
 * @property {() => Promise<Map<number, { title: string, body: string }>>} issues
 *   Every ticket's title and body, open and closed, by number.
 * @property {() => Promise<string | undefined>} latestLive
 *   The release GitHub marks latest, the one live now, or none before the first.
 * @property {(file: string, text: string) => void} write
 * @property {(line: string) => void} log
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { githubGet, repositoryOf } from './github-api.mjs';
import { GIT } from './programs.mjs';

const RELEASE_TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** @param {string} tag */
export const isReleaseTag = (tag) => RELEASE_TAG.test(tag);

/**
 * Every ticket a squashed commit names, by each `Refs #N`, once each, in the
 * order first seen. A pull request number, `(#N)`, is not a ticket.
 *
 * @param {string} subject
 * @returns {number[]}
 */
export function ticketsOf(subject) {
  return [
    ...new Set(
      [...subject.matchAll(/\bRefs #(\d+)\b/g)].map((found) =>
        Number(found[1]),
      ),
    ),
  ];
}

/**
 * The first line under a ticket's `## Story` heading.
 *
 * @param {string} body
 * @returns {string | undefined}
 */
export function storyLine(body) {
  const lines = body.split('\n');
  const start = lines.findIndex((line) => line.trim() === '## Story');
  if (start === -1) return undefined;
  const line = lines.slice(start + 1).find((each) => each.trim() !== '');
  return line === undefined || line.startsWith('#') ? undefined : line.trim();
}

/** @param {string} tag */
const versionOf = (tag) => tag.slice(1).split('.').map(Number);

/**
 * @param {string} a
 * @param {string} b
 */
function compareVersions(a, b) {
  const y = versionOf(b);
  // Both are release tags, so each has three parts.
  return (
    versionOf(a)
      .map((part, i) => part - Number(y[i]))
      .find((difference) => difference !== 0) ?? 0
  );
}

/**
 * The highest release below `tag` among `tags`, by version.
 *
 * @param {string[]} tags
 * @param {string} tag
 * @returns {string | undefined}
 */
export function previousTag(tags, tag) {
  return tags
    .filter((each) => isReleaseTag(each) && compareVersions(each, tag) < 0)
    .sort(compareVersions)
    .at(-1);
}

/**
 * One line per commit, as `git log --format=%H%x09%s` lists them.
 *
 * @param {string} log
 * @returns {string[]}
 */
export function technicalLog(log) {
  return log
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => {
      const [sha = '', subject = ''] = line.split('\t');
      return `- ${subject} (${sha.slice(0, 7)})`;
    });
}

/**
 * @param {{ ticket: number, story: string | undefined }[]} entries
 * @returns {string[]}
 */
export function plainLog(entries) {
  return entries.map(({ ticket, story }) =>
    story === undefined
      ? `- #${ticket} (its ticket was not found)`
      : `- ${story} (#${ticket})`,
  );
}

/**
 * Both logs for `tag`, counted from `since`, or from the start when there is
 * none.
 *
 * @param {string} tag
 * @param {string | undefined} since
 * @param {Deps} deps
 * @returns {Promise<string>}
 */
export async function buildNotes(tag, since, deps) {
  const log = deps.git([
    'log',
    '--format=%H%x09%s',
    since === undefined ? tag : `${since}..${tag}`,
  ]);
  const tickets = [
    ...new Set(technicalLog(log).flatMap((line) => ticketsOf(line))),
  ];
  const issues =
    tickets.length > 0
      ? await deps.issues()
      : /** @type {Awaited<ReturnType<Deps['issues']>>} */ (new Map());
  // A ticket with no Story line gives its title.
  /** @param {number} ticket */
  const story = (ticket) => {
    const issue = issues.get(ticket);
    return issue === undefined
      ? undefined
      : (storyLine(issue.body) ?? issue.title);
  };
  const plain = plainLog(
    tickets.map((ticket) => ({ ticket, story: story(ticket) })),
  );
  const technical = technicalLog(log);
  const from = since ?? 'the start';
  return [
    `## What changed since ${from}`,
    '',
    ...(plain.length > 0 ? plain : ['- No ticket changed.']),
    '',
    `## Technical change log since ${from}`,
    '',
    ...(technical.length > 0 ? technical : ['- No commit.']),
    '',
  ].join('\n');
}

const USAGE = 'node scripts/changelog.mjs <pre|live> <vX.Y.Z tag> <notes file>';

/**
 * @param {string[]} args
 * @param {Deps} [deps]
 * @returns {Promise<number>}
 */
export async function main(args, deps = realDeps()) {
  const [mode, tag = '', file = ''] = args;
  if (args.length !== 3 || (mode !== 'pre' && mode !== 'live')) {
    deps.log(`::error title=Usage::${USAGE}`);
    return 1;
  }
  if (!isReleaseTag(tag)) {
    deps.log(
      `::error title=Not a release tag::${tag} is not a release tag: a release is vMAJOR.MINOR.PATCH`,
    );
    return 1;
  }
  const since =
    mode === 'pre'
      ? previousTag(
          deps.git(['tag', '--merged', tag, '--list', 'v*.*.*']).split('\n'),
          tag,
        )
      : await deps.latestLive();
  deps.write(file, await buildNotes(tag, since, deps));
  deps.log(
    `Change logs for ${tag} since ${since ?? 'the start'} written to ${file}`,
  );
  return 0;
}

/** @type {import('node:child_process').ExecFileSyncOptionsWithStringEncoding} */
const OPTIONS = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };

/** The `owner/name` this run is about. */
const repository = () =>
  repositoryOf(process.env, () =>
    execFileSync(GIT, ['remote', 'get-url', 'origin'], OPTIONS).trim(),
  );

/** @returns {Deps} */
export function realDeps() {
  return {
    git: (args) => execFileSync(GIT, args, OPTIONS),
    issues: async () => {
      const listed =
        /** @type {{ number: number, title: string, body: string | null, pull_request?: unknown }[]} */ (
          await githubGet(`/repos/${repository()}/issues?state=all`)
        );
      return new Map(
        listed
          .filter((issue) => issue.pull_request === undefined)
          .map((issue) => [
            issue.number,
            { title: issue.title, body: issue.body ?? '' },
          ]),
      );
    },
    latestLive: async () => {
      try {
        const release = /** @type {{ tag_name: string }} */ (
          await githubGet(`/repos/${repository()}/releases/latest`)
        );
        return release.tag_name;
      } catch (error) {
        // GitHub answers 404 when no release is marked latest yet.
        if (/\banswered 404\b/.test(String(error))) return undefined;
        throw error;
      }
    },
    write: (file, text) => {
      writeFileSync(file, text);
    },
    log: (line) => {
      console.log(line);
    },
  };
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
