import { present } from '../../src/lib/present';
import { itemAt } from '../../src/lib/item-at.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { withoutCommentLines } from '../unit/source-text';
import { nonEmpty, searched } from '../source-files';
import {
  checkoutSteps,
  inheritedPermissionsFindings,
  parseCleanYaml,
  workflowJobs,
  workflowLevelWrites,
  type DeclaredPermissions,
  type WorkflowJob,
} from '../workflow-jobs';
import { REQUIRED_CHECKS } from '../../scripts/deploy-gate.mjs';
import { ENGINES } from '../engines';
import { BUILT_SITE } from '../built-site';

const WORKFLOWS = '.github/workflows';
const loadParser = async () => {
  const [{ parseFile }, { declarationsIn }] = await Promise.all([
    import('../unit/ast'),
    import('../playwright-declarations'),
  ]);
  return { parseFile, declarationsIn };
};
const workflow = (name: string) => readFileSync(join(WORKFLOWS, name), 'utf8');

/**
 * The plain `test(...)` declarations `spec` makes, read by the parser. A test
 * commented out, or spelled inside a string, is not one: counting `test(` in
 * the raw text counted both (#218).
 */
const plainTestsIn = async (spec: string) => {
  const { parseFile, declarationsIn } = await loadParser();
  return declarationsIn(parseFile(spec)).filter(
    ({ kind, modifier }) => kind === 'test' && modifier === '',
  );
};

/**
 * A workflow's text with its COMMENT LINES REMOVED.
 *
 * Every check below asks whether the pipeline DOES something. A `#` line
 * saying it does is prose, and prose is exactly what these files are full
 * of. Found by mutation: the first version of the dev-sanity check searched
 * raw text, and pointing the run step at a different config left it green --
 * because this file's own comment explaining the fix still contained the
 * filename it was looking for.
 */
const runnableText = (text: string) => withoutCommentLines(text);

const workflowSteps = (name: string) => runnableText(workflow(name));

/**
 * The workflow filenames, proved non-empty (#84).
 *
 * Three guards in this file assert ABSENCE over this list -- `release.yml`
 * is gone, no dangling workflow reference, no default-config bypass -- and
 * one empty read satisfies all three at once.
 */
const workflowFileNames = (): string[] =>
  nonEmpty(readdirSync(WORKFLOWS), `workflow files in ${WORKFLOWS}`);

const isYaml = (file: string): boolean =>
  file.endsWith('.yml') || file.endsWith('.yaml');

const workflowYamlNames = (): string[] => workflowFileNames().filter(isYaml);

const allWorkflows = () =>
  workflowYamlNames().map((f) => ({
    name: f,
    text: runnableText(workflow(f)),
  }));

/**
 * The one environment that holds a production credential (#1420): a live web
 * app has `dev`, `test` and `prod` only (repo-template's CI and environments
 * design, Shyden 2026-12-07), and a rollback is a production deploy, in `prod`.
 */
const PROD_ENVIRONMENTS: readonly string[] = ['prod'];

/** The events that start a workflow, read parsed: `on:` as a string, a list or a map. */
const workflowTriggers = (file: string): string[] => {
  const parsed = parseCleanYaml(workflow(file), file) as Record<
    string,
    unknown
  >;
  const on = parsed.on ?? parsed['true'];
  if (typeof on === 'string') return [on];
  if (Array.isArray(on)) return on.map(String);
  return Object.keys(on ?? {});
};

/** One job of a workflow, parsed, naming itself in the failure when missing. */
const jobNamed = (file: string, id: string): WorkflowJob => {
  const job = present(
    workflowJobs(workflow(file), file).find((each) => each.id === id),
    'job',
  );
  expect(job, `${file} defines no job '${id}'`).toBeDefined();
  return job;
};

/** Every workflow's jobs, parsed, beside the file they came from. */
const workflowGraphs = () =>
  workflowYamlNames().map((name) => ({
    name,
    jobs: workflowJobs(workflow(name), name),
  }));

// The two constructs that change what prod serves: a `cf deploy` in the
// production mode, and a fall-back of the prod Worker to an earlier version
// (#1419). The Worker name must END at `shyden-site`, so `shyden-site-dev`
// is not prod.
const cfDeploys = (mode: string) => (scripts: string) =>
  new RegExp(`\\bcf deploy\\b[^\\n]*--mode[= ]+${mode}(?![\\w.-])`).test(
    scripts,
  );
const fallsBack = (worker: string) => (scripts: string) =>
  new RegExp(
    `node scripts/worker-deployments\\.mjs restore ${worker}(?![\\w.-])`,
  ).test(scripts);
const deploysProd = cfDeploys('production');
const rollsProdBack = fallsBack('shyden-site');
// Reading the production reports count (#349): the script's count mode, with
// no argument, as a whole command line. A shell comment naming it is not a
// reader, and neither is `report-failure`, which never reads Cloudflare.
const countsWaitingReports = (scripts: string) =>
  /^[ \t]*node scripts\/waiting-reports\.mjs[ \t]*$/m.test(scripts);
/** The two secrets `reports-count` holds, sorted as `WorkflowJob.secrets` is. */
const REPORTS_COUNT_SECRETS = [
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_D1_READ_TOKEN',
];
// Reading the Access service tokens' expiry (#796): the script's check mode,
// with no argument, as a whole command line, read as the count's is.
const watchesAccessTokens = (scripts: string) =>
  /^[ \t]*node scripts\/access-expiry\.mjs[ \t]*$/m.test(scripts);
/** The two secrets `access-expiry` holds, sorted as `WorkflowJob.secrets` is. */
const ACCESS_EXPIRY_SECRETS = [
  'CLOUDFLARE_ACCESS_READ_TOKEN',
  'CLOUDFLARE_ACCOUNT_ID',
];

/** The job block owning `needle`, from a workflow's comment-stripped text. */
const jobBlockRunning = (yaml: string, needle: string): string => {
  const stripped = withoutCommentLines(yaml);
  const lines = stripped.split('\n');
  const starts = lines
    .map((line, i) => ({ line, i }))
    .filter(({ line }) => /^ {2}[A-Za-z][\w-]*:\s*$/.test(line))
    .map(({ i }) => i);
  const blocks = starts.map((start, n) =>
    lines.slice(start, starts[n + 1] ?? lines.length).join('\n'),
  );
  const owning = blocks.filter((block) => block.includes(needle));
  expect(
    searched(owning, { of: blocks, what: 'job blocks in the workflow' }),
  ).toHaveLength(1);
  return itemAt(owning, 0);
};

