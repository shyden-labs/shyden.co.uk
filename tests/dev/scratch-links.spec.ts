import { expect, test, type Page } from '@playwright/test';
import { tapOn } from '../real-touch';
import { PASS_COOKIE } from '../../scripts/dev-pass/door.ts';

// SCRATCH, never merged (#1455 AC3): the dev homepage's links to the other
// projects' dev sites, followed by real clicks without and with a pass.
const TARGETS = [
  { name: 'Yawelo Idle', host: 'dev.yaweloidle.com', env: 'PASS_YAWELO' },
  { name: 'ShyTalk', host: 'dev.shytalk.app', env: 'PASS_SHYTALK' },
];

const follow = async (page: Page, host: string): Promise<Page> => {
  await page.goto('/');
  const link = page.locator(`main a[href^="https://${host}"]`).first();
  const blank = (await link.getAttribute('target')) === '_blank';
  const opened = blank ? page.waitForEvent('popup') : undefined;
  await tapOn(link);
  const landed = opened ? await opened : page;
  await landed.waitForLoadState('domcontentloaded');
  return landed;
};

for (const { name, host, env } of TARGETS) {
  test(
    `${name}: with no pass the link ends at the sign-in`,
    {
      tag: '@deployed-only',
      annotation: {
        type: 'deployed-only',
        description: 'it follows links into other live dev sites',
      },
    },
    async ({ page }) => {
      const landed = await follow(page, host);
      await expect(landed).toHaveURL(
        /^https:\/\/[\w-]+\.cloudflareaccess\.com\//,
      );
    },
  );

  test(
    `${name}: with the sign-in's pass the link arrives on its dev site`,
    {
      tag: '@deployed-only',
      annotation: {
        type: 'deployed-only',
        description: 'it follows links into other live dev sites',
      },
    },
    async ({ page, context }) => {
      const pass = process.env[env];
      if (!pass) throw new Error(`${env} is not set`);
      await context.addCookies([
        {
          name: PASS_COOKIE,
          value: pass,
          domain: host,
          path: '/',
          httpOnly: true,
          secure: true,
          sameSite: 'Lax',
        },
      ]);
      const landed = await follow(page, host);
      await expect(landed).toHaveURL((url) => url.hostname === host);
      await expect(landed.locator('body')).toBeVisible();
      expect((await landed.title()).length).toBeGreaterThan(0);
      const status = await landed.evaluate(
        async () => (await fetch(location.href)).status,
      );
      expect(status).toBe(200);
      console.log(
        `${name}: arrived at ${landed.url().split('?')[0]}, "${await landed.title()}"`,
      );
    },
  );
}
