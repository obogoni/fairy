// Tailwind classes in the client hold only Siso's values (ADR 0025, AD-046). Imported by
// eslint.config.mjs, and by tests/repo/siso-lint.test.ts, which proves each rule fails.
import { globSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import betterTailwind from 'eslint-plugin-better-tailwindcss';

const root = import.meta.dirname;
export const THEME = 'src/client/siso.css';

/**
 * Class names with no stylesheet rule that a test finds the element by. Each says why it stays.
 * None today: tests find elements by role, label or text, and a decorative one by its test id
 * (AD-050).
 */
export const TEST_HOOKS = [];

/**
 * Every class a legacy stylesheet defines, read from its selectors with comments and strings
 * stripped, so `README.md` in a comment is no class. The list shrinks as stylesheets convert.
 */
export function legacyClasses(dir = root) {
  const names = new Set();
  for (const file of globSync('src/client/**/*.css', { cwd: dir })) {
    if (relative('.', file) === THEME) continue;
    const css = readFileSync(join(dir, file), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""');
    for (const [, prelude] of css.matchAll(/([^{};]+)\{/g)) {
      if (prelude.trimStart().startsWith('@')) continue;
      for (const [, name] of prelude.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) names.add(name);
    }
  }
  return [...names].sort();
}

/** The theme's line-height names: `leading-<n>` otherwise falls back to a spacing multiple. */
export function themeLeadings(dir = root) {
  const css = readFileSync(join(dir, THEME), 'utf8');
  return [...css.matchAll(/--leading-([\w-]+):/g)].map(([, name]) => name);
}

const escape = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const VARIANTS = '^(?:[\\w-]+:)*';
// Fractions stay: `left-1/2` and `-translate-x-1/2` centre an element, they are not a value.
const FRACTION =
  '-?(?:inset|inset-x|inset-y|left|right|top|bottom|start|end|translate-x|translate-y|w|h|size|basis|min-w|max-w|min-h|max-h)-\\d+/\\d+$';

export const ARBITRARY = 'Arbitrary values are outside Siso: use a theme value.';
export const MODIFIER =
  'Opacity and line-height modifiers are outside Siso: use a theme colour, size or leading.';
export const LEADING = 'Line heights come from the theme: use a leading-* that siso.css names.';
export const LG_UP =
  'lg tightens the desktop at its narrow widths only: write max-lg: beside the class (AD-051).';
export const LEGACY_VARIANT =
  'A variant on a legacy class styles nothing: style the element with theme utilities.';

export function sisoTailwind(dir = root) {
  const leadings = themeLeadings(dir).map(escape).join('|');
  const legacy = [...legacyClasses(dir), ...TEST_HOOKS].map(escape);
  return {
    files: ['src/client/**/*.tsx'],
    plugins: { 'better-tailwindcss': betterTailwind },
    settings: {
      'better-tailwindcss': {
        entryPoint: THEME,
        // Also `const rowClass = …`: a class string kept outside className is still read.
        selectors: {
          extends: [
            {
              kind: 'variable',
              name: '^.*Class$',
              match: [{ type: 'strings' }, { type: 'objectValues' }],
            },
          ],
        },
      },
    },
    rules: {
      'better-tailwindcss/no-unknown-classes': [
        'error',
        { ignore: legacy.map((name) => `^${name}$`) },
      ],
      'better-tailwindcss/no-concatenated-classes': 'error',
      'better-tailwindcss/no-restricted-classes': [
        'error',
        {
          restrict: [
            // Arbitrary values, properties, variants and variables, and `!important`.
            { pattern: '[\\[(!]', message: ARBITRARY },
            { pattern: `${VARIANTS}(?!${FRACTION})[^:]*/`, message: MODIFIER },
            { pattern: `${VARIANTS}-?leading-(?!(?:${leadings})$)`, message: LEADING },
            // The allow-list is checked without the variant, so `md:agenda__head` passed it.
            { pattern: `^(?:[\\w-]+:)+(?:${legacy.join('|')})$`, message: LEGACY_VARIANT },
            // `lg:` alone would style from 1100 px up, a second phone/desktop split (AD-051).
            { pattern: '(?:^|:)lg:', message: LG_UP },
          ],
        },
      ],
    },
  };
}
