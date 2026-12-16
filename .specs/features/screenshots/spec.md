# Screenshots Specification

**Approved**: 2026-12-16 - user: "approved, go ahead with the design"; the plan review's change (SHOT-30, AD-043) approved 2026-12-16 - user: "Model transcribes (Recommended)"

## Problem Statement

Patients ask for appointments on WhatsApp, and today the dentist can only write the request or paste a message's text into the assistant (FRY-42, FRY-43). Copying text out of a WhatsApp chat on a phone is fiddly and loses the one thing a shared message usually lacks, the patient's name, which sits in the chat's header. This slice lets the dentist attach a screenshot of the chat, from the phone's gallery or with Ctrl+V or a drop on the desktop. The assistant reads it like a pasted message and takes the header's contact name as the patient name, which the dentist checks before saving (D1).

## Goals

- [ ] A screenshot of a WhatsApp chat asking for a time opens the booking screen filled in, with the header's contact name as the patient name, in one turn when the chat gives the day and the time.
- [ ] The image controls hidden since Message box (AD-033) are on screen, and each one attaches a screenshot.
- [ ] ADR 0020's "What goes to Anthropic" names screenshots, in the same pull request.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Sharing a screenshot from Android's share menu | Share target (FRY-45), behind the spike FRY-40 |
| Pasting an image with "Colar mensagem" on the phone | It reads the clipboard's text; the phone attaches from the gallery |
| More than 2 screenshots in one conversation | Q2: "Up to 2 (Recommended)" |
| Enlarging the thumbnail in the conversation | Q1: "Thumbnail + label (Recommended)": the thumbnail does nothing when tapped |
| PDFs, videos, voice notes and other files | The design's slice is screenshots |
| Keeping a screenshot after a reload, a sign-out or "×" | D2: the conversation lives in the tab's memory |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | A screenshot, or text read from it, stored in Fairy's database, written to a log line or a metric attribute, or written to the server's disk | SHOT-21 |
| N2 | A screenshot kept on the dentist's device outside the tab's memory (sessionStorage, localStorage, IndexedDB, the Cache API) | SHOT-12 |
| N3 | A screenshot sent to any party but Anthropic's Messages API, or sent by URL or through the Files API | SHOT-18 |
| N4 | A photo's metadata (location, device, time taken) sent to Fairy or to Anthropic | SHOT-10 |
| N5 | A route other than `POST /assistant/turns` accepting a body over 100 kB | SHOT-16 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| `claude-haiku-5-5` takes `image` content blocks with a `base64` source of `image/jpeg` in `messages.create` | doc | Vision, "supportedModels" lists `claude-haiku-5-5`; base64 example: https://platform.claude.com/docs/en/build-with-claude/vision, read 2026-12-16 |
| An image is at most 8000×8000 px and 10 MB base64-encoded on the Claude API; a request is at most 128 MB | doc | Vision, "Request limits", read 2026-12-16 |
| On Claude 4.7 and later models an image is downscaled past 2,576 px on its long edge or 4,784 visual tokens, and costs `⌈w/28⌉ × ⌈h/28⌉` visual tokens: a 922×2048 screenshot costs about 2,442 | doc | Vision, "Resolution and token cost", read 2026-12-16 |
| `messages.create` keeps no conversation: each request carries the whole history, images included, so an earlier screenshot is sent again on later turns | doc | Vision, "Files API image example" tip on multi-turn requests, read 2026-12-16; ADR 0020 |
| The model reads a WhatsApp chat's header contact name as text and gives it as the patient name, without refusing as "identifying a person" | test | 2026-12-16, CI `assistant-eval` on PR #67 (run 49904726565) against `claude-haiku-5-5`: `header-name` proposed "Larissa Teixeira" from the header, `no-header-name` and `group-chat` asked patientName, `note-names-patient` took the note's name; 7 of 8 screenshot cases passed, the set 59/62 (95.2%). Verification chosen by the user: "so leave to the evals" (Q6) |
| An image decoded into a canvas and re-encoded with `toBlob('image/jpeg')` carries no EXIF or other metadata | doc | HTML Living Standard, "Serialising bitmaps to a file": the output is encoded from the bitmap only; https://html.spec.whatwg.org/multipage/canvas.html#serialising-bitmaps-to-a-file, read 2026-12-16 |

