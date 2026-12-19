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

export const USELESS_HOVER =
  'This hover: copy repeats a class already in the string, so it changes nothing: remove it.';

/** `md:hover:text-white` → `{ variants: 'md', utility: 'text-white', hover: true }`. */
function parseClass(name) {
  const parts = name.split(':');
  const utility = parts.pop();
  const hover = parts.includes('hover');
  const variants = parts
    .filter((variant, index) => !(variant === 'hover' && index === parts.indexOf('hover')))
    .sort()
    .join(':');
  return { utility, variants, hover, all: [...parts].sort().join(':') };
}

/**
 * The kind of a utility, its first part: `text-white` and `text-lilac-light` → `text`,
 * `-translate-x-1/2` → `translate`, `underline` → `underline`. Broad on purpose: two kinds read
 * as one only silence a copy, never fail correct code.
 */
const prefixOf = (utility) => utility.replace(/^-/, '').split('-')[0];

/**
 * The `hover:` classes in `classes` that only repeat a class beside them (FRY-90). A copy stays
 * when the string also sets the same kind of class (same prefix) under another variant, which can
 * make the copy matter at that width or state (FRY-90, Q2).
 */
export function uselessHovers(classes) {
  const parsed = classes.map((name) => ({ name, ...parseClass(name) }));
  return parsed
    .filter((copy) => copy.hover)
    .filter((copy) =>
      parsed.some(
        (base) => !base.hover && base.all === copy.variants && base.utility === copy.utility,
      ),
    )
    .filter(
      (copy) =>
        !parsed.some(
          (other) =>
            prefixOf(other.utility) === prefixOf(copy.utility) &&
            other.all !== copy.variants &&
            other.all !== copy.all,
        ),
    )
    .map((copy) => copy.name);
}

const CLASS_CALLEES = new Set(['cx', 'clsx', 'cn']);

/** Whole class names in a string or template literal, with where each starts in the file. */
function classesIn(node) {
  const pieces =
    node.type === 'Literal'
      ? [{ text: node.value, start: node.range[0] + 1, open: false, close: false }]
      : node.quasis.map((quasi, index) => ({
          text: quasi.value.cooked ?? '',
          start: quasi.range[0] + 1,
          open: index > 0,
          close: index < node.quasis.length - 1,
        }));
  const found = [];
  for (const piece of pieces) {
    const tokens = [...piece.text.matchAll(/\S+/g)];
    tokens.forEach((token, index) => {
      // A token touching `${…}` is part of a class built from pieces, not a class.
      if (piece.open && index === 0 && token.index === 0) return;
      if (
        piece.close &&
        index === tokens.length - 1 &&
        token.index + token[0].length === piece.text.length
      )
        return;
      found.push({ name: token[0], index: piece.start + token.index });
    });
  }
  return found;
}

const isString = (node) =>
  (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral';

/** Every string or template literal inside `node`, as better-tailwindcss reads a class string. */
function stringsIn(node, out = []) {
  if (!node || typeof node.type !== 'string') return out;
  if (isString(node)) {
    out.push(node);
    return out;
  }
  for (const key of Object.keys(node)) {
    if (key === 'parent') continue;
    const value = node[key];
    if (Array.isArray(value)) value.forEach((child) => stringsIn(child, out));
    else if (value && typeof value.type === 'string') stringsIn(value, out);
  }
  return out;
}

const noUselessHover = {
  meta: { type: 'problem', schema: [], messages: { useless: USELESS_HOVER } },
  create(context) {
    const reported = new Set();
    const report = (found) => {
      for (const name of uselessHovers(found.map((entry) => entry.name))) {
        for (const entry of found.filter((item) => item.name === name)) {
          if (reported.has(entry.index)) continue;
          reported.add(entry.index);
          const start = context.sourceCode.getLocFromIndex(entry.index);
          const end = context.sourceCode.getLocFromIndex(entry.index + name.length);
          context.report({ loc: { start, end }, messageId: 'useless' });
        }
      }
    };
    const eachString = (node) => {
      for (const literal of stringsIn(node)) report(classesIn(literal));
    };
    return {
      JSXAttribute(node) {
        if (node.name.name === 'className' && node.value) eachString(node.value);
      },
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || !CLASS_CALLEES.has(node.callee.name)) return;
        node.arguments.forEach(eachString);
        // The plain string arguments always apply together, so they are one class string.
        report(node.arguments.filter(isString).flatMap(classesIn));
      },
      VariableDeclarator(node) {
        if (node.id.type === 'Identifier' && /Class$/.test(node.id.name)) eachString(node.init);
      },
    };
  },
};

/** Siso's own rules, beside better-tailwindcss's. */
export const sisoPlugin = { rules: { 'no-useless-hover': noUselessHover } };

export function sisoTailwind(dir = root) {
  const leadings = themeLeadings(dir).map(escape).join('|');
  const legacy = [...legacyClasses(dir), ...TEST_HOOKS].map(escape);
  return {
    files: ['src/client/**/*.tsx'],
    plugins: { 'better-tailwindcss': betterTailwind, siso: sisoPlugin },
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
      'siso/no-useless-hover': 'error',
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
            // With no legacy class left, there is nothing to restrict (FRY-85).
            ...(legacy.length === 0
              ? []
              : [{ pattern: `^(?:[\\w-]+:)+(?:${legacy.join('|')})$`, message: LEGACY_VARIANT }]),
            // `lg:` alone would style from 1100 px up, a second phone/desktop split (AD-051).
            { pattern: '(?:^|:)lg:', message: LG_UP },
          ],
        },
      ],
    },
  };
}
