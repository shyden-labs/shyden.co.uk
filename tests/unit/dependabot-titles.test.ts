import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { DEPENDABOT } from '../../scripts/dependabot-labels.mjs';
import { nonEmpty } from '../source-files';

/**
 * Dependabot prefixes its pull request titles by itself only when it detects a
 * convention in the repository's recent commits. This repository's commits are
 * plain sentences, so its titles came out as bare "Bump ...", which the
 * template's `pr-title` check refuses and never auto-merges. Every entry names
 * the prefix, as the template's do (shyden-labs/repo-template#531, after
 * shyden-labs/playwright-devices#184; #1517).
 */
interface Update {
  'package-ecosystem': string;
  directory: string;
  'commit-message'?: { prefix?: string; include?: string };
}

const updates = nonEmpty(
  (parse(readFileSync(DEPENDABOT, 'utf8')) as { updates: Update[] }).updates,
  `updates in ${DEPENDABOT}`,
);

describe('every Dependabot entry', () => {
  it.each(
    updates.map(
      (update) =>
        [`${update['package-ecosystem']} ${update.directory}`, update] as const,
    ),
  )('%s titles its pull requests chore(<scope>): ...', (_entry, update) => {
    expect(update['commit-message']).toEqual({
      prefix: 'chore',
      include: 'scope',
    });
  });
});
