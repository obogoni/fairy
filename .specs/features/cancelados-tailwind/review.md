verified_sha: cccd0b9634069be45b6a31d3a269f4c4e861583b

# Review: Cancelados on Siso's Tailwind theme (FRY-78)

**Verdict: does what the request and the plan ask. No finding.**

Scope: every commit after e6fdf769 (fe24807..cccd0b9); the tree was clean, so nothing uncommitted.

## How it was checked

- Ran `pnpm lint`: passes. Ran `pnpm build && pnpm screens`: 83 passed, 2 skipped, including `Cancelados`, `Cancelados vazio` and `Cancelados carregando` on screens-phone (390x844) and screens-desktop (1440x900), scale 2, `maxDiffPixels: 0`.
- Ran `pnpm e2e tests/e2e/changes-cancelar.spec.ts tests/e2e/changes-arquivar.spec.ts`: 29 passed, 11 skipped. The 11 are desktop skips the tests make themselves, and every Cancelados test passes on both phone and desktop.
- Checked the order of the baselines: the `cancelados-vazio` and `cancelados-carregando` pictures were added in 377448d. 0cc64e4 changed only the spec, and the conversion is 706d8d7. `git diff 0cc64e4 HEAD -- tests/screens/__screens__` is empty, and the branch adds baselines without changing any that already existed.
- Mapped each deleted `cancelados.css` declaration to the utility that replaces it, and read the built CSS (`dist/client/assets/index-*.css`) for each. Every one matches: `border-1.5` gives `border-style:var(--tw-border-style)` (initial `solid`) with `border-width:1.5px`, `wrap-anywhere` gives `overflow-wrap:anywhere`, the `bg-mist`, `bg-white`, `text-muted`, `text-link` and `border-border` hex values are the old ones, and `gap-2.5`, `px-4.5`, `min-h-11`, `w-12` and `py-12` come to 10, 18, 44, 48 and 48 px on the 4 px spacing.
- Lint probe (scratch `/tmp/fry78-scratch/lint-probe.mjs`, the same ESLint setup `tests/repo/siso-lint.test.ts` uses, with the resolved repo config). Input and output: `cancelados__row` and `cancelados__note` give "Unknown class detected", `agenda__line` and `consulta__marker` give nothing, `border-1.5` gives nothing, and `border-2.5` gives "Unknown class detected". Criteria 7 and 9 hold.
- Searched for `cancelados__` and `cancelados.css` across the repo, leaving out node_modules, dist and .git. The only matches are in `.specs/` (the plan and the styling follow-ups), so criteria 3, 4 and 11 hold.
- Criterion 10: each of the nine new class strings appears once in `src/client`.

The captures were inventoried against the built app as the screenshot suite opens it, at each capture's size and in each captured state: rows, empty, and loading, where the cancelled read is held. It compares every pixel with `maxDiffPixels: 0`, so a row marked `same` below means no pixel of it differed. No browser stub or database copy was needed, because the suite seeds its own e2e database.

## Inventory

### cancelados-screens-phone.png (390x844, rows)

| Drawn | Result |
| --- | --- |
| "< Hoje" back link, link colour, top left | same |
| "Segunda, 30 de novembro" muted line | same |
| "Cancelados" title, Fredoka, indigo | same |
| Two white round arrow buttons, right of the head, vertically centred on it | same |
| Intro text, 15 px, muted, line height 1.5, wrapping in two lines | same |
| Row list, 10 px between rows | same |
| Row card: white, 20 px radius, padding 12/12/12/16 | same |
| Time "11:30" / "15:30", bold 16 px, muted, struck through, 48 px column | same |
| Name "Juliana Rocha" / "Beatriz Alves", bold 16 px, indigo | same |
| Place line: coloured dot, 6 px gap, 13 px muted text | same |
| "Desfazer" pill: mist fill, 22 px radius, indigo bold 15 px Nunito, 44 px tall, no border | same |
| Row height and the vertical centring of time, name and button | same |
| Note: 1.5 px solid border, 24 px radius, padding 16/18 | same |
| Note's info icon: link colour, 22 px, not shrunk | same |
| Note text: 14 px, muted, line height 1.5, three lines | same |
| Everything fits the window with nothing cut off; lavender background below | same |