describe('the deploy pipeline runs what it claims to', () => {
  it('some workflow actually runs the dev sanity suite', () => {
    const runners = allWorkflows().filter((w) =>
      w.text.includes('--config=playwright.dev.config.ts'),
    );
    expect(
      runners.map((w) => w.name),
      'playwright.dev.config.ts is referenced by no workflow — the dev site is deployed and never verified, which is exactly the gap this file was written for',
    ).not.toEqual([]);
  });

  it('the dev sanity suite exists and is more than a stub', async () => {
    // A guard that only checked the workflow REFERENCES the config would pass
    // against an emptied suite.
    expect(
      (await plainTestsIn('tests/dev/dev-sanity.spec.ts')).length,
    ).toBeGreaterThan(0);
  });

  it('the dev deploy is gated on a gate that SUCCEEDED, never on one that skipped', () => {
    const deploy = jobNamed('deploy-dev.yml', 'deploy-dev');
    expect(deploy.needs).toEqual(['gate', 'test']);

    // Exactly one of the two gates runs per event, so the other is ALWAYS
    // skipped. `!failure() && !cancelled()` alone is therefore satisfied by a
    // run where BOTH skipped — absent evidence reading as a pass, which is the
    // shape of every defect this file exists for (#146, #157). One of them has
    // to have actually succeeded. Pinned EXACTLY on deploy-dev's OWN parsed
    // condition: the whole-file substring match this replaced was satisfied by
    // any job's, and a substring would still accept `always() || …`.
    expect(deploy.condition).toBe(
      "!failure() && !cancelled() && (needs.gate.result == 'success' || needs.test.result == 'success')",
    );
  });

  it('verifies a deploy that succeeded although a gate upstream of it skipped (#157)', () => {
    // Shipped with no condition, this job inherited an implicit `success()`
    // that the runner judges over EVERY upstream job. One gate skips on every
    // event by design, so it skipped on every run: 866bc23 deployed and was
    // never verified (run 34742940098). Pinned exactly: the rule below accepts
    // any condition of the right shape, and this is the one the runner was
    // measured running after a skipped gate (run 34743720266).
    const verify = jobNamed('deploy-dev.yml', 'verify-dev');
    // `image` is the Playwright image it runs in (#444), not a gate.
    expect(verify.needs).toEqual(['deploy-dev', 'image']);
    expect(verify.condition).toBe(
      "!cancelled() && needs.deploy-dev.result == 'success'",
    );
  });

  it('the push path proves the tree instead of re-running the suite', () => {
    const dev = workflowSteps('deploy-dev.yml');
    const gate = jobBlockRunning(dev, 'scripts/deploy-gate.mjs');
    expect(gate).toContain("if: github.event_name == 'push'");
    // The gate reads parents and trees; a shallow clone would make it refuse
    // for want of objects rather than for want of evidence.
    expect(gate).toContain('fetch-depth: 0');
    // check-runs live behind their own scope; without it the API 404s and the
    // gate refuses every deploy.
    expect(gate).toContain('checks: read');
    // A squash finds its tested head through its pull request (#892); without
    // the scope that lookup fails and the gate refuses every squash.
    expect(gate).toMatch(/^\s*pull-requests: read$/m);
  });

  it('a dispatched branch still runs everything, because it has no tested parent', () => {
    // `workflow_dispatch` puts an ARBITRARY branch on dev. It has no second
    // parent and no PR checks, so there is nothing for the tree gate to verify.
    // Dropping this path would quietly remove a documented capability.
    const dispatch = jobNamed('deploy-dev.yml', 'test');
    expect(dispatch.uses).toBe(CI_WORKFLOW);
    expect(dispatch.condition).toBe("github.event_name != 'push'");
  });

  it("the dispatch path runs the merge path's own workflow, so the two cannot drift", () => {
    // A push deploys because `ci.yml`'s `build-and-test` passed on the tree,
    // and the gate reads that conclusion, never the work behind it. A
    // dispatched branch has no such conclusion, so it runs the suite itself.
    // Until #163 it ran a COPY of build-and-test's steps, which this test held
    // equal (#157). Sharding split those steps across three jobs, and a copy
    // of three jobs is three chances to drift, so the dispatch path now CALLS
    // ci.yml: the suite a dispatched branch runs is, by construction, the
    // suite the merge gate believes a pull request passed.
    const ci = parseCleanYaml(workflow('ci.yml'), 'ci.yml') as {
      on?: Record<string, unknown>;
    };
    // The whole trigger set, exactly: callable, and still nothing else.
    expect(Object.keys(ci.on ?? {}).sort()).toEqual([
      'pull_request',
      'workflow_call',
      'workflow_dispatch',
    ]);
    expect(jobNamed('deploy-dev.yml', 'test').uses).toBe(CI_WORKFLOW);
  });

  // The merge gate. `dev-verified` has to be POSTED by something, or branch
  // protection requiring it blocks every PR forever.
  it('dev-verified is posted by the dev workflow', () => {
    const dev = workflowSteps('deploy-dev.yml');
    expect(dev).toContain('node scripts/commit-status.mjs dev-verified');
    expect(dev).toContain('statuses: write');
  });

  it('prod-verified is posted by the prod workflow', () => {
    const prod = workflowSteps('deploy-prod.yml');
    expect(prod).toContain('node scripts/commit-status.mjs prod-verified');
    expect(prod).toContain('statuses: write');
  });

  // A merge to main never deploys production (#1420, Shyden 2026-12-08):
  // production starts only by hand, from a release tag. Read PARSED, so a
  // trigger in a comment counts for nothing.
  it('deploy-prod starts only by hand', () => {
    const on = workflowTriggers('deploy-prod.yml');
    expect(on).toEqual(['workflow_dispatch']);
  });

  // A dispatch names any ref, so the workflow itself refuses every ref that is
  // not a `vX.Y.Z` tag, by name, before any production job can start.
  const RELEASE_REF_JOB = 'release-tag-only';
  const releaseRefPattern = (): RegExp => {
    const script = jobNamed('deploy-prod.yml', RELEASE_REF_JOB).runs.join('\n');
    const found = present(
      /\[\[\s*"\$GITHUB_REF"\s*=~\s*(\S+)\s*\]\]/.exec(script),
      'found',
    );
    expect(
      found,
      `${RELEASE_REF_JOB} tests no ref against a pattern`,
    ).not.toBeNull();
    expect(script, `${RELEASE_REF_JOB} fails without naming the ref`).toMatch(
      /::error::[^\n]*\$GITHUB_REF[\s\S]*exit 1/,
    );
    return new RegExp(itemAt(found, 1));
  };

  it.each(['refs/tags/v0.1.0', 'refs/tags/v1.20.300'])(
    'deploy-prod accepts the release tag %s',
    (ref) => {
      expect(releaseRefPattern().test(ref)).toBe(true);
    },
  );

  it.each([
    'refs/heads/main',
    'refs/heads/develop',
    'refs/tags/v1.2',
    'refs/tags/v1.2.3-rc.1',
    'refs/tags/1.2.3',
    'refs/tags/vx.2.3',
    'refs/heads/refs/tags/v1.2.3',
  ])('deploy-prod refuses the ref %s', (ref) => {
    expect(releaseRefPattern().test(ref)).toBe(false);
  });

  // Every job in a production environment, in every workflow, waits for that
  // workflow's own release-tag check, directly or through a job that does, so
  // a refused ref reaches no credential. A rollback is a production deploy
  // too, dispatched from the earlier release's tag (#1420).
  it("every production job waits for its workflow's release-tag check", () => {
    const unguarded = workflowGraphs().flatMap(({ name, jobs }) => {
      const byId = new Map(jobs.map((job) => [job.id, job]));
      const reaches = (id: string, seen = new Set<string>()): boolean => {
        if (id === RELEASE_REF_JOB) return true;
        if (seen.has(id)) return false;
        seen.add(id);
        return (byId.get(id)?.needs ?? []).some((need) => reaches(need, seen));
      };
      return jobs
        .filter((job) => PROD_ENVIRONMENTS.includes(job.environment ?? ''))
        .filter((job) => !reaches(job.id))
        .map((job) => `${name} ${job.id}`);
    });
    expect(unguarded).toEqual([]);
  });

  // The check is the same in every workflow that reaches production.
  it("every release-tag check refuses what deploy-prod's refuses", () => {
    const checks = workflowGraphs()
      .filter(({ jobs }) =>
        jobs.some((job) => PROD_ENVIRONMENTS.includes(job.environment ?? '')),
      )
      .map(({ name }) => [
        name,
        workflowJobs(workflow(name), name)
          .find((job) => job.id === RELEASE_REF_JOB)
          ?.runs.join('\n'),
      ]);
    expect(checks.length).toBeGreaterThan(1);
    const deployProd = jobNamed('deploy-prod.yml', RELEASE_REF_JOB).runs.join(
      '\n',
    );
    for (const [name, script] of checks)
      expect(
        script,
        `${String(name)} has no ${RELEASE_REF_JOB} job like deploy-prod's`,
      ).toBe(deployProd);
  });

  it('no job names the retired prod-rollback environment', () => {
    const named = workflowGraphs().flatMap(({ name, jobs }) =>
      jobs
        .filter((job) => job.environment === 'prod-rollback')
        .map((job) => `${name} ${job.id}`),
    );
    expect(named).toEqual([]);
  });

  // Every job that deploys the prod project, with the environment it names,
  // read PARSED. A name is the whole name: the regex this replaced read
  // `name: prod` as a prefix, so a deploy moved into `prod-rollback`, which
  // has no reviewer, still passed it (#241, mutation W5).
  it('prod is behind the approval-gated environment', () => {
    const deploys = workflowGraphs().flatMap(({ name, jobs }) =>
      jobs
        .filter((job) => deploysProd(job.runs.join('\n')))
        .map(
          (job) =>
            `${name} ${job.id} in ${job.environment ?? 'no environment'}`,
        ),
    );
    expect(deploys).toEqual(['deploy-prod.yml deploy-prod in prod']);
  });

  // The deploy-before-merge workflow is GONE. It survived exactly one merge
  // -- the one that introduced its replacements, which could not otherwise
  // earn the `prod-verified` status branch protection then required. That
  // status is no longer required: the gate is `dev-verified`, posted before
  // the merge by deploy-dev.yml.
  //
  // Two pipelines both able to deploy prod, disagreeing about when, is worse
  // than either.
  it('the deploy-before-merge workflow is gone', () => {
    expect(workflowFileNames()).not.toContain('release.yml');
  });

  // …and no workflow that changes production, or holds a production
  // credential, starts on a push or after another run (#1420, AC1): a merge
  // to main never deploys production.
  it('no production workflow runs on a push or after another run', () => {
    const automatic = workflowGraphs()
      .filter(
        ({ name, jobs }) =>
          changesProd(parsedWorkflow(name)) ||
          jobs.some((job) => PROD_ENVIRONMENTS.includes(job.environment ?? '')),
      )
      .filter(({ name }) =>
        workflowTriggers(name).some((on) =>
          ['push', 'workflow_run'].includes(on),
        ),
      )
      .map(({ name }) => name);
    expect(automatic).toEqual([]);
  });
  type ParsedWorkflow = {
    concurrency?: string | { group?: unknown; 'cancel-in-progress'?: unknown };
    jobs?: Record<string, { steps?: { run?: string }[] }>;
  };
  const parsedWorkflow = (name: string) =>
    parseCleanYaml(workflow(name), name) as ParsedWorkflow;
  const changesProd = ({ jobs }: ParsedWorkflow) => {
    const scripts = Object.values(jobs ?? {})
      .flatMap((job) => (job.steps ?? []).map((step) => step.run ?? ''))
      .join('\n');
    return deploysProd(scripts) || rollsProdBack(scripts);
  };

  // ---- each secret lives in the environment of the job reading it (#241) ----
  //
  // A repository secret reaches a workflow on any branch that can be pushed.
  // An environment secret reaches only a job that names its environment, and
  // `prod` admits a release tag (`v*.*.*`) alone. So the secrets are only as
  // well placed as the jobs that read them: once the repository copies are
  // deleted, a job naming no environment reads nothing, and a job naming the
  // wrong one reads another project's token. Read PARSED, per job
  // (tests/workflow-jobs.ts): a secret in a YAML comment is read by nothing,
  // and one in a shell comment inside `run:` is still expanded by the runner.
  const everyJob = () =>
    workflowGraphs().flatMap(({ name, jobs }) =>
      jobs.map((job) => ({ where: `${name} ${job.id}`, file: name, job })),
    );

  // GITHUB_TOKEN is not a repository secret: the runner mints it for each run,
  // scoped by the job's `permissions:`, so no environment can hold it.
  // Secrets every environment and branch shares, kept once at repository
  // level (Shyden, 2026-11-17, global: "secrets are allowed at repository
  // level where it makes sense ... rather than copying the same token into
  // every environment"). Each name here is ruled; a secret that differs per
  // environment, or reaches a deployed system, never joins this list.
  const REPOSITORY_LEVEL_SECRETS = [
    // SonarCloud's analysis token: the same for every pull request, Dependabot
    // run and dispatched dev deploy, and it reaches no deployed system (#851).
    'SONAR_TOKEN',
  ];
  const storedSecrets = ({ secrets }: WorkflowJob) =>
    secrets.filter(
      (secret) =>
        secret !== 'GITHUB_TOKEN' && !REPOSITORY_LEVEL_SECRETS.includes(secret),
    );

  it('every job that reads a secret other than GITHUB_TOKEN names an environment (#241)', () => {
    const readers = everyJob().filter(
      ({ job }) => storedSecrets(job).length > 0,
    );
    const unplaced = readers
      .filter(({ job }) => job.environment === undefined)
      .map(
        ({ where, job }) =>
          `${where} reads ${storedSecrets(job).join(', ')} in no environment`,
      );
    const judged = readers.map(({ where }) => where);
    expect(
      searched(unplaced, {
        of: judged,
        what: 'jobs reading a secret other than GITHUB_TOKEN',
      }),
    ).toEqual([]);
  });

  // What a job does with the Cloudflare pair decides the environment it reads
  // them from, derived from its steps and never from the file's name. The dev
  // and prod tokens share one name, one per environment, so the environment
  // is the only thing choosing which project a job can reach. Reading the
  // production reports count changes nothing, and still has its own
  // environment and token (#349), so a job that reads it is a row here too.
  const CLOUDFLARE_ENVIRONMENTS = [
    {
      does: 'deploys shyden-site-dev',
      environment: 'dev',
      in: cfDeploys('dev'),
    },
    {
      does: 'falls shyden-site-dev back',
      environment: 'dev',
      in: fallsBack('shyden-site-dev'),
    },
    // TEST shares the dev environment's Cloudflare token (#981, 2026-12-06).
    {
      does: 'deploys shyden-site-test',
      environment: 'dev',
      in: cfDeploys('test'),
    },
    { does: 'deploys shyden-site', environment: 'prod', in: deploysProd },
    {
      does: 'rolls shyden-site back',
      environment: 'prod',
      in: rollsProdBack,
    },
    {
      does: 'reads the production reports count',
      environment: 'reports-count',
      in: countsWaitingReports,
    },
    {
      does: 'reads the Access service tokens',
      environment: 'access-expiry',
      in: watchesAccessTokens,
    },
  ];

  it('a Cloudflare secret is read only in the environment of what its job does (#241, #349)', () => {
    const readers = everyJob().filter(({ job }) =>
      job.secrets.some((secret) => secret.startsWith('CLOUDFLARE_')),
    );
    const misplaced = readers.flatMap(({ where, job }) => {
      const acts = CLOUDFLARE_ENVIRONMENTS.filter((act) =>
        act.in(job.runs.join('\n')),
      );
      if (acts.length !== 1)
        return [
          `${where} reads Cloudflare secrets and ` +
            (acts.length === 0
              ? 'does nothing a Cloudflare environment is for'
              : acts.map(({ does }) => does).join(' and ')),
        ];
      const { does, environment } = itemAt(acts, 0);
      return job.environment === environment
        ? []
        : [
            `${where} ${does}, so it reads Cloudflare secrets in ` +
              `${environment}, not ${job.environment ?? 'no environment'}`,
          ];
    });
    const judged = readers.map(({ where }) => where);
    expect(
      searched(misplaced, {
        of: judged,
        what: 'jobs reading a Cloudflare secret',
      }),
    ).toEqual([]);
  });

  // An unattended environment holds a production read token for one daily
  // job: `reports-count` reads production's reports table (#349),
  // `access-expiry` the Access service tokens (#796). Each holds exactly its
  // job's secrets, and nothing but that job reads them. The rule above places
  // a job by what it does; this one keeps an environment from gaining a
  // second tenant, or its token a second reader. And every tenant runs on
  // `main` alone (#877): code merged into `develop` without the operator's
  // review never reads production. One shared judge, one test per
  // environment, so each test names its own floor id literally.
  type Unattended = {
    job: string;
    environment: string;
    token: string;
    secrets: string[];
    does: (scripts: string) => boolean;
  };
  const unattended = ({
    job: what,
    environment,
    token,
    secrets: held,
    does,
  }: Unattended) => {
    const jobs = everyJob();
    const strays = jobs.flatMap(({ where, job }) => {
      const tenant = job.environment === environment;
      const readsToken = job.secrets.includes(token);
      if (!tenant)
        return readsToken
          ? [`${where} reads ${token} outside ${environment}`]
          : [];
      const findings: string[] = [];
      if (!does(job.runs.join('\n')))
        findings.push(`${where} is in ${environment} and is not ${what}`);
      if (job.condition !== "github.ref == 'refs/heads/main'")
        findings.push(
          `${where} is in ${environment} and runs on ` +
            `${job.condition ?? 'every branch'}, not main alone`,
        );
      const secrets = storedSecrets(job);
      if (secrets.join() !== held.join())
        findings.push(
          `${where} reads ${secrets.join(', ') || 'nothing'} in ` +
            `${environment}, not ${held.join(', ')}`,
        );
      return findings;
    });
    const tenants = jobs.filter(({ job }) => job.environment === environment);
    return { strays, tenants };
  };

  it('only the waiting-reports count reads secrets in reports-count, on main alone, or its token anywhere (#349, #877)', () => {
    const { strays, tenants } = unattended({
      job: 'the waiting-reports count',
      environment: 'reports-count',
      token: 'CLOUDFLARE_D1_READ_TOKEN',
      secrets: REPORTS_COUNT_SECRETS,
      does: countsWaitingReports,
    });
    expect(
      searched(strays, { of: tenants, what: 'jobs in reports-count' }),
    ).toEqual([]);
  });

  it('only the Access token expiry check reads secrets in access-expiry, on main alone, or its token anywhere (#796, #877)', () => {
    const { strays, tenants } = unattended({
      job: 'the Access token expiry check',
      environment: 'access-expiry',
      token: 'CLOUDFLARE_ACCESS_READ_TOKEN',
      secrets: ACCESS_EXPIRY_SECRETS,
      does: watchesAccessTokens,
    });
    expect(
      searched(strays, { of: tenants, what: 'jobs in access-expiry' }),
    ).toEqual([]);
  });

  // A prod job is any job in a workflow that changes what prod serves, and any
  // job in a prod environment. A secret meant for dev is named `DEV_*`, and
  // `dev` accepts every branch, because deploy-dev.yml puts feature branches
  // on dev on purpose. Anything it holds is only as private as the least
  // reviewed branch, so it never travels to prod.
  it('no job that deploys or verifies prod reads a secret meant for dev (#241)', () => {
    const prodJobs = everyJob().filter(
      ({ file, job }) =>
        changesProd(parsedWorkflow(file)) ||
        PROD_ENVIRONMENTS.includes(job.environment ?? ''),
    );
    const leaks = prodJobs.flatMap(({ where, job }) =>
      job.secrets
        .filter((secret) => secret.startsWith('DEV_'))
        .map((secret) => `${where} reads ${secret}`),
    );
    const judged = prodJobs.map(({ where }) => where);
    expect(
      searched(leaks, {
        of: judged,
        what: 'jobs that deploy or verify prod',
      }),
    ).toEqual([]);
  });

  // …but an UNGUARDED dispatch would hand any feature branch a `dev-verified`
  // status, which is exactly what branch protection on `main` requires. That
  // branch could then open a PR straight into `main` and satisfy the gate
  // without ever passing through `develop` — the bypass this whole model
  // exists to prevent. Deploy and test on any ref; publish the STATUS only for
  // develop.
  it('dev-verified is only posted for develop', () => {
    const dev = workflowSteps('deploy-dev.yml');
    const post = dev.indexOf('node scripts/commit-status.mjs dev-verified');
    expect(post, 'no dev-verified status step found').toBeGreaterThan(-1);
    const step = dev.slice(Math.max(0, post - 900), post);
    expect(step).toMatch(/if:.*github\.ref_name\s*==\s*'develop'/);
  });

  it('names the job that branch protection has to require', () => {
    // The other half of the control, and the half no diff shows: a suite that
    // runs proves it DETECTS, only `required_status_checks.contexts` proves it
    // STOPS anything. Renaming this job silently de-gates develop and main,
    // because protection matches a context by NAME (#33).
    expect(workflowSteps('ci.yml')).toContain('build-and-test:');
  });

  // Production was verified by `curl`: status codes and grepping fetched HTML.
  // That is a TEXT assertion, and this repo has already shipped a bug for a
  // full release that no text assertion can see — `display: flex` ate authored
  // whitespace while `textContent` still contained it, so every text-based
  // check passed. curl also cannot tell whether the CSS loaded, whether the
  // calculators' JS ran, or whether the page scrolls sideways at 320px.
  //
  // `prod-verified` should mean a browser rendered production, so the browser
  // run has to come BEFORE the status is posted, not beside it.
  it('prod-verified is gated on a real browser run, not a curl smoke', () => {
    const prod = workflowSteps('deploy-prod.yml');
    const browser = prod.indexOf('playwright.prod.config');
    const status = prod.indexOf('node scripts/commit-status.mjs prod-verified');

    expect(browser, 'prod never runs playwright.prod.config').toBeGreaterThan(
      -1,
    );
    expect(status, 'prod never posts a commit status').toBeGreaterThan(-1);
    expect(
      browser,
      'prod-verified is posted before the browser run that should gate it',
    ).toBeLessThan(status);
  });

  /**
   * Production is verified against the host REAL VISITORS GET.
   *
   * `shyden-site.pages.dev` is the deployment alias, and it is Basic-auth
   * locked (401) while the apex is public (200). Verifying the alias means
   * `prod-verified` attests that a password-protected staging URL rendered —
   * it says nothing about whether shyden.co.uk resolves, presents a valid
   * certificate, or routes to this project at all. Any of those breaking
   * leaves the site dark for everyone while the release goes green.
   *
   * Two tests because there are two independent ways to regress: the config
   * default drifting back, and the workflow overriding a correct default.
   * A fix to only one of them changes nothing.
   */
  it('the prod browser run defaults to the public production domain', async () => {
    delete process.env.WEB_BASE_URL;
    const config = (await import('../../playwright.prod.config')).default;

    expect(config.use?.baseURL).toBe('https://shyden.co.uk');
  });

  it('prod verification targets the public domain, not the deployment alias', () => {
    const prod = workflowSteps('deploy-prod.yml');

    expect(
      prod,
      'a prod check still runs against the Basic-auth-locked deployment alias',
    ).not.toMatch(/shyden-site\.pages\.dev/);
    expect(prod, 'the browser run does not target the apex').toMatch(
      /WEB_BASE_URL:\s*https:\/\/shyden\.co\.uk/,
    );
  });

  it('the prod sanity suite exists and is more than a stub', async () => {
    expect(
      (await plainTestsIn('tests/prod/prod-sanity.spec.ts')).length,
    ).toBeGreaterThan(0);
  });
});

