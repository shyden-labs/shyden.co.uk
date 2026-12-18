globalThis.process ??= {};
globalThis.process.env ??= {};
import { t as __exportAll } from "./rolldown-runtime_DXqygftL.mjs";
import { env } from "cloudflare:workers";
import { t as handleReport } from "./report_Cc411F8C.mjs";
// src/pages/api/report/index.ts
/**
* POST /api/report: a translation report from the footer form (#97), rendered
* on demand in the Worker (#1419). Plumbing only: every check lives in
* `src/lib/report.ts`. Any method reaches it, so the handler itself answers
* 405 with `Allow: POST`.
*/
var report_exports = /* @__PURE__ */ __exportAll({
	ALL: () => ALL,
	prerender: () => false
});
var ALL = ({ request }) => handleReport(request, env);
// \0virtual:astro:page:src/pages/api/report/index@_@ts
var page = () => report_exports;
export { page };
