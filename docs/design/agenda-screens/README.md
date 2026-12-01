# Agenda screens

The first version's screens, drawn for [#4](https://github.com/obogoni/fairy/issues/4) from the [design document](../../../.design/first-version.md#agenda). Every screen is drawn for the phone at 390 × 844 and for a desktop browser at 1440 × 900 (D10). UI text is PT-BR.

**Live canvas:** [Claude Design canvas, page "Telas do app"](https://claude.ai/artifact/3tPLBYNWH1CV7PPsgTk3qF#page-telas). It is a clickable prototype: Play on any screen follows the links between screens. The canvas is private to obogoni until shared. The PNGs below are exports of it, and `source/` holds each screen's canvas file.

## Look

- **Brand:** the screens use the working name **Siso**, picked on 2026-11-30 with the "Fada organizada" identity. Whether Siso replaces Fairy as the product name is not decided here.
- **Colours:** índigo `#2A1E5C` (text, dark actions), lilás `#7C5CFF` (primary), amarelo estrela `#FFC94A` (the "agora" marker and highlights), lavanda `#F7F4FF` (ground). Errors use `#B42318` on `#FDECEA`.
- **Type:** Fredoka for titles and the logo, Nunito for everything else.
- **Loading:** the tooth floats with a light sweep and a twinkling star, in a 1.6 s loop. With "reduce motion" on, it stands still. The text says what is loading, never "free".
- **Workplaces** always show their full name, next to a colour dot, so colour is never the only cue. The colour is not stored or chosen: the n-th workplace created takes the n-th colour of a fixed palette, archived ones included, so a colour never moves. Palette, in order: lilás `#7C5CFF`, âmbar `#C98A00`, verde-água `#138A82`, rosa `#C2417A`, azul `#2F6FD6`; the sixth starts over.

## Screens by state

Every state listed in #4 and in the design document's "Needs design" list, mapped to the screens that answer it.

| # | Phone | Desktop | State it answers | Slice |
|---|---|---|---|---|
| 01 | [Entrar](01-entrar.png) | [desktop](21-desktop-entrar.png) | sign-in, invitation only | Tenant |
| 02 | [Acesso recusado](02-recusado.png) | [desktop](22-desktop-recusado.png) | refusal, nothing created, with the next step | Tenant |
| 03 | [Primeiro uso](03-primeiro-uso.png) | [desktop](23-desktop-primeiro-uso.png) | first use: one field, no tour, lands on the week | Workplace |
| 04 | [Hoje](04-hoje.png) | [desktop](20-desktop-semana.png) | today: the one in progress first, then next; earlier ones folded; call and WhatsApp | Agenda |
| 05 | [Semana](05-semana.png) | [desktop](20-desktop-semana.png) | the week across workplaces, each appointment names its place, no filter; Monday to Saturday, and Sunday only when it has an appointment | Agenda |
| 06 | [Dia livre](06-dia-livre.png) | [desktop](24-desktop-dia-livre.png) | empty day: a successful load that says it is free, with the booking action | Agenda |
| 07 | [Falha ao carregar](07-erro-carregar.png) | [desktop](25-desktop-erro-carregar.png) | failed load: never "free", nothing stale shown | Agenda |
| 07b | [Carregando](38-carregando.png), [animação](38-carregando.gif) | [desktop](39-desktop-carregando.png) | loading the agenda: the tooth floats and its star twinkles; still when the system asks for reduced motion | Agenda |
| 08 | [Consulta](08-consulta.png) | [desktop](26-desktop-consulta.png) | tap to call or open WhatsApp with no message; entry to move, correct, cancel; "faltou" refused before the time | Agenda, Appointment changes |
| 09 | [Agendar](09-agendar.png) | [desktop](27-desktop-agendar.png) | booking in one screen; length prefilled from settings, one tap to change | Appointment |
| 10 | [Sobreposição](10-sobreposicao.png) | [desktop](29-desktop-sobreposicao.png) | overlap at any workplace, "salvar mesmo assim" | Appointment |
| 11 | [Já salvo](11-ja-salvo.png) | [desktop](30-desktop-ja-salvo.png) | the same form sent again: already saved, shows it as it is now | Appointment |
| 12 | [Não confirmado](12-nao-confirmado.png) | [desktop](31-desktop-nao-confirmado.png) | no answer to a save: never shown as saved, keeps what was typed, safe retry | Appointment |
| 13 | [Sessão expirada](13-sessao-expirada.png) | [desktop](32-desktop-sessao-expirada.png) | session expired during save: sign in, the form returns | Appointment |
| 14 | [Editar](14-editar.png) | [desktop](28-desktop-editar.png) | move and correct: the same form, same appointment, same overlap warning | Appointment changes |
| 15 | [Cancelada](15-cancelada.png) | [desktop](33-desktop-cancelada.png) | cancel frees the time, leaves the agenda, undo in the message | Appointment changes |
| 16 | [Cancelados](16-cancelados.png) | [desktop](34-desktop-cancelados.png) | "cancelados" of the day, undo after the message is gone, undo onto a taken time warns | Appointment changes |
| 17 | [Faltou](17-faltou.png) | [desktop](35-desktop-faltou.png) | "faltou" on a past appointment, says it does not replace the note in the patient record, undo | Appointment changes |
| 18 | [Ajustes](18-ajustes.png) | [desktop](36-desktop-ajustes.png) | settings: workplaces, default length, time zone, sign out of every device; no e-mail shown, since Tenant keeps only the Google subject | Workplace, Tenant |
| 19 | [Arquivar](19-arquivar.png) | [desktop](37-desktop-arquivar.png) | archive a workplace, warning with the count of future appointments | Appointment changes |

## Desktop layout

- **Today and the week** share one page: today on the left, the week on the right: Monday to Saturday, plus a Sunday column only when Sunday has an appointment. The header carries the week navigation, "Cancelados", "Agendar" and "Ajustes".
- **Forms and warnings** (booking, editing, overlap, already saved, not confirmed, expired session, archive) open as a centred dialog over the week, with the same content as the phone.
- **An appointment, "faltou" and "cancelados"** open as a side panel on the right, so the week stays in view.
- **Sign-in, first use and settings** use a centred column.

## Installed app

The app installs from the browser ("Adicionar à tela inicial") and opens without the browser bar (D10).

| Drawing | What it shows |
|---|---|
| [Tela inicial](40-tela-inicial.png) | the icon on a phone's home screen, named "Siso" by the system |
| [Abertura](41-abertura.png) | the launch screen: icon and name on lavanda `#F7F4FF`, then the loading state |
| [Ícone](42-icone-app.png) | every icon size and the manifest values |

Ready-to-use files in [`icons/`](icons/):

| File | Size | Use |
|---|---|---|
| `icon-512.png` | 512 × 512 | manifest, `purpose: any` and `maskable` |
| `icon-192.png` | 192 × 192 | manifest, `purpose: any` |
| `apple-touch-icon.png` | 180 × 180 | `<link rel="apple-touch-icon">` |
| `icon-maskable.svg` | vector | source of the three PNGs: full-bleed square, glyph inside the 80% safe zone |
| `favicon.svg` | vector | `<link rel="icon">`, rounded square |

Manifest: `name` and `short_name` "Siso", `lang` "pt-BR", `display` "standalone", `start_url` "/", `theme_color` `#7C5CFF`, `background_color` `#F7F4FF`.

## Sample data

All names, phones and the e-mail on the screens are invented (D4).
