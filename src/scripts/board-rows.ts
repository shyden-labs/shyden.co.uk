import { dropToMiddle, evenColumns } from '../lib/fit';

/**
 * Where the group cards stand on the full-screen board (#1377, Shyden
 * 2026-11-30): in even rows, a shorter last row centred, and the whole set in
 * the middle of the screen. The stylesheet draws it from the attribute and
 * the custom properties set here, on screen only.
 */

/** Evens the rows for the font in force. Call it after every font change. */
export function evenRows(tables: HTMLElement): void {
  // Without the attribute the stylesheet's own `auto-fill` is back, and the
  // browser answers how many cards fit across at this font.
  delete tables.dataset['even'];
  const fit = getComputedStyle(tables).gridTemplateColumns.split(' ').length;
  const cards = tables.querySelectorAll<HTMLElement>(':scope > .group');
  const columns = evenColumns(cards.length, fit);

  // Each card spans two half-columns, so a last row that is `missing` cards
  // short starts that many half-columns in.
  const missing = (columns - (cards.length % columns)) % columns;
  const firstOfLastRow = cards.length - (columns - missing);
  tables.style.setProperty('--half-columns', String(columns * 2));
  cards.forEach((card, i) => {
    card.style.setProperty(
      '--first-half',
      missing > 0 && i === firstOfLastRow ? String(missing + 1) : 'auto',
    );
  });
  tables.dataset['even'] = '';
}

/** Puts the cards back under what stands above them, for a fresh measurement. */
export function liftCards(tables: HTMLElement): void {
  tables.style.removeProperty('--drop');
}

/**
 * Lowers the cards to the middle of the screen, as far as the room under the
 * sheet allows. Whole pixels: a fraction rounded up could open a scrollbar.
 */
export function dropCards(
  tables: HTMLElement,
  at: { board: HTMLElement; stage: HTMLElement; sheet: HTMLElement },
): void {
  const screen = at.board.getBoundingClientRect();
  const box = tables.getBoundingClientRect();
  const end =
    at.stage.getBoundingClientRect().bottom -
    Number.parseFloat(getComputedStyle(at.stage).paddingBottom);
  const drop = dropToMiddle({
    screen: screen.height,
    top: box.top - screen.top,
    height: box.height,
    slack: end - at.sheet.getBoundingClientRect().bottom,
  });
  tables.style.setProperty('--drop', `${Math.floor(drop)}px`);
}
