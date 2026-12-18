// ../../scripts/dev-pass/form.ts
var MAX_FORM_BYTES = 4096;
/** The form, or the status to refuse it with: 415 for another type, 413 for a body over 4 KiB. */
async function readForm(request) {
	if (!/^\s*application\/x-www-form-urlencoded\s*(;|$)/i.test(request.headers.get("content-type") ?? "")) return 415;
	if (Number(request.headers.get("content-length")) > 4096) return 413;
	const bytes = request.body === null ? /* @__PURE__ */ new Uint8Array(0) : await readUpToCap(request.body);
	if (bytes === 413) return 413;
	return new URLSearchParams(new TextDecoder().decode(bytes));
}
/** The stream's bytes, or 413 with the stream cancelled as soon as they pass `MAX_FORM_BYTES`. */
async function readUpToCap(body) {
	const bytes = new Uint8Array(MAX_FORM_BYTES);
	const length = await readChunks(body.getReader(), bytes, 0);
	return length === null ? 413 : bytes.subarray(0, length);
}
/**
* Reads one chunk at a time into `bytes` from `length` on, and returns the total, or null (the
* stream cancelled) once the next chunk would pass the cap. One read per call, never awaited in a
* loop (SonarCloud S9382); a `for await` was tried and pulls one chunk ahead, past the one-chunk bound.
*/
async function readChunks(reader, bytes, length) {
	const chunk = await reader.read();
	if (chunk.done) return length;
	if (length + chunk.value.byteLength > 4096) {
		await reader.cancel();
		return null;
	}
	bytes.set(chunk.value, length);
	return readChunks(reader, bytes, length + chunk.value.byteLength);
}
// ../../scripts/dev-pass/pass.ts
/** An embed pass sits where page code can read it, so it lasts minutes (shyden-labs/repo-template#209). */
var LIFETIME_SECONDS = {
	browser: 43200,
	app: 43200,
	machine: 3600,
	embed: 300
};
var VERSION = "v1";
var encoder$1 = new TextEncoder();
function toBase64url(bytes) {
	return withoutPadding(btoa(String.fromCodePoint(...bytes)).replaceAll("+", "-").replaceAll("/", "_"));
}
/** The text without its trailing `=` padding, cut without a backtracking regex (SonarCloud S8786). */
function withoutPadding(base64) {
	let end = base64.length;
	while (end > 0 && base64[end - 1] === "=") end -= 1;
	return base64.slice(0, end);
}
/** Throws on anything that is not base64. */
function fromBase64url(value) {
	const binary = atob(value.replaceAll("-", "+").replaceAll("_", "/"));
	return Uint8Array.from(binary, (char) => char.codePointAt(0));
}
async function mintPass(claims, key, now) {
	const payload = {
		aud: claims.aud,
		sub: claims.sub,
		kind: claims.kind,
		iat: now,
		exp: now + LIFETIME_SECONDS[claims.kind]
	};
	const head = `${VERSION}.${key.kid}.${toBase64url(encoder$1.encode(JSON.stringify(payload)))}`;
	const sig = await crypto.subtle.sign("Ed25519", key.privateKey, encoder$1.encode(head));
	return `${head}.${toBase64url(new Uint8Array(sig))}`;
}
function isPayload(value) {
	if (typeof value !== "object" || value === null) return false;
	const fields = value;
	return typeof fields["aud"] === "string" && typeof fields["sub"] === "string" && fields["sub"] !== "" && typeof fields["kind"] === "string" && typeof fields["iat"] === "number" && typeof fields["exp"] === "number";
}
function decode(pass) {
	const parts = pass.split(".");
	if (parts.length !== 4) return void 0;
	const [version, kid, body, sig] = parts;
	if (version !== VERSION) return void 0;
	try {
		const payload = JSON.parse(new TextDecoder().decode(fromBase64url(body)));
		if (!isPayload(payload)) return void 0;
		return {
			kid,
			head: `${version}.${kid}.${body}`,
			payload,
			sig: fromBase64url(sig)
		};
	} catch {
		return;
	}
}
var isKind = (kind) => Object.hasOwn(LIFETIME_SECONDS, kind);
async function verifyPass(pass, options) {
	if (pass === void 0 || pass === "") return {
		ok: false,
		reason: "missing"
	};
	const decoded = decode(pass);
	if (decoded === void 0) return {
		ok: false,
		reason: "malformed"
	};
	const x = Object.hasOwn(options.keys, decoded.kid) ? options.keys[decoded.kid] : void 0;
	if (x === void 0) return {
		ok: false,
		reason: "unknown-kid"
	};
	const publicKey = await crypto.subtle.importKey("jwk", {
		kty: "OKP",
		crv: "Ed25519",
		x
	}, "Ed25519", false, ["verify"]);
	if (!await crypto.subtle.verify("Ed25519", publicKey, decoded.sig, encoder$1.encode(decoded.head))) return {
		ok: false,
		reason: "bad-signature"
	};
	const { aud, sub, kind, iat, exp } = decoded.payload;
	if (aud !== options.host) return {
		ok: false,
		reason: "wrong-audience"
	};
	if (!isKind(kind)) return {
		ok: false,
		reason: "bad-kind"
	};
	if (exp <= options.now) return {
		ok: false,
		reason: "expired"
	};
	if (iat > options.now + 60) return {
		ok: false,
		reason: "not-yet-valid"
	};
	return {
		ok: true,
		sub,
		kind,
		exp
	};
}
/** A control character, a space, DEL or a backslash. */
function hasUnsafeChar(value) {
	for (const char of value) {
		const code = char.codePointAt(0);
		if (code <= 32 || code === 127 || code === 92) return true;
	}
	return false;
}
/**
* Where to send someone back to: a path on this host, never another site. `//x` is another
* site to a browser, and browsers read `\` as `/` and drop tabs and newlines, so a path
* holding a backslash, a control character or whitespace is refused too.
*/
function safeBack(value) {
	if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || hasUnsafeChar(value)) return "/";
	return value;
}
var CODE_PREFIX = "app-code:";
var JWT_HEADER = "Cf-Access-Jwt-Assertion";
var RS256 = {
	name: "RSASSA-PKCS1-v1_5",
	hash: "SHA-256"
};
var encoder = new TextEncoder();
function reply(status, headers = {}, body = null) {
	return new Response(body, {
		status,
		headers: {
			"cache-control": "no-store",
			...headers
		}
	});
}
var passReply = (pass) => reply(200, { "content-type": "application/json" }, JSON.stringify({ pass }));
function decodeJson(part) {
	const value = JSON.parse(new TextDecoder().decode(fromBase64url(part)));
	return typeof value === "object" && value !== null ? value : void 0;
}
var nonEmpty = (value) => typeof value === "string" && value !== "";
/** The response header naming the check a 401 failed (#1307). */
var REFUSAL_HEADER = "x-dev-pass-refused";
var refuse = (reason) => reply(401, { [REFUSAL_HEADER]: reason });
/** Who Access let in: a person (email) or a service token (common name); otherwise the check that failed. */
async function accessIdentity(token, config) {
	if (token === null || token === "") return { refused: "no-token" };
	const parts = token.split(".");
	if (parts.length !== 3) return { refused: "malformed-token" };
	const [header, body, sig] = parts;
	let head;
	let claims;
	try {
		head = decodeJson(header);
		claims = decodeJson(body);
	} catch {
		return { refused: "malformed-token" };
	}
	if (head === void 0 || claims === void 0) return { refused: "malformed-token" };
	if (head["alg"] !== "RS256") return { refused: "algorithm" };
	let certs;
	try {
		certs = await config.fetchCerts();
	} catch {
		return { refused: "certs" };
	}
	const cert = certs.find((candidate) => candidate.kid === head["kid"]);
	if (cert === void 0) return { refused: "unknown-kid" };
	try {
		const key = await crypto.subtle.importKey("jwk", cert, RS256, false, ["verify"]);
		if (!await crypto.subtle.verify(RS256, key, fromBase64url(sig), encoder.encode(`${header}.${body}`))) return { refused: "signature" };
	} catch {
		return { refused: "signature" };
	}
	const { aud, iss, exp, nbf, email, common_name: commonName } = claims;
	const audiences = typeof aud === "string" ? [aud] : aud;
	if (!Array.isArray(audiences)) return { refused: "audience-shape" };
	if (!audiences.includes(config.audience)) return { refused: "audience" };
	if (iss !== config.issuer) return { refused: "issuer" };
	if (typeof exp !== "number" || exp <= config.now) return { refused: "expired" };
	if (nbf !== void 0 && (typeof nbf !== "number" || nbf > config.now + 60)) return { refused: "not-yet-valid" };
	if (nonEmpty(email)) return {
		person: true,
		sub: email
	};
	if (nonEmpty(commonName)) return {
		person: false,
		sub: commonName
	};
	return { refused: "no-identity" };
}
var knownHost = (config, host) => host !== null && Object.hasOwn(config.hosts, host);
var mint = (config, aud, sub, kind) => mintPass({
	aud,
	sub,
	kind
}, config.signing, config.now);
var escapeHtml = (value) => value.replaceAll("&", "&amp;").replaceAll("\"", "&quot;").replaceAll("'", "&#39;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
async function s256(verifier) {
	return toBase64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(verifier))));
}
/**
* A page that posts a browser pass to the door, so the pass never sits in a URL, history, log
* or Referer. `Referrer-Policy: origin` keeps the post's Origin header, which the door checks
* (under `no-referrer` a browser sends `Origin: null`).
*/
async function passPage(url, identity, config) {
	const host = url.searchParams.get("for");
	if (!knownHost(config, host)) return reply(400);
	const pass = await mint(config, host, identity.sub, "browser");
	const back = safeBack(url.searchParams.get("back"));
	return reply(200, {
		"content-type": "text/html; charset=utf-8",
		"referrer-policy": "origin"
	}, [
		"<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Signing in</title></head><body>",
		`<form method="post" action="https://${escapeHtml(host)}/__devpass/accept">`,
		`<input type="hidden" name="pass" value="${escapeHtml(pass)}">`,
		`<input type="hidden" name="back" value="${escapeHtml(back)}">`,
		"<button type=\"submit\">Continue</button></form>",
		"<script>document.forms[0].submit()<\/script></body></html>"
	].join(""));
}
/** RFC 8252 with PKCE: a one-use code for the app, sent to one of its host's listed app links. */
async function appCode(url, identity, config) {
	const host = url.searchParams.get("for");
	const redirect = url.searchParams.get("redirect");
	const challenge = url.searchParams.get("challenge") ?? "";
	const state = url.searchParams.get("state") ?? "";
	if (!knownHost(config, host) || redirect === null || !config.hosts[host]?.appRedirects.includes(redirect)) return reply(400);
	if (!/^[A-Za-z0-9_-]{43}$/.test(challenge) || state === "") return reply(400);
	const code = toBase64url(crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(32)));
	await config.codes.put(CODE_PREFIX + code, JSON.stringify({
		for: host,
		challenge,
		sub: identity.sub
	}), { expirationTtl: 120 });
	const location = new URL(redirect);
	location.searchParams.set("code", code);
	location.searchParams.set("state", state);
	return reply(302, { location: location.toString() });
}
async function appExchange(request, config) {
	const form = await readForm(request);
	if (typeof form === "number") return reply(form);
	const code = form.get("code");
	if (code === null) return reply(401);
	const stored = await config.codes.get(CODE_PREFIX + code);
	if (stored === null) return reply(401);
	await config.codes.delete(CODE_PREFIX + code);
	const grant = JSON.parse(stored);
	const verifier = form.get("verifier");
	if (verifier === null || await s256(verifier) !== grant.challenge) return reply(401);
	return passReply(await mint(config, grant.for, grant.sub, "app"));
}
async function machinePass(url, identity, config) {
	if (identity.person) return reply(403);
	const host = url.searchParams.get("for");
	if (!knownHost(config, host)) return reply(400);
	return passReply(await mint(config, host, identity.sub, "machine"));
}
/**
* A door's pass, swapped for a 5-minute pass to an audience listed for that door. The pass is
* the credential, so Access bypasses this path; an embed pass is never swapped again.
*/
async function embedPass(request, embeds, config) {
	const form = await readForm(request);
	if (typeof form === "number") return reply(form);
	const pass = form.get("pass") ?? void 0;
	const audience = form.get("for");
	if (audience === null) return reply(401);
	const doors = Object.entries(embeds.audiences).filter(([, audiences]) => audiences.includes(audience)).map(([door]) => door);
	const accepted = (await Promise.all(doors.map((door) => verifyPass(pass, {
		host: door,
		keys: embeds.keys,
		now: config.now
	})))).find((check) => check.ok && check.kind !== "embed");
	if (accepted?.ok === true) return passReply(await mint(config, audience, accepted.sub, "embed"));
	return reply(401);
}
var ROUTES = {
	"/pass": {
		method: "GET",
		handle: passPage
	},
	"/app": {
		method: "GET",
		handle: appCode
	},
	"/machine": {
		method: "POST",
		handle: machinePass
	},
	"/signout": {
		method: "GET",
		handle: () => Promise.resolve(reply(302, { location: "/cdn-cgi/access/logout" }))
	}
};
async function handleSignin(request, config) {
	if (request.headers.get(config.secretHeader) !== config.secret) return refuse("door-secret");
	const url = new URL(request.url);
	if (url.pathname === "/app/exchange") return request.method === "POST" ? appExchange(request, config) : reply(405, { allow: "POST" });
	if (url.pathname === "/embed") {
		if (config.embeds === void 0) return reply(404);
		return request.method === "POST" ? embedPass(request, config.embeds, config) : reply(405, { allow: "POST" });
	}
	const identity = await accessIdentity(request.headers.get(JWT_HEADER), config);
	if ("refused" in identity) return refuse(identity.refused);
	const route = ROUTES[url.pathname];
	if (route === void 0) return reply(404);
	if (request.method !== route.method) return reply(405, { allow: route.method });
	return route.handle(url, identity, config);
}
// config.ts
/** The header the `dev-signin.shyden.co.uk` door adds, carrying the door secret. */
var DOOR_SECRET_HEADER = "X-Dev-Signin-Door";
/** ShyDesk's dev API and staff pages (its dev Worker on workers.dev, no routes). */
var SHYDESK_DEV_HOST = "shydesk.shydesk-non-prod.workers.dev";
var HOSTS = {
	"dev.shyden.co.uk": { appRedirects: [] },
	"dev.yaweloidle.com": { appRedirects: [] },
	"dev-api.yaweloidle.com": { appRedirects: [] },
	"dev-holding.yaweloidle.com": { appRedirects: [] },
	"dev.shytalk.app": { appRedirects: [] },
	[SHYDESK_DEV_HOST]: { appRedirects: [] }
};
/**
* The sign-in's own public keys by `kid`, which check the doors' passes before an
* embed swap (every door pass is signed here). Public, so committed; read back from
* the deployed sign-in, 2026-11-25 (docs/dev-signin.md). A new key is added before use.
*/
var PUBLIC_KEYS = { "2026-11": "OBLprb_S4Kn2C--HFVaeA3_s6gEsApDiRAWPLc6WsK8" };
/**
* Cross-site embeds (shyden-labs/repo-template#209): each door whose pass may be
* swapped for a 5-minute embed pass, and the API hosts it may get one for (#1263).
*/
var EMBED_AUDIENCES = {
	"dev.yaweloidle.com": [SHYDESK_DEV_HOST],
	"dev.shytalk.app": [SHYDESK_DEV_HOST],
	"dev.shyden.co.uk": [SHYDESK_DEV_HOST]
};
// index.ts
/** How long Access's certs are kept before they are read again. */
var CERTS_TTL_SECONDS = 600;
function createSignin(deps) {
	let certs;
	let signing;
	async function fetchCerts(env) {
		const now = deps.nowSeconds();
		if (certs && now - certs.readAt < 600) return certs.keys;
		const answer = await deps.fetch(`${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`);
		if (!answer.ok) throw new Error(`Access certs answered ${answer.status}`);
		const { keys } = await answer.json();
		certs = {
			keys,
			readAt: now
		};
		return keys;
	}
	async function signingKey(env) {
		if (signing?.jwk === env.DEV_PASS_PRIVATE_JWK && signing.kid === env.DEV_PASS_KID) return signing.key;
		const privateKey = await crypto.subtle.importKey("jwk", JSON.parse(env.DEV_PASS_PRIVATE_JWK), { name: "Ed25519" }, false, ["sign"]);
		const key = {
			kid: env.DEV_PASS_KID,
			privateKey
		};
		signing = {
			jwk: env.DEV_PASS_PRIVATE_JWK,
			kid: env.DEV_PASS_KID,
			key
		};
		return key;
	}
	return { async fetch(request, env) {
		return handleSignin(request, {
			secretHeader: DOOR_SECRET_HEADER,
			secret: env.DOOR_SECRET,
			issuer: env.ACCESS_TEAM_DOMAIN,
			audience: env.ACCESS_AUD,
			fetchCerts: () => fetchCerts(env),
			hosts: HOSTS,
			embeds: {
				keys: PUBLIC_KEYS,
				audiences: EMBED_AUDIENCES
			},
			signing: await signingKey(env),
			codes: env.CODES,
			now: deps.nowSeconds()
		});
	} };
}
// \0virtual:cloudflare/worker-entry
var worker_entry_default = createSignin({
	fetch: (url) => fetch(url),
	nowSeconds: () => Math.floor(Date.now() / 1e3)
}) ?? {};
export { CERTS_TTL_SECONDS, createSignin, worker_entry_default as default };
