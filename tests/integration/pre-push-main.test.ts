import { SH } from '../../scripts/programs.mjs';
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { scratchGit, scratchGitEnv } from '../git-env';

/**
 * Every branch takes main in before its checks (#1375; Shyden 2026-12-06,
 * shyden-labs/repo-template#236): the pre-push hook merges origin/main into a
 * branch that lacks it, by a merge, never a rebase, and stops the push, so the
 * checks run on the merged code. Run on the real hook, in scratch repositories,
 * with HOME a scratch folder so the machine-wide queue is not taken.
 */

const HOOK = resolve('.githooks/pre-push');
const made: string[] = [];

afterEach(() => {
  for (const dir of made.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

const scratch = (name: string): string => {
  const dir = mkdtempSync(join(tmpdir(), `pre-push-main-${name}-`));
  made.push(dir);
  return dir;
};

/** A remote with main, and a clone on a branch cut before main moved on. */
const branchBehindMain = () => {
  const remote = scratch('remote');
  scratchGit(remote)(['init', '-q', '--bare', '-b', 'main']);

  const writer = scratch('writer');
  const w = scratchGit(writer);
  w(['init', '-q', '-b', 'main']);
  w(['config', 'user.email', 'test@example.invalid']);
  w(['config', 'user.name', 'Test']);
  writeFileSync(join(writer, 'a.txt'), 'a\n');
  w(['add', 'a.txt']);
  w(['commit', '-q', '-m', 'first']);
  w(['remote', 'add', 'origin', remote]);
  w(['push', '-q', 'origin', 'main']);

  const clone = scratch('clone');
  const c = scratchGit(clone);
  c(['clone', '-q', remote, '.']);
  c(['config', 'user.email', 'test@example.invalid']);
  c(['config', 'user.name', 'Test']);
  c(['checkout', '-q', '-b', 'feature']);
  writeFileSync(join(clone, 'b.txt'), 'b\n');
  c(['add', 'b.txt']);
  c(['commit', '-q', '-m', 'feature work']);

  // main moves on after the branch was cut.
  writeFileSync(join(writer, 'c.txt'), 'c\n');
  w(['add', 'c.txt']);
  w(['commit', '-q', '-m', 'live fix']);
  w(['push', '-q', 'origin', 'main']);
  const mainHead = w(['rev-parse', 'HEAD']).trim();

  return { clone, c, mainHead };
};

const runHook = (dir: string) =>
  spawnSync(SH, [HOOK, 'origin', 'unused'], {
    cwd: dir,
    encoding: 'utf8',
    input: 'refs/heads/feature 1 refs/heads/feature 0\n',
    env: {
      ...scratchGitEnv(process.env),
      HOME: scratch('home'),
      TEST_LOCK_HELD: '',
    },
  });

describe('the pre-push hook takes main in (#1375)', () => {
  it('merges origin/main into a branch that lacks it, then stops the push', () => {
    const { clone, c, mainHead } = branchBehindMain();
    const result = runHook(clone);

    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain('merged origin/main into this branch');
    // The branch now holds main, by a merge commit (two parents), not a rebase.
    // `merge-base --is-ancestor` exits 1 when main is not inside, which throws.
    expect(() =>
      c(['merge-base', '--is-ancestor', mainHead, 'HEAD']),
    ).not.toThrow();
    expect(
      c(['rev-list', '--parents', '-1', 'HEAD']).trim().split(' '),
    ).toHaveLength(3);
  });

  it('names a merge that stops on a conflict, and pushes nothing', () => {
    const { clone, c } = branchBehindMain();
    // The branch changes the same line main changed.
    writeFileSync(join(clone, 'c.txt'), 'not c\n');
    c(['add', 'c.txt']);
    c(['commit', '-q', '-m', 'clash']);

    const result = runHook(clone);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'merging origin/main into this branch stopped',
    );
  });
});