/**
 * The command that runs the e2e suite: the command itself, never a longer
 * script name that merely starts with it.
 */
const E2E_SUITE_COMMAND = /(?<![\w:-])npm run test:e2e(?![\w:-])/;

/** A step script that runs the e2e suite. */
const runsTheE2eSuite = (script: string): boolean =>
  E2E_SUITE_COMMAND.test(script);

describe('every job runs under a budget of its own (#157)', () => {
  it('no checkout in any workflow leaves the job token in .git/config (#395)', () => {
    // No step pushes or fetches with it, and every later step -- npm ci, the
    // build, Playwright, cf -- could read it, in jobs that hold
    // statuses: write and contents: write.
    const checkouts = workflowYamlNames().flatMap((name) =>
      checkoutSteps(workflow(name), name),
    );
    const findings = checkouts
      .filter(({ persistsCredentials }) => persistsCredentials)
      .map(({ where }) => where);
    const judged = checkouts.map(({ where }) => where);
    expect(
      searched(findings, {
        of: judged,
        what: 'checkout steps across every workflow',
      }),
    ).toEqual([]);
  });
});

/** The workflow the dispatch path calls, as a caller job names it. */
const CI_WORKFLOW = './.github/workflows/ci.yml';

/** Where each shard writes its account, and where build-and-test reads them. */
const E2E_ACCOUNTS = 'e2e-accounts';

