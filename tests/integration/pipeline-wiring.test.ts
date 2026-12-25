import { BASH } from '../../scripts/programs.mjs';
import { present } from '../../src/lib/present';
import { describe, it, expect } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nonEmpty } from '../source-files';
import { parseCleanYaml } from '../workflow-jobs';

const WORKFLOWS = '.github/workflows';
const workflow = (name: string) => readFileSync(join(WORKFLOWS, name), 'utf8');

describe('the deploy pipeline runs what it claims to', () => {
  // ---- the rollback's dry run (#241, Shyden's decision 2026-09-19) --------
  //
  // `prod` accepts release tags alone, so the rollback's secrets can only be
  // proved from a tag, and rolling prod back to prove them is no proof anyone
  // wants. A dry run runs the real job. It checks that both secrets are set,
  // then finds the deployment it would promote with a read-only call that
  // needs the token to reach shyden-site. It skips only the one step that
  // changes what prod serves. The steps' scripts are RUN here, in bash as the
  // runner runs them, never matched as text.
  type RollbackStep = {
    id?: string;
    name?: string;
    if?: unknown;
    run?: string;
    env?: Record<string, unknown>;
  };
  type RollbackWorkflow = {
    on?: { workflow_dispatch?: { inputs?: Record<string, unknown> } };
    jobs?: { rollback?: { steps?: RollbackStep[] } };
  };
  const rollbackWorkflow = () =>
    parseCleanYaml(
      workflow('rollback.yml'),
      'rollback.yml',
    ) as RollbackWorkflow;
  const rollbackSteps = (): RollbackStep[] =>
    nonEmpty(
      rollbackWorkflow().jobs?.rollback?.steps ?? [],
      'steps in the rollback job',
    );
  const rollbackStep = (name: string): RollbackStep => {
    const step = present(
      rollbackSteps().find((each) => each.name === name),
      'step',
    );
    expect(step, `rollback.yml has no step named '${name}'`).toBeDefined();
    return step;
  };

  // A step's script as the runner runs it: bash with -eo pipefail and no
  // profile, given only the env named here and a RUNNER_TEMP of its own.
  // `https_proxy` points at a closed port, so a script that reaches for the
  // network fails on the spot rather than calling Cloudflare. And
  // `cloudflareApi`, the base URL of a stand-in Cloudflare API (see
  // `standIn` below), is handed to the script as CLOUDFLARE_API_BASE, which
  // scripts/worker-deployments.mjs reads in place of the real one (#1419).
  const runStep = (
    step: RollbackStep,
    env: Record<string, string>,
    cloudflareApi?: string,
  ) => {
    const script = step.run ?? '';
    expect(script, `${String(step.name)} runs no script`).not.toBe('');
    expect(script, 'an expression reaches a script through env').not.toMatch(
      /\$\{\{/,
    );
    const dir = mkdtempSync(join(tmpdir(), 'rollback-step-'));
    const outputs = join(dir, 'outputs');
    writeFileSync(outputs, '');
    try {
      const run = spawnSync(
        BASH,
        ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script],
        {
          encoding: 'utf8',
          timeout: 10_000,
          env: {
            PATH: process.env.PATH ?? '',
            https_proxy: 'http://127.0.0.1:9',
            HTTPS_PROXY: 'http://127.0.0.1:9',
            // Unreachable unless a stand-in is given: a closed port.
            CLOUDFLARE_API_BASE: cloudflareApi ?? 'http://127.0.0.1:9',
            GITHUB_OUTPUT: outputs,
            RUNNER_TEMP: dir,
            ...env,
          },
        },
      );
      return {
        status: run.status,
        log: `${run.stdout}${run.stderr}`,
        outputs: readFileSync(outputs, 'utf8'),
      };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  // A stand-in Cloudflare API in a process of its own, since a step runs
  // synchronously: it answers every request with `answer`, and prints its
  // port when it listens.
  const standIn = async (answer: unknown) => {
    const body = JSON.stringify(JSON.stringify(answer));
    const child = spawn(process.execPath, [
      '-e',
      `const http = require('node:http');
       const server = http.createServer((_, response) => {
         response.writeHead(200, { 'content-type': 'application/json' });
         response.end(${body});
       });
       server.listen(0, '127.0.0.1', () => console.log(server.address().port));`,
    ]);
    const port = await new Promise<string>((resolve, reject) => {
      child.stdout.once('data', (chunk) => {
        resolve(String(chunk).trim());
      });
      child.once('error', reject);
    });
    return {
      base: `http://127.0.0.1:${port}`,
      [Symbol.dispose]: () => child.kill(),
    };
  };

  const CLOUDFLARE_ENV = {
    CLOUDFLARE_API_TOKEN: '${{ secrets.CLOUDFLARE_API_TOKEN }}',
    CLOUDFLARE_ACCOUNT_ID: '${{ secrets.CLOUDFLARE_ACCOUNT_ID }}',
  };
  const TOKEN = 'token-value-never-printed';
  const ACCOUNT = 'account-value-never-printed';

  it('a rollback stops before Cloudflare when either secret is missing, and never prints one (#241)', () => {
    const check = rollbackStep('Check the secrets are set');
    expect(check.env).toEqual(CLOUDFLARE_ENV);
    const both = runStep(check, {
      CLOUDFLARE_API_TOKEN: TOKEN,
      CLOUDFLARE_ACCOUNT_ID: ACCOUNT,
    });
    expect(both.status, both.log).toBe(0);
    expect(both.log).toMatch(/^CLOUDFLARE_API_TOKEN: present$/m);
    expect(both.log).toMatch(/^CLOUDFLARE_ACCOUNT_ID: present$/m);
    expect(both.log).not.toContain(TOKEN);
    expect(both.log).not.toContain(ACCOUNT);
    // An empty secret is what the runner hands a job that cannot read it, and
    // an unset one is checked as well.
    const empty = runStep(check, {
      CLOUDFLARE_API_TOKEN: '',
      CLOUDFLARE_ACCOUNT_ID: ACCOUNT,
    });
    expect(empty.status).not.toBe(0);
    expect(empty.log).toMatch(/^::error::CLOUDFLARE_API_TOKEN: absent\. /m);
    const unset = runStep(check, { CLOUDFLARE_API_TOKEN: TOKEN });
    expect(unset.status).not.toBe(0);
    expect(unset.log).toMatch(/^::error::CLOUDFLARE_ACCOUNT_ID: absent\. /m);
  });

  it('the find step passes on a version id and refuses anything that could reshape the call (#241, #1419)', async () => {
    const find = rollbackStep('Find the version to roll back to');
    expect(find.id).toBe('find');
    expect(find.env).toEqual({
      ...CLOUDFLARE_ENV,
      TARGET_ID: '${{ inputs.version_id }}',
      DRY_RUN: '${{ inputs.dry_run }}',
    });
    // The script checks the account's shape, so these runs give a real one.
    const credentials = {
      CLOUDFLARE_API_TOKEN: TOKEN,
      CLOUDFLARE_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
    };
    const LIVE = '6f1c2a3b-0d4e-4f5a-9b6c-7d8e9f0a1b2c';
    const BAD = '1f1c2a3b-0d4e-4f5a-9b6c-7d8e9f0a1b2c';
    const GOOD = '2f1c2a3b-0d4e-4f5a-9b6c-7d8e9f0a1b2c';
    const NAMED = '3f1c2a3b-0d4e-4f5a-9b6c-7d8e9f0a1b2c';
    const at = (id: string) => ({
      strategy: 'percentage',
      versions: [{ version_id: id, percentage: 100 }],
    });
    // Newest first: LIVE is a rollback to an earlier deploy of itself, past
    // the bad build, so the version before LIVE's first deploy is GOOD.
    using cloudflare = await standIn({
      success: true,
      result: { deployments: [at(LIVE), at(BAD), at(LIVE), at(GOOD)] },
    });
    const real = { ...credentials, DRY_RUN: 'false' };
    const dry = { ...credentials, DRY_RUN: 'true' };
    // The fast fallback: a named version on a real run reads nothing, so it
    // goes through with Cloudflare's API shut off entirely.
    const named = runStep(find, { ...real, TARGET_ID: NAMED });
    expect(named.status, named.log).toBe(0);
    expect(named.outputs).toBe(`target=${NAMED}\n`);
    // A dry run reads, as the proof that the token reaches shyden-site: shut
    // off it fails, and given the API it passes.
    const dryShut = runStep(find, { ...dry, TARGET_ID: NAMED });
    expect(dryShut.status).not.toBe(0);
    expect(dryShut.outputs).toBe('');
    const dryRead = runStep(
      find,
      { ...dry, TARGET_ID: NAMED },
      cloudflare.base,
    );
    expect(dryRead.status, dryRead.log).toBe(0);
    expect(dryRead.outputs).toBe(`target=${NAMED}\n`);
    // Read, a requested version that is already live is refused by name.
    const live = runStep(find, { ...dry, TARGET_ID: LIVE }, cloudflare.base);
    expect(live.status).not.toBe(0);
    expect(live.log).toMatch(
      new RegExp(
        `^::error::version_id ${LIVE} is the live version: rolling back to it would change nothing\\.$`,
        'm',
      ),
    );
    expect(live.outputs).toBe('');
    // No id: the version deployed before the live one first was.
    const chosen = runStep(find, { ...real, TARGET_ID: '' }, cloudflare.base);
    expect(chosen.status, chosen.log).toBe(0);
    expect(chosen.outputs).toBe(`target=${GOOD}\n`);
    // A path that climbs out of the Worker, a second output line, a space:
    // refused by shape on the fast path, with nothing read.
    for (const bad of ['../../dns_records', `${NAMED}\ntarget=other`, 'a b']) {
      const run = runStep(find, { ...real, TARGET_ID: bad });
      expect(run.status, JSON.stringify(bad)).not.toBe(0);
      expect(run.outputs, JSON.stringify(bad)).toBe('');
    }
    // No id and no Cloudflare: the lookup fails, and no target is handed on.
    const unreachable = runStep(find, { ...real, TARGET_ID: '' });
    expect(unreachable.status).not.toBe(0);
    expect(unreachable.outputs).toBe('');
  });

  it('the promote step takes its target from the find step, and stops if there is none (#241)', () => {
    const promote = rollbackStep('Promote it');
    expect(promote.env).toEqual({
      ...CLOUDFLARE_ENV,
      TARGET: '${{ steps.find.outputs.target }}',
    });
    const run = runStep(promote, {
      CLOUDFLARE_API_TOKEN: TOKEN,
      CLOUDFLARE_ACCOUNT_ID: ACCOUNT,
      TARGET: '',
    });
    expect(run.status).not.toBe(0);
    // Stopped by its own guard, not by the script failing to reach Cloudflare.
    expect(run.log).toMatch(/^::error::No version to roll back to: /m);
  });
});
