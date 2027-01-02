import { describe, it, expect } from 'vitest';
import {
  ERROR_LINE_LIMIT,
  NOTICE_ASSIGNEE,
  NOTICE_AUTHOR,
  NOTICE_TITLE,
  PIPELINES,
  failureOf,
  failedNeeds,
  fallBackOf,
  lastErrorLine,
  noticeBody,
  openNoticeOf,
  reportNeeded,
} from '../../src/lib/deploy-failure';
import { searched } from '../source-files';

/**
 * A develop deploy that fails opens, or comments on, one issue (#725). The
 * pure half: which job and step failed, the log's last error line, the
 * notice's text, and which open issue already carries it.
 */

/** A job log line as the runner writes it: a timestamp, then the text. */
const stamped = (text: string) => `2026-10-12T07:43:10.1234567Z ${text}`;

/** The tail of run 38219259063's failed deploy step, as its log held it. */
const LOG_524 = [
  '##[group]Run npx wrangler pages deploy dist --project-name shyden-site-dev --branch main',
  '✨ Success! Uploaded 0 files (60 already uploaded) (0.41 sec)',
  'POST /accounts/***/pages/projects/shyden-site-dev/deployments -> 524',
  '✘ [ERROR] Received a malformed response from the API',
  '🪵  Logs were written to "/home/runner/.config/.wrangler/logs/wrangler.log"',
  '##[error]Process completed with exit code 1.',
  'Post job cleanup.',
]
  .map(stamped)
  .join('\n');

const job = (
  id: number,
  name: string,
  conclusion: string | null,
  steps: { name: string; conclusion: string | null }[],
) => ({ id, name, conclusion, steps });

describe('the constants are pinned to their literal values', () => {
  it('the notice goes to ShydenMcM, posted by the workflow token', () => {
    expect(NOTICE_ASSIGNEE).toBe('ShydenMcM');
    expect(NOTICE_AUTHOR).toBe('github-actions[bot]');
  });

  it('the notice is titled for what it means, and found again by that title', () => {
    expect(NOTICE_TITLE).toBe('The dev deploy failed: dev is behind develop');
  });

  it('an error line is cut at 300 characters', () => {
    expect(ERROR_LINE_LIMIT).toBe(300);
  });
});

describe('failedNeeds', () => {
  it('names each need whose result is failure, in the order the run lists them', () => {
    expect(
      failedNeeds({
        gate: { result: 'skipped', outputs: {} },
        test: { result: 'failure', outputs: {} },
        'deploy-dev': { result: 'skipped', outputs: {} },
        'verify-dev': { result: 'failure', outputs: {} },
      }),
    ).toEqual(['test', 'verify-dev']);
  });

  it('a run in which nothing failed names none', () => {
    const needs = {
      gate: { result: 'success', outputs: {} },
      test: { result: 'skipped', outputs: {} },
      'deploy-dev': { result: 'success', outputs: {} },
      'verify-dev': { result: 'success', outputs: {} },
    };
    expect(
      searched(failedNeeds(needs), {
        of: Object.keys(needs),
        what: 'needs of a run in which nothing failed',
      }),
    ).toEqual([]);
  });

  it('a cancelled need is not a failure to report', () => {
    const needs = { 'deploy-dev': { result: 'cancelled' } };
    expect(
      searched(failedNeeds(needs), {
        of: Object.keys(needs),
        what: 'needs of a run someone cancelled',
      }),
    ).toEqual([]);
  });

  it.each([
    ['dev', 'deploy-dev', 'verify-dev'],
    ['prod', 'deploy-prod', 'smoke-and-verify'],
  ])(
    'a %s check cancelled after its deploy succeeded is a failure: the site serves an unverified change (#1324)',
    (_, deploy, check) => {
      expect(
        failedNeeds({
          [deploy]: { result: 'success', outputs: {} },
          [check]: { result: 'cancelled', outputs: {} },
        }),
      ).toEqual([check]);
    },
  );

  it('a check cancelled with no successful deploy before it is still no failure', () => {
    const needs = {
      'deploy-dev': { result: 'skipped', outputs: {} },
      'verify-dev': { result: 'cancelled', outputs: {} },
    };
    expect(
      searched(failedNeeds(needs), {
        of: Object.keys(needs),
        what: 'needs of a run cancelled before it deployed',
      }),
    ).toEqual([]);
  });

  it('needs that are not an object throw, rather than read as nothing failed', () => {
    expect(() => failedNeeds([])).toThrow(
      'the needs are not an object of jobs',
    );
  });

  it('a need with no result throws, rather than read as not failed', () => {
    expect(() => failedNeeds({ gate: { outputs: {} } })).toThrow(
      "need 'gate' has no result",
    );
  });
});

