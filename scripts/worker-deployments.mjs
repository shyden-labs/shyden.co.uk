#!/usr/bin/env node
/**
 * The version a Cloudflare Worker serves, and a fall-back to an earlier one
 * (#748, moved from Pages to Workers in #1419).
 *
 *   node scripts/worker-deployments.mjs live <worker>
 *     prints the live version id, or `none` for a Worker Cloudflare does not
 *     have yet (its first deploy): one read of its deployment list.
 *   node scripts/worker-deployments.mjs previous <worker>
 *     prints the version to roll back to when none is named (#406): the one
 *     deployed before the live version was first deployed. One read.
 *   node scripts/worker-deployments.mjs restore <worker> <version>
 *     deploys that version to 100% of traffic, then confirms it is live: one
 *     deployment and one read, no retry.
 *
 * Reads CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, as `cf deploy` does.
 */
import { parseJson } from './parse-json.mjs';
import { itemAt } from '../src/lib/item-at.ts';
import { argv } from 'node:process';
import { die, messageOf } from './errors.mjs';
import { answerOf } from './json-answer.mjs';
import { endpoint, setting, timeoutSetting } from './settings.mjs';
import { errorsIn } from '../src/lib/cloudflare-envelope.ts';
import { isRecord } from '../src/lib/is-record.ts';
import {
  NO_DEPLOYMENT,
  VERSION_ID,
  WORKER_NAME,
  confirmServes,
  liveVersionOf,
  previousVersionOf,
} from '../src/lib/worker-deployments.ts';

const CLOUDFLARE_API = 'https://api.cloudflare.com/client/v4';

/** Cloudflare's error code for a Worker that does not exist. */
const NO_SUCH_WORKER = 10007;

/**
 * Whether a Cloudflare answer's `errors` carry `code`.
 * @param {unknown} answer
 * @param {number} code
 */
const hasError = (answer, code) =>
  isRecord(answer) &&
  Array.isArray(answer.errors) &&
  answer.errors.some((error) => isRecord(error) && error.code === code);

/**
 * @param {{ base: string, account: string, token: string, timeoutMs: number }} options
 */
export const workersApi = ({ base, account, token, timeoutMs }) => {
  const headers = { authorization: `Bearer ${token}` };
  /** @param {string} worker */
  const deploymentsUrl = (worker) => {
    if (!WORKER_NAME.test(worker))
      throw new Error('the Worker name is not a Workers script name');
    return `${base}/accounts/${account}/workers/scripts/${worker}/deployments`;
  };
  /** @param {string} worker */
  const live = async (worker) => {
    const response = await fetch(deploymentsUrl(worker), {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    /** @type {unknown} */
    let answer;
    try {
      answer = parseJson(await response.text());
    } catch {
      throw new Error(`Cloudflare answered HTTP ${response.status}, not JSON`);
    }
    if (response.status === 404 && hasError(answer, NO_SUCH_WORKER))
      return NO_DEPLOYMENT;
    if (!response.ok)
      throw new Error(
        `Cloudflare answered HTTP ${response.status}${errorsIn(answer)}`,
      );
    return liveVersionOf(answer);
  };
  /**
   * @param {string} worker
   * @param {string} id
   */
  const restore = async (worker, id) => {
    if (id === NO_DEPLOYMENT)
      throw new Error(
        'the Worker had no deployment before this one, so there is nothing to fall back to',
      );
    if (!VERSION_ID.test(id))
      throw new Error('the version to restore is not a Workers version id');
    const url = deploymentsUrl(worker);
    await answerOf(
      'Cloudflare',
      url,
      {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({
          strategy: 'percentage',
          versions: [{ version_id: id, percentage: 100 }],
        }),
      },
      timeoutMs,
    );
    confirmServes(
      await answerOf('Cloudflare', url, { headers }, timeoutMs),
      id,
    );
  };
  /** @param {string} worker */
  const previous = async (worker) =>
    previousVersionOf(
      await answerOf(
        'Cloudflare',
        deploymentsUrl(worker),
        { headers },
        timeoutMs,
      ),
    );
  return { live, previous, restore };
};

const USAGE =
  'usage: node scripts/worker-deployments.mjs live <worker> | previous <worker> | restore <worker> <version>';

/**
 * The command line, or undefined when it is not one of the three forms.
 * @param {string[]} args
 * @returns {{ command: 'live' | 'previous', worker: string } | { command: 'restore', worker: string, version: string } | undefined}
 */
const parse = (args) => {
  const [command] = args;
  if ((command === 'live' || command === 'previous') && args.length === 2)
    return { command, worker: itemAt(args, 1) };
  if (command === 'restore' && args.length === 3)
    return { command, worker: itemAt(args, 1), version: itemAt(args, 2) };
  return undefined;
};

const main = async () => {
  const line = parse(argv.slice(2));
  if (line === undefined) {
    console.error(USAGE);
    process.exit(2);
  }
  const api = workersApi({
    base: endpoint('CLOUDFLARE_API_BASE', CLOUDFLARE_API),
    account: setting('CLOUDFLARE_ACCOUNT_ID', /^[0-9a-f]{32}$/),
    token: setting('CLOUDFLARE_API_TOKEN', /^\S+$/),
    timeoutMs: timeoutSetting('WORKERS_TIMEOUT_MS', 30_000),
  });
  try {
    if (line.command === 'restore') {
      await api.restore(line.worker, line.version);
      console.log(`${line.worker} serves ${line.version} again.`);
    } else if (line.command === 'live')
      console.log(await api.live(line.worker));
    else console.log(await api.previous(line.worker));
  } catch (error) {
    die(`${line.worker}: ${messageOf(error)}`);
  }
};

if (import.meta.main) await main();