/** The same, for the capture shards, added up to the selection (#774). */
const CAPTURE_ACCOUNTS = 'capture-accounts';

/**
 * `build-and-test` once the suite is split (#163).
 *
 * Branch protection requires it by NAME and the deploy gate deploys because it
 * passed, so its success has to go on meaning what it meant when it ran the
 * suite itself: every step ran, and the whole suite ran. It runs none of that
 * now. It stands for the jobs that do, and `scripts/e2e-shards.mjs` is its
 * verdict over them; `tests/unit/e2e-shards.test.ts` holds that verdict's
 * logic. What is held here is the wiring the verdict cannot see from inside a
 * run: what it is handed, when it runs, and which jobs it stands for.
 */
describe('build-and-test stands for the whole suite, run as shards (#163)', () => {
  type Step = {
    run?: string;
    uses?: string;
    if?: string;
    env?: Record<string, string>;
    with?: Record<string, unknown>;
  };
  type Job = {
    steps?: Step[];
    outputs?: Record<string, string>;
    strategy?: { 'fail-fast'?: unknown; matrix?: Record<string, unknown> };
  };
  const ciParsed = () =>
    parseCleanYaml(workflow('ci.yml'), 'ci.yml') as {
      jobs: Record<string, Job>;
    };

  // A skipped required check is reported to branch protection as PASSING. An
  // aggregate whose condition could turn false would read green exactly when a
  // shard failed or was skipped (#157), so it has no condition that can: it
  // runs always(), and refuses in a step.
  it('is never skipped: it runs always(), and refuses in a step instead', () => {
    expect(jobNamed('ci.yml', 'build-and-test').condition).toBe('always()');
  });

  // Derived, not listed. A job added to ci.yml later is either required by
  // name itself -- repository administration, which the deploy gate must then
  // read too (REQUIRED_CHECKS) -- or build-and-test stands for it. A job that
  // is neither gates nothing, however red it goes (#33).
  it('stands for every other ci.yml job that is not required by name itself', () => {
    const jobs = workflowJobs(workflow('ci.yml'), 'ci.yml');
    const aggregate = jobNamed('ci.yml', 'build-and-test');
    const standsFor = jobs
      .map(({ id }) => id)
      .filter((id) => !REQUIRED_CHECKS.includes(id));
    expect([...aggregate.needs].sort()).toEqual(standsFor.sort());

    // Liveness, and the property the gate is trusted for: among the jobs it
    // stands for are the ones running the unit suite and the e2e suite.
    const stood = jobs.filter(({ id }) => aggregate.needs.includes(id));
    expect(stood.some(({ runs }) => runs.includes('npm run test:unit'))).toBe(
      true,
    );
    expect(stood.some(({ runs }) => runs.some(runsTheE2eSuite))).toBe(true);
  });

  // The laptop runs only format, typecheck and unit (operator, 2026-10-09, a
  // global rule; #653), so CI is the one place each other vitest suite runs:
  // a deleted step would leave it run nowhere, and the pre-push hook no longer
  // stands behind the guards. One test per suite CI alone runs.
  it.each(['test:guards', 'test:integration'])(
    'runs %s in a job build-and-test stands for, the only place it runs',
    (script) => {
      const jobs = workflowJobs(workflow('ci.yml'), 'ci.yml');
      const aggregate = jobNamed('ci.yml', 'build-and-test');
      const stood = jobs.filter(({ id }) => aggregate.needs.includes(id));
      expect(stood.some(({ runs }) => runs.includes(`npm run ${script}`))).toBe(
        true,
      );
    },
  );

  it('hands its verdict every job it needs, and every shard account', () => {
    const verdict = (ciParsed().jobs['build-and-test']?.steps ?? []).find(
      (step) => step.run?.includes('scripts/e2e-shards.mjs'),
    );
    // Every account FILE the download brought, never a directory for the
    // verdict to list: an unmatched glob stays the literal pattern, which the
    // verdict refuses by name (#84).
    expect(verdict?.run?.trim()).toBe(
      `node scripts/e2e-shards.mjs ${E2E_ACCOUNTS}/*.json --capture ${CAPTURE_ACCOUNTS}/*.json`,
    );
    // An env var, not an interpolation into the script: `toJSON(needs)`
    // carries job outputs, and an expression spliced into a `run:` is code.
    expect(verdict?.env?.NEEDS_JSON).toBe('${{ toJSON(needs) }}');
  });
});

/** Where each shard's JSON report is kept, and where build-and-test reads them. */
const E2E_JSON = 'e2e-json';

/**
 * The desktop browsers are judged by playwright-devices' `one-suite` (#1187
 * AC4): each browser runs every listed test, the same total as the others,
 * with nothing skipped, failed or flaky, read from each shard's own JSON
 * report against one unfiltered `--list`. This repo's own per-browser totals
 * check (#1056) was a copy of it and is gone.
 */
describe('build-and-test judges the desktop browsers with one-suite (#1187)', () => {
  type Step = {
    name?: string;
    run?: string;
    uses?: string;
    if?: string;
    with?: Record<string, unknown>;
  };
  const steps = (job: string): Step[] =>
    (
      parseCleanYaml(workflow('ci.yml'), 'ci.yml') as {
        jobs: Record<string, { steps?: Step[] }>;
      }
    ).jobs[job]?.steps ?? [];
  const NOT_DOCS_ONLY = "needs.scope.outputs.docs_only != 'true'";

  it('keeps every e2e shard`s JSON report, whatever the shard did', () => {
    const kept = steps('e2e').find(
      (step) =>
        step.uses?.startsWith('actions/upload-artifact@') &&
        step.with?.name === `${E2E_JSON}-\${{ matrix.shard }}`,
    );
    expect(kept?.if).toBe('always()');
    expect(kept?.with).toMatchObject({
      path: 'e2e-report/report.json',
      overwrite: true,
      'if-no-files-found': 'error',
    });
  });

  it('collects each shard`s report into its own folder, so no report replaces another', () => {
    const collected = steps('build-and-test').find(
      (step) =>
        step.uses?.startsWith('actions/download-artifact@') &&
        step.with?.pattern === `${E2E_JSON}-*`,
    );
    expect(collected?.if).toBe(NOT_DOCS_ONLY);
    expect(collected?.with?.path).toBe(E2E_JSON);
    expect(collected?.with?.['merge-multiple']).toBeUndefined();
  });

  it('lists the whole suite, then runs one-suite over every desktop browser`s reports', () => {
    const all = steps('build-and-test');
    const list = all.findIndex((step) =>
      step.run?.includes('playwright test --list'),
    );
    const judge = all.findIndex((step) => step.run?.includes('one-suite'));
    expect(list).toBeGreaterThan(-1);
    expect(judge).toBeGreaterThan(list);
    expect(all[list]?.run?.trim()).toBe(
      'node_modules/.bin/playwright test --list --reporter=json > "$RUNNER_TEMP/e2e-list.json"',
    );
    // `--report` names one file, so each shard's report gets its own flag.
    expect(all[judge]?.run?.trim().split('\n')).toEqual([
      'reports=()',
      `for report in ${E2E_JSON}/*/report.json; do reports+=(--report "$report"); done`,
      `node_modules/.bin/one-suite --group desktop=${ENGINES.map((e) => e.name).join(',')} --list "$RUNNER_TEMP/e2e-list.json" "\${reports[@]}"`,
    ]);
    expect(all[list]?.if).toBe(NOT_DOCS_ONLY);
    expect(all[judge]?.if).toBe(NOT_DOCS_ONLY);
    // The package and Playwright come from the lockfile, installed first.
    const install = all.findIndex((step) =>
      step.run?.trim().startsWith('npm ci'),
    );
    expect(install).toBeGreaterThan(-1);
    expect(install).toBeLessThan(list);
  });
});

// ---- what a job that states nothing is handed (#301) ----------------------
//
// A job with no `permissions:` inherits the workflow's; a workflow with none
// inherits the REPOSITORY default, measured `write` on 2026-09-22 on
// `actions/permissions/workflow`. `ci.yml` stated none, so its `visual` job --
// and any job added later to the one workflow that runs on every pull request
// -- was handed the right to push commits, edit issues and open pull requests
// in order to read a checkout and run a suite.
//
// The default itself is repository administration, and so the operator's; the
// declaration is the half this repository controls, and it is the half that
// survives a settings change in either direction.
describe('no job inherits the repository default permissions (#301)', () => {
  const declaredPermissions = (): DeclaredPermissions[] =>
    workflowYamlNames().map((file) => ({
      file,
      permissions: (
        parseCleanYaml(workflow(file), file) as { permissions?: unknown }
      ).permissions,
    }));

  it('every workflow states a workflow-level permissions block', () => {
    const declared = declaredPermissions();
    const files = declared.map(({ file }) => file);
    expect(
      searched(inheritedPermissionsFindings(declared), {
        of: files,
        what: 'workflow files',
      }),
    ).toEqual([]);
  });

  // Four of the finder's five branches cannot fire on this repository's own
  // configuration, and a detector branch nothing has ever matched is vacuous
  // whatever it was written to catch (#118). Synthetic input is the only way
  // to watch them fire, and `fine.yml` is here so a finder that reported
  // everything would fail this test rather than pass the one above.
  it('reports a silent workflow, a shorthand, a list and a rejected value', () => {
    expect(
      inheritedPermissionsFindings([
        { file: 'silent.yml', permissions: undefined },
        { file: 'empty.yml', permissions: null },
        { file: 'shorthand.yml', permissions: 'write-all' },
        { file: 'listed.yml', permissions: ['contents'] },
        { file: 'typo.yml', permissions: { contents: true } },
        { file: 'fine.yml', permissions: { contents: 'read' } },
      ]),
    ).toEqual([
      'silent.yml states no workflow-level permissions',
      'empty.yml states no workflow-level permissions',
      "shorthand.yml grants every scope with the 'write-all' shorthand",
      'listed.yml declares permissions that are not a mapping',
      'typo.yml grants contents: true, which is not read, write or none',
    ]);
  });

  // Presence cannot pin a LEVEL, and no rule over every workflow can ask for
  // read-only: `release-tag.yml` needs `contents: write` to cut a tag. This
  // asks it of the workflows a PULL REQUEST can start, derived from the
  // parsed `on:` rather than named -- those are the ones whose run can be
  // provoked by a branch nobody here has reviewed, which is the case the
  // repository default was never chosen for. `pull_request_target` counts
  // too (#944): a pull request starts it, with the default branch's token.
  it('no workflow a pull request can start grants a write scope to a silent job', () => {
    const PULL_REQUEST = ['pull_request', 'pull_request_target'];
    const startedByPullRequest = ({ file }: DeclaredPermissions): boolean => {
      const on = (parseCleanYaml(workflow(file), file) as { on?: unknown }).on;
      if (typeof on === 'string') return PULL_REQUEST.includes(on);
      if (Array.isArray(on))
        return on.some((event) => PULL_REQUEST.includes(String(event)));
      return (
        typeof on === 'object' &&
        on !== null &&
        PULL_REQUEST.some((event) => event in on)
      );
    };
    const onPullRequest = declaredPermissions().filter(startedByPullRequest);
    const writes = onPullRequest.flatMap(({ file, permissions }) =>
      workflowLevelWrites(permissions).map(
        (scope) => `${file} grants ${scope} at the workflow level`,
      ),
    );
    const judged = onPullRequest.map(({ file }) => file);
    expect(
      searched(writes, {
        of: judged,
        what: 'workflows a pull request can start',
      }),
    ).toEqual([]);
  });
});