describe('failureOf', () => {
  it('names the failed job, its failed step and the job id its log is read by', () => {
    const answer = {
      total_count: 3,
      jobs: [
        job(1, 'Gate — this tree already passed on its PR', 'success', [
          {
            name: 'Refuse unless the deployed tree is the tree that passed',
            conclusion: 'success',
          },
        ]),
        job(2, 'Deploy to Dev', 'failure', [
          { name: 'Build (dev)', conclusion: 'success' },
          {
            name: 'Deploy dist/ to Cloudflare Pages (dev project)',
            conclusion: 'failure',
          },
          { name: 'Post actions/checkout', conclusion: 'success' },
        ]),
        job(3, 'Report a failed deploy', null, []),
      ],
    };
    expect(failureOf(answer)).toEqual({
      jobId: 2,
      job: 'Deploy to Dev',
      step: 'Deploy dist/ to Cloudflare Pages (dev project)',
    });
  });

  it('with no failed job, names a cancelled one as cancelled or timed out, and the step it stopped in (#1324)', () => {
    const answer = {
      total_count: 3,
      jobs: [
        job(1, 'Deploy to Dev', 'success', [
          {
            name: 'Deploy dist/ to Cloudflare Pages (dev project)',
            conclusion: 'success',
          },
        ]),
        job(2, 'Verify dev + dev-verified', 'cancelled', [
          { name: 'npm ci --ignore-scripts', conclusion: 'success' },
          { name: 'Run the dev suite', conclusion: 'cancelled' },
          {
            name: 'Post dev-verified status on the deployed commit',
            conclusion: 'skipped',
          },
        ]),
        job(3, 'Report a failed deploy', null, []),
      ],
    };
    expect(failureOf(answer)).toEqual({
      jobId: 2,
      job: 'Verify dev + dev-verified (cancelled or timed out)',
      step: 'Run the dev suite',
    });
  });

  it('a failed job is named before a cancelled one', () => {
    const answer = {
      jobs: [
        job(1, 'Verify dev + dev-verified', 'cancelled', []),
        job(2, 'Deploy to Dev', 'failure', []),
      ],
    };
    expect(failureOf(answer)?.job).toBe('Deploy to Dev');
  });

  it('a failed job listing no failed step names the job, and no step', () => {
    const answer = {
      jobs: [job(7, 'Comprehensive web tests / checks', 'failure', [])],
    };
    expect(failureOf(answer)).toEqual({
      jobId: 7,
      job: 'Comprehensive web tests / checks',
      step: undefined,
    });
  });

  it('a run listing no failed or cancelled job answers undefined', () => {
    const answer = {
      jobs: [
        job(1, 'Deploy to Dev', 'success', []),
        job(2, 'Fall back to the deployment before this deploy', 'skipped', []),
      ],
    };
    expect(failureOf(answer)).toBeUndefined();
  });

  it('an answer holding no jobs list throws', () => {
    expect(() => failureOf({ message: 'Not Found' })).toThrow(
      "the run's jobs answer holds no list of jobs",
    );
  });

  it('a failed job without a whole-number id throws, since its log is read by it', () => {
    const answer = {
      jobs: [
        { id: '2', name: 'Deploy to Dev', conclusion: 'failure', steps: [] },
      ],
    };
    expect(() => failureOf(answer)).toThrow('the failed job has no numeric id');
  });
});

