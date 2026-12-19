# agenda.css on Siso's Tailwind theme (FRY-85)

**Approved**: 2026-12-19 - user: "I approve, go ahead"
**Settled mid-build:** the cancel card's title is 15 px, not 16 px: asked "On the phone (390 px), the cancel card's title \"Pedido para cancelar esta consulta.\" wraps to two lines at 16 px [...] Which size should the title be?", the user chose "15 px (Recommended)" (AD-059, criteria 16, 27, 28). "Faltou" keeps dropping to 56 px under the pointer, as `.changes__item:hover` made it, a bug left for its own ticket (criterion 17)
**Review:** sent at 703dd67
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** not owed - no third-party write and no `Landing` door: classes become utilities and theme values through the legacy layer (ADR 0026), and e2e locators change how they find the same elements

## Problem

Hoje, Semana, the appointment screen (Consulta, its changes, "Faltou" and the assistant's cancel card), the read states (Dia livre, a failed read, the loader) and the desktop's side panel are styled by 96 global classes in `src/client/features/agenda/agenda.css` (910 lines), the last stylesheet left in the legacy layer. Nothing ties them to Siso's theme. `agenda.css:863` sets the cancel card's title in 15.5 px text, which AD-045 keeps out of the theme. About 123 e2e and screen-test locators find its elements by class. Its `row*`, `rows` and `agenda__*` classes are also drawn by the phone month (`month-view.tsx`) and Cancelados (`cancelados.tsx`), and its `panel` and `panel__dialog` by the desktop's appointment panel (`desktop-frame.tsx`) and the assistant's side panel (`assistant.tsx:871-874`). While it remains, FRY-87 cannot turn on Preflight. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025), and FRY-79 put the legacy stylesheets in a layer below utilities (ADR 0026). Evidence: the ticket, and the files named.

When this ships, the dentist sees every screen exactly as before on the phone and the desktop, except that the cancel card's title "Pedido para cancelar esta consulta." is 15 px instead of 15.5 px. `agenda.css` is gone, `legacy.css` loads only `styles.css`, and no legacy stylesheet defines a class.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen changes anywhere other than the cancel card's title | Every baseline passes with `maxDiffPixels: 0`. Only the pictures that show the cancel card are taken again, and the user approves them in the PR | 27, 28 |
| The loading tooth stops moving, or moves for someone who asked for reduced motion | An e2e test reads each loader part's animation name, duration and delay, and `none` under `prefers-reduced-motion: reduce` | 13 |
| The desktop week's day columns shrink below 140 px, or the week scrolls sideways at another width (AD-021) | The 140 px minimum moves into the theme and the grid reads it there; an e2e test reads a column's width at a window too narrow for seven 140 px columns and checks the week scrolls | 21 |
| The appointment's desktop side panel sits differently over the dimmed page (440 px wide, scrolls, dim at 45 %) | The desktop `consulta` and `assistente-*` pictures pass, and an e2e test checks the dialog's width, overflow and the dim's colour | 22 |
| A disabled change looks tappable ("Faltou" greyed, the others at 60 %) | An e2e test checks the colour, opacity and cursor of a disabled "Faltou" and another disabled change, and of the cancel card's disabled button | 18, 20 |
| A behaviour test is weakened while its locator is rewritten | Each rewritten locator asserts the same values in the same order and the same counts | 31, 32 |

## External behavior

None - no third party is touched.

## Shape

This reuses Siso's theme, the legacy layer (ADR 0026), `common/ui.tsx` (`Button`, `eyebrowClass`, `pageClass`, the `*Class` constants), `PlaceDot` from `common/place.tsx`, and the row class `desktop-month.tsx` already writes. No rule that changes an outcome moves: what Hoje, Semana and Consulta show, and when, stays in `rules.ts`, `month.ts`, `use-agenda.ts` and `use-status-change.ts` with their tests.

