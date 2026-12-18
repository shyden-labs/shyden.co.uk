import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { realDeps } from '../../scripts/develop-history.mjs';
import { GIT } from '../../scripts/programs.mjs';

/**
 * The git `develop-history.mjs` really runs (#1375): which commits a push
 * brought, and whether a merge's second side holds main's commits that the
 * first lacks. git is stood in, so no process starts.
 */

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }));
const exec = vi.mocked(execFileSync);

afterEach(() => {
  exec.mockReset();
  vi.restoreAllMocks();
});

const OPTIONS = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };

describe("develop-history's git", () => {
  it('runs git by its absolute path and hands back what it printed', () => {
    exec.mockReturnValueOnce('a b\n');
    expect(realDeps().git(['rev-list', '--parents', '-1', 'x'])).toBe('a b\n');
    expect(exec.mock.calls).toEqual([
      [GIT, ['rev-list', '--parents', '-1', 'x'], OPTIONS],
    ]);
  });

  it("says a merge brings main in when the merged side holds main's commits develop lacks", () => {
    exec.mockReturnValueOnce('base\n').mockReturnValueOnce('2\n');
    expect(realDeps().bringsFromMain('first', 'second')).toBe(true);
    expect(exec.mock.calls).toEqual([
      [GIT, ['merge-base', 'second', 'origin/main'], OPTIONS],
      [GIT, ['rev-list', '--count', 'base', '^first'], OPTIONS],
    ]);
  });

  it('says it does not when every main commit on the merged side is already in develop', () => {
    exec.mockReturnValueOnce('base\n').mockReturnValueOnce('0\n');
    expect(realDeps().bringsFromMain('first', 'second')).toBe(false);
  });

  it('says it does not when the merged side shares no history with main (git exits 1)', () => {
    exec.mockImplementationOnce(() => {
      throw Object.assign(new Error('no merge base'), { status: 1 });
    });
    expect(realDeps().bringsFromMain('first', 'second')).toBe(false);
  });

  it('hands on any other git failure', () => {
    const broken = Object.assign(new Error('not a git repository'), {
      status: 128,
    });
    exec.mockImplementationOnce(() => {
      throw broken;
    });
    expect(() => realDeps().bringsFromMain('first', 'second')).toThrow(broken);
  });

  it('logs each line to the job log', () => {
    const said = vi.spyOn(console, 'log').mockImplementation(() => {});
    realDeps().log('a line');
    expect(said.mock.calls).toEqual([['a line']]);
  });
});
