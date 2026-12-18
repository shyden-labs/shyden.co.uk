// ../dev-signin/config.ts
/** The header the `dev-signin.shyden.co.uk` door adds, carrying the door secret. */
var DOOR_SECRET_HEADER = "X-Dev-Signin-Door";
// index.ts
async function forwardToSignin(request, env, forward) {
	const incoming = new URL(request.url);
	const target = new URL(env.SIGNIN_URL);
	target.pathname = incoming.pathname;
	target.search = incoming.search;
	const headers = new Headers(request.headers);
	headers.set(DOOR_SECRET_HEADER, env.DOOR_SECRET);
	const init = {
		method: request.method,
		headers,
		body: request.body,
		redirect: "manual",
		duplex: "half"
	};
	return forward(new Request(target, init));
}
// \0virtual:cloudflare/worker-entry
var worker_entry_default = { fetch: (request, env) => forwardToSignin(request, env, (forwarded) => fetch(forwarded)) };
export { worker_entry_default as default, forwardToSignin };
