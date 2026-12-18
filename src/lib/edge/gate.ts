/**
 * The gate in front of every request to the site's Worker (#1419; it was
 * Pages' `functions/_middleware.js`). The Worker runs it before static assets
 * (`assets.runWorkerFirst`), so it stands in front of every file.
 *
 * In production it lets everything through but its private paths, which need
 * a Cloudflare Access sign-in (#781). Everywhere else it:
 *   1. Serves `/robots.txt` with `Disallow: /` before the sign-in, so
 *      crawlers see the block rather than a 401.
 *   2. Gates every other request behind the DEV pass (#1262 AC2,
 *      `dev-door.ts`): a page visitor without one is sent to sign in,
 *      anything else gets 401.
 *   3. Marks every response `X-Robots-Tag: noindex, nofollow, noarchive`.
 *
 * Production is the `production` environment (Twelve-Factor config: each
 * mode's `ENVIRONMENT` binding, so a production build answers as production
 * wherever it runs) or the production hostname. The www redirect and the
 * moved page answer first, on every host.
 *
 * Pure logic lives in `lockdown.js`, `dev-door.ts` and `access.js`; this
 * file is the plumbing.
 */
import {
  isProdHostname,
  wwwRedirectLocation,
  legacyPathRedirectLocation,
  blockingRobotsBody,
  noIndexHeaderValue,
} from './lockdown.js';
import { devGate, passKeys } from './dev-door.ts';
import { accessOk, privatePath } from './access.js';

export interface GateContext {
  request: Request;
  env: Record<string, string | undefined>;
  /** What the request reaches once the gate lets it through. */
  next: (request?: Request) => Promise<Response>;
}

const redirect = (location: string) =>
  new Response(null, { status: 301, headers: { Location: location } });

export async function runGate({
  request,
  env,
  next,
}: GateContext): Promise<Response> {
  const url = new URL(request.url);

  // Canonical host: www → apex, before the DEV pass gate so it is public.
  const wwwTarget = wwwRedirectLocation(url);
  if (wwwTarget) return redirect(wwwTarget);

  // Moved page (#635): answers on every host, before the gate, so an old
  // bookmark never meets a 401.
  const legacyTarget = legacyPathRedirectLocation(url);
  if (legacyTarget) return redirect(legacyTarget);

  if (env.ENVIRONMENT === 'production' || isProdHostname(url.hostname)) {
    if (privatePath(url.pathname) && !(await accessOk(request, env)))
      return new Response(null, {
        status: 403,
        headers: { 'Cache-Control': 'no-store' },
      });
    return next();
  }

  if (url.pathname === '/robots.txt') {
    return new Response(blockingRobotsBody(), {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': noIndexHeaderValue(),
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  // The DEV pass gate. Every answer, refusals too, is marked noindex. A
  // response's own headers can be immutable, so a new one is made.
  const response = await devGate(
    request,
    passKeys(env.DEV_PASS_KEYS),
    (forwarded: Request) => next(forwarded),
  );
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', noIndexHeaderValue());
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
