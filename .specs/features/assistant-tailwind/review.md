verified_sha: 2ddc9628857911c6a8f53e2cc0286252bb82de60

# FRY-84 review: assistant.css on Siso's theme

**Verdict: pass.** Nothing a probe confirmed, no `differs` row. Below are notes only.

How it was checked: I read the request, the plan's two `## Answers` replies and every criterion against the diff `9a5417c..2ddc962`. The worktree was clean. Each deleted rule of `assistant.css` was mapped to the utility that replaces it, and I ran `pnpm build`, `pnpm screens`, `pnpm exec playwright test --project phone --project desktop`, `pnpm lint` and `vitest run tests/repo/`. Every one of them passed: screens 95 passed and 8 skipped, e2e 334 passed and 98 skipped. The skips are the other project's `phoneOnly`/`desktopOnly` tests.

`.specs/features/assistant-tailwind/captures/` does not exist. The plan's `## Sources` names the baselines in `tests/screens/__screens__/` as the binding drawings, so the inventory below is taken against them. The running app was brought to each state by `tests/screens/assistant.spec.ts`, `hoje.spec.ts` and `agenda.spec.ts`, which use a stubbed `POST /assistant/turns` and the e2e seed. Nothing was stubbed by hand and no copy of the database was made. They were compared at 390x844 and 1440x900, scale 2, with `maxDiffPixels: 0`, so every pixel matched each baseline. I also looked at each baseline myself (scratch montages in `/tmp/fry84-review/`).

## Findings

None.

## Answers, clause by clause

| Reply / request clause | Built | Result |
| --- | --- | --- |
| Q1 "Keep 16 px": focused reply box keeps 16 px | `focus:border-2 focus:border-lilac`, `px-4` unchanged; e2e `assistant-look` reads `0px 16px` focused and unfocused | same |
| Q1: desktop bar keeps 12x16 px when focused | `px-4 py-3` and `focus:border-2`; e2e reads `12px 16px` focused | same |
| Q1/criterion 14: re-taken pictures differ only inside the focused field | Pixel diff of old vs new baselines (`/tmp/fry84-review/pixdiff.py`): aberto, 10190 px in CSS box (114.5,115.5)-(636.5,131.5); colando, 12680 px in (114,112.5)-(743.5,131). Both lie inside the desktop textarea (about x 96-1295, y 98-145 CSS px) and cover only its text/placeholder line | same |
| Q2 "That list": each `## Must never` row | Row 1: screens 0 px everywhere, and only the two desktop focused baselines changed. Row 2: e2e checks z-index 30/10, scrim 0.45, y 112 and cap 732/588. Row 3: e2e checks `blink`, 1.2s, delays 0/0.2/0.4s, `none` + 0.6 reduced. Row 4: rewritten locators read, see notes | held |
| Request: assistant.css deleted, legacy line gone | File deleted; `legacy.css` loads agenda.css and styles.css only | same |
| Request: a class string written a third time becomes a component | `sheetClass`, `actionClass`, `stackClass`, `strongClass`, `questionClass`, `subClass`, `linkClass`, `deskLineClass`, `pastedClass` | held, with two notes below |
| Request: screens 0 px except the snapped 15.5 px | `pnpm screens` passes; only `assistente-aberto`/`assistente-colando` desktop re-taken | same. The user's approval in the PR is still owed: no PR yet |
| Request: e2e locators by role, label or text | No `assist-*`, `thread*`, `reply*` or `desk-assist*` locator is left in `tests/` | same |
| Request: lint passes, classes gone from the allow-list | `pnpm lint` exit 0; `siso-lint.test.ts` asserts all 67 classes are unknown | same |

## Inventory: one table per capture

Every row was checked by the pixel comparison (0 differing pixels against the baseline) and by eye on the baseline.

