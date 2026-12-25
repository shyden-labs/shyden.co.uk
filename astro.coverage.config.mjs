import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import base from './astro.config.mjs';
import {
  BUNDLES_DIR,
  RECORDINGS_DIR,
} from './tests/browser-coverage/places.ts';

const BUNDLES = join(RECORDINGS_DIR, BUNDLES_DIR);

/**
 * Keep every chunk that has a map, under its own file name.
 *
 * @param {Record<string, { type: string, code?: string, map?: unknown }>} bundle
 */
const keep = (bundle) => {
  mkdirSync(BUNDLES, { recursive: true });
  for (const [file, { type, code, map }] of Object.entries(bundle))
    if (type === 'chunk' && map)
      writeFileSync(
        join(BUNDLES, `${basename(file)}.json`),
        JSON.stringify({ code, map }),
      );
};

/**
 * The site as it ships but for minifying, for the browser coverage run alone
 * (#901). Each bundle is kept aside with its map, twice: before Astro puts a
 * small one inside its page and drops it, and again as it is written, since
 * Vite finishes the others' text in between.
 */
export default {
  ...base,
  vite: {
    build: { minify: false, sourcemap: /** @type {const} */ ('hidden') },
    plugins: [
      {
        name: 'keep-bundles-with-maps',
        generateBundle: {
          order: /** @type {const} */ ('pre'),
          /**
           * @param {unknown} _options
           * @param {Parameters<typeof keep>[0]} bundle
           */
          handler: (_options, bundle) => {
            keep(bundle);
          },
        },
        /**
         * @param {unknown} _options
         * @param {Parameters<typeof keep>[0]} bundle
         */
        writeBundle: (_options, bundle) => {
          keep(bundle);
        },
      },
    ],
  },
};
