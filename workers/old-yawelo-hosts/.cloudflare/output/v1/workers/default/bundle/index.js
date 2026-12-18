// index.js
/**
* The old Yawelo Idle hosts, moved for good to yaweloidle.com
* (yawelo-idle#1013; shyden-labs/shyden.co.uk#1191 AC3, approved by Shyden
* 2026-11-18). Each old host answers 308 to the same path and query on its
* new host: permanent, and a POST keeps its method and body (Shyden,
* 2026-11-18, one code for every host). Deployed by hand:
* `npx wrangler deploy` from this folder.
*/
/** Old host → its new origin. @type {Readonly<Record<string, string>>} */
var MOVES = {
	"yawelo-idle.shyden.co.uk": "https://yaweloidle.com",
	"dev.yawelo-idle.shyden.co.uk": "https://dev.yaweloidle.com",
	"dev-api.yawelo-idle.shyden.co.uk": "https://dev-api.yaweloidle.com",
	"dev-holding.yawelo-idle.shyden.co.uk": "https://dev-holding.yaweloidle.com"
};
/**
* The address `url` moved to, or null when its host is not one this Worker
* moves.
* @param {string} url
* @returns {string | null}
*/
function redirectFor(url) {
	const { hostname, pathname, search } = new URL(url);
	const origin = Object.hasOwn(MOVES, hostname) ? MOVES[hostname] : void 0;
	return origin === void 0 ? null : `${origin}${pathname}${search}`;
}
// \0virtual:cloudflare/worker-entry
var worker_entry_default = { 
/** @param {Request} request */
async fetch(request) {
	const location = redirectFor(request.url);
	if (location === null) return new Response("Not found", { status: 404 });
	return new Response(null, {
		status: 308,
		headers: { location }
	});
} };
export { MOVES, worker_entry_default as default, redirectFor };
