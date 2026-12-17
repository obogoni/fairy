# Agenda

**Approved**: 2026-12-03 - user: "Approved. Implement"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

A dentist who opens `fairy.obogoni.dev` lands on a plain list of one day (AD-009): time ranges, names and places, stepped one day at a time with "‹" and "›". It does not say which appointment is happening now or which comes next, it cannot show a week, and a patient's phone is stored but shown nowhere, so calling a patient still means the notebook or the phone's contacts. The design names this as a sign of failure: "the notebook opened to see where to be next". The pilot dentist works at several places, and no screen shows one week across all of them. The app also cannot be installed to the home screen, so opening it means finding a browser tab.

Evidence: issue #8 and the design's [Agenda](../../../.design/first-version.md#agenda) section, with D2, D3, D4, D5, D9 and D10. Nothing has been measured; the app has no real users yet.

When this ships, the dentist opens Siso from the home screen and sees today: the appointment in progress or the next one first, with "Ligar" and "WhatsApp" one tap away. One tap on "Semana" shows Monday to Saturday across every workplace, each appointment naming its place. A free day says it is free; a failed load says it failed and never looks free.

## Shape

This reuses `GET /appointments` unchanged, `GET /workplaces` (names and colours), `GET /settings` (time zone), the `SignedIn` and `HasWorkplace` route guards, `Topbar`, the booking form with its sheets, `formatPhone`, `timeRange` and `src/shared/local-date.ts`; it replaces `DayPage` and adds no server code. The rules that change what the dentist sees (what counts as ended, in progress or next, which appointment takes the card, the "Mais cedo" fold, the "Próxima" line, the week's days and the Sunday rule, the week label, the call and WhatsApp addresses) run in pure functions of `(appointments, now in the tenant's zone)` in `AgendaRules`, reached by Vitest unit tests; the range read and isolation stay in `AppointmentService`, reached by integration tests on real Postgres; the screens are reached by Playwright at both widths with the browser clock pinned.

1. `/`, `/semana?de=AAAA-MM-DD` or `/consulta/<id>?dia=AAAA-MM-DD` -> `AgendaPages` (new) - picks the view from the path and the window width: under 768 px one view per path; from 768 px one page with today on the left and the week on the right
2. `AgendaPages` (new) -> `GET /settings` and `GET /workplaces` (exist) - the tenant's `timeZone` gives "today" and "now"; workplaces give each name and colour
3. `AgendaPages` (new) -> `GET /appointments?from&to` -> `AppointmentController` (exists) -> `AppointmentService` (exists) -> `TenantDb.withTenant` (exists) - Hoje reads yesterday to today plus 40 days (42 days); Semana reads Monday to Sunday of the shown week; the appointment screen reads its `dia`
4. `AgendaRules` (new) - from the rows and "now", decides ended, in progress and next, the card, "Depois", "Mais cedo", "Próxima", the week's days and what is greyed
5. out: the view; a failed or unanswered read shows the failure screen and discards what was on screen; "Ligar" and "WhatsApp" leave Fairy through `tel:` and `https://wa.me/` addresses built by `AgendaRules`
6. `AgendaPages` (new) refreshes: every read is repeated when the page becomes visible again and when a view opens; "now" is re-read every 30 seconds without a request
7. `index.html` (exists) links `AppManifest` (door 1) and paints the launch screen until the app script replaces it