## Assumptions & Open Questions

None - every default was asked with the spec and answered; the replies are quoted under `## Answers`.

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 What the conversation shows for a sent screenshot: "Thumbnail + label (Recommended)" - criteria SHOT-07, Out of Scope
- Q2 How many screenshots a conversation holds: "Up to 2 (Recommended)" - criteria SHOT-09, SHOT-15, SHOT-16, Out of Scope
- Q3 Header name against a name in the dentist's note: "The note wins (Recommended)" - criterion SHOT-03
- Q4 Screenshot cases in the eval: "8 cases (Recommended)" - criterion SHOT-23
- Q5 Seven defaults (size sent, an unreadable image, the attached image's name, "Print" on a pasted message, the reply box's button at 2 prints, the log and metric fields, Ctrl+V and drop on the desktop): "Accept all seven (Recommended)" - criteria SHOT-10, SHOT-29, SHOT-11, SHOT-26, SHOT-24, SHOT-09, SHOT-21
- Q6 How the header-name behaviour is verified: first "You run a sandbox script (Recommended)", then changed to "so leave to the evals" - criteria SHOT-02, SHOT-23, through the External behavior row
- Q8 How screenshots meet AD-032's word rules (plan review R1, R2): "Model transcribes (Recommended)" - criterion SHOT-30, AD-043
- Q7 What must never happen: "That list is complete (Recommended)" - criteria SHOT-21, SHOT-12, SHOT-18, SHOT-10, SHOT-16


## User Stories

### P1: Book from a screenshot ⭐ MVP

**User Story**: As the dentist, I want to attach a screenshot of a patient's WhatsApp chat and get the booking screen filled in, so that I neither copy the text nor type the patient's name.

**Why P1**: The slice's whole promise; every other story widens it.

**Acceptance Criteria**:

1. **SHOT-01** WHEN a turn's message holds a screenshot of a chat that asks for a time THEN the turn SHALL answer `200` with the outcome a pasted message with the same text would get: a `proposal`, a `question` or `nothing`.
2. **SHOT-02** WHEN a turn's conversation holds a screenshot of a chat and gives no patient name in its text THEN the assistant SHALL propose the contact name in the chat's header as `patientName`.
3. **SHOT-03** IF the dentist's text in the conversation names the patient THEN the turn SHALL propose that name as `patientName`, whatever the screenshot's header shows.
4. **SHOT-04** IF a screenshot shows no chat, or a chat with no appointment request in it THEN the turn SHALL answer outcome `nothing`.
5. **SHOT-05** IF a screenshot shows a chat with no contact name in its header (a phone number, or a group's name) and the text names no patient THEN the turn SHALL answer outcome `question` on `patientName`.
6. **SHOT-30** WHEN a turn's conversation holds a screenshot THEN the rules of AD-032 (today's weekday named alone is asked; with two or more workplaces, a proposal keeps a place only when named) SHALL read the text the model transcribes from it beside the dentist's own text (AD-043), and that text SHALL never be logged, stored, counted or returned to the client.
7. **SHOT-06** WHEN a screenshot's chat asks to move or cancel an appointment THEN the turn SHALL search and answer as Move and cancel does for the same request in text (MC-01 to MC-15).

**Independent Test**: With "Odonto Centro" as the only workplace, attach a fake chat with "Juliana Rocha" in its header saying "Consegue quinta às 15h?" and tap "Ler print": "Nova consulta" opens for Juliana Rocha on Thursday at 15:00.

---

### P1: Attach a screenshot on the phone

**User Story**: As the dentist on my phone, I want to pick a screenshot from my gallery from the bar or the open box, so that a print is as quick to send as a typed request.

**Why P1**: The pilot dentist uses Fairy only on her phone.

**Acceptance Criteria**:

