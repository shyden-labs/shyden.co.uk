import { isRecord } from './is-record.ts';

/**
 * The version a Cloudflare Worker serves, and whether a fall-back to an
 * earlier one took (#748, moved from Pages to Workers in #1419). Live is the
 * one version the Worker's newest deployment sends all traffic to: the first
 * entry of its deployment list, which Cloudflare documents as "the latest
 * deployment actively serving traffic".
 */

/** A Workers version id: a UUID. */
export const VERSION_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A Workers script name: lower-case letters, digits and hyphens. */
export const WORKER_NAME = /^[a-z0-9-]+$/;

/** What `live` answers for a Worker with no deployment yet: its first deploy. */
export const NO_DEPLOYMENT = 'none';

/**
 * The id of the version `answer` (the deployment list's API answer) serves,
 * or {@link NO_DEPLOYMENT}. Throws when the newest deployment splits traffic,
 * or names an id not shaped like one; the value itself is never echoed,
 * because it would reach a workflow log and a command line.
 */
export const liveVersionOf = (answer: unknown): string => {
  const result = isRecord(answer) ? answer.result : undefined;
  const list = isRecord(result) ? result.deployments : undefined;
  if (!Array.isArray(list))
    throw new Error('the answer is not a list of Worker deployments');
  if (list.length === 0) return NO_DEPLOYMENT;
  const newest: unknown = list[0];
  const versions = isRecord(newest) ? newest.versions : undefined;
  if (!Array.isArray(versions))
    throw new Error('the answer is not a list of Worker deployments');
  if (versions.length !== 1)
    throw new Error(
      `the live deployment splits traffic across ${versions.length} versions`,
    );
  const only: unknown = versions[0];
  const id = isRecord(only) ? only.version_id : undefined;
  if (typeof id !== 'string' || !VERSION_ID.test(id))
    throw new Error('the live version id is not a Workers version id');
  return id;
};

/** Throws unless `answer` shows the Worker serving version `id`. */
export const confirmServes = (answer: unknown, id: string): void => {
  const live = liveVersionOf(answer);
  if (live !== id) throw new Error(`the Worker serves ${live}, not ${id}`);
};
