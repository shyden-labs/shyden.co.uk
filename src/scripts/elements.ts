/**
 * Elements a page script looks up by id, typed by a real `instanceof` check
 * rather than a cast (#1419 Phase 3). A missing element its own page always
 * renders, or an element of another kind, stops the script by name here,
 * rather than as a `null` read far from the cause.
 */

type Kind<T> = abstract new (...args: never[]) => T;
type Lookup = Pick<Document, 'getElementById'>;

/** `element` as a `kind`, or a named error saying what it is instead. */
function asKind<T extends object>(
  element: unknown,
  id: string,
  kind: Kind<T>,
): T {
  if (element instanceof kind) return element;
  const found =
    typeof element === 'object' &&
    element !== null &&
    element.constructor.name !== ''
      ? element.constructor.name
      : typeof element;
  throw new Error(`#${id} is a ${found}, not a ${kind.name}`);
}

/** An element the page always renders: missing is an error. */
export function requiredById<T extends object>(
  doc: Lookup,
  id: string,
  kind: Kind<T>,
): T {
  const element = doc.getElementById(id);
  if (element === null) throw new Error(`#${id} is missing from the page`);
  return asKind(element, id, kind);
}

/** An element the page may leave out: missing is `null`, another kind an error. */
export function optionalById<T extends object>(
  doc: Lookup,
  id: string,
  kind: Kind<T>,
): T | null {
  const element = doc.getElementById(id);
  return element === null ? null : asKind(element, id, kind);
}
