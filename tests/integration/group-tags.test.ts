import { beforeAll, describe, expect, it } from 'vitest';
import {
  checkOneSuite,
  type TargetTests,
} from '@shyden-labs/playwright-devices';
import { ENGINES } from '../engines';
import { GROUP_ONLY } from '../group-tags';
import { privateDocsProject } from '../sanity-on-build';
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
      // #1369: the header's Tab order is the subject (WCAG 2.1.1).
      id: 'tests/e2e/chrome.spec.ts › header + footer › the header is keyboard-reachable in order (WCAG 2.1.1)',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: keyboard focus on every header link is the subject.
      id: 'tests/e2e/chrome.spec.ts › header + footer › every header link can take focus, on every engine',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1125: the Tab walk from a clicked disclosure is the subject.
      id: 'tests/e2e/chrome.spec.ts › header + footer › /: focus walks on from every disclosure that was clicked',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1125: the Tab walk from a clicked disclosure is the subject.
      id: 'tests/e2e/chrome.spec.ts › header + footer › /classroom-groups: focus walks on from every disclosure that was clicked',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1125: the Tab walk from a clicked disclosure is the subject.
      id: 'tests/e2e/chrome.spec.ts › header + footer › /yeetalk-calculators: focus walks on from every disclosure that was clicked',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1125: the Tab walk from a clicked disclosure is the subject.
      id: 'tests/e2e/chrome.spec.ts › header + footer › /support: focus walks on from every disclosure that was clicked',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1125: the Tab walk from a clicked disclosure is the subject.
      id: 'tests/e2e/chrome.spec.ts › header + footer › /api/docs/: focus walks on from every disclosure that was clicked',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: split from the touch-target test; the phones open and close the menu by tap.
      id: 'tests/e2e/chrome.spec.ts › the header and its menu, at every width › Enter on the menu closes it again',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1367: the key is the subject; Cancel is the shared way out.
      id: 'tests/e2e/classroom-groups-print.spec.ts › the print panel › Escape closes the panel without printing',
      reason: 'a hardware keyboard: the phones have no Escape key',
      tag: 'desktop',
    },
    {
      // #1369: split from the shared bar test, which keeps the fade and the taps.
      id: 'tests/e2e/classroom-groups-projector.spec.ts › the projector view › the faded bar wakes to a pointer and a key, stays reachable by Tab, holds while focused, and Enter leaves',
      reason:
        'a mouse and a hardware keyboard: the phones have no pointer and no Tab key',
      tag: 'desktop',
    },
    {
      // #1367: every other board test leaves by Exit.
      id: "tests/e2e/classroom-groups-projector.spec.ts › the projector view › a keyboard's Escape leaves the board, fresh or settled, and puts the results back",
      reason: 'a hardware keyboard: the phones have no Escape key',
      tag: 'desktop',
    },
    {
      // #1369: split from the board theme test, which keeps the taps.
      id: "tests/e2e/classroom-groups-projector.spec.ts › the projected board reads from the back of the room (#1338) › the board's theme switch is reached by Tab, and Space switches it back",
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: focus and Enter on the link are the subject; the approval journey taps it.
      id: "tests/e2e/evidence-page.spec.ts › a verdict covers the journeys it was given on (#197) › the notice's link takes focus, and Enter goes to the journey it names",
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: the Tab order is the subject (WCAG 2.1.1).
      id: "tests/e2e/evidence-page.spec.ts › a verdict covers the journeys it was given on (#197) › Shift+Tab from the verdict buttons reaches the notice's link (WCAG 2.1.1)",
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: the ring is drawn for keyboard focus; split from the painted-right test.
      id: "tests/e2e/homepage.spec.ts › homepage content › light: the pause control's keyboard focus ring is painted right",
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: as above, dark.
      id: "tests/e2e/homepage.spec.ts › homepage content › dark: the pause control's keyboard focus ring is painted right",
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: split from the pause test, which ticks it by tap.
      id: 'tests/e2e/homepage.spec.ts › pause motion › the keyboard reaches the pause control, and Space ticks it',
      reason: 'a hardware keyboard: the phones have no Tab key',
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
    {
      // #1369: the skip link exists for Tab users.
      id: 'tests/e2e/skip-link.spec.ts › skip link — WCAG 2.4.1 › it is the FIRST thing a Tab reaches',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: only keyboard focus brings the off-screen link into view.
      id: 'tests/e2e/skip-link.spec.ts › skip link — WCAG 2.4.1 › it becomes visible when focused, and lands on the content',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: the keyboard focus ring is the picture; split from the header gallery test.
      id: 'tests/e2e/theme-gallery.spec.ts › light theme › interactive states › the theme switch, focused from the keyboard',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: as above, dark.
      id: 'tests/e2e/theme-gallery.spec.ts › dark theme › interactive states › the theme switch, focused from the keyboard',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
    {
      // #1369: split from the switch test, which toggles it by tap.
      id: 'tests/e2e/theme.spec.ts › the switch (#142 §5, AC3) › Tab gives the switch its ring, and Enter and Space each toggle it',
      reason: 'a hardware keyboard: the phones have no Tab key',
      tag: 'desktop',
    },
  ];

/** The phone's projects: one target, split only by whether a test installs a clock. */
const PHONE_PROJECTS = ['android-chrome-clock', 'android-chrome'];

/** The most the three listings below may take before the hook fails, naming itself. */
const LISTING_CEILING_MS = 60_000;

const GROUPS = {
  desktop: ENGINES.map(({ name }) => name),
  phone: ['android'],
};

let listed: Map<string, TargetTests>;

beforeAll(() => {
  const desktop = listedTargets('playwright.config.ts');
  // The private API docs' page checks run in the dev sanity run on a build,
  // the build that serves that page (#1419), one project per engine.
  const devBuild = listedTargets('playwright.dev.config.ts', {
    SANITY_ON_BUILD: '1',
  });
  const phone = listedTargets('playwright.device.config.ts');
  listed = new Map(
    GROUPS.desktop.map((name) => [
      name,
      {
        tests: [
          ...(desktop.get(name)?.tests ?? []),
          ...(devBuild.get(privateDocsProject(name))?.tests ?? []),
        ],
      },
    ]),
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
