globalThis.process ??= {};
globalThis.process.env ??= {};
import { t as __exportAll } from "./rolldown-runtime_DXqygftL.mjs";
import { env } from "cloudflare:workers";
import { t as onGoRequest } from "./dev-pass_B0K6KVs1.mjs";
// src/pages/go/shytalk.ts
/** `/go/shytalk` (#1192): the one-use dev pass into the project's dev site, rendered on demand in the Worker (#1419). */
var shytalk_exports = /* @__PURE__ */ __exportAll({
	ALL: () => ALL,
	prerender: () => false
});
var ALL = ({ request }) => onGoRequest({
	request,
	env
});
// \0virtual:astro:page:src/pages/go/shytalk@_@ts
var page = () => shytalk_exports;
export { page };
