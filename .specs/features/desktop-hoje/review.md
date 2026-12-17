verified_sha: d1b245b115d0c372bd27da1aa6975fe206140a09

# Review: FRY-67, desktop "Hoje" toggle

Verdict: **passes.** The commit after c7d6060 (d1b245b, nothing uncommitted) does what FRY-67 and the quoted answer ask. No probe confirmed a problem, and no `differs` row is counted.

How it was checked:
- I read the request and the quoted answer sentence by sentence against the diff (`topbar.tsx`, `desktop.tsx`, `rules.ts`, `styles.css`, the e2e spec, `STATE.md`, and the agenda `plan.md`).
- I drove the built app with a scratch Playwright spec in `/tmp/fry67-scratch`, outside the repo. It ran on the e2e server (port 3106, its own throwaway database `fairy_e2e_wt_fix_fry_67_desktop_hoje`), with `monday()` seed data and the clock pinned to Mon 30 Nov 2026 10:20. The data of the dev app on 5179 was not used or changed.
- I took screenshots and measured computed boxes at 1440 x 900, at 768 x 900 and on the phone at 390 x 844.
- Suites, all green at HEAD:
  - the full e2e suite: 309 passed, 81 skipped (each test is meant for one project);
  - unit tests: 215 passed;
  - typecheck, lint and format check.

## Request and answer, sentence by sentence

| Clause | Built | Result |
| --- | --- | --- |
| Drop "Hoje" from the desktop switch (Semana alone for now) | `topbar.tsx` switch holds one link, "Semana", `aria-current="page"` | same |
| "Semana \| Mês" after FRY-63 / works with "Mês" segment | switch is now `grid-auto-flow: column; grid-auto-columns: 116px`, so a second option adds a 116 px column; FRY-63's phone "Mês" tab untouched | same |
| "Hoje" button next to the week arrows, only when the week on screen isn't this week | `week.current ? null : <Link className="topbar__hoje" to="/">Hoje</Link>` after "Próxima semana"; `current = monday === weekStart(today)` | same |
| AC: on this week, header shows no "Hoje" control | `/` and `/semana?de=2026-12-02` (a Wednesday of this week): banner text `siso / Semana / 30 nov – 5 dez / Cancelados / Agendar` | same |
| AC: on another week, one click on "Hoje" brings back this week at `/` | from `/semana?de=2026-12-07` and `?de=2026-11-23`, one click → URL `/`, label "30 nov – 5 dez", first day "Seg 30 · hoje", "Hoje" gone (e2e test at agenda-desktop.spec.ts:206) | same |
| AC: phone `ViewSwitch` unchanged below 768 px | `parts.tsx` not in diff; new CSS is inside `@media (min-width: 768px)`; phone at 390 shows "Hoje \| Semana \| Mês" with Semana selected | same |
| AC: AD-015 replaced in STATE.md | AD-015 marked "superseded by AD-043"; AD-043 added | same |
| AC: AC 32 in agenda plan updated | criterion 32 (and 28, and the decisions row) rewritten | same |
| AC: e2e header test and the switch test match | both rewritten; pass | same |
| Answer: "FRY-67 first, own PR" | branch holds only FRY-67 | same |
| Answer: "On the month, 'Hoje' by the arrows shows only off the current month and brings back this month" | belongs to FRY-69, which isn't built yet; desktop `/mes` still shows the week, with no month nav. `WeekNav.current` is a generic flag that FRY-69 can reuse | not in scope (note) |

## Capture 20 (`docs/design/assistant-screens/20-desktop-semana.png`), 1440 x 900, this week, Mon 10:20

The capture is 2x. The positions below are in CSS px.

| Thing drawn | Capture | Running | Mark |
| --- | --- | --- | --- |
| Logo tooth + "siso", Fredoka | x 36–113, vertically centred in the 48 px header | x 32–~113, same | same |
| Switch pill, lavender `#ece6ff`, radius 24 | x 141, w ~247, two options | x 141, w 124, one option | differs, approved (AD-043) |
| "Hoje" option in switch, indigo text, no fill | present | absent | differs, approved (AD-043) |
| "Semana" option, white fill, bold, selected | w ~117 | w 116, h 40, white, 700, radius 20 | same |
| "‹" arrow, 44 px white circle | x ~406 | x 281, 44 x 44, white, radius 22 | position differs as a result of the narrower switch, approved (AD-043); size and look same |
| Week label "30 nov – 5 dez", Fredoka 24/600 | present | present, 24 px / 600 | same |
| "›" arrow | after the label, gap 8 | after the label, gap 8 | same |
| "Hoje" beside the arrows | not drawn | absent on this week | same |
| "Cancelados", underlined, indigo, bold 15 | x ~1113–1193 | x 1111–1191, 15 px / 700, `rgb(75,54,184)` | same |
| "+ Agendar" dark pill, h 48 | x ~1210–1343 | x 1207–1344, h 48, `rgb(42,30,92)` | same |
| Ajustes 48 px white circle | x ~1360–1407 | x 1360–1408 | same |
| Header row height / top | y 20–68, one row | y 20, h 48, one row | same |
| Assistant bar: sparkle, field, image button, "Enviar" | image button drawn | no image button | differs, approved (AD-033, earlier) |
| Left panel, week columns, cards | layout as drawn | same layout; patients, empty days and the missing "Dom 6" column come from the seed data, not from this change | same (data) |
| Page fits 1440 without sideways scroll | yes | `scrollWidth` 1440 | same |

## Off this week (`/semana?de=2026-12-07`), 1440 x 900 (not drawn)

| Thing | Running |
| --- | --- |
| Switch | "Semana" alone, still `aria-current="page"`, href = the current URL |
| Arrows + label | "‹ 7 – 12 dez ›" |
| "Hoje" | white pill, x 500, 70 x 44, radius 22, 16 px / 700, `rgb(42,30,92)`, 8 px after "›"; href `/` |
| Rest of header | unchanged, one row |

## Findings

None. No probe confirmed a problem, and every `differs` row is approved by AD-043 or AD-033.

## Notes

- At 768 px the header wraps to two rows ("+ Agendar" and Ajustes go to row 2, header h 112) both with and without "Hoje". It already wrapped before this change: by sum of widths, the old 240 px switch was wider still. Not new.
- `/cancelados?dia=2026-12-09` shows "Hoje" behind the Cancelados panel, because the header follows the panel's week. Clicking it lands on `/` and closes the panel. This is consistent with "the week on screen", but undrawn.
- Clicking "Hoje" removes the link that has focus, so keyboard focus drops to the body. This is minor a11y polish.
- The new "Hoje" pill has no capture. Its look (white pill like the arrow circles, 16/700) is the implementer's choice and isn't in AD-043's text.
- `.specs/features/agenda/captures/20-desktop-semana.running.png` (and the other desktop `.running.png` files) still show the old "Hoje | Semana" header, so the running pictures are stale.
- Phone criteria 1 and 16 in the agenda plan still say "Hoje | Semana" tabs where the phone now has "Mês". This is from FRY-63 and isn't touched here.
- On a Sunday the current week's label reads Mon–Sat ("30 nov – 5 dez") while "Hoje" stays hidden (`isThisWeek` holds Monday to Sunday, unit-tested). This is correct by the rule, and the Sunday label comes from earlier code.
- The new unit test puts `isThisWeek` out of alphabetical order in the import list. Cosmetic.
