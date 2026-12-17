# Design

Siso's screens, and which drawing of each one is current. Read this before any UI work: designing, building or reviewing a screen.

## Rules

- **Phone and desktop.** Every screen is drawn for the phone at 390 × 844 and for a desktop browser at 1440 × 900, unless it only exists on one (the Android share screens).
- **Start from the current drawing.** Several screens were redrawn after the first version. The table below names the one to start from. When a drawing and the built app disagree, the running app shows what is built. Features built before [ADR 0023](../adr/0023-tlc-spec-lean-replaces-tlc-spec-driven.md) also kept pictures of it (`.specs/features/<feature>/captures/*.running.png`); later ones keep none, and their `review.md` lists each captured state as `same` or `differs`.
- **The look** is the Siso design system in Claude Design: [Siso](https://claude.ai/artifact/1YUHMZurfYhYZmyjK19PR3). Colours, type and workplace dots are also listed in [agenda-screens](agenda-screens/README.md#look). UI text is PT-BR.
- **From drawing to code.** A screen is built with Tailwind classes from Siso's theme, `src/client/siso.css`, which lists every value Siso has ([ADR 0025](../adr/0025-tailwind-with-a-siso-only-theme.md), [Styling](../conventions/layout-and-style.md#styling)). A drawing's px value maps to a class by its number: 15 px text is `text-15`, a 22 px radius `rounded-22`, a 1.35 line height `leading-135`. Spacing is 4 px per step: 18 px padding is `p-4.5`, 16 px is `p-4`. A colour maps by name: `#2a1e5c` is `indigo`. A value the theme lacks is a question for the design, not an arbitrary class. Siso in Claude Design does not carry the scale yet; until it does, `siso.css` is the list.
- **New screens** start as a `ui` ticket: mock them in Claude Design on the Siso design system, pick a direction, then add a folder here (README, PNG exports, `source/`) and a row to the table below.

## Screen index

| Area | Screens | Current drawing | Notes |
|---|---|---|---|
| Sign-in and first use | Entrar, Acesso recusado, Primeiro uso | [agenda-screens](agenda-screens/README.md) 01–03 | |
| Hoje and Semana | Hoje, Semana, desktop today and week | [assistant-screens](assistant-screens/README.md) 01, 02, 20 | Replace agenda-screens 04, 05 and 20: the assistant bar and the round "+" took the place of the floating "Agendar". The built bar has no image button ([AD-033](../../.specs/features/message-box/plan.md)) |
| Agenda states | Dia livre, Falha ao carregar, Carregando | [agenda-screens](agenda-screens/README.md) 06, 07, 07b | Drawn before the assistant bar existed |
| Appointment | Consulta, Agendar, Sobreposição, Já salvo, Não confirmado, Sessão expirada, Editar, Cancelada, Cancelados, Faltou | [agenda-screens](agenda-screens/README.md) 08–17 | The assistant's versions of Agendar, Editar and Cancelar, with its banner, are assistant-screens 08–13 |
| Settings | Ajustes, Arquivar | [agenda-screens](agenda-screens/README.md) 18–19 | |
| Assistant | Aberto, Colando, Lendo, Pergunta, Resposta, Substituir, Várias, Nenhuma, Print, Nada, Indisponível, Limite, Compartilhado | [assistant-screens](assistant-screens/README.md) 03–19 | "Anexar print" and "Print" are not built yet ([AD-033](../../.specs/features/message-box/plan.md)) |
| Installed app | Tela inicial, Abertura, Ícone | [agenda-screens](agenda-screens/README.md#installed-app) | Ready-to-use icons in `agenda-screens/icons/` |
| Mês | Mês, Dia, Dia livre, desktop month | [month-screens](month-screens/README.md) 01–05 | Built in FRY-63 |
