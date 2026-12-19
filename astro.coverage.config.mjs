import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import base from './astro.config.mjs';
import {
  BUNDLES_DIR,
  RECORDINGS_DIR,
} from './tests/browser-coverage/places.ts';

const BUNDLES = join(RECORDINGS_DIR, BUNDLES_DIR);

/**
 * The site as it ships but for minifying, for the browser coverage run alone
 * (#901). Each bundle is kept aside with its map as it is written: Astro
 * puts a small one inside its page and deletes the file.
 */
export default {
  ...base,
  vite: {
    build: { minify: false, sourcemap: /** @type {const} */ ('hidden') },
    plugins: [
      {
        name: 'keep-bundles-with-maps',
        /**
         * @param {unknown} _options
         * @param {Record<string, { type: string, code?: string, map?: unknown }>} bundle
         */
        writeBundle(_options, bundle) {
          mkdirSync(BUNDLES, { recursive: true });
          for (const [file, { type, code, map }] of Object.entries(bundle))
            if (type === 'chunk' && map)
              writeFileSync(
                join(BUNDLES, `${basename(file)}.json`),
                JSON.stringify({ code, map }),
              );
        },
      },
    ],
  },
};
