import { describe, expect, it } from 'vitest';
import { main, type Deps } from '../../scripts/wrong-door.mjs';

/**
 * #1262: a pass made for another product's dev door is refused by
 * dev.shyden.co.uk. The script mints a throwaway machine pass for
 * dev.yaweloidle.com, posts it to dev.shyden.co.uk's accept path with the
 * sign-in's Origin, and passes only on a 401 that sets no cookie. The pass is
 * never printed. fetch is stood in: a unit test reaches no network.
 */

const PASS = 'header.payload.signature';
const ENV = { ACCESS_CLIENT_ID: 'id', ACCESS_CLIENT_SECRET: 'secret' };

type Answer = { status: number; body?: unknown; cookie?: string };

function deps(mint: Answer, accept: Answer) {
  const calls: { url: string; init: RequestInit }[] = [];
  const lines: string[] = [];
  const answer = ({ status, body, cookie }: Answer) => ({
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'set-cookie' ? (cookie ?? null) : null,
    },
    json: () => Promise.resolve(body),
  });
  const d: Deps = {
    fetch: ((url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Promise.resolve(answer(url.includes('/machine') ? mint : accept));
    }) as unknown as typeof globalThis.fetch,
    log: (line) => lines.push(line),
  };
  return { d, calls, lines };
}

describe('a pass for another door is refused by dev.shyden.co.uk (#1262)', () => {
  it("mints a machine pass for Yawelo Idle's door with the job's service token", async () => {
    const { d, calls } = deps(
      { status: 200, body: { pass: PASS } },
      { status: 401 },
    );
    await main(ENV, d);
    expect(calls[0]).toEqual({
      url: 'https://dev-signin.shyden.co.uk/machine?for=dev.yaweloidle.com',
      init: {
        method: 'POST',
        headers: {
          'CF-Access-Client-Id': 'id',
          'CF-Access-Client-Secret': 'secret',
        },
        redirect: 'manual',
      },
    });
  });

  it("posts that pass to dev.shyden.co.uk's accept path from the sign-in's origin", async () => {
    const { d, calls } = deps(
      { status: 200, body: { pass: PASS } },
      { status: 401 },
    );
    await main(ENV, d);
    expect(calls[1]?.url).toBe('https://dev.shyden.co.uk/__devpass/accept');
    expect(calls[1]?.init.method).toBe('POST');
    expect(calls[1]?.init.redirect).toBe('manual');
    expect(calls[1]?.init.headers).toEqual({
      Origin: 'https://dev-signin.shyden.co.uk',
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    expect(String(calls[1]?.init.body as URLSearchParams)).toBe(
      new URLSearchParams({ pass: PASS, back: '/' }).toString(),
    );
  });

  it('passes on a 401 that sets no cookie, never printing the pass', async () => {
    const { d, lines } = deps(
      { status: 200, body: { pass: PASS } },
      { status: 401 },
    );
    expect(await main(ENV, d)).toBe(0);
    expect(lines).toEqual([
      'dev.shyden.co.uk refused a pass made for dev.yaweloidle.com: HTTP 401, no cookie set',
    ]);
    expect(lines.join('\n')).not.toContain(PASS);
  });

  it.each([
    [{ status: 303, cookie: 'dev_pass=x' }, 'HTTP 303, a cookie set'],
    [{ status: 401, cookie: 'dev_pass=x' }, 'HTTP 401, a cookie set'],
    [{ status: 200 }, 'HTTP 200, no cookie set'],
  ])(
    'fails when the door answers %j, naming what it did',
    async (accept, said) => {
      const { d, lines } = deps({ status: 200, body: { pass: PASS } }, accept);
      expect(await main(ENV, d)).toBe(1);
      expect(lines).toEqual([
        `::error title=Wrong door let in::dev.shyden.co.uk did not refuse a pass made for dev.yaweloidle.com: ${said}`,
      ]);
    },
  );

  it('fails naming the status when the sign-in refuses to mint, posting nothing', async () => {
    const { d, calls, lines } = deps({ status: 403 }, { status: 401 });
    expect(await main(ENV, d)).toBe(1);
    expect(calls).toHaveLength(1);
    expect(lines).toEqual([
      '::error title=No machine pass::the dev sign-in refused a pass for dev.yaweloidle.com: HTTP 403',
    ]);
  });

  it('refuses to run without the service token, calling nothing', async () => {
    const { d, calls, lines } = deps({ status: 200 }, { status: 401 });
    expect(await main({}, d)).toBe(1);
    expect(calls).toEqual([]);
    expect(lines).toEqual([
      '::error title=No service token::set ACCESS_CLIENT_ID and ACCESS_CLIENT_SECRET',
    ]);
  });
});
