import { GROUP_ONLY } from '../group-tags';
import { tabTo } from '../tab-to';
import { beyond, scrollOver, tapOn } from '../real-touch';
import { openBoard } from '../board-settled';
import { test, expect } from './fixtures';
import { recorded, shoot } from './evidence';
import { refuseFullscreen, withGroups } from './helpers';
import { THEMES } from '../palette';
import { expectTheme } from '../themes';
import { atViewport } from '../viewport-at';

/**
 * Every built page in both themes (#142 §6.7), in every locale, at the
 * narrowest width the site supports and a laptop's. The assertion is the one
 * a theme can break on any page: it renders its theme, and nothing scrolls
 * sideways. The captures are what the operator reviews on the evidence page.
 * The page sweep itself is made on each page's walk (checks/theme-gallery.ts,
 * #1086); the interactive states stay here.
 */

// File level: `recorded` sets `video`, which Playwright refuses inside a
// describe ("Cannot use({ video }) in a describe group, because it forces a
// new worker"), and every test here acts, so all of them record.
test.use(recorded);

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme });

    // Each page renders this theme with no sideways scroll at 320 and 1280px:
    // read on its walk, checks/theme-gallery.ts (#1086).

    test.describe('interactive states', () => {
      test('the header: the phone menu and the language list', async ({
        page,
      }) => {
        await atViewport(page, { width: 390, height: 844 });
        await page.goto('/');
        await expectTheme(page, theme);
        const menu = page.locator('header details.menu > summary');
        await tapOn(menu);
        await expect(page.locator('header nav a').first()).toBeVisible();
        await shoot(page, `${theme}: the phone menu, open`);
        await tapOn(menu);

        const languages = page.locator('header details.lang-switch');
        await tapOn(languages.locator('summary'));
        await expect(languages.locator('a.entry').first()).toBeVisible();
        await shoot(
          page,
          `${theme}: the language list, open beside the compact label`,
          languages,
        );
        await tapOn(languages.locator('summary'));
      });

      // Split from the test above (#1369): the ring is drawn for keyboard
      // focus, which a phone's taps never give.
      test(
        'the theme switch, focused from the keyboard',
        {
          tag: '@desktop',
          annotation: {
            type: GROUP_ONLY,
            description: 'a hardware keyboard: the phones have no Tab key',
          },
        },
        async ({ page }) => {
          await atViewport(page, { width: 390, height: 844 });
          await page.goto('/');
          await expectTheme(page, theme);
          // A tap on the heading starts the walk from the page: WebKit keeps
          // keyboard focus on a clicked <summary> (#1034).
          await tapOn(page.locator('h1').first());
          const toggle = page.locator('header [data-theme-toggle]');
          // The switch sits just before the language list (#142 §5), so the
          // walk to it from the page goes back.
          await tabTo(toggle, 'backwards');
          await expect(toggle).toBeFocused();
          await shoot(
            page,
            `${theme}: the theme switch, focused`,
            page.locator('header'),
          );
        },
      );

      test('/classroom-groups: results, the roster, the docked bar, print and the full-screen board', async ({
        page,
      }) => {
        // The laptop's roster table at 1280 on a desktop engine; on a phone,
        // the phone's own width (#1179: the same test on every target).
        await atViewport(page, { width: 1280, height: 900 });
        // A refused requestFullscreen lands in the overlay on every engine,
        // so the board renders the same way wherever this runs.
        await refuseFullscreen(page);
        await withGroups(page);
        await expectTheme(page, theme);
        await expect(page.locator('#cg-results .group').first()).toBeVisible();
        await shoot(page, `${theme}: /classroom-groups with results`);

        await expect(page.locator('#cg-roster tbody tr').first()).toBeVisible();
        await shoot(page, `${theme}: the roster`, page.locator('#cg-roster'));

        // Back to the top the way a visitor goes, the real wheel or a finger
        // over the heading, past the whole distance scrolled by more than the
        // helper's tolerance (#1004, #1531).
        const scrolled = await page.evaluate(() => window.scrollY);
        await scrollOver(page.locator('h1').first(), beyond(-scrolled));
        expect(
          await page.evaluate(() => window.scrollY),
          'the page is back at its top',
        ).toBe(0);
        const bar = page.locator('p.actions');
        await expect(bar).toHaveCSS('position', 'sticky');
        // Docking is proved before the picture, as visual.spec proves it:
        // sticky holds whether or not the bar has reached the fold.
        const { bottom, fold } = await bar.evaluate((el) => ({
          bottom: el.getBoundingClientRect().bottom,
          fold: window.innerHeight,
        }));
        expect(bottom, 'the action bar rests on the fold').toBeCloseTo(fold, 0);
        await shoot(page, `${theme}: the action bar, docked`);

        await page.emulateMedia({ media: 'print' });
        await expect(page.locator('#cg-results .group').first()).toBeVisible();
        await shoot(page, `${theme}: the print preview`);
        await page.emulateMedia({ media: 'screen' });

        await openBoard(page);
        await expect(page.locator('#cg-board')).toBeVisible();
        await shoot(page, `${theme}: the full-screen board`);
      });
    });
  });
}
