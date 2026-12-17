# 0020. Anthropic as the assistant's provider

- **Status:** Accepted
- **Date:** 2026-12-08
- **Decided by:** obogoni (project owner), in the [AI-first input design](../../.design/ai-assistant.md) (D3, D4) and the assistant plan (#41)
- **Revises:** the first version's D4, "patient data stays in the database" ([first version](../../.design/first-version.md#d4--patient-data-stays-in-the-database))

## Context

The assistant (#41) reads a dentist's request, or a patient's WhatsApp message pasted into Fairy, and answers in the booking form's own terms: a proposal, one question, or nothing found. Reading free PT-BR text well enough needs a large language model, and no model runs inside Fairy. So the message has to leave Fairy for an AI provider.

The first version's D4 keeps patient names and phones in the database, with two exceptions: the unsaved form in the dentist's tab, and a phone link the dentist taps. A message sent to a provider breaks that rule unless the rule changes. The design called this ADR 0016; 0016 and 0019 were taken by other decisions before it was written, so it is 0020.

## Decision

**Anthropic's Claude API is the only AI provider (D3).** Fairy calls it directly, with `@anthropic-ai/sdk`, from one `ClaudeProvider` behind an injection token, using `messages.create` only: no stored threads, no Files API, no batches, no Managed Agents. The model is the constant `claude-haiku-5-5` in code, so changing it is a pull request that runs the eval (D7). The key is `ANTHROPIC_API_KEY`; without it, every turn answers `503`.

**What goes to Anthropic, each turn:**

- the transcript the dentist's tab holds: the messages typed or pasted, the questions asked, and the choices tapped;
- today's date in the tenant's time zone, the zone, the next 14 days, the default length, and the tenant's active workplaces, by id and name;
- from Move and cancel (FRY-43), for each scheduled appointment a search finds by patient name from today to 41 days ahead: its id, patient name, date with weekday, start and workplace name, for at most the 6 soonest and a count of the rest. D3 of the design already allowed these agenda facts.
- from Screenshots (FRY-44), the screenshots the conversation holds, at most 2: each a JPEG the browser redrew at no more than 2,048 px on its long edge and under 2 MB, so no photo metadata goes, sent inline as base64 in `messages.create` on every turn that carries it, never by URL or the Files API. D3 of the design already allowed a message's screenshot.

Nothing else of the tenant goes: no appointment a search did not find, no appointment's length, no patient phone Fairy holds, nothing about sign-in. A phone already in the message goes as part of it.

**The third exception to D4.** The conversation lives in the memory of the tab that started it, is sent with each turn, and goes to Anthropic's API. Fairy's database, logs and metrics never hold message text, a screenshot or the text the model read from one (AD-043). The server keeps no conversation between turns (D2). The loop runs inside Fairy, and no database transaction stays open while Anthropic is called (D4 of the design).

**Real patient messages wait on go-live (#11).** Until Anthropic is listed among the subprocessors in the dentist's terms, the international transfer is covered, and zero retention is settled with Anthropic, the assistant runs in production with fake data only.

## Alternatives considered

- **A provider that processes in Brazil.** Keeps the data in the country. Wins if the legal review in #11 requires it; the Claude API offers inference anywhere or in the US only (read 2026-12-05).
- **A WhatsApp number of Fairy's own** (#13's original idea). Meta would become a second new subprocessor, WhatsApp's policy limits health data, and replies are priced per message. Wins if dentists will not leave WhatsApp.
- **The model in an environment variable.** A model change would then skip the eval.
- **A loop hosted by the provider, such as Managed Agents.** Keeps session history on Anthropic's side and is not eligible for zero retention.

## Consequences

- Anthropic joins go-live's subprocessors and the international transfer (#11), and zero retention is requested from Anthropic. Even with it, flagged inputs may be kept up to 2 years.
- Spend has a ceiling: 50 turns per tenant per day in Fairy, and a US$5 monthly limit on each Anthropic workspace, one for production and one for the eval.
- `ANTHROPIC_API_KEY` is a `production` secret, written to the VM by provision, and a separate key in the `staging` GitHub environment, used only by the eval ([environments-and-secrets.md](../conventions/environments-and-secrets.md)).
- Every pull request that changes the assistant runs the eval against the real API, so it spends tokens from the eval's workspace ([tests-and-ci.md](../conventions/tests-and-ci.md)).
