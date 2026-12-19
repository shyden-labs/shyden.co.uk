/**
 * A value the code knows is there. One that is missing is a mistake, so it
 * throws here, naming what was missing, instead of handing on a `null` that
 * fails somewhere else (#1419).
 */
export function present<T>(value: T, what: string): NonNullable<T> {
  if (value === null || value === undefined)
    throw new Error(`${what} is missing`);
  return value;
}
