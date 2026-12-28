/**
 * GET /api/report/health: proves the REPORTS binding and the migration
 * without writing a row (#97, spec 6.2), rendered on demand in the Worker
 * (#1419). 200 {"ok":true} or 503 {"ok":false}; any other method 405 from
 * the handler. Private on production (#782): the Worker's gate answers 403
 * unless Cloudflare Access signed the request (`src/lib/edge/access.js`).
 */
import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { reportHealth, type ReportEnv } from '../../../lib/report';

export const prerender = false;

export const ALL: APIRoute = ({ request }) =>
  reportHealth(request, env as unknown as ReportEnv);
