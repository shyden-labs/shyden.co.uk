import { describe, it, expect } from 'vitest';
import { createStaleBoard } from '../../src/scripts/stale-board';

/** A stand-in for an element whose children are kept and put back. */
class FakeHolder {
  childNodes: string[];
  constructor(children: string[]) {
    this.childNodes = children;
  }
  replaceChildren(...nodes: string[]): void {
    this.childNodes = nodes;
  }
}

/** The page parts and actions, recording each action in order. */
function fakePage(stale = true) {
  const calls: string[] = [];
  // The groups the page holds: a deal replaces them with a new array.
  let groups: unknown = ['the old groups'];
  const parts = {
    heading: { textContent: 'Class 7B' as string | null },
    cards: new FakeHolder(['group A', 'group B']),
    absentChips: new FakeHolder(['chip 1']),
    absentRow: { hidden: false },
    results: {
      classList: {
        remove: (name: string) => calls.push(`undim ${name}`),
      },
    },
  };
  const actions = {
    isStale: () => stale,
    groups: () => groups,
    showWaiting: () => {
      calls.push('showWaiting');
      // The waiting board renders into the same elements.
      parts.heading.textContent = 'waiting heading';
      parts.cards.replaceChildren('empty card');
      parts.absentChips.replaceChildren();
      parts.absentRow.hidden = true;
    },
    hideWaiting: () => calls.push('hideWaiting'),
    restoreShuffleLabel: () => calls.push('restoreShuffleLabel'),
    refreshStaleness: () => calls.push('refreshStaleness'),
  };
  const deal = () => {
    groups = ['a fresh deal'];
  };
  return { parts, actions, calls, deal };
}

describe('the board opened on out-of-date groups (#1376)', () => {
  it('waits over stale groups: undims the results, then shows the waiting board', () => {
    const { parts, actions, calls } = fakePage();
    const board = createStaleBoard(parts, actions);
    expect(board.enter()).toBe(true);
    expect(calls).toEqual(['undim stale', 'showWaiting']);
  });

  it('does nothing on entry when the groups are current', () => {
    const { parts, actions, calls } = fakePage(false);
    const board = createStaleBoard(parts, actions);
    expect(board.enter()).toBe(false);
    expect(calls).toEqual([]);
    expect(board.leave()).toBe(false);
  });

  it('leaving without a deal puts back the cards, heading and absent row, then the label and notice', () => {
    const { parts, actions, calls } = fakePage();
    const board = createStaleBoard(parts, actions);
    board.enter();
    calls.length = 0;
    expect(board.leave()).toBe(true);
    expect(parts.cards.childNodes).toEqual(['group A', 'group B']);
    expect(parts.heading.textContent).toBe('Class 7B');
    expect(parts.absentChips.childNodes).toEqual(['chip 1']);
    expect(parts.absentRow.hidden).toBe(false);
    expect(calls).toEqual([
      'hideWaiting',
      'restoreShuffleLabel',
      'refreshStaleness',
    ]);
  });

  it('puts back only once: a second leave finds nothing to restore', () => {
    const { parts, actions } = fakePage();
    const board = createStaleBoard(parts, actions);
    board.enter();
    expect(board.leave()).toBe(true);
    expect(board.leave()).toBe(false);
  });

  it('after a deal, leaving restores nothing: the page shows the deal', () => {
    const { parts, actions, calls, deal } = fakePage();
    const board = createStaleBoard(parts, actions);
    board.enter();
    deal();
    calls.length = 0;
    expect(board.leave()).toBe(false);
    expect(calls).toEqual([]);
    expect(parts.cards.childNodes).toEqual(['empty card']);
  });
});
