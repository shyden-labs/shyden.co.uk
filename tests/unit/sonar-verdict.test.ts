import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  main,
  parseReportTask,
  verdict,
} from '../../scripts/sonar-verdict.mjs';

/**
 * SonarCloud's quality gate, read for the analysis this run's scan made
 * (issue shyden-labs/repo-template#27; Shyden's ruling of 2026-10-18: a scan that does not run fails, and
 * the results are checked, failing the workflow when the gate fails). Green only on OK;
 * every other answer, and every answer that cannot be read, fails by name.
 * HTTP and the wait are stood in: nothing reaches the network.
 */

vi.mock('node:timers/promises', () => ({
  setTimeout: vi.fn(() => Promise.resolve()),
}));
const waited = vi.mocked(sleep);

const REPORT = [
  'projectKey=shyden-labs_app',
  'serverUrl=https://sonarcloud.io',
  'dashboardUrl=https://sonarcloud.io/dashboard?id=x&pullRequest=7',
  'ceTaskId=AX1',
].join('\n');

describe('parseReportTask', () => {
  it("reads the scan's project, task id, server and dashboard", () => {
    expect(parseReportTask(REPORT)).toEqual({
      projectKey: 'shyden-labs_app',
      serverUrl: 'https://sonarcloud.io',
      ceTaskId: 'AX1',
      dashboardUrl: 'https://sonarcloud.io/dashboard?id=x&pullRequest=7',
    });
  });

  it.each([['projectKey'], ['ceTaskId'], ['serverUrl'], ['dashboardUrl']])(
    'refuses a report with no %s',
    (key) => {
      const text = REPORT.split('\n')
        .filter((l) => !l.startsWith(`${key}=`))
        .join('\n');
      expect(() => parseReportTask(text)).toThrow(
        `sonar-verdict: the scan's report-task.txt has no ${key}; the scan did not finish`,
      );
    },
  );
});

describe('the server the token is sent to', () => {
  it.each([
    ['https://evil.example'],
    ['http://sonarcloud.io'],
    ['https://sonarcloud.io.evil.example'],
    ['https://sonarcloud.io/'],
  ])('refuses %s, which is not https://sonarcloud.io exactly', (url) => {
    const text = REPORT.replace(
      'serverUrl=https://sonarcloud.io',
      `serverUrl=${url}`,
    );
    expect(() => parseReportTask(text)).toThrow(
      `sonar-verdict: the scan's report-task.txt names the server ${url}, not https://sonarcloud.io; the token is sent nowhere else`,
    );
  });
});

describe('verdict', () => {
  it('passes OK', () => {
    expect(verdict({ status: 'OK', conditions: [] })).toEqual({
      ok: true,
      lines: ['quality gate: OK'],
    });
  });

  it('fails ERROR, naming each failed condition with its value and threshold', () => {
    expect(
      verdict({
        status: 'ERROR',
        conditions: [
          {
            status: 'ERROR',
            metricKey: 'new_coverage',
            comparator: 'LT',
            errorThreshold: '85',
            actualValue: '82.5',
          },
          {
            status: 'OK',
            metricKey: 'new_bugs',
            comparator: 'GT',
            errorThreshold: '0',
            actualValue: '0',
          },
          {
            status: 'ERROR',
            metricKey: 'new_violations',
            comparator: 'GT',
            actualValue: '3',
          },
        ],
      }),
    ).toEqual({
      ok: false,
      lines: [
        'quality gate: ERROR',
        'new_coverage is 82.5, which fails LT 85',
        'new_violations is 3, which fails GT (no threshold given)',
      ],
    });
  });

  it('fails ERROR even when no condition is listed', () => {
    expect(verdict({ status: 'ERROR' })).toEqual({
      ok: false,
      lines: ['quality gate: ERROR'],
    });
  });

  it.each([['WARN'], ['NONE'], [undefined]])(
    'fails the status %s, which is not a pass',
    (status) => {
      expect(
        verdict(
          status === undefined
            ? { conditions: [] }
            : { status, conditions: [] },
        ),
      ).toEqual({
        ok: false,
        lines: [`quality gate: ${String(status)}, not OK`],
      });
    },
  );
});