// ---- the daily production reads (#349 spec 15.3, #796) --------------------
//
// Each job holds a production read token, so what it may run is pinned whole:
// two steps of Node, after checkout and setup-node. Read PARSED
// (tests/workflow-jobs.ts), so a YAML comment can neither trip nor satisfy it.
// One set of tests, run once per daily workflow: the waiting-reports count
// (#349) and the Access token expiry check (#796).
const DAILY_WORKFLOWS = [
  {
    name: 'the waiting-reports count',
    file: 'waiting-reports.yml',
    job: 'count',
    cron: '17 1 * * *',
    environment: 'reports-count',
    script: 'node scripts/waiting-reports.mjs',
    secrets: REPORTS_COUNT_SECRETS,
    jobEnv: {
      NOTICE_ISSUE: '360',
      GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}',
    },
    dispatchReportEnv: {
      NOTICE_ISSUE: '360',
      GITHUB_TOKEN: '${{ github.token }}',
    },
  },
  {
    name: 'the Access token expiry check',
    file: 'access-expiry.yml',
    job: 'check',
    cron: '43 1 * * *',
    environment: 'access-expiry',
    script: 'node scripts/access-expiry.mjs',
    secrets: ACCESS_EXPIRY_SECRETS,
    jobEnv: { GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}' },
    dispatchReportEnv: { GITHUB_TOKEN: '${{ github.token }}' },
  },
];

describe.each(DAILY_WORKFLOWS)('$name', (daily) => {
  const { file, job, secrets, jobEnv } = daily;
  type Step = {
    uses?: string;
    run?: string;
    if?: string;
    env?: Record<string, string>;
  };
  type DailyWorkflow = {
    on?: Record<string, unknown>;
    concurrency?: unknown;
    jobs?: Record<
      string,
      {
        permissions?: unknown;
        env?: Record<string, string>;
        steps?: Step[];
      }
    >;
  };
  const parsed = () => parseCleanYaml(workflow(file), file) as DailyWorkflow;
  const steps = () => parsed().jobs?.[job]?.steps ?? [];

  it(`gives the Cloudflare secrets to the ${job} step alone`, () => {
    const working = itemAt(steps(), 2);
    const reporting = itemAt(steps(), 3);
    expect(Object.keys(working.env ?? {}).sort()).toEqual(secrets);
    expect(reporting.env).toBeUndefined();
    expect(parsed().jobs?.[job]?.env).toEqual(jobEnv);
  });
});

const CAPTURE_WORKFLOW = 'visual-capture.yml';

/**
 * A CI bot never pushes to a branch (operator, 2026-10-21, every project;
 * #889). Neither bot holds a token that could, uses an action that might, or
 * runs a line that would: the permission is the stop, and the other two make
 * a change that tries it fail here rather than at GitHub.
 */
describe('neither bot can push, commit or amend (#889)', () => {
  type Step = { run?: string; uses?: string };
  type Job = { uses?: string; permissions?: unknown; steps?: Step[] };
  type Parsed = { permissions?: unknown; jobs: Record<string, Job> };
  const parsed = (file: string) =>
    parseCleanYaml(workflow(file), file) as Parsed;
  const permissionsOf = (file: string) => {
    const { permissions, jobs } = parsed(file);
    return {
      workflow: permissions,
      // A job's own `uses:` would run another workflow with its own token.
      jobs: Object.fromEntries(
        Object.entries(jobs).map(([id, { permissions, uses }]) => [
          id,
          { permissions, uses },
        ]),
      ),
    };
  };
  /** Every action a workflow's steps use, by name, lower-cased: GitHub reads them so. */
  const actionsOf = (file: string) => [
    ...new Set(
      Object.values(parsed(file).jobs).flatMap(({ steps }) =>
        (steps ?? []).flatMap(({ uses }) =>
          uses === undefined ? [] : [itemAt(uses.split('@'), 0).toLowerCase()],
        ),
      ),
    ),
  ];
  /** Every line of every step's script, trimmed, blank lines left out. */
  const scriptLines = (file: string) =>
    Object.values(parsed(file).jobs).flatMap(({ steps }) =>
      (steps ?? []).flatMap(({ run }) =>
        (run ?? '')
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line !== ''),
      ),
    );
  /**
   * A git subcommand that writes history or a ref, anywhere after `git` on
   * the line, so no global option can hide it (the old bots' push was
   * `git -c "...: basic $AUTH" push`, a quoted value with spaces in it); an
   * amend however it is spelled; or any `gh` at all, since neither bot needs
   * the API. It fails closed: a word like these in a read is refused too.
   */
  const WRITES =
    /\bgit\b.*\s(?:push|commit|merge|rebase|cherry-pick|revert|am|tag|update-ref|reset|notes|stash)\b|--amend\b|\bgh\b/;

  it('holds the capture to no token, and each of its jobs to reading the repository', () => {
    expect(permissionsOf(CAPTURE_WORKFLOW)).toEqual({
      workflow: {},
      jobs: {
        image: { permissions: { contents: 'read' }, uses: undefined },
        capture: { permissions: { contents: 'read' }, uses: undefined },
      },
    });
  });

  it('visual-capture.yml uses checkout, setup-node and upload-artifact, and no other action', () => {
    expect(actionsOf(CAPTURE_WORKFLOW).sort()).toEqual([
      './.github/actions/setup-node',
      'actions/checkout',
      'actions/upload-artifact',
    ]);
  });

  it('captures with `all`, never Playwright’s `changed` preset', () => {
    // `--update-snapshots` BARE is not "update everything": Playwright
    // documents `preset: "changed"`, which rewrites only baselines whose
    // comparison FAILED and leaves a stale-but-passing one in place, exactly
    // the drift #134 exists to stop. The capture is the one way a baseline
    // changes (#654, #673), so every Playwright run in it names `all`. Parsed
    // run lines: the workflow's comments name the flag too.
    const lines = scriptLines(CAPTURE_WORKFLOW);
    const runs = lines.filter((line) => /\bplaywright test\b/.test(line));
    expect(runs, `Playwright runs in ${CAPTURE_WORKFLOW}`).not.toEqual([]);
    for (const run of runs)
      expect(run.match(/--update-snapshots(=\S+)?/g), run).toEqual([
        '--update-snapshots=all',
      ]);
  });

  it('runs no capture line that pushes, commits or amends, and calls no gh', () => {
    const lines = scriptLines(CAPTURE_WORKFLOW);
    expect(
      searched(
        lines.filter((line) => WRITES.test(line)),
        { of: lines, what: `script lines in ${CAPTURE_WORKFLOW}` },
      ),
    ).toEqual([]);
  });

  // The pattern's own plants, written by hand (#446), one test each: every
  // form it must refuse, the old bots' own push and amend among them.
  it.each([
    'git -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $AUTH" push --force-with-lease="refs/heads/$BRANCH:$SHA" origin "HEAD:refs/heads/$BRANCH"',
    'git commit --amend -F message.txt',
    'git push origin HEAD:refs/heads/x',
    'git -C "a dir" commit -m x',
    'git --git-dir=.git update-ref refs/heads/x HEAD',
    'cp a b && git tag v1',
    'gh workflow run ci.yml --ref "$BRANCH"',
    'gh api -X PATCH repos/o/r/git/refs/heads/x',
  ])('the write pattern refuses %s', (line) => {
    expect(WRITES.test(line)).toBe(true);
  });

  // And every git line the two bots run today, which it must let pass.
  it.each([
    'git rev-parse HEAD > "$RUNNER_TEMP/sha.txt"',
    'git log -1 --format=%B > "$RUNNER_TEMP/head-message.txt"',
    'git status --porcelain=v1 --untracked-files=all > "$RUNNER_TEMP/status.txt"',
    'git config --global --add safe.directory "$GITHUB_WORKSPACE"',
  ])('the write pattern lets %s pass', (line) => {
    expect(WRITES.test(line)).toBe(false);
  });
});

/**
 * SonarCloud's quality gate, blocking (#851; Shyden's ruling of 2026-10-18,
 * every project: a scan that does not run fails, and the gate's result is
 * read, failing the job when it fails).
 *
 * The token never shares a job with the pull request's own code running:
 * `npm ci` runs every dependency's install script and the tests run the
 * branch's code, either of which could rewrite a later step's script or the
 * scan's report and send the token elsewhere (a Dependabot pull request
 * receives the Dependabot secret). So `coverage` measures with no secret and
 * hands over the lcov file alone, and `sonarcloud` checks out afresh, runs no
 * npm, and scans. build-and-test needs it, so a failed gate is a failed
 * required check with no new context for branch protection to name.
 */
