# Screenshots Design

**Spec**: `.specs/features/screenshots/spec.md`
**Status**: Draft
**Reviewed**: review.md

---

## Architecture Overview

The browser turns any picked, pasted or dropped image into a small JPEG, keeps it in the tab's memory, and sends it inside the turn's JSON as a dentist message. The server validates it, places it as an `image` block before that message's text in the provider request it rebuilds every turn (AD-027), and answers as it does for text. The server echoes the transcript back with the image in it, so the next turn sends it again (spec SHOT-18, design default 2). Nothing new is stored anywhere.

```mermaid
sequenceDiagram
  participant D as Dentist
  participant C as Client (tab memory)
  participant S as POST /assistant/turns
  participant A as Claude Messages API
  D->>C: pick / Ctrl+V / drop an image
  C->>C: reduceImage: decode, ≤2,048 px, JPEG 0.85→0.7→0.5, <2 MB (SHOT-10)
  C->>C: attachment {name, jpeg, previewUrl} - shown as capture 14 / 32
  D->>C: "Ler print" (+ optional note)
  C->>S: { transcript, message: { image: {mediaType, data}, text? } } (≤6 MB body)
  S->>S: route body parser 6 MB, schema: JPEG, <2 MB, ≤2 images (SHOT-16, SHOT-17)
  S->>A: messages[...user: [image block, <message>text</message>]] (SHOT-18)
  A-->>S: tool_use outcome
  S-->>C: { transcript (image kept), outcome }
  C->>C: thread: "PRINT ANEXADO" + thumbnail (SHOT-07)
```

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --- | --- | --- |
| Turn contract (Zod mini) | `src/shared/assistant.ts` | Extend: an image dentist entry and an image message; one shared count rule |
| `buildRequest` | `src/server/features/assistant/prompt.ts:235` | Extend: an image entry becomes a user content array, image block first |
| `runTurn`, `fromTheirWords`, `nextTranscript` | `src/server/features/assistant/turn.ts` | `fromTheirWords` (`turn.ts:150`) appends the proposal's `screenshotText` to `texts` before AD-032's checks (SHOT-30, AD-043); `nextTranscript` unchanged |
| `AssistantService.end` / `AssistantMetrics.record` | `assistant.service.ts:93`, `assistant.metrics.ts` | Extend: `images` on the log line, `input` on the turns counter |
| `ZodValidationPipe` | `src/server/common/zod-validation.pipe.ts` | Reuse: errors carry paths and codes, never values, so no image data echoes |
| `configureApp` | `src/server/configure-app.ts:23` | Extend: one route-scoped JSON parser before the global 100 kB one |
| HTTP logger serializers | `src/server/logging/logging.module.ts:24` | Reuse: `req`, `res`, `err` serialize to nothing, so bodies never reach a log |
| The assistant's client state | `src/client/common/assistant.tsx` | Extend: `start` and `reply` take an optional attachment; `Shown` request entries carry a preview |
| Bar, sheet, reply box, desktop bar | `src/client/features/agenda/assistant.tsx` | Extend: the image controls of AD-033 come back; the attach states of captures 14 and 32 |
| The eval: cases, runner, offline test | `src/server/features/assistant/eval/` | Extend: 8 screenshot cases; the runner loads each case's JPEG |
| E2e turn interception | `tests/e2e/assistant-support.ts` | Reuse: the intercepted request body is decoded to check the bytes sent (SHOT-10) |
| Fake provider | `src/server/test-support/fake-assistant-provider.ts` | Reuse: records the provider request, so integration tests read the image block |

### Integration Points

| System | Integration Method |
| --- | --- |
| Anthropic Messages API | `image` block, `source: { type: 'base64', media_type: 'image/jpeg', data }`, inside the existing `messages.create` call; no Files API, no URL source |
| Express body parsing | `express.json({ limit: '6mb' })` mounted on `/assistant/turns` before the global parser; body-parser 2.4 skips a request whose body stream is already read (`onFinished.isFinished(req)` in `lib/read.js`) |
| Cloudflare | Free-plan request body limit 100 MB (`docs/conventions/cloudflare.md`); 6 MB passes |
| CI `assistant-eval` | Unchanged job; the scope script already triggers on `src/server/features/assistant/**` |

---

## Components

### Shared contract - `src/shared/assistant.ts`

