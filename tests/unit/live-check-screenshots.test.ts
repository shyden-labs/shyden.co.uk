import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCleanYaml } from '../workflow-jobs';

/**
 * A live check that runs into its job's `timeout-minutes` ends cancelled, not
 * failed, so a screenshots step guarded by `failure()` alone is skipped just
 * when the evidence matters most: run 52136414540 (#1450) was cut off at its
 * 8-minute limit with 12 failed or timed-out tests and kept nothing (#1495).
 * GitHub's status check functions: `failure()` for a failed step, `cancelled()`
 * for a cancelled run, which a job's time limit is.
 */
type Step = { name?: string; if?: string };
const KEEP = "Keep the failing check's screenshots";

const keepSteps = (file: string): Step[] => {
  const root = parseCleanYaml(readFileSync(file, 'utf8'), file) as {
    jobs: Record<string, { steps?: Step[] }>;
  };
  return Object.values(root.jobs).flatMap((job) =>
    (job.steps ?? []).filter((step) => step.name === KEEP),
  );
};

describe('a live check cut off at its time limit keeps its screenshots (#1495)', () => {
  for (const workflow of ['deploy-dev', 'deploy-test', 'deploy-prod']) {
    it(`${workflow} keeps them when the check failed or was cut off`, () => {
      const steps = keepSteps(`.github/workflows/${workflow}.yml`);
      expect(steps.map((step) => step.if)).toEqual([
        'failure() || cancelled()',
      ]);
    });
  }
});
