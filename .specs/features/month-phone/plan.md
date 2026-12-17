# Month view of the agenda on the phone

**Approved**: 2026-12-16 - user: "Approved. Go ahead."
**Settled mid-build:** Q8 the repo test "the day list of AD-009 is gone from the source" bans "Dia anterior" and "Próximo dia", the month's day arrows (captures 02-03): "Narrow the test (Recommended)" - it keeps banning AD-009's names and files, also bans a `/?dia=` address, and no longer bans the two labels
**Review:** sent at 72eaed3
**Fix pass:** done - "‹ Dezembro" and the day's rows take capture 02's sizes (15 px, 18 px chevron, 28 px high; rows 60 px, `10px 16px`), so seven rows fit above the assistant bar; the AD-009 repo test bans "Consultas do dia" again, as Q8 asked
**Break the plan:** not owed - no third-party write and no `Landing` door: the server is unchanged and nothing is persisted

## Problem

The pilot dentist plans her weeks on her phone, but the agenda shows one week at most. To see how
full the coming weeks are, or to find a free day for a patient, she steps through the weeks one by
one, reading every patient's name on the way. Evidence: her idea "ajustar a grade para semanal e
mensal" ([FRY-55](https://linear.app/obogoni/issue/FRY-55)), and the ticket's "the pilot dentist
only uses Fairy on her phone". The source gives no count of how often she does it.

When this ships, she taps "Mês" on her phone and sees at a glance which days of a month are free,
light or full, with no patient names on screen. She taps a day to see its appointments, or to book
on it when it is free.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A day shown free (dashed "Livre" cell, "Dia livre") while the month or the day is loading or its read failed | the month and the day draw from a read only once `stateOf` is `ready`; before that they show `AgendaWaiting` (Carregando, Falha ao carregar) | 7, 18 |
| A patient's name, phone or any patient data in the month grid or in an address (D4) | the month rule returns dates and counts only, no appointment; the month and day addresses carry a month or a date only | 3, 11 |
| Shade as the only cue for how busy a day is | each busy cell shows its count and an accessible name with it; the legend sits under the grid | 3, 5 |
| The desktop showing "Mês" or a month before FRY-69 | the desktop header is untouched, and `Agenda` sends a month or day address to the week from 768 px | 9, 17 |

## External behavior

None - no third party is touched: the month reads Fairy's own `GET /appointments`, unchanged.

## Shape

It reuses the agenda's page, header, tabs, waiting and failure screens, row look, "Dia livre" card,
"Próxima" line, the assistant bar and `GET /appointments`, adding two phone views beside Hoje and
Semana. The rules that change what the dentist sees - the grid's weeks, each day's count and
shade, the day's rows, the free-day sentence, the "Próxima" choice and every address - run as pure
functions in `src/client/features/agenda/rules.ts`, which the unit tests reach (STATE.md, Testing).

1. The dentist taps "Mês" -> `AgendaPage` (exists) reads `/mes?de=AAAA-MM` or `/mes/dia?dia=AAAA-MM-DD` into a target
2. `Agenda` (exists) - from 768 px sends a month or day address to `/semana?de=`; under 768 px hands the target to `PhoneAgenda` (exists)
3. `use-agenda` (exists) - the month reads `GET /appointments?from=<1st>&to=<last day>`; the day reads `from=<day>&to=<day + 40>`
4. `GET /appointments` (exists) - unchanged: at most 42 days, cancelled ones left out
5. `rules.ts` (exists) - builds the month's weeks with each day's count, shade and today mark; the day's rows; the free day's sentence and its "Próxima"
6. out: the month (capture 01), the day (capture 02) or the free day (capture 03); a row opens `Consulta` (exists) with its way back to the day; "Agendar consulta" opens `BookingForm` (exists) on that day

