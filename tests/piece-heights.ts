import { expect, type Page } from '@playwright/test';

type Recorded = Window & {
  __pieceHeights?: number[];
  __pieceWatched?: 'arrived' | 'already-parsed';
};

/**
 * Every height ShyDesk's support piece takes from the moment it is parsed
 * (#1504, #1511). ShyDesk draws a loading line, then its message or its form,
 * and each change of height moves everything below it. Recorded by a
 * ResizeObserver set up before the first paint, so the change from nothing to
 * the loading line counts too. Call once per page, before its first `goto`:
 * the init script runs again on every document the page opens.
 *
 * The piece is found however it arrives: added by itself, inside an added
 * subtree, or already parsed when the script starts (#1511 AC6). Which of
 * those happened is kept, so a read can say why a first height is missing.
 */
export const recordPieceHeights = (page: Page) =>
  page.addInitScript(() => {
    const recorded = window as Recorded;
    const heights: number[] = [];
    recorded.__pieceHeights = heights;
    const watch = (piece: Element, how: 'arrived' | 'already-parsed') => {
      recorded.__pieceWatched = how;
      new ResizeObserver(() => {
        const height = Math.round(piece.getBoundingClientRect().height);
        if (heights.at(-1) !== height) heights.push(height);
      }).observe(piece);
    };
    const find = (node: Node) =>
      node instanceof Element
        ? node.matches('shydesk-support')
          ? node
          : node.querySelector('shydesk-support')
        : null;
    const parsed = document.querySelector('shydesk-support');
    if (parsed) {
      watch(parsed, 'already-parsed');
      return;
    }
    new MutationObserver((records, observer) => {
      for (const record of records)
        for (const node of record.addedNodes) {
          const piece = find(node);
          if (piece) {
            watch(piece, 'arrived');
            observer.disconnect();
            return;
          }
        }
    }).observe(document, { childList: true, subtree: true });
  });

/**
 * The heights the piece has taken on this document so far. A recorder that
 * never watched the piece, or watched it only after it was parsed, fails here
 * by name rather than reading as a wrong count (#1511 AC6).
 */
export const pieceHeights = async (page: Page): Promise<number[]> => {
  const { heights, watched } = await page.evaluate(async () => {
    // A ResizeObserver delivers in the rendering update after a change, so
    // every height due has been recorded by the second frame.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const recorded = window as Recorded;
    return {
      heights: recorded.__pieceHeights ?? [],
      watched: recorded.__pieceWatched ?? 'never',
    };
  });
  expect(
    watched,
    'the piece-height recorder watched the piece from its arrival',
  ).toBe('arrived');
  return heights;
};

/** The heights once the piece has settled in a state other than loading. */
export const settledPieceHeights = async (page: Page): Promise<number[]> => {
  const piece = page.locator('shydesk-support');
  await expect(piece).toHaveAttribute('data-state', /./);
  await expect(piece).not.toHaveAttribute('data-state', 'loading');
  return pieceHeights(page);
};

/**
 * The heights once the piece shows its ready form (#1511), which only a
 * ShyDesk that accepts the page's origin draws: dev ShyDesk for the deployed
 * dev site.
 */
export const readyPieceHeights = async (page: Page): Promise<number[]> => {
  await expect(page.locator('shydesk-support')).toHaveAttribute(
    'data-state',
    'ready',
    { timeout: 20_000 },
  );
  return pieceHeights(page);
};

/**
 * The narrowest viewport of each of the support pages' width bands (#1511).
 * The piece is as wide as the page's content column, min(viewport, 1120px)
 * less its padding, so it widens with the viewport, and its form's height
 * falls as it widens: each band's tallest form is at the band's narrowest
 * width. 320 is the narrowest phone, 375 the common phone, 768 a tablet and
 * 1280 a laptop.
 */
export const PIECE_BANDS = [
  { width: 320, height: 900 },
  { width: 375, height: 900 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const;