### assistente-aberto, phone
| Drawn | Result |
| --- | --- |
| Dim at 45 % índigo over Hoje | same |
| Sheet: lavender, 28 px top radius, handle 40x5 grey | same |
| "Assistente" Fredoka 22 semibold, white round "×" 44 px | same |
| Label "O que você quer agendar, mudar ou cancelar?" 16 bold | same |
| Textarea 2 px lilac border, 20 px radius, placeholder #6e6893, 3 rows | same |
| Hint 14 px muted, line height 1.5 | same |
| "Colar mensagem" mist pill 48 px, link colour 15 bold, clipboard icon | same |
| "Enviar" disabled on border grey, 52 px, 26 radius | same |
| Note 13 px centred muted | same |
| What fits: card behind, sheet from y 420 | same |

### assistente-aberto, desktop
| Drawn | Result |
| --- | --- |
| Header row unchanged | same |
| White bar 30 px radius, shadow 0 4 16 /0.06, mark at left | same |
| Textarea focused: 2 px lilac border, lavender fill, placeholder | differs, approved (AD-056): placeholder 0.5 px right and lower; baseline re-taken |
| "Enviar" lilac though disabled (criterion 11) | same |
| Hint line 14 px muted, 64 px left padding | same |
| Agenda below | same |

### assistente-colando, phone
| Drawn | Result |
| --- | --- |
| "MENSAGEM COLADA" 12 bold, 0.06em, uppercase, muted | same |
| Textarea 5 rows with pasted text | same |
| Small hint 13 px | same |
| No "Colar mensagem", no note; "Enviar" lilac enabled | same |
| Sheet height fits content (from y 446) | same |

### assistente-colando, desktop
| Drawn | Result |
| --- | --- |
| Focused bar with pasted text, 2 px lilac border | differs, approved (AD-056): text 0.5 px right and lower; baseline re-taken |
| "Enviar" lilac | same |
| No hint line (box not empty) | same |

### assistente-lendo, phone
| Drawn | Result |
| --- | --- |
| Dentist bubble: índigo, 18/4/18/18 radius, 15 bold white, wraps | same |
| Mark + "Lendo o pedido" 16 bold link colour, centred row | same |
| Three 8 px lilac dots, 4 px gap | same |
| "Preencher sem o assistente" underlined link 15 bold, centred | same |
| Reply box 48 px, 1.5 px border, placeholder; send 48 px disabled grey | same |

### assistente-lendo, desktop
| Drawn | Result |
| --- | --- |
| Side panel 440 px, padding 20/24/24, gap 18 | same |
| Head, bubble, reading row, dots | same |
| Link and reply row at the foot | same |

### assistente-pergunta, phone
| Drawn | Result |
| --- | --- |
| Tall sheet from y 112 | same |
| Question "Em qual local?" Fredoka 20 semibold, line height 1.2, 4 px top | same |
| Three choices: white, 1.5 px border, 24 radius, 48 px, 16 bold, 10 px dot in the workplace colour | same |
| Reply row at the bottom, send enabled lilac | same |

### assistente-pergunta, desktop
| Drawn | Result |
| --- | --- |
| Panel; bubble right-aligned; question; three choices with dots | same |
| Reply row at the foot | same |

### assistente-resposta, phone
| Drawn | Result |
| --- | --- |
| Pasted message: eyebrow + white card 1.5 px mist border, 4/18/18/18 radius, max 300 px | same |
| Two questions, two dentist bubbles right-aligned | same |
| Reading row with dots, link, reply row disabled | same |

### assistente-resposta, desktop
| Drawn | Result |
| --- | --- |
| Same lines in the panel, gap 18 | same |

### assistente-varias, phone
| Drawn | Result |
| --- | --- |
| Question "Qual consulta?" + sub "Encontrei duas com esse nome." 15 px muted 1.4 | same |
| Two cards: white, 24 radius, 12x16 padding, name 16 bold, when 15, place 13 muted with an 8 px dot | same |
| "Nenhuma destas" link, 8 px above, underlined | same |
| Reply row enabled | same |

