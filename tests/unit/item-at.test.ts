import { describe, expect, it } from 'vitest';
import { itemAt } from '../../src/lib/item-at';

/**
 * A lookup the code knows will succeed (#1460). Without it a wrong index
 * reads `undefined`, which is then seated in a group, printed, or added to a
 * number, far from the mistake.
 */
describe('itemAt: the item, or an error naming where nothing was', () => {
  it('returns the item at an index of a list', () => {
    expect(itemAt(['a', 'b'], 1)).toBe('b');
  });

  it('returns a character of a string, and a byte of bytes', () => {
    expect(itemAt('ab', 1)).toBe('b');
    expect(itemAt(new Uint8Array([7, 9]), 1)).toBe(9);
  });

  it('returns the value under a key of a record', () => {
    expect(itemAt({ en: 'Hello' }, 'en')).toBe('Hello');
  });

  it.each([0, '', false, null])('returns %j, which is a value', (value) => {
    expect(itemAt([value], 0)).toBe(value);
  });

  it('throws past either end of a list, naming the index and its length', () => {
    expect(() => itemAt(['a', 'b'], 2)).toThrow('nothing at 2 of 2 items');
    expect(() => itemAt(['a', 'b'], -1)).toThrow('nothing at -1 of 2 items');
    expect(() => itemAt([], 0)).toThrow('nothing at 0 of 0 items');
  });

  it('returns the value under a number in a record, and throws without one', () => {
    const byNumber: Record<number, string> = { 7: 'seven' };
    expect(itemAt(byNumber, 7)).toBe('seven');
    expect(() => itemAt(byNumber, 8)).toThrow(/^nothing at 8$/);
  });

  it('throws for a key a record does not hold, naming the key', () => {
    const copy: Record<string, string> = { en: 'Hello' };
    expect(() => itemAt(copy, 'th')).toThrow('nothing at "th"');
  });
});
