/**
 * Stub, to be written after its tests are seen failing (#1375).
 *
 * @typedef {object} Deps
 * @property {(args: string[]) => string} git
 * @property {(first: string, second: string) => boolean} bringsFromMain
 * @property {(line: string) => void} log
 */

export const USAGE = '';

/**
 * @param {string[][]} _commits
 * @param {(first: string, second: string) => boolean} _bringsFromMain
 * @returns {string[]}
 */
export function judge(_commits, _bringsFromMain) {
  return ['not written yet'];
}

/**
 * @param {string[]} _args
 * @param {Deps} _deps
 * @returns {number}
 */
export function main(_args, _deps) {
  return -1;
}
