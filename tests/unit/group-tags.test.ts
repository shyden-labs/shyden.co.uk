import { describe, expect, it } from 'vitest';
import { DESKTOP_RUN_LEAVES_OUT, PHONE_RUN_LEAVES_OUT } from '../group-tags';

/**
 * A test runs on one device group only by carrying `@phone` or `@desktop`
 * (#1182); the group-only rule itself is playwright-devices' one-suite (#1187).
 */
describe('what each run leaves out', () => {
  it('the desktop run leaves out @phone tests and keeps every other', () => {
    expect(DESKTOP_RUN_LEAVES_OUT.test('a test @phone')).toBe(true);
    expect(DESKTOP_RUN_LEAVES_OUT.test('a test @desktop')).toBe(false);
    expect(DESKTOP_RUN_LEAVES_OUT.test('a test')).toBe(false);
    expect(DESKTOP_RUN_LEAVES_OUT.test('a test @phones-later')).toBe(false);
  });

  it('the phone run leaves out @desktop tests and keeps every other', () => {
    expect(PHONE_RUN_LEAVES_OUT.test('a test @desktop')).toBe(true);
    expect(PHONE_RUN_LEAVES_OUT.test('a test @phone')).toBe(false);
    expect(PHONE_RUN_LEAVES_OUT.test('a test')).toBe(false);
  });
});