describe('every pull request is scanned by SonarCloud and fails on its gate (#851)', () => {
  type Step = {
    uses?: string;
    run?: string;
    if?: unknown;
    'continue-on-error'?: unknown;
    with?: Record<string, unknown>;
    env?: Record<string, unknown>;
  };
  type Job = { needs?: string | string[]; if?: string; steps: Step[] };
  const jobs = () =>
    (
      parseCleanYaml(workflow('ci.yml'), 'ci.yml') as {
        jobs: Record<string, Job>;
      }
    ).jobs;
  const needsOf = (job: Job) => [job.needs ?? []].flat();
  const stepIndex = (
    steps: Step[],
    found: (s: Step) => boolean,
    what: string,
  ) => {
    const index = steps.findIndex(found);
    expect(index, `${what} is a step of the job`).toBeGreaterThanOrEqual(0);
    return index;
  };

  it('the coverage job holds no secret, and hands over the lcov file alone', () => {
    const coverage = itemAt(jobs(), 'coverage');
    expect(
      JSON.stringify(coverage),
      'a secret in the coverage job',
    ).not.toMatch(/secrets\./);
    const steps = coverage.steps;
    const measure = stepIndex(
      steps,
      (s) => s.run?.trim() === 'npm run test:coverage',
      'npm run test:coverage',
    );
    const upload = stepIndex(
      steps,
      (s) =>
        /^actions\/upload-artifact@[0-9a-f]{40}$/.test(s.uses ?? '') &&
        s.with?.path === 'coverage/lcov.info',
      'the upload of coverage/lcov.info',
    );
    expect(measure < upload).toBe(true);
  });

  it('the sonarcloud job runs none of the branch’s code, then scans this project and reads THAT scan’s gate, with nothing able to skip or swallow a step', () => {
    const all = jobs();
    const job = itemAt(all, 'sonarcloud');
    expect(job, 'a sonarcloud job in ci.yml').toBeDefined();
    expect(needsOf(job)).toContain('joined-coverage');
    expect(job.if).toBe(itemAt(all, 'coverage').if);
    const steps = job.steps;
    expect(
      steps.filter((s) => /\bnpm\b|\bnpx\b/.test(s.run ?? '')),
      'a step that runs npm',
    ).toEqual([]);
    const download = stepIndex(
      steps,
      (s) => /^actions\/download-artifact@[0-9a-f]{40}$/.test(s.uses ?? ''),
      'the download of the lcov file',
    );
    const token = stepIndex(
      steps,
      (s) =>
        /\[ -z "\$SONAR_TOKEN" \]/.test(s.run ?? '') &&
        /exit 1/.test(s.run ?? ''),
      'a step that fails when SONAR_TOKEN is empty',
    );
    const scan = stepIndex(
      steps,
      (s) =>
        /^SonarSource\/sonarqube-scan-action@[0-9a-f]{40}$/.test(s.uses ?? ''),
      'the SonarCloud scan, pinned to a full SHA',
    );
    const read = stepIndex(
      steps,
      (s) =>
        s.run?.trim() ===
        'node scripts/sonar-verdict.mjs .scannerwork/report-task.txt',
      "the read of this scan's quality gate",
    );
    expect([download < scan, token < scan, scan < read]).toEqual([
      true,
      true,
      true,
    ]);
    // The settings live once, in sonar-project.properties, which the scan
    // action reads, so the branch scan (#1281) cannot drift from this one.
    expect(
      itemAt(steps, scan).with?.args,
      'scanner settings passed as args',
    ).toBe(undefined);
    for (const i of [token, scan, read]) {
      expect(
        itemAt(steps, i).env?.SONAR_TOKEN,
        `step ${i} reads the token`,
      ).toBe('${{ secrets.SONAR_TOKEN }}');
    }
    expect(
      steps.filter(
        (s) => s.if !== undefined || s['continue-on-error'] !== undefined,
      ),
      'a step that can be skipped or swallowed',
    ).toEqual([]);
  });

  it('a dispatched dev deploy hands the scan its token by name, the one secret ci.yml takes', () => {
    // Run 44016946223: a called workflow's job gets no secret its caller does
    // not pass, so without this the dispatched path's scan ran with an empty
    // token and the deploy stopped there.
    const deployDev = parseCleanYaml(
      workflow('deploy-dev.yml'),
      'deploy-dev.yml',
    ) as { jobs: Record<string, { uses?: string; secrets?: unknown }> };
    const callers = Object.values(deployDev.jobs).filter(
      (job) => job.uses === './.github/workflows/ci.yml',
    );
    expect(callers.map((job) => job.secrets)).toEqual([
      { SONAR_TOKEN: '${{ secrets.SONAR_TOKEN }}' },
    ]);
    const ci = parseCleanYaml(workflow('ci.yml'), 'ci.yml') as {
      on: { workflow_call?: { secrets?: Record<string, unknown> } };
    };
    expect(Object.keys(ci.on.workflow_call?.secrets ?? {})).toEqual([
      'SONAR_TOKEN',
    ]);
  });

  it('a dev deploy dispatched from a feature branch reads its pull request’s scan of the commit, and may read checks to do so', () => {
    // Run 44103680992: SonarCloud's free plan answers 403 to a gate read on any
    // branch but develop or a pull request, so a dispatched feature branch
    // reuses its pull request's `sonarcloud` check (Shyden, 2026-11-17).
    // A dispatch on develop reuses the scan of the pull request that landed
    // the commit: develop's own scan has no gate (NONE, #1221; Shyden,
    // 2026-11-19), and finding that pull request reads pull requests.
    const job = jobs()['sonarcloud'] as unknown as {
      permissions?: Record<string, string>;
      steps: { run?: string; env?: Record<string, string> }[];
    };
    const read = job.steps.find(
      (s) =>
        s.run?.trim() ===
        'node scripts/sonar-verdict.mjs .scannerwork/report-task.txt',
    );
    expect({
      reuse: read?.env?.SONAR_REUSE_PULL_REQUEST_SCAN,
      token: read?.env?.GITHUB_TOKEN,
      checks: job.permissions?.checks,
      pulls: job.permissions?.['pull-requests'],
    }).toEqual({
      reuse: "${{ github.event_name == 'workflow_dispatch' }}",
      token: '${{ github.token }}',
      checks: 'read',
      pulls: 'read',
    });
    // A called workflow's GITHUB_TOKEN gets no more than its caller grants.
    const deployDev = parseCleanYaml(
      workflow('deploy-dev.yml'),
      'deploy-dev.yml',
    ) as {
      jobs: Record<
        string,
        { uses?: string; permissions?: Record<string, string> }
      >;
    };
    expect(
      Object.values(deployDev.jobs)
        .filter((j) => j.uses === './.github/workflows/ci.yml')
        .map((j) => [j.permissions?.checks, j.permissions?.['pull-requests']]),
    ).toEqual([['read', 'read']]);
  });

  it('the browser coverage job measures the page scripts in shards, with no secret, and hands over a report alone (#901)', () => {
    const job = itemAt(jobs(), 'browser-coverage') as Job & {
      strategy?: { 'fail-fast'?: unknown; matrix?: { shard?: unknown[] } };
    };
    expect(JSON.stringify(job), 'a secret in the job').not.toMatch(/secrets\./);
    expect(job.strategy?.['fail-fast']).toBe(false);
    expect(job.strategy?.matrix?.shard?.length).toBeGreaterThan(1);
    const steps = job.steps;
    const run = stepIndex(
      steps,
      (s) =>
        /playwright test --config=playwright\.coverage\.config\.ts --shard=\$\{\{ matrix\.shard \}\}\/\$\{\{ strategy\.job-total \}\}/.test(
          s.run ?? '',
        ),
      'the Chromium tests on the coverage build, one shard each',
    );
    const convert = stepIndex(
      steps,
      (s) =>
        s.run?.trim() ===
        'node scripts/browser-coverage.ts coverage/browser coverage/browser.lcov',
      'the recordings turned into a report',
    );
    const upload = stepIndex(
      steps,
      (s) =>
        s.with?.path === 'coverage/browser.lcov' &&
        s.with['if-no-files-found'] === 'error',
      'the upload of the report',
    );
    expect([run, convert, upload]).toEqual(
      [run, convert, upload].sort((a, b) => a - b),
    );
  });

  it('SonarCloud reads the unit and browser reports joined, each having succeeded (#901)', () => {
    const all = jobs();
    const job = itemAt(all, 'joined-coverage');
    expect(needsOf(job)).toEqual(
      expect.arrayContaining(['coverage', 'browser-coverage']),
    );
    expect(job.if).toBe(itemAt(all, 'coverage').if);
    stepIndex(
      job.steps,
      (s) =>
        s.run?.trim() ===
        'node scripts/join-lcov.ts coverage/lcov.info reports/unit-lcov/lcov.info reports/browser-lcov-*/browser.lcov',
      'the join of the unit report and every shard’s',
    );
    const handed = job.steps.find((s) => s.with?.path === 'coverage/lcov.info');
    const read = itemAt(all, 'sonarcloud').steps.find((s) =>
      s.uses?.startsWith('actions/download-artifact@'),
    );
    expect(handed?.with?.name, 'the joined report is uploaded').toBe('lcov');
    expect(read?.with?.name, 'the report SonarCloud reads').toBe('lcov');
    expect(
      itemAt(all, 'coverage').steps.map((s) => s.with?.name),
      'the unit report keeps its own name',
    ).toContain('unit-lcov');
  });

  it('build-and-test needs the sonarcloud job, and a docs-only pull request skips it with the coverage it reads', async () => {
    expect(needsOf(itemAt(jobs(), 'build-and-test'))).toContain('sonarcloud');
    const { SKIPPED_WHEN_DOCS_ONLY } =
      await import('../../scripts/docs-only.mjs');
    expect(SKIPPED_WHEN_DOCS_ONLY).toContain('sonarcloud');
    for (const job of ['browser-coverage', 'joined-coverage']) {
      expect(needsOf(itemAt(jobs(), 'build-and-test'))).toContain(job);
      expect(SKIPPED_WHEN_DOCS_ONLY).toContain(job);
    }
  });

  it('the unit coverage run writes the lcov file the scan reads, and no HTML report for `astro check` to read', () => {
    const config = withoutCommentLines(
      readFileSync('vitest.config.ts', 'utf8'),
      '//',
    );
    expect(config).toMatch(/reporter:\s*\[[^\]]*'lcovonly'[^\]]*\]/);
  });

  it('the scanner settings are one file, naming this project, its coverage and the copy tables left out of duplication', () => {
    const settings = Object.fromEntries(
      withoutCommentLines(readFileSync('sonar-project.properties', 'utf8'), '#')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => [
          line.slice(0, line.indexOf('=')),
          line.slice(line.indexOf('=') + 1),
        ]),
    );
    expect(settings).toMatchObject({
      'sonar.host.url': 'https://sonarcloud.io',
      'sonar.organization': 'shyden-labs',
      'sonar.projectKey': 'shyden-labs_shyden.co.uk',
      'sonar.javascript.lcov.reportPaths': 'coverage/lcov.info',
      'sonar.sources': '.',
      'sonar.tests': 'tests',
      'sonar.exclusions': 'tests/**,docs/**',
    });
    expect(settings['sonar.cpd.exclusions']).toContain(
      'src/lib/legal/privacy.ts',
    );
  });
});