```mermaid
sequenceDiagram
    participant D as Dentist
    participant P as AgendaPage / Agenda
    participant A as PhoneAgenda
    participant U as use-agenda
    participant S as GET /appointments
    participant R as rules.ts
    participant B as Consulta / BookingForm
    D->>P: 1. taps "Mês" or a day (/mes, /mes/dia)
    P->>P: 2. 768 px or wider: to /semana?de=
    P->>A: 2. phone: month or day target
    A->>U: 3. month or day
    U->>S: 3. from, to (month, or day + 40)
    S-->>U: 4. appointments, not cancelled
    U->>R: 5. appointments, today
    R-->>D: 6. month grid, day rows, or Dia livre with Próxima
    D->>B: 6. a row (back to the day), or "Agendar consulta" (that day)
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none - "Mês" is a view, not a term the server or a rule branches on |
| stored data | nothing to migrate - nothing is stored |
| readers | none - no new data |
| shared code | `Target` (`use-agenda.ts`) gains a month and a day view - callers (`grep -rn "Target" src/client`): `agenda-page.tsx` (`AgendaPage`, `Agenda`, `backdropOf`), `phone.tsx` (`PhoneWaiting`, `PhoneView`), `desktop.tsx` (`mondayOf`, `DesktopWaiting`, `DesktopPage`): the phone ones get criteria 1, 11; the desktop never sees them (criteria 9, 17); `backdropOf` keeps "Hoje" for any origin but the week |
| shared code | `ViewSwitch` (`parts.tsx`) gains "Mês" - callers: `phone.tsx` `Shell` (Hoje, Semana): criterion 1 |
| shared code | `FreeDay` (`parts.tsx`) takes the day it describes - callers: `phone.tsx` `Hoje`, `desktop.tsx` `DesktopPage`: both keep "Nenhuma consulta hoje, em nenhum local." (criterion 13) and a booking that starts on today (criterion 19) |
| shared code | `Consulta` (`parts.tsx`) back link - callers: `phone.tsx` `ConsultaOfDay`, `desktop.tsx`: today's rule (AD-042) unless opened from the month's day (criterion 16) |
| shared code | `BookingForm` (`booking-page.tsx`) first day - callers: the `/agendar` route only: today unless the opener names a day (criterion 19) |
| shared code | `PhoneAgenda` shows the assistant bar on Hoje and Semana only - now also on the month and the day (criterion 10) |

```mermaid
erDiagram
    Tenant ||--o{ Workplace : "has"
    Tenant ||--o{ Appointment : "books"
    Workplace ||--o{ Appointment : "hosts"
```

New: nothing - read only.

```mermaid
stateDiagram-v2
    [*] --> Carregando : "Mês" or a month address
    Carregando --> Mes : read ok
    Carregando --> Falha : read failed
    Falha --> Carregando : "Tentar de novo"
    Mes --> Carregando : "Mês anterior" / "Próximo mês"
    Mes --> Dia : a day with appointments
    Mes --> DiaLivre : a free day
    Dia --> Consulta : a row
    Consulta --> Dia : "‹ Sexta, 18"
    Dia --> Mes : "‹ Dezembro"
    DiaLivre --> Mes : "‹ Dezembro"
    DiaLivre --> NovaConsulta : "Agendar consulta" (that day)
    Dia --> Carregando : "Dia anterior" / "Próximo dia"
    DiaLivre --> Carregando : "Dia anterior" / "Próximo dia"
```

## Surface

None - nothing consumed outside: the server is unchanged, and the new addresses are the app's own
(`/mes?de=AAAA-MM`, `/mes/dia?dia=AAAA-MM-DD`), carrying a month or a date only.

## Landing

None - nothing is persisted and no contract changes; the two addresses can be redirected later at
no cost.

- Nothing else in this change is hard to reverse

## Criteria

All criteria hold under 768 px unless they say otherwise. Sample data in the captures (names,
counts) is not transcribed: the tests build their own.

### S1: the month on the phone (P1)

The dentist opens "Mês" and sees which days of a month are free, light or full.

**Acceptance Criteria**

1. WHEN the dentist taps "Mês" in the "Hoje / Semana / Mês" tabs on Hoje or Semana THEN the system SHALL open `/mes` on the current month in the tenant's zone, with "Mês" selected, as in `.specs/features/month-phone/captures/01-mes.png` (`.specs/features/month-phone/captures/mes.dc.html`); "Hoje" SHALL still open `/` and "Semana" `/semana`
2. The system SHALL lay the month out in weeks from "Seg" to "Dom", showing only the month's own days and leaving the cells before the 1st and after the last day empty
   - December 2026 → the 1st under "Ter", 5 rows; February 2027 (starts on a Monday, 28 days) → 4 rows; August 2026 (starts on a Saturday, 31 days) → 6 rows
3. The system SHALL show on each day its number of appointments that are not cancelled, scheduled and missed alike, and shade it: 0 → the dashed "Livre" outline and no number; 1–2 → `#ECE6FF`; 3–4 → `#B9A8FF`; 5 or more → `#4B36B8` with white text; the grid SHALL hold no patient name
   - 0 → Livre; 2 → 1–2; 3 → 3–4; 4 → 3–4; 5 → 5 ou mais; 1 scheduled, 1 missed and 3 cancelled → 2, 1–2
4. The system SHALL outline today, and only today, in `#FFC94A`; a month without today outlines no day
5. The system SHALL show under the grid the legend "Livre", "1–2", "3–4", "5 ou mais" and the line "Quanto mais escuro, mais cheio o dia. Toque num dia para abrir a agenda dele.", and give each day the accessible name of the capture's source: "Sex 18, 7 consultas", "Qua 23, livre", "Ter 29, 1 consulta", and ", hoje" after today's ("Seg 14, 5 consultas, hoje")
6. WHEN the dentist taps "Mês anterior" or "Próximo mês" THEN the system SHALL open the month before or after at `/mes?de=AAAA-MM`, with the year over the month's name
   - "Próximo mês" on December 2026 → `/mes?de=2027-01`, "2027" over "Janeiro"
7. WHILE the month's read is loading the system SHALL show the agenda's Carregando, and IF it fails THEN the system SHALL show Falha ao carregar with "Tentar de novo", never a grid
8. IF `de` is missing or is not a month THEN the system SHALL show the current month
   - `/mes` → current month; `/mes?de=2026-13` → current month; `/mes?de=2027-02` → February 2027
9. WHILE the window is 768 px or wider the system SHALL show no "Mês", and WHEN `/mes?de=AAAA-MM` opens there THEN the system SHALL show the week holding today when that month is the current one, else the week holding the month's 1st
   - today 2026-12-16: `/mes?de=2026-12` → `/semana` (week of 14 Dec); `/mes?de=2027-02` → week of Mon 1 Feb 2027
10. The system SHALL show the assistant bar with the round "+" at the bottom of the month and of the day, as on Hoje and Semana (captures 01–03)

### S2: a day opened from the month (P1)

The dentist taps a day and sees its appointments, or that it is free and what comes next.

**Acceptance Criteria**

11. WHEN the dentist taps a day with appointments THEN the system SHALL open `/mes/dia?dia=AAAA-MM-DD` as in `.specs/features/month-phone/captures/02-dia.png` (`.specs/features/month-phone/captures/dia.dc.html`): "‹ Dezembro" over the title "Sexta, 18", "Mês" selected, the count "7 consultas" ("1 consulta" for one), and one row per appointment in start order with its start, patient, workplace dot and name; today opened from the month shows this screen, not Hoje
12. The system SHALL grey a row that has ended and tag a missed one "Faltou", as Semana does; WHEN the dentist taps a row THEN the system SHALL open that appointment's screen
13. WHEN the dentist taps a free day THEN the system SHALL show "Dia livre" as in `.specs/features/month-phone/captures/03-dia-livre.png` (`.specs/features/month-phone/captures/dia-livre.dc.html`), with "Nenhuma consulta nesta quarta, em nenhum local." - "nesta" from segunda to sexta, "neste" for sábado and domingo - and "Agendar consulta"; Hoje's free day keeps "Nenhuma consulta hoje, em nenhum local."
    - Wed → "nesta quarta"; Sat → "neste sábado"; Sun → "neste domingo"
14. WHILE a free day is today or later the system SHALL show "Próxima: seg 28, 08:30 · Ana Souza" for the first appointment after that day within 40 days, with "amanhã" for the date when it is tomorrow; IF none is within 40 days, or the day is before today, THEN the system SHALL show no "Próxima" line
    - today 14, free 23, next on Mon 28 at 08:30 → "Próxima: seg 28, 08:30 · …"; free 14 (today), next on 15 at 08:00 → "Próxima: amanhã, 08:00 · …"; free 23, next 41 days later → no line; free 10 (past) → no line
15. WHEN the dentist taps "Dia anterior" or "Próximo dia" THEN the system SHALL open the day before or after, and WHEN she taps "‹ <month>" THEN the system SHALL open that day's month
    - "Próximo dia" on 31 Dec 2026 → "Sexta, 1" with "‹ Janeiro"; "‹ Janeiro" → `/mes?de=2027-01`
16. WHEN the appointment screen is opened from a row of the month's day THEN its back link SHALL read the day's title ("‹ Sexta, 18") and return to that day; opened from Hoje or Semana, or by its address alone, it SHALL keep AD-042's "‹ Hoje" or "‹ Semana"
17. IF `/mes/dia` has no valid `dia` THEN the system SHALL open the current month; WHILE the window is 768 px or wider, WHEN `/mes/dia?dia=AAAA-MM-DD` opens THEN the system SHALL show the week holding that day
    - `/mes/dia?dia=2026-12-40` → `/mes`; desktop `/mes/dia?dia=2027-01-06` → week of Mon 4 Jan 2027
18. WHILE the day's read is loading the system SHALL show Carregando, and IF it fails THEN Falha ao carregar with "Tentar de novo", never "Dia livre"

### S3: book on a free day (P2)

The dentist books on the free day she found without picking the day again.

**Acceptance Criteria**

19. WHEN the dentist taps "Agendar consulta" on a free day opened from the month THEN the system SHALL open Nova consulta with that day chosen (its third chip reading it, as AD-036), and "Fechar" SHALL return to that day; IF an unsaved draft is restored THEN it SHALL keep its own day; Hoje's "Agendar consulta" and the round "+" SHALL still start on today
    - free Wed 23 Dec → day chip "Qua, 23 dez" chosen; free day that is today → "Hoje" chosen; a restored draft on Fri 18 → Fri 18

## Out of scope

| Excluded | Why |
| --- | --- |
| The desktop month (captures 04–05) | FRY-69 |
| The appointment's way back to the month's day after "Editar consulta", "Faltou" or a cancel brings the dentist back | those screens rebuild the address without an origin; today's rule (AD-042) and where a cancel lands stay as they are |
| Hoje's "Próxima" format ("Seg, 28/12") | unchanged; only the month's free day follows capture 03 |
| Cancelled appointments, or a "Cancelados" link, on the month's day | not drawn; Cancelados stays on Hoje |
| Swiping between months or days | AD-019: tabs and arrows only |
| Seeding the captures' sample data into the running app | Q7: "No seed (Recommended)" |
| Any server change | the ticket: `GET /appointments` already reads up to 42 days |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Which day "Agendar consulta" on a month's free day starts on | that day | Q1 | y |
| The appointment's back link from the month's day | "‹ <day title>" back to that day | Q2 | y |
| Which week a month address opens on desktop | the week of the day shown, this week for the current month | Q3 | y |
| What the free day's "Próxima" shows | next after that day within 40 days; none on a past day | Q4 | y |
| Whether a missed appointment counts toward the shade | it counts | Q6 | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 "Agendar consulta" on a free day, which day: "That day (Recommended)" - criterion 19
- Q2 the appointment's back link from the month's day: "Back to that day (Recommended)" - criterion 16
- Q3 which week a month address opens on desktop: "Week of the day shown (Recommended)" - criteria 9, 17
- Q4 the free day's "Próxima" line: "Next after that day (Recommended)" - criterion 14
- Q5 what must never happen: "That list (Recommended)" - Must never, criteria 3, 5, 7, 9, 11, 17, 18
- Q6 does a missed appointment count: "It counts (Recommended)" - criteria 3, 12
- Q7 seed the sample data: "No seed (Recommended)" - Out of scope

## Differences from the source

None - the product matches the source

## Sources

- [FRY-63](https://linear.app/obogoni/issue/FRY-63) - binding - scope: the phone month, no patient names, a tap opens a day, the desktop shows no "Mês" and opens the week, no server change
- [month-screens README](../../../docs/design/month-screens/README.md) (2026-12-16) - binding - shade thresholds and colours, today's outline, the day and free day, loading and failure as the agenda's, empty cells outside the month
- ![01-mes](captures/01-mes.png) - binding - the month on the phone (`captures/mes.dc.html`)
- ![02-dia](captures/02-dia.png) - binding - a day with appointments opened from the month (`captures/dia.dc.html`)
- ![03-dia-livre](captures/03-dia-livre.png) - binding - a free day opened from the month (`captures/dia-livre.dc.html`)
- [Claude Design canvas](https://claude.ai/artifact/WYE6o5f3gHncEXUs3AviBW) (2026-12-16) - binding - the live source of captures 01–03; captures 04–05 belong to FRY-69
