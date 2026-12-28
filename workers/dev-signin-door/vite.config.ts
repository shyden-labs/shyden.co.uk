import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

// `cf deploy` builds this Worker through Vite and Cloudflare's plugin, which
// read cloudflare.config.ts beside it (#1419; Shyden's ruling: the helper
// Workers build with the Vite plugin, global rule 2026-12-17: Cloudflare
// work uses cf).
export default defineConfig({ plugins: [cloudflare()] });
