# Project state

## Decisions

| ID | Decision | Rationale | Status | Date |
| --- | --- | --- | --- | --- |
| AD-001 | The tenant keeps the dentist's current Google e-mail in `tenants.email`, refreshed at every sign-in. The tenant is still found only by `google_subject`, never by e-mail. Departs from the design's Tenant data row ("no other Google data is kept on it"). | Asked "Should the tenant also store the current Google e-mail, updated at every sign-in?"; user chose "Also store current e-mail" after asking "isnt that a important contact info to have about our users?". It is personal data: never logged, never shown on Ajustes (the capture shows none). | active | 2026-12-01 |
| AD-002 | Until Workplace ships, a signed-in dentist lands on Ajustes showing only the CONTA section: no LOCAIS, no AGENDA, no "‹ Agenda" back link. | Asked "Where does a dentist land after signing in, and where is 'Sair de todos os aparelhos'?"; user chose "Ajustes, Conta only". Workplace adds the other sections and moves the landing to the week. | active | 2026-12-01 |
| AD-003 | The refusal screen shows the Google address that was refused, read once from a 5-minute `__Host-` HttpOnly cookie and never stored, logged or put in a URL. | Asked "Show that address without storing it?"; user chose "Show it, never store". | active | 2026-12-01 |
| AD-004 | The two undrawn refusals (address Google doesn't vouch for; invitation already accepted by another Google account) use the refusal screen's layout with their own text. | Asked "What do they show?"; user chose "Same screen, own text". | active | 2026-12-01 |
| AD-005 | Until Appointment and Appointment changes ship, the desktop header on Ajustes shows the siso logo and the Ajustes button only, without "Cancelados" and "+ Agendar". | Asked "What should the desktop header show for now?"; user chose "Logo + Ajustes button (Recommended)". Those two controls would lead nowhere in the Tenant slice. | active | 2026-12-01 |
