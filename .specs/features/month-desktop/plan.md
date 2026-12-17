# Month view of the agenda on desktop

**Approved**: 2026-12-17 - user: "Plan approved."
**Settled mid-build:** the PR #71 judge's F1-F5, including F2 (the desktop month's days are links marked `aria-current`, where capture 04's source draws toggle buttons with `aria-pressed`): "Fix them all and resolve the comments."
**Review:** sent at 9cedacd
**Fix pass:** done - the legend under the desktop month takes the source's 16 px between items and before the help line (review: legend spacing, captures 04 and 05); the plan's `FreeDay` row now says it is unchanged
**Break the plan:** not owed - no third-party write and no `Landing` door: the server is unchanged and nothing is persisted

## Problem

On a computer, the agenda shows one week at most. A month address (`/mes?de=`) opened on the
desktop is sent to a week: FRY-63's stopgap. To see how full the coming weeks are, or to find a
free day for a patient, the dentist steps through the weeks one by one, reading every patient's
name on the way. Evidence: the pilot dentist's idea "ajustar a grade para semanal e mensal"
([FRY-55](https://linear.app/obogoni/issue/FRY-55)), and FRY-69 splitting the desktop out of
FRY-63. The source gives no count of how often she does it.

When this ships, she clicks "Mês" on the desktop and sees at a glance which days of a month are
free, light or full. She clicks a day to see its appointments in the left column, or to book on it
when it is free.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A day shown free ("livre" cell, "Dia livre", "Sem consultas") while the month is loading or its read failed | the desktop month draws the grid and the left column only once `stateOf` of the base reads and the month read is `ready`; before that it shows `AgendaWaiting` (Carregando, Falha ao carregar) | 9 |
| A patient's name, phone or any patient data in the month grid or in an address | the grid draws from `monthWeeks`, which returns dates and counts only; the addresses carry a month or a date only | 3, 7 |
| Shade as the only cue for how busy a day is | each cell shows its count ("5 consultas", "livre") and has an accessible name; the legend sits under the grid | 3, 4 |
| The phone month (FRY-63) changing | below 768 px every route keeps FRY-63's screens; the phone's month e2e tests stay as they are, except the two that asserted the desktop stopgap | 17 |

## External behavior

None - no third party is touched: the month reads Fairy's own `GET /appointments`, unchanged.

## Shape

It reuses FRY-63's month rules (`monthWeeks`, `monthAsked`, `monthSteps`, `monthTitle`, `dayView`,
`useMonthRows`), the desktop page, header, assistant bar, side panel, waiting and failure screens,
the row look, the "Faltou" tag and `GET /appointments`; the desktop month takes the week's place on
the right of the same page. The rules that change what the dentist sees - which day is chosen, each
day's count and shade, the chosen day's rows and count line, the kicker, whether "Hoje" shows, every
address and where a close or a booking returns - run as pure functions in
`src/client/features/agenda/month.ts` and `rules.ts`, which the unit tests reach (STATE.md, Testing).

1. The dentist clicks "Mês" -> `AgendaPage` (exists) reads `/mes?de=AAAA-MM` or `/mes/dia?dia=AAAA-MM-DD` into a target, as on the phone
2. `Agenda` (exists) - from 768 px hands the month or day target to `DesktopAgenda` (exists) instead of redirecting to the week
3. `use-agenda` (exists) - `useMonthRows` reads `GET /appointments?from=<1st>&to=<last day>` of the month shown
4. `GET /appointments` (exists) - unchanged: cancelled ones left out of the count
5. `month.ts` (exists) - the chosen day (the address's day; else today on the current month, else the 1st), the grid's weeks with each day's count, shade, today mark and chosen mark, and the chosen day's rows
6. out: the header with "Semana | Mês" and the month's arrows (capture 04), the left column with the chosen day's rows (capture 04) or "Dia livre" (capture 05); a row opens `Consulta` (exists) in the side panel over the month; "Agendar consulta" opens `BookingForm` (exists) on that day over the month

```mermaid
sequenceDiagram
    participant D as Dentist
    participant P as AgendaPage / Agenda
    participant K as DesktopAgenda
    participant U as use-agenda
    participant S as GET /appointments
    participant R as month.ts
    participant B as Consulta panel / BookingForm
    D->>P: 1. clicks "Mês" or a day (/mes, /mes/dia)
    P->>K: 2. 768 px or wider: month or day target
    K->>U: 3. the month shown
    U->>S: 3. from 1st, to last day
    S-->>U: 4. appointments, not cancelled
    U->>R: 5. appointments, today, chosen day
    R-->>D: 6. grid, chosen day's rows or Dia livre
    D->>B: 6. a row (panel over the month), or "Agendar consulta" (that day)
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | `/mes/dia?dia=` meant "the day opened from the month" on the phone; on the desktop it now means "the month of that day, with that day chosen". Same address, same day, two layouts |
| stored data | nothing to migrate - nothing is stored |
| readers | none - no new data |
| shared code | `Agenda` (`agenda-page.tsx`) - the desktop redirect of month and day addresses (FRY-63 criteria 9, 17) is removed, and `monthOnDesktop` (`month.ts`) with it - callers (`grep -rn "monthOnDesktop"`): `agenda-page.tsx` only; FRY-63's e2e tests "the desktop has no Mês…" and "on the desktop a day address opens its week" (`tests/e2e/agenda-mes.spec.ts:194`, `:369`) are replaced by criteria 1 and 7 |
| shared code | `Topbar` / `WeekNav` (`topbar.tsx`) - the navigation becomes a week or a month: label, arrows with their names, "Hoje" when off the current one, and which switch option is selected - callers: `desktop.tsx` (`DesktopWaiting`, `DesktopPage`), `ajustes-page.tsx` (no navigation, unchanged): criteria 1, 5, 6 |
| shared code | `DesktopPage`'s frame (`desktop.tsx`) - the header, the assistant bar, the side panel, the assistant's panel and the cancel toast move to `DesktopFrame` and `Panel` in `desktop-frame.tsx`, shared by the week and the month - callers: `DesktopPage`, `DesktopMonth`: the week keeps every e2e test in `agenda-desktop.spec.ts` and the assistant's (criterion 17) |
| shared code | `mondayOf` (`desktop.tsx`) - the month and day targets no longer fall to the week of today - callers: `DesktopWaiting`, `DesktopPage`: criterion 9 |
| shared code | `DesktopPage` panel (`desktop.tsx`) - the appointment panel opened from the month's left column draws over the month and closes to it - callers: the `/consulta/<id>` route: criterion 13; opened from the week or by its address alone it keeps today's week backdrop and close |
| shared code | `backdropOf` (`agenda-page.tsx`) - behind Nova consulta opened from the month, the month with that day chosen - callers: `AgendaBehind` (`/agendar`): criterion 14; from Hoje or the week, unchanged |
| shared code | `FreeDay` (`parts.tsx`) - unchanged: the desktop month's free day is its own `ChosenFree` in `desktop-month.tsx`, capture 05's smaller card reading "Nenhuma consulta, em nenhum local." - callers of `FreeDay` (`phone.tsx` `Hoje`, `desktop.tsx` today column, `month-view.tsx` phone day) keep their text and look (criterion 17) |

```mermaid
erDiagram
    Tenant ||--o{ Workplace : "has"
    Tenant ||--o{ Appointment : "books"
    Workplace ||--o{ Appointment : "hosts"
```

New: nothing - read only.

```mermaid
stateDiagram-v2
    [*] --> Carregando : "Mês", a month or day address
    Carregando --> Mes : read ok (today or the 1st chosen)
    Carregando --> Falha : read failed
    Falha --> Carregando : "Tentar de novo"
    Mes --> Mes : a day clicked (/mes/dia?dia=)
    Mes --> Carregando : "Mês anterior" / "Próximo mês" / "Hoje"
    Mes --> Consulta : a row of the chosen day
    Consulta --> Mes : close (×, Esc, outside), same day chosen
    Mes --> NovaConsulta : "Agendar consulta" on a free day (that day)
    NovaConsulta --> Mes : "Fechar", same day chosen
    Mes --> Semana : "Semana"
```

## Surface

None - nothing consumed outside: the server is unchanged, and the addresses are FRY-63's own
(`/mes?de=AAAA-MM`, `/mes/dia?dia=AAAA-MM-DD`), carrying a month or a date only.

## Landing

None - nothing is persisted and no contract changes; the desktop reading of the two addresses can
change later at no cost.

- Nothing else in this change is hard to reverse

## Criteria

All criteria hold from 768 px unless they say otherwise. Sample data in the captures (names, counts)
is not transcribed: the tests build their own.

### S1: the month on the desktop (P1)

The dentist clicks "Mês" and sees which days of a month are free, light or full, with a day already
chosen.

**Acceptance Criteria**

1. WHEN the dentist clicks "Mês" in the header's "Semana | Mês" switch THEN the system SHALL open `/mes` on the current month in the tenant's zone, from any week, with "Mês" selected (Q6), as in `.specs/features/month-desktop/captures/04-desktop-mes.png` (`.specs/features/month-desktop/captures/desktop-mes.dc.html`) minus AD-044's "Hoje"; on the month, "Semana" SHALL open `/semana` on the week holding today
2. The system SHALL show the month on the right in weeks from "Seg" to "Dom", each day of the month a cell with its number, leaving the cells before the 1st and after the last day empty, as FRY-63 criterion 2
   - December 2026 → the 1st under "Ter", 5 rows; February 2027 → 4 rows; August 2026 → 6 rows
3. The system SHALL show in each cell its count of appointments that are not cancelled, scheduled and missed alike - "livre", "1 consulta", "N consultas" - and shade it as FRY-63 criterion 3: 0 → dashed outline; 1–2 → `#ECE6FF`; 3–4 → `#B9A8FF`; 5 or more → `#4B36B8` with white text; the grid SHALL hold no patient name
   - 0 → "livre"; 1 → "1 consulta", 1–2; 4 → "4 consultas", 3–4; 1 scheduled, 1 missed, 3 cancelled → "2 consultas", 1–2
4. The system SHALL show under the grid the legend "Livre", "1–2", "3–4", "5 ou mais" and the line "Clique num dia para ver as consultas ao lado.", and give each cell the accessible name of capture 04's source: "Sex 18, 7 consultas", "Qua 23, livre", and ", hoje" after today's
5. The header SHALL show the month's title ("Dezembro 2026") between "Mês anterior" and "Próximo mês"; WHEN the dentist clicks one THEN the system SHALL open the month before or after at `/mes?de=AAAA-MM`
   - "Próximo mês" on December 2026 → `/mes?de=2027-01`, "Janeiro 2027"
6. WHILE the month shown is not the current one the header SHALL show "Hoje" beside the month's arrows, and WHEN the dentist clicks it THEN the system SHALL open `/mes` on the current month with today chosen; on the current month there SHALL be no "Hoje" (AD-043, AD-044)
7. WHEN the month opens with no day in its address THEN the system SHALL choose today on the current month and the 1st on any other; WHEN `/mes/dia?dia=AAAA-MM-DD` opens THEN the system SHALL show that day's month with that day chosen; IF `de` or `dia` is not a month or a day THEN the system SHALL show the current month with today chosen
   - today 2026-12-14: `/mes` → December, 14 chosen; `/mes?de=2027-02` → February, 1 Feb chosen; `/mes/dia?dia=2027-01-06` → January, 6 chosen; `/mes?de=2026-13` → December, 14 chosen; `/mes/dia?dia=2026-12-40` → December, 14 chosen
8. The system SHALL outline the chosen day in 3 px `#2A1E5C` and today, when it is not the chosen day, in 3 px `#FFC94A`, as in capture 04's source; a month without today outlines only the chosen day
9. WHILE the month's read is loading the system SHALL show the agenda's Carregando, and IF it fails THEN Falha ao carregar with "Tentar de novo", never a grid, a "livre" cell or a left column
10. The system SHALL show the assistant bar under the header on the month, as on the week (capture 04)

### S2: the chosen day in the left column (P1)

The dentist clicks a day and sees its appointments beside the month, or that it is free.

**Acceptance Criteria**

11. WHEN the dentist clicks a day with appointments THEN the system SHALL open `/mes/dia?dia=AAAA-MM-DD` and show in the left column, as in capture 04: the kicker "Dia escolhido" ("Hoje" when the day is today), the title "Sexta, 18 de dezembro", the count "7 consultas" ("1 consulta" for one), and one row per appointment in start order with its start, patient, workplace dot and name
12. The system SHALL grey a row that has ended and tag a missed one "Faltou", as the week does
13. WHEN the dentist clicks a row THEN the system SHALL open that appointment in the side panel over the dimmed month; WHEN they close it (×, Esc or a click outside) THEN the system SHALL show the month with the same day chosen; opened from the week or by its address alone, the panel SHALL keep the week behind it as today
14. WHEN the dentist clicks a free day THEN the system SHALL show in the left column, as in `.specs/features/month-desktop/captures/05-desktop-dia-livre.png` (`.specs/features/month-desktop/captures/desktop-mes.dc.html`): the kicker, the title "Quarta, 23 de dezembro", "Sem consultas", and the dashed card "Dia livre", "Nenhuma consulta, em nenhum local." and "Agendar consulta", with no "Próxima" line
15. WHEN the dentist clicks "Agendar consulta" on the month's free day THEN the system SHALL open Nova consulta with that day chosen (its third chip reading it, as AD-036) over the month, and "Fechar" SHALL return to the month with that day chosen; IF an unsaved draft is restored THEN it SHALL keep its own day
    - free Wed 23 Dec → chip "Qua, 23 dez" chosen; free day that is today → "Hoje" chosen
16. WHEN the dentist uses "+ Agendar" in the header on the month THEN the system SHALL open Nova consulta on today, as on the week, and "Fechar" SHALL return to the month as it was

### S3: the phone and the week stay as they are (P1)

**Acceptance Criteria**

17. WHILE the window is under 768 px the system SHALL show FRY-63's month, day and free day unchanged; Hoje's and the week's free day SHALL keep "Nenhuma consulta hoje, em nenhum local." and their look
18. WHEN the window is 768 px wide THEN the month SHALL show with no sideways scroll of the page, the left column and the grid each whole

## Out of scope

| Excluded | Why |
| --- | --- |
| A "Próxima" line on the desktop month's free day | capture 05 draws none |
| Swiping or keyboard arrows between months | AD-019 for gestures; the header's arrows only |
| Cancelled appointments, or "Cancelados", for the chosen day | not drawn; the header's "Cancelados" is unchanged |
| The phone month and the day opened from it | FRY-63 |
| Any server change | `GET /appointments` already reads a whole month |
| Seeding the captures' sample data into the running app | Q7: "No seed (Recommended)" |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| The header's switch and "Hoje" on the month | "Semana" and "Mês", "Hoje" beside the arrows off the current month | Q1, AD-044 | y |
| The left column before a day is clicked | today on the current month, the 1st on another | Q2 | y |
| Clicking a row of the chosen day | side panel over the month, closing back to it | Q3 | y |
| "Agendar consulta" on the month's free day | Nova consulta on that day over the month, "Fechar" back to it | Q5 | y |
| What "Mês" opens from a week that is not this week | the current month, as on the phone | Q6 | y |
| Seeding the captures' sample data into the running app | no seed | Q7 | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 FRY-67 and the "Hoje \| Semana \| Mês" switch the captures draw: "FRY-67 first, own PR (Recommended)" - "Build FRY-67 as a small separate PR now, then FRY-69 on top with \"Semana | Mês\". On the month, \"Hoje\" by the arrows shows only off the current month and brings back this month." - criteria 1, 6 / AD-044
- Q2 the left column before any day is chosen: "Today, or the 1st (Recommended)" - criterion 7
- Q3 clicking an appointment in "Dia escolhido": "Side panel over month (Recommended)" - criterion 13
- Q4 what must never happen: "That list (Recommended)" - Must never, criteria 3, 4, 7, 9, 17
- Q5 "Agendar consulta" on the month's free day: "That day, over the month (Recommended)" - criterion 15
- Q6 "Mês" from a week that is not this week: "The current month (Recommended)" - criterion 1
- Q7 seed the captures' sample data: "No seed (Recommended)" - Out of scope

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| "Hoje", "Semana" and "Mês" in the header's switch (captures 04, 05) | "Semana" and "Mês" in the switch; "Hoje" beside the month's arrows only off the current month | y - AD-044 |

## Sources

- [FRY-69](https://linear.app/obogoni/issue/FRY-69) - binding - scope: "Mês" in the desktop header next to Semana, the month in the week's place, "N consultas" cells, "Dia escolhido" on the left with a 3 px outline, "Dia livre" with "Agendar consulta", the stopgap removed
- [month-screens README](../../../docs/design/month-screens/README.md) (2026-12-16) - binding - shade thresholds and colours, today's outline, loading and failure as the agenda's, empty cells outside the month
- ![04-desktop-mes](captures/04-desktop-mes.png) - binding - the month on desktop, a busy day chosen (`captures/desktop-mes.dc.html`)
- ![05-desktop-dia-livre](captures/05-desktop-dia-livre.png) - binding - the month on desktop, a free day chosen (`captures/desktop-mes.dc.html`)
- [Claude Design canvas](https://claude.ai/artifact/WYE6o5f3gHncEXUs3AviBW) (2026-12-16) - binding - the live source of captures 04–05
- [FRY-67](https://linear.app/obogoni/issue/FRY-67) / AD-043 - binding - "Hoje" leaves the desktop switch
