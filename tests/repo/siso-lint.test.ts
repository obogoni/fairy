import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import betterTailwind from 'eslint-plugin-better-tailwindcss';
import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ARBITRARY,
  LEADING,
  LEGACY_VARIANT,
  LG_UP,
  legacyClasses,
  MODIFIER,
  sisoPlugin,
  sisoTailwind,
  TEST_HOOKS,
  THEME,
  USELESS_HOVER,
} from '../../siso-lint.mjs';

// Tailwind classes in the client hold only Siso's values (styling plan, criteria 9-14, AD-046).
// The rules and settings come from eslint.config.mjs as it resolves for a client file, so
// switching one off there fails here. Type-aware rules are left out: the sample is no real file.

const SAMPLE = 'src/client/features/sample/sample.tsx';
let eslint: ESLint;
let withLegacy: ESLint;

/**
 * A client folder that still holds a legacy stylesheet. The repo holds none since FRY-85, so the
 * allow-list's rules are proven against this one until FRY-87 removes them. Its comment and its
 * string hold words a selector must not be read from.
 */
const LEGACY_FIXTURE = `/* The agenda (captures 04 and 05): md widths, .css and .tsx files, toast, booking. */
.agenda__head {
  display: flex;
}
.row,
.row:hover {
  gap: 12px;
}
.panel__dialog::after {
  content: '.primeiro-uso';
}
@media (min-width: 768px) {
  .row {
    gap: 16px;
  }
}
`;
const fixture = mkdtempSync(join(tmpdir(), 'siso-lint-'));

function linter(rules: Partial<Linter.RulesRecord>, settings: Record<string, unknown>): ESLint {
  return new ESLint({
    overrideConfigFile: true,
    overrideConfig: {
      files: ['**/*.tsx'],
      plugins: { 'better-tailwindcss': betterTailwind, siso: sisoPlugin },
      languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
      settings,
      rules,
    },
  });
}

beforeAll(async () => {
  const resolved = (await new ESLint().calculateConfigForFile(SAMPLE)) as {
    rules?: Record<string, Linter.RuleEntry>;
    settings?: Record<string, unknown>;
  };
  const rules = Object.fromEntries(
    Object.entries(resolved.rules ?? {}).filter(
      ([name]) => name.startsWith('better-tailwindcss/') || name.startsWith('siso/'),
    ),
  );
  eslint = linter(rules, resolved.settings ?? {});

  mkdirSync(join(fixture, 'src/client/features/agenda'), { recursive: true });
  copyFileSync(THEME, join(fixture, THEME));
  writeFileSync(join(fixture, 'src/client/features/agenda/agenda.css'), LEGACY_FIXTURE);
  // The repo's rules, with the allow-list read from the fixture's stylesheets.
  withLegacy = linter({ ...rules, ...sisoTailwind(fixture).rules }, resolved.settings ?? {});
}, 60_000);

afterAll(() => {
  rmSync(fixture, { recursive: true, force: true });
});

/** What lint says about `code`, as `rule: message` lines; `against` the fixture's stylesheets. */
async function findings(code: string, against = eslint): Promise<string[]> {
  const [result] = await against.lintText(code, { filePath: SAMPLE });
  return (result?.messages ?? []).map((message) => `${message.ruleId ?? ''}: ${message.message}`);
}

const inClassName = (classes: string) => `export const A = () => <p className="${classes}" />;\n`;

describe('a value outside Siso fails at its class (criterion 9)', () => {
  // `xl:` stands for a breakpoint the theme lacks; `lg` joined it in FRY-82 (AD-051).
  it.each(['bg-red-500', 'text-19', 'rounded-lg', 'shadow-md', 'font-sans', 'xl:p-4'])(
    '%s',
    async (name) => {
      expect(await findings(inClassName(name))).toEqual([
        `better-tailwindcss/no-unknown-classes: Unknown class detected: ${name}`,
      ]);
    },
  );

  // AD-051: `lg` only narrows the desktop, written `max-lg:`; `max-lg:px-2` passes below.
  it.each(['lg:p-4', 'md:lg:p-4', 'hover:lg:p-4'])('%s, lg upwards', async (name) => {
    expect(await findings(inClassName(name))).toEqual([
      `better-tailwindcss/no-restricted-classes: ${LG_UP}`,
    ]);
  });

  it.each(['leading-7', 'md:leading-6'])(
    '%s, a line height the theme does not name',
    async (name) => {
      expect(await findings(inClassName(name))).toEqual([
        `better-tailwindcss/no-restricted-classes: ${LEADING}`,
      ]);
    },
  );

  it.each(['bg-indigo/37', 'text-white/80', 'text-15/7'])('%s, a modifier', async (name) => {
    expect(await findings(inClassName(name))).toEqual([
      `better-tailwindcss/no-restricted-classes: ${MODIFIER}`,
    ]);
  });

  it('passes for Siso values and fractions', async () => {
    const classes = [
      'text-15',
      'leading-135',
      'rounded-22',
      'bg-sun',
      'text-indigo',
      'shadow-toast',
      'font-body',
      'font-bold',
      'md:p-4',
      'max-lg:px-2',
      'p-4.5',
      'left-1/2',
      'md:-translate-x-1/2',
      'w-1/3',
    ];
    expect(await findings(inClassName(classes.join(' ')))).toEqual([]);
  });
});

