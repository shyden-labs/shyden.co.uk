/**
 * Reading the refs git hands the pre-push hook (#1361).
 *
 * Git writes one line per ref to pre-push's stdin:
 * `<local ref> <local sha> <remote ref> <remote sha>`. A deletion's local sha
 * is all zeros. A push that only deletes sends no commit, so the hook's
 * format and typecheck have nothing to check in it (Shyden's ruling,
 * 2026-11-29: keep the skip for delete-only pushes; every push that sends
 * anything runs every check).
 *
 * Anything this cannot read as a deletion counts as not one, so the checks
 * run: no lines, a short line, a sha of the wrong length.
 */

const ZERO_SHA = /^0{40}$/;

/**
 * @param {string} text pre-push's stdin
 * @returns {boolean} true only when there is at least one line and every line deletes
 */
export function onlyDeletes(text) {
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  return (
    lines.length > 0 &&
    lines.every((line) => {
      const fields = line.trim().split(/\s+/);
      return fields.length === 4 && ZERO_SHA.test(fields[1] ?? '');
    })
  );
}
