/**
 * A pass made for another product's dev door is refused by dev.shyden.co.uk
 * (#1262; Shyden's choice, 2026-12-06: a one-off job he starts by hand, so his
 * own browser's pass is never touched). It mints a throwaway machine pass for
 * dev.yaweloidle.com with the job's Cloudflare Access service token, posts it
 * to dev.shyden.co.uk's accept path from the sign-in's origin, as the sign-in
 * page's own form would, and passes only on a 401 that sets no cookie. The
 * pass is never printed.
 *
 *   ACCESS_CLIENT_ID=… ACCESS_CLIENT_SECRET=… node scripts/wrong-door.mjs
 *
 * Run by `.github/workflows/wrong-door.yml`, in the `dev` environment.
 *
 * @typedef {object} Deps
 * @property {typeof globalThis.fetch} fetch
 * @property {(line: string) => void} log
 */

const SIGNIN = 'https://dev-signin.shyden.co.uk';
const OTHER_DOOR = 'dev.yaweloidle.com';
const DOOR = 'dev.shyden.co.uk';

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} [deps]
 * @returns {Promise<number>}
 */
export async function main(env, deps = realDeps()) {
  const id = env.ACCESS_CLIENT_ID;
  const secret = env.ACCESS_CLIENT_SECRET;
  if (!id || !secret) {
    deps.log(
      '::error title=No service token::set ACCESS_CLIENT_ID and ACCESS_CLIENT_SECRET',
    );
    return 1;
  }
  const minted = await deps.fetch(`${SIGNIN}/machine?for=${OTHER_DOOR}`, {
    method: 'POST',
    headers: { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret },
    redirect: 'manual',
  });
  if (minted.status !== 200) {
    deps.log(
      `::error title=No machine pass::the dev sign-in refused a pass for ${OTHER_DOOR}: HTTP ${minted.status}`,
    );
    return 1;
  }
  /** @type {unknown} */
  const issued = await minted.json();
  const { pass } = /** @type {{ pass: string }} */ (issued);
  const answer = await deps.fetch(`https://${DOOR}/__devpass/accept`, {
    method: 'POST',
    headers: {
      Origin: SIGNIN,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ pass, back: '/' }).toString(),
    redirect: 'manual',
  });
  const cookie =
    answer.headers.get('set-cookie') === null
      ? 'no cookie set'
      : 'a cookie set';
  const said = `HTTP ${answer.status}, ${cookie}`;
  if (answer.status === 401 && cookie === 'no cookie set') {
    deps.log(`${DOOR} refused a pass made for ${OTHER_DOOR}: ${said}`);
    return 0;
  }
  deps.log(
    `::error title=Wrong door let in::${DOOR} did not refuse a pass made for ${OTHER_DOOR}: ${said}`,
  );
  return 1;
}

/** @returns {Deps} */
function realDeps() {
  return {
    fetch: globalThis.fetch,
    log: (line) => {
      console.log(line);
    },
  };
}

if (import.meta.main) process.exit(await main(process.env));
