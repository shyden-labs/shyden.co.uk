import { present } from '../../src/lib/present';
import { tabTo } from '../tab-to';
import {
  scrollOver,
  scrollToOn,
  setCheckedOn,
  tapAt,
  tapOn,
} from '../real-touch';
import type { Locator, Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { onRealDevice } from '../device/device-downloads';
import { GROUP_ONLY } from '../group-tags';
import { eachWidth } from '../each-width';
import { BAND_WIDTHS } from './checks/homepage';
import { recorded, shoot } from './evidence';
import {
  recordErrors,
  recordRequests,
  requestsEveryEngineMakes,
  urlMatching,
} from './recorders';
import { SHYTALK_MARK, asComputedRgb } from '../../src/lib/shytalk-brand';
import {
  LOCALES,
  getSiteStrings,
  localisePath,
  type Locale,
} from '../../src/lib/i18n';
import { searched } from '../source-files';
import { horizontalOverflow } from '../viewport';
import { readsAsLineWidth } from '../device-pixels';
import { THEMES } from '../palette';
import { emulateTheme, expectTheme, saveTheme } from '../themes';
import { contrastRatio } from './helpers';
import { contrast, parseColour } from '../wcag';
import { atViewport } from '../viewport-at';

test.use(recorded);

// Unset in test builds, so the page falls back to the production host. The
// dev deploy sets PUBLIC_SHYTALK_URL and is covered by the deploy-gate specs.
const SHYTALK_URL = 'https://shytalk.app';
const SHYTALK_HOST = 'shytalk.app';
// The same rule for Yawelo Idle (#403): PUBLIC_YAWELO_IDLE_URL is unset here, so
// the page links the production host. Neither product's new domain had a DNS
// record when this changed, by the operator's choice (2026-11-08, #1084), which no
// assertion here depends on: these read the href, they never follow it.
const YAWELO_IDLE_URL = 'https://yaweloidle.com';
const YAWELO_IDLE_HOST = 'yaweloidle.com';

// Merged journeys (#1086): a test that loads a page and reads it once per
// check repeated the same page load, and on a real phone the repeats were the
// time. So every check of one page, in one locale, at one width is one visit,
// and its checks are soft: one wrong value does not hide the ones after it.
// Reads of default state come first, before anything is pressed.
const expectNoScrollSoft = async (
  page: Page,
  note: string,
): Promise<number> => {
  const overflow = await horizontalOverflow(page);
  expect
    .soft(overflow, `${note} scrolls sideways by ${overflow}px`)
    .toBeLessThanOrEqual(0);
  return overflow;
};

// The pause checkbox, named for the band in the locale asked for.
const pauseControl = (page: Page, locale: Locale) =>
  page.getByRole('checkbox', {
    name: getSiteStrings(locale).home.pauseMotion,
    exact: true,
  });

// The track's offset on six consecutive frames; a moving band gives more
// than one distinct value. Runs in the page, so it reads what is painted.
const offsetsOf = (track: ReturnType<Page['locator']>) =>
  track.evaluate(async (element) => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) {
      await frame();
      seen.push(new DOMMatrix(getComputedStyle(element).transform).m41);
    }
    return seen;
  });

// Whether the band moved across those frames.
const moves = async (track: ReturnType<Page['locator']>) =>
  new Set(await offsetsOf(track)).size !== 1;

// The words a visitor can SEE in the control: every non-blank text node
// whose own element's layout box is more than a pixel in either direction.
// The hidden name is clipped to a 1px box; `innerText` would still return
// it. The layout box, not the bounding rect: the rail is tilted -1.6deg,
// and a 1px square turned that far has a bounding rect 1.0275px on a side
// (cos + sin), which read the clipped name as visible in every engine.
const visibleWords = (page: Page) =>
  page.locator('.band-pause').evaluate((label) => {
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    const seen: string[] = [];
    const all: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? '';
      if (!text) continue;
      all.push(text);
      const box = node.parentElement;
      if (box && (box.offsetWidth > 1 || box.offsetHeight > 1)) seen.push(text);
    }
    return { seen, all };
  });

// A badge's text sits on --glass, a translucent fill, over the card's
// opaque --surface: the one rendered stack of that shape, so it is what
// proves contrastRatio composites every layer rather than putting the
// first over white (#390 F127). Four badges since #403: each tool's "Live
// now" on its card, and each product's "Coming soon" straight on the page
// atmosphere, a different stack under the same glass fill.
const expectBadgesClearAA = async (badges: Locator): Promise<void> => {
  for (const badge of await badges.all())
    expect
      .soft(
        await contrastRatio(badge),
        `"${String(await badge.textContent())}"`,
      )
      .toBeGreaterThanOrEqual(4.5);
};

// The Yawelo Idle preview video, #835. Its files come from Yawelo Idle's own
// media host (#1193), which the shared fixture answers from tests/e2e/stand-ins/
// (see yawelo-media.ts), so these read the page's markup and behaviour; the
// real dev host is played by the dev sanity suite. Literal URLs and types, never the
// page's own constant: a value compared with its source asserts nothing.
const PROMO = 'https://media.yaweloidle.com/yawelo-idle-promo';
// MP4 first (Shyden, 2026-10-20): with WebM first the real iPhone stuck on
// the poster. The codec lists let an engine that cannot play one skip it.
const PROMO_SOURCES = [
  [`${PROMO}.mp4`, 'video/mp4; codecs="avc1.64001F, mp4a.40.2"'],
  [`${PROMO}.webm`, 'video/webm; codecs="vp9, opus"'],
];
// What the re-cut video shows, read from its own frames on 2026-12-05 (#1359),
// and the address only the old cut showed. Literals, never the catalogue.
const REMADE_VIDEO_FACTS = [
  'yaweloidle.com',
  'selamat pagi',
  'terima kasih',
  'selamat datang',
];
const OLD_VIDEO_ADDRESS = 'yawelo-idle.shyden.co.uk';
// The widths at which the preview's card is read, all of them among BAND_WIDTHS.
const PROMO_WIDTHS: readonly number[] = [320, 375, 768, 1280];

// Keyed by Locale, so a sixth language fails to compile until its sentence
// is written here (#390 F128): this listed English and Indonesian, the two
// locales there were when it was written, and never read the other three.
const OPENS: Record<Locale, string> = {
  en: 'opens',
  id: 'membuka',
  zh: '打开',
  vi: 'mở',
  th: 'เปิด',
};

