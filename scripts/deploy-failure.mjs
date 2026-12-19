#!/usr/bin/env node
/**
 * Tell the operator a deploy failed (#725). Run by the
 * `report-failure` job of `.github/workflows/deploy-dev.yml` after every other
 * job, whatever they did, handed their results in `NEEDS`
 * (`${{ toJSON(needs) }}`). It sends nothing unless one of them failed on
 * a ref its pipeline deploys by itself: a dispatched branch's failure is its
 * dispatcher's to read.
 *
 *   node scripts/deploy-failure.mjs
 *
 * Opens one issue assigned to `NOTICE_ASSIGNEE`, naming the run, the commit,
 * the failed job and step, and the failed job's last error line; or, while
 * such a notice is still open, comments the same on it.
 *
 * The notice is the one thing that must not fail. A jobs list or a log this
 * cannot read is named in the notice instead of stopping it, and an issue
 * list it cannot read means a new issue: a second notice beats none. Only a
 * notice GitHub refuses, or one opened without its assignee, exits 1.
 *
 * `DEPLOY_PIPELINE` is `dev` (the default: `deploy-dev.yml`, on `develop` or
 * `main`) or `prod` (`deploy-prod.yml`, on a `vX.Y.Z` tag, #748, #1468). Each has its own notice title.
 * The notice also says what the fall-back to the deployment live before the
 * change does (`fallBackOf`): waiting for its approval, done, or failed. A
 * fall-back that ran sends a notice even where nothing else failed, so the
 * outcome reaches the issue the failure opened.
 *
 * Reads `NEEDS`, `GITHUB_REF_NAME`, `GITHUB_API_URL`, `GITHUB_SERVER_URL`, `GITHUB_REPOSITORY`,
 * `GITHUB_RUN_ID` and `GITHUB_SHA` (all set by Actions) and `GITHUB_TOKEN`,
 * which needs `actions: read` and `issues: write`. `DEPLOY_FAILURE_TIMEOUT_MS`
 * shortens the request timeout, so the tests can point it at a local
 * stand-in that never answers. Imports nothing from `node_modules`. Exits 2
 * on an argument, 1 on any failure.
 */
import { parseJson } from './parse-json.mjs';
import { messageOf } from './errors.mjs';
import { githubJson } from './json-answer.mjs';
import { endpoint, setting } from './settings.mjs';
import {
  NOTICE_ASSIGNEE,
  NOTICE_AUTHOR,
  PIPELINES,
  failedNeeds,
  failureOf,
  fallBackOf,
  lastErrorLine,
  noticeBody,
  openNoticeOf,
  reportNeeded,
} from '../src/lib/deploy-failure.ts';

/** Each GitHub request gives up after this long. */
const REQUEST_TIMEOUT_MS = 30_000;

const timeoutMs = () =>
  process.env.DEPLOY_FAILURE_TIMEOUT_MS === undefined
    ? REQUEST_TIMEOUT_MS
    : Number(setting('DEPLOY_FAILURE_TIMEOUT_MS', /^[1-9]\d*$/));

/** A client for this repository's part of the GitHub API. */
const github = () => {
  const api = endpoint('GITHUB_API_URL');
  const repository = setting('GITHUB_REPOSITORY', /^[\w.-]+\/[\w.-]+$/);
  const token = setting('GITHUB_TOKEN', /^\S+$/);
  const client = githubJson(token, 'shyden-deploy-failure', timeoutMs);
  /**
   * @param {string} path
   * @param {unknown} [body]
   * @returns {Promise<string>}
   */
  const text = (path, body) =>
    client.text(`${api}/repos/${repository}${path}`, body);
  /**
   * @param {string} path
   * @param {unknown} [body]
   * @returns {Promise<unknown>}
   */
  const json = async (path, body) => {
    const answer = await text(path, body);
    try {
      return parseJson(answer);
    } catch {
      throw new Error('GitHub answered with what is not JSON');
    }
  };
  return { text, json };
};