1. **SHOT-08** WHEN the dentist taps the image button on the bar of Hoje or Semana, as in `.specs/features/screenshots/captures/01-hoje.png`, or "Anexar print" in the open box, as in `.specs/features/screenshots/captures/03-aberto.png`, THEN the client SHALL open the phone's picker for images.
2. **SHOT-11** WHEN the dentist picks an image THEN the client SHALL show the sheet in `.specs/features/screenshots/captures/14-print.png`: "Assistente", "PRINT ANEXADO", a thumbnail of the image, its file name ("print-colado.png" for an image with none), "O nome no topo da conversa vira o nome do paciente. Você confere antes de salvar.", "Remover", "Quer acrescentar algo? (opcional)" over a box reading "Ex.: é para a filha dela", and "Ler print".
3. **SHOT-13** WHEN the dentist taps "Remover" THEN the client SHALL drop the image and show the open box of capture 03, keeping any text typed in the note.
4. **SHOT-14** WHEN the dentist taps "Ler print" THEN the client SHALL send one turn whose message holds the image and, when the note is not blank, the note's text.
5. **SHOT-07** WHEN a turn with a screenshot is sent THEN the conversation SHALL show, on the left as a pasted message is shown (Q1), the eyebrow "PRINT ANEXADO", a thumbnail of the image and, under it, the note when there is one; tapping the thumbnail SHALL do nothing.
6. **SHOT-24** WHEN the dentist taps "Print" beside a pasted message, as in `.specs/features/screenshots/captures/04-colando.png`, THEN the client SHALL open the picker and, once an image is picked, show the sheet of SHOT-11 with the pasted text in the note.
7. **SHOT-15** WHILE the assistant asks a question and the conversation holds fewer than 2 screenshots, the reply box SHALL show the image button of `.specs/features/screenshots/captures/07-resposta.png`, which attaches an image sent with the next reply.
8. **SHOT-09** WHILE the conversation holds 2 screenshots, the client SHALL hide the reply box's image button, and no control SHALL attach another.

**Independent Test**: On a 390×844 window, tap the bar's image button, pick a fake chat, type "é para a filha dela" and tap "Ler print": the thread shows "PRINT ANEXADO", the thumbnail and the note, and reading starts.

---

### P1: Attach a screenshot on the desktop

**User Story**: As the dentist at a desktop, I want to paste a screenshot with Ctrl+V, drop it on the bar, or pick it with the image button, so that a print from WhatsApp Web goes straight in.

**Why P1**: The desktop bar draws the button and the Ctrl+V hint; hiding them was only until this slice (AD-033).

**Acceptance Criteria**:

1. **SHOT-25** The desktop bar SHALL show the image button and the help line "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente ou um print com Ctrl+V.", as in `.specs/features/screenshots/captures/21-desktop-aberto.png`.
2. **SHOT-26** WHEN the dentist uses the image button, presses Ctrl+V with an image in the clipboard while the bar has focus, or drops an image file on the bar THEN the client SHALL show the bar of `.specs/features/screenshots/captures/32-desktop-print.png`: the image's chip with its file name ("print-colado.png" for an image pasted or dropped with none) and "×", the note box reading "O nome no topo da conversa vira o nome do paciente." and "Ler print".
3. **SHOT-27** WHEN the dentist uses the chip's "×" THEN the client SHALL drop the image and show the bar of capture 21, keeping any text typed.
4. **SHOT-28** WHEN the dentist uses "Ler print" or presses Enter in the note box THEN the client SHALL send the turn of SHOT-14 and open the conversation's side panel, showing the screenshot as SHOT-07 does.

**Independent Test**: On a 1440×900 window, copy a fake chat image, focus the bar and press Ctrl+V: the chip shows; Enter opens the panel reading the print.

---

### P1: The image stays small, private and bounded

**User Story**: As the project owner, I want a screenshot to cost little, leave no trace and widen only one route's limit, so that screenshots add no new way for data or money to leak.

**Why P1**: D2, D3 and D6 bind every slice of the assistant.

**Acceptance Criteria**:

