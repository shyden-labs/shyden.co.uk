import { describe, it, expect } from 'vitest';
import { onlyDeletes } from '../../scripts/push-updates.mjs';

/**
 * Whether a push only deletes remote branches (#1361; Shyden 2026-11-29, kept
 * by his ruling). Git hands pre-push one line per ref on stdin:
 * `<local ref> <local sha> <remote ref> <remote sha>`, and a deletion's local
 * sha is all zeros. A push that only deletes sends no commit, so format and
 * typecheck have nothing to check in it; every push that sends anything runs
 * them all.
 */
const ZERO = '0'.repeat(40);
const SHA = 'a'.repeat(40);
const OLD = 'b'.repeat(40);

describe('onlyDeletes', () => {
  it('is true when every line deletes a branch', () => {
    expect(
      onlyDeletes(
        `(delete) ${ZERO} refs/heads/old-one ${OLD}\n(delete) ${ZERO} refs/heads/old-two ${OLD}\n`,
      ),
    ).toBe(true);
  });

  it('is false for a push that sends a commit', () => {
    expect(onlyDeletes(`refs/heads/work ${SHA} refs/heads/work ${OLD}\n`)).toBe(
      false,
    );
  });

  it('is false for a new branch (its remote sha is the zero one)', () => {
    expect(
      onlyDeletes(`refs/heads/work ${SHA} refs/heads/work ${ZERO}\n`),
    ).toBe(false);
  });

  it('is false for a push that deletes one branch and sends another', () => {
    expect(
      onlyDeletes(
        `(delete) ${ZERO} refs/heads/old ${OLD}\nrefs/heads/work ${SHA} refs/heads/work ${OLD}\n`,
      ),
    ).toBe(false);
  });

  it('is false when git hands no lines, so the checks run', () => {
    expect(onlyDeletes('')).toBe(false);
    expect(onlyDeletes('\n\n')).toBe(false);
  });

  it('is false for a line it cannot read, so the checks run', () => {
    expect(onlyDeletes(`(delete) ${ZERO}\n`)).toBe(false);
    expect(onlyDeletes(`(delete) 0000 refs/heads/old ${OLD}\n`)).toBe(false);
  });
});