describe('lastErrorLine', () => {
  it("names the 524's own error, not the runner's exit line after it", () => {
    expect(lastErrorLine(LOG_524)).toBe(
      '✘ [ERROR] Received a malformed response from the API',
    );
  });

  it("falls back to the runner's exit line when no other line names an error", () => {
    const log = ['Run exit 1', '##[error]Process completed with exit code 1.']
      .map(stamped)
      .join('\n');
    expect(lastErrorLine(log)).toBe('Process completed with exit code 1.');
  });

  it("strips the runner's ##[error] prefix from an annotated line", () => {
    const log = [
      '##[error]Planted failure (#725): nothing was deployed',
      '##[error]Process completed with exit code 1.',
    ]
      .map(stamped)
      .join('\n');
    expect(lastErrorLine(log)).toBe(
      'Planted failure (#725): nothing was deployed',
    );
  });

  it("names a Playwright failure's own error, not its Error Context pointer (#1134)", () => {
    // The tail of run 42896191453's failed verify step, #748 AC5's planted
    // check, as its log held it.
    const log = [
      '  1) [chromium] › tests/dev/dev-sanity.spec.ts:379:1 › a planted failure proves the dev fall-back (#748 AC5) @deployed-only',
      '',
      '    Error: expect(locator).toHaveText(expected) failed',
      '',
      "    Locator:  locator('h1')",
      '    Expected: "#748 AC5: a planted failure"',
      '    Received: "Shyden makes small software, with care."',
      '        at /home/runner/work/shyden.co.uk/shyden.co.uk/tests/dev/dev-sanity.spec.ts:391:38',
      '',
      '    Error Context: test-results/dev-sanity-a-planted-failu-c2ff2--the-dev-fall-back-748-AC5--chromium/error-context.md',
      '',
      '  1 failed',
      '  42 passed (42.1s)',
      '##[error]Process completed with exit code 1.',
    ]
      .map(stamped)
      .join('\n');
    expect(lastErrorLine(log)).toBe(
      'Error: expect(locator).toHaveText(expected) failed',
    );
  });

  it('reads a CRLF log as a LF one', () => {
    expect(lastErrorLine(LOG_524.replaceAll('\n', '\r\n'))).toBe(
      '✘ [ERROR] Received a malformed response from the API',
    );
  });

  it('a log naming no error answers undefined', () => {
    expect(
      lastErrorLine(['Run true', 'done'].map(stamped).join('\n')),
    ).toBeUndefined();
  });

  it('a line longer than the limit is cut to it, with an ellipsis', () => {
    const long = `Error: ${'x'.repeat(400)}`;
    const line = lastErrorLine(stamped(long));
    expect(line).toBe(`${long.slice(0, 299)}…`);
    expect(line?.length).toBe(300);
  });
});