describe('an arbitrary value fails (criterion 10)', () => {
  it.each([
    'bg-[#123456]',
    'p-[13px]',
    'md:text-[15px]',
    '[color:#d33]',
    'bg-(--x)',
    'min-[900px]:p-4',
    '[&>p]:p-4',
    'bg-indigo!',
    '!bg-indigo',
  ])('%s', async (name) => {
    expect(await findings(inClassName(name))).toContain(
      `better-tailwindcss/no-restricted-classes: ${ARBITRARY}`,
    );
  });
});

describe('a class that exists nowhere fails (criterion 11)', () => {
  it('fails for a typo of a legacy class, and for a legacy name inside a Tailwind class', async () => {
    expect(await findings(inClassName('toast__txet text-error'))).toEqual([
      'better-tailwindcss/no-unknown-classes: Unknown class detected: toast__txet',
      'better-tailwindcss/no-unknown-classes: Unknown class detected: text-error',
    ]);
  });

  it('passes for a class a remaining stylesheet defines', async () => {
    expect(await findings(inClassName('agenda__head row'), withLegacy)).toEqual([]);
  });

  // month.css is converted and its test hook gone (month-tailwind plan, criterion 10).
  it.each(['month__day', 'legend', 'switch--three', 'month__empty'])(
    '%s, a class of a converted stylesheet',
    async (name) => {
      expect(await findings(inClassName(name))).toEqual([
        `better-tailwindcss/no-unknown-classes: Unknown class detected: ${name}`,
      ]);
    },
  );

  // agenda.css is converted: no legacy stylesheet defines a class (FRY-85 plan, criterion 25).
  it.each(['agenda__head', 'now-card', 'row', 'week__row', 'consulta__badge', 'panel__dialog'])(
    '%s, a class of agenda.css',
    async (name) => {
      expect(await findings(inClassName(name))).toEqual([
        `better-tailwindcss/no-unknown-classes: Unknown class detected: ${name}`,
      ]);
    },
  );

  it.each(['md:agenda__head', 'max-md:panel__dialog', 'hover:row'])(
    '%s, a legacy class under a variant, which nothing styles (review F1)',
    async (name) => {
      expect(await findings(inClassName(name), withLegacy)).toEqual([
        `better-tailwindcss/no-restricted-classes: ${LEGACY_VARIANT}`,
      ]);
    },
  );

  // styles.css keeps only its aliases and element rules (styles-tailwind plan, criterion 11).
  it.each([
    'back',
    'button',
    'button--danger',
    'button--dark',
    'button--google',
    'button--outline',
    'button--primary',
    'button-small',
    'card',
    'entrar__brand',
    'entrar__tagline',
    'error',
    'eyebrow',
    'field',
    'field__label',
    'field--small',
    'hint',
    'input',
    'input--large',
    'lead',
    'locais',
    'locais__add',
    'locais__archive',
    'locais__item',
    'locais__name',
    'logo',
    'note',
    'note--center',
    'page',
    'primeiro-uso__body',
    'refusal',
    'refusal__icon',
    'refusal__next',
    'refusal__next-body',
    'refusal__next-title',
    'screen',
    'screen--split',
    'select',
    'settings',
    'settings__section',
    'settings__section--agenda',
    'settings__section--locais',
    'settings__text',
    'stack-16',
    'steps',
    'steps__step',
    'switch',
    'switch__option',
    'title',
    'title--settings',
    'topbar',
    'topbar__agendar',
    'topbar__cancelados',
    'topbar__hoje',
    'topbar__label',
    'topbar__logo',
    'topbar__settings',
    'topbar__spacer',
    'topbar__switch',
    'topbar__week',
    'visually-hidden',
  ])('%s, a class styles.css no longer holds', async (name) => {
    expect(await findings(inClassName(name))).toEqual([
      `better-tailwindcss/no-unknown-classes: Unknown class detected: ${name}`,
    ]);
  });

  // appointment.css is converted and deleted (appointment-tailwind plan, criterion 11).
  it.each([
    'dot',
    'dot--small',
    'booking__backdrop',
    'booking__form',
    'booking__fields',
    'booking__head',
    'booking__title',
    'booking__close',
    'booking__field',
    'booking__label',
    'booking__optional',
    'booking__input',
    'booking__select',
    'booking__group',
    'booking__pair',
    'chips',
    'chips--wrap',
    'chip',
    'booking__footer',
    'booking__summary',
    'booking__refused',
    'booking__layer',
    'booking__layer--sheet',
    'booking__layer--cover',
    'booking__compact',
    'booking__box',
    'booking__dim',
    'assisted',
    'assisted__text',
    'assisted__link',
    'unsaved-layer',
    'unsaved',
    'unsaved__title',
    'unsaved__text',
    'unsaved__actions',
    'unsaved__button',
    'unsaved__button--primary',
    'unsaved__note',
  ])('%s, a class of appointment.css', async (name) => {
    expect(await findings(inClassName(name))).toEqual([
      `better-tailwindcss/no-unknown-classes: Unknown class detected: ${name}`,
    ]);
  });

  // assistant.css is converted and deleted (assistant-tailwind plan, criterion 15).
  it.each([
    'assist__action',
    'assist__action--dark',
    'assist__action--outline',
    'assist__action--primary',
    'assist__actions',
    'assist-bar',
    'assist-bar__hint',
    'assist-bar__open',
    'assist-bar__plus',
    'assist-bar__text',
    'assist-bar__title',
    'assist__body',
    'assist__body--scroll',
    'assist__close',
    'assist__compose',
    'assist__eyebrow',
    'assist__field',
    'assist__foot',
    'assist__head',
    'assist__hint',
    'assist__hint--small',
    'assist__label',
    'assist-layer',
    'assist-layer__dim',
    'assist__note',
    'assist-panel',
    'assist__send',
    'assist-sheet',
    'assist-sheet__handle',
    'assist-sheet--tall',
    'assist__soft',
    'assist__textarea',
    'assist__title',
    'assist__without',
    'desk-assist',
    'desk-assist__bar',
    'desk-assist__input',
    'desk-assist__line',
    'desk-assist__send',
    'reply',
    'reply__input',
    'reply__row',
    'reply__send',
    'thread',
    'thread__alert',
    'thread__alert-body',
    'thread__alert-text',
    'thread__alert-title',
    'thread__assistant',
    'thread__assistant--center',
    'thread__bubble',
    'thread__card',
    'thread__card-name',
    'thread__card-place',
    'thread__cards',
    'thread__card-when',
    'thread__choice',
    'thread__dot',
    'thread__dots',
    'thread__link',
    'thread__mine',
    'thread__pasted',
    'thread__pasted-text',
    'thread__question',
    'thread__reading',
    'thread__said',
    'thread__sub',
  ])('%s, a class of assistant.css', async (name) => {
    expect(await findings(inClassName(name))).toEqual([
      `better-tailwindcss/no-unknown-classes: Unknown class detected: ${name}`,
    ]);
  });

  it('fails for the toast classes, whose stylesheet is gone', async () => {
    expect(await findings(inClassName('toast'))).toEqual([
      'better-tailwindcss/no-unknown-classes: Unknown class detected: toast',
    ]);
  });

  it('reads a class kept in a variable ending in Class, and in cx()', async () => {
    const code = [
      "export const rowClass = 'rounded-lg';",
      "export const dayClass = { busy: 'bg-red-500' };",
      "export const waitingClass = { desk: { column: 'shadow-md' } };",
      'declare function cx(...names: string[]): string;',
      "export const A = () => <p className={cx('text-19')} />;",
    ].join('\n');
    expect(await findings(code)).toEqual([
      'better-tailwindcss/no-unknown-classes: Unknown class detected: rounded-lg',
      'better-tailwindcss/no-unknown-classes: Unknown class detected: bg-red-500',
      'better-tailwindcss/no-unknown-classes: Unknown class detected: shadow-md',
      'better-tailwindcss/no-unknown-classes: Unknown class detected: text-19',
    ]);
  });
});

