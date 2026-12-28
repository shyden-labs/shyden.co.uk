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

/** The deployment list in `answer`, newest first. */
const deploymentsIn = (answer: unknown): unknown[] => {
  const result = isRecord(answer) ? answer.result : undefined;
  const list = isRecord(result) ? result.deployments : undefined;
  if (!Array.isArray(list))
    throw new Error('the answer is not a list of Worker deployments');
  return list;
};

/** The one version `deployment` sends all traffic to. */
const versionOf = (deployment: unknown, which: string): string => {
  const versions = isRecord(deployment) ? deployment.versions : undefined;
  if (!Array.isArray(versions))
    throw new Error('the answer is not a list of Worker deployments');
  if (versions.length !== 1)
    throw new Error(
      `the ${which} deployment splits traffic across ${versions.length} versions`,
    );
  const only: unknown = versions[0];
  const id = isRecord(only) ? only.version_id : undefined;
  if (typeof id !== 'string' || !VERSION_ID.test(id))
    throw new Error(`the ${which} version id is not a Workers version id`);
  return id;
};

/**
 * The id of the version `answer` (the deployment list's API answer) serves,
 * or {@link NO_DEPLOYMENT}. Throws when the newest deployment splits traffic,
 * or names an id not shaped like one; the value itself is never echoed,
 * because it would reach a workflow log and a command line.
 */
export const liveVersionOf = (answer: unknown): string => {
  const list = deploymentsIn(answer);
  if (list.length === 0) return NO_DEPLOYMENT;
  return versionOf(list[0], 'live');
};

/**
 * The version to roll back to when none is named (#406): the one deployed
 * just before the live version was FIRST deployed. A rollback is itself a
 * new deployment, so stepping back from the newest entry would land on the
 * bad build; stepping back from the live version's oldest entry does not.
 */
export const previousVersionOf = (answer: unknown): string => {
  const list = deploymentsIn(answer);
  if (list.length === 0)
    throw new Error('the Worker has no deployment to roll back from');
  const live = versionOf(list[0], 'live');
  // Only the live version's own entries are compared, by their one version;
  // an older split deployment is never read unless it is the one chosen.
  const firstLive = list.findLastIndex((deployment) => {
    const versions = isRecord(deployment) ? deployment.versions : undefined;
    return (
      Array.isArray(versions) &&
      versions.length === 1 &&
      isRecord(versions[0]) &&
      versions[0].version_id === live
    );
  });
  const before = list[firstLive + 1];
  if (before === undefined)
    throw new Error('no version was deployed before the live one');
  return versionOf(before, 'earlier');
};

/** Throws unless `answer` shows the Worker serving version `id`. */
export const confirmServes = (answer: unknown, id: string): void => {
  const live = liveVersionOf(answer);
  if (live !== id) throw new Error(`the Worker serves ${live}, not ${id}`);
};