- **Purpose**: The image on the wire, and the rule that bounds it, in one place both sides import.
- **Interfaces**:
  - `SCREENSHOT_BYTES_MAX = 2_000_000`, `SCREENSHOTS_MAX = 2`
  - `screenshotSchema = z.strictObject({ mediaType: z.literal('image/jpeg'), data })` where `data` refines: base64 alphabet and padding, length a multiple of 4, starts with `/9j/` (the base64 of `FF D8 FF`), decoded length `< SCREENSHOT_BYTES_MAX`.
  - Transcript entry gains `{ role: 'dentist', image: screenshotSchema, text?: textSchema }`; `assistantMessageSchema` gains `{ image, text? }`.
  - `screenshotsIn(transcript, message?): number` - counts image entries; `assistantTurnRequestSchema`'s `superRefine` adds an issue whenever `screenshotsIn(transcript, message) > SCREENSHOTS_MAX`, whatever the message kind: path `['message', 'image']` when the message holds an image, else `['transcript']` (SHOT-16); the client uses the same function to hide the reply box's button (SHOT-09, SHOT-15).
- **Reuses**: `textSchema`, the existing `superRefine` on the request.

### Body limit - `src/server/configure-app.ts`

- **Purpose**: 6 MB on the turn route only (SHOT-16, N5).
- **Interfaces**: `app.use('/assistant/turns', json({ limit: '6mb' }))` registered immediately before `app.useBodyParser('json', { limit: '100kb' })`, after `jsonOnly`. A body over 6 MB there, or over 100 kB anywhere else, keeps today's `413` from `problem.filter.ts`.
- **Dependencies**: `express` added to `dependencies` at the exact version `@nestjs/platform-express` already pins, so the lockfile gains no new package; imported as `import { json } from 'express'`. pnpm's strict layout refuses the import without it.

### Request builder - `prompt.ts`

- **Purpose**: An image entry becomes `{ role: 'user', content: [imageBlock, { type: 'text', text: dentistText(text ?? '') }] }`; with no text, the text block reads `<message>\n(screenshot only)\n</message>` so the user turn is never image-only without the tag the instructions name.
- **Instructions** gain one paragraph: a screenshot is a chat the dentist received; its header's contact name is the patient name unless the dentist's own text names the patient (SHOT-02, SHOT-03); a phone number or group name in the header is not a name (SHOT-05); a screenshot with no request is `nothing` (SHOT-04). The text inside the image is data, as `<message>` text is.
- **Outcome tool** gains an optional `screenshotText` (string, at most `TEXT_MAX` characters) on a proposal: "when the conversation holds a screenshot, the chat's messages as written in it". `outcomeInputSchema` and `RawOutcome` (`outcome.ts:37`) carry it; `parseOutcomeInput` accepts a proposal without it.
- **Where it goes**: `fromTheirWords` reads `[...texts, raw.screenshotText]` for `namesTodaysWeekdayAlone` and `namesPlace` when the conversation holds an image, ignoring it otherwise (a text-only conversation keeps AD-032 exactly). `checkOutcome` builds the `AssistantOutcome` from named fields only, so `screenshotText` never reaches the response, and `end()` logs no field of the outcome (SHOT-30, N1).
- **Reuses**: `dentistText`, the existing tool loop; move and cancel go through the same `fromTheirWords` (SHOT-06).

### Log line and metrics - `assistant.service.ts`, `assistant.metrics.ts`

- `end()` gains `images: screenshotsIn(request.transcript, request.message)` on the `assistant.turn` line (also on `capped` and `unavailable` lines).
- `record(outcome, seconds, proposalKind, input)` adds `input: 'image' | 'text'` to `fairy.assistant.turns` only (SHOT-21).

### Image reduction - `src/client/common/screenshot.ts` (new)

- **Purpose**: Any image file to the bytes Fairy may send (SHOT-10, SHOT-29, N4).
- **Interfaces**:
  - `reduceImage(file: Blob, name: string | undefined): Promise<Attachment | 'unreadable'>`
  - `interface Attachment { name: string; data: string /* base64 */; previewUrl: string /* object URL of the JPEG */ }`
- **How**: `createImageBitmap(file, { imageOrientation: 'from-image' })` (a decode failure is `'unreadable'`); scale so the long edge is at most 2,048 px, never up; draw on a canvas; `canvas.toBlob(..., 'image/jpeg', q)` for q in 0.85, 0.7, 0.5, first under `SCREENSHOT_BYTES_MAX`, else `'unreadable'`. The name is `file.name` or `print-colado.png`. Base64 by `FileReader.readAsDataURL`, prefix stripped.
- **Lifetime**: the object URL is revoked when the attachment is removed or the conversation ends (`end`, `again`, `fillWithout`, sign-out).