describe('main', () => {
  let dir: string;
  let out: string[];
  let err: string[];
  let fetched: string[];
  beforeEach(() => {
    waited.mockClear();
    dir = mkdtempSync(join(tmpdir(), 'sonar-verdict-'));
    writeFileSync(join(dir, 'report-task.txt'), REPORT);
    out = [];
    err = [];
    fetched = [];
    vi.spyOn(process.stdout, 'write').mockImplementation(
      (t) => (out.push(String(t)), true),
    );
    vi.spyOn(process.stderr, 'write').mockImplementation(
      (t) => (err.push(String(t)), true),
    );
    // Every variable the reader reads is set here: CI sets GITHUB_STEP_SUMMARY in every job,
    // and a test that inherits it judges (and writes to) the runner's own summary.
    vi.stubEnv('SONAR_TOKEN', 'tok');
    vi.stubEnv('SONAR_PULL_REQUEST', '7');
    vi.stubEnv('SONAR_CEILING_SECONDS', '');
    vi.stubEnv('GITHUB_STEP_SUMMARY', '');
    vi.stubEnv('SONAR_BRANCH', '');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    rmSync(dir, { recursive: true, force: true });
  });

  /** Answers each GET in turn with the given status and JSON body, recording the URL and the token sent. */
  const answer = (...replies: [number, unknown][]) => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: { headers: { Authorization: string } }) => {
        fetched.push(`${url} ${init.headers.Authorization}`);
        const [status, body] = replies.shift() as [number, unknown];
        return Promise.resolve({
          ok: status === 200,
          status,
          json: () => Promise.resolve(body),
        });
      }),
    );
  };
  const task = (status: string, over: object = {}) =>
    [
      200,
      {
        task: {
          id: 'AX1',
          status,
          analysisId: 'AN1',
          pullRequest: '7',
          ...over,
        },
      },
    ] as [number, unknown];
  const gate = (status: string, conditions: object[] = []) =>
    [200, { projectStatus: { status, conditions } }] as [number, unknown];
  const run = () => main([join(dir, 'report-task.txt')]);

  it.each([[[]], [['a', 'b']]])('refuses the arguments %j', async (args) => {
    await expect(main(args)).rejects.toThrow(
      'usage: node scripts/sonar-verdict.mjs <.scannerwork/report-task.txt>',
    );
  });

  it('fails, naming the key and where it is set, when the token is missing', async () => {
    vi.stubEnv('SONAR_TOKEN', '');
    await expect(run()).rejects.toThrow(
      'sonar-verdict: SONAR_TOKEN is empty; set it as an Actions secret, and as a Dependabot secret for Dependabot pull requests (shyden-labs/repo-template docs/sonarcloud.md)',
    );
  });

  it("reads this scan's task, then the gate of the analysis it made, and passes OK", async () => {
    answer(task('SUCCESS'), gate('OK'));
    expect(await run()).toBe(0);
    expect(fetched).toEqual([
      'https://sonarcloud.io/api/ce/task?id=AX1 Bearer tok',
      'https://sonarcloud.io/api/qualitygates/project_status?analysisId=AN1 Bearer tok',
    ]);
    expect(out).toEqual([
      'sonar-verdict: quality gate: OK\n',
      'sonar-verdict: https://sonarcloud.io/dashboard?id=x&pullRequest=7\n',
    ]);
  });

  it('fails closed, saying the scan did not run, when it wrote no report', async () => {
    await expect(main([join(dir, 'missing.txt')])).rejects.toThrow(
      `sonar-verdict: no report-task.txt at ${join(dir, 'missing.txt')}: the scan did not run`,
    );
  });

  it("writes the verdict and the link to the job's summary", async () => {
    vi.stubEnv('GITHUB_STEP_SUMMARY', join(dir, 'summary.md'));
    answer(task('SUCCESS'), gate('OK'));
    await run();
    expect(readFileSync(join(dir, 'summary.md'), 'utf8')).toBe(
      '### SonarCloud\n\nThe scan ran. quality gate: OK\n\nhttps://sonarcloud.io/dashboard?id=x&pullRequest=7\n',
    );
  });

  it("writes why there is no verdict to the job's summary, then fails", async () => {
    vi.stubEnv('GITHUB_STEP_SUMMARY', join(dir, 'summary.md'));
    answer(task('FAILED', { errorMessage: 'boom' }));
    await expect(run()).rejects.toThrow('ended FAILED');
    expect(readFileSync(join(dir, 'summary.md'), 'utf8')).toBe(
      '### SonarCloud\n\nNo verdict: sonar-verdict: task AX1 ended FAILED (boom); no verdict to read\n',
    );
  });

  it('waits for a pending task within the ceiling, five seconds at a time', async () => {
    answer(task('PENDING'), task('IN_PROGRESS'), task('SUCCESS'), gate('OK'));
    expect(await run()).toBe(0);
    expect(waited.mock.calls).toEqual([[5000], [5000]]);
  });

  it('fails closed, naming the status, when the task is still pending at the ceiling', async () => {
    vi.stubEnv('SONAR_CEILING_SECONDS', '10');
    answer(task('PENDING'), task('PENDING'), task('PENDING'));
    await expect(run()).rejects.toThrow(
      'sonar-verdict: task AX1 is still PENDING after 10 s; no verdict to read',
    );
  });

  it('fails ERROR, naming each failed condition', async () => {
    answer(
      task('SUCCESS'),
      gate('ERROR', [
        {
          status: 'ERROR',
          metricKey: 'new_coverage',
          comparator: 'LT',
          errorThreshold: '85',
          actualValue: '82.5',
        },
      ]),
    );
    expect(await run()).toBe(1);
    expect(err).toEqual([
      'sonar-verdict: quality gate: ERROR\n',
      'sonar-verdict: new_coverage is 82.5, which fails LT 85\n',
    ]);
  });

  it('fails closed on a task that failed or was cancelled', async () => {
    answer(task('FAILED', { errorMessage: 'Fail to extract report' }));
    await expect(run()).rejects.toThrow(
      'sonar-verdict: task AX1 ended FAILED (Fail to extract report); no verdict to read',
    );
  });

  it('fails closed on a task cancelled with no message', async () => {
    answer(task('CANCELED'));
    await expect(run()).rejects.toThrow(
      'sonar-verdict: task AX1 ended CANCELED; no verdict to read',
    );
  });

  it('fails closed on a task with no analysis', async () => {
    answer(task('SUCCESS', { analysisId: undefined }));
    await expect(run()).rejects.toThrow(
      'sonar-verdict: task AX1 made no analysis; no verdict to read',
    );
  });

  it("fails closed on a task for another pull request's analysis", async () => {
    answer(task('SUCCESS', { pullRequest: '6' }));
    await expect(run()).rejects.toThrow(
      'sonar-verdict: task AX1 analysed pull request 6, not 7: a verdict for another commit',
    );
  });

  it('accepts a task that names no pull request when none is expected', async () => {
    vi.stubEnv('SONAR_PULL_REQUEST', '');
    answer(task('SUCCESS', { pullRequest: undefined }), gate('OK'));
    expect(await run()).toBe(0);
  });

  it.each([
    [
      'the task',
      [[401, {}]],
      'sonar-verdict: GET https://sonarcloud.io/api/ce/task?id=AX1 answered 401; no verdict to read',
    ],
    [
      'the gate',
      [task('SUCCESS'), [404, {}]],
      'sonar-verdict: GET https://sonarcloud.io/api/qualitygates/project_status?analysisId=AN1 answered 404; no verdict to read',
    ],
  ])(
    'fails closed on an API error reading %s',
    async (_what, replies, message) => {
      answer(...(replies as [number, unknown][]));
      await expect(run()).rejects.toThrow(message);
    },
  );

  // A push to develop scans the branch so its dashboard stays current (#1281).
  // develop's own scan has no gate (NONE, #1221): the pull request's scan is
  // the gate, so a branch scan proves only that its analysis was recorded.
  describe('a branch scan proves its analysis was recorded, and reads no gate', () => {
    beforeEach(() => {
      vi.stubEnv('SONAR_PULL_REQUEST', '');
      vi.stubEnv('SONAR_BRANCH', 'develop');
    });

    const SHA = 'c0ffee0000000000000000000000000000000001';
    const ANALYSES =
      'https://sonarcloud.io/api/project_analyses/search?project=shyden-labs_app&branch=develop&ps=1 Bearer tok';
    const newest = (revision?: string) =>
      [
        200,
        { analyses: revision === undefined ? [] : [{ key: 'K1', revision }] },
      ] as [number, unknown];
    beforeEach(() => vi.stubEnv('GITHUB_SHA', SHA));

    it('passes once the newest analysis of that branch is this commit, reading no gate', async () => {
      answer(
        task('PENDING', { pullRequest: undefined }),
        task('SUCCESS', { pullRequest: undefined }),
        newest(SHA),
      );
      expect(await run()).toBe(0);
      expect(fetched).toEqual([
        'https://sonarcloud.io/api/ce/task?id=AX1 Bearer tok',
        'https://sonarcloud.io/api/ce/task?id=AX1 Bearer tok',
        ANALYSES,
      ]);
      expect(out).toEqual([
        `sonar-verdict: develop's newest analysis is ${SHA}; a branch scan has no gate, its pull request’s scan is the gate (#851)\n`,
        'sonar-verdict: https://sonarcloud.io/dashboard?id=x&pullRequest=7\n',
      ]);
    });

    it('fails closed when the newest analysis of that branch is another commit', async () => {
      answer(task('SUCCESS', { pullRequest: undefined }), newest('91c1905e'));
      await expect(run()).rejects.toThrow(
        `sonar-verdict: develop's newest analysis is of 91c1905e, not ${SHA}: this push’s analysis was not recorded`,
      );
    });

    it('fails closed when that branch has no analysis', async () => {
      answer(task('SUCCESS', { pullRequest: undefined }), newest());
      await expect(run()).rejects.toThrow(
        `sonar-verdict: develop's newest analysis is of none, not ${SHA}: this push’s analysis was not recorded`,
      );
    });

    it('fails closed on a task that failed, as a pull request scan does', async () => {
      answer(task('FAILED', { errorMessage: 'boom' }));
      await expect(run()).rejects.toThrow(
        'sonar-verdict: task AX1 ended FAILED (boom); no verdict to read',
      );
    });
  });

  // SonarCloud's free plan answers 403 to any read of a branch other than the
  // main branch or a pull request ("Organization is not allowed to access data
  // from non main branches", run 44103680992). A dev deploy dispatched from a
  // feature branch therefore reuses the verdict its pull request's own
  // `sonarcloud` check gave this exact commit (Shyden's ruling, 2026-11-17).
  describe('a dispatched feature branch reuses its pull request’s scan of this commit', () => {
    const CHECKS =
      'https://api.github.com/repos/shyden-labs/shyden.co.uk/commits/abc123/check-runs?check_name=sonarcloud&filter=all&per_page=100 Bearer gh';
    beforeEach(() => {
      vi.stubEnv('SONAR_REUSE_PULL_REQUEST_SCAN', 'true');
      vi.stubEnv('SONAR_PULL_REQUEST', '');
      // A feature branch, whatever branch the suite itself runs on: on a CI
      // run of develop, GITHUB_REF_NAME is develop, which takes the landing
      // pull request path instead (#1221, dispatch run 44483162617).
      vi.stubEnv('GITHUB_REF_NAME', '1221-a-feature-branch');
      vi.stubEnv('GITHUB_TOKEN', 'gh');
      vi.stubEnv('GITHUB_REPOSITORY', 'shyden-labs/shyden.co.uk');
      vi.stubEnv('GITHUB_SHA', 'abc123');
      vi.stubEnv('GITHUB_API_URL', '');
    });
    const checks = (
      ...runs: { conclusion: string | null; completed_at: string | null }[]
    ) =>
      [
        200,
        {
          check_runs: runs,
        },
      ] as [number, unknown];

    it('passes when the latest pull request scan of this commit succeeded, and sends the SonarCloud token nowhere', async () => {
      answer(
        // Newest first, as the API may list them: the latest decides, not the last listed.
        checks(
          { conclusion: 'success', completed_at: '2026-11-17T11:00:00Z' },
          { conclusion: 'failure', completed_at: '2026-11-17T10:00:00Z' },
        ),
      );
      expect(await run()).toBe(0);
      expect(fetched).toEqual([CHECKS]);
      expect(out).toEqual([
        'sonar-verdict: quality gate: OK on this commit’s pull request scan (abc123)\n',
        'sonar-verdict: https://sonarcloud.io/dashboard?id=x&pullRequest=7\n',
      ]);
    });

    it('fails when the latest pull request scan of this commit did not succeed, naming its conclusion', async () => {
      answer(
        checks(
          { conclusion: 'success', completed_at: '2026-11-17T10:00:00Z' },
          { conclusion: 'failure', completed_at: '2026-11-17T11:00:00Z' },
        ),
      );
      expect(await run()).toBe(1);
      expect(err).toEqual([
        'sonar-verdict: quality gate: this commit’s pull request scan (abc123) concluded failure, not success\n',
      ]);
    });

    it.each([
      ['no pull request scan at all', []],
      ['only a scan still running', [{ conclusion: null, completed_at: null }]],
    ])(
      'fails closed with %s, saying a pull request must scan it first',
      async (_what, runs) => {
        answer(checks(...runs));
        await expect(run()).rejects.toThrow(
          'sonar-verdict: no finished `sonarcloud` check on abc123; SonarCloud’s free plan reads only develop and pull requests, so open a pull request for this branch and let its CI finish before dispatching a dev deploy',
        );
      },
    );

    it('fails closed on an API error reading the checks', async () => {
      answer([403, {}]);
      await expect(run()).rejects.toThrow(
        `sonar-verdict: GET ${String(CHECKS.split(' ')[0])} answered 403; no verdict to read`,
      );
    });

    it('fails closed, naming it, when the GitHub token is missing', async () => {
      vi.stubEnv('GITHUB_TOKEN', '');
      await expect(run()).rejects.toThrow(
        'sonar-verdict: GITHUB_TOKEN is empty; the job must pass github.token to read this commit’s checks',
      );
    });

    // A develop commit is the squash of the pull request that landed it, so
    // it has no scan of its own to reuse: the landing pull request's head
    // does (Shyden's ruling, 2026-11-19, #1221).
    describe('a dispatch on develop reuses the scan of the pull request that landed the commit', () => {
      const API = 'https://api.github.com/repos/shyden-labs/shyden.co.uk';
      beforeEach(() => vi.stubEnv('GITHUB_REF_NAME', 'develop'));
      const squash = [200, { parents: [{ sha: 'p1' }] }] as [number, unknown];
      const landedBy = (headSha: string) =>
        [
          200,
          [
            {
              number: 9,
              merged_at: '2026-11-19T00:00:00Z',
              merge_commit_sha: 'abc123',
              head: { sha: headSha },
              base: { ref: 'develop' },
            },
          ],
        ] as [number, unknown];

      it('passes on the landing pull request head’s successful scan', async () => {
        answer(
          squash,
          landedBy('def456'),
          checks({
            conclusion: 'success',
            completed_at: '2026-11-19T00:00:00Z',
          }),
        );
        expect(await run()).toBe(0);
        expect(fetched).toEqual([
          `${API}/commits/abc123 Bearer gh`,
          `${API}/commits/abc123/pulls?per_page=100 Bearer gh`,
          `${API}/commits/def456/check-runs?check_name=sonarcloud&filter=all&per_page=100 Bearer gh`,
        ]);
        expect(out[0]).toBe(
          'sonar-verdict: quality gate: OK on squash abc123 of pull request #9: its head’s pull request scan (def456)\n',
        );
      });

      it('fails when the landing pull request head’s scan did not succeed', async () => {
        answer(
          squash,
          landedBy('def456'),
          checks({
            conclusion: 'failure',
            completed_at: '2026-11-19T00:00:00Z',
          }),
        );
        expect(await run()).toBe(1);
        expect(err).toEqual([
          'sonar-verdict: quality gate: squash abc123 of pull request #9: its head’s pull request scan (def456) concluded failure, not success\n',
        ]);
      });

      it('fails closed on a commit no pull request landed, naming why', async () => {
        answer(squash, [200, []]);
        await expect(run()).rejects.toThrow(
          'sonar-verdict: abc123 has one parent and no merged pull request into develop landed it as its merge commit',
        );
      });
    });

    it('scans as before when the flag is anything but true', async () => {
      vi.stubEnv('SONAR_REUSE_PULL_REQUEST_SCAN', 'false');
      answer(task('SUCCESS', { pullRequest: undefined }), gate('OK'));
      expect(await run()).toBe(0);
      expect(fetched[0]).toBe(
        'https://sonarcloud.io/api/ce/task?id=AX1 Bearer tok',
      );
    });
  });
});
