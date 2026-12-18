import { join } from 'node:path';

// Errors only, never style preferences (css-lint plan, Must never 3): Prettier owns formatting.
// The tokens in styles.css and the theme in siso.css are known to every stylesheet, so a
// feature's `var(--indigo)` passes and an undefined variable fails with its file and line.
export default {
  extends: ['stylelint-config-recommended'],
  plugins: ['stylelint-value-no-unknown-custom-properties'],
  rules: {
    // Tailwind's theme block (ADR 0025) and its hover variant (AD-052) in siso.css.
    'at-rule-no-unknown': [true, { ignoreAtRules: ['theme', 'custom-variant'] }],
    'csstools/value-no-unknown-custom-properties': [
      true,
      {
        importFrom: [
          join(import.meta.dirname, 'src/client/siso.css'),
          join(import.meta.dirname, 'src/client/styles.css'),
        ],
      },
    ],
  },
};
