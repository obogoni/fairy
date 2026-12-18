verified_sha: 8d43f79f9bb03be86a69cf94307f606d798b9abb
fix_pass_sha: f6e49e0a920b6390773b0e7970b8c7b3a4e94821

# Review: FRY-81, the common sheets, place dot and assistant mark on Siso's theme

**Verdict:** the conversion does what it set out to do. Every picture matches its baseline pixel for pixel, even with Playwright's colour tolerance set to 0. Lint and typecheck pass, and the classes are gone from the allow-list. One clause of the request is not met as written: the 13 assistant-mark locators now find the mark by test id, not by role, label or text. The plan chose this but lists "Differences from the source: None". `pnpm e2e --project phone --project desktop` passes: 321 passed, 93 skipped, 0 failed.

## How it was checked

- Read the request clause by clause and the plan. The plan's `## Answers` is "none - no question was asked", so no reply was quoted.
- `pnpm build && pnpm screens`: 89 passed, 4 skipped. The 4 skips (Semana desktop, Semana carregando phone, Dia encerrado phone, Mês: a day desktop) have no baseline on that project, and that was already so before this branch.
- Strict run: a scratch config outside the repo (`/tmp/fry81-scratch/pw.config.ts`) imports the repo's config and sets `threshold: 0` on top of `maxDiffPixels: 0`, with `updateSnapshots: 'none'`. The repo's own run keeps Playwright's default per-pixel colour tolerance of 0.2, so a slightly different scrim or shadow colour could slip through it. Command: `pnpm exec playwright test -c /tmp/fry81-scratch/pw.config.ts --project screens-phone --project screens-desktop`. Result: 89 passed, 4 skipped, so every pixel of every capture is exact. This run opened the built app (the e2e server, port 3108, its own database) at 390x844 and 1440x900, scale 2, and brought it to each captured state. The two Consulta states were reached by stubbing the PATCH response in the browser (`page.route`, 500 and 409), as the spec does. Nothing in the dev database was touched.
- `git log 91abee0..HEAD -- tests/screens/__screens__`: the only baselines added are the 8 Consulta files from d4f5d1d, which comes before the conversion (7b6cc92). No baseline that existed before was changed.
- `pnpm lint` and `pnpm typecheck` pass. `legacyClasses()` now returns 293 names, and none of them matches `sheet*`, `overlay`, `tap-failure*`, `place-dot*` or `assistant-mark`.
- Cascade: the converted rules move from the `legacy` layer to `utilities`, above every legacy rule. No CSS file left in `src/client` has a selector on `.sheet`, `.overlay`, `.tap-failure`, `.place-dot` or `.assistant-mark`. The only element rule is `p { margin: 0 }`, which was there before too, and there is no Preflight. So no legacy rule that used to beat these classes now loses.
- `pnpm e2e --project phone --project desktop`: 321 passed, 93 skipped (tests that run on one width only), 0 failed.
- Read every rewritten e2e locator against the one before it. All 17 class locators are gone. The 4 sheet ones use `getByRole('paragraph')` and keep the same texts in the same order (the overlap test checks the second row's place with `/.+/`, which the old test did not check). The 13 mark ones use `getByTestId('assistant-mark')` and keep `rgb(42, 30, 92)`, `50%` and `32px`.

## Inventory of the captures

Each row was checked by the strict run (zero differing pixels at colour tolerance 0) and by looking at the baseline. Every row reads `same`.

### sobreposicao (phone 390x844, desktop 1440x900)

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Scrim, índigo 45 %, over the form (phone) or over Semana (desktop) | same | same |
| Sheet: white, top corners 32 px, from the bottom (phone); 480 px centred dialog, all corners 32, shadow 0 24 64 (desktop) | same | same |
| Handle: 40x5, border colour, centred (phone only, hidden on desktop) | same | same |
| Icon disc: 56 px, sun-soft background, warning triangle | same | same |
| Title "Esse horário já tem consulta": Fredoka 26/1.2, semibold | same | same |
| Row: lavender, radius 20, padding 14/16; "14:00 – 15:00" 15 bold, 96 px column; "Marcos Pereira" 16 bold; dot (8 px, teal) and "Consultório Jardins" 13 muted, 6 px gap | same | same |
| Text "Nada foi salvo ainda. …", 16/1.5 muted, wrapping on two lines | same | same |
| Actions: "Salvar mesmo assim" (primary), "Voltar e ajustar" (outline), 10 px gap, 4 px above | same | same |
| Spacing: 16 px between parts; padding 12/24/28 (phone), 28 (desktop) | same | same |
| What fits in the window: the whole sheet, nothing cut | same | same |

### ja-salvo

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Scrim and sheet frame, handle (phone) | same | same |
| Icon disc mint-soft, check mark | same | same |
| Title "Essa consulta já estava salva", two lines on the phone | same | same |
| Text "O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:" | same | same |
| Row "Hoje, 17:00" / "Fernanda Dias" / lilac dot "Clínica Bela Vista" | same | same |
| Actions "Ver na agenda" (primary), "Corrigir esta consulta" (outline) | same | same |
| Spacing and what fits | same | same |

### nao-confirmado

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Scrim and sheet frame, handle (phone) | same | same |
| Icon disc danger-soft, no-signal mark | same | same |
| Title "Não conseguimos confirmar o salvamento" | same | same |
| Two texts (the connection one, then "O que você digitou continua aqui. …"), 16/1.5 muted, 16 px apart | same | same |
| Actions "Tentar de novo" (dark), "Voltar ao formulário" (outline) | same | same |
| Spacing and what fits | same | same |

### sessao-expirada

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Scrim and sheet frame, handle (phone) | same | same |
| Icon disc mist, lock | same | same |
| Title "Sua sessão terminou" | same | same |
| Two texts ("Por segurança, …", "Depois de entrar …") | same | same |
| One action "Entrar com Google" (primary link) | same | same |
| Spacing and what fits | same | same |

### arquivar

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Scrim over Ajustes (the overlay at z 20) | same | same |
| Sheet frame, handle (phone), centred with 32 px padding (desktop) | same | same |
| Icon disc sun-soft, archive box | same | same |
| Title "Arquivar Odonto Centro?" | same | same |
| Text: "Há 3 consultas futuras nesse local." strong in índigo, then muted "Elas continuam …" | same | same |
| Text "Depois de arquivado, …" | same | same |
| Actions "Arquivar mesmo assim" (dark), "Manter local" (outline) | same | same |
| Place dots in the list behind (8 px, colour per place) | same | same |
| Spacing and what fits | same | same |

### consulta-nao-confirmado (500 stubbed in the browser)

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Consulta screen above: place dot "Odonto Centro", name, date, contact and action cards | same | same |
| Failure line: danger-soft, radius 20, padding 12/12/12/16, deep-red text 14/1.4, three lines on the phone | same | same |
| "Tentar de novo": white pill, radius 22, min height 44, padding 0 16, Nunito 15 bold índigo, no border | same | same |
| Alignment: text and button centred vertically, 12 px gap | same | same |

### consulta-recusado (409 stubbed in the browser)

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Consulta screen above | same | same |
| Refusal line: same box, "Esta consulta já tinha mudado. Confira como ela está agora.", no button | same | same |

### assistente-* (aberto, agendar, cancelar, colando, editar, indisponivel, lendo, limite, nada, nenhuma, pergunta, resposta, substituir, varias)

One row per thing these files touch. The rest of each picture is `assistant.css`, which this branch does not change, and it matched pixel for pixel too.

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Mark: índigo disc, 50 % radius, sun star at 56 % of its size, centred; 32 px in the thread, the bar's and banners' sizes elsewhere | same (all 14) | same (all 14) |
| Choice dots beside places (`.thread__dot`, not this branch) | same | same |

### Place dot in the agenda and other pictures (hoje, semana, mes, mes-dia, cancelados, cancelada, ajustes, consulta, faltou, desfazer-*, editar, agendar)

| Drawn | Phone | Desktop |
| --- | --- | --- |
| Dot 8 px, radius 4, colour per place, does not shrink; 10 px / radius 5 where large | same | same |
| Dot beside the name, vertically centred | same | same |

## Findings

1. **Request clause not met: the mark is found by test id, not by role, label or text.** The request says "The e2e locators that found their elements by CSS class find them by role, label or text." 13 of the 17 locators (every `.assistant-mark`) now use `getByTestId('assistant-mark')`. The plan chose this in criterion 12 ("the decorative mark by `getByTestId`") but says under `## Differences from the source`: "None - the product matches the source". So the change from the request is not recorded. Probe: `git grep -n "getByTestId('assistant-mark')" HEAD -- tests/e2e` returns 13 lines in 6 specs. The mark is `aria-hidden`, so it has no role, label or text a locator could use. Either the request accepts test ids for decorative elements (as `workplace-dot` already is) and the plan should record that as a difference from the source, or the tests should find the mark through what it stands beside. That is the human's call.

No `differs` row.

## Notes

- The repo's `pnpm screens` keeps Playwright's default per-pixel colour threshold of 0.2, so "zero differing pixels" there allows small colour shifts. The strict run at threshold 0 passed, so this branch does not depend on that tolerance.
- `siso-lint.mjs`'s `TEST_HOOKS` comment says "tests find elements by role, label or text", and that is no longer true for `assistant-mark` (nor before it for `workplace-dot`). Test ids are not classes, so lint is unaffected.
- `--radius-circle: 50%` breaks the theme's "named by their value in px" naming (siso.css header). The plan approves it in criterion 8.
- The mark's size and the dot's colour are still inline `style` (both vary by prop). That was so before, and the request does not ask to move them.
- `iconClass` + `iconToneClass` and `tapClass`/`tapTextClass` are each used twice. No class string is written a third time, and `SheetText` and `SheetActions` cover the repeated ones.
- The plan's Problem says "198 lines"; the request says 201. That is cosmetic.
- The overlap e2e test checks the second row's place with `/.+/`, which the old test did not check either. This is not weaker.
- Uncaptured states (a busy, disabled "Tentar de novo"; a phone sheet taller than the screen; Arquivar's error line) use the same properties as before. Neither the old CSS nor the new code has a disabled or hover rule of its own.