1. **SHOT-10** WHEN the dentist attaches any image THEN the client SHALL decode it and re-encode it as JPEG with its long edge at most 2,048 px, at quality 0.85, then 0.7, then 0.5, keeping the first under 2 MB, so the bytes sent carry no metadata from the original file.
2. **SHOT-29** IF the browser cannot decode the image, or it is still 2 MB or more at quality 0.5 THEN the client SHALL attach nothing and show "Não consegui abrir essa imagem. Tente outro print."
3. **SHOT-12** The client SHALL hold a screenshot only in the tab's memory, and SHALL write none to sessionStorage, localStorage, IndexedDB or the Cache API.
4. **SHOT-17** The endpoint `POST /assistant/turns` SHALL accept, on a dentist message in the transcript or as the message, an `image` `{ mediaType: 'image/jpeg', data }` with `data` base64, with or without `text`, and SHALL refuse with `400 validation_error` an image whose `mediaType` is not `image/jpeg`, whose `data` is not base64 of a JPEG (starting with the bytes `FF D8 FF`), or which decodes to 2 MB or more.
5. **SHOT-16** IF a request holds more than 2 images in its transcript and message together THEN `POST /assistant/turns` SHALL answer `400 validation_error`; that route SHALL take a body up to 6 MB, and every other route SHALL answer `413` past 100 kB as today.
6. **SHOT-18** The turn SHALL send each screenshot to Anthropic only as an `image` block with a `base64` source inside `messages.create`, placed before the dentist's text of the same message, and SHALL send it on each later turn of the conversation that carries it in the transcript.
7. **SHOT-19** IF a turn with a screenshot passes its 30 s budget, is refused by the provider or hits the daily cap THEN it SHALL answer `503 service_unavailable` or `429 too_many_requests` as a text turn does, and the client SHALL keep the screenshot attached with "Tentar de novo" and the plain form, as it keeps a text request.
8. **SHOT-20** The turn SHALL write nothing: the tenant's appointments SHALL be the same after a turn with a screenshot as before it.
9. **SHOT-21** The `assistant.turn` log line SHALL add `images`, the number of images in the request, and the turns counter SHALL add the attribute `input` `image` when the request holds one, else `text`; neither the line, any metric attribute nor the database SHALL hold image data or text read from it.
10. **SHOT-23** The assistant's eval set SHALL hold 8 fake screenshot cases, each a committed JPEG rendered from a fake chat: a header name, no header name, not a chat, a print with a note, a note naming someone else, a move, a cancel and a group chat; and the CI `assistant-eval` job SHALL pass the whole set at the 90% bar with no wrong date proposed where a question was expected.
11. **SHOT-22** The pull request SHALL change ADR 0020's "What goes to Anthropic" to name the screenshots a conversation holds.

**Independent Test**: Run the integration tests: a turn with a 3 MB body is accepted on `/assistant/turns` and refused `413` on `/appointments`; the provider's request holds one base64 image block; the log line holds `images: 1` and no image data.

---

## Differences from the source

None - the build follows every capture. AD-033 ends with this slice: the image controls it hid are on screen.

## Sources

- FRY-44 (Linear) - the slice: what it delivers and its Done when
- `.design/ai-assistant.md` § Screenshots, D2, D3, D6 - behaviour rows, the contract (`image` base64 in the JSON body, a larger limit on that route alone) and the two defaults
- `docs/adr/0020-anthropic-as-the-assistants-provider.md` - what goes to Anthropic
- `.specs/STATE.md` AD-027 (the transcript), AD-032 (the word rules), AD-033 (image controls hidden until this slice), AD-043 (the word rules read a screenshot's transcribed text)
- `.specs/features/message-box/` and `.specs/features/move-and-cancel/` - the box, the conversation and the outcomes this slice reuses
- ![01 Hoje](captures/01-hoje.png) - binding - the phone bar's image button
- ![03 Aberto](captures/03-aberto.png) - binding - "Anexar print" in the open box
- ![04 Colando](captures/04-colando.png) - binding - "Print" beside a pasted message
- ![07 Resposta](captures/07-resposta.png) - binding - the image button beside the reply box
- ![14 Print](captures/14-print.png) - binding - a screenshot attached on the phone, with the optional note
- ![21 Desktop aberto](captures/21-desktop-aberto.png) - binding - the desktop bar's image button and the Ctrl+V help line
- ![32 Desktop print](captures/32-desktop-print.png) - binding - a screenshot attached in the desktop bar
