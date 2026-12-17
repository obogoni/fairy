import { globSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// The stylesheets not converted yet load through legacy.css into a cascade layer below Tailwind's
// utilities, so a utility beats them (month-tailwind plan, criteria 1-2, AD-048).

const CLIENT = 'src/client';
const read = (path: string) => readFileSync(join(CLIENT, path), 'utf8');
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('legacy stylesheets', () => {
  const imports = [...withoutComments(read('legacy.css')).matchAll(/@import\s+([^;]+);/g)].map(
    ([, rule]) => rule?.trim() ?? '',
  );

  it('imports each one into the legacy layer', () => {
    for (const rule of imports) {
      expect(rule).toMatch(/^'\.\/[\w/.-]+\.css' layer\(legacy\)$/);
    }
  });

  it('imports every stylesheet under src/client but the theme, once each', () => {
    const imported = imports.map((rule) => join(CLIENT, rule.slice(1, rule.indexOf("'", 1))));
    const stylesheets = globSync(`${CLIENT}/**/*.css`)
      .filter((file) => !['siso.css', 'legacy.css'].includes(relative(CLIENT, file)))
      .sort();
    expect([...imported].sort()).toEqual(stylesheets);
    expect(new Set(imported).size).toBe(imported.length);
  });

  it('puts the legacy layer below the utilities', () => {
    expect(withoutComments(read('siso.css'))).toContain(
      '@layer theme, base, legacy, components, utilities;',
    );
  });

  it('leaves no component importing a stylesheet of its own', () => {
    const importing = globSync(`${CLIENT}/**/*.tsx`).filter((file) =>
      /^import\s+'\.{1,2}\/[^']*\.css';/m.test(readFileSync(file, 'utf8')),
    );
    expect(importing).toEqual([join(CLIENT, 'main.tsx')]);
    expect(read('main.tsx').match(/^import\s+'\.\/[^']*\.css';/gm)).toEqual([
      "import './siso.css';",
      "import './legacy.css';",
    ]);
  });
});
