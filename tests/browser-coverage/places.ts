/**
 * Where the browser coverage run leaves its parts (#901): the coverage build
 * writes the bundles, the recording `page` the rest, and
 * `scripts/browser-coverage.ts` reads them all. `coverage/` is git-ignored.
 */
export const RECORDINGS_DIR = 'coverage/browser';
/** Each bundle of the build: its code and the map back to its sources. */
export const BUNDLES_DIR = 'bundles';
/** One file a test: which scripts its pages ran, and V8's counts of each. */
export const PAGES_DIR = 'pages';
/** Each script's text, once, named by its digest. */
export const SOURCES_DIR = 'sources';
/** The scripts a page holds as they are written, so no bundle has them. */
export const INLINE_SCRIPTS = ['src/scripts/theme.inline.js'];
