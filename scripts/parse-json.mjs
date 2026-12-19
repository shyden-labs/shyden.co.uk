/**
 * `text` as JSON, its shape not yet known: a reader says what it expects, or
 * checks, where `JSON.parse` alone would let anything through unread.
 *
 * @param {string} text
 * @returns {unknown}
 */
export const parseJson = (text) => JSON.parse(text);
