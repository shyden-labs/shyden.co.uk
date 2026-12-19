/**
 * The site's Worker (#1419; Shyden's ruling of 2026-12-18: the Astro
 * Cloudflare adapter with our own entry). Every request meets the gate first
 * (`src/lib/edge/gate.ts`), which runs before static assets
 * (`assets.runWorkerFirst` in cloudflare.config.ts). Past it, Astro's handler
 * serves the built pages and the on-demand endpoints (`src/pages/api/report/`,
 * `src/pages/go/`).
 */
import { handle } from '@astrojs/cloudflare/handler';
import { runGate } from './lib/edge/gate.ts';

type HandleEnv = Parameters<typeof handle>[1];
type HandleContext = Parameters<typeof handle>[2];

export default {
  fetch(
    request: Request,
    env: HandleEnv,
    ctx: HandleContext,
  ): Promise<Response> {
    return runGate({
      request,
      // The gate reads settings alone, and every setting is text.
      env: env as Record<string, string | undefined>,
      next: (forwarded) =>
        handle(forwarded ?? request, env, ctx) as Promise<Response>,
    });
  },
};
