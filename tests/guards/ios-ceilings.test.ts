import { describe, expect, it } from 'vitest';
import {
  IOS_DIR,
  KINDS,
  ceilingBreaches,
  judgeSources,
  readCeilings,
  readIosSources,
  readModule,
} from '../ios-ceilings';
import { committableFiles, searched } from '../source-files';

/**
 * No check is ever added to an iPhone-only test file (#858). Shyden,
 * 2026-10-18, on an assertion added inside the iPhone's own Journey 14:
 * "this is illegal. follow the rules". A phone check is one test that
 * Android and the iPhone both run, from the same files (#839), so every
 * file under `tests/device/ios/` is held to the tests, assertions and
 * indirect checks (Shyden, 2026-10-19: "count calls to shared check helpers
 * too") and calls into the harness (the session's methods, forwarded the
 * same day) it wrote when this guard landed (`tests/ios-ceilings.json`), and
 * those figures only fall, through `npm run ceilings:record`.
 */

let read: ReturnType<typeof readIosSources> | undefined;
const sources = () => (read ??= readIosSources());

describe('no check is ever added to an iPhone-only file (#858)', () => {
  // `judgeSources` refuses a file its two readers, one of the text and one of
  // the parse, count differently, so each test is that control too.
  it.each([...sources()])('holds %s exactly at its ceiling', (file, source) => {
    const ceiling = Object.entries(readCeilings()).filter(
      ([recorded]) => recorded === file,
    );
    const { counts, refusals } = judgeSources(
      new Map([[file, source]]),
      readModule,
    );
    const findings = [
      ...refusals,
      ...ceilingBreaches(counts, Object.fromEntries(ceiling)),
    ];
    expect(findings, findings.join('\n')).toEqual([]);
  });

  it('holds no ceiling for a file that is gone', () => {
    const files = new Set(sources().keys());
    const recorded = Object.keys(readCeilings());
    expect(
      searched(
        recorded.filter((file) => !files.has(file)),
        { of: recorded, what: 'recorded ceilings' },
      ),
    ).toEqual([]);
  });

  it('reads every file git would commit there, the journeys among them', () => {
    // The population is the walk's, not a list, so a file added later is
    // read the day it appears; git's own list is the check on the walk.
    expect([...sources().keys()]).toEqual(
      committableFiles(
        (path) => path.startsWith(`${IOS_DIR}/`) && path.endsWith('.ts'),
      ),
    );
    const journeys = 'tests/device/ios/journeys.journey.ts';
    expect([...sources().keys()].filter((file) => file === journeys)).toEqual([
      journeys,
    ]);
  });

  it('keeps the recorded ceilings at or under their landing figures', () => {
    // A hand edit is the one way past the recorder: the totals recorded when
    // this landed (2026-10-19: 15 tests, 59 assertions, 29 indirect checks
    // and 266 calls into the harness, all in the journeys file) only ever
    // fall, and fall here by hand with the record.
    const ceilings = Object.values(readCeilings());
    const total = (kind: (typeof KINDS)[number]): number =>
      ceilings.reduce((sum, counts) => sum + counts[kind], 0);
    expect(total('tests')).toBeLessThanOrEqual(15);
    expect(total('assertions')).toBeLessThanOrEqual(59);
    expect(total('indirectChecks')).toBeLessThanOrEqual(29);
    expect(total('harnessCalls')).toBeLessThanOrEqual(266);
  });
});
