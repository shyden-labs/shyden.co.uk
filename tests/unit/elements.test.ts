import { describe, expect, it } from 'vitest';
import { optionalById, requiredById } from '../../src/scripts/elements';

/**
 * A page script's lookup of an element its own page always renders
 * (#1419 Phase 3, typescript-eslint's no-non-null-assertion): the element
 * comes back typed by a real `instanceof` check, and a missing or
 * different element stops the script by name instead of failing later on
 * `null`.
 */

class FakeInput {
  readonly kind = 'input';
}
class FakeButton {
  readonly kind = 'button';
}

const documentWith = (elements: Record<string, unknown>) => ({
  getElementById: (id: string) => (elements[id] ?? null) as HTMLElement | null,
});

describe('requiredById', () => {
  it('returns the element when it is the kind asked for', () => {
    const input = new FakeInput();
    expect(
      requiredById(documentWith({ 'cg-class': input }), 'cg-class', FakeInput),
    ).toBe(input);
  });

  it('names the id when the page has no such element', () => {
    expect(() => requiredById(documentWith({}), 'cg-class', FakeInput)).toThrow(
      '#cg-class is missing from the page',
    );
  });

  it('names the id and both kinds when the element is another kind', () => {
    expect(() =>
      requiredById(
        documentWith({ 'cg-go': new FakeButton() }),
        'cg-go',
        FakeInput,
      ),
    ).toThrow('#cg-go is a FakeButton, not a FakeInput');
  });
});

describe('optionalById', () => {
  it('returns the element when it is the kind asked for', () => {
    const input = new FakeInput();
    expect(
      optionalById(documentWith({ 'cg-size': input }), 'cg-size', FakeInput),
    ).toBe(input);
  });

  it('returns null when the page has no such element', () => {
    expect(optionalById(documentWith({}), 'cg-size', FakeInput)).toBeNull();
  });

  it('still names a wrong kind: a different element is a bug, not an absence', () => {
    expect(() =>
      optionalById(
        documentWith({ 'cg-size': new FakeButton() }),
        'cg-size',
        FakeInput,
      ),
    ).toThrow('#cg-size is a FakeButton, not a FakeInput');
  });
});
