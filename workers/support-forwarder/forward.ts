/**
 * The support forwarder (#1265): `support.shyden.co.uk` passes ShyDesk's
 * public paths to ShyDesk's own address, which lives in another Cloudflare
 * account. A CNAME across accounts is refused (error 1014), so a Worker
 * forwards instead.
 *
 * What ShyDesk asked for (shyden-labs/shydesk#273, recorded on #1265):
 * - only its public paths: `/embed.js`, `/health`, `/support-api/*` and
 *   `/api/v1/*`; staff paths stay on ShyDesk's own host, behind Access;
 * - the request unchanged, its body streamed, never buffered (upload parts are
 *   up to 8 MiB), redirects handed back to the visitor, never followed;
 * - the visitor's address in `ShyDesk-Client-IP`, since a Worker's request
 *   reaches ShyDesk from Cloudflare's own address, and the shared secret in
 *   `ShyDesk-Forwarder-Secret`, so ShyDesk believes only this forwarder.
 *
 * Shyden's condition for uploads passing through: no body is ever logged.
 * The one line logged per request is its method, path, status and time.
 */

export const CLIENT_IP_HEADER = 'ShyDesk-Client-IP';
export const SECRET_HEADER = 'ShyDesk-Forwarder-Secret';

export interface ForwarderEnv {
  /** ShyDesk's own origin, from the Worker's config, never from a request. */
  readonly SHYDESK_URL: string;
  /** Secret: the value ShyDesk holds too. */
  readonly FORWARDER_SECRET: string;
}

const EXACT_PATHS = new Set(['/embed.js', '/health']);
const PATH_PREFIXES = ['/support-api/', '/api/v1/'];
/**
 * A path that could mean another path once something decodes it: an encoded
 * dot, slash or backslash, a backslash, or an empty segment. The URL parser
 * has already resolved every plain `..`, so what is left is refused whole.
 */
const AMBIGUOUS = /%2e|%2f|%5c|\\|\/\//i;

const isPublic = (path: string): boolean =>
  !AMBIGUOUS.test(path) &&
  (EXACT_PATHS.has(path) ||
    PATH_PREFIXES.some(
      (prefix) => path.startsWith(prefix) && path.length > prefix.length,
    ));

const refusal = (status: number, text: string): Response =>
  new Response(text, {
    status,
    headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' },
  });

export async function forwardToShyDesk(
  request: Request,
  env: ForwarderEnv,
  forward: (request: Request) => Promise<Response>,
): Promise<Response> {
  const started = Date.now();
  const incoming = new URL(request.url);
  const path = incoming.pathname;
  const answer = await answerFor(request, incoming, env, forward);
  console.log(
    `${request.method} ${path} ${String(answer.status)} ${String(Date.now() - started)} ms`,
  );
  return answer;
}

async function answerFor(
  request: Request,
  incoming: URL,
  env: ForwarderEnv,
  forward: (request: Request) => Promise<Response>,
): Promise<Response> {
  if (!isPublic(incoming.pathname)) return refusal(404, 'Not found.');
  if (!env.FORWARDER_SECRET)
    return refusal(503, 'The support forwarder has no secret set.');
  // Built on the fixed origin, never resolved against it, so no path can
  // carry the secret to another host.
  const target = new URL(env.SHYDESK_URL);
  target.pathname = incoming.pathname;
  target.search = incoming.search;
  const headers = new Headers(request.headers);
  headers.delete(CLIENT_IP_HEADER);
  const address = request.headers.get('cf-connecting-ip');
  if (address !== null) headers.set(CLIENT_IP_HEADER, address);
  headers.set(SECRET_HEADER, env.FORWARDER_SECRET);
  // `duplex` is how a streamed body is forwarded; the DOM's RequestInit type
  // does not name it yet.
  const init = {
    method: request.method,
    headers,
    body: request.body,
    redirect: 'manual',
    duplex: 'half',
  } as RequestInit;
  return forward(new Request(target, init));
}
