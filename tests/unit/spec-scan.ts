import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { specDirFilesGitHas, specDirs } from '../spec-dirs';
import { declaresTests } from '../playwright-declarations';
import { searched, tsFilesUnder, walkDisagreements } from '../source-files';

/**
 * The body every source-scanning guard in this repo ends with, once (#277).
 *
 * `viewport-tagging`, `isolated-context-tagging`, `parked-tests` and
 * `download-tagging` each carried it: read every file, run this guard's own
 * `analyze` over each one's source, assert the findings are empty with the
 * population named inside the assertion so an empty scan cannot pass for a
 * clean one (#118). Four copies of three lines, which is not why they
 * matter -- they matter because the copies HAD ALREADY DRIFTED, and only in
 * the one place a reader never looks.
 *
 * Three of them scanned `specDirs()`, the derived set that exists because
 * four guards once hard-coded `[tests/e2e, tests/device]` and never
 * revisited it when `tests/dev` and `tests/prod` arrived -- a `test.fixme`
 * planted in `tests/dev` left `parked-tests.test.ts` green at 11/11.
 * `download-tagging` was the fifth guard with that exact bug still in it:
 * `specFilesUnder('tests/e2e')`, written narrow and never widened. Nothing
 * outside `tests/e2e` reads a download's bytes TODAY, measured, so the hole
 * was latent rather than open -- which is the only kind you get to close
 * cheaply.
 *
 * So the scope belongs here, not at the call site. A guard that genuinely
 * needs a narrower set is an exception that has to say so out loud, instead
 * of a default that drifts in silence.
 */

/**
 * A guard's own reading of one file: every unit it judged, named so a
 * failure can point at it, and the problems it found among them.
 *
 * `judged` is the liveness control at the level the guard judges (#446).
 * Proving FILES were opened says nothing about a reader that went blind to
 * every test, call or capture inside them: it opens every file, finds
 * nothing, and passes.
 */
export type Reading = {
  readonly judged: readonly string[];
  readonly findings: readonly string[];
};

/** A guard's reading of one file, as a pure function of its path and text. */
export type Analyze = (file: string, source: string) => Reading;

/** What the scan must see before its silence means anything. */
export type Liveness = {
  /** The unit `judged` lists, plural: `tests read`, `captures`. */
  readonly what: string;
  /**
   * An independent reading of the same file: true where its text plainly
   * holds the construct. A file it holds and `analyze` judged nothing in is
   * a form the reader is blind to.
   */
  readonly carries: (file: string, source: string) => boolean;
  /**
   * The same file's units counted another way, where they can be. Given,
   * every file's `judged` must number exactly this (#477): a reader blind to
   * one unit in a file that holds two others still judges something there,
   * which `carries` cannot see.
   */
  readonly count?: (file: string, source: string) => number;
};

/**
 * The liveness of a guard whose unit is a test or group the specs declare:
 * a file whose text declares a test, and in which the guard judged none, is
 * a form its reader is blind to. One home, since three guards read that way.
 */
export const declarationsRead = (what: string): Liveness => ({
  what,
  carries: (_file, source) => declaresTests(source),
});

/**
 * Declare the tests that run `analyze` over every file in the spec
 * directories, one per file, so a failure names its file and no test reads
 * the whole corpus (#1419). Each asserts that `analyze` found nothing there;
 * that a file which plainly holds a unit was not judged empty; and, where the
 * liveness gives a `count`, that the file was judged exactly that many
 * (#477). Beside them, one test holds the walk to the files git has there
 * and the liveness to a construct at least one file carries, so a scan of
 * nothing cannot pass.
 */
export const itFindsNothing = (analyze: Analyze, liveness: Liveness): void => {
  const files = specDirs().flatMap(tsFilesUnder);

  it.each(files)('in %s', (file) => {
    const source = readFileSync(file, 'utf8');
    const { judged, findings } = analyze(file, source);
    expect(findings, findings.join('\n')).toEqual([]);
    expect(
      judged.length === 0 && liveness.carries(file, source),
      `${file} holds ${liveness.what}, and the reader judged none`,
    ).toBe(false);
    if (liveness.count)
      expect(judged.length, `${liveness.what}, counted another way`).toBe(
        liveness.count(file, source),
      );
  });

  // The walk against git's list (#477): a walk that dropped a file would
  // drop its test with it.
  it('in every file git has in the spec directories', () => {
    expect(
      searched(walkDisagreements(files, specDirFilesGitHas()), {
        of: files,
        what: 'files under the spec directories',
      }),
    ).toEqual([]);
  });

  it(`where some file holds ${liveness.what}`, () => {
    expect(
      files.some((file) => liveness.carries(file, readFileSync(file, 'utf8'))),
    ).toBe(true);
  });
};
