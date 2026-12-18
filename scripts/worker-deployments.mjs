#!/usr/bin/env node
/**
 * The version a Cloudflare Worker serves, and a fall-back to an earlier one
 * (#748, moved from Pages to Workers in #1419).
 *
 *   node scripts/worker-deployments.mjs live <worker>
 *     prints the live version id, or `none` for a Worker Cloudflare does not
 *     have yet (its first deploy): one read of its deployment list.
 *   node scripts/worker-deployments.mjs restore <worker> <version>
 *     deploys that version to 100% of traffic, then confirms it is live: one
 *     deployment and one read, no retry.
 *
 * Reads CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, as `cf deploy` does.
 */
import { answerOf } from './json-answer.mjs';
import { errorsIn } from '../src/lib/cloudflare-envelope.ts';
import { isRecord } from '../src/lib/is-record.ts';
import {
  NO_DEPLOYMENT,
  VERSION_ID,
  WORKER_NAME,
  confirmServes,
  liveVersionOf,
} from '../src/lib/worker-deployments.ts';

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
    let answer;
    try {
      answer = JSON.parse(await response.text());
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
  return { live, restore };
};