test.describe('homepage content', () => {
  // The English homepage, read once. #370: the hero names no company, and the
  // English heading and title are the operator's pair (chosen 2026-09-27 from
  // four). The band scrolling away is last, since it moves the page.
  test('English homepage: hero, wordmark, contact link, phone frame, band scrolls away', async ({
    page,
  }) => {
    await page.goto('/');
    await expect
      .soft(page.locator('.hero h1'))
      .toHaveText('Shyden makes small software, with care.');
    await expect
      .soft(page)
      .toHaveTitle('Shyden — small software, made with care');

    await expect.soft(page.locator('h1')).toContainText(/Shyden/i);
    const cta = page.locator('.hero').getByRole('link', {
      name: /explore shytalk/i,
    });
    await expect.soft(cta).toHaveAttribute('href', SHYTALK_URL);
    // Both halves, or neither: noopener denies the opened page a handle back
    // to ours, noreferrer withholds the referrer.
    await expect.soft(cta).toHaveAttribute('rel', 'noopener noreferrer');
    await expect.soft(cta).toHaveAttribute('target', '_blank');
    for (const id of ['shytalk', 'yawelo-idle', 'tools', 'contact']) {
      await expect.soft(page.locator(`#${id}`)).toBeVisible();
    }
    await shoot(
      page,
      'the Aurora hero leads with ShyTalk',
      page.locator('.hero'),
    );

    const showcase = page.locator('#shytalk');
    const wordmark = showcase.locator('.shytalk-wordmark');
    await expect.soft(wordmark).toHaveText('ShyTalk');
    await expect.soft(wordmark.locator('span')).toHaveText('Talk');
    // The two-tone logo colours, READ FROM the single source they are
    // rendered from. A literal triple here is unsearchable and survives a
    // rebrand as a silently wrong expectation.
    await expect
      .soft(wordmark)
      .toHaveCSS('color', asComputedRgb(SHYTALK_MARK.shy));
    await expect
      .soft(wordmark.locator('span'))
      .toHaveCSS('color', asComputedRgb(SHYTALK_MARK.talk));
    await expect.soft(showcase.locator('.features li')).toHaveCount(4);
    await expect
      .soft(showcase.locator(`a[href="${SHYTALK_URL}"]`).last())
      .toHaveAttribute('rel', 'noopener noreferrer');
    await shoot(
      page,
      'the ShyTalk showcase and its two-tone wordmark',
      showcase,
    );

    // The label from the catalogue, not a copy of it: #665 changed "Email us"
    // to "Email me" and #1017 to "Get in touch", and a literal here went red
    // on copy it does not judge.
    await expect
      .soft(
        page.locator('#contact').getByRole('link', {
          name: getSiteStrings('en').home.getInTouch,
          exact: true,
        }),
      )
      .toHaveAttribute('href', '/support');

    // #390 F62. The bezel read `var(--line)`, a property defined nowhere, so
    // the whole border declaration was invalid and computed to `0px none`: the
    // frame the component describes was never drawn. Its image's aspect-ratio
    // divided two lengths (`280px / 616px`), which CSS refuses, so it computed
    // to `auto` and only the width and height attributes held the shape.
    const frame = page.locator('.frame');
    await expect.soft(frame).toHaveCount(1);
    const drawn = await frame.evaluate((element) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--border)';
      document.body.append(probe);
      const border = getComputedStyle(probe).color;
      probe.remove();
      const style = getComputedStyle(element);
      const image = element.querySelector('img');
      return {
        width: style.borderTopWidth,
        ratio: window.devicePixelRatio,
        style: style.borderTopStyle,
        color: style.borderTopColor,
        border,
        imageRatio: image ? getComputedStyle(image).aspectRatio : 'no image',
      };
    });
    expect.soft(drawn.style, 'bezel border style').toBe('solid');
    // Declared, or snapped at this screen's ratio, as the focus ring below is
    // (#805): the real phone reported 1.90476px, which is 5 whole device pixels
    // at a ratio of 2.625 (#1352).
    expect
      .soft(
        readsAsLineWidth(parseFloat(drawn.width), 2, drawn.ratio),
        `bezel border width: ${drawn.width} at a ratio of ${drawn.ratio}, declared 2px`,
      )
      .toBe(true);
    expect
      .soft(drawn.color, 'bezel border colour is --border')
      .toBe(drawn.border);
    expect
      .soft(drawn.imageRatio, "the capture's aspect-ratio")
      .toBe('280 / 616');
    await shoot(page, 'the ShyTalk phone frame draws its bezel');

    // AC1 of #599: the band scrolls away with the page.
    // Scrolled the way a visitor does, the real wheel or a finger over the
    // band, one pixel past its bottom edge (#1004).
    const clip = page.locator('.marquee-clip');
    await scrollToOn(clip);
    const before = await clip.boundingBox();
    if (before === null) throw new Error('band missing');
    await scrollOver(clip, Math.ceil(before.y + before.height) + 1);
    const bottom = await clip.evaluate(
      (el) => el.getBoundingClientRect().bottom,
    );
    expect
      .soft(bottom, 'the band is still on screen after scrolling past it')
      .toBeLessThanOrEqual(0);
    await shoot(
      page,
      `scrolled past, the band's bottom is at ${Math.round(bottom)}px`,
    );
  });

  // #403: ShyTalk and Yawelo Idle, both coming soon, with equal weight. Every
  // expected string is read from the locale's own catalogue, whose English
  // tests/unit/home-copy.test.ts pins to the operator's approved copy. One
  // visit per locale, so a language that drops a part names itself.
  for (const locale of LOCALES) {
    const home = localisePath('/', locale);
    test(`${locale}: hero, header nav, both product showcases, tool cards and showcase capture`, async ({
      page,
    }) => {
      const t = getSiteStrings(locale).home;
      await page.goto(home);

      // #370: the label above the heading is gone in every locale.
      await expect.soft(page.locator('.hero h1')).toBeVisible();
      await expect.soft(page.locator('.hero .eyebrow')).toHaveCount(0);

      // Asserting the READ sentence, not just that the parts exist: the label
      // and the host are separate expression nodes, and the space between them
      // is dropped whenever a formatter puts them on separate lines — which
      // shipped "building.support@shyden.co.uk" to real phones on the old
      // contact copy. Checking either node alone cannot see that; only the
      // rendered text can. Two annotations since #403, one under each
      // product's button, in the order the buttons stand.
      await expect
        .soft(page.locator('.hero .opens'))
        .toHaveText([
          `${OPENS[locale]} ${SHYTALK_HOST}`,
          `${OPENS[locale]} ${YAWELO_IDLE_HOST}`,
        ]);

      // The hero offers both products, ShyTalk then Yawelo Idle.
      const links = page.locator('.hero .cta-item a');
      await expect
        .soft(links)
        .toHaveText([t.exploreShytalk, t.exploreYaweloIdle]);
      await expect.soft(links.nth(0)).toHaveAttribute('href', SHYTALK_URL);
      await expect.soft(links.nth(1)).toHaveAttribute('href', YAWELO_IDLE_URL);
      for (const n of [0, 1]) {
        await expect
          .soft(links.nth(n))
          .toHaveAttribute('rel', 'noopener noreferrer');
        await expect.soft(links.nth(n)).toHaveAttribute('target', '_blank');
      }
      await shoot(
        page,
        `${locale}: the hero's two products`,
        page.locator('.hero'),
      );

      // Both halves of a nav fragment, in every locale.
      //
      // An anchor is a contract between two files with no compiler between
      // them: retiring #services left Header.astro pointing at it, and the
      // typechecker caught all eleven i18n key removals in the same refactor
      // while being blind to this one.
      //
      // The PATH is asserted as well as the fragment, because checking only
      // the fragment on the page you are already on cannot fail: a bare
      // `/#shytalk` served on /id/ would resolve its fragment here and throw a
      // real visitor back to the ENGLISH homepage. Header.astro documents that
      // hazard in a comment and nothing tested it.
      //
      // Every locale, derived (#390 F128): this read en, id and th by hand, so
      // a Chinese or Vietnamese header sending visitors to the English page
      // passed.
      const hrefs = await page
        .locator('header nav a')
        .evaluateAll((navLinks) =>
          navLinks.map(
            (l) => (l as HTMLAnchorElement).getAttribute('href') ?? '',
          ),
        );
      const fragmented = hrefs.filter((h) => h.includes('#'));
      // Liveness: an empty nav passes a per-item loop having checked nothing.
      expect
        .soft(
          fragmented.length,
          `${home} rendered no fragment nav links at all`,
        )
        .toBeGreaterThan(0);

      for (const href of fragmented) {
        const [path = '', fragment] = href.split('#');
        // `/id/#tools` and `/id#tools` both stay put; `/#tools` does not.
        expect
          .soft(
            path.endsWith('/') ? path : `${path}/`,
            `${home}: nav link ${href} leaves this locale`,
          )
          .toBe(home);
        await expect
          .soft(
            page.locator(`#${String(fragment)}`),
            `${home}: nav points at #${String(fragment)}, which the page does not render`,
          )
          .toHaveCount(1);
      }
      // A section id is a contract with no compiler between the files —
      // retiring #services left the header linking at nothing, and `astro
      // check` cannot see it.
      await shoot(
        page,
        `${home}: all ${fragmented.length} nav fragments resolve in-locale`,
        page.locator('header'),
      );

      // The header links to Yawelo Idle, in this locale.
      const base = home === '/' ? '' : home.replace(/\/$/, '');
      const navLink = page.locator(`header nav a[href="${base}/#yawelo-idle"]`);
      await expect.soft(navLink).toHaveCount(1);
      await expect
        .soft(navLink)
        .toHaveText(getSiteStrings(locale).nav.yaweloIdle);

      // The Yawelo Idle showcase follows ShyTalk's, with its badge, four
      // features and link.
      const section = page.locator('#yawelo-idle');
      await expect.soft(section).toBeVisible();
      // Straight after ShyTalk's showcase. ShyTalk's position is asserted
      // first, so a page missing it cannot pass on -1 + 1 = 0.
      const ids = await page
        .locator('section[id]')
        .evaluateAll((sections) => sections.map((s) => s.id));
      expect.soft(ids, 'the sections, in page order').toContain('shytalk');
      expect
        .soft(ids.indexOf('yawelo-idle'), 'Yawelo Idle follows ShyTalk')
        .toBe(ids.indexOf('shytalk') + 1);
      await expect.soft(section.locator('.kicker')).toBeVisible();
      await expect
        .soft(section.locator('.kicker'))
        .toHaveText(t.yaweloIdleKicker);
      await expect.soft(section.locator('h2')).toBeVisible();
      await expect.soft(section.locator('h2')).toHaveText('Yawelo Idle');
      const yaweloBadge = section.locator('.showcase-head .status-badge');
      await expect.soft(yaweloBadge).toBeVisible();
      await expect.soft(yaweloBadge).toHaveText(t.comingSoon);
      await expect
        .soft(section.locator('.features li'))
        .toHaveText([
          t.yaweloIdleFeature1,
          t.yaweloIdleFeature2,
          t.yaweloIdleFeature3,
          t.yaweloIdleFeature4,
        ]);
      const link = section.getByRole('link', { name: t.visitYaweloIdle });
      await expect.soft(link).toHaveAttribute('href', YAWELO_IDLE_URL);
      await expect.soft(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect.soft(link).toHaveAttribute('target', '_blank');
      // No image is invented here: its one picture is the preview video's
      // poster, from the shared media host (the preview's checks below).
      await expect.soft(section.locator('img, svg, picture')).toHaveCount(0);
      await shoot(
        page,
        `${locale}: the Yawelo Idle showcase, coming soon`,
        section,
      );

      // ShyTalk wears the same Coming soon badge beside its heading.
      const head = page.locator('#shytalk .showcase-head');
      await expect.soft(head.locator('h2 .shytalk-wordmark')).toBeVisible();
      const shytalkBadge = head.locator('.status-badge');
      await expect.soft(shytalkBadge).toBeVisible();
      await expect.soft(shytalkBadge).toHaveText(t.comingSoon);
      await expect
        .soft(page.locator('#shytalk .kicker'))
        .toHaveText(t.shytalkKicker);
      await shoot(page, `${locale}: ShyTalk, coming soon`, head);

      // Every locale (#390 F129). On `/` the English path is also the right
      // one, so English alone cannot fail "in-locale"; this read only `/`, and
      // the Indonesian half sat in classroom-groups.spec.ts with zh, vi and th
      // unread.
      const tools = page.locator('#tools');
      await expect.soft(tools.locator('.work-card')).toHaveCount(2);
      // Each card's badge says so, in this locale: #403 moved the words into
      // StatusBadge, and an emptied badge left every count here green.
      const live = getSiteStrings(locale).home.toolBadge;
      const toolBadges = tools.locator('.status-badge');
      await expect.soft(toolBadges).toHaveText([live, live]);
      // A screen reader hears each card's title, badge and description, not
      // the title alone (#390 F10: an aria-label replaced the whole name).
      const cardCopy = getSiteStrings(locale).home;
      for (const [title, body] of [
        [cardCopy.workCalculatorsTitle, cardCopy.workCalculatorsBody],
        [cardCopy.workClassroomTitle, cardCopy.workClassroomBody],
      ] as const) {
        const card = tools.getByRole('link', { name: title });
        await expect.soft(card).toHaveCount(1);
        await expect
          .soft(card)
          .toHaveAccessibleName(
            new RegExp(
              [title, live, body]
                .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
                .join('.*'),
              's',
            ),
          );
      }
      for (const n of [0, 1])
        await expect.soft(toolBadges.nth(n)).toBeVisible();
      // The exact set: each tool once, in this locale, and nothing else.
      const toolHrefs = await tools
        .locator('a[href]')
        .evaluateAll((anchors) => anchors.map((l) => l.getAttribute('href')));
      expect
        .soft(toolHrefs.sort(), 'the tool links')
        .toEqual(
          ['/classroom-groups', '/yeetalk-calculators'].map((tool) =>
            localisePath(tool, locale),
          ),
        );
      await shoot(
        page,
        `${locale}: both tool cards, badged and in-locale`,
        tools,
      );

      // The point of #138 is that the Thai page shows the app IN THAI. One
      // visit per locale proves each capture arrives (#420); the test after
      // this one holds the load-bearing fact, that the five are DISTINCT,
      // because "an image exists" is satisfied by one capture under five
      // names. Last, since it scrolls.
      const img = page.locator('#shytalk .frame img');
      await expect.soft(img).toHaveCount(1);

      const alt = (await img.getAttribute('alt')) ?? '';
      expect.soft(alt.trim().length, 'alt text').toBeGreaterThan(0);

      // The frame is below the fold and the image is lazy, so it must be
      // scrolled to before it will load at all.
      await scrollToOn(img);
      // A broken src still renders an <img> element and still passes
      // toHaveCount(1). naturalWidth is the only thing that separates "the
      // markup is there" from "the picture arrived".
      await expect
        .poll(
          () => img.evaluate((el) => (el as HTMLImageElement).naturalWidth),
          { message: 'capture never decoded' },
        )
        .toBeGreaterThan(0);

      // One frame per locale is the whole ticket, so it is the whole evidence:
      // the operator judges the Thai capture is Thai by looking at it. Clipped
      // to the section so the two-column layout he chose is visible alongside.
      await shoot(
        page,
        `${locale}: the showcase shows a real room capture in that locale`,
        page.locator('#shytalk'),
      );
    });

    // The band, the pause control and the preview video, in this locale. The
    // preview's details are opened last: that is the only press.
    test(`${locale}: band, pause control and Yawelo Idle video, then the video's description opens`, async ({
      page,
    }) => {
      const t = getSiteStrings(locale).home;
      const reported = recordErrors(page);
      await page.goto(home);

      // The band is the first thing after the header, in normal flow: it
      // scrolls away and is never pinned (operator, 2026-10-07).
      await expect.soft(page.locator('main > .band')).toHaveCount(1);
      const facts = await page.evaluate(() => {
        const main = document.querySelector('main');
        const band = document.querySelector('.band');
        const hero = document.querySelector('.hero');
        if (!main || !band || !hero)
          throw new Error('main, band or hero missing');
        const positions = [
          band,
          band.querySelector('.marquee-clip'),
          band.querySelector('.marquee'),
        ].map((el) => (el ? getComputedStyle(el).position : 'missing'));
        return {
          first: main.firstElementChild === band,
          before: !!(
            band.compareDocumentPosition(hero) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ),
          positions,
        };
      });
      expect
        .soft(facts.first, 'the band is not the first element child of main')
        .toBe(true);
      expect
        .soft(facts.before, 'the band does not precede the hero')
        .toBe(true);
      expect
        .soft(
          searched(
            facts.positions.filter(
              (p) => p === 'sticky' || p === 'fixed' || p === 'missing',
            ),
            {
              of: facts.positions,
              what: 'band elements whose position is read',
            },
          ),
          'the band, its clip or its strip is pinned',
        )
        .toEqual([]);
      expect.soft(facts.positions).toHaveLength(3);
      await shoot(
        page,
        `${locale}: the band is first in main, before the hero, unpinned`,
      );

      // #598, WCAG 2.2.2 (Pause, Stop, Hide, level A): the band moves for
      // longer than five seconds with nothing the visitor can do about it, and
      // the operating system's reduce-motion setting is not a mechanism the
      // PAGE provides. The control is a native checkbox beside the band, never
      // inside its aria-hidden subtree, and CSS alone pauses the track: the
      // homepage still ships only the theme script.
      const control = pauseControl(page, locale);
      await expect.soft(control).toHaveCount(1);
      await expect.soft(control).toBeVisible();
      await expect.soft(control).not.toBeChecked();
      expect
        .soft(
          await control.evaluate((el) => el.closest('[aria-hidden="true"]')),
          'the control sits inside an aria-hidden ancestor',
        )
        .toBeNull();
      await expect
        .soft(page.locator('.marquee-clip'))
        .toHaveAttribute('aria-hidden', 'true');

      // #619: the control is a small icon on the strip. Its name stays the
      // locale's `pauseMotion`, read by a screen reader only.
      const name = t.pauseMotion;
      const words = await visibleWords(page);
      expect.soft(words.all, 'the text the control holds').toEqual([name]);
      expect
        .soft(
          searched(words.seen, {
            of: words.all,
            what: 'text nodes in the pause control',
          }),
          'words a visitor can see in the control',
        )
        .toEqual([]);
      await expect.soft(control).toHaveCount(1);
      await expect.soft(control).toHaveAccessibleName(name);
      // Two icons, and both hidden from the accessibility tree.
      await expect.soft(page.locator('.band-pause svg')).toHaveCount(2);
      await expect
        .soft(page.locator('.band-pause svg[aria-hidden="true"]'))
        .toHaveCount(2);
      await expect
        .soft(page.locator('.band-pause svg[data-icon="pause"]'))
        .toBeVisible();

      // The preview is a native player with its poster, sized before it loads.
      const video = page.locator('#yawelo-idle video');
      await expect.soft(video).toHaveCount(1);
      await expect.soft(video).toBeVisible();
      await expect.soft(video).toHaveAttribute('controls', '');
      await expect.soft(video).toHaveAttribute('preload', 'none');
      await expect.soft(video).toHaveAttribute('playsinline', '');
      await expect.soft(video).toHaveAttribute('width', '1280');
      await expect.soft(video).toHaveAttribute('height', '720');
      await expect.soft(video).toHaveAttribute('poster', `${PROMO}-poster.jpg`);
      // Tap to play, ruled 2026-10-16: nothing starts on its own.
      await expect.soft(video).not.toHaveAttribute('autoplay');
      await expect.soft(video).not.toHaveAttribute('muted');
      await expect.soft(video).not.toHaveAttribute('loop');
      await expect.soft(video).toHaveAccessibleName(t.yaweloIdleVideoName);
      expect
        .soft(
          await video
            .locator('source')
            .evaluateAll((sources) =>
              sources.map((s) => [
                s.getAttribute('src'),
                s.getAttribute('type'),
              ]),
            ),
          'the sources, in order',
        )
        .toEqual(PROMO_SOURCES);
      // Explicit width and height give the box its 16:9 before a byte loads.
      const videoBox = await video.boundingBox();
      expect.soft(videoBox).not.toBeNull();
      if (videoBox)
        expect.soft(videoBox.width / videoBox.height).toBeCloseTo(16 / 9, 1);

      // Every locale (#390 F129): each loads its own capture and copy, and
      // this read only the English page. Before the one press below, so it
      // judges the load.
      await reported.expectNone(`the ${locale} homepage loads without errors`);

      // What the video shows is one tap away, and describes the video.
      const shows = page.locator('#yawelo-idle details');
      const summary = shows.locator('summary');
      const description = shows.locator('p');
      await expect.soft(summary).toBeVisible();
      await expect.soft(summary).toHaveText(t.yaweloIdleVideoShows);
      await expect.soft(description).toHaveCount(1);
      await expect.soft(description).toBeHidden();
      const box = await summary.boundingBox();
      expect.soft(box).not.toBeNull();
      if (box) expect.soft(Math.round(box.height)).toBeGreaterThanOrEqual(44);
      await tapOn(summary);
      await expect.soft(description).toBeVisible();
      await expect.soft(description).toHaveText(t.yaweloIdleVideoDescription);
      // The description is the video's own, closed or open.
      await expect
        .soft(video)
        .toHaveAccessibleDescription(t.yaweloIdleVideoDescription);
      // #1359: the description tells of the video as it was re-cut, in every
      // theme the device can ask for. Read against the video's own facts, not
      // the catalogue, so a catalogue still describing the old cut fails here:
      // the re-cut's closing card shows yaweloidle.com, its middle the three
      // Indonesian phrases (kept in Indonesian in every language), and the old
      // cut's address appears nowhere.
      for (const theme of THEMES) {
        await emulateTheme(page, theme);
        await expect.soft(description, `${theme}: shown`).toBeVisible();
        await expect
          .soft(description, `${theme}: the catalogue's words`)
          .toHaveText(t.yaweloIdleVideoDescription);
        for (const fact of REMADE_VIDEO_FACTS)
          await expect
            .soft(description, `${theme}: names ${fact}`)
            .toContainText(fact);
        await expect
          .soft(description, `${theme}: not the old cut's address`)
          .not.toContainText(OLD_VIDEO_ADDRESS);
      }
      await shoot(page, `${locale}: what the Yawelo Idle preview shows`, shows);
    });
  }

  // #142 §3.4, AC14: the mark keeps its own tones in both themes, sits on its
  // own tile in light and on nothing in dark. The tile is pinned to
  // SHYTALK_MARK, the brief, never read back from tokens.css: a value read
  // from the file the page is built from moves with the page, and asserts
  // nothing (S22). One visit per theme (#420); the focus ring is last, since
  // it moves focus. Both dark routes of the badges are read: the device's
  // setting here, a saved choice over a light device in the next test.
  const TILE = {
    light: asComputedRgb(SHYTALK_MARK.tile),
    dark: 'rgba(0, 0, 0, 0)',
  } as const;
  for (const theme of THEMES)
    test(`${theme}: wordmark tones, status badges and pause icon are painted right`, async ({
      page,
    }) => {
      await page.goto('/');
      const badges = page.locator('.status-badge');
      await expect.soft(badges).toHaveCount(4);
      await emulateTheme(page, theme);

      const wordmark = page.locator('#shytalk .shytalk-wordmark');
      await expect
        .soft(wordmark)
        .toHaveCSS('color', asComputedRgb(SHYTALK_MARK.shy));
      await expect.soft(wordmark).toHaveCSS('background-color', TILE[theme]);

      await expectBadgesClearAA(badges);

      const icon = page.locator('.band-pause svg[data-icon="pause"]');
      await expect.soft(icon).toBeVisible();
      const iconRatio = await contrastRatio(icon);
      expect
        .soft(iconRatio, `${theme}: the icon on its disc`)
        .toBeGreaterThanOrEqual(3);
      const groundOf = (selector: string) =>
        page
          .locator(selector)
          .evaluate((el) => getComputedStyle(el).backgroundColor);
      const grounds = {
        disc: await groundOf('.band-pause-disc'),
        strip: await groundOf('.marquee'),
      };
      const disc = present(parseColour(grounds.disc), 'disc');
      const strip = present(parseColour(grounds.strip), 'strip');
      expect
        .soft(disc.alpha, `${theme}: the disc paints a solid ground`)
        .toBe(1);
      expect
        .soft(strip.alpha, `${theme}: the strip paints a solid ground`)
        .toBe(1);
      expect
        .soft(
          contrast(disc.rgb, strip.rgb),
          `${theme}: the disc (${grounds.disc}) against the strip (${grounds.strip})`,
        )
        .toBeGreaterThanOrEqual(3);
    });

  // Split from the test above (#1369): the ring is drawn for keyboard focus,
  // which a phone's taps never give.
  for (const theme of THEMES)
    test(
      `${theme}: the pause control's keyboard focus ring is painted right`,
      {
        tag: '@desktop',
        annotation: {
          type: GROUP_ONLY,
          description: 'a hardware keyboard: the phones have no Tab key',
        },
      },
      async ({ page, browserName }) => {
        await page.goto('/');
        await emulateTheme(page, theme);
        const control = pauseControl(page, 'en');
        await tabTo(page.locator('.hero a').first());
        await page.keyboard.press(
          browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab',
        );
        await expect.soft(control).toBeFocused();
        const ring = await control.evaluate((element) => {
          const input = element as HTMLInputElement;
          const style = getComputedStyle(input);
          const ringDisc = input
            .closest('.band-pause')
            ?.querySelector<HTMLElement>('.band-pause-disc');
          if (!ringDisc) throw new Error('the pause control has no disc');
          // --accent as the browser resolves it, to hold the ring's colour to.
          const probe = document.createElement('span');
          probe.style.color = 'var(--accent)';
          document.body.append(probe);
          const accent = getComputedStyle(probe).color;
          probe.remove();
          // The ring's own box, and every ancestor that clips its overflow and
          // does not hold that box whole.
          const reach =
            parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
          const r = input.getBoundingClientRect();
          const walked: string[] = [];
          const clipping: string[] = [];
          for (
            let at = input.parentElement;
            at && at !== document.body;
            at = at.parentElement
          ) {
            const ancestor = `${at.tagName.toLowerCase()}.${at.className}`;
            walked.push(ancestor);
            const cs = getComputedStyle(at);
            if (cs.overflowX === 'visible' && cs.overflowY === 'visible')
              continue;
            const a = at.getBoundingClientRect();
            if (
              r.left - reach < a.left ||
              r.right + reach > a.right ||
              r.top - reach < a.top ||
              r.bottom + reach > a.bottom
            )
              clipping.push(ancestor);
          }
          return {
            focusVisible: input.matches(':focus-visible'),
            style: style.outlineStyle,
            width: parseFloat(style.outlineWidth),
            ratio: window.devicePixelRatio,
            offset: parseFloat(style.outlineOffset),
            colour: style.outlineColor,
            accent,
            outer:
              input.offsetWidth / 2 +
              parseFloat(style.outlineOffset) +
              parseFloat(style.outlineWidth),
            discRadius: ringDisc.offsetWidth / 2,
            discGround: getComputedStyle(ringDisc).backgroundColor,
            walked,
            clipping,
          };
        });
        expect
          .soft(ring.focusVisible, 'the control matches :focus-visible')
          .toBe(true);
        expect.soft(ring.style, 'the ring is drawn').toBe('solid');
        // Declared, or snapped at this screen's ratio (#805): 2.857px on the
        // 3.5x phone, 3 on emulated Chrome at 2.75.
        expect
          .soft(
            readsAsLineWidth(ring.width, 3, ring.ratio),
            `the site's 3px ring: read ${ring.width} at a ratio of ${ring.ratio}`,
          )
          .toBe(true);
        expect.soft(ring.offset, "the site's 2px offset").toBe(2);
        expect.soft(ring.colour, "the site's --accent ring").toBe(ring.accent);
        // Drawn ON the disc, with disc still showing outside it: an --accent
        // ring outside the disc would sit on the --accent strip and vanish.
        expect
          .soft(
            ring.outer,
            `the ring reaches ${ring.outer}px from the middle; the disc is ${ring.discRadius}px`,
          )
          .toBeLessThan(ring.discRadius);
        const colour = present(parseColour(ring.colour), 'colour');
        const ground = present(parseColour(ring.discGround), 'ground');
        expect
          .soft(
            contrast(colour.rgb, ground.rgb),
            `${theme}: the ring (${ring.colour}) on the disc (${ring.discGround})`,
          )
          .toBeGreaterThanOrEqual(3);
        expect
          .soft(
            searched(ring.clipping, {
              of: ring.walked,
              what: "the pause control's ancestors",
            }),
            'ancestors that clip the ring',
          )
          .toEqual([]);
        await shoot(page, `${theme}: keyboard focus rings the pause disc`);
      },
    );

  // The third route to dark: a saved choice over a light device reaches a
  // different block of tokens.css than the device's own setting.
  test('dark, saved over a light device: every status badge clears AA as painted', async ({
    page,
  }) => {
    await page.goto('/');
    const badges = page.locator('.status-badge');
    await expect.soft(badges).toHaveCount(4);
    await emulateTheme(page, 'light');
    await saveTheme(page, 'dark');
    await expectTheme(page, 'dark');
    await expectBadgesClearAA(badges);
  });

  // The ShyTalk wordmark on paper, and the pause control with it: both are on
  // screen only. Measured on one print-media page.
  test('on paper: the wordmark prints in the page ink with no tile, and the pause control is gone', async ({
    page,
  }) => {
    await page.goto('/');
    const wordmark = page.locator('#shytalk .shytalk-wordmark');
    await page.emulateMedia({ media: 'print' });
    const ink = await page
      .locator('body')
      .evaluate((body) => getComputedStyle(body).color);
    await expect.soft(wordmark).toHaveCSS('color', ink);
    await expect
      .soft(wordmark)
      .toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const target = page.locator('.band-pause');
    await expect.soft(target).toHaveCount(1);
    await expect.soft(target).toBeHidden();
  });

  // A cross-case fact, so one test, but it renders nothing per language: each
  // homepage's HTML is fetched and its frame's src read in place.
  test('the showcase frame is a different capture in every locale', async ({
    page,
    request,
  }) => {
    const pages = await Promise.all(
      LOCALES.map(async (locale) =>
        (await request.get(localisePath('/', locale))).text(),
      ),
    );
    await page.goto('/');
    const srcs = await page.evaluate(
      (htmls) =>
        htmls.map(
          (html) =>
            new DOMParser()
              .parseFromString(html, 'text/html')
              .querySelector('#shytalk .frame img')
              ?.getAttribute('src') ?? '',
        ),
      pages,
    );
    expect(srcs.filter(Boolean), 'a frame with no src').toHaveLength(
      LOCALES.length,
    );
    expect(
      new Set(srcs).size,
      `distinct captures across ${LOCALES.join(', ')}: ${srcs.join(', ')}`,
    ).toBe(LOCALES.length);
  });

  test('call-to-action buttons meet the 44×44px touch target', async ({
    page,
  }) => {
    const took = await atViewport(page, { width: 375, height: 800 });
    await page.goto('/');
    const btns = page.locator('.btn');
    await expect(btns.first()).toBeVisible();
    for (const b of await btns.all()) {
      const box = present(await b.boundingBox(), 'box');
      expect(box).not.toBeNull();
      expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);
      expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
    }
    await shoot(
      page,
      `${took.width}px: all ${await btns.count()} buttons clear 44x44px`,
    );
  });
});