describe('noticeBody', () => {
  const RUN =
    'https://github.com/shyden-labs/shyden.co.uk/actions/runs/38219259063';
  const SHA = 'cedea2695eebcb93da9ec1c7277ff71b4363cb8f';

  it('names the run, the commit, the step and the error line', () => {
    expect(
      noticeBody({
        ref: 'develop',
        runUrl: RUN,
        sha: SHA,
        failure: {
          jobId: 2,
          job: 'Deploy to Dev',
          step: 'Deploy dist/ to Cloudflare Pages (dev project)',
        },
        errorLine: '✘ [ERROR] Received a malformed response from the API',
        unread: [],
      }),
    ).toBe(
      [
        'A deploy of `develop` to dev failed, so dev.shyden.co.uk is behind `develop`.',
        '',
        `- Run: ${RUN}`,
        `- Commit: \`${SHA}\``,
        '- Failed: Deploy to Dev › Deploy dist/ to Cloudflare Pages (dev project)',
        '- Last error line: `✘ [ERROR] Received a malformed response from the API`',
        '',
        "If the cause is outside our code, dispatch `deploy-dev.yml` on develop's head (CLAUDE.md, Releasing). This issue is retired by hand once a deploy of `develop` has passed its live check.",
      ].join('\n'),
    );
  });

  it('says what could not be read instead of leaving it out', () => {
    const body = noticeBody({
      ref: 'develop',
      runUrl: RUN,
      sha: SHA,
      failure: undefined,
      errorLine: undefined,
      unread: ["the run's jobs (GitHub answered HTTP 500)"],
    });
    expect(body.split('\n').slice(4, 7)).toEqual([
      '- Failed: not named by the run',
      '- Last error line: none read',
      "- Could not be read: the run's jobs (GitHub answered HTTP 500)",
    ]);
  });

  it('a job with no failed step is named alone', () => {
    const body = noticeBody({
      ref: 'develop',
      runUrl: RUN,
      sha: SHA,
      failure: {
        jobId: 7,
        job: 'Comprehensive web tests / checks',
        step: undefined,
      },
      errorLine: undefined,
      unread: [],
    });
    expect(body.split('\n')[4]).toBe(
      '- Failed: Comprehensive web tests / checks',
    );
  });

  it('a backtick in the error line cannot end its code span', () => {
    const body = noticeBody({
      ref: 'develop',
      runUrl: RUN,
      sha: SHA,
      failure: undefined,
      errorLine: 'Error: `wrangler` exited',
      unread: [],
    });
    expect(body.split('\n')[5]).toBe(
      "- Last error line: `Error: 'wrangler' exited`",
    );
  });
});

describe('openNoticeOf', () => {
  const TITLE = 'The dev deploy failed: dev is behind develop';
  const issue = (
    number: number,
    login: string,
    title: string,
    extra: Record<string, unknown> = {},
  ) => ({ number, state: 'open', user: { login }, title, ...extra });

  it("answers the bot's open issue carrying the notice's title", () => {
    expect(
      openNoticeOf([
        issue(360, 'github-actions[bot]', 'Translation reports are waiting'),
        issue(726, 'github-actions[bot]', TITLE),
      ]),
    ).toBe(726);
  });

  it("a stranger's issue carrying the title is not the notice", () => {
    expect(openNoticeOf([issue(727, 'someone-else', TITLE)])).toBeUndefined();
  });

  it('a pull request carrying the title is not the notice', () => {
    expect(
      openNoticeOf([
        issue(728, 'github-actions[bot]', TITLE, {
          pull_request: { url: 'x' },
        }),
      ]),
    ).toBeUndefined();
  });

  it("a title that only begins with the notice's is not the notice", () => {
    expect(
      openNoticeOf([issue(729, 'github-actions[bot]', `${TITLE} (again)`)]),
    ).toBeUndefined();
  });

  it('a closed issue is not the notice', () => {
    expect(
      openNoticeOf([
        issue(730, 'github-actions[bot]', TITLE, { state: 'closed' }),
      ]),
    ).toBeUndefined();
  });

  it('an answer that is not a list throws', () => {
    expect(() => openNoticeOf({ message: 'Bad credentials' })).toThrow(
      'the open issues are not a list',
    );
  });
});

/**
 * A production release that fails opens the same kind of notice (#748), at
 * once, and says what the fall-back will do or did: production serves the
 * deployment live before the release only after Shyden approves it in
 * `prod` (his ruling, 2026-10-14; one environment since #1420). Dev falls back without waiting.
 */
