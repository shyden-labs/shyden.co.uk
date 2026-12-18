globalThis.process ??= {};
globalThis.process.env ??= {};
import { n as isProdHostname } from "./lockdown_e6-Xhz1B.mjs";
/** Bytes of randomness in each pass's nonce. */
var NONCE_BYTES = 16;
/**
* The projects a pass can be minted for: each one's dev host and the name
* of the dev Pages project's secret it is signed with. Shyden sets the same
* value as `DEV_PASS_SECRET` on the target.
*/
var DEV_PASS_TARGETS = {
	yawelo: {
		host: "dev.yaweloidle.com",
		secret: "DEV_PASS_SECRET_YAWELO"
	},
	shytalk: {
		host: "dev.shytalk.app",
		secret: "DEV_PASS_SECRET_SHYTALK"
	}
};
/** @param {Uint8Array} bytes */
function base64url(bytes) {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/(?<!=)=+$/, "");
}
/**
* A signed pass for `host`.
*
* @param {{ secret: string, host: string, nowMs: number,
*   randomBytes: (n: number) => Uint8Array }} options
* @returns {Promise<string>}
*/
async function mintDevPass({ secret, host, nowMs, randomBytes }) {
	const encoder = new TextEncoder();
	const payload = base64url(encoder.encode(JSON.stringify({
		v: 1,
		host,
		exp: Math.floor(nowMs / 1e3) + 60,
		nonce: base64url(randomBytes(NONCE_BYTES))
	})));
	const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {
		name: "HMAC",
		hash: "SHA-256"
	}, false, ["sign"]);
	const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
	return `${payload}.${base64url(new Uint8Array(signature))}`;
}
var notFound = () => new Response("Not found", {
	status: 404,
	headers: { "Content-Type": "text/plain; charset=utf-8" }
});
/**
* The answer to a request for `/go/<project>`. Production never mints: the
* prod hostname answers 404. An unknown project, or any other path, answers
* 404. A project whose secret is missing or empty fails closed with a 503
* that names the variable, never its value, and never redirects unsigned.
*
* @param {URL} url
* @param {Record<string, string | undefined>} env
* @param {{ nowMs: number, randomBytes: (n: number) => Uint8Array }} source
* @returns {Promise<Response>}
*/
async function goResponse(url, env, { nowMs, randomBytes }) {
	if (isProdHostname(url.hostname)) return notFound();
	const project = /^\/go\/([a-z]+)\/?$/.exec(url.pathname)?.[1];
	if (project === void 0 || !Object.hasOwn(DEV_PASS_TARGETS, project)) return notFound();
	const target = DEV_PASS_TARGETS[project];
	const secret = env[target.secret];
	if (!secret) return new Response(`The dev pass for ${project} is not configured: ${target.secret} is not set on this deployment.`, {
		status: 503,
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "no-store"
		}
	});
	const token = await mintDevPass({
		secret,
		host: target.host,
		nowMs,
		randomBytes
	});
	const location = new URL(`https://${target.host}/`);
	location.searchParams.set("dev_pass", token);
	return new Response(null, {
		status: 302,
		headers: {
			Location: location.href,
			"Cache-Control": "no-store",
			"Referrer-Policy": "no-referrer"
		}
	});
}
/**
* The handler the Worker (`src/worker.ts`) gives `/go/yawelo` and
* `/go/shytalk`: `goResponse` with the real clock and the real randomness.
* Any other `/go/` path goes to Astro, which answers its 404.
*
* @param {{ request: Request, env: Record<string, string | undefined> }} context
*/
var onGoRequest = ({ request, env }) => goResponse(new URL(request.url), env, {
	nowMs: Date.now(),
	randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n))
});
export { onGoRequest as t };