test.describe('the language band sits under the header (#599)', () => {
  // Geometry of the rendered page, read in the page. `clip` is the band's own
  // clip box: the rotated strip never paints outside it.
  const readBand = (page: Page) =>
    page.evaluate(() => {
      const box = (selector: string) => {
        const el = document.querySelector(selector);
        if (!el) throw new Error(`${selector} missing`);
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
      };
      return { header: box('header'), clip: box('.marquee-clip') };
    });

  // The English homepage at each width, read once: the band against the
  // header, the pause disc on the strip, the 44px target pressed at each edge,
  // and (where the preview's card is read) the preview inside its card. The
  // page is read before any press, and scrolled only after the edges are hit.
  test('at every width: band, header, pause disc and video card lay out right, no sideways scroll', async ({
    page,
  }) => {
    await eachWidth(
      page,
      BAND_WIDTHS.map((width) => ({ width, height: 900 })),
      async (took, asked) => {
        await page.goto('/');
        const control = pauseControl(page, 'en');

        // AC3 at load: the band and the header do not intersect.
        const { header, clip } = await readBand(page);
        expect
          .soft(
            clip.top,
            `the band's top (${clip.top}) is above the header's bottom (${header.bottom})`,
          )
          .toBeGreaterThanOrEqual(header.bottom);
        await shoot(
          page,
          `${took.width}px: the band starts at ${Math.round(clip.top)}px, the header ends at ${Math.round(header.bottom)}px`,
        );

        // No row sits between the header and the strip.
        const facts = await page.evaluate(() => {
          const headerEl = document.querySelector('header');
          const strip = document.querySelector<HTMLElement>('.marquee');
          const band = document.querySelector('.band');
          const target = document.querySelector('.band-pause');
          if (!headerEl || !strip || !band || !target)
            throw new Error('header, strip, band or control missing');
          // The strip is rotated, so its bounding box is not its layout box:
          // its LAYOUT top is the band's top plus its own offset.
          const layoutTop = band.getBoundingClientRect().top + strip.offsetTop;
          const t = target.getBoundingClientRect();
          return {
            gap: layoutTop - headerEl.getBoundingClientRect().bottom,
            margin: parseFloat(getComputedStyle(strip).marginTop),
            targetMid: t.top + t.height / 2,
            layoutTop,
          };
        });
        expect
          .soft(facts.margin, "the strip's own top margin")
          .toBeGreaterThan(0);
        expect
          .soft(
            facts.gap,
            `${took.width}px: header bottom to strip top is ${facts.gap}px; the strip's own margin is ${facts.margin}px`,
          )
          .toBeLessThanOrEqual(facts.margin + 1);
        expect
          .soft(facts.targetMid, 'the control sits in the gap above the strip')
          .toBeGreaterThanOrEqual(facts.layoutTop);

        // Every locale at every width (#423): theme-gallery reads every locale
        // at 320 and 1280px only, so 375 and 768px were read in English alone.
        // English is read here; the other locales have their own tests below.
        // This is the guard the marquee tripped: a rotated-and-scaled element
        // is not clipped by an ancestor's `overflow`, so it pushed 10px of
        // sideways scroll at every width. 1217 unit tests could not see it.
        const overflow = await expectNoScrollSoft(page, page.url());
        await shoot(
          page,
          `en ${took.width}px: horizontal overflow is ${overflow}px`,
        );

        // The disc is small, on the strip's tilted middle, and its 44px target
        // takes a click at every edge. Geometry is read in the page from layout
        // boxes (`offsetWidth`), because the control sits on a rail tilted like
        // the strip, and a rotated box's bounding rect is larger than the box.
        const at = await page.evaluate(() => {
          const target = document.querySelector<HTMLElement>('.band-pause');
          const disc = document.querySelector<HTMLElement>('.band-pause-disc');
          const strip = document.querySelector<HTMLElement>('.marquee');
          if (!target || !disc || !strip)
            throw new Error('control, disc or strip missing');
          const centre = (el: Element) => {
            const r = el.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          };
          // The strip's tilt and scale, from the matrix the browser computed.
          const m = new DOMMatrix(getComputedStyle(strip).transform);
          const angle = Math.atan2(m.b, m.a);
          const scale = Math.hypot(m.a, m.b);
          const s = centre(strip);
          const d = centre(disc);
          // How far the disc's middle is from the strip's middle LINE, measured
          // across the strip, and how much strip there is either side of it.
          const across =
            Math.abs(d.y - (s.y + (d.x - s.x) * Math.tan(angle))) *
            Math.cos(angle);
          const t = centre(target);
          const reach = target.offsetWidth / 2 - 2;
          return {
            disc: { w: disc.offsetWidth, h: disc.offsetHeight },
            target: { w: target.offsetWidth, h: target.offsetHeight },
            stripHeight: strip.offsetHeight,
            across,
            room: (strip.offsetHeight * scale) / 2 - disc.offsetHeight / 2,
            hitsAtCentre: target.contains(document.elementFromPoint(t.x, t.y)),
            edges: [
              { name: 'left', x: t.x - reach, y: t.y },
              { name: 'right', x: t.x + reach, y: t.y },
              { name: 'top', x: t.x, y: t.y - reach },
              { name: 'bottom', x: t.x, y: t.y + reach },
            ],
          };
        });
        expect
          .soft(at.disc.w, 'the visible disc is no wider than 28px')
          .toBeLessThanOrEqual(28);
        expect
          .soft(at.disc.h, 'the visible disc is no taller than 28px')
          .toBeLessThanOrEqual(28);
        expect
          .soft(
            at.disc.h,
            "the visible disc is no taller than the strip's layout box",
          )
          .toBeLessThanOrEqual(at.stripHeight);
        expect
          .soft(at.target.w, 'the tap target is at least 44px wide')
          .toBeGreaterThanOrEqual(44);
        expect
          .soft(at.target.h, 'the tap target is at least 44px tall')
          .toBeGreaterThanOrEqual(44);
        expect
          .soft(
            at.across,
            `${took.width}px: the disc's middle is ${at.across.toFixed(1)}px off the strip's middle line`,
          )
          .toBeLessThanOrEqual(1.5);
        expect
          .soft(
            at.across,
            `${took.width}px: the disc hangs off the strip (room either side ${at.room.toFixed(1)}px)`,
          )
          .toBeLessThanOrEqual(at.room);
        expect
          .soft(at.hitsAtCentre, 'a click at the centre misses the control')
          .toBe(true);
        let ticked = false;
        for (const edge of at.edges) {
          // What the click will land on, read just before it, so a click
          // that toggles nothing names what took it (#1321).
          const under = await page.evaluate(
            ({ x, y }) => {
              const hit = document.elementFromPoint(x, y);
              if (!hit) return 'nothing';
              const classes = (hit.getAttribute('class') ?? '')
                .trim()
                .split(/\s+/);
              const name = [hit.tagName.toLowerCase(), ...classes]
                .filter(Boolean)
                .join('.');
              const inside = document
                .querySelector('.band-pause')
                ?.contains(hit);
              return `${name} ${inside ? 'inside' : 'OUTSIDE'} the target, scrollY ${window.scrollY}`;
            },
            { x: edge.x, y: edge.y },
          );
          await tapAt(page, edge.x, edge.y);
          ticked = !ticked;
          await expect
            .soft(
              control,
              `a click at the target's ${edge.name} edge (${edge.x.toFixed(1)}, ${edge.y.toFixed(1)}; under it: ${under}) toggles the control`,
            )
            .toBeChecked({ checked: ticked });
        }

        // AC3 after scrolling: the band is unpinned, so it passes beneath the
        // sticky header, and wherever the two meet the header is the topmost
        // thing. `elementFromPoint` is what a click would hit, so it reads the
        // painted stacking order, which a bounding box cannot.
        // The band's top edge brought halfway up under the header by the
        // real wheel or a finger over the band (#1004).
        const band = page.locator('.marquee-clip');
        await scrollToOn(band);
        const bandBox = await band.boundingBox();
        const headerBox = await page.locator('header').boundingBox();
        if (bandBox === null || headerBox === null)
          throw new Error('header or band missing');
        await scrollOver(
          band,
          Math.round(bandBox.y - headerBox.y - headerBox.height / 2),
        );
        const hit = await page.evaluate(() => {
          const headerEl = document.querySelector('header');
          const clipEl = document.querySelector('.marquee-clip');
          if (!headerEl || !clipEl) throw new Error('header or band missing');
          const h = headerEl.getBoundingClientRect();
          const c = clipEl.getBoundingClientRect();
          const top = Math.max(h.top, c.top);
          const bottom = Math.min(h.bottom, c.bottom);
          const y = top + (bottom - top) / 2;
          // Runs in the page over a population that exists only at runtime:
          // the overlap's own sample points.
          const samples = [0.1, 0.5, 0.9].map((f) => {
            const x = window.innerWidth * f;
            const el = document.elementFromPoint(x, y);
            return {
              inHeader: !!el?.closest('header'),
              inBand: !!el?.closest('.band'),
            };
          });
          return { overlap: bottom - top, samples };
        });
        // Liveness: the two really overlap, or nothing below was tested.
        expect
          .soft(hit.overlap, 'the band never reached under the header')
          .toBeGreaterThan(0);
        expect
          .soft(
            searched(
              hit.samples.filter((s) => !s.inHeader || s.inBand),
              { of: hit.samples, what: 'points sampled across the overlap' },
            ),
            'the band paints over the header',
          )
          .toEqual([]);
        expect.soft(hit.samples).toHaveLength(3);
        await shoot(
          page,
          `${took.width}px: the header is the topmost thing over ${Math.round(hit.overlap)}px of overlap`,
        );

        // On a real phone this one walk stands for every width (#1086).
        if (!asked.some((w) => PROMO_WIDTHS.includes(w))) return;

        // The preview and its description stay inside the card.
        await tapOn(page.locator('#yawelo-idle summary'));
        await expect.soft(page.locator('#yawelo-idle details p')).toBeVisible();
        const boxes = await page.evaluate(() => {
          const rect = (selector: string) => {
            const el = document.querySelector(selector);
            if (!el) throw new Error(`${selector} missing`);
            const r = el.getBoundingClientRect();
            return {
              left: r.left,
              right: r.right,
              width: r.width,
              height: r.height,
            };
          };
          return {
            card: rect('#yawelo-idle'),
            player: rect('#yawelo-idle video'),
            shows: rect('#yawelo-idle details'),
          };
        });
        expect
          .soft(boxes.player.left, "the player's left edge")
          .toBeGreaterThanOrEqual(boxes.card.left - 0.5);
        expect
          .soft(boxes.player.right, "the player's right edge")
          .toBeLessThanOrEqual(boxes.card.right + 0.5);
        expect
          .soft(boxes.shows.left, "shows's left edge")
          .toBeGreaterThanOrEqual(boxes.card.left - 0.5);
        expect
          .soft(boxes.shows.right, "shows's right edge")
          .toBeLessThanOrEqual(boxes.card.right + 0.5);
        // The player is the tap target that plays it.
        const playerBox = await page
          .locator('#yawelo-idle video')
          .boundingBox();
        expect.soft(playerBox).not.toBeNull();
        if (playerBox) {
          expect.soft(Math.round(playerBox.width)).toBeGreaterThanOrEqual(44);
          expect.soft(Math.round(playerBox.height)).toBeGreaterThanOrEqual(44);
        }
        await expectNoScrollSoft(page, `${took.width}px`);
        await shoot(
          page,
          `${took.width}px: the Yawelo Idle preview in its card`,
          page.locator('#yawelo-idle'),
        );
      },
    );
  });
});