describe('a class name built from pieces fails (criterion 12)', () => {
  it.each([
    'export const A = ({ r }: { r: string }) => <p className={`rounded-${r}`} />;',
    'export const A = ({ s }: { s: string }) => <p className={`month__day--${s}`} />;',
  ])('%s', async (code) => {
    expect(await findings(code)).toContain(
      'better-tailwindcss/no-concatenated-classes: Concatenated classes may be purged by Tailwind CSS. Avoid dynamic class construction.',
    );
  });
});

describe('a hover: copy of a class in the same string fails (FRY-90, criteria 4-8)', () => {
  const USELESS = `siso/no-useless-hover: ${USELESS_HOVER}`;

  it.each([
    'text-white hover:text-white',
    'text-15 hover:text-15',
    'md:text-white md:hover:text-white',
    'bg-mist hover:bg-mist',
    'underline hover:underline',
    'text-15 text-white hover:text-white',
    'text-danger-deep hover:text-danger-deep',
  ])('%s', async (classes) => {
    expect(await findings(inClassName(classes))).toEqual([USELESS]);
  });

  it('fails at the hover: class itself', async () => {
    const [result] = await eslint.lintText(inClassName('font-bold text-white hover:text-white'), {
      filePath: SAMPLE,
    });
    const at = result?.messages.find((message) => message.ruleId === 'siso/no-useless-hover');
    const column = inClassName('font-bold text-white hover:text-white').indexOf('hover:') + 1;
    expect([at?.line, at?.column, at?.endColumn]).toEqual([
      1,
      column,
      column + 'hover:text-white'.length,
    ]);
  });

  it('reads a class string in a template literal, a Class variable and cx()', async () => {
    const code = [
      'export const A = ({ on }: { on: boolean }) => (',
      "  <p className={`text-white ${on ? 'font-bold' : ''} hover:text-white`} />",
      ');',
      "export const linkClass = { on: 'bg-mist hover:bg-mist' };",
      'declare function cx(...names: unknown[]): string;',
      "export const B = () => <p className={cx('underline', 'hover:underline')} />;",
      "export const C = ({ on }: { on: boolean }) => <p className={cx(on && 'text-15 hover:text-15')} />;",
    ].join('\n');
    expect(await findings(code)).toEqual([USELESS, USELESS, USELESS, USELESS]);
  });

  it.each([
    'text-link hover:text-indigo',
    'hover:text-white',
    'md:text-white hover:text-white',
    'text-white md:hover:text-white',
    // Q2: md: makes the text índigo from 768 px, where the hover copy turns it white again.
    'text-white md:text-indigo hover:text-white',
    'md:text-white md:hover:text-white text-indigo',
    // Review F1: a colour with a hyphen is still the same kind as text-white.
    'text-white md:text-lilac-light hover:text-white',
    'text-danger-deep md:text-white hover:text-danger-deep',
    'bg-sun-soft md:bg-white hover:bg-sun-soft',
  ])('%s passes', async (classes) => {
    expect(await findings(inClassName(classes))).toEqual([]);
  });

  it('passes for a hover copy only in another branch, or beside a class built from pieces', async () => {
    const code = [
      'export const A = ({ on, c }: { on: boolean; c: string }) => (',
      "  <p className={on ? 'text-white' : 'hover:text-white'} />",
      ');',
      'export const B = ({ c }: { c: string }) => <p className={`text-${c} hover:text-white`} />;',
      'declare function cx(...names: unknown[]): string;',
      "export const C = ({ on }: { on: boolean }) => <p className={cx(on && 'text-white', 'hover:text-white')} />;",
    ].join('\n');
    expect((await findings(code)).filter((line) => line.startsWith('siso/'))).toEqual([]);
  });
});

describe('the legacy allow-list', () => {
  it('holds whole class names from selectors, never words from comments or values', () => {
    const names = legacyClasses(fixture);
    expect(names).toEqual(['agenda__head', 'panel__dialog', 'row']);
    for (const word of ['md', 'css', 'tsx', 'toast', 'booking', 'primeiro-uso']) {
      expect(names).not.toContain(word);
    }
  });

  it('names only test hooks no stylesheet defines', () => {
    for (const hook of TEST_HOOKS) {
      expect(legacyClasses()).not.toContain(hook);
    }
  });
});