/**
 * #1281: a push to develop reuses its pull request's scan as the gate (#851),
 * so develop's own SonarCloud analysis went stale (2026-11-19, 24 commits
 * behind on 2026-11-25). Each push now scans the branch, in the pull request
 * scan's shape: coverage measured with no secret, the scan with no npm. Its
 * failure is a failed job report-failure names.
 */
describe('every push to develop leaves a SonarCloud analysis of that commit (#1281)', () => {
  type Step = {
    uses?: string;
    run?: string;
    if?: unknown;
    'continue-on-error'?: unknown;
    with?: Record<string, unknown>;
    env?: Record<string, unknown>;
  };
  type Job = {
    needs?: string | string[];
    if?: string;
    permissions?: Record<string, string>;
    steps: Step[];
  };
  const jobs = () =>
    (
      parseCleanYaml(workflow('deploy-dev.yml'), 'deploy-dev.yml') as {
        jobs: Record<string, Job>;
      }
    ).jobs;
  // SonarCloud records the analysis of `develop` alone on this plan, so a push
  // to `main` is never asked for one (#1458).
  const PUSH = "github.event_name == 'push' && github.ref_name == 'develop'";

  it('dev falls back when its verify job failed, was cancelled or timed out after a deploy (#1324)', () => {
    // GitHub reports a job that ran out of time as cancelled, and a run
    // with one counts as cancelled, so `!cancelled()` and a `failure`-only
    // test both skipped the fall-back on run 46052758644 and left dev
    // serving a change nothing verified.
    expect(itemAt(jobs(), 'fall-back').if).toBe(
      "always() && needs.deploy-dev.result == 'success' && " +
        "(needs.verify-dev.result == 'failure' || needs.verify-dev.result == 'cancelled')",
    );
  });

  it('a push-only coverage job holds no secret and hands over the lcov file alone', () => {
    const job = itemAt(jobs(), 'sonar-coverage');
    expect(job, 'a sonar-coverage job in deploy-dev.yml').toBeDefined();
    expect(job.if).toBe(PUSH);
    expect(JSON.stringify(job), 'a secret in the coverage job').not.toMatch(
      /secrets\./,
    );
    const runs = job.steps.map((s) => s.run?.trim());
    // No package's install script runs: SonarCloud S6505 on PR #1282, and the
    // coverage run measured green without them (4,798 tests, lcov written).
    expect(runs).toEqual(
      expect.arrayContaining([
        'npm ci --ignore-scripts',
        'npm run test:coverage',
      ]),
    );
    expect(runs, 'an npm ci that runs install scripts').not.toContain('npm ci');
    expect(
      job.steps.some(
        (s) =>
          /^actions\/upload-artifact@[0-9a-f]{40}$/.test(s.uses ?? '') &&
          s.with?.path === 'coverage/lcov.info',
      ),
      'the upload of coverage/lcov.info',
    ).toBe(true);
  });

  it('a push-only scan job runs no npm, scans with the token, and proves the analysis is of develop', () => {
    const job = itemAt(jobs(), 'sonar-branch');
    expect(job, 'a sonar-branch job in deploy-dev.yml').toBeDefined();
    expect(job.if).toBe(PUSH);
    expect([job.needs ?? []].flat()).toEqual(['sonar-coverage']);
    const steps = job.steps;
    expect(
      steps.filter((s) => /\bnpm\b|\bnpx\b/.test(s.run ?? '')),
      'a step that runs npm',
    ).toEqual([]);
    const at = (found: (s: Step) => boolean) => steps.findIndex(found);
    const download = at((s) =>
      /^actions\/download-artifact@[0-9a-f]{40}$/.test(s.uses ?? ''),
    );
    const scan = at((s) =>
      /^SonarSource\/sonarqube-scan-action@[0-9a-f]{40}$/.test(s.uses ?? ''),
    );
    const read = at(
      (s) =>
        s.run?.trim() ===
        'node scripts/sonar-verdict.mjs .scannerwork/report-task.txt',
    );
    expect([download, scan, read].every((i) => i >= 0)).toBe(true);
    expect([download < scan, scan < read]).toEqual([true, true]);
    expect(itemAt(steps, scan).with?.args).toBe(undefined);
    expect(itemAt(steps, scan).env?.SONAR_TOKEN).toBe(
      '${{ secrets.SONAR_TOKEN }}',
    );
    expect(itemAt(steps, read).env).toMatchObject({
      SONAR_TOKEN: '${{ secrets.SONAR_TOKEN }}',
      SONAR_BRANCH: 'develop',
    });
    expect(
      steps.filter(
        (s) => s.if !== undefined || s['continue-on-error'] !== undefined,
      ),
      'a step that can be skipped or swallowed',
    ).toEqual([]);
  });

  it('report-failure needs both, so a failed branch scan opens the deploy failure issue', () => {
    const needs = [itemAt(jobs(), 'report-failure').needs ?? []].flat();
    expect(needs).toEqual(
      expect.arrayContaining(['sonar-coverage', 'sonar-branch']),
    );
  });
});

// Screenshots alone: error-context.md carries the error, and a failed API
// call's error lists the headers it sent, the Access secret among them.
// GitHub masks a secret in a job log, never inside an artifact.
describe('a failed check against a deployed site uploads what it kept (#1233)', () => {
  type Step = {
    name?: string;
    run?: string;
    uses?: string;
    if?: string;
    with?: Record<string, unknown>;
  };
  it.each([
    ['deploy-dev.yml', 'playwright.dev.config.ts'],
    ['deploy-prod.yml', 'playwright.prod.config.ts'],
  ])(
    '%s keeps only the screenshots when its %s run fails, and warns if there are none',
    (file, config) => {
      const parsed = parseCleanYaml(workflow(file), file) as {
        jobs: Record<string, { steps?: Step[] }>;
      };
      const holders = Object.values(parsed.jobs).filter((job) =>
        (job.steps ?? []).some((s) =>
          (s.run ?? '').includes(`--config=${config}`),
        ),
      );
      expect(holders, `one job of ${file} runs ${config}`).toHaveLength(1);
      const steps = itemAt(holders, 0).steps ?? [];
      const run = steps.findIndex((s) =>
        (s.run ?? '').includes(`--config=${config}`),
      );
      const keep = steps.findIndex(
        (s) =>
          /^actions\/upload-artifact@[0-9a-f]{40}$/.test(s.uses ?? '') &&
          s.with?.path === 'test-results/**/*.png',
      );
      expect(keep, 'an upload of the screenshots alone').toBeGreaterThan(run);
      expect(itemAt(steps, keep).if).toBe('failure()');
      expect(itemAt(steps, keep).with?.['if-no-files-found']).toBe('warn');
    },
  );
});

describe('a failing Playwright shard keeps its traces', () => {
  type Step = {
    uses?: string;
    run?: string;
    if?: string;
    env?: Record<string, string>;
    with?: Record<string, unknown>;
  };
  // The capture shard writes its recordings inside EVIDENCE_DIR
  // (playwright.config.ts), so its traces live there, not in test-results/
  // (#1235: a WebKit failure in capture shard 5 left no trace to read).
  it.each([
    ['e2e', 'test-results/'],
    ['capture', 'capture-evidence/test-results/'],
  ])(
    'ci.yml job %s uploads %s when it fails, and warns if empty',
    (id, path) => {
      const ci = parseCleanYaml(workflow('ci.yml'), 'ci.yml') as {
        jobs: Record<string, { steps?: Step[] }>;
      };
      const steps = ci.jobs[id]?.steps ?? [];
      const run = steps.findIndex((s) =>
        (s.run ?? '').includes('npm run test:e2e'),
      );
      expect(run, `${id} runs the suite`).toBeGreaterThanOrEqual(0);
      const keep = steps.findIndex(
        (s) =>
          /^actions\/upload-artifact@[0-9a-f]{40}$/.test(s.uses ?? '') &&
          s.with?.path === path,
      );
      expect(keep, `an upload of ${path} after the run`).toBeGreaterThan(run);
      expect(itemAt(steps, keep).if).toBe('failure()');
      expect(itemAt(steps, keep).with?.['if-no-files-found']).toBe('warn');
      expect(String(itemAt(steps, keep).with?.name)).toMatch(
        /\$\{\{ matrix\.shard \}\}$/,
      );
    },
  );
});

describe('a workflow calls the installed tools, never npx (SonarCloud S8543, #1276)', () => {
  it('no workflow step runs npx, so a missing tool fails instead of downloading the newest release', () => {
    // `npx <tool>` runs the installed binary when there is one and otherwise
    // fetches whatever version the registry holds today: a broken install
    // would run an unpinned tool. `node_modules/.bin/<tool>` runs the version
    // the lockfile pinned, or fails.
    const runs = workflowYamlNames().flatMap((file) =>
      workflowJobs(workflow(file), file).flatMap((job) =>
        job.runs.map((run) => ({ where: `${file} ${job.id}`, run })),
      ),
    );
    const findings = runs.flatMap(({ where, run }) =>
      run
        .split('\n')
        .filter((line) => /\bnpx\b/.test(line))
        .map((line) => `${where}: ${line.trim()}`),
    );
    expect(
      searched(findings, { of: runs, what: 'workflow run steps' }),
    ).toEqual([]);
  });
});

describe('a workflow installs with no install scripts (SonarCloud S6505, #987)', () => {
  it('every npm ci in a workflow runs --ignore-scripts, so no dependency runs code at install', () => {
    // No package here needs its install script on CI: esbuild's and workerd's
    // only swap a JavaScript launcher for the binary, which the build, the
    // tests and the deploys never start (measured on #987), and fsevents is
    // macOS-only. Shyden ruled on 2026-11-25 that they are denied everywhere.
    const installs = workflowYamlNames().flatMap((file) =>
      workflowJobs(workflow(file), file).flatMap((job) =>
        job.runs.flatMap((run) =>
          run
            .split('\n')
            .filter((line) => /\bnpm (?:ci|install|i)\b/.test(line))
            .map((line) => ({ where: `${file} ${job.id}`, line: line.trim() })),
        ),
      ),
    );
    const withScripts = installs
      .filter(({ line }) => !/(?:^|\s)--ignore-scripts(?:\s|$)/.test(line))
      .map(({ where, line }) => `${where}: ${line}`);
    expect(
      searched(withScripts, {
        of: installs,
        what: 'npm installs in workflows',
      }),
    ).toEqual([]);
  });
});

