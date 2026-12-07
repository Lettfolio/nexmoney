# R150 — the engine, part two (C4) and the first phone speed item (S4)

Daniel, 7 Dec 2026: "proceed with further upgrades". Next items from the December CRM review that need no decision.

## C4 — the 08:00 run makes the same retention case a person would
- `supabase/migrations/20261207220000_r150_retention_successor_parity.sql` replaces `queue_automated_emails()`.
  The successor case now copies `product_name`, `loan_amount`, `property_value`, `erc_end_date`, `term_years`,
  sets `lead_source` "Repeat client", and turns a purchase / first-time-buyer / other case into a remortgage
  (buy-to-let and product transfer keep their kind) — what Start on the Retention page always did.
  Every other line is the live body (md5 8af215476ac22e4407480c78df9da484, read 7 Dec 2026); the guard,
  lock, care gates and email/SMS lanes are untouched. The Supabase integration applies it when the PR merges.
- The call task's due date now has one formula everywhere: 120 days before the rate ends, at least 35 days out,
  at least 14 days before it ends, never before tomorrow (`retentionTaskDue` in app.js, the mock, and the RPC
  which already used it). The hand-started case used "three months before".
- `db/_live_functions_snapshot.sql` carries the new body.

## S4 — the page tidy-up passes run once per frame
- The body MutationObserver ran `tuckReports`, `stripHints`, `phoneRows`, `phoneCase` and `capLists` on every batch
  of DOM changes. They now run once, in the next animation frame (before paint). `iconize` / `tuckProse` still run
  at once on the added nodes.
- Measured on the mock, phone 390×844, CPU 4×, real mode: time in the observer + its passes, boot 246 → 54 ms,
  Today 206 → 85 ms; Pipeline/Clients/Retention/Operations within noise. Desktop unchanged.

## Tests
- `tests/r150_engine_and_phone.js` (20): §A due-date formula, §B hand vs 08:00 successor, §C the migration, §D one
  pass per frame on a phone, capped lists and moved Call/Text still right.
- Green in the sandbox: smoke 150, r5_batch3, r38, r58, r64, r64_retention, r70_calls, r70_retention, r79_locks,
  r81_platform, r82_correct, r85_book, r86_mfa, r87_book, r90_carve, r97_edge, r105_rows, r119_prose_info,
  r127_fixes, r128_reports_strips, r129_phone_rows, r130_show_more, r132_case_header, r138_today_fresh,
  r145–r148 (≈1,600 checks, 0 failures). Tags → r150.

## Still to come from the review
C10 (owner digest links; advisers' digest — an edge-function deploy and a product choice), S5–S7, and the items
waiting on Daniel's tick (P2, P7, F10, F14, C2, C3, C6, C7, C8, C11, D2, D6).
