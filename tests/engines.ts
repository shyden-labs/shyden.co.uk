import type { PlaywrightTestProject } from '@playwright/test';
import { desktopProjects } from '@shyden-labs/playwright-devices/desktop';

/**
 * The three desktop engines every browser suite renders on: the e2e suite and,
 * since #350, the Functions suite. One list, so a fourth is added once. No
 * desktop browser poses as a phone (#1181): the phone group is the real
 * Android phone and the real iPhone, never an emulated profile. Their
 * profiles are playwright-devices' desktop browsers (#1187), so every project
 * runs the same ones.
 */
export const ENGINES = [
  { name: 'chromium' },
  { name: 'firefox' },
  { name: 'webkit' },
] as const;

/**
 * Playwright's WebKit plays sound through the GStreamer it ships, which ranks
 * a real audio output first, and a CI container has none. On 1.64.1 the
 * board's deal starting its sound inside a click left WebKit drawing no frame
 * for about 3.1 s, 4 times in 231 runs; with GStreamer's silent
 * `fakeaudiosink` ranked first, 0 in 300, the sound still playing (#919).
 */
export const WEBKIT_AUDIO = { GST_PLUGIN_FEATURE_RANK: 'fakeaudiosink:MAX' };

/**
 * The `use` of an engine's project, from Playwright's descriptor of its
 * device: as described, with the silent sink added for WebKit. A launch's
 * `env` replaces the browser's environment rather than adding to it, so the
 * sink goes in beside everything the browser would otherwise inherit, less
 * any variable held unset, which a launch cannot pass.
 */
export function engineUse<D extends { defaultBrowserType: string }>(
  device: D,
  env: Record<string, string | undefined>,
): D & { launchOptions?: { env: Record<string, string> } } {
  if (device.defaultBrowserType !== 'webkit') return { ...device };
  const inherited = Object.entries(env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  );
  return {
    ...device,
    launchOptions: {
      env: { ...Object.fromEntries(inherited), ...WEBKIT_AUDIO },
    },
  };
}

/**
 * Each engine's Playwright project: playwright-devices' desktop browser
 * (#1187), its `use` passed through `engineUse` so WebKit gets the silent
 * sink. A config adds what is its own (`testIgnore`) around it.
 */
export function engineProjects(
  env: Record<string, string | undefined>,
): { name: string; use: NonNullable<PlaywrightTestProject['use']> }[] {
  return desktopProjects(ENGINES.map((engine) => engine.name)).map(
    ({ name = '', use = {} }) => ({
      name,
      use: engineUse(use as typeof use & { defaultBrowserType: string }, env),
    }),
  );
}
