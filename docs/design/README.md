# Design

Siso's screens, and which drawing of each one is current. Read this before any UI work: designing, building or reviewing a screen.

## Rules

- **Phone and desktop.** Every screen is drawn for the phone at 390 × 844 and for a desktop browser at 1440 × 900, unless it only exists on one (the Android share screens).
- **Start from the current drawing.** Several screens were redrawn after the first version. The table below names the one to start from. When a drawing and the built app disagree, the running app shows what is built. Features built before [ADR 0023](../adr/0023-tlc-spec-lean-replaces-tlc-spec-driven.md) also kept pictures of it (`.specs/features/<feature>/captures/*.running.png`); later ones keep none, and their `review.md` lists each captured state as `same` or `differs`.
- **The look** is the Siso design system in Claude Design: [Siso](https://claude.ai/artifact/1YUHMZurfYhYZmyjK19PR3). Colours, type and workplace dots are also listed in [agenda-screens](agenda-screens/README.md#look). UI text is PT-BR.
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
| Mês | Month, a day opened from the month, a free day, desktop month | Being designed in FRY-64: [Claude Design canvas](https://claude.ai/artifact/WYE6o5f3gHncEXUs3AviBW) | Add a folder here once the design is final |