// The other languages' homepages at every width are read on their walks:
// checks/homepage.ts (#1086).

test.describe('reduced motion', () => {
  // #390 F61. The global reduced-motion rule in tokens.css shortened every
  // animation to 0.01ms and left the marquee's `infinite` in place, so the
  // band ran a whole cycle every hundredth of a millisecond. Firefox painted
  // it at a different offset on every frame (measured: -1734, -437, -2744,
  // -1161 …), a strobe for exactly the visitors who asked for less motion;
  // Chromium froze it mid-cycle with the animation still running.
  test('with motion reduced the band holds still, and the pause box is unticked', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const track = page.locator('.marquee-track');
    await expect.soft(track).toHaveCount(1);
    await expect.soft(pauseControl(page, 'en')).not.toBeChecked();
    const offsets = await offsetsOf(track);
    expect
      .soft(
        new Set(offsets).size,
        `the band's offset on six frames: ${offsets.join(', ')}`,
      )
      .toBe(1);
    const running = await track.evaluate(
      (element) =>
        element.getAnimations().filter((a) => a.playState === 'running').length,
    );
    expect.soft(running, 'animations still running on the band').toBe(0);
    await shoot(page, 'reduced motion: the language band holds still');

    // With motion reduced and the box unticked the band is still stopped.
    // Reduced motion does not remove the band's animation: tokens.css makes
    // it ONE 0.01 ms iteration, so it finishes at once (#390 F61). Until the
    // next animation frame ticks it to its end it reads `running`, and the
    // old count straight after goto could beat that frame on a loaded runner
    // (#669, seen on #668's CI). Once finished (no `fill`) it leaves
    // `getAnimations()` altogether, so the band's own declaration is the
    // liveness probe, not the list. Wait for whatever is still there to
    // finish -- a promise, never a timer; one that never finishes (motion
    // not reduced) fails on the test's own budget -- and judge it then.
    const band = await track.evaluate(async (element) => {
      await Promise.all(element.getAnimations().map((a) => a.finished));
      return {
        declared: getComputedStyle(element).animationName,
        running: element
          .getAnimations()
          .filter((a) => a.playState === 'running').length,
      };
    });
    expect
      .soft(band.declared, 'the band declares its animation')
      .toBe('marquee-slide');
    expect.soft(band.running, 'animations running with motion reduced').toBe(0);
  });
});

