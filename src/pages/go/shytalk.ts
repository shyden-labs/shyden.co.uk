/** `/go/shytalk` (#1192): the one-use dev pass into the project's dev site, rendered on demand in the Worker (#1419). */
import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { onGoRequest } from '../../lib/edge/dev-pass.js';

export const prerender = false;

export const ALL: APIRoute = ({ request }) =>
  onGoRequest({ request, env: env as unknown as Record<string, string> });