```mermaid
sequenceDiagram
    participant B as AgendaPages (browser)
    participant R as AgendaRules
    participant A as AppointmentController / AppointmentService
    participant T as TenantDb.withTenant
    participant M as index.html + AppManifest
    M-->>B: 7. launch screen, manifest link
    Note over B: 1. path and width pick the view
    B->>A: 2. GET /settings, GET /workplaces
    B->>A: 3. GET /appointments?from&to
    A->>T: 3. tenant set, rows by local_date
    A-->>B: 3. 200 appointments
    B->>R: 4. rows + now in the tenant's zone
    R-->>B: 4. card, Depois, Mais cedo, Próxima, week days
    alt read failed or no answer in 15 s
        B-->>B: 5. failure screen, nothing stale
    else
        B-->>B: 5. view, tel: and wa.me links
    end
    Note over B: 6. visible again -> repeat 3; every 30 s -> repeat 4
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | The start page `/` meant the day list (AD-009); it now means Hoje, and `?dia=` on `/` is ignored. `DayPage`, `DayView`, `dayHref` and the day list's styles are removed. `BookingPage` drew `DayView` behind its desktop dialog; it now draws the agenda page, as the Appointment captures always showed. |
| booking | A saved booking and "Ver na agenda" went to `/?dia=<date>`; they now go to `/` for today and `/semana?de=<date>` otherwise (AD-016). "+ Agendar" passed the day the list showed; it now always opens with "Hoje" selected. "Fechar" returns to the path it came from. |
| header | `Topbar` gains the "Hoje \| Semana" switch and the week navigation on the desktop. It still has no "Cancelados" (AD-010, AD-013). |
| loading | The agenda views use the tooth loader and "Carregando sua agenda..."; `LoadState` and the other pages keep "Carregando…". |
| stored data | Nothing: no table, column or migration. |
| readers | Appointment's criteria 1 to 6 (the day list) are replaced by this plan's S1, S2 and S6, and their e2e tests in `tests/e2e/appointment.spec.ts` and `tests/e2e/support.ts` move to Hoje and Semana (criterion 43). Appointment's criteria 12, 16, 18 and 21 now land in the agenda (criteria 40 to 42). Appointment changes (#9) will add its controls to these screens: `Out of scope`. |
| docs | `framework.md` gains the `/assets/app/` files and the rule that the client refreshes on visibility and never shows a failed refresh as data. The design's Agenda status becomes "built in #8". `.specs/STATE.md` holds AD-013 to AD-020. |

```mermaid
erDiagram
    tenants ||--o{ workplaces : owns
    tenants ||--o{ appointments : owns
    workplaces ||--o{ appointments : "takes place at"
```

New: nothing - read only.

```mermaid
stateDiagram-v2
    [*] --> Loading : a view opens
    Loading --> Shown : every read answered 200
    Loading --> Failed : a read failed, or no answer in 15 s
    Shown --> Refreshing : page visible again, or the day changed
    Refreshing --> Shown : every read answered 200
    Refreshing --> Failed : a read failed, or no answer in 15 s
    Failed --> Loading : Tentar de novo
    Shown --> Shown : every 30 s, "now" is re-read
```

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `GET /assets/app/manifest.webmanifest` | nothing | the manifest of door 1, `Content-Type: application/manifest+json` | `200` | anyone |
| `GET /assets/app/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | nothing | the PNG | `200` | anyone |

`GET /appointments`, `GET /workplaces` and `GET /settings` are used as they are. Client routes added: `/semana` (with `?de=AAAA-MM-DD`) and `/consulta/<id>` (with `?dia=AAAA-MM-DD`); `/` now renders Hoje. None reuses an API path, and none carries patient data: an id and a date only (D4).

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. The installed app's identity | `/assets/app/manifest.webmanifest` = `{ "id": "/", "name": "Siso", "short_name": "Siso", "lang": "pt-BR", "display": "standalone", "start_url": "/", "scope": "/", "theme_color": "#7C5CFF", "background_color": "#F7F4FF", "icons": [{ "src": "/assets/app/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" }, { "src": "/assets/app/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" }, { "src": "/assets/app/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }] }`; `index.html` carries `<link rel="manifest" href="/assets/app/manifest.webmanifest">`, `<link rel="apple-touch-icon" href="/assets/app/apple-touch-icon.png">`, `<meta name="theme-color" content="#7C5CFF">` and `<meta name="apple-mobile-web-app-title" content="Siso">`; the files are copies of `docs/design/agenda-screens/icons/`, unhashed, so a changed icon takes a new file name (`/assets/` is cached for a year); no service worker is registered (AD-020) | The files at the root (`/manifest.webmanifest`): only `/assets/` is served as static files and cached by Cloudflare, so the root would need a new static route and cache rule; a PWA plugin with a service worker: the usual setups cache pages and API responses on the device, which D4 forbids; no `id`: the browser derives it from `start_url`, so changing the start page later would turn every installed app into a different app |

- The client routes `/semana?de=` and `/consulta/<id>?dia=` can be bookmarked, but nothing outside the app consumes them; changing them is a refactor
- Nothing else in this change is hard to reverse

## Criteria

"Now" and "today" are the clock time and date in the tenant's `timeZone`. An appointment starts at `localDate` + `localStart` and ends `durationMinutes` later. It is **ended** when its end is at or before now, **in progress** when its start is at or before now and its end is after now, and **upcoming** when its start is after now. "Phone" means a window under 768 px wide and "desktop" one of 768 px or more; the captures are 390 × 844 and 1440 × 900.

### S1: Hoje on the phone (P1)

The dentist opens the app and sees where to be now and next.

**Acceptance Criteria**

1. WHEN a signed-in dentist with a workplace opens `/` on the phone THEN the system SHALL show Hoje as in `.specs/features/agenda/captures/04-hoje.png` (`.specs/features/agenda/captures/hoje.dc.html`), without "Cancelados (1)" (AD-013): the date line of today, the title "Hoje", and the "Hoje | Semana" tabs with "Hoje" selected
   - tenant zone `America/Sao_Paulo`, browser clock 2026-12-03 01:30 UTC → "Quarta, 2 de dezembro"; at 03:30 UTC → "Quinta, 3 de dezembro"
2. The Hoje list SHALL hold the appointments dated today plus those dated yesterday that are in progress, and nothing else
   - yesterday 23:30 for 90 min, now 00:15 → listed, in progress, shown as "23:30 – 01:00"; the same at 01:00 → not listed; yesterday 22:00 for 60 min → never listed
3. WHILE one or more appointments are in progress THEN each SHALL be a purple card, in start order, with the badge "Agora", its range "HH:MM – HH:MM", the patient name, the workplace's full name, and "Ligar" and "WhatsApp"
   - 10:00 for 60 min: at 10:00 → "Agora"; at 10:59 → "Agora"; at 11:00 → ended; 10:00 and 10:30 both running → two cards, 10:00 first
4. WHILE no appointment is in progress and one of today is upcoming THEN the first upcoming one SHALL be the purple card with the badge "Próxima" in place of "Agora" (AD-014)
   - two upcoming at the same start → the first in the order of `GET /appointments` takes the card
5. The upcoming appointments of today that are not a card SHALL be listed under "Depois" in the order of `GET /appointments`, each with its start "HH:MM", the patient name, and the workplace's colour dot and full name; with none, "Depois" SHALL NOT appear
6. WHERE an appointment has a phone THEN its "Depois" row SHALL carry two icon links labelled "Ligar para <patient name>" and "Abrir WhatsApp de <patient name>"; WHERE it has none THEN the row SHALL read "<workplace> · sem telefone" with no links, and a card SHALL read "sem telefone" in place of "Ligar" and "WhatsApp"
7. WHEN the dentist uses "Ligar" or a call icon THEN the system SHALL open `tel:+55<digits>`; WHEN they use "WhatsApp" or a WhatsApp icon THEN it SHALL open the HTTPS address `wa.me/55<digits>` with no query string, in a new tab with `rel="noopener noreferrer"`
   - stored `11900000002` → `tel:+5511900000002` and `wa.me/5511900000002`; stored `1134567890` → `tel:+551134567890`
8. WHILE appointments dated today have ended and another is in progress or upcoming THEN the system SHALL fold the ended ones under the card and "Depois" in one line: "Mais cedo: 08:30 Ana Souza" for one, "Mais cedo: 3 consultas" for several, with "Ver" (AD-018)
9. WHEN the dentist uses "Ver" THEN the system SHALL list the ended appointments in place, in start order, greyed, with the rows of criterion 5 and 6, and the control SHALL read "Ocultar"; WHEN they use "Ocultar" THEN the list SHALL fold again; opening Hoje again SHALL show it folded
10. IF no appointment is dated today and none from yesterday is in progress THEN the system SHALL show `.specs/features/agenda/captures/06-dia-livre.png` (`.specs/features/agenda/captures/dia-livre.dc.html`): "Dia livre", "Nenhuma consulta hoje, em nenhum local.", "Agendar consulta", and no floating "+ Agendar"
11. WHILE Hoje shows "Dia livre" THEN it SHALL show "Próxima: **<day>, HH:MM** · <patient name>" for the first appointment dated after today within the 40 days read, where day is "amanhã" or "Qui, 10/12", and SHALL NOT show the line when there is none; under it "Agenda atualizada às HH:MM" SHALL give the time of the last successful read in the tenant's zone
    - next one tomorrow 08:00 → "Próxima: amanhã, 08:00 · Tiago Nunes"; next one on 10 December → "Próxima: Qui, 10/12, 08:00 · …"; nothing in 40 days → no line; the first one dated 41 days ahead → no line
12. IF every appointment of today has ended and none is in progress THEN the system SHALL show no purple card and no "Dia livre", and SHALL show "Sem mais consultas hoje.", the "Próxima" line and "Agenda atualizada às HH:MM" of criterion 11, and the "Mais cedo" fold (AD-017)
13. WHEN the dentist uses a patient name on a card or a row THEN the system SHALL open that appointment's screen (S3)
14. WHEN the dentist uses "+ Agendar" (floating on Hoje with appointments, and on Semana) or "Agendar consulta" THEN the system SHALL open the booking form at `/agendar` with "Hoje" selected
15. WHILE Hoje is open THEN the system SHALL re-read "now" at least every 30 seconds without a request, so a card moves from "Próxima" to "Agora" and an ended one folds without a reload; WHEN the date in the tenant's zone changes THEN it SHALL read the appointments again

### S2: Semana on the phone (P1)

One tap shows the whole week across every workplace.

**Acceptance Criteria**

16. WHEN the dentist uses "Semana" on the phone THEN the system SHALL show `/semana` as in `.specs/features/agenda/captures/05-semana.png` (`.specs/features/agenda/captures/semana.dc.html`): the title "Semana", the "Hoje | Semana" tabs with "Semana" selected, and the week that holds today, Monday first; WHEN they use "Hoje" THEN it SHALL show `/`; there SHALL be no swipe gesture (AD-019)
17. The week SHALL show one section for each day from Monday to Saturday, and one for Sunday only when Sunday has an appointment; each section SHALL be headed "Seg 30", with " · hoje" added on today
    - a week whose only appointment is on Sunday → six "Livre" days and "Dom 6" with it; Sunday empty → no Sunday section
18. The week SHALL show each appointment under the day of its `localDate`, in the order of `GET /appointments`, with its start "HH:MM", its workplace's colour dot, the patient name and the workplace's full name, from every workplace, with no filter
    - 23:30 for 90 min on Saturday → under Saturday only
19. WHERE a day from Monday to Saturday has no appointment THEN its section SHALL read "Livre" beside the day
20. WHERE an appointment is in progress THEN its row SHALL carry the badge "agora"; WHERE it has ended THEN its row SHALL be greyed
21. The line above the title SHALL give the week's Monday and Saturday as "30 nov – 5 dez", or "7 – 12 dez" when both are in one month, even when Sunday is shown
    - Monday 28 December 2026 → "28 dez – 2 jan"
22. WHEN the dentist uses "Semana anterior" or "Próxima semana" THEN the system SHALL show the week 7 days before or after at `/semana?de=<that Monday>`; opening `/semana?de=2026-12-10` directly SHALL show the week of 7 December; IF `de` is not a real date THEN it SHALL show the week that holds today
    - `?de=2026-02-30` → this week; `?de=2026-12-13` (a Sunday) → the week of 7 December
23. WHEN the dentist uses an appointment's row THEN the system SHALL open that appointment's screen (S3)

### S3: The appointment screen, to call or open WhatsApp (P1)

**Acceptance Criteria**

24. WHEN the dentist opens an appointment on the phone THEN the system SHALL show `/consulta/<id>?dia=<localDate>` as in `.specs/features/agenda/captures/08-consulta.png` (`.specs/features/agenda/captures/consulta.dc.html`), without "Mover para outro horário", "Corrigir nome, telefone ou duração", "Cancelar consulta" and "Faltou" (AD-013): the workplace's dot and full name, the patient name, and "<Weekday>, <D> <mon> · **HH:MM – HH:MM** · <N> min"
    - 30 November 2026, 11:30, 60 min → "Segunda, 30 nov · 11:30 – 12:30 · 60 min"
25. WHERE the appointment has a phone THEN the screen SHALL show it as "(11) 90000-0002", "Ligar" and "WhatsApp" with the addresses of criterion 7, and "Abre o telefone ou o WhatsApp, sem mensagem pronta."; WHERE it has none THEN it SHALL show "sem telefone" and no links
26. The back link SHALL read "Hoje" and lead to `/` when the appointment is dated today, and SHALL read "Semana" and lead to `/semana?de=<localDate>` otherwise
27. IF no appointment with that id is dated `dia` for this tenant, or `dia` is missing or not a real date THEN the system SHALL show "Consulta não encontrada." with a link "Ver agenda" to `/`
    - another tenant's appointment id → not found; a right id with a wrong `dia` → not found

### S4: Today and the week on one desktop page (P1)

**Acceptance Criteria**

28. WHEN the dentist opens `/` or `/semana` on the desktop THEN the system SHALL show one page as in `.specs/features/agenda/captures/20-desktop-semana.png` (`.specs/features/agenda/captures/desktop-semana.dc.html`), without "Cancelados" (AD-010): the header with the logo, the view switch ("Semana" alone, AD-043), the week navigation around the label of criterion 21, "+ Agendar" and Ajustes; today on the left; the week on the right
29. The left panel SHALL show today by the rules of criteria 2 to 4 and 12: the purple cards, then "Depois, hoje" with each upcoming appointment's start, patient name, and workplace dot and name, with no call icons and no "Mais cedo" fold
30. IF today has no appointment and none from yesterday is in progress THEN the left panel SHALL show `.specs/features/agenda/captures/24-desktop-dia-livre.png` (`.specs/features/agenda/captures/desktop-dia-livre.dc.html`), with the "Próxima" line and "Agenda atualizada às HH:MM" of criterion 11
31. The week SHALL show one column for each day by the rule of criterion 17, today's column highlighted and headed "Seg 30 · hoje"; each appointment SHALL be a card with its workplace's colour on the left edge, its start, the patient name and the workplace's full name, greyed once ended; an empty day from Monday to Saturday SHALL show "Livre"
32. The switch SHALL hold "Semana" alone, selected on every week, and a "Hoje" link SHALL show beside the week's arrows only when the week on screen does not hold today; WHEN the dentist uses "Hoje" THEN the page SHALL show the week that holds today at `/` (AD-043, which superseded AD-015 in FRY-67); WHEN they use "Semana anterior" or "Próxima semana" THEN the week SHALL move 7 days at `/semana?de=<that Monday>` while the left panel keeps showing today
33. WHEN the dentist uses an appointment in the week or a name in the left panel THEN the system SHALL show its screen as a side panel on the right over the dimmed page, as in `.specs/features/agenda/captures/26-desktop-consulta.png` (`.specs/features/agenda/captures/desktop-consulta.dc.html`), with the content of criteria 24 to 27 and the week of that appointment behind it; WHEN they use the back link, press Escape or click the dimmed page THEN the panel SHALL close
34. WHILE the window is between 768 px and 1440 px wide THEN the week's columns SHALL shrink to no less than 140 px each (AD-021), and past that the week SHALL scroll sideways while the header and the left panel stay in view; the page SHALL NOT scroll sideways as a whole

### S5: Loading, failure, and never a stale agenda (P1)

**Acceptance Criteria**

35. WHILE the settings, workplaces or appointments of a view are loading for the first time THEN the system SHALL show `.specs/features/agenda/captures/38-carregando.png` (`.specs/features/agenda/captures/carregando.dc.html`) on the phone and `.specs/features/agenda/captures/39-desktop-carregando.png` (`.specs/features/agenda/captures/desktop-carregando.dc.html`) on the desktop: the tooth and "Carregando sua agenda..." in a `role="status"` region, and never "Dia livre" or "Livre"
36. The loader SHALL move as in `.specs/features/agenda/captures/38-carregando.gif`, in a 1.6 second loop; WHERE the system asks for reduced motion THEN no part of it SHALL animate
37. IF a read of a view fails, or gets no answer within 15 seconds THEN the system SHALL show `.specs/features/agenda/captures/07-erro-carregar.png` (`.specs/features/agenda/captures/erro-carregar.dc.html`) on the phone and `.specs/features/agenda/captures/25-desktop-erro-carregar.png` (`.specs/features/agenda/captures/desktop-erro-carregar.dc.html`) on the desktop, in a `role="alert"` region, with no appointment, no "Dia livre" and no "Livre" on screen
    - `GET /appointments` answers 500 → failure; the request never answers → failure after 15 s; `GET /workplaces` fails while appointments load → failure; on the desktop the week read fails and today's succeeds → failure for the whole page
38. WHEN the dentist uses "Tentar de novo" THEN the system SHALL show the loader and read again, and show the view when every read answers
39. WHEN the page becomes visible again, or a view is opened again THEN the system SHALL repeat its reads, keeping what is on screen while they run; IF one of them fails THEN it SHALL replace what is on screen with the failure of criterion 37, so an agenda older than the last attempt is never shown
    - Hoje shown, the phone locked, the connection dropped, the app reopened → the failure screen, not this morning's list

### S6: Booking lands in the agenda (P1)

**Acceptance Criteria**

40. WHEN a booking saves, or the dentist uses "Ver na agenda" THEN the system SHALL show `/` when the appointment is dated today and `/semana?de=<localDate>` otherwise, with the appointment on screen (AD-016)
    - booked for today → Hoje; for tomorrow, in this week → Semana of this week; for a date in another week → that week
41. WHEN the dentist uses "Fechar" on the booking form THEN the system SHALL return to the path and query the form was opened from
42. WHEN the booking form or one of its warnings is open on the desktop THEN the page behind the dialog SHALL be the agenda page of criterion 28
43. WHEN `/` is opened with `?dia=` THEN the system SHALL show Hoje and ignore it; any path that is not a route SHALL show Hoje; the day list of AD-009, with its "Dia anterior" and "Próximo dia" controls, SHALL no longer exist

### S7: The app installs to the home screen (P1)

**Acceptance Criteria**

44. The route `GET /assets/app/manifest.webmanifest` SHALL answer `200` with `Content-Type: application/manifest+json` and exactly the members of door 1, and each icon it names SHALL answer `200` as a PNG of the stated size, so the installed icon and name are those of `.specs/features/agenda/captures/40-tela-inicial.png` (`.specs/features/agenda/captures/tela-inicial.dc.html`)
45. The icon files served SHALL be byte-for-byte those in `docs/design/agenda-screens/icons/` drawn in `.specs/features/agenda/captures/42-icone-app.png` (`.specs/features/agenda/captures/icone-app.dc.html`): the 192 px icon, the 512 px icon and the 180 px apple-touch-icon
46. The served `index.html` SHALL carry the four head tags of door 1
47. WHILE the app script has not run THEN `index.html` SHALL paint `.specs/features/agenda/captures/41-abertura.png` (`.specs/features/agenda/captures/abertura.dc.html`): the icon and "siso" centred on `#F7F4FF`; WHEN the app renders THEN that markup SHALL be gone
    - the page loaded with scripts disabled → the launch screen
48. The app SHALL register no service worker: after Hoje loads, `navigator.serviceWorker.getRegistrations()` SHALL be empty, and no file under `src/` SHALL call `serviceWorker.register`

### S8: Isolation, privacy and deploy (P1)

**Acceptance Criteria**

49. WHEN tenant A opens Hoje, Semana or `/consulta/<an id of tenant B>?dia=<its date>` THEN the system SHALL show none of tenant B's appointments, and the reads of path hop 3 SHALL return only tenant A's rows
    - A and B each have an appointment today at 10:00 → A's Hoje has one card, A's patient; B's id → "Consulta não encontrada."
50. WHILE the agenda is in use THEN no patient name or phone SHALL be in a Fairy URL, in `localStorage` or in `sessionStorage`, and the only places a phone appears outside the page's text SHALL be the `tel:` and `wa.me` addresses of criterion 7
51. The logging canary SHALL read a fake patient name and phone through the reads of path hop 3 (42 days and one week) and fail if either appears in the captured logs
52. WHEN the slice is merged THEN the deploy workflow SHALL deploy to `fairy.obogoni.dev`, and the smoke check SHALL get `200` and `"name":"Siso"` from `/assets/app/manifest.webmanifest` on `fairy.obogoni.dev`

## Out of scope

| Excluded | Why |
| --- | --- |
| "Cancelados", moving, correcting, cancelling, "Faltou" | Appointment changes (#9); hidden until then (AD-010, AD-013) |
| A swipe between Hoje and Semana | AD-019 |
| Filtering the week by workplace | the design: "no filter" |
| A month view, or jumping to a date | not in the design; the week steps 7 days at a time |
| Booking by tapping a day or "Livre" | no drawing shows it; "+ Agendar" opens with "Hoje" |
| A message prefilled in WhatsApp | the design: "open WhatsApp with no message" |
| Offline viewing, a service worker, cached responses | out of the design's scope; D4 and D10 forbid cached responses |
| Polling for changes while the page stays open | one writer; the reads repeat when the page becomes visible |
| An iOS launch image per screen size | the launch screen is painted by `index.html` itself (criterion 47) |
| The Cold start spike (#3) and the database provider | its own ticket; blocks go-live, not this slice |
| Whether "Siso" replaces Fairy as the product name | the screens README leaves it open; the app is already titled "Siso" |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Controls that belong to #9 | hidden until #9: no "Cancelados", and the appointment screen shows only the header and the phone card | user chose "Hide until #9 (Recommended)" (AD-013) | y |
| Top of Hoje when nothing is in progress | the next appointment takes the purple card with "Próxima" | user chose "Same card, \"Próxima\" badge (Recommended)" (AD-014) | y |
| "Hoje" in the desktop switch | not in the switch; a "Hoje" link beside the arrows off this week returns to it (AD-043, superseding AD-015) | user chose "Back to this week (Recommended)" (AD-015); FRY-67 replaced it | y |
| Where a saved booking lands | Hoje for today, else Semana on that week | user chose "Where the booking is (Recommended)" (AD-016) | y |
| Hoje once every appointment has ended | "Sem mais consultas hoje.", the "Próxima" line, the "Mais cedo" fold | user chose "Done line + next (Recommended)" (AD-017) | y |
| "Mais cedo" with several ended | "Mais cedo: 3 consultas"; "Ver" opens in place and becomes "Ocultar" | user chose "A count (Recommended)" (AD-018) | y |
| Swipe between Hoje and Semana | none; the tabs only | user chose "Tabs only (Recommended)" (AD-019) | y |
| The installed app | part of this slice | user chose "Include it here" (AD-020) | y |
| When an appointment counts as ended | at its end time, not its start; the design's "Past" (start has passed) is for "faltou" in #9 | capture 05 greys 08:30 and keeps the 10:00 in progress ungreyed | n |
| How far "Próxima" looks | 40 days after today, in one read of 42 days from yesterday | the read's limit is 42 days; one request serves Hoje, the card and "Próxima" | n |
| "Agenda atualizada às HH:MM" | shown on "Dia livre" and on the day-over state only | capture 06 draws it there and capture 04 does not | n |
| Refresh | on becoming visible and on opening a view; no polling; "now" re-read every 30 s | the app is reopened from the background each morning; one writer | n |
| No-answer timeout for a read | 15 seconds | the same bound as a save | n |
| A failed refresh | replaces the agenda with the failure screen | capture 07: "o Siso não mostra uma agenda antiga quando não consegue atualizar" | n |
| Settings cannot load | the failure screen without the date line, since "today" is unknown | the tenant's zone decides today (D5) | n |
| The appointment screen's address | `/consulta/<id>?dia=<localDate>`, read through the day's range | the design: "adds no endpoint"; an id and a date are not patient data | n |
| Back link on the appointment screen | by the appointment's date, not by where it was opened from | works after a reload and from a shared address | n |
| WhatsApp link | `https://wa.me/55<digits>` in a new tab; calls use `tel:+55<digits>` | the canvas source uses these addresses; phones are Brazilian (AD-011) | n |
| Desktop left panel | no call icons and no "Mais cedo" fold; ended ones are greyed in the week column | capture 20 draws neither | n |
| Desktop week | no "agora" badge on a card; today's column is highlighted | capture 20 | n |
| The left panel on another week | keeps showing today | the README: "today on the left, the week on the right" | n |
| Week label within one month | "7 – 12 dez" | capture 05 only draws a week across two months | n |
| "+ Agendar" from the agenda | opens with "Hoje" selected, from any week | the form's own default; a guessed day invites a wrong booking | n |
| Texts no capture draws | "Sem mais consultas hoje.", "Consulta não encontrada.", "Ver agenda", "Ocultar", "sem telefone" on a card | same tone as the drawn texts; "sem telefone" is drawn on a row | n |
| Widths between the captures | desktop layout from 768 px, the existing breakpoint; week columns at least 140 px, then the week scrolls sideways | user chose "140 px (Recommended)": capture 20 draws 7 columns of about 140 px at 1440 px (AD-021) | y |
| Long days and weeks | the page scrolls down; the header does not stick; the floating "+ Agendar" stays | the captures draw no sticky header | n |
| Launch screen | painted by `index.html` until the app renders | Android builds one from the manifest and iOS shows none; this gives both the drawn screen | n |
| Sign-in inside the installed app | Google's page opens inside the standalone window and returns to it | not tested on a device here; to confirm on the pilot phone before go-live | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| "Cancelados (1)" on Hoje | nothing in its place | y - AD-013 |
| "Cancelados" in the desktop header | logo, switch, week navigation, "+ Agendar" and Ajustes only | y - AD-010 |
| "Mover para outro horário", "Corrigir nome, telefone ou duração", "Cancelar consulta" and "Faltou" on the appointment screen, phone and desktop | the header and the phone card only | y - AD-013 |
| The design's "week one swipe or tap away" | one tap on "Semana"; no swipe | y - AD-019 |

## Sources

- Issue #8 and [.design/first-version.md#agenda](../../../.design/first-version.md#agenda) - binding - behaviour, contract, D2, D3, D4, D5, D9, D10
- `docs/conventions/*`, `.specs/STATE.md` AD-001 to AD-020 - binding - layout, tests at both widths, no browser storage, static files and caching
- [Agenda screens README](../../../docs/design/agenda-screens/README.md), canvas exported 2026-12-01 - binding - palette, desktop layout, installed app, the screens below
- ![Hoje](captures/04-hoje.png) - binding - Hoje on the phone (without "Cancelados (1)", AD-013)
- ![Semana](captures/05-semana.png) - binding - the week on the phone
- ![Dia livre](captures/06-dia-livre.png) - binding - an empty day, phone
- ![Falha ao carregar](captures/07-erro-carregar.png) - binding - a failed load, phone
- ![Consulta](captures/08-consulta.png) - binding - the appointment screen, phone (without the four actions, AD-013)
- ![Carregando](captures/38-carregando.png) - binding - loading, phone
- ![Carregando, animação](captures/38-carregando.gif) - binding - the loader's motion
- ![Semana desktop](captures/20-desktop-semana.png) - binding - today and the week on the desktop (without "Cancelados", AD-010)
- ![Dia livre desktop](captures/24-desktop-dia-livre.png) - binding - an empty day, desktop
- ![Falha ao carregar desktop](captures/25-desktop-erro-carregar.png) - binding - a failed load, desktop
- ![Consulta desktop](captures/26-desktop-consulta.png) - binding - the appointment side panel (without the four actions, AD-013)
- ![Carregando desktop](captures/39-desktop-carregando.png) - binding - loading, desktop
- ![Tela inicial](captures/40-tela-inicial.png) - binding - the installed icon and its name
- ![Abertura](captures/41-abertura.png) - binding - the launch screen
- ![Ícone](captures/42-icone-app.png) - binding - icon sizes and manifest values