test.describe('pause motion', () => {
  test('a tap ticks the pause control; its icon swaps pause for play and back', async ({
    page,
  }) => {
    await page.goto('/');
    const control = pauseControl(page, 'en');
    const pause = page.locator('.band-pause svg[data-icon="pause"]');
    const play = page.locator('.band-pause svg[data-icon="play"]');
    // While the strip moves, the icon is a pause symbol.
    await expect.soft(pause).toHaveCount(1);
    await expect.soft(play).toHaveCount(1);
    await expect.soft(pause).toBeVisible();
    await expect.soft(play).toBeHidden();

    await setCheckedOn(control, true);
    await expect.soft(control).toBeChecked();

    // Paused: a play symbol.
    await expect.soft(play).toBeVisible();
    await expect.soft(pause).toBeHidden();
    await shoot(page, 'paused: the control shows a play symbol');
    await setCheckedOn(control, false);
    await expect.soft(pause).toBeVisible();
    await expect.soft(play).toBeHidden();
  });

  // Split from the test above (#1369): Tab and Space are desktop input.
  test(
    'the keyboard reaches the pause control, and Space ticks it',
    {
      tag: '@desktop',
      annotation: {
        type: GROUP_ONLY,
        description: 'a hardware keyboard: the phones have no Tab key',
      },
    },
    async ({ page, browserName }) => {
      await page.goto('/');
      const control = pauseControl(page, 'en');
      // The band now sits before the hero in the DOM (#599), so the control
      // is the first hero link's predecessor in tab order.
      await tabTo(page.locator('.hero a').first());
      // Safari's Tab skips form controls unless Full Keyboard Access is on;
      // its documented way to reach one is Option+Tab, which is what WebKit
      // here is given. Every other engine takes a plain Tab.
      await page.keyboard.press(
        browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab',
      );
      await expect.soft(control).toBeFocused();
      await page.keyboard.press('Space');
      await expect.soft(control).toBeChecked();
      await page.keyboard.press('Space');
      await expect.soft(control).not.toBeChecked();
    },
  );

  test('ticked pauses the band and unticked resumes it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const track = page.locator('.marquee-track');
    await expect(track).toHaveCount(1);
    const control = pauseControl(page, 'en');
    const running = () =>
      track.evaluate(
        (element) =>
          element.getAnimations().filter((a) => a.playState === 'running')
            .length,
      );

    expect(await moves(track), 'the band moves before it is paused').toBe(true);
    expect(await running(), 'animations running before the pause').toBe(1);

    await setCheckedOn(control);
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    expect(await running(), 'animations running while paused').toBe(0);
    const held = await offsetsOf(track);
    expect(
      new Set(held).size,
      `the band's offset on six frames while paused: ${held.join(', ')}`,
    ).toBe(1);

    await setCheckedOn(control, false);
    await expect(track).toHaveCSS('animation-play-state', 'running');
    expect(await running(), 'animations running after resuming').toBe(1);
    expect(await moves(track), 'the band moves again once resumed').toBe(true);
  });

  // The control shows no words, so what a long label once risked (Thai and
  // Vietnamese running past the band) is now the screen-reader text's to
  // risk: it is absolutely positioned, and an absolute box with nothing to
  // contain it can land anywhere, which at 320px means sideways scroll.
  // Each language's control is measured at 320px on its homepage's walk:
  // checks/homepage.ts (#1086).
});