1. `src/client/siso.css` (exists) - takes the values `agenda.css` uses that the theme lacks, each from today's CSS (AD-045): the side panel's shadow (`-24px 0 64px rgba(42, 30, 92, 0.25)`), the desktop week's 140 px column minimum (today `--week-column-min` on `:root`), the cancel card title's 0.35 px tracking, and the loader's six animations as `--animate-*` values with their keyframes (AD-058): bob, shadow, twinkle, twinkle-small and shine over 1.6 s ease-in-out, and the dots over 1.2 s at delays 0, 0.2 s and 0.4 s. Anything else the loader needs that a whole-number utility cannot give (the shadow's `transform-origin: 32px 66px`) joins under its Tailwind namespace (AD-057). The builder records each new theme namespace in `.specs/STATE.md`, as AD-047 and AD-049 did
2. `features/agenda/phone-shell.tsx`, `phone.tsx`, `parts.tsx` (exist) - every `agenda__*`, `now-card*`, `row*`, `rows`, `earlier*`, `day-over`, `next*`, `updated`, `faltou-tag`, `week*`, `free*`, `failure*`, `loader*`, `consulta*`, `changes*` and `cancel-card*` class becomes utilities, with `md:` where phone and desktop differ. Descendant and modifier rules (`.row--ended .row__time`, `.week__section .week__day`, `.next svg`, `.consulta__marker svg`, `.changes__item:last-child`, `.agenda .agenda__loading`, `:disabled:not(...)`) move onto the element they style, as conditional class strings or variants (`last:`, `disabled:`). A class string written a third time becomes a `*Class` constant or a small component in `parts.tsx`, or in `common/ui.tsx` if another feature draws the same thing
3. `features/agenda/month-view.tsx`, `cancelados.tsx` (exist) - the phone month's rows and list, and Cancelados' title and line, which carry `row*`, `rows` and `agenda__*`, take the same constants or components as Hoje
4. `features/agenda/desktop-frame.tsx`, `desktop.tsx`, `assistant.tsx` (exist) - `panel` and `panel__dialog` become utilities, shared as a constant the appointment panel and the assistant's side panel both use; the assistant keeps its own padding and gap over it (FRY-84). The desktop week's grid reads the column minimum from the theme
5. the same TSX files (exist) - the elements the e2e tests must find and that have no role, label or text get a `data-testid` named after them (AD-050, AD-055). No role is added, so the aria baselines stay unchanged
6. `agenda.css` (exists) deleted, its line removed from `legacy.css`. The lint's legacy allow-list, read from the stylesheets that remain, is then empty; the lint tests that used an `agenda.css` class as their legacy example (`tests/repo/siso-lint.test.ts:134`, `:148`) read it from a fixture stylesheet instead, so the mechanism FRY-87 removes stays tested until then
7. the e2e and screen specs (exist) - `tests/e2e/*.spec.ts`, `tests/e2e/agenda-support.ts`, `tests/e2e/assistant-support.ts`, `tests/e2e/changes-support.ts`, `tests/screens/appointment.spec.ts` and `tests/screens/browser.setup.ts`: every locator by one of its classes finds the same element by role, label, text or test id. Each slice rewrites the locators of the classes it removes, so its tests run green before its commit (as FRY-84 did)
8. out: the same screens, pixel for pixel, except the cancel card's title

