# FRY-71 follow-up tickets (drafts)

Drafted for criterion 19. The user picked all 12 ("All 12 (Recommended)"), opened on 2026-12-17 as FRY-78 to FRY-89 after a `list_issues` search found none of them. Each is `gardening` unless marked.

## Shared Done when, for tickets 1 to 9

Each stylesheet ticket is done when:
- the stylesheet is deleted, and every element it styled uses theme utilities ([Styling](../../../docs/conventions/layout-and-style.md#styling)): a class string written a third time becomes a component;
- `pnpm screens` passes with zero differing pixels, phone and desktop. The only exception is a 15.5 px value snapped to the theme, whose new baseline the user approves in the PR;
- the e2e locators that found its elements by CSS class find them by role, label or text;
- `pnpm lint` passes, so its classes are no longer on the legacy allow-list.

Ordered small to large. A file that restyles another file's classes goes after it, or takes those rules with it.

## Drafts

| # | Title | Problem (evidence) | Size |
| --- | --- | --- | --- |
| 1 (FRY-78) | Gardening: convert cancelados.css to Siso's Tailwind theme | Cancelados is styled by 12 global classes in `features/agenda/cancelados.css`. 7 e2e locators find them by class | 105 lines |
| 2 (FRY-79) | Gardening: convert month.css to Siso's Tailwind theme | Phone Mês and Dia: 26 classes in `features/agenda/month.css`. It restyles agenda's `row`, `back` and `agenda__head`, and `desktop-month.tsx` imports it too. 11 e2e locators | 167 lines |
| 3 (FRY-80) | Gardening: convert desktop.css to Siso's Tailwind theme | Desktop Hoje and Semana: 26 classes in `features/agenda/desktop.css`. `desktop.css:16-24` restyles agenda's `now-card` and `free`, and `:37` works around `.eyebrow` loading later. 35 e2e locators | 182 lines |
| 4 (FRY-81) | Gardening: convert the common stylesheets to Siso's Tailwind theme | `common/sheets.css`, `place.css` and `brand.css` (23 classes) style the answer sheets, the workplace dot and the brand marks for every slice. There are two sheet systems (`sheet*` here, `assist-sheet*` in `assistant.css`). 17 e2e locators | 201 lines |
| 5 (FRY-82) | Gardening: convert desktop-month.css to Siso's Tailwind theme | Desktop Mês: 33 classes in `features/agenda/desktop-month.css`. `:35` works around `.eyebrow` in `styles.css`. 10 e2e locators | 263 lines |
| 6 (FRY-83) | Gardening: convert appointment.css to Siso's Tailwind theme | Agendar and Editar: 38 classes in `features/appointment/appointment.css`. `:99` pads 15.5 px. 30 e2e locators. Field and button classes shared with `styles.css` are a candidate `Field` component | 375 lines |
| 7 (FRY-84) | Gardening: convert assistant.css to Siso's Tailwind theme | The assistant bar, sheet and panel: 69 classes in `features/agenda/assistant.css`. `:572` and `:632` pad 15.5 px. 74 e2e locators | 670 lines |
| 8 (FRY-85) | Gardening: convert agenda.css to Siso's Tailwind theme | Hoje, Semana, Consulta and the loader: 98 classes in `features/agenda/agenda.css`, the most restyled by other files. `:869` sets 15.5 px text. 125 e2e locators; may be split by screen | 917 lines |
| 9 (FRY-86) | Gardening: convert styles.css to Siso's Tailwind theme | Entrar, Acesso recusado, Primeiro uso, Ajustes, the topbar, and the shared `button` (5 modifiers), field and card classes: 61 classes used across every slice. 35 e2e locators. Needs `Button`, `Field` and `Card` components. Keeps the `:root` aliases until ticket 10 | 581 lines |
| 10 (FRY-87) | Gardening: turn on Preflight once no legacy stylesheet remains | `siso.css` leaves Preflight out, and `siso-lint.mjs` allow-lists legacy classes, while tickets 1-9 run (ADR 0025). Done when: Preflight is imported, element rules such as `p { margin: 0 }` are checked against it, the `:root` aliases and the allow-list are gone, and `use-is-desktop.ts:4` reads 768 px from one place. Blocked by FRY-78 to FRY-86 | - |
| 11 (FRY-88) | Gardening: take the colours written in TSX from Siso's theme | 26 hex colours in TSX that lint cannot see: SVG fills in `features/agenda/parts.tsx:83-100` and `common/brand.tsx`, workplace colours in `features/appointment/fields.tsx:230-232`. `#C98A00` (`parts.tsx:245`) is in no stylesheet or theme. Done when: each is a theme class (`fill-sun`) or `var(--color-…)`, or a named exception | - |
| 12 (`ui`, FRY-89) | UI: add Siso's scale to the Siso design system in Claude Design | Siso in Claude Design has no type, radius or line-height scale. `src/client/siso.css` holds the values in code (ADR 0025), and drawings still use raw px. Done when: Siso in Claude Design lists the same colours, sizes, radii, line heights, weights and breakpoint, and the design README links it | - |
