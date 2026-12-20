import { readFileSync } from 'node:fs';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';

// The CSS lint (css-lint plan, criteria 1-3): Stylelint runs in `pnpm lint`, fails on an undefined
// custom property with its file and line, and reports errors only, never style preferences.

const FEATURE = 'src/client/features/sample/sample.css';

async function warnings(code: string) {
  const { results } = await stylelint.lint({
    code,
    codeFilename: FEATURE,
    configFile: 'stylelint.config.mjs',
  });
  return results.flatMap((result) => result.warnings);
}

it('pnpm lint runs ESLint, then Stylelint over the client stylesheets', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: { lint: string };
  };
  expect(pkg.scripts.lint).toBe('eslint . && stylelint "src/client/**/*.css"');
});

describe('an undefined custom property', () => {
  it('fails with its line and the property', async () => {
    const found = await warnings('.card {\n  padding: 4px;\n  color: var(--nope);\n}\n');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      rule: 'csstools/value-no-unknown-custom-properties',
      line: 3,
      severity: 'error',
    });
    expect(found[0]?.text).toContain('--nope');
  });

  it("passes for a value of Siso's theme in siso.css", async () => {
    expect(await warnings('.card {\n  color: var(--color-indigo);\n}\n')).toEqual([]);
  });

  it('fails for an alias styles.css held before Preflight (FRY-87)', async () => {
    const found = await warnings('.card {\n  color: var(--indigo);\n}\n');
    expect(found.map((warning) => warning.rule)).toEqual([
      'csstools/value-no-unknown-custom-properties',
    ]);
  });

  it('passes for a property declared and used in the same file', async () => {
    const code = '.card {\n  --local: 1px;\n}\n\n.card__line {\n  width: var(--local);\n}\n';
    expect(await warnings(code)).toEqual([]);
  });
});

it('reports no style preferences', async () => {
  const code = [
    '.card { color: #FFF; }',
    ".card__body--with-a-rather-long-modifier .card__title-of-the-day { content: 'x'; }",
  ].join('\n');
  expect(await warnings(code)).toEqual([]);
});
