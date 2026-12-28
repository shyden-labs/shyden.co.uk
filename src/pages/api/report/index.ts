/**
 * POST /api/report: a translation report from the footer form (#97), rendered
 * on demand in the Worker (#1419). Plumbing only: every check lives in
 * `src/lib/report.ts`. Any method reaches it, so the handler itself answers
 * 405 with `Allow: POST`.
 */
import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { handleReport, type ReportEnv } from '../../../lib/report';

export const prerender = false;

export const ALL: APIRoute = ({ request }) =>
  handleReport(request, env as unknown as ReportEnv);
