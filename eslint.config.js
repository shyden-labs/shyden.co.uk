/**
 * Lint every code file with typescript-eslint's strict, type-checked rules
 * (issue shyden-labs/repo-template#61): a finding or an unused disable comment fails `npm run lint`,
 * which runs with no warnings allowed. Copied from repo-template v0.4.0, with
 * eslint-plugin-astro for the site's `.astro` files (#1419 Phase 3).
 */
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';

export default defineConfig(
  {
    ignores: [
      'coverage/',
      'node_modules/',
      'scripts/workflow-lint/dist/',
      '**/.cloudflare/',
      '.astro/',
      'dist/',
      'dashboard-state/',
      'test-results/',
      'playwright-report/',
      'blob-report/',
      '.superpowers/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  astro.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // astro-eslint-parser has no project service: it reads this as `project: true`
  // and warns, so a page says so itself.
  {
    files: ['**/*.astro'],
    languageOptions: {
      parserOptions: { projectService: false, project: true },
    },
  },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  // A number formats one way in a template (`line ${n}`). Every other option is named, because
  // options given here replace the strict preset's, and the rule's own defaults allow null too.
  {
    rules: {
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        {
          allowAny: false,
          allowArray: false,
          allowBoolean: false,
          allowNever: false,
          allowNullish: false,
          allowNumber: true,
          allowRegExp: false,
        },
      ],
      // TypeScript checks every file for undefined names, JS included (`checkJs`
      // in tsconfig.json), so ESLint's own check would only repeat it without
      // the types: typescript-eslint's FAQ advises turning it off
      // (https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors).
      'no-undef': 'off',
      // `{ key: _key, ...rest }` leaves a key out of a copy; the rule's other defaults stay.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { ignoreRestSiblings: true },
      ],
    },
  },
);
