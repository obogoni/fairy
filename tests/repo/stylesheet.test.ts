import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// siso.css is the client's only stylesheet: Preflight in its base layer, Siso's page defaults above
// it, and Preflight's WebKit-only and placeholder rules set back to the browser's own (preflight plan, criteria 7,
// 17 and 18, AD-061).

const CLIENT = 'src/client';
const THEME = join(CLIENT, 'siso.css');
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const css = withoutComments(readFileSync(THEME, 'utf8'));

/** The declarations of the base-layer rule whose selector list is exactly `selector`. */
function declarations(selector: string): string[] {
  const base = css.slice(css.indexOf('@layer base {'));
  const rules = [...base.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  return rules
    .filter(([, prelude]) => prelude?.replace(/\s+/g, ' ').trim() === selector)
    .flatMap(([, , body]) =>
      (body ?? '')
        .split(';')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    );
}

describe('the client stylesheet', () => {
  it('is siso.css alone', () => {
    expect(globSync(`${CLIENT}/**/*.css`)).toEqual([THEME]);
  });

  it('is imported by main.tsx alone, and no component imports a stylesheet of the repo', () => {
    const importing = globSync(`${CLIENT}/**/*.tsx`).filter((file) =>
      /^import\s+'\.{1,2}\/[^']*\.css';/m.test(readFileSync(file, 'utf8')),
    );
    expect(importing).toEqual([join(CLIENT, 'main.tsx')]);
    expect(
      readFileSync(join(CLIENT, 'main.tsx'), 'utf8').match(/^import\s+'\.\/[^']*\.css';/gm),
    ).toEqual(["import './siso.css';"]);
  });

  it('puts Preflight in the base layer, below the utilities', () => {
    expect(css).toContain('@layer theme, base, components, utilities;');
    expect(css).toContain("@import 'tailwindcss/preflight.css' layer(base);");
  });
});

describe("Preflight's WebKit-only and placeholder rules are set back to the browser's own", () => {
  const datetimeFields = [
    '::-webkit-datetime-edit',
    '::-webkit-datetime-edit-year-field',
    '::-webkit-datetime-edit-month-field',
    '::-webkit-datetime-edit-day-field',
    '::-webkit-datetime-edit-hour-field',
    '::-webkit-datetime-edit-minute-field',
    '::-webkit-datetime-edit-second-field',
    '::-webkit-datetime-edit-millisecond-field',
    '::-webkit-datetime-edit-meridiem-field',
  ].join(', ');

  it.each([
    ['html', '-webkit-text-size-adjust: revert'],
    ['html', '-webkit-tap-highlight-color: revert'],
    ['::placeholder', 'opacity: revert'],
    ['::placeholder', 'color: revert'],
    ['::-webkit-date-and-time-value', 'min-height: revert'],
    ['::-webkit-date-and-time-value', 'text-align: revert'],
    ['::-webkit-datetime-edit', 'display: revert'],
    ['::-webkit-datetime-edit-fields-wrapper', 'padding: revert'],
    [datetimeFields, 'padding-block: revert'],
    ['::-webkit-calendar-picker-indicator', 'line-height: revert'],
    ['::-webkit-inner-spin-button, ::-webkit-outer-spin-button', 'height: revert'],
    ['::-webkit-search-decoration', '-webkit-appearance: revert'],
  ])('%s keeps %s', (selector, declaration) => {
    expect(declarations(selector)).toContain(declaration);
  });
});

describe('the phone/desktop split', () => {
  // useIsDesktop reads it on :root, where only a `static` theme puts an unused variable
  // (preflight plan, criterion 19, AD-062).
  it('is declared in the static theme, and not written in useIsDesktop', () => {
    const theme = css.slice(css.indexOf('@theme static {'));
    expect(theme).toMatch(/^@theme static \{[^]*?\n {2}--breakpoint-md: 768px;/);
    expect(readFileSync(join(CLIENT, 'common/use-is-desktop.ts'), 'utf8')).not.toMatch(/\b768\b/);
  });
});
