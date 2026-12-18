verified_sha: 43ca372c0ac1884d5c938b12853f46c5abfdb1b7
fix_pass_sha: c72aa9bb56e6c52b57c32c9815a7894c60a47239

# Review: FRY-90, what the stylesheet conversions left behind

**Verdict:** the work does what the three done-when lines ask, except for one break of the Q2 reply. `PlaceLine` is the one place line. The screens are pixel-identical. `pnpm lint` passes and rejects `text-X hover:text-X`. The Ajustes tests assert the same names in the same order. But the new lint rule fails code that the Q2 reply ("stay silent when the string holds the same kind of class under another variant") says it must let pass, whenever the colour name has a hyphen. 8 of Siso's 21 colours have one. That is one finding.

What was run on 43ca372: `pnpm lint` passed, `pnpm typecheck` passed, `tests/repo/siso-lint.test.ts` passed 115/115, `pnpm build` + `pnpm screens` passed 93 with 8 skipped (each skip is a state drawn for one width only) and no baseline changed (`git status` clean), and the full `pnpm e2e` passed 417 with 102 skipped. No data in the running app was touched, and nothing was stubbed: no state was needed beyond what the screens and e2e fixtures already set up.

## Findings

### F1: the lint rule fails a `hover:` copy that Q2 says to let pass, when the colour has a hyphen

The Q2 reply chose "Stay silent" when the string holds the same kind of class under another variant. The docs bullet added to `layout-and-style.md` repeats that: "A copy beside the same kind of class under another variant (`text-white md:text-indigo hover:text-white`) is allowed". `prefixOf` in `siso-lint.mjs` decides "same kind" by cutting the last `-` part. So `text-lilac-light` becomes `text-lilac`, not `text`, and `text-white` and `text-lilac-light` are treated as different kinds. The colours this hits are `lilac-light`, `sun-soft`, `amber-deep`, `mint-soft`, `danger-deep`, `danger-soft` and `danger-border`. The plan's Assumptions row defines the prefix that same literal way, so the code matches the plan's wording but breaks the reply and the docs bullet. The plan's Must never row 2 says "`pnpm lint` fails on correct code" must never happen.

Probe: `/tmp/fry90-probe/probe.mjs`. It runs `uselessHovers` and ESLint with `sisoPlugin`'s `siso/no-useless-hover` on `<p className="…">`:

| Input | Returned |
| --- | --- |
| `text-white md:text-indigo hover:text-white` (the Q2 example) | `[]`, no error |
| `text-white md:text-lilac-light hover:text-white` | `["hover:text-white"]`, `siso/no-useless-hover` error |
| `text-danger-deep md:text-white hover:text-danger-deep` | `["hover:text-danger-deep"]`, error |
| `bg-sun-soft md:bg-white hover:bg-sun-soft` | `["hover:bg-sun-soft"]`, error |

## Screens

There is no `captures/` directory. The plan's `## Differences from the source` and `## Sources` make the existing baselines in `tests/screens/__screens__/` the binding source, "kept pixel for pixel". So each baseline the change draws counts as a capture. `pnpm screens` compared each one at its own size (390 × 844 and 1440 × 900, scale 2) with `maxDiffPixels: 0`, together with its aria snapshot. All of them passed and none was rewritten. The rows below are the place-line parts of those baselines. Every other row on these screens is also `same`, because the whole frame matched to the pixel.

### Sobreposição (phone 390 × 844, desktop 1440 × 900)

| Thing drawn | Result |
| --- | --- |
| Workplace dot (colour, size, left of the name) | same |
| Workplace name text, 13 px, muted colour | same |
| Gap between dot and name (6 px), vertical centring | same |
| Line under the patient name, row height and spacing | same |
| Aria: the line is a `paragraph` | same |

### Cancelados (phone, desktop panel), also the "vazio" and "carregando" states

| Thing drawn | Result |
| --- | --- |
| Workplace dot | same |
| Workplace name text, 13 px, muted | same |
| Dot-to-name gap, alignment | same |
| Row height, the name stack's spacing, the chevron and Desmarcar beside it | same |
| Aria: the line is inline text in the row (a `span`) | same |

### Mês, desktop with a chosen day (and "a day", "today chosen", "a day with a missed appointment", "a narrow desktop")

| Thing drawn | Result |
| --- | --- |
| Workplace dot in the chosen-day row | same |
| Workplace name text, 13 px, muted | same |
| Dot-to-name gap, alignment | same |
| Row height, the time column, the Faltou tag | same |
| Aria: the line is a `span` in the link | same |

## Notes

- The quoted replies hold apart from F1. Q1 "Any class": `bg-`, `underline` and text sizes fire, and the tests cover them. Q3 "That list": the Must never rows hold, apart from row 2 as F1 shows.
- `PlaceLine` keeps `p` for the sheet and `span` for the rows (`as` prop). The class string is now only in `common/place.tsx:43` (criterion 1).
- The request says "`locaisNames` finds each row's name". The helper was renamed to `expectLocaisNames` and became an assertion, not a locator. The intent holds, but the name in the done-when line no longer exists.
- `expectLocaisNames` matches each name in `rows.nth(index)`, by its position in the list. The new tests-and-ci bullet forbids "a position in the markup". This is the list's visible order, so it is arguably fine, but it reads against the bullet's wording.
- The `ajustes()` helper in `changes-arquivar.spec.ts` now waits for the first row to be visible, not the first name. That is equivalent in practice.
- A template literal whose `${…}` could hold another variant of the same kind (`` `text-white ${x} hover:text-white` `` with `x = 'md:text-indigo'`) is reported, and a test asserts that it is. This is the Q2 case, made at runtime. It is conservative, and no client code does it today. Not probed.
- The rule's Q2 premise is that a `hover:` copy matters beside `md:text-indigo`. That depends on `hover:` rules coming after `md:` rules in the CSS. Tailwind v4 normally places breakpoint variants after `hover:`, in which case the copy does nothing there too, and the silence only misses a useless copy. Not probed, and it costs nothing under the "never fail correct code" rule.
- `stringsIn` also reads object keys and every nested string under a `*Class` initialiser. better-tailwindcss reads only strings and object values. Harmless today.
- The rule reads `className`, `cx`/`clsx`/`cn` and `*Class`. It does not read every selector better-tailwindcss knows (for example `class`), which matches criterion 5.
- `docs/conventions/tests-and-ci.md` gained the AD-050 locator bullet, as the plan's "Settled mid-build" line records. AD-050 exists in `.specs/STATE.md:56`.
