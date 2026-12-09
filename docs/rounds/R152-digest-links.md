# R152 — links in the owner digest (C10, first half)

Daniel, 9 Dec 2026: "proceed".

`edge/owner-digest-v8.ts` is v7 with the link lines only. Each section of the 06:30 email now opens the page its
numbers come from, at `settings.site_url` + `/admin/#<page>` (www.nexmoney.co.uk today):
- Yesterday: "Leads awaiting first contact" → Today (#today), when there are any.
- Money → Reports › Money (#money, owner only, which is who the digest goes to).
- Needs attention → Today; each alert with a case → that case (#case/<id>); `watch_alerts` now also reads `case_id`.
- Protection pipeline → Protection; Rate-end horizon → Retention; footer → "Open the back office".
A signed-out reader signs in (and passes the second factor) first; `routeFromHash` then lands on the same page.

Not in this round: a digest for advisers (the other half of C10) is a product choice, and the three staff accounts
have never signed in.

Deploy: edge functions are not applied by the merge. Deployed by Claude via the Supabase MCP on Daniel's word, as
owner-digest version 12 (version 11 = v7 today).

Tests: `tests/r152_digest_links.js` (11) — the source builds every link from site_url, escapes it, and differs from
v7 only in link lines; each hash the email uses opens the right page from a cold load in the mock, and a case link
opens that case. No change to the app's scripts, so no tag bump.
