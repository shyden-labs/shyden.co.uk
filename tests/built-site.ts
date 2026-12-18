/**
 * Where the build puts the pages a visitor receives (#1419). The Astro
 * Cloudflare adapter builds through the Cloudflare Vite plugin, which writes
 * the Build Output Specification: the Worker's static assets under
 * `.cloudflare/output/v1/workers/default/assets/`. `dist/` holds only the
 * server bundle now. One home for every test that reads the built pages.
 */
export const BUILT_SITE = '.cloudflare/output/v1/workers/default/assets';
