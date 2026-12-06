import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filesUnder, searched } from '../source-files';

/**
 * The products moved to their own domains (Shyden, 2026-11-08, #1084). The old
 * ShyTalk hosts and both old Yawelo Idle hosts, production and dev, stay out
 * of everything that ships or configures a build. Yawelo Idle's dev host moved
 * to dev.yaweloidle.com once it answered (#1191).
 *
 * No exception is left: the promo video's description named the old address
 * while the video showed it, and the re-cut video ends on yaweloidle.com
 * (#1359).
 */
const RETIRED = /shytalk\.shyden\.co\.uk|yawelo-idle\.shyden\.co\.uk/;

const TEXT = /\.(astro|css|js|json|md|mjs|ts|txt|yml)$/;
const text = (path: string) => TEXT.test(path);

const FILES = [
  ...filesUnder('src', text),
  ...filesUnder('functions', text),
  ...filesUnder('public', text),
  ...filesUnder('scripts', text),
  ...filesUnder('.github/workflows', text),
  'astro.config.mjs',
  'playwright.config.ts',
  'playwright.dev.config.ts',
  'playwright.prod.config.ts',
  'README.md',
];

const retiredHostsIn = (file: string): string[] =>
  readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, index) =>
      RETIRED.test(line) ? [`${file}:${index + 1}`] : [],
    );

describe('retired product hosts', () => {
  it('reads each name it means to refuse', () => {
    expect(RETIRED.test('https://shytalk.shyden.co.uk')).toBe(true);
    expect(RETIRED.test('https://dev.shytalk.shyden.co.uk')).toBe(true);
    expect(RETIRED.test('https://yawelo-idle.shyden.co.uk')).toBe(true);
    expect(RETIRED.test('https://dev.yawelo-idle.shyden.co.uk')).toBe(true);
  });

  it('no shipped file or build config names one', () => {
    expect(
      searched(FILES.flatMap(retiredHostsIn), {
        of: FILES,
        what: 'shipped files and build configs',
      }),
    ).toEqual([]);
  });
});
