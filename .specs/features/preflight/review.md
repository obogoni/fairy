verified_sha: c3af62573492c7668e181a57833dc004f3d2a517

# Review: FRY-87 Preflight on, the migration's scaffolding gone

Scope: every commit after 020d30d (60be327..c3af625); the worktree had nothing uncommitted.

## Verdict

Pass. What was built does what the ticket, the plan's criteria and the five quoted replies ask. No probe was needed: nothing raised a suspicion that data is lost, a layout is chosen wrongly, or a refused class gets through. Every screen baseline matches with zero differing pixels on phone and desktop.

Run at c3af625: `pnpm build` passed. `pnpm screens` gave 95 passed and 8 skipped (the skips are `desktopOnly()` states run under the phone project). `pnpm e2e` gave 438 passed and 109 skipped, against its own database `fairy_e2e_wt_gardening_fry_87_preflight`. `pnpm lint`, `pnpm typecheck` and `pnpm test:unit` passed (50 files, 488 tests). No PNG or aria YAML under `tests/screens/__screens__/` changed in the diff.

## Request and replies, sentence by sentence

| Source | Clause | Built |
| --- | --- | --- |
| Ticket | `siso.css` imports Preflight | `@import 'tailwindcss/preflight.css' layer(base);`, layers `theme, base, components, utilities` |
| Ticket | element rules such as `p { margin: 0 }` kept, dropped or moved to base | `p` and `body` margins dropped (Preflight's `*` rule does both). `:root` font, colour and background moved to `html` in base. `a` and `a:hover` moved to base, with `text-decoration: revert` to undo Preflight's `inherit` |
| Ticket | `:root` aliases and the legacy allow-list gone | `styles.css` and `legacy.css` deleted. `legacyClasses`, `TEST_HOOKS` and `LEGACY_VARIANT` removed from `siso-lint.mjs` and `.d.mts`. `no-unknown-classes` is `'error'` with no options |
| Ticket | `styles.css` deleted or base only | deleted |
| Ticket | `use-is-desktop.ts` reads 768 px from the theme | reads `--breakpoint-md` from `getComputedStyle(document.documentElement)` inside `getSnapshot` and `subscribe`. There is no `768` in the file |
| Ticket | `pnpm screens` zero differing pixels | `maxDiffPixels: 0` (`playwright.config.ts:28`); 95 passed |
| Q1 "Zero pixels" | | met, see the tables below |
| Q2 "Read the CSS variable" | | met, door 1 as written in the plan |
| Q3 "That list" (Must never) | | each row checked below |
| Q4 "Undo them all" | WebKit-only rules reverted | every rule the plan lists is reverted, and the reverts survive into the built CSS (`dist/client/assets/index-*.css`). `::-webkit-search-decoration` is the one WebKit/Blink rule left unreverted, see Notes |
| Q5 "Phone layout + repo test" | | an empty variable gives `null` from `desktopQuery`, a no-op subscribe, and `false`. `tests/repo/stylesheet.test.ts` checks `--breakpoint-md: 768px` inside `@theme static` |

## Must never

| Row | Checked |
| --- | --- |
| Any screen changes | 0 px diff on all baselines, and no PNG changed in the diff |
| Switch moves off 768 / wrong first paint | the read happens in `getSnapshot`, which runs at render, after `siso.css` has been evaluated in both dev and build. The e2e test at 767/768 covers opening, reloading and resizing, and it passes |
| Error page when the breakpoint cannot be read | there is no throw path: `getPropertyValue` returns `''`, and that gives phone |
| iPhone changes through a WebKit-only rule | reverted with `revert` in base, which falls back to the UA origin. Utilities still win because they sit in a higher layer |
| Link loses colour, underline or hover | the `a` and `a:hover` rules are in base, below utilities, as the legacy layer was before. e2e `page-look.spec.ts` passes |
| Lint stops failing on an outside class | `no-unknown-classes` has no ignore list. Tests assert that `agenda__head`, `md:row` and the others fail. `pnpm lint` passes on the repo |
| e2e or aria baseline changes | no YAML in the diff. The only e2e change is an extension of the 767/768 test, plus the new `page-look.spec.ts` |

## Screens

The plan cites no files under `captures/`; that directory does not exist. The binding pictures are the baselines in `tests/screens/__screens__/`, per `## Sources`. Each row below stands for everything that baseline draws: every text, control, icon, colour, border, alignment, row height and spacing, and what fits in the window. `pnpm screens` compares the built app with each baseline at 390x844 (phone) and 1440x900 (desktop; `mes-estreito` at 1024x768) with `maxDiffPixels: 0`, so a row is `same` only when every pixel matched.

### phone

| Baseline | Result |
| --- | --- |
| acesso-recusado-nao-confirmado | same |
| acesso-recusado | same |
| agendar | same |
| ajustes | same |
| arquivar | same |
| assistente-aberto | same |
| assistente-agendar | same |
| assistente-cancelar | same |
| assistente-colando | same |
| assistente-editar | same |
| assistente-indisponivel | same |
| assistente-lendo | same |
| assistente-limite | same |
| assistente-nada | same |
| assistente-nenhuma | same |
| assistente-pergunta | same |
| assistente-resposta | same |
| assistente-substituir | same |
| assistente-varias | same |
| cancelada | same |
| cancelados-carregando | same |
| cancelados | same |
| cancelados-vazio | same |
| carregando | same |
| consulta-nao-confirmado | same |
| consulta-recusado | same |
| consulta | same |
| desfazer-nao-confirmado | same |
| desfazer-recusado | same |
| dia-livre | same |
| editar | same |
| entrar | same |
| falha-ao-carregar | same |
| faltou | same |
| hoje | same |
| ja-salvo | same |
| mes-dia-livre | same |
| mes-dia | same |
| mes | same |
| nao-confirmado | same |
| primeiro-uso | same |
| recusado | same |
| semana | same |
| sessao-expirada | same |
| sobreposicao | same |

### desktop

| Baseline | Result |
| --- | --- |
| acesso-recusado-nao-confirmado | same |
| acesso-recusado | same |
| agendar | same |
| ajustes | same |
| arquivar | same |
| assistente-aberto | same |
| assistente-agendar | same |
| assistente-cancelar | same |
| assistente-colando | same |
| assistente-editar | same |
| assistente-indisponivel | same |
| assistente-lendo | same |
| assistente-limite | same |
| assistente-nada | same |
| assistente-nenhuma | same |
| assistente-pergunta | same |
| assistente-resposta | same |
| assistente-substituir | same |
| assistente-varias | same |
| cancelada | same |
| cancelados-carregando | same |
| cancelados | same |
| cancelados-vazio | same |
| carregando | same |
| consulta-nao-confirmado | same |
| consulta-recusado | same |
| consulta | same |
| desfazer-nao-confirmado | same |
| desfazer-recusado | same |
| dia-encerrado | same |
| dia-livre | same |
| editar | same |
| entrar | same |
| falha-ao-carregar | same |
| faltou | same |
| hoje | same |
| ja-salvo | same |
| mes-dia-faltou | same |
| mes-dia-livre | same |
| mes-estreito | same |
| mes-hoje | same |
| mes | same |
| nao-confirmado | same |
| outra-semana | same |
| primeiro-uso | same |
| recusado | same |
| semana-carregando | same |
| sessao-expirada | same |
| sobreposicao | same |

## Findings

None. No probe was run, because no suspicion in the probe categories came up. No `differs` row.

## Notes

- `::-webkit-search-decoration { -webkit-appearance: none }` (Preflight, WebKit and Blink only) is not reverted and is not in `tests/repo/stylesheet.test.ts`. The repo has no `type="search"` input, so nothing draws differently today. A future search field would differ from the browser default on iPhone.
- Preflight's Firefox-only rules (`:-moz-focusring { outline: auto }`, `:-moz-ui-invalid { box-shadow: none }`) are live. Q4 covered only WebKit, so they are out of scope, but Firefox focus rings may differ from before.
- `[hidden] { display: none !important }` is now live. No element uses the `hidden` attribute today. A future `hidden` beside a `flex` utility stays hidden, where it used to show.
- `textarea { resize: vertical }` is live. Both textareas carry `resize-none`, so there is no effect.
- Unpictured states (hover, focus, disabled) have no pixel proof. A grep for elements with a size plus padding or a border and no `box-*` found only buttons (already border-box in Chromium), links with horizontal padding only, and `md:box-border` blocks. No fourth `box-content` is needed.
- If `--breakpoint-md` were missing at the first subscribe and appeared later, the no-op subscribe would not listen. The subscribe callback is created inline, so React resubscribes on the next render and recovers then. This is only an edge case in practice.
- `.specs/STATE.md` AD-045 keeps its "No Preflight" sentence in the row text, with the status naming it as superseded by AD-061. This is consistent with how the table marks superseded clauses.
- The `use-is-desktop.test.ts` tests stub `document`, `getComputedStyle` and `matchMedia`. The real-browser side of criterion 14 (stylesheet not loaded) is covered only by these stubs, not by e2e.