### cancelados-screens-desktop.png (1440x900, rows, panel over the week)

| Drawn | Result |
| --- | --- |
| Dimmed week behind (header, assistant bar, Agora card, day columns) | same |
| Panel: "< Hoje", date line, "Cancelados" title, two arrow buttons | same |
| Intro text, two lines at panel width | same |
| Two row cards: struck time, name, dot and place, "Desfazer" pill | same |
| Row spacing, padding and radius | same |
| Note: border, radius, icon and two-line muted text | same |
| Panel width and edge; nothing overflows | same |

### cancelados-vazio-screens-phone.png (390x844, empty)

| Drawn | Result |
| --- | --- |
| Back link, date line, title, arrows | same |
| Intro text | same |
| Empty line: 1.5 px dashed border, 20 px radius, 16 px padding, centred 15 px muted "Nenhuma consulta cancelada neste dia." | same |
| Gap between the empty line and the note | same |
| Note: solid border, icon, three-line text | same |
| Fits the window | same |

### cancelados-vazio-screens-desktop.png (1440x900, empty)

| Drawn | Result |
| --- | --- |
| Dimmed week behind | same |
| Panel head, intro | same |
| Dashed empty line with centred text | same |
| Note | same |
| Panel bounds | same |

### cancelados-carregando-screens-phone.png (390x844, loading)

| Drawn | Result |
| --- | --- |
| Back link, date line, title, arrows | same |
| No intro, rows or note while loading | same |
| Tooth loader centred horizontally, 48 px padding above and below (`flex justify-center py-12`) | same |
| "Carregando sua agenda..." under the tooth | same |
| Fits the window | same |

### cancelados-carregando-screens-desktop.png (1440x900, loading)

| Drawn | Result |
| --- | --- |
| Week behind loaded and dimmed, so Cancelados' loader is the only one | same |
| Panel head | same |
| Centred tooth loader with its text and padding | same |
| Panel bounds | same |

## Findings

None. No probe confirmed a problem, and every inventory row is `same`.

## Notes

- `## Answers` in the plan is "none - no question was asked", so there was no quoted reply to check. Each sentence of the request's "Done when" is met (see "How it was checked").
- Must never row 1: the screens pass at `maxDiffPixels: 0`, no existing baseline changed, and the new baselines come before the conversion. Row 2: no stylesheet or TSX file names `cancelados__`, and lint rejects one. Row 3: the rewritten locators assert the same names, places and order, with whole-element matches.
- `maxDiffPixels: 0` still uses Playwright's default per-pixel colour threshold (0.2), so a slight colour change could pass. It has no effect here: every colour maps to the same hex value as before.
- States no picture covers look the same by construction: the busy (disabled) undo button, hover and long-name wrapping. The old CSS had no disabled or hover rule for these elements, and `wrap-anywhere` compiles to the old `overflow-wrap: anywhere`.
- The utilities sit in Tailwind's `utilities` layer, and the legacy stylesheets are unlayered, so any legacy rule that matches these elements wins over a utility. Today the only global element rule that touches them is `p { margin: 0 }`, which does not conflict. A future global `button` or `ul` rule would now override Cancelados' utilities, where the old class used to beat it on specificity.
- `changes-arquivar.spec.ts:233`: `row.getByText('Odonto Centro', { exact: true })` checks that some element in the row is exactly "Odonto Centro". The old `.cancelados__place` `toHaveText` pinned the whole place line, so extra text added next to the place name, such as an archived mark, would now pass. This is a little looser, not wrong.
- `eslint --stdin` reports nothing even for `text-99`: the Tailwind rules do not run on stdin input. `pnpm lint` lints files, and the probe above shows the rules work, so this is a tooling quirk outside this change.
- `InfoMark` now takes `className` and passes it to `LineIcon`. The Faltou disclaimer, which uses it without a class, still matches its baseline.
- Only the two e2e spec files that hold Cancelados tests were run, not the whole e2e suite.
- AD-047 is recorded in `.specs/STATE.md` as the plan says.
