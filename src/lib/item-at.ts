/**
 * The item at `key`, where the code knows there is one: from a list, a
 * string or bytes by index, or from a record by key. A lookup that finds
 * nothing is a mistake in the caller, so it throws there, naming the place,
 * instead of handing on an `undefined` that fails somewhere else (#1460).
 */
export function itemAt<T>(list: ArrayLike<T>, index: number): T;
export function itemAt<T>(record: Readonly<Record<string, T>>, key: string): T;
export function itemAt<T>(record: Readonly<Record<number, T>>, key: number): T;
export function itemAt<T>(
  from: ArrayLike<T> | Readonly<Record<string, T>>,
  key: number | string,
): T {
  const item = (from as Readonly<Record<string, T>>)[key];
  if (item === undefined)
    throw new Error(
      `nothing at ${JSON.stringify(key)}${'length' in from ? ` of ${String(from.length)} items` : ''}`,
    );
  return item;
}
