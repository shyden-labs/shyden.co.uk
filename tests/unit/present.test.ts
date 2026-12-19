import { expect, test } from 'vitest';
import { present } from '../../src/lib/present';

test.each([0, '', false, 'a word'])(
  'hands back %j, which is there',
  (value) => {
    expect(present(value, 'the value')).toBe(value);
  },
);

test.each([null, undefined])(
  '%s is refused, naming what was missing',
  (value) => {
    expect(() => present(value, 'the box')).toThrow('the box is missing');
  },
);