const report = async () => {
  /** @type {string[]} */
  const unread = [];
  const named = process.env.DEPLOY_PIPELINE ?? 'dev';
  if (named !== 'dev' && named !== 'prod')
    throw new Error('DEPLOY_PIPELINE is neither dev nor prod');
  /** @type {'dev' | 'prod'} */
  const pipeline = named;
  const { refs, site, title } = PIPELINES[pipeline];
  const ref = setting('GITHUB_REF_NAME', /^\S+$/);
  /** @type {import('../src/lib/deploy-failure.ts').FallBack} */
  let fallBack = { state: 'none' };
  try {
    const needs = parseJson(process.env.NEEDS ?? '');
    if (!reportNeeded(needs)) {
      console.log('Nothing failed and no fall-back ran: no notice.');
      return;
    }
    console.log(`Failed: ${failedNeeds(needs).join(', ') || 'nothing'}.`);
    fallBack = fallBackOf(needs, pipeline);
    console.log(`Fall-back: ${fallBack.state}.`);
  } catch (error) {
    // Unreadable is never "nothing failed": the notice goes, saying so.
    unread.push(`the run's needs (${messageOf(error)})`);
  }
  if (!refs.test(ref)) {
    console.log(
      `A failure on ${ref}, which ${site.toLowerCase()} is not deployed from: no notice.`,
    );
    return;
  }

  const server = endpoint('GITHUB_SERVER_URL');
  const repository = setting('GITHUB_REPOSITORY', /^[\w.-]+\/[\w.-]+$/);
  const run = setting('GITHUB_RUN_ID', /^\d+$/);
  const sha = setting('GITHUB_SHA', /^[0-9a-f]{40}$/);
  const { text, json } = github();

  /** @type {import('../src/lib/deploy-failure.ts').Failure | undefined} */
  let failure;
  try {
    failure = failureOf(
      await json(`/actions/runs/${run}/jobs?filter=latest&per_page=100`),
    );
  } catch (error) {
    unread.push(`the run's jobs (${messageOf(error)})`);
  }
  /** @type {string | undefined} */
  let errorLine;
  if (failure !== undefined) {
    try {
      errorLine = lastErrorLine(
        await text(`/actions/jobs/${failure.jobId}/logs`),
      );
    } catch (error) {
      unread.push(`the failed job's log (${messageOf(error)})`);
    }
  }
  const body = noticeBody({
    ref,
    runUrl: `${server}/${repository}/actions/runs/${run}`,
    sha,
    failure,
    errorLine,
    unread,
    pipeline,
    fallBack,
  });

  /** @type {number | undefined} */
  let open;
  try {
    open = openNoticeOf(
      await json(
        `/issues?state=open&creator=${encodeURIComponent(NOTICE_AUTHOR)}&per_page=100`,
      ),
      title,
    );
  } catch (error) {
    console.log(
      `The open issues could not be read (${messageOf(error)}); opening a new notice.`,
    );
  }

  if (open !== undefined) {
    await json(`/issues/${open}/comments`, { body });
    console.log(`Commented on the open notice, #${open}.`);
    return;
  }
  const opened = await json('/issues', {
    title,
    body,
    assignees: [NOTICE_ASSIGNEE],
  });
  const number =
    typeof opened === 'object' && opened !== null && 'number' in opened
      ? String(opened.number)
      : '?';
  const assignees =
    typeof opened === 'object' && opened !== null && 'assignees' in opened
      ? opened.assignees
      : undefined;
  const assigned =
    Array.isArray(assignees) &&
    /** @type {unknown[]} */ (assignees).some(
      (each) =>
        typeof each === 'object' &&
        each !== null &&
        'login' in each &&
        each.login === NOTICE_ASSIGNEE,
    );
  // GitHub drops an assignee it will not accept and still answers 201, so
  // an unassigned notice is read back here: it would reach no one.
  if (!assigned)
    throw new Error(
      `Opened #${number}, but it is not assigned to ${NOTICE_ASSIGNEE}`,
    );
  console.log(`Opened #${number}, assigned to ${NOTICE_ASSIGNEE}.`);
};

/**
 * Reports the run the environment names and answers the exit code: 0 once
 * the notice is sent or none is due, 1 when it could not be sent, 2 for an
 * argument, which it never takes.
 *
 * @param {readonly string[]} argv
 * @returns {Promise<0 | 1 | 2>}
 */
export async function main(argv) {
  if (argv.length > 0) {
    console.error('usage: node scripts/deploy-failure.mjs');
    return 2;
  }
  try {
    await report();
    return 0;
  } catch (error) {
    console.error(`✗ ${messageOf(error)}`);
    return 1;
  }
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