/**
 * Where each player draws its ▶ before the preview has played (#1054,
 * measured from each engine's player in CI run 44231547544, a 384×217 box):
 * Chromium's and Firefox's at the left end of the control bar, a fixed
 * distance from the box's bottom-left corner; Linux WebKit's in the centre.
 * The phones' players draw theirs in the centre too.
 */
function playButtonOn(
  browserName: string,
  box: { x: number; y: number; width: number; height: number },
): { x: number; y: number; where: string } {
  const fromBottomLeft = (right: number, up: number, where: string) => ({
    x: box.x + right,
    y: box.y + box.height - up,
    where,
  });
  if (!onRealDevice() && browserName === 'chromium')
    return fromBottomLeft(25, 48, "Chromium's control bar");
  if (!onRealDevice() && browserName === 'firefox')
    return fromBottomLeft(23, 20, "Firefox's control bar");
  return {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
    where: 'the centre of the player',
  };
}

/**
 * What the player heard, so a Space test that fails says why: every key
 * event bound for it (whether the page stopped it, and whether it reached the
 * video), and every play and pause, in order. It only listens; nothing is
 * pressed or set.
 */
type VideoEventLog = { __videoEvents?: string[] };
const recordVideoEvents = (video: Locator): Promise<void> =>
  video.evaluate((v: HTMLVideoElement) => {
    const log: string[] = [];
    (window as unknown as VideoEventLog).__videoEvents = log;
    // On the window on the way down, after the page's own listener there
    // (src/lib/videoKeys.ts), and again if the key reaches the video itself.
    for (const type of ['keydown', 'keypress', 'keyup']) {
      window.addEventListener(
        type,
        (event) => {
          if (event.target !== v) return;
          const key = (event as KeyboardEvent).key;
          log.push(
            `${type} ${JSON.stringify(key)}${event.defaultPrevented ? ' (stopped)' : ''}`,
          );
        },
        { capture: true },
      );
      v.addEventListener(type, () => log.push(`${type} reached the video`));
    }
    for (const type of ['play', 'pause'])
      v.addEventListener(type, () => log.push(type));
  });
