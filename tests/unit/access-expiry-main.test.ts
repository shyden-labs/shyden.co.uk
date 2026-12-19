import { afterEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../scripts/access-expiry.mjs';
import { FAILURE_TITLE } from '../../src/lib/access-expiry';

/**
 * The entry point of scripts/access-expiry.mjs, with its two jobs stood in: which
 * one an argument list runs, the usage it refuses, and the one line a
 * failure prints before the non-zero exit.
 */
describe('access-expiry main(): one job per argument list', () => {
  afterEach(() => vi.restoreAllMocks());

  const jobs = () => ({
    check: vi.fn(async () => {}),
    reportFailure: vi.fn(async () => {}),
  });

  it('runs the check with no argument', async () => {
    const run = jobs();
    expect(await main([], run)).toBe(0);
    expect(run.check).toHaveBeenCalledOnce();
    expect(run.reportFailure).not.toHaveBeenCalled();
  });

  it('reports the failure when asked to', async () => {
    const run = jobs();
    expect(await main(['report-failure'], run)).toBe(0);
    expect(run.reportFailure).toHaveBeenCalledOnce();
    expect(run.check).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown mode', ['report']],
    ['a second argument', ['report-failure', 'extra']],
  ])('refuses %s with the usage, running nothing', async (_, argv) => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const run = jobs();
    expect(await main(argv, run)).toBe(2);
    expect(said).toHaveBeenCalledWith(
      'usage: node scripts/access-expiry.mjs [report-failure]',
    );
    expect(run.check).not.toHaveBeenCalled();
    expect(run.reportFailure).not.toHaveBeenCalled();
  });

  it("prints a failed job's message and exits 1", async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const run = jobs();
    run.check.mockRejectedValueOnce(new Error('the list did not arrive'));
    expect(await main([], run)).toBe(1);
    expect(said).toHaveBeenCalledWith('✗ the list did not arrive');
  });
});

describe('access-expiry report-failure: the notice already open is found on any page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reads past a full first page and comments on the second page's notice", async () => {
    const API = 'https://api.example.test';
    for (const [name, value] of Object.entries({
      GITHUB_API_URL: API,
      GITHUB_SERVER_URL: 'https://github.example.test',
      GITHUB_REPOSITORY: 'owner/repo',
      GITHUB_TOKEN: 'a-token',
      GITHUB_RUN_ID: '42',
    }))
      vi.stubEnv(name, value);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const issue = (number: number, title: string) => ({
      number,
      title,
      state: 'open',
      user: { login: 'github-actions[bot]' },
      assignees: [{ login: 'ShydenMcM' }],
    });
    const pages: Record<string, unknown> = {
      '1': Array.from({ length: 100 }, (_, at) => issue(at + 1, 'another')),
      '2': [issue(101, FAILURE_TITLE)],
    };
    const posted: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL, init?: RequestInit) => {
        const url = new URL(input);
        if (init?.method === 'POST') posted.push(url.pathname);
        const page = url.searchParams.get('page');
        return Promise.resolve(
          Response.json(
            page === null ? issue(101, FAILURE_TITLE) : pages[page],
          ),
        );
      }),
    );
    expect(await main(['report-failure'])).toBe(0);
    expect(posted).toEqual(['/repos/owner/repo/issues/101/comments']);
  });
});