### assistente-varias, desktop
| Drawn | Result |
| --- | --- |
| Panel with the same cards, dots and link | same |

### assistente-nenhuma, phone
| Drawn | Result |
| --- | --- |
| Pasted card; question; long sub over three lines | same |
| "Procurar na agenda" link | same |
| Reply placeholder "Nome do paciente" | same |

### assistente-nenhuma, desktop
| Drawn | Result |
| --- | --- |
| Same in the panel | same |

### assistente-nada, phone
| Drawn | Result |
| --- | --- |
| Question over two lines and sub | same |
| "Fazer outro pedido" lilac 52 px; "Agendar pelo formulário" white, 1.5 px border, 8 px gap | same |
| Sheet fits content (from y 467) | same |

### assistente-nada, desktop
| Drawn | Result |
| --- | --- |
| Same in the panel, actions at the foot | same |

### assistente-indisponivel, phone
| Drawn | Result |
| --- | --- |
| Alert: #fdecea, 20 radius, 14x16 padding, danger 12 px icon 5 px down, title 16 bold danger, body 14 índigo 1.45 | same |
| "Agendar pelo formulário" índigo; "Tentar de novo" outline | same |

### assistente-indisponivel, desktop
| Drawn | Result |
| --- | --- |
| Same alert and actions in the panel | same |

### assistente-limite, phone
| Drawn | Result |
| --- | --- |
| Pasted card, the cap alert, one índigo action | same |

### assistente-limite, desktop
| Drawn | Result |
| --- | --- |
| Same in the panel | same |

### assistente-agendar / -substituir / -editar / -cancelar, phone and desktop
| Drawn | Result |
| --- | --- |
| The form after the hand-off; the desktop bar unfocused under the header; no assistant.css element in focus | same (all eight) |

### hoje, phone
| Drawn | Result |
| --- | --- |
| Phone bar: white, fixed, 28 px top radius, upward shadow | same |
| Lavender pill 52 px, 1.5 px border, mark, "Peça ao assistente" 15 bold índigo, "Escreva ou cole do WhatsApp" 12 muted, one line | same |
| "+" 52 px índigo disc, white plus | same |

### hoje, desktop
| Drawn | Result |
| --- | --- |
| Desktop bar under the header, unfocused 1.5 px border, placeholder | same |

### semana, phone
| Drawn | Result |
| --- | --- |
| Phone bar over the week, same as on Hoje | same |

## Notes

- Criterion 16: the alert's title and body are found by `getByText(..., { exact: true })` inside `assistant-alert`, not by a test id. The criterion asked for a test id on a line whose text the test checks, and the alert is named. The text is still checked, but its order (title before body) is no longer asserted.
- Criterion 17: `.thread__alert-title` `toHaveText(UNAVAILABLE)` became `getByText(UNAVAILABLE).toBeVisible()` in five places. It is close, but not the same assertion: it would pass if that text appeared anywhere in the panel.
- The card's place line (`assistant.tsx:408`, `flex items-center gap-1.5 text-13 text-muted` + `PlaceDot` + name) rewrites `PlaceLine` from `common/place.tsx` word for word instead of using it.
- The three reading dots repeat `size-2 rounded-4 bg-lilac motion-reduce:animate-none motion-reduce:opacity-60`, and only the `animate-*` differs. It is a near-third string that no lint catches.
- `sheetClass.fit` and `sheetClass.tall`, and `deskLineClass.hint` and `.error`, are whole strings that differ by one class each, as `buttonClass` in `ui.tsx` does. It follows the existing pattern.
- The PR is not opened yet, so the user's approval of the two re-taken desktop baselines (request, criterion 13) is still owed.
- Criterion 11's cursor (`disabled:cursor-default`) and the hover of "+" are checked only by e2e or by reading the code, not by pictures. The code matches the old rules.
- `semana` has no desktop baseline. It was not checked on desktop beyond `hoje`.
