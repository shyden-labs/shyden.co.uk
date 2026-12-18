globalThis.process ??= {};
globalThis.process.env ??= {};
import { t as __exportAll } from "./rolldown-runtime_DXqygftL.mjs";
import { env } from "cloudflare:workers";
import { n as reportHealth } from "./report_Cc411F8C.mjs";
// src/pages/api/report/health.ts
/**
* GET /api/report/health: proves the REPORTS binding and the migration
* without writing a row (#97, spec 6.2), rendered on demand in the Worker
* (#1419). 200 {"ok":true} or 503 {"ok":false}; any other method 405 from
* the handler. Private on production (#782): the Worker's gate answers 403
* unless Cloudflare Access signed the request (`src/lib/edge/access.js`).
*/
var health_exports = /* @__PURE__ */ __exportAll({
	ALL: () => ALL,
	prerender: () => false
});
var ALL = ({ request }) => reportHealth(request, env);
// \0virtual:astro:page:src/pages/api/report/health@_@ts
var page = () => health_exports;
export { page };
