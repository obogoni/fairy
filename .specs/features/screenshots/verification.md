# Screenshots verification

verified_sha: 1dbb6918c7472bed027dc6c27227dd1112db982c
fix_pass_sha: ad00fb0e0a931e85aabd8b8fc83681c5c03a66e2
**Verdict**: PASS
**Proofs**: `proofs.md` at baa35a27758c926efda961f87ddafaa6d23942a8
**Verifier**: independent sub-agent (author != verifier)

## Findings

None - one probe (N5, SHOT-16): a 3 MB JSON body sent signed in to POST /assistant/turns/x, PUT /assistant/turns and PATCH /assistant/turns got 404, to POST /appointments 413, and to POST /assistant/turns, /assistant/turns/ and /ASSISTANT/TURNS 400 validation_error. No route except the turn route accepted the body.

## Notes

- N5 holds, but the 6 MB parser is mounted as `app.use('/assistant/turns', ...)`, which matches every method and every subpath. A body to a path that does not exist under it (POST /assistant/turns/x, PUT or PATCH /assistant/turns) is parsed up to 6 MB and then gets 404, not 413. It also runs before authentication. Today nothing accepts these bodies. A route added later under `/assistant/turns/...` would silently get the 6 MB limit. Mounting the parser for POST on the exact path would close this.
- SHOT-30 / AD-043 fails open on the weekday rule. When the model proposes from a screenshot but leaves `screenshotText` null, `fromTheirWords` reads only the dentist's note. Then "today's weekday named alone" in the chat is not asked, and the model's date stands. The place rule fails safe (no place named, so the place is asked). This is how the spec is written, since the check can only read what the model transcribes. The eval is the only guard.
- `screenshotText` is read only when an entry in the transcript or the message holds an image (turn.ts). `checkOutcome` builds the proposal field by field, so `screenshotText` never reaches the response. It is not logged either: pino's `req` and `err` serializers are off, `ProblemFilter` logs only `serializeError` (class, codes, frames), and validation problems carry only path and code.
- JPEG check (`/9j/` prefix = FF D8 FF, strict base64 in whole groups, decoded size < 2,000,000) matches the client's `jpeg.size < SCREENSHOT_BYTES_MAX`. The 2-screenshot bound counts the transcript and the message together in the request schema.
- Client edge, not a Must-never: on the desktop, the bar's paste, drop or image button calls `attach` even when a conversation exists but its panel is closed (for example after a proposal, `open` false). `holding` is false then, so the bar shows no chip. The pending image stays and the next reply box shows it, and can send it. If the conversation already holds 2, the server refuses with 400. So the bound holds on the server, but the client control in SHOT-09 does not hold it in this state.
- The answer's transcript echoes each screenshot's base64 back to the client (AD-027 shape). This is expected, but it doubles a turn's network size.
