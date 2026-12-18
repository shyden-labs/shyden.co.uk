/**
 * The full-screen board opened on out-of-date groups (#1376, Shyden's ruling
 * of 2026-11-30, "Open, then deal fresh"): it waits with the empty cards and
 * the waiting list, as before a first deal (#743), so the class never sees
 * groups that no longer match the form. The groups the page showed are kept
 * aside, not lost: leaving without a deal puts them back, and a deal makes
 * them history.
 *
 * Kept apart from classroom-groups.ts so the keeping and putting back is
 * unit-tested against stand-ins; the page passes its own elements and steps.
 */

/** An element whose children are kept aside and put back. */
export interface ChildHolder<N> {
  readonly childNodes: Iterable<N>;
  replaceChildren(...nodes: N[]): void;
}

/** The parts of the page the waiting board renders over. */
export interface StaleBoardParts<N> {
  heading: { textContent: string | null };
  cards: ChildHolder<N>;
  absentChips: ChildHolder<N>;
  // As HTMLElement.hidden reads: `'until-found'` is a value too.
  absentRow: { hidden: boolean | 'until-found' };
  results: { classList: { remove(name: string): void } };
}

/** The page's own steps, read at the moment they are needed. */
export interface StaleBoardActions {
  isStale(): boolean;
  /** The groups the page holds now; a deal, landed or refused, replaces them. */
  groups(): unknown;
  showWaiting(): void;
  hideWaiting(): void;
  restoreShuffleLabel(): void;
  refreshStaleness(): void;
}

export interface StaleBoard {
  /** The board opens: waits over the groups if they are out of date. True when it did. */
  enter(): boolean;
  /**
   * The board closes: puts the kept groups back unless a deal replaced them
   * meanwhile (the page then shows that deal). True when it put them back.
   */
  leave(): boolean;
}

export function createStaleBoard<N>(
  parts: StaleBoardParts<N>,
  actions: StaleBoardActions,
): StaleBoard {
  let putBack: (() => void) | null = null;
  let held: unknown = null;

  const keep = (): (() => void) => {
    const heading = parts.heading.textContent;
    const cards = [...parts.cards.childNodes];
    const absentChips = [...parts.absentChips.childNodes];
    const absentHidden = parts.absentRow.hidden;
    return () => {
      parts.heading.textContent = heading;
      parts.cards.replaceChildren(...cards);
      parts.absentChips.replaceChildren(...absentChips);
      parts.absentRow.hidden = absentHidden;
    };
  };

  return {
    enter() {
      if (!actions.isStale()) return false;
      putBack = keep();
      held = actions.groups();
      // The empty cards are the coming deal's, not the old groups: not dimmed.
      parts.results.classList.remove('stale');
      actions.showWaiting();
      return true;
    },
    leave() {
      const restore = putBack;
      putBack = null;
      if (restore === null || actions.groups() !== held) return false;
      actions.hideWaiting();
      restore();
      actions.restoreShuffleLabel();
      actions.refreshStaleness();
      return true;
    },
  };
}
