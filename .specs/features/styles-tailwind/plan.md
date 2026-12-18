# styles.css's classes on Siso's Tailwind theme (FRY-86)

**Approved**: 2026-12-18 - user: "pre-approved in /goal"
**Settled mid-build:** `hover:` is the plain `:hover` on a touch screen too (AD-052); a hidden text keeps margin 0 beside `sr-only` (AD-053); the arrows are a `Steps` component and the other shared strings are `*Class` constants in `common/ui.tsx`
**Review:** sent at 6b2aa9d
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** not owed - no third-party write and no `Landing` door: classes become utilities and three small components through the legacy layer (ADR 0026), the theme gains two letter spacings from today's CSS, and e2e locators change how they find the same elements

## Problem

`src/client/styles.css` (580 lines, 61 classes) styles Entrar, Acesso recusado, Primeiro uso, Ajustes and the desktop header, and holds the shared `button` (5 modifiers), field, input, card, title, switch, steps and back classes every slice uses. Nothing ties them to Siso's theme, and 35 e2e locators find its elements by class. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025); FRY-79 put the legacy stylesheets in a layer below utilities (ADR 0026). Evidence: the ticket, and the files named.

When this ships the dentist sees every screen exactly as before, on the phone and the desktop, and hovering or focusing a control looks as it did. The shared pieces are `Button`, `Field` and `Card` components, and `styles.css` keeps only the `:root` aliases, the element rules (`body`, `a`, `a:hover`, `p`) and nothing else, until the Preflight ticket (FRY-87).

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen looks different, in any state | Every baseline passes with `maxDiffPixels: 0` and none changes; the desktop header's "Hoje" on another week is pictured from today's CSS before the conversion | 1, 12 |
| A control looks different when hovered, focused or disabled | Each `:hover`, `:focus` and `:disabled` rule becomes a `hover:`, `focus:` or `disabled:` utility on the same element; an e2e test checks a primary button's hover colour, the large input's focus border and a disabled button's opacity | 10 |
| A behaviour test is weakened while its locator is rewritten | Each rewritten locator asserts the same values in the same order | 14, 15 |

## External behavior

None - no third party is touched.

## Shape

This reuses Siso's theme, the legacy layer (ADR 0026) and the `Toast` pattern of FRY-71 (a component with its variants as props). No rule that changes an outcome moves.

