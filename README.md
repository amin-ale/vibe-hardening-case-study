# Receiptly: vibe coding security audit and hardening case study

[![CI](https://github.com/amin-ale/vibe-hardening-case-study/actions/workflows/ci.yml/badge.svg)](https://github.com/amin-ale/vibe-hardening-case-study/actions/workflows/ci.yml)

Receiptly is a small expense-tracking SaaS (Vite + React + Supabase + an AI categorizer) generated the way an AI app-builder ships it. This repository is a two-branch before/after case study: the `before` branch is the app exactly as delivered: service-role key in the browser, no auth, broken object-level authorization, no row-level security, a public storage bucket, zero tests. The `main` branch is the same product after a hardening pass, with every hole closed and a test suite that proves it. The point of the repo is the diff, and the exploit tests that go from green-because-it-leaks to green-because-it-is-blocked.

This is a portfolio piece built on a synthetic app. Findings here are point-in-time observations about this codebase, not a warranty. Only run the exploit tests against systems you own or are authorized to test.

## The two branches

| | `before` | `main` (default) |
|---|---|---|
| Identity | client-supplied `x-user-id` header | verified Supabase JWT (`Authorization: Bearer`), claims checked |
| Object authorization | none (read/write anyone's rows by id) | ownership check on every resource route |
| Row-level security | off on `expenses`/`receipts`/`categories`; `using (true)` on `profiles` | enabled on every table, owner-scoped policies |
| Secrets | service-role key in the browser bundle, `.env` committed | anon key in the browser, service role server-only, `.env` ignored |
| Storage bucket | public | private, owner-scoped object policies; object keys bound to the caller in the API |
| Input validation | none | schema validation on every write |
| Rate limiting | none | per-user window on the AI endpoint |
| CORS | `*` | origin allowlist |
| Errors / logging | swallowed, empty bodies | structured JSON logs, no secret leakage; database failures surfaced, never reported as success |
| AI feature | raw PII sent to the model, output written verbatim | PII redacted, category constrained to an allowlist on every write path |
| Tests | none | 97 passing (see below) |

Full itemized list with severities and exploit walkthroughs: [`VULNERABILITIES.md`](./VULNERABILITIES.md).

The config-level holes on the `before` branch (service-role key in the client, secrets in a committed `.env`, missing RLS, public bucket, wildcard CORS, unthrottled routes) are also caught automatically by [vibe-audit](https://github.com/amin-ale/vibe-audit), a static misconfiguration scanner I maintain; this branch is one of its field-test targets.

## Architecture (main)

```mermaid
flowchart LR
  user([Signed-in user])
  browser["React client<br/>(anon key only)"]
  api["Express API<br/>auth · validation · rate limit · authz · logging"]
  cat["Categorizer<br/>redact PII, constrain output"]
  claude["Claude (Anthropic API)"]
  db[("Supabase Postgres<br/>RLS on every table")]
  store[("Supabase Storage<br/>private, owner-scoped")]

  user --> browser -->|Bearer JWT| api
  api -->|ownership-checked queries| db
  api -->|signed URLs| store
  api --> cat --> claude
```

The API verifies the caller's JWT, checks its claims (algorithm, expiry, audience, role), derives the user id from the token (never a header), and scopes every query to that user. Row-level security is the second, independent layer: even a raw client with the anon key is denied cross-tenant rows by the database.

One caveat worth stating plainly: the API holds the **service-role** key, so RLS is a second layer for a raw anon client, not for the API itself. Anything the server reaches for on the caller's behalf, including storage object keys, has to be ownership-checked in the handler (`server/lib/storagePath.js`).

## Quickstart

Requires Node 18+.

```bash
npm install
cp .env.example .env   # fill in your own Supabase + Anthropic values
npm test               # runs the full suite offline (no network, no real keys)
```

Running the app locally (needs a real Supabase project and Anthropic key of your own):

```bash
npm run server   # Express API on :8787
npm run dev      # Vite client on :5173
```

Stripe is not used here; where third-party keys appear they are placeholders. Deploy with your own keys. Nothing in this repo talks to a live account.

## Tests and checks

```bash
npm test           # vitest: 97 tests across access control, storage-object ownership, validation,
                   # rate limiting, logging, database-failure handling, RLS policy evaluation,
                   # storage policy, secrets, redaction, eval
npm run policy-lint # parses the SQL migrations, fails if any table lacks RLS + policies, or if any
                   # policy predicate is permissive (`using (true)`)
npm run eval        # scores the AI categorizer against a labeled dataset
```

- `npm run policy-lint` output: `4 tables, every table has RLS enabled with at least one policy and no permissive predicate`. RLS being *on* is not the same as RLS *enforcing* anything, so the lint judges each policy's predicate: a `using (true)` policy (V-12) fails it.
- `npm run eval` output: `21/21 correct (accuracy 100.0%)`. This number is an offline regression check of the eval harness against the deterministic rule-based stand-in in `tests/helpers/fakeModel.js`: it verifies the harness, the prompt assembly, and the category allowlist stay wired correctly, and is not a measurement of any real LLM's accuracy. Swap in the real Anthropic provider (`server/lib/anthropicProvider.js`) to score the live model against the same dataset.

The tests are fully offline: Supabase is faked in-memory (`tests/helpers/fakeSupabase.js`) and the model is a deterministic stand-in, so the suite is reproducible without any keys. The fake mirrors two behaviours that matter for correctness: `single()` reports "no rows" as an error while `maybeSingle()` reports it as null, and `failOn()` / `failStorage()` let a test make a query fail the way the real client would, so error handling is exercised rather than assumed.

### Reproducing the before/after exploit runs

```bash
git checkout before && npm install && npm test   # 21 exploit tests pass by demonstrating the holes
git checkout main   && npm install && npm test   # 97 tests pass, every hole closed
```

Captured transcripts of both runs live in [`docs/before-test-run.txt`](./docs/before-test-run.txt) and [`docs/after-test-run.txt`](./docs/after-test-run.txt).

On `before`, the app as delivered has no tests; the exploit suite is the audit instrumentation added on top of it to prove each vulnerability is real before it is fixed. On `main` the same scenarios assert denial.

## Repository layout

```
client/                 React dashboard (anon key, bearer-token API calls)
server/app.js           Express app factory: auth, validation, rate limit, authz, logging
server/lib/             auth, jwt, validation, rateLimit, logger, redact, categorizer, rlsPolicy,
                        storagePath, supabaseResult
supabase/migrations/    0001 initial (vibe-coded), 0002 RLS, 0003 storage policies
scripts/policy-lint.mjs static check that every table has RLS + non-permissive policies
eval/                   labeled dataset + harness for the AI categorizer
tests/                  security regression, unit, and eval tests
docs/                   captured before/after test transcripts
```

## Hire me

I harden AI-built SaaS apps (Lovable / Bolt / Cursor) for production: RLS and access control, secrets hygiene, input validation, rate limiting, and eval-gated AI features. Available for fixed-price audits and stabilization work: portfolio and contact at [https://amin-ale.github.io/portfolio-site](https://amin-ale.github.io/portfolio-site), or email [amin.ale.business@gmail.com](mailto:amin.ale.business@gmail.com).
