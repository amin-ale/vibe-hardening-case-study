# Vulnerabilities: found → fixed

Point-in-time findings for the Receiptly app as it existed on the `before` branch of this repository. This is a synthetic app built for a portfolio case study; the list below is a set of observations about this codebase, not a certification, guarantee, or contract. Reproduce any exploit only against systems you own or are authorized to test.

Each finding links to the branch that demonstrates it (`before`) and the test that proves it closed (`main`). Diff the two branches to see every fix.

- Reproduce the holes: `git checkout before && npm install && npm test` → 21 exploit tests pass by demonstrating live vulnerabilities (transcript: `docs/before-test-run.txt`).
- Reproduce the fixes: `git checkout main && npm install && npm test` → 97 tests pass, the same scenarios now asserting denial (transcript: `docs/after-test-run.txt`).

## Summary

19 findings: 5 critical, 8 high, 4 medium, 2 low.

| ID | Severity | Finding | Location (before) | Proof of fix (main) |
|----|----------|---------|-------------------|---------------------|
| V-01 | Critical | Service-role key shipped to the browser | `client/src/lib/supabaseClient.js` | `tests/security/secrets.test.js` |
| V-02 | Critical | Secrets committed in `.env` | `.env` tracked in git | `tests/security/secrets.test.js` |
| V-03 | Critical | No authentication; identity from a client header | `server/app.js`, `client/src/lib/api.js` | `tests/security/access-control.test.js` |
| V-09 | Critical | RLS disabled on `expenses` | `supabase/migrations/0001_init.sql` | `tests/security/policy-lint.test.js`, `rls-policy.test.js` |
| V-10 | Critical | RLS disabled on `receipts` | `supabase/migrations/0001_init.sql` | `tests/security/policy-lint.test.js`, `rls-policy.test.js` |
| V-04 | High | BOLA read on `GET /api/expenses/:id` | `server/app.js` | `tests/security/access-control.test.js` |
| V-05 | High | IDOR write on `PATCH /api/expenses/:id` | `server/app.js` | `tests/security/access-control.test.js` |
| V-06 | High | IDOR delete on `DELETE /api/expenses/:id` | `server/app.js` | `tests/security/access-control.test.js` |
| V-07 | High | Mass assignment on `POST /api/expenses` | `server/app.js` | `tests/security/access-control.test.js` |
| V-08 | High | IDOR on `GET /api/receipts/:id/signed-url` | `server/app.js` | `tests/security/access-control.test.js` |
| V-11 | High | RLS disabled on `categories` | `supabase/migrations/0001_init.sql` | `tests/security/policy-lint.test.js` |
| V-12 | High | Permissive `using (true)` policy on `profiles` | `supabase/migrations/0001_init.sql` | `tests/security/rls-policy.test.js` |
| V-13 | High | Public storage bucket | `supabase/migrations/0001_init.sql` | `tests/security/storage-policy.test.js` |
| V-14 | Medium | No input validation | `server/app.js` | `tests/security/validation.test.js` |
| V-15 | Medium | No rate limiting on the AI endpoint | `server/app.js` | `tests/security/rate-limit.test.js` |
| V-16 | Medium | Wildcard CORS | `server/app.js` | `tests/security/secrets.test.js` |
| V-18 | Medium | Raw PII sent to the model | `server/lib/categorizer.js` | `tests/unit/categorizer.test.js`, `redact.test.js` |
| V-17 | Low | Errors swallowed, no logging | `server/app.js` | `tests/security/logging.test.js` |
| V-19 | Low | Unvalidated model output written to the record | `server/lib/categorizer.js` | `tests/unit/categorizer.test.js` |

---

## V-01: Service-role key shipped to the browser (Critical)

The client created its Supabase connection with `VITE_SUPABASE_SERVICE_ROLE_KEY`. Anything prefixed `VITE_` is inlined into the browser bundle, so the service-role key (which bypasses all row-level security) was downloadable by every visitor.

**Exploit.** Open dev tools, read the key out of the bundle, and connect to Supabase with full admin rights: read, edit, or delete every tenant's data directly.

**Fix.** The browser uses the public anon key only; the service-role key lives server-side (`server/lib/supabaseServer.js`) and never enters the client build. `.env.example` documents the split.

## V-02: Secrets committed in `.env` (Critical)

`.env` held the service-role key and the Anthropic API key and was committed to the repository.

**Exploit.** Anyone with repo access (or anyone the repo is later made public to) reads the keys straight out of git history.

**Fix.** `.env` is removed from tracking and added to `.gitignore`; `.env.example` ships placeholders only. Rotate any key that was ever committed. Git history keeps the old blob until rewritten.

## V-03: No authentication; identity from a client header (Critical)

The API had no auth. It read the acting user from an `x-user-id` request header that the client set from `localStorage`. Callers assert their own identity.

**Exploit.** `curl -H 'x-user-id: <any-user-id>' /api/expenses` returns that user's data. Omit the header entirely and single-record routes still respond.

