/**
 * The start of `value` as JSON, for an error message that quotes an answer it
 * cannot use. `JSON.stringify` hands back nothing for `undefined`, whatever
 * its type says, so that case has its own word.
 */
export const excerpt = (value: unknown): string =>
  ((JSON.stringify(value) as string | undefined) ?? 'undefined').slice(0, 200);
