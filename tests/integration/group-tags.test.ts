import { beforeAll, describe, expect, it } from 'vitest';
import {
  checkOneSuite,
  type TargetTests,
} from '@shyden-labs/playwright-devices';
import { ENGINES } from '../engines';
import { GROUP_ONLY } from '../group-tags';
import { listedTargets } from '../suite-listing';

/**
 * Every e2e test as Playwright itself lists it, tags and annotations included
 * (inherited from a describe as well as written on the test), held to
 * playwright-devices' one-suite rule (#1182, #1200, #1187): every target in a
 * group lists the same tests, and a test listed for one group only carries
 * that group's tag (`@phone`, `@desktop`) and a `group-only` reason. A project
 * `grep`, `testIgnore` or `testMatch` that drops a test from one target shows
 * up as that target listing different tests.
 *
 * This reads the listings alone: what each target RAN is judged by
 * `one-suite` over the run's own reports (build-and-test, and the device run).
 */

/**
 * Every group-only test today, with its tag and reason, read from the suite
 * (#1182 AC3). A new group-only test is added here, so a reviewer reads its
 * reason.
 */
const GROUP_ONLY_TESTS: readonly { id: string; tag: string; reason: string }[] =
  [
    {
      // #1367: the key is the subject; Cancel is the shared way out.
      id: 'tests/e2e/classroom-groups-print.spec.ts › the print panel › Escape closes the panel without printing',
      reason: 'a hardware keyboard: the phones have no Escape key',
      tag: 'desktop',
    },
    {
      // #1367: every other board test leaves by Exit.
      id: "tests/e2e/classroom-groups-projector.spec.ts › the projector view › a keyboard's Escape leaves the board, fresh or settled, and puts the results back",
      reason: 'a hardware keyboard: the phones have no Escape key',
      tag: 'desktop',
    },
    {
      // Shyden, 2026-11-18 (#1054): Space proven on every desktop browser.
      id: 'tests/e2e/homepage.spec.ts › the Yawelo Idle preview video › Space on the focused player plays it, and Space again pauses it',
      reason: 'a hardware keyboard: the phones have no Space key',
      tag: 'desktop',
    },
    {
      // #1367: the Tab walk is the subject.
      id: 'tests/e2e/not-found-report.spec.ts › a block walks its own fields from the keyboard, each labelled and described in its language',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1367: the Tab walk is the subject.
      id: 'tests/e2e/report-form.spec.ts › the disclosure opens from the keyboard and walks its fields in order',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
  ];

/** The phone's projects: one target, split only by whether a test installs a clock. */
const PHONE_PROJECTS = ['android-chrome-clock', 'android-chrome'];

/** The most the two listings below may take before the hook fails, naming itself. */
const LISTING_CEILING_MS = 60_000;

const GROUPS = {
  desktop: ENGINES.map(({ name }) => name),
  phone: ['android'],
};

let listed: Map<string, TargetTests>;

beforeAll(() => {
  const desktop = listedTargets('playwright.config.ts');
  const phone = listedTargets('playwright.device.config.ts');
  listed = new Map(
    GROUPS.desktop.map((name) => [name, desktop.get(name) ?? { tests: [] }]),
  );
  listed.set('android', {
    tests: PHONE_PROJECTS.flatMap((name) => phone.get(name)?.tests ?? []),
  });
}, LISTING_CEILING_MS);

describe('the listed suite meets the one-suite rule (#1187)', () => {
  it('lists tests for every desktop engine and the phone', () => {
    expect(
      [...listed].map(([name, { tests }]) => [name, tests.length > 0]),
    ).toEqual([...GROUPS.desktop, 'android'].map((name) => [name, true]));
  });

  it('lists the same tests on every target of a group, and tags each group-only test with a reason', () => {
    // Each target is handed its own listing as what it ran, every test
    // passed, so the only problems left are the listing's own.
    const ran = new Map(
      [...listed].map(([name, { tests }]) => [
        name,
        {
          tests: tests.map((test) => ({
            ...test,
            status: 'expected' as const,
          })),
        },
      ]),
    );
    expect(checkOneSuite({ listed, ran, groups: GROUPS }).problems).toEqual([]);
  });

  it('holds exactly the group-only tests listed here, each with its tag and reason', () => {
    const byId = new Map(
      [...listed.values()].flatMap(({ tests }) =>
        tests.map((test) => [test.id, test] as const),
      ),
    );
    const found = [...byId.values()].flatMap((test) =>
      test.tags
        .map((tag) => tag.replace(/^@/, ''))
        .filter((tag) => tag === 'phone' || tag === 'desktop')
        .map((tag) => ({
          id: test.id,
          reason:
            test.annotations.find((a) => a.type === GROUP_ONLY)?.description ??
            '',
          tag,
        })),
    );
    expect(found).toEqual(GROUP_ONLY_TESTS);
  });
});
