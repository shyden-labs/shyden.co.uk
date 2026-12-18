import { describe, it, expect } from 'vitest';
import {
  judge,
  main,
  USAGE,
  type Deps,
} from '../../scripts/develop-history.mjs';

/**
 * develop takes squashed tickets, and one kind of merge commit alone: one that
 * brings in commits from main that develop lacked, so main's history stays
 * inside develop (#1375; Shyden 2026-12-06, shyden-labs/repo-template#236:
 * every branch takes main in, and whatever reaches develop from main lands as
 * a merge commit). Each commit a push brings to develop is judged. git is
 * stood in: a unit test starts no process.
 */

const [A, B, C, D, M] = ['a', 'b', 'c', 'd', 'm'].map((x) => x.repeat(40)) as [
  string,
  string,
  string,
  string,
  string,
];
const ZERO = '0'.repeat(40);
const RULE = 'develop takes a merge commit only when it brings in main';

describe('judge', () => {
  it('passes squashed commits, which have one parent', () => {
    expect(judge([[A, B]], () => false)).toEqual([]);
  });

  it('passes a merge commit whose merged side brings in commits from main', () => {
    expect(
      judge([[A, B, M]], (first, second) => first === B && second === M),
    ).toEqual([]);
  });

  it('names a merge commit that brings nothing from main, such as a ticket merged unsquashed', () => {
    expect(judge([[A, B, C]], () => false)).toEqual([
      `${A.slice(0, 7)} merges ${C.slice(0, 7)}, which brings nothing from main: ${RULE}`,
    ]);
  });

  it('names a merge of more than two parents', () => {
    expect(judge([[A, B, M, D]], () => true)).toEqual([
      `${A.slice(0, 7)} has 3 parents: ${RULE}`,
    ]);
  });
});

const deps = ({ list = `${A} ${B}\n`, bringing = [] as string[] } = {}) => {
  const calls: string[][] = [];
  const lines: string[] = [];
  const d: Deps = {
    git: (args) => {
      calls.push(args);
      return list;
    },
    bringsFromMain: (first, second) => {
      calls.push(['brings-from-main', first, second]);
      return bringing.includes(second);
    },
    log: (line) => lines.push(line),
  };
  return { d, calls, lines };
};

describe('main', () => {
  it('judges each commit the push brought, and passes squashed ones', () => {
    const { d, calls, lines } = deps();
    expect(main([B, A], d)).toBe(0);
    expect(calls).toEqual([['rev-list', '--parents', `${B}..${A}`]]);
    expect(lines).toEqual([
      'Commits judged on develop: 1. Every merge commit brings in main.',
    ]);
  });

  it("judges only the pushed commit when there is no earlier one, as on a branch's first push", () => {
    const { d, calls } = deps();
    expect(main([ZERO, A], d)).toBe(0);
    expect(calls).toEqual([['rev-list', '--parents', '-1', A]]);
  });

  it('passes main merged back in', () => {
    const { d, lines } = deps({ list: `${A} ${B} ${M}\n`, bringing: [M] });
    expect(main([B, A], d)).toBe(0);
    expect(lines).toEqual([
      'Commits judged on develop: 1. Every merge commit brings in main.',
    ]);
  });

  it('fails naming each wrong merge', () => {
    const { d, lines } = deps({
      list: `${A} ${B} ${C}\n${B} ${D} ${M}\n`,
      bringing: [M],
    });
    expect(main([D, A], d)).toBe(1);
    expect(lines).toEqual([
      `::error title=develop took a merge that does not bring in main::${A.slice(0, 7)} merges ${C.slice(0, 7)}, which brings nothing from main: ${RULE}`,
    ]);
  });

  it.each([[[]], [[A]], [[A, B, C]]])(
    'refuses the arguments %j with its usage',
    (args) => {
      const { d, lines, calls } = deps();
      expect(main(args, d)).toBe(2);
      expect(lines).toEqual([USAGE]);
      expect(calls).toEqual([]);
    },
  );
});
