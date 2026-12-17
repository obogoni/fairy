import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { sisoTailwind } from './siso-lint.mjs';

export default tseslint.config(
  {
    ignores: [
      'dist/',
      'coverage/',
      'test-results/',
      'playwright-report/',
      'src/server/db/generated/',
      '.claude/',
      '.agents/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.server.json', './tsconfig.client.json', './tsconfig.tools.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: globals.node,
    },
  },
  {
    files: ['src/server/**/*.ts'],
    rules: {
      // Logs go through pino with chosen fields only (logging.md).
      'no-console': 'error',
      // Nest's dependency injection needs classes with only a constructor or decorators.
      '@typescript-eslint/no-extraneous-class': 'off',
      // Nest declares its options as classes but documents passing object literals.
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
    },
  },
  {
    files: ['src/client/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
    languageOptions: { globals: globals.browser },
  },
  {
    // A slice imports no other slice; what several use lives in `client/common/` (layout-and-style.md).
    files: ['src/client/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\./(?!\\.\\./)',
              message:
                'A slice imports no other slice: move what both use to client/common/ (layout-and-style.md).',
            },
            {
              regex: '(^|/)features/',
              message:
                'A slice imports no other slice: move what both use to client/common/ (layout-and-style.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/client/common/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: 'features/',
              message: 'client/common/ imports no slice (layout-and-style.md).',
            },
          ],
        },
      ],
    },
  },
  sisoTailwind(),
  prettier,
);