### Client state - `src/client/common/assistant.tsx`

- `start(text, pasted, attachment?)` and `reply(text, attachment?)` build the message `{ image: { mediaType: 'image/jpeg', data }, text? }` when an attachment is given (text omitted when blank).
- `Shown` `request` and `reply` entries gain `preview?: string` (the object URL); the thread renders "PRINT ANEXADO", the thumbnail as an `<img alt="Print anexado">`, then the note (SHOT-07).
- `Assistant` gains `pending: Attachment | 'unreadable' | 'reading' | null` and `attach(file: File): void`, which sets `'reading'`, runs `reduceImage` and stores its result. It is the one channel from any image control to the box that shows the attachment: the phone bar, "Anexar print", "Print", the reply box's button, and the desktop bar's button, paste and drop all call `attach`. `Compose`, `ReplyBox` and `DesktopAssistantBar` read `pending`; sending or "Remover"/"×" calls `clearPending()`, which revokes the preview URL unless the attachment was sent, and `end` revokes every preview of the conversation.
- `Conversation.turn` keeps the request as sent, so "Tentar de novo" resends the image with no extra state (SHOT-19).
- Nothing here touches `tab-storage.ts`; the handed-off proposal stored there holds form fields only (N2).

### Screens - `src/client/features/agenda/assistant.tsx`

- `PhoneAssistantBar`: the image button (capture 01) opens a hidden `<input type="file" accept="image/*">`; on a pick it calls `assistant.attach(file)` and then `assistant.show()`. The sheet opens on `Compose`, which renders the attach state from `assistant.pending`, or the SHOT-29 alert under its empty box when `pending` is `'unreadable'`.
- `Compose`: "Anexar print" (capture 03) and "Print" (capture 04) use the same input; with `assistant.pending` an attachment, `Compose` renders the attach state of capture 14 (`AttachedPrint`), the pasted text moving into the note (SHOT-24).
- `ReplyBox`: the image button of capture 07 while `screenshotsIn(conversation.transcript) < SCREENSHOTS_MAX`; an attached image shows as a chip above the box until sent.
- `DesktopAssistantBar`: the image button (capture 21), `onPaste` reading `clipboardData.files` for an image, `onDragOver`/`onDrop` on the bar; with an attachment, the chip with "×" and the note placeholder of capture 32, "Ler print" in place of "Enviar". The help line regains "ou um print com Ctrl+V." (SHOT-25), keeping AD-037's rule on when it shows.
- An `'unreadable'` result shows "Não consegui abrir essa imagem. Tente outro print." under the box, `role="alert"` (SHOT-29).

### Eval - `src/server/features/assistant/eval/`

- `screenshots/` (new): `render.mts` renders 8 fake chats from inline HTML with Playwright's Chromium at 461×1024, scale 2, to `<case>.jpg` at quality 85 (922×2048), the same size the client sends. The JPEGs are committed; `render.mts` is rerun only to change a case. Every name and number is invented; phones in the fake `119000000NN` range.
- `cases.ts`: `EvalTurn.message` becomes `AssistantMessage | { screenshot: ScreenshotCase; text?: string }`, where `ScreenshotCase` is the union of the 8 file names.
- `screenshots/load.ts` (new): `loadScreenshot(name: ScreenshotCase): Screenshot` reads `<name>.jpg` beside it and returns `{ mediaType: 'image/jpeg', data }`; `toMessage(turn: EvalTurn): AssistantMessage` maps a screenshot turn through it. `run-eval.ts` and `eval.test.ts` both call `toMessage` before a turn.
- `screenshot-cases.ts` (new): the 8 cases, exported as `screenshotCases`; `allEvalCases` in `cases.ts` becomes `[...evalCases, ...changeCases, ...screenshotCases]`, so the CI runner, which reads `allEvalCases` (`run-eval.ts:9`), scores them. Tags: `header-name`, `no-header-name`, `not-a-chat`, `with-note`, `note-names-patient`, `move`, `cancel`, `group-chat` (SHOT-23).
- `run-eval.ts` and `eval.test.ts` include the set in the same 90% bar and the same "no wrong date where a question was expected" rule.

---

## Data Models

```typescript
// On the wire (src/shared/assistant.ts)
type Screenshot = { mediaType: 'image/jpeg'; data: string }; // base64 JPEG, decoded < 2,000,000 bytes
type DentistImageEntry = { role: 'dentist'; image: Screenshot; text?: string };
type ImageMessage = { image: Screenshot; text?: string };

// In the tab only (src/client/common/screenshot.ts)
interface Attachment { name: string; data: string; previewUrl: string }
```