**Fix.** `server/lib/auth.js` requires an `Authorization: Bearer <jwt>`, verifies the Supabase-style HS256 signature (`server/lib/jwt.js`), and derives the user id from the token's `sub` claim. Missing or forged tokens get 401.

A valid signature is not the same as a valid token. Supabase signs the **anon and service-role API keys with the same project secret**, so both verify against it: what separates them from a user token is their claims, not their signature. `verifyJwt` therefore requires `exp` to be present *and* numeric (left optional a token never expires; typed loosely, `exp: "1787000000"` skips the comparison), requires `aud` to match the expected audience, honours `nbf`, refuses the `anon` and `service_role` roles, and rejects a token whose header relabels the algorithm. The signature is still recomputed as HS256 rather than read from the header, which is what makes `alg: none` a signature failure rather than a bypass.

## V-04: BOLA read on `GET /api/expenses/:id` (High)

The handler fetched by `id` with no ownership check.

**Exploit.** Any authenticated (or, per V-03, unauthenticated) caller reads another user's expense (including the receipt's card number in the description field) by guessing or enumerating ids.

**Fix.** Every single-record lookup filters by both `id` and the token's `user_id`; a miss returns 404 rather than another tenant's row.

## V-05: IDOR write on `PATCH /api/expenses/:id` (High)

Updates were applied by `id` only.

**Exploit.** `PATCH /api/expenses/<victim-id>` with `{ "amount_cents": 1, "vendor": "pwned" }` overwrites another user's record.

**Fix.** The route loads the owned row first (id + user_id), returns 404 if it is not the caller's, and scopes the update to the owner.

## V-06: IDOR delete on `DELETE /api/expenses/:id` (High)

Deletes were applied by `id` only.

**Exploit.** `DELETE /api/expenses/<victim-id>` destroys another user's data.

**Fix.** Ownership is checked before the delete, which is itself scoped to the owner.

## V-07: Mass assignment on `POST /api/expenses` (High)

The insert spread the raw request body into the row, so the client controlled `user_id`, `status`, and any other column.

**Exploit.** `POST /api/expenses` with `{ "user_id": "<victim>", "status": "admin", "amount_cents": -500000 }` plants a negative-value row owned by someone else.

**Fix.** The body is validated against a schema that drops unknown keys; the handler sets `user_id` from the token and `status` server-side.

## V-08: IDOR on `GET /api/receipts/:id/signed-url` (High)

The endpoint signed a download URL for any receipt id.

**Exploit.** Request a signed URL for another user's receipt and download their uploaded invoice.

**Fix.** Two checks, because the row and the object it points at are two different things. The receipt lookup is scoped to the owner, so non-owners get 404 and no URL is minted. The *object key* is then checked separately (`server/lib/storagePath.js`): `POST /api/receipts` rejects a `storage_path` outside the caller's `<user-id>/` folder with a 400, and the signing route re-checks the stored key before minting, so a row written before that check existed still cannot be used to reach another tenant's file.

This second check is not redundant with the storage policies in V-13. The API authenticates to Supabase with the **service-role** key, which bypasses RLS entirely, so `0003_storage_policies.sql` does not constrain anything the API signs. Row ownership alone is not object ownership: a caller can legitimately own a row and point it at someone else's object.

## V-09 / V-10 / V-11: Row-level security disabled (Critical / Critical / High)

The initial migration enabled RLS only on `profiles`. `expenses`, `receipts`, and `categories` had no RLS at all, so any connection reaching the database (see V-01) could read and write every row.

**Exploit.** With the leaked service-role key or any anon connection, `select * from expenses` returns all tenants.

**Fix.** `0002_enable_rls.sql` enables RLS on every table and adds owner-scoped policies (`auth.uid() = user_id`) for select/insert/update/delete. `scripts/policy-lint.mjs` parses the migrations and fails CI if any table lacks RLS or policies, or if any policy predicate is permissive; `tests/security/rls-policy.test.js` evaluates the actual SQL predicates and confirms cross-tenant reads are denied.

## V-12: Permissive `using (true)` policy on `profiles` (High)

`profiles` had RLS on, but its only policy was `for select using (true)`: every profile readable by everyone.

**Exploit.** Read all users' names and emails.

**Fix.** `0002_enable_rls.sql` drops the permissive policy and replaces it with `auth.uid() = id`. The policy parser accounts for the `drop policy`, and `rls-policy.test.js` asserts no surviving `using (true)` policy on `profiles`.

`scripts/policy-lint.mjs` also judges predicates, not just their existence: a policy whose gating expression is `true` (or absent) fails the lint, so this exact finding is caught automatically rather than only by a hand-written assertion. `policy-lint.test.js` runs the lint against `0001_init.sql` and asserts it reports the permissive policy.

## V-13: Public storage bucket (High)

The `receipts` bucket was created with `public: true`, making every uploaded receipt world-readable by URL.