describe('a failed release says what its fall-back does (#748)', () => {
  const RUN =
    'https://github.com/shyden-labs/shyden.co.uk/actions/runs/40000000001';
  const SHA = 'a96ec1fd9f5353122314c9176e9da2aaa7e55465';
  const need = (result: string, outputs: Record<string, string> = {}) => ({
    result,
    outputs,
  });

  it.each([
    ['dev', 'develop'],
    ['dev', 'main'],
    ['prod', 'v0.1.0'],
    ['prod', 'v12.3.45'],
  ] as const)('a failed %s deploy of %s is told', (pipeline, ref) => {
    expect(PIPELINES[pipeline].refs.test(ref)).toBe(true);
  });

  it.each([
    ['dev', '1458-main-push-green'],
    ['dev', 'develop-two'],
    ['dev', 'v0.1.0'],
    ['prod', 'main'],
    ['prod', 'v0.1.0-rc.1'],
    ['prod', 'hotfix/v0.1.0'],
  ] as const)(
    'a failed %s deploy of %s is left to whoever started it',
    (pipeline, ref) => {
      expect(PIPELINES[pipeline].refs.test(ref)).toBe(false);
    },
  );

  it('a failed deploy of main to dev names main throughout', () => {
    const body = noticeBody({
      ref: 'main',
      runUrl: RUN,
      sha: SHA,
      failure: undefined,
      errorLine: undefined,
      unread: [],
    });
    expect(body.split('\n')[0]).toBe(
      'A deploy of `main` to dev failed, so dev.shyden.co.uk is behind `main`.',
    );
    expect(body).toContain("dispatch `deploy-dev.yml` on main's head");
    expect(body).not.toContain('develop');
  });

  it('names each pipeline by its jobs and its own notice title', () => {
    expect(PIPELINES.dev).toMatchObject({
      title: NOTICE_TITLE,
      deployJob: 'deploy-dev',
      checkJob: 'verify-dev',
    });
    expect(PIPELINES.prod).toMatchObject({
      title: 'A production release failed',
      deployJob: 'deploy-prod',
      checkJob: 'smoke-and-verify',
    });
  });

  it('a release that deployed and failed its check waits for the approved fall-back', () => {
    expect(
      fallBackOf(
        {
          'deploy-prod': need('success', { before: 'd-prev' }),
          'smoke-and-verify': need('failure'),
        },
        'prod',
      ),
    ).toEqual({ state: 'waiting', to: 'd-prev' });
  });

  it('a fall-back that succeeded restored the deployment recorded before the release', () => {
    expect(
      fallBackOf(
        {
          'deploy-prod': need('success', { before: 'd-prev' }),
          'smoke-and-verify': need('failure'),
          'fall-back': need('success'),
        },
        'prod',
      ),
    ).toEqual({ state: 'restored', to: 'd-prev' });
  });

  it('a fall-back refused at its approval, failed or cancelled left the release live', () => {
    for (const result of ['failure', 'cancelled'])
      expect(
        fallBackOf(
          {
            'deploy-prod': need('success', { before: 'd-prev' }),
            'smoke-and-verify': need('failure'),
            'fall-back': need(result),
          },
          'prod',
        ),
      ).toEqual({ state: 'failed', to: 'd-prev' });
  });

  it('nothing to fall back from when the deploy itself failed', () => {
    expect(
      fallBackOf(
        {
          'deploy-prod': need('failure'),
          'smoke-and-verify': need('skipped'),
        },
        'prod',
      ),
    ).toEqual({ state: 'none' });
  });

  it('nothing to fall back from when the check was cancelled, not failed', () => {
    expect(
      fallBackOf(
        {
          'deploy-prod': need('success', { before: 'd-prev' }),
          'smoke-and-verify': need('cancelled'),
        },
        'prod',
      ),
    ).toEqual({ state: 'none' });
  });

  it('reads the dev jobs for dev', () => {
    expect(
      fallBackOf(
        {
          'deploy-dev': need('success', { before: 'd-dev' }),
          'verify-dev': need('failure'),
          'fall-back': need('success'),
        },
        'dev',
      ),
    ).toEqual({ state: 'restored', to: 'd-dev' });
  });

  it('a report is needed when a job failed, or when a fall-back ran', () => {
    expect(reportNeeded({ a: need('failure') })).toBe(true);
    expect(
      reportNeeded({ a: need('success'), 'fall-back': need('success') }),
    ).toBe(true);
    expect(
      reportNeeded({ a: need('success'), 'fall-back': need('cancelled') }),
    ).toBe(true);
    expect(
      reportNeeded({ a: need('success'), 'fall-back': need('skipped') }),
    ).toBe(false);
    expect(reportNeeded({ a: need('success') })).toBe(false);
  });

  const failure = {
    jobId: 9,
    job: 'Post-prod smoke + prod-verified',
    step: 'Smoke and verify the live prod site',
  };

  it('a waiting fall-back names what it restores and where to approve it', () => {
    expect(
      noticeBody({
        ref: 'v1.4.0',
        runUrl: RUN,
        sha: SHA,
        failure,
        errorLine: 'Error: 1 failed',
        unread: [],
        pipeline: 'prod',
        fallBack: { state: 'waiting', to: 'd-prev' },
      }),
    ).toBe(
      [
        'The production release `v1.4.0` failed.',
        '',
        `- Run: ${RUN}`,
        `- Commit: \`${SHA}\``,
        '- Failed: Post-prod smoke + prod-verified › Smoke and verify the live prod site',
        '- Last error line: `Error: 1 failed`',
        `- Fall-back: waiting for approval in \`prod\`. Approving it makes production serve deployment \`d-prev\` again, the one live before this release: ${RUN}`,
        '',
        'A check can fail for a reason that is not the release: read the error first. Then fix forward and release again. This issue is retired by hand once production serves a release that passed its live check.',
      ].join('\n'),
    );
  });

  it('a done fall-back says the release and the live site now differ', () => {
    const body = noticeBody({
      ref: 'v1.4.0',
      runUrl: RUN,
      sha: SHA,
      failure,
      errorLine: undefined,
      unread: [],
      pipeline: 'prod',
      fallBack: { state: 'restored', to: 'd-prev' },
    });
    expect(body.split('\n')[6]).toBe(
      `- Fall-back: done. Production serves deployment \`d-prev\` again, the one live before this release, so \`v1.4.0\` (commit \`${SHA}\`) and the live site now differ.`,
    );
  });

  it('a failed fall-back says the failing release is still live', () => {
    const body = noticeBody({
      ref: 'v1.4.0',
      runUrl: RUN,
      sha: SHA,
      failure,
      errorLine: undefined,
      unread: [],
      pipeline: 'prod',
      fallBack: { state: 'failed', to: 'd-prev' },
    });
    expect(body.split('\n')[6]).toBe(
      '- Fall-back: refused or failed, so production still serves the failing release.',
    );
  });

  it('a fall-back with no recorded deployment says so', () => {
    const body = noticeBody({
      ref: 'develop',
      runUrl: RUN,
      sha: SHA,
      failure,
      errorLine: undefined,
      unread: [],
      pipeline: 'dev',
      fallBack: { state: 'restored', to: undefined },
    });
    expect(body.split('\n')[6]).toBe(
      `- Fall-back: done. Dev serves deployment (id not recorded) again, the one live before this deploy, so \`develop\` (commit \`${SHA}\`) and dev now differ.`,
    );
  });

  it('a dev notice with no fall-back reads as it always has', () => {
    const body = noticeBody({
      ref: 'develop',
      runUrl: RUN,
      sha: SHA,
      failure,
      errorLine: undefined,
      unread: [],
    });
    expect(body.split('\n')[0]).toBe(
      'A deploy of `develop` to dev failed, so dev.shyden.co.uk is behind `develop`.',
    );
    expect(body).not.toContain('Fall-back');
  });
});