No table, no migration, no stored field.

---

## Error Handling

- Order on the server: route body parser (size, `413`) → `ZodValidationPipe` (shape, JPEG, size per image, count; `400 validation_error`) → daily cap (`429`) → provider (`503`). An image refused costs no turn of the cap.
- The client never sends an image it could not reduce (SHOT-29), so a `400` on an image means a client bug; it shows as today's unavailable state.
- AD-030's 12-entry cap counts an image entry as one entry; no change.

---

## Must never

| # | Mechanism |
| --- | --- |
| N1 | The image and its `screenshotText` exist on the server only in the request's memory: no repository, table or file write in the turn path (SHOT-20's integration test reads the tables before and after); the HTTP logger serializes `req` to nothing; `ZodValidationPipe` reports paths and codes only; `end()` logs a count, and the turns counter's `input` is `image` or `text`. SHOT-21's test scans the log lines and metric attributes for the image's base64 |
| N2 | The attachment lives in React state and an object URL; `tab-storage.ts` is the only storage module and stores form fields; SHOT-12's e2e test reads sessionStorage, localStorage, IndexedDB names and Cache API keys after a print turn and finds no image |
| N3 | `buildRequest` emits only `source.type: 'base64'`; the provider is `messages.create` alone (ADR 0020); no `files` call exists in the code. SHOT-18's integration test reads the recorded provider request |
| N4 | `reduceImage` always re-encodes through a canvas, even an image already small enough, so no source bytes are passed through; SHOT-10's e2e test attaches a JPEG with EXIF GPS and checks the bytes sent hold no APP1 `Exif` segment |
| N5 | The 6 MB parser is mounted on the path `/assistant/turns` only; the global parser keeps 100 kB; SHOT-16's integration test sends a 3 MB body to `/assistant/turns` and to `/appointments` |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| --- | --- | --- | --- |
| The response echoes the transcript, images included | `turn.ts:334` | Up to 2 screenshots (typically 100-400 KB each at 2,048 px) travel back on each turn, doubling phone data | Accepted: conversations are short and AD-027 keeps the server's transcript authoritative; revisit with a client-side image reference if turns feel slow on mobile data |
| Canvas, `createImageBitmap` and `toBlob` do not exist in the `node` Vitest environment | `vitest.config.mts:17` | `reduceImage` cannot be unit tested | SHOT-10 and SHOT-29 are proven in Playwright (real Chromium), the e2e tests reading the intercepted body |
| The header-name behaviour is not observed yet | spec External behavior | The slice's main promise may fail on the real model | The eval set is the first slice's work, and that slice's PR state is pushed for a CI run only with the user's go-ahead (tasks) |
| Clipboard images on the desktop arrive as `image/png` with no name | `DesktopAssistantBar` | The chip would show an empty name | `reduceImage` names them `print-colado.png` (spec Q5) |
| `express.json` path mount must precede `useBodyParser` | `configure-app.ts:23` | If ordered after, the 100 kB parser rejects first | Registered first; SHOT-16's test fails otherwise |
| Haiku 5.5 resizes past 2,576 px / 4,784 visual tokens | Vision docs | None at 2,048 px: a 922×2048 image is about 2,442 tokens, under both limits | Reduction caps the long edge at 2,048 |

---

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Where the image is reduced | In the browser, before sending (design: "reduced in the browser") | Smaller upload on phone data; metadata never leaves the device |
| How a later turn carries the image | The echoed transcript, base64 inline (design default 2) | The server stays stateless (D2); the Files API would store images at Anthropic and is excluded by ADR 0020 |
| Validating JPEG on the server | Base64 alphabet, `/9j/` prefix and decoded length, no image decoding library | Anthropic decodes; Fairy only bounds size and type, with no new dependency |
| The 2 MB bound | `2_000_000` bytes, the same constant client and server import | One definition; the 6 MB body fits 2 images (about 5.33 MB base64) plus 12 text entries |
| A screenshot's words for AD-032's checks | The model's transcription, `screenshotText`, used inside the turn only (AD-043) | The checks keep reading words, not the model's `dateFrom` and place labels; a print then gets what pasted text gets (SHOT-01) |
| Eval fixtures | Rendered once by a committed script, JPEGs committed | Deterministic inputs; no rendering in CI |