/** 'playing' or 'paused', then every event the player heard, in order. */
const playState = (video: Locator): Promise<string> =>
  video.evaluate((v: HTMLVideoElement) => {
    const events = (window as unknown as VideoEventLog).__videoEvents ?? [];
    return `${v.paused ? 'paused' : 'playing'}; heard: ${events.join(', ') || 'nothing'}`;
  });

test.describe('the Yawelo Idle preview video', () => {
  test(
    'Space on the focused player plays it, and Space again pauses it',
    {
      tag: '@desktop',
      annotation: {
        type: GROUP_ONLY,
        description: 'a hardware keyboard: the phones have no Space key',
      },
    },
    async ({ page, browserName }) => {
      // Shyden, 2026-11-18 (#1054): both real presses, each proven. Linux
      // WebKit's own player ignored Space (measured), so the page handles the
      // key itself (src/lib/videoKeys.ts).
      const engineHonoursMedia = browserName !== 'webkit';
      await page.goto('/');
      const video = page.locator('#yawelo-idle video');
      await tabTo(video);
      await recordVideoEvents(video);
      await page.keyboard.press('Space');
      await expect
        .poll(() => playState(video), {
          message: 'Space on the focused player started playback',
        })
        .toMatch(/^playing;/);
      if (engineHonoursMedia)
        await expect
          .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), {
            message: 'the clock moves once Space plays the preview',
          })
          .toBeGreaterThan(0.2);
      await page.keyboard.press('Space');
      await expect
        .poll(() => playState(video), {
          message: 'Space again paused it: one press, one toggle',
        })
        .toMatch(/^paused;/);
    },
  );

  test('nothing of the video downloads before it is played, and pressing play plays the preview', async ({
    page,
    browserName,
  }) => {
    // Runs on every engine (Shyden, 2026-11-18, #1048). Every engine asserts
    // what our code controls: the video says preload="none", and pressing
    // play starts playback. CI's Linux WebKit fetches a rendition on load
    // despite preload="none" and never advances the clock after play()
    // (measured 2026-10-20), so the fetch and the clock, which are the
    // engine's, are asserted where the engine honours them; the real
    // iPhone's Safari is covered by the release device run.
    const engineHonoursMedia = browserName !== 'webkit';
    if (!engineHonoursMedia)
      test.info().annotations.push({
        type: 'media',
        description:
          "Linux WebKit: the early fetch and the clock are the engine's, not asserted (Shyden, 2026-11-18)",
      });
    const seen = recordRequests(page);
    await page.goto('/');
    // Liveness: the recorder heard the poster, which loads with the page.
    await expect
      .poll(() => seen.matching(urlMatching(/yawelo-idle-promo-poster\.jpg$/)))
      .toEqual([`${PROMO}-poster.jpg`]);
    const video = page.locator('#yawelo-idle video');
    await expect.soft(video).toHaveAttribute('preload', 'none');
    const heard = requestsEveryEngineMakes(seen.all);
    const early = searched(
      seen.matching(urlMatching(/yawelo-idle-promo\.(mp4|webm)$/)),
      { of: heard, what: 'requests the homepage made' },
    );
    if (engineHonoursMedia)
      expect
        .soft(
          early,
          'preload="none": no rendition is fetched until the visitor plays it',
        )
        .toEqual([]);

    // Now play it, the way a visitor does: a real press on the player's own
    // ▶ (#1054). No script play() and nothing set from the test, so an
    // engine's autoplay rule refusing a real press fails here, by name.
    await expect.soft(video).toBeVisible();
    await scrollToOn(video);
    const box = await video.boundingBox();
    if (!box) throw new Error('the preview video has no box to press');
    const play = playButtonOn(browserName, box);
    await tapAt(page, play.x, play.y);
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.paused), {
        message: `a real press on ▶ (${play.where}) started playback`,
      })
      .toBe(false);
    if (engineHonoursMedia)
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), {
          message: 'the clock moves once the preview plays',
        })
        .toBeGreaterThan(0.2);
    const chosen = await video.evaluate((v: HTMLVideoElement) => v.currentSrc);
    test
      .info()
      .annotations.push({ type: 'source played', description: chosen });
    expect.soft(PROMO_SOURCES.map(([src]) => src)).toContain(chosen);
    await shoot(
      page,
      `the preview plays (${String(chosen.split('/').pop())})`,
      video,
    );
  });

  test('every request the homepage makes is ours or the media host', async ({
    page,
  }) => {
    const seen = recordRequests(page);
    await page.goto('/');
    await expect
      .poll(() => seen.matching(urlMatching(/yawelo-idle-promo-poster\.jpg$/)))
      .toHaveLength(1);
    const origins = new Set(seen.all.map(({ url }) => new URL(url).origin));
    expect(
      [...origins].sort(),
      'the hosts a homepage load reaches: this site, and the video host by name',
    ).toEqual(
      [new URL(page.url()).origin, 'https://media.yaweloidle.com'].sort(),
    );
  });
});
