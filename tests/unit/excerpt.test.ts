import { expect, test } from 'vitest';
import { excerpt } from '../../src/lib/excerpt';

test.each([
  ['an object', { a: 1 }, '{"a":1}'],
  ['nothing at all, which JSON has no words for', undefined, 'undefined'],
  ['a long answer, cut short', 'x'.repeat(300), `"${'x'.repeat(199)}`],
])('%s is quoted for an error message', (_what, value, quoted) => {
  expect(excerpt(value)).toBe(quoted);
});