```mermaid
flowchart LR
    A["1. siso.css (exists)"] --> B["2. phone-shell, phone, parts (exists)"]
    A --> C["3. month-view, cancelados (exists)"]
    A --> D["4. desktop-frame, desktop, assistant (exists)"]
    B --> E["5. test ids"]
    C --> E
    D --> E
    E --> F["6. agenda.css, legacy.css, lint tests (exists)"]
    G["7. e2e and screen specs (exists)"] --> H["8. out: the same screens"]
    F --> H
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | Hoje (phone), Semana (phone), the desktop week and its Hoje column, the phone month's day list, Cancelados, Consulta on the phone and as the desktop panel, the assistant's cancel card, the assistant's side panel, every read state (Dia livre, failed read, loading) |
| shared code | `agenda.css`'s classes, by `grep` over `src/client`: `phone-shell.tsx`, `phone.tsx`, `parts.tsx` (most); `month-view.tsx:255-301` (`row__*`, `rows`); `cancelados.tsx` (`agenda__title`, `agenda__line`); `desktop-frame.tsx:81,91` and `assistant.tsx:871,874` (`panel`, `panel__dialog`); `desktop.tsx:170` (`--week-column-min`). Each gets a criterion. Where `styles.css` sets the same property on one of these elements (only element rules: `a`, `a:hover`, `p`), the utility now wins; the screenshot suite finds each such element. `common/place.tsx`'s `PlaceLine`, which draws `.row__place`'s exact look, takes an optional suffix (Hoje's " · sem telefone") and carries a `place-line` test id; its callers (`cancelados.tsx`, `desktop-month.tsx`, `common/sheets.tsx`) pass none and draw as before. `CalendarMark` in `common/brand.tsx` takes a `className`, as `InfoMark` does, for `.next svg`'s `flex-shrink: 0`. The theme gains values; no existing value changes. The lint's allow-list empties (`siso-lint.mjs:21`), which `tests/repo/siso-lint.test.ts` reads; with no legacy class, `sisoTailwind` leaves out the legacy-variant restriction, whose pattern would otherwise be an empty `(?:)` |

Data: none - styling only.

States: none - each state of each screen is unchanged and pictured (`hoje`, `semana`, `dia-livre`, `falha-ao-carregar`, `carregando`, `consulta*`, `faltou`, `desfazer-*`, `cancelados*`, `mes*`, `assistente-*`).

## Surface

None - nothing consumed outside.

## Landing

None - utilities, constants and theme values, which a later ticket can change freely.

- Nothing else in this change is hard to reverse

## Criteria

### S1: Hoje and its frame are utilities (P1)

The phone's header, Hoje's card, rows and lines, and the rows the month and Cancelados share, are drawn from the theme.

**Acceptance Criteria**

1. The system SHALL style the phone frame (the page, the bar with the logo and the settings button, the main column, the head, the title and its line, the Cancelados link) by theme utilities, with no `agenda__*` class left in a TSX file
2. The system SHALL style the purple card (badge, range, name, place, "Ligar" and "WhatsApp"), the rows of "Depois" (time, name, place, contact button), the "Mais cedo" fold, "Sem mais consultas hoje.", the "Próxima: …" line, "Atualizado às …" and the "Faltou" tag by theme utilities, with no `now-card*`, `row*`, `rows`, `earlier*`, `day-over`, `next*`, `updated` or `faltou-tag` class left in a TSX file
3. WHILE an appointment has ended THEN its row's time and name SHALL be the `muted` grey `rgb(91, 84, 128)`, in Hoje's opened "Mais cedo" and in the phone month's day list, as today
4. The phone month's day list (`month-view.tsx`) and Cancelados' title and date line SHALL draw from the same constants or components as Hoje's rows and title, and look as today in `mes-dia`, `cancelados` and `cancelados-vazio`
5. WHEN the patient's name on the purple card or on a row is hovered or tapped THEN it SHALL keep its colour (white on the card, índigo on a row) with no underline, as today
6. WHEN "Ver" on the "Mais cedo" fold is used THEN the ended appointments SHALL open below it in the same rows, greyed, and the toggle SHALL read "Ocultar", as today (AD-018)

### S2: Semana and the read states are utilities (P1)

**Acceptance Criteria**

7. The system SHALL style the phone week (each day's card, its title, today's title, a free day's dashed box, each row with time, name, place and "Agora") by theme utilities, with no `week*` class left in a TSX file
8. WHILE a week row has ended THEN its time and name SHALL be `muted` grey and its name regular weight (400), as today
9. The system SHALL style Dia livre (its card, icon, title, text, "+ Agendar"), the failed read (card with its 2 px `danger-border`, icon, title, text, "Tentar de novo", note) and the loader by theme utilities, with no `free*`, `failure*` or `loader*` class left in a TSX file
10. WHEN "Tentar de novo" on a failed read is used THEN the agenda SHALL read again and show what it reads, as today
11. WHILE the agenda loads on the phone THEN the loader SHALL be centred in the space below the tabs, with the 104 px kept for "+ Agendar" given back, as `carregando` and `cancelados-carregando` show today
12. The loader's animations SHALL live in Siso's theme as `--animate-*` values with their keyframes (AD-058), with no `@keyframes` left outside `siso.css`
13. WHILE the agenda loads THEN the tooth SHALL bob, its shadow pulse, its two stars twinkle and its shine sweep over 1.6 s ease-in-out, and the three dots blink over 1.2 s at delays 0, 0.2 s and 0.4 s; and IF the dentist's system asks for reduced motion THEN none of them SHALL move, the shadow resting at 35 % opacity
    - the tooth's `animation-name` is its bob keyframes, duration 1.6 s, infinite; the third dot's delay is 0.4 s; under `reducedMotion: 'reduce'` every part reads `none`

### S3: Consulta, its changes, the cancel card and the side panel are utilities (P1)

**Acceptance Criteria**

14. The system SHALL style the appointment screen (page, header, place, name or missing name, time, contact card, phone, "Ligar" and "WhatsApp", note, "Faltou" badge, the marker, the hint) and its changes (each item, its label and sub line) by theme utilities, with no `consulta*` or `changes*` class left in a TSX file
15. The system SHALL style the assistant's cancel card (head, title, text, the red button, "Outro horário") by theme utilities, with no `cancel-card*` class left in a TSX file
16. The cancel card's title "Pedido para cancelar esta consulta." SHALL be 15 px (`text-15`), bold, with 0.35 px tracking and a 1.3 line height, on one line at 390 px (AD-059)
17. WHILE the changes list shows THEN each item but the last SHALL have a 1 px `mist` (`rgb(236, 230, 255)`) line under it, a danger item ("Cancelar") SHALL be `danger` red `rgb(180, 35, 24)`, and "Faltou" SHALL be 64 px tall where the others are 56 px, dropping to 56 px under the pointer, as today
18. IF a change is disabled THEN "Faltou" SHALL draw in `muted` grey at full opacity, and any other change at 60 % opacity, both with the default cursor, as today
19. WHEN a change is used ("Mover para outro horário", "Corrigir nome, telefone ou duração", "Faltou", "Desfazer falta", "Cancelar") THEN it SHALL do what it does today; the e2e tests of `changes-*.spec.ts` pass unchanged in what they assert
20. IF the cancel card's button is disabled THEN it SHALL draw at 60 % opacity with the default cursor, as today
21. WHILE the desktop week shows THEN each day's column SHALL be at least 140 px wide (AD-021), read from Siso's theme, and IF the window is too narrow for every column at 140 px THEN the week SHALL scroll sideways, as today
22. WHILE the window is 768 px or wider and an appointment is open THEN it SHALL show as a side panel 440 px wide (at most the window), full height, scrolling on its own, with 16 px 20 px 28 px padding and a 16 px gap, over a 45 % índigo dim, and the assistant's side panel SHALL keep its own 20 px 24 px 24 px padding and 18 px gap over the same frame (FRY-84 criterion 7)
23. The system SHALL style `panel` and `panel__dialog` by theme utilities shared by the appointment panel and the assistant's side panel, with neither class left in a TSX file

### S4: agenda.css is gone, and lint and the screens hold it (P1)

**Acceptance Criteria**

24. The system SHALL have `agenda.css` deleted and its line removed from `legacy.css`, and `tests/repo/legacy-layer.test.ts` SHALL pass
25. WHEN `pnpm lint` runs on the repo with no legacy stylesheet defining a class THEN it SHALL pass, and IF a client TSX file uses one of `agenda.css`'s classes THEN it SHALL fail with `no-unknown-classes`
26. The lint tests that checked a class a legacy stylesheet defines, and a legacy class under a variant, SHALL keep checking those claims against a fixture stylesheet, with the same expected findings (`[]`, and `LEGACY_VARIANT` for `md:`, `max-md:` and `hover:`)
27. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop. The only baselines that change are those that show the cancel card (`assistente-cancelar`, phone and desktop, and any other the run names); the PR lists them for the user's approval
28. WHEN a re-taken baseline is compared with the old one THEN the pixels that differ SHALL lie inside the cancel card only
29. The system SHALL write no class string three times - a third becomes a component or a named constant the lint reads

### S5: The tests find these elements by role, label, text or test id (P1)

Closed slice by slice: each of S1 to S3 rewrites the locators of the classes it removes.

**Acceptance Criteria**

30. The e2e and screen tests SHALL find no element by one of `agenda.css`'s classes. A button, link, list or heading is found by its role and name, a line whose text the test does not check by its text, and a line whose text the test checks, or a decorative element, by a `data-testid` named after it (AD-050, AD-055)
31. WHEN a rewritten test checks an element THEN it SHALL assert the same values, counts and order as before
    - a count of `.row` in "Depois" stays the same count of rows in the "Consultas" list; a read of `.now-card__badge` "Agora" reads "Agora" from the element found by its test id
32. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| Preflight, the `:root` aliases and the `body`, `a`, `a:hover`, `p` rules in `styles.css`, and the lint's legacy machinery itself | FRY-87 |
| Splitting this into several tickets | Asked Q1; the user chose one ticket and one PR |
| The 26 hex colours written in TSX (`parts.tsx:83-100`, `:245` among them) | FRY-88 |
| A role on lines that have none (a heading for a card's name, a list for the week's sections) | It would change the aria baselines and what a screen reader hears; this ticket changes how things look, not what they are |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Whether to split FRY-85 | One ticket, one PR, built in five committed slices | Asked Q1; user chose "One ticket, one PR" | y |
| The cancel card title's size, now that the theme cannot hold 15.5 px | 15 px | Asked Q2, then Q4 once 16 px was found to wrap on the phone; user chose "15 px (Recommended)" | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 How to split FRY-85 (three tickets, two tickets, or one ticket and one PR): "One ticket, one PR" - Assumptions / Out of scope / slices S1-S5
- Q2 Which size the cancel card's 15.5 px title snaps to: "16 px (Recommended)" - criteria 16, 27, 28 / AD-059 / Assumptions
- Q3 What must never happen: "That list (Recommended)" - `## Must never`, criteria 13, 18, 20, 21, 22, 27, 28, 31, 32
- Q4 Which size the title takes, since 16 px wraps to two lines on the phone: "15 px (Recommended)" - criteria 16, 27, 28 / AD-059 / Assumptions

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| The cancel card's title "Pedido para cancelar esta consulta." at 15.5 px (captures 13 and 31, as built) | 15 px | y - AD-059 |

## Sources

- FRY-85 - binding - what is converted and the done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, which this keeps pixel for pixel except the cancel card