1. `common/ui.tsx` (new) - `Button` (`variant`: `primary`, `dark`, `outline`, `google`, `danger`, `small`; a `<button>`, an `<a href>` or a router `Link` by its props), `Field` (label, control and note; `small`), `Card` (white, 24 px radius; its padding and gap by `look`), `Steps` (the two round arrows), and the shared class strings as `*Class` constants (screen, page, title, lead, label, error, eyebrow, input, select, back, step, the switch's option, hidden)
2. Entrar, Acesso recusado, Primeiro uso, Ajustes and its sections, the sheets, `reads.tsx` and `form-shell.tsx` (exist) - use them and theme utilities
3. `topbar.tsx`, `parts.tsx`, `phone-shell.tsx`, `month-view.tsx`, `phone.tsx`, `cancelados.tsx`, `desktop.tsx`, `desktop-month.tsx`, `desktop-frame.tsx`, `assistant.tsx`, `common/assistant.tsx`, `fields.tsx` (exist) - their `page`, `topbar*`, `switch*`, `steps*`, `back`, `eyebrow`, `title`, `note`, `error`, `visually-hidden` classes become utilities; the selected tab's look is chosen in JSX
4. `siso.css` (exists) - gains `--tracking-logo: -0.02em`, `--tracking-eyebrow: 0.06em` and a `hover` variant that is the plain `:hover` (AD-052); `styles.css` (exists) keeps its `:root` aliases and element rules only; `assistant.css` (exists) loses its rule on `.error`
5. out: the same screens, pixel for pixel

```mermaid
flowchart LR
    A["1. common/ui.tsx (new)"] --> B["2. pages and sheets (exist)"]
    C["3. agenda and header parts (exist)"] --> E["5. out: the same screens"]
    D["4. siso.css, styles.css, assistant.css (exist)"] --> E
    B --> E
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | every screen: these classes are on every page |
| shared code | the components above keep their props; `ViewSwitch`, `Shell`, `Topbar`, `ContactLinks` and the sheets change only their classes. Where another legacy stylesheet sets the same property on an element with a higher specificity than a `styles.css` class did, the utility now wins: each such element is found by the screenshot suite, which must stay at 0 differing pixels |

Data: none - styling only.

States: none - each screen's states are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

None - utilities, three components and two theme values, which a later ticket can change freely.

- Nothing else in this change is hard to reverse

## Criteria

### S1: The desktop header's "Hoje" is pictured from today's CSS (P1)

**Acceptance Criteria**

1. WHEN the desktop opens a week other than this one THEN `pnpm screens` SHALL match a desktop baseline `outra-semana`, taken from today's CSS in a commit before the conversion

### S2: The shared pieces are components and every class is a utility (P1)

**Acceptance Criteria**

2. The system SHALL have `Button`, `Field` and `Card` in `src/client/common/ui.tsx`, their variants as props, used wherever `button*`, `field*` or `card` was
3. `styles.css` SHALL hold no class: only the `:root` aliases and the `body`, `a`, `a:hover` and `p` rules (the ticket's `@keyframes` are in no rule of it today)
4. Entrar, Acesso recusado and Primeiro uso SHALL be styled by theme utilities, with `md:` beside the phone's class for the desktop's centred column
5. Ajustes, its LOCAIS and AGENDA sections, the add form and "Arquivar" SHALL be styled by theme utilities and the components
6. The desktop header (logo, switch, week, "Hoje", label, "Cancelados", "+ Agendar", Ajustes) and the page frame SHALL be styled by theme utilities with `md:`
7. The phone's tabs and the header's switch SHALL draw the selected option white with índigo text, chosen in JSX, not by an `aria-current` selector
8. `steps`, `back`, `title`, `lead`, `note`, `eyebrow`, `error`, `hint`, `input`, `select` and `visually-hidden` SHALL each become utilities or a component, and `assistant.css`'s rule on `.error` SHALL move onto that element
9. The theme SHALL gain `--tracking-logo: -0.02em` and `--tracking-eyebrow: 0.06em`, values of today's CSS
10. WHEN a pointer hovers a primary or Google button, or the large input is focused, or a button is disabled THEN it SHALL look as before
    - primary hovered → white text; the large input focused → its border stays lilac `rgb(124, 92, 255)` with no outline; a disabled button → opacity `0.6`, default cursor
11. IF a client TSX file uses one of `styles.css`'s 61 classes THEN `pnpm lint` SHALL fail with `no-unknown-classes`
12. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, and no baseline that existed before this branch SHALL change
13. No class string SHALL be written three times; a third becomes a component or a named constant read by lint

### S3: The e2e tests find these elements by role, label or text (P1)

**Acceptance Criteria**

14. The e2e tests SHALL find no element by one of `styles.css`'s classes: the header by its `banner` role or its links' names, a section by its heading, a row by its text, the week label by its heading
15. WHEN a rewritten test checks an element THEN it SHALL assert the same values in the same order as before
16. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| The `:root` aliases and `body`, `a`, `a:hover`, `p` rules | The ticket keeps them until the Preflight ticket, FRY-87 |
| `agenda.css`, `appointment.css` and `assistant.css` classes, and their locators | Their own tickets convert them; only `assistant.css`'s rule on `.error` moves here |

## Assumptions

None - each choice here is technical and settled by the conventions, ADR 0026 and the toast's component pattern.

**Open questions:** none - all resolved or logged above.

## Answers

none - no question was asked

## Differences from the source

None - the product matches the source

## Sources

- FRY-86 - binding - what is converted and the done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, which this keeps pixel for pixel