**Exploit.** Guess or enumerate object paths and download other users' receipts with no auth.

**Fix.** `0003_storage_policies.sql` sets the bucket private and adds owner-scoped `storage.objects` policies keyed on the first path segment (`auth.uid()::text = (storage.foldername(name))[1]`), matching the `<user-id>/<file>` upload convention.

## V-14: No input validation (Medium)

Write endpoints accepted any JSON.

**Exploit.** Negative amounts (`-99999999`), non-numeric amounts (`"lots"`), empty vendors, and oversized payloads were all persisted, corrupting totals and downstream reporting.

**Fix.** `server/lib/validation.js` (zod) validates every write: required vendor, non-negative integer amount with a ceiling, ISO dates, three-letter currency; a 100 kb body limit is set on the JSON parser. Invalid input returns 400 with the offending fields.

## V-15: No rate limiting on the AI endpoint (Medium)

`POST /api/expenses/:id/categorize` calls a paid model with no throttle.

**Exploit.** A loop of requests runs up the Anthropic bill and can be used to exhaust quota (a denial-of-wallet).

**Fix.** `server/lib/rateLimit.js` applies a per-user fixed window to the categorize route and returns 429 with `Retry-After` once the budget is spent.

## V-16: Wildcard CORS (Medium)

The API returned `Access-Control-Allow-Origin: *` (with permissive methods and headers).

**Exploit.** Any website could script requests against the API on a visitor's behalf.

**Fix.** CORS echoes an origin only if it is on a configured allowlist.

## V-17: Errors swallowed, no logging (Low)

Every handler wrapped its body in `try/catch` and returned an empty body on error, hiding failures from operators and clients alike.

**Exploit.** Not directly exploitable, but it masks attacks and outages and makes incident response blind.

**Fix.** Handlers forward errors to a central handler that returns a 500 and emits a structured log line. `server/lib/logger.js` logs one JSON record per request with a request id, status, and duration, and redacts the `Authorization`, `Cookie`, and other sensitive headers so tokens never land in logs.

Replacing the swallowing `try`/`catch` is only half of it, because supabase-js reports failures as a **value** on the result rather than as a thrown exception. `const { data } = await supabase...` discards that value and the handler proceeds on `undefined`: a failed insert answers `201` with an empty body and a failed select answers "you have no expenses". A `try`/`catch` around the call never fires. `server/lib/supabaseResult.js` unwraps every result and throws when the error is set, or when a write that must return a row returns none, so the failure reaches the 500 handler instead of being reported as success. Ownership lookups use `maybeSingle()`, where absence is a legitimate 404, so a real miss is still distinguishable from a database failure. `tests/security/db-errors.test.js` injects a failure into each query and asserts the route denies.

## V-18: Raw PII sent to the model (Medium)

The categorizer interpolated the raw vendor and description into the prompt. Expense descriptions frequently contain card numbers, emails, and phone numbers.

**Exploit.** Customer PII is transmitted to a third-party model provider with no minimization.

**Fix.** `server/lib/redact.js` masks emails, card-shaped digit runs, phone numbers, and SSNs before the text is composed into the prompt. `tests/unit/categorizer.test.js` asserts the outbound prompt contains `[card]`/`[email]` and none of the raw values.

The patterns accept the separators people actually type: a card or SSN written with dots (`4242.4242.4242.4242`, `123.45.6789`) or spaces is masked, not just the hyphenated form. Every separator sits *between* two digits rather than after one, so a run no longer swallows the character following it (`invoice 4242424242424242 for` used to redact to `invoice [card]for`), and the phone pattern uses a lookbehind so a leading `+1` is inside the match rather than left stranded as `+[phone]`.

This is best-effort minimisation, not a guarantee. It is a regex over free text: IBANs, passport numbers, postal addresses and names are not covered, and a determined format will get through. It reduces what reaches the model; it does not license sending PII to it.

## V-19: Unvalidated model output written to the record (Low)

Whatever string the model returned was written straight into the `category` column.

**Exploit.** A prompt-injected or misbehaving model can write arbitrary content into stored data.

**Fix.** The categorizer constrains the model's answer to a fixed allowlist and falls back to `Uncategorized` for anything off-list.

The model is not the only writer of that column. `PATCH /api/expenses/:id` accepts a `category` straight from the client, so policing the model alone leaves the field unconstrained by the shorter route. `updateExpenseSchema` now validates against the same `ALLOWED_CATEGORIES` the categorizer uses, imported from one place so the two cannot drift.

---

## What I would do next at scale

Out of scope for this fixed case study, but the sequence for a real engagement:

- Move JWT verification to Supabase's JWKS / asymmetric keys rather than a shared HS256 secret.
- Add per-tenant cost caps and structured audit logging for the AI endpoint, with an eval gate in CI on the categorizer (the harness in `eval/` is the seed).
- Add integration tests that run the RLS policies against a real ephemeral Postgres, complementing the static policy evaluation here.
- Rotate every secret that was ever committed and scrub git history.