/**
 * Every branch takes main in, and develop keeps main's history (#1375;
 * Shyden 2026-12-06, shyden-labs/repo-template#236). A pull request whose
 * branch lacks main fails `scope`, which build-and-test (required) stands for;
 * a push to develop that brings a merge commit not bringing in main fails the
 * dev deploy's gate before anything deploys.
 */
describe('main inside every branch, and inside develop (#1375)', () => {
  type Step = {
    name?: string;
    if?: string;
    run?: string;
    env?: Record<string, string>;
  };
  const stepsOf = (file: string, job: string): Step[] =>
    itemAt(
      (
        parseCleanYaml(workflow(file), file) as {
          jobs: Record<string, { steps: Step[] }>;
        }
      ).jobs,
      job,
    ).steps;

  it('a pull request whose branch lacks main fails `scope`, which build-and-test stands for', () => {
    const step = present(
      stepsOf('ci.yml', 'scope').find(
        (s) => s.name === 'The branch contains main',
      ),
      'step',
    );
    expect(
      step,
      "ci.yml's scope has no step 'The branch contains main'",
    ).toBeDefined();
    expect(step.if).toBe("${{ github.event_name == 'pull_request' }}");
    expect(step.env?.HEAD_SHA).toBe(
      '${{ github.event.pull_request.head.sha }}',
    );
    expect(step.run).toContain('compare/main...$HEAD_SHA');
    expect(step.run).toContain('behind_by');
    expect(jobNamed('ci.yml', 'build-and-test').needs).toContain('scope');
  });

  it('a push to develop with a merge commit that does not bring in main stops the dev deploy at its gate', () => {
    const steps = stepsOf('deploy-dev.yml', 'gate');
    const at = steps.findIndex(
      (s) => s.name === 'Refuse a merge commit that does not bring in main',
    );
    expect(
      at,
      "deploy-dev.yml's gate has no step 'Refuse a merge commit that does not bring in main'",
    ).toBeGreaterThanOrEqual(0);
    const step = itemAt(steps, at);
    expect(step.env).toEqual({
      BEFORE: '${{ github.event.before }}',
      AFTER: '${{ github.sha }}',
    });
    expect(step.run?.trim()).toBe(
      'git fetch --quiet origin main\nnode scripts/develop-history.mjs "$BEFORE" "$AFTER"',
    );
    // #1419: main is pushed to as well now, and the last move of develop to
    // main is exactly the merge commit this step refuses; it judges develop alone.
    expect(step.if).toBe("${{ github.ref_name == 'develop' }}");
    expect(jobNamed('deploy-dev.yml', 'deploy-dev').needs).toContain('gate');
  });
});

describe('a pass for another door is proved refused by a job Shyden starts by hand (#1262)', () => {
  const FILE = 'wrong-door.yml';

  it('is started by hand alone, in the dev environment, with the sign-in service token', () => {
    expect(workflowFileNames()).toContain(FILE);
    const on = (
      parseCleanYaml(workflow(FILE), FILE) as { on: Record<string, unknown> }
    ).on;
    expect(Object.keys(on)).toEqual(['workflow_dispatch']);
    const job = jobNamed(FILE, 'wrong-door');
    expect(job.environment).toBe('dev');
    expect([...job.secrets].sort()).toEqual([
      'DEV_SIGNIN_CLIENT_ID',
      'DEV_SIGNIN_CLIENT_SECRET',
    ]);
    expect(job.runs.join('\n').trim()).toBe('node scripts/wrong-door.mjs');
  });
});

describe('a release tag deploys TEST, smoke-checks it and makes a pre-release (#1375)', () => {
  const FILE = 'deploy-test.yml';
  type Step = {
    name?: string;
    if?: string;
    run?: string;
    env?: Record<string, string>;
  };
  const parsed = () =>
    parseCleanYaml(workflow(FILE), FILE) as {
      on: { push?: { tags?: string[] }; workflow_dispatch?: unknown };
      jobs: Record<string, { steps: Step[] }>;
    };
  const runsOf = (job: string) => jobNamed(FILE, job).runs.join('\n');

  it('a vX.Y.Z tag push deploys TEST, and so does a dispatch on any branch', () => {
    expect(workflowFileNames()).toContain(FILE);
    const on = parsed().on;
    expect(on.push).toEqual({ tags: ['v*.*.*'] });
    expect(on).toHaveProperty('workflow_dispatch');
  });

  it('a tag on neither develop nor main is refused before anything is built', () => {
    const steps = itemAt(parsed().jobs, 'deploy-test').steps;
    const refuse = steps.findIndex(
      (s) => s.name === 'Refuse a tag on neither develop nor main',
    );
    const build = steps.findIndex((s) =>
      s.run?.trim().startsWith('npm run build'),
    );
    expect(refuse, 'no refusal step').toBeGreaterThanOrEqual(0);
    expect(build, 'no build step').toBeGreaterThan(refuse);
    const run = itemAt(steps, refuse).run ?? '';
    expect(run).toContain(
      'git merge-base --is-ancestor "$TAG^{commit}" origin/develop',
    );
    expect(run).toContain(
      'git merge-base --is-ancestor "$TAG^{commit}" origin/main',
    );
    expect(itemAt(steps, refuse).if).toBe("${{ github.ref_type == 'tag' }}");
  });

  it('TEST is built as production is, and deployed to its own Worker and database', () => {
    const job = jobNamed(FILE, 'deploy-test');
    expect(job.environment).toBe('dev');
    const runs = runsOf('deploy-test');
    expect(runs).toContain('npm run build -- --mode test');
    expect(runs).toContain(`node scripts/placeholders.mjs ${BUILT_SITE}`);
    expect(runs).toContain(
      'node_modules/.bin/cf deploy --prebuilt --mode test',
    );
  });

  it('TEST is smoke-checked in a real browser after the deploy, at test.shyden.co.uk', () => {
    const job = jobNamed(FILE, 'smoke-test');
    expect(job.needs).toContain('deploy-test');
    const step = present(
      itemAt(parsed().jobs, 'smoke-test').steps.find((s) =>
        s.run?.includes('--config=playwright.prod.config.ts'),
      ),
      'step',
    );
    expect(step, 'no smoke step').toBeDefined();
    expect(step.env?.WEB_BASE_URL).toBe('https://test.shyden.co.uk');
  });

  it('a tag, once TEST passes its smoke, becomes a pre-release with both change logs', () => {
    const job = jobNamed(FILE, 'pre-release');
    expect(job.needs).toEqual(
      expect.arrayContaining(['deploy-test', 'smoke-test']),
    );
    expect(job.condition).toBe("github.ref_type == 'tag'");
    const runs = runsOf('pre-release');
    expect(runs).toContain(
      'node scripts/changelog.mjs pre "$TAG" release-notes.md',
    );
    expect(runs).toContain(
      'gh release create "$TAG" --verify-tag --prerelease --title "$TAG" --notes-file release-notes.md',
    );
  });
});

describe('main is safe to merge into (#1419, repo-template adopting.md switch step 2)', () => {
  it('a push to develop or to main deploys dev', () => {
    const on = (
      parseCleanYaml(workflow('deploy-dev.yml'), 'deploy-dev.yml') as {
        on: { push?: { branches?: string[] } };
      }
    ).on;
    expect(on.push).toEqual({ branches: ['develop', 'main'] });
  });

  it('no workflow tags or publishes a release on a push to main', () => {
    const onPushToMain = workflowFileNames().filter((file) => {
      const on = (
        parseCleanYaml(workflow(file), file) as {
          on?: { push?: { branches?: string[] } };
        }
      ).on;
      return on?.push?.branches?.includes('main') ?? false;
    });
    expect(onPushToMain).toEqual(['deploy-dev.yml']);
    expect(workflowFileNames()).not.toContain('release-tag.yml');
  });
});

/**
 * Each environment is its own Worker (#1419 Phase 4): the deploy builds in
 * that environment's mode, because the build output records the mode and the
 * Worker, bindings and database it picks from `cloudflare.config.ts`, then
 * `cf deploy --prebuilt` uploads exactly that output. A deploy that built in
 * another mode would bind another environment's database.
 */
describe('each environment deploys its own Worker with cf, built in its mode', () => {
  const DEPLOYS = [
    { file: 'deploy-dev.yml', job: 'deploy-dev', mode: 'dev' },
    { file: 'deploy-test.yml', job: 'deploy-test', mode: 'test' },
    { file: 'deploy-prod.yml', job: 'deploy-prod', mode: 'production' },
  ] as const;

  for (const { file, job, mode } of DEPLOYS) {
    it(`${file} builds in ${mode} mode, then deploys that build to ${mode}`, () => {
      const runs = jobNamed(file, job).runs;
      const build = runs.findIndex(
        (run) => run.trim() === `npm run build -- --mode ${mode}`,
      );
      const deploy = runs.findIndex(
        (run) =>
          run.trim() ===
          `node_modules/.bin/cf deploy --prebuilt --mode ${mode}`,
      );
      expect(
        build,
        `${file} ${job} builds in no ${mode} mode`,
      ).toBeGreaterThanOrEqual(0);
      expect(
        deploy,
        `${file} ${job} deploys no prebuilt ${mode} build`,
      ).toBeGreaterThan(build);
    });
  }

  // Shyden's ruling, 2026-12-18 (#1419, Cloudflare's Pages-to-Workers guide):
  // the dev Worker is verified on its own workers.dev address until the
  // front door moves dev.shyden.co.uk onto it; until then that hostname
  // still serves the last Pages build, so checking it would prove nothing.
  it("dev is verified at the dev Worker's own address until dev.shyden.co.uk moves onto it", () => {
    const verify = parseCleanYaml(
      workflow('deploy-dev.yml'),
      'deploy-dev.yml',
    ) as {
      jobs: Record<
        string,
        { steps?: { name?: string; env?: Record<string, unknown> }[] }
      >;
    };
    const step = present(
      Object.values(verify.jobs)
        .flatMap((job) => job.steps ?? [])
        .find((each) => each.name === 'Sanity-check the live dev site'),
      'step',
    );
    expect(step, 'deploy-dev.yml has no sanity step').toBeDefined();
    expect(step.env?.WEB_BASE_URL).toBe(
      'https://shyden-site-dev.shyden-labs-dev.workers.dev',
    );
  });

  it('no workflow names a Pages project, deploy or rollback any more', () => {
    const pagesWords = workflowYamlNames().filter((name) =>
      /pages deploy|--project-name|scripts\/pages(-runtime)?\.mjs/.test(
        withoutCommentLines(workflow(name)),
      ),
    );
    expect(pagesWords).toEqual([]);
  });
});
