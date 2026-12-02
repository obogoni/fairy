# Workplace verification

**Verdict**: PASS
**Proofs**: `proofs.md` at 8751c3b
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `e2e/workplace.spec.ts` `with no workplace every signed-in path shows Primeiro uso` | yes - empty and focused on load, `/` and `/ajustes` both land on `/primeiro-uso`, both widths |
| C2 | `e2e/workplace.spec.ts` `Continuar saves the first workplace and opens the week` | yes - URL `/`, heading, stored row |
| C3 | `e2e/workplace.spec.ts` `Continuar saves the first workplace and opens the week` | yes - title, line, logo link, Ajustes link, no Cancelados or Agendar, both widths |
| C4 | `e2e/workplace.spec.ts` `with a workplace Primeiro uso redirects to the week` | yes |
| C5 | `e2e/workplace.spec.ts` `Continuar with a blank name sends nothing` | yes - `""` and spaces, zero POSTs, message |
| C6 | `e2e/workplace.spec.ts` `a resent first workplace answered 409 still opens the week` | yes - a real 409 from the API, one row |
| C7 | `e2e/workplace.spec.ts` `a failed first save keeps the name and says so` | yes - 503 and aborted connection, URL, value, message, no row |
| C8 | `e2e/workplace.spec.ts` `a double tap on Continuar sends once` | yes - disabled while held, one POST, one row |
| C9 | `e2e/workplace.spec.ts` `Ajustes shows Locais, Agenda and Conta without Arquivar` | yes - every capture label, no Arquivar/Cancelados/Agendar; the desktop header itself is left to the pictures |
| C10 | `e2e/workplace.spec.ts` `Agenda on Ajustes opens the week` | yes |
| C11 | `src/shared/workplace.test.ts` `workplaceColor follows the fixed palette by creation position` | yes - positions 1-7 and 11, exact hex |
| C12 | `e2e/workplace.spec.ts` `Locais lists workplaces in creation order with their colours` | yes - six names in order after reload, computed colour of each dot |
| C13 | `e2e/workplace.spec.ts` `Adicionar and Enter add a workplace last` | yes - both triggers, last in list, field emptied, 3rd colour, stored |
| C14 | `e2e/workplace.spec.ts` `Adicionar with a taken name says so` | yes - other case and extra spaces, value kept, no row |
| C15 | `e2e/workplace.spec.ts` `Adicionar blank sends nothing and a failed add says so` | partly - blank and 503 held; "no answer" (AC 14) not exercised |
| C16 | `e2e/workplace.spec.ts` `Ajustes says when it is loading and when it could not load` | yes - pending, failed settings, retry, failed workplaces, never LOCAIS |
| C17 | `e2e/workplace.spec.ts` `Agenda settings offer the four lengths and zones with the defaults` | yes - exact option lists and checked option |
| C18 | `e2e/workplace.spec.ts` `picking a setting saves it at once` | yes - exact PATCH bodies, no Save button, reload shows both |
| C19 | `src/client/features/workplace/settings-options.test.ts` `settings options map each label to its stored value` | yes - exact pairs, tied to the shared schema's values |
| C20 | `e2e/workplace.spec.ts` `a failed setting goes back and says so` | partly - value goes back; message is asserted anywhere on the page, not under the dropdown that failed |
| C21 | `workplace.int.test.ts` `PATCH /settings rejects values outside the offered ones and changes nothing` | yes - five refusals, stored row unchanged, 90 accepted |
| C22 | `workplace.int.test.ts` `PATCH /settings changes only the field sent` | yes - response, GET and stored row |
| C23 | `workplace.int.test.ts` `POST /workplaces stores the name trimmed with spaces collapsed` | yes |
| C24 | `workplace.int.test.ts` `POST /workplaces accepts 1 to 60 characters after normalising` | yes - every example in the claim plus a number |
| C25 | `workplace.int.test.ts` `POST /workplaces refuses a name the tenant already has, ignoring case and spaces` | yes - 409 problem, no row, other tenant 201 |
| C26 | `workplace.int.test.ts` `two simultaneous adds of one name create one workplace` | yes - an insert blocked on the open transaction's index entry maps to 409, one row |
| C27 | `workplace.int.test.ts` `GET /workplaces lists the tenant's workplaces in creation order with positions` | yes - ids against creation order, other tenant excluded |
| C28 | `workplace.int.test.ts` `GET /settings starts at 60 minutes and Brasília` | partly - the bare tenant is checked in the table, not through `GET /settings` |
| C29 | `isolation.int.test.ts` `isolation: tenant A reads only its own workplaces`; `isolation: tenant A cannot write tenant B's workplaces or settings` | yes |
| C30 | `schema.int.test.ts` `schema: every tenant table has RLS enabled and forced`; `schema: every policy reads the tenant through app_tenant_id`; `schema: fairy_app holds only the workplace and settings grants it needs` | partly - "owns nothing" is held only by `schema: fairy_app owns nothing and cannot bypass RLS`, which the proof does not name |
| C31 | `workplace.int.test.ts` `workplace and settings routes need a session and answer no-store` | yes |
| C32 | `tests/repo/workplace-slice.test.ts` `deploy smoke check expects workplaces to need a session` | yes |
| C33 | `workplace.int.test.ts` `workplace and settings mutations refuse a form body` | yes - 400 and nothing stored |
| C34 | `e2e/sessions.spec.ts` `Sair de todos os aparelhos signs out every device` | yes |
| C35 | `schema.int.test.ts` `schema: fairy_app owns nothing and cannot bypass RLS` | yes - `pg_tables` owned by `fairy_app` must be `[]` (covers `workplaces`), and `rolbypassrls`/`rolsuper` both false |
| C36 | `workplace.int.test.ts` `POST /workplaces refuses the same name with decomposed or upper-case accents`; `src/shared/workplace.test.ts` `normaliseWorkplaceName > composes accents and drops invisible format characters` | partly - the decomposed and zero-width cases fail without NFC or `\p{Cf}`, but `"CLÍNICA NORTE"` collides through the database's `en_US.utf8` locale even without `collate pg_unicode_fast`, so "whatever the database locale" is not held |
| C37 | `workplace.int.test.ts` `POST /workplaces refuses a name of invisible characters only` | yes - three invisible-only names answer `400 validation_error`, no row stored; removing the `\p{Cf}` strip would turn them into `201` |
| C38 | `schema.int.test.ts` `schema: workplace names collide case-insensitively under a Unicode collation` | yes - the index definition must contain `lower((name COLLATE pg_unicode_fast))`, which a plain `lower(name)` fails, and `lower('CLÍNICA')` must differ between "C" and `pg_unicode_fast`; with C36 this holds the "whatever the database locale" part |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A name in decomposed Unicode is a second workplace that looks identical to the first | own example at HEAD: with "Clínica Norte" (NFC) stored, `"Clínica Norte".normalize('NFD')` answered `201`; both rows listed (13 and 14 chars). AC 22 refuses a name that "equals, ignoring case" | `normaliseWorkplaceName` also applies `.normalize('NFC')`; add the NFD case to C25's test | `1266c2c` - C36 |
| A name made only of a zero-width space is accepted, so LOCAIS shows a dot with no name | own example at HEAD: `{ "name": "​" }` answered `201`. JS `\s` does not match U+200B, so it passes "not blank" (AC 5, 14, 21) | strip or refuse format characters (`\p{Cf}`) in the shared name schema and add the case to C24's test | `1266c2c` - C37 |
| C20 passes even when the error shows under the wrong dropdown | `workplace.spec.ts:414` and `:418` use `page.getByText(...)`; AC 18 says "under it". Swapping the field in `setFailed` in `agenda-section.tsx:28` would stay green | scope each assertion to the failed field's container (for example the `.field` holding "Fuso horário") | `1266c2c` - C20 |
| C28 claims `GET /settings` for a tenant with no settings, but the test reads the table | `workplace.int.test.ts:179` - `storedSettings(bare)`, no request | assert the defaults through `GET /settings` for a tenant with no settings changed, or reword C28 to the column defaults | `1266c2c` - C28 |
| C30's proofs do not hold "fairy_app owns nothing" | none of the three named tests checks ownership; `schema.int.test.ts` `schema: fairy_app owns nothing and cannot bypass RLS` does | add that test as a C30 proof | `1266c2c` - C35 |
| C15 does not exercise "no answer", which AC 14 names | `workplace.spec.ts:317-323` fulfils `503` only; C7 covers both on Primeiro uso | add a `route.abort('connectionreset')` pass, as C7 does | `1266c2c` - C15 |
| C36 does not prove accented capitals collide under any database locale | the test DB is `en_US.utf8`; there `lower('CLÍNICA')` is `clínica` without a collation, while `lower('CLÍNICA' collate "C")` is `clÍnica`. Dropping `collate pg_unicode_fast` from `workplaces_tenant_name` would leave C36 green | assert the index definition in `schema.int.test.ts` (`pg_indexes.indexdef` contains `pg_unicode_fast`), or run the `CLÍNICA NORTE` case in a database created with `LC_CTYPE=C` | `708ad3d` - C38 |
