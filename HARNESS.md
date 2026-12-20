# HARNESS.md — NexMoney admin test harness runbook

For any future agent session picking this up cold. Read this before touching
`admin/mock-supabase.js`, `smoke.js`, or anything in `tests/`.

## What this is

A sandbox-only mock of the supabase-js v2 surface that `admin/app.js` actually
uses, so the whole admin app can be smoke- and regression-tested headlessly
with Playwright, with no real Supabase project involved.

- **`admin/mock-supabase.js`** — the mock. Implements every table, view, RPC,
  edge function, auth call and storage call `app.js` calls, backed by an
  in-memory fixture DB (seeded deterministically, not from real data). Fixtures
  include multi-property clients (several cases across distinct UK addresses,
  one property with two cases from the same client at different times, one
  address shared by two clients who bought/sold between them) — this exists
  because Round 6 added property-address-aware behaviour that only shows up
  when a client has more than one property.
- **`admin/mock.html`** — a byte-identical copy of `admin/index.html` except
  the Supabase CDN `<script>` tag is swapped for `<script
  src="mock-supabase.js"></script>`. **It is generated, not hand-edited.**
  `smoke.js` regenerates it from `admin/index.html` on every run
  (`generateMockHtml()`) and throws if the two files differ by anything other
  than that one script tag — so it can never silently drift from the real
  admin page. If you edit `admin/index.html`, just run `smoke.js` again; do
  not touch `mock.html` by hand.
- **Personas** — selected via `?as=` query param on `admin/mock.html`:
  - `?as=p1` Kim Martin, **admin** (default if `as` is omitted or unrecognised)
  - `?as=p2` Wayne Kellow, adviser
  - `?as=p3` Luke Richards, adviser
  - `?as=p4` Daniel Potts, owner
  - `?as=p5` Rachel Foyle, introducer — deliberately fails the staff login
    gate; used to test that the gate actually rejects non-staff, not iterated
    by the smoke page-load loop

## How to run it

```
cd /root/nx                       # repo root — index.html/style.css etc. live here
python3 -m http.server 8099       # serves the repo root; admin/*.js are referenced
                                   # as absolute /admin/... paths from index.html
```

Then either open `http://localhost:8099/admin/mock.html` (add `?as=p2` etc. to
switch persona) in a browser, or just run the automated battery below — each
test file will spawn its own server on 8099 if one isn't already listening, so
running `python3 -m http.server 8099` first is a convenience, not a strict
requirement.

## The battery

Run in this order (smoke first — it's what regenerates `mock.html`):

```
node smoke.js
node tests/r5_batch1.js
node tests/r5_batch2.js
node tests/r5_batch3.js
node tests/r5_batch4.js
node tests/r5_batch5.js
node tests/r5_batch6.js
node tests/r5_batch7.js
node tests/r5_batch8.js
node tests/r5_batch9.js
node tests/r64.js
node tests/r64_small.js
node tests/r8_touch.js
node tests/r8_rev.js
node tests/r9_adv.js
node tests/r9_docs.js
node tests/r9_embed.js
node tests/r11_ux.js
node tests/r12a.js
node tests/r12b.js
node tests/r13.js
node tests/r14.js
node tests/r15.js
node tests/r16.js
node tests/r17.js
node tests/r18.js
node tests/r19.js
node tests/r20.js
node tests/r21.js
node tests/r23.js
node tests/r24.js
node tests/r25.js
node tests/r26.js
node tests/r27.js
node tests/r29_scale.js
node tests/r30.js
node tests/r31.js
node tests/r33.js
node tests/r34.js
node tests/r35.js
node tests/r36.js
node tests/r37.js
node tests/r38.js
node tests/r40.js
node tests/r41.js
node tests/r42.js
node tests/r43.js
node tests/r44.js
node tests/r45.js
node tests/r47.js
node tests/r48.js
node tests/r63_docs.js
node tests/r63_tasks.js
node tests/r64_retention.js
node tests/r64_hf1.js
node tests/r65_watchtower.js
node tests/r65_pipeline.js
node tests/r66_book.js
node tests/r66_comms.js
node tests/r68_mi.js
node tests/r68_admin.js
node tests/r69_today.js
node tests/r69_polish.js
node tests/r69_hf1.js
node tests/r70_retention.js
node tests/r70_calls.js
node tests/r71_backfill.js
node tests/r71_health.js
node tests/r72_owner.js
node tests/r72_admin.js
node tests/r73_visible.js
node tests/r73_system.js
node tests/r74_numbers.js
node tests/r74_forms.js
node tests/r75_diary.js
node tests/r75_queues.js
node tests/r76_case.js
node tests/r76_intake.js
node tests/r77_owner.js
node tests/r77_health.js
node tests/r78_hands.js
node tests/r78_fast.js
node tests/r79_send.js
node tests/r79_locks.js
node tests/r80_protect.js
node tests/r80_ledger.js
node tests/r81_platform.js
node tests/r81_strict.js
node tests/r82_correct.js
node tests/r82_mock.js
```
node tests/r85_book.js
node tests/r86_mfa.js
node tests/r87_today.js
node tests/r87_pipeline_case.js
node tests/r87_book.js
node tests/r87_owner_admin.js
node tests/r87_shell.js
node tests/r88_kit.js
node tests/r88_today.js
node tests/r88_book_b.js
node tests/r88_book_c.js
node tests/r88_case.js
node tests/r89_tabs.js
node tests/r89_operations.js
node tests/r89_reports.js
node tests/r89_settings.js
node tests/r90_carve.js
node tests/r90_migrations.js
node tests/r90_case_split.js
node tests/r90_queues.js
```

## CI

**R91 · 1.** `.github/workflows/battery.yml` runs on every push to main, every PR and by hand (workflow_dispatch);
a newer push to the same ref cancels the running one. Job `build-check` (`npm ci`, `node build.js --hash`,
`node db/check-schema-drift.js`, ~30 s) gates eight `suites` shards (R135; `fail-fast: false`, dealt by duration from `tests/battery-weights.tsv`; four `battery (n)` jobs then report their combined result under the names the ruleset requires) in
`mcr.microsoft.com/playwright:v1.65.2-noble` (pinned by digest since R153) as root, the checkout symlinked to `/root/nx` because every suite
hard-codes `REPO=/root/nx` / `PORT=8099`. Each shard is `bash tests/run-battery.sh <n> 8`: smoke.js, then a
server on 8099 BEFORE any suite, then its share of `tests/*.js` under `timeout 900`, one line per suite
(`name rc=N Ns :: <last passed/failed line>`), the failing suites' last 40 lines at the end, non-zero if any rc≠0.
Run a slice locally the same way: `bash tests/run-battery.sh 1 40` (≈3 suites). **LOGS:** the job output has the
summary lines; on a red shard every suite's `*.out` is the artifact `battery-logs-shard-<n>` (Actions run page →
Artifacts); locally they land in `/tmp/battery-<n>-of-<of>/` (`BATTERY_LOGDIR` overrides). **THE DATE-FLAKE
WINDOW:** the runner's clock is UTC, like the sandbox, so the 23:00–00:00 UTC hour (London already tomorrow) can
redden a date-sensitive suite — a red shard in that hour: re-run the job before believing it. **RUNNER ≠ SANDBOX
(learned on run #2):** a shard takes ~35 min there (2 vCPU), not 22; the runner's network is OPEN, so lender
favicons (`<img class="lfav">`) render where the sandbox strips them on error — DOM snapshots must mask them
(r90_case_split `maskFav`); anything a suite needs from disk must come from the repo (`xlsx` is a devDependency
since R91 — r44/r48 `require.resolve` it; never a `/tmp/...` path); an un-awaited `page.evaluate` must catch,
because a late rejection on a slow runner kills the process before any ✗ prints (r65_pipeline `startMove`).

**R90 · F notes — "Under the floor", CARVE #3 (`tests/r90_carve.js` 68; oracle `panel-r87/dom-dump.js` +
`dom-diff.js`, baseline `panel-r87/dump-base/`).** Three page families moved out of app.js VERBATIM (cut/paste,
comments included; app.js 39,247 → 34,542 lines), the R78/R81 recipe repeated. **THE CARVE MAP — what lives where:**
  - `admin/diary.js` (1,733 L) — the appointment-OUTCOME vocabulary that the Leads/My Day block used to own
    (APPT_TITLE_PICKS, APPT_OUTCOMES, APPT_OUTCOME_LABEL/_MARK/_TIP, isApptOutcome, apptOutcomeChipHtml,
    apptWhenLabel, offerNoShowTask, writeApptOutcome) + the whole Diary (diaryMonth, DIARY_PALETTE/adviserColor,
    apptClientLine, dated tasks, month/week/day views, mondayOf, drag-to-move, diaryViewMode / diaryStaffVal /
    loadDiaryForMode / initDiaryViewFromPrefs / setDiaryViewMode / refreshDiaryView, clash rules, window.openAppt /
    openApptFromCase / deleteAppt). window.quickApptOutcome (My Day's ✓/✗) STAYS in app.js.
  - `admin/import.js` (2,677 L) — Bulk import (AI) (importRows … runImport, the R6 address pass, the shared person
    check, the R83 preview memo) + R8-REV Revolution sync (REV_FIELDS … window.__rev, renderRevLastSync). The
    shared drop-zone widget (dropZoneHtml / wireDropZone / mountDropZone + its four eval-time mounts) STAYS in
    app.js — Money's recon and rate-card zones use it.
  - `admin/vault.js` (447 L) — R14's Vault + the shared copy/reveal plumbing (window.nexCopy and the ONE delegated
    document click handler for .vf-copy / .vf-reveal / [data-nexcopy] that the case modal's security card uses).
  **SCRIPT ORDER (a contract, pinned by r81_platform §A and r90_carve §A): core.js → reports-money.js → diary.js →
  import.js → vault.js → app.js.** THE DEFINITION-TIME RULE decides it: a declaration may live in a file loaded
  BEFORE app.js only if it references nothing from a LATER script at its own definition time (call-time references
  to db, ME, TEAM, openOverlay, confirmDestructive … are fine). AST-verified both ways for all three files (every
  eval-time identifier; initializers are data/arrows or use the file's own names; listener bindings sit on nodes in
  the SHIPPED markup) — and app.js stays LAST for R81's microtask reason (init()'s awaits run between classic
  scripts; a file after app.js could be unevaluated when a deep link reaches nav()'s page map / PAGE_TAB_LOADERS).
  ONE accommodation, tagged "R90 · F" in import.js (R81 · A1's recipe): #import-file and #rev-file are CREATED by
  app.js's eval-time mountDropZone(), so their two change bindings run at DOMContentLoaded — still after the drop
  zone's own readout listener; r90_carve §D proves both fire. Side note: vault.js's two document click listeners
  now register BEFORE app.js's (independent selectors, no stopImmediatePropagation, no defaultPrevented reader —
  unobservable). **THE ORACLE:** `node panel-r87/dom-dump.js <dir>` dumps p1/p2/p4 × 1440/390 × every page and tab
  (Today, Pipeline, Diary week/day/month, Clients, Protection, Retention, each Reports tab, Vault, each Operations
  tab, each Settings tab) + the case modal on the Offer and Completed fixtures + the client modal: masked
  body innerText and [tag, display, position, visibility, text-hash] of every element with an id (clocks masked:
  ISO stamps, HH:MM(:SS), "N min ago"). `node panel-r87/dom-diff.js panel-r87/dump-base <dir>` must say IDENTICAL
  (142 views, 99,018 id records; two runs of the untouched tree are identical, and so was the carved tree).
  Re-point (commented "R90 · F"): r87_shell D12 reads the classes/ids from all SIX scripts (was four sources).
  Build: `node build.js --hash` prints NINE admin hashes (boot, core, reports-money, diary, import, vault, site, app, admin.css) plus style.css and enhance.js — eleven lines (R95 · C added boot.js).

**R90 · B / C / D notes.**
  - **B — THE openCase FUNCTION MAP.** `window.openCase(id, {focus})` is ≤ 200 lines with ≤ 1 nested closure (the
    Save binding); its work lives in 40 named top-level functions sitting contiguously right above it, in call
    order `caseOpenLoad` → … → `applyCaseOpenOpts`. The authoritative list is `LIFTED` in `tests/r90_case_split.js`
    (read it there rather than copying it here). `saveCase(k)` writes the form's FormData + stamps as ONE cases
    update / ONE insert — no M-migration retry ladder. Modal DOM oracle: `tests/r90_case_split.snap.json`.
  - **C — ONE QUEUE MACHINE.** `QUEUE_KINDS` (app.js, `email` / `sms`: table, list, ids, nouns, tags) is read by
    `queueTable(kind)` (bulk bar, retry-all row, checkbox, wiring) and `queueVerbs(kind)` (retry, bulk cancel,
    retry-all); the old global names (`retryEmail`, `retrySms`, `retryAllFailed*`) are one-line shims onto it.
    **u-\* utilities**: the fenced `/* R90 · C utilities */ … /* end R90 · C utilities */` block in admin.css (25
    rules since R91 · 3d — the cap, full: the next one must retire one, `!important` on purpose because each replaces an inline style, no @media). Inline `style="`
    CEILINGS asserted by r90_queues A4 (`STYLE_CEILING`): app 143 · diary 11 · import 9 · vault 0 ·
    reports-money 31 · index.html 18 (R91 · 3d: was 19) — a new inline style needs a utility class instead, or the ceiling raised
    in the same commit with a reason.
  - **D — THE COMMENT RULES** (every admin script): a comment says WHY a non-obvious line exists, ≤ 3 lines where
    that loses nothing (≤ 6 for a banner; keep the original in full rather than lose a why); a changelog essay
    becomes one line `R73 · B3: <why>`; tombstones for code that no longer exists go; no `${/* … */ ""}` in
    templates; never touch a string, regex or template text. A comment ending in `…` is condensed — the full text
    is in git history (`git log -S` on its first words; pre-pass text at ee1eb07). **THE ORACLE:**
    `node build.js --hash` must print the same ten hashes before and after any comment-only edit (esbuild strips
    comments — a changed hash means something else changed); mock-supabase.js is not built, so its oracle is
    `node --check` + an acorn token stream (comments excluded) equal to the previous one.
    Fixer pass (R90): D2 had head-truncated 1,295 comments; every one that had dropped ≥ 400 chars of its
    original was re-condensed by rule (first sentence(s) + every sentence carrying because / so that / never /
    must / rule / contract / pins, ≤ 6 lines, else the original in full), the ten the verifier named were
    rewritten by hand, the six remaining tombstones went (noteRowHtml, propLineHoldsRun,
    eventTimelineHtml, loadTasks, loadLeads, loadTodayAppts), and the stale "older database / feature probe" wording
    on paths that no longer feature-detect was corrected.

**R89 notes — "Fewer rooms" (page tabs; `tests/r89_tabs.js`, `r89_operations.js`, `r89_reports.js`, `r89_settings.js`).**
Emails, Import and Data health are the three tabs of one Operations page; Monday money is the Owner's Money tab of
Reports; Settings is five tabs (Firm & rules / Automations / Integrations / Team & security / Data). The sidebar is
ten entries for the Owner (Today · Pipeline · Diary · Clients · Protection · Retention · Reports · Vault · Operations
· Settings); each entry's label, the page's h2 and `document.title` agree, and a tab reads `Page › Tab` in the title.

  - **THE TABS API** is `panel-r87/TABS.md`: `PAGE_TABS` / `PAGE_TAB_LOADERS`, `activatePageTab(page, key)`,
    `resolvePageTab`, `currentPageTab()`, `pageIsShown(name)`. `nav(page, push, tab)` and `nav("page/tab")` both
    work; the hash is `#<page>/<tab>`; a page hash with no tab lands on the stored tab (`nx_tab_<page>_<uid>`),
    else the first. The choice persists per user — a suite that expects a particular tab must NAME it.
  - **ALIASES** (old names still route, after their own gate):

    | Old | Now | Hash |
    |---|---|---|
    | `nav("emails")`, `#emails` | Operations › Emails & SMS | `#operations/emails` |
    | `nav("import")`, `#import` | Operations › Import | `#operations/import` |
    | `nav("data")`, `#data` | Operations › Data health | `#operations/data` |
    | `nav("money")`, `#money` | Reports › Money (Owner; others bounce to Today) | `#reports/money` |

  - **THE NESTED-PAGE RULE.** `#page-emails`, `#page-import`, `#page-data` and `#page-money` still exist and keep
    `class="page"`, but they sit INSIDE `#page-operations` / `#page-reports` as tab panels. `currentPage` is
    `"operations"` / `"reports"`, never the old name — so app code and suites ask `pageIsShown("emails")` (true only
    on Operations › Emails), not `currentPage === "emails"`. `#page-emails.hidden` still means "not on screen".
  - **DEEP LINKS NAME THEIR TAB** (R89 · D): a link that means a section says so — `nav("settings", true, "firm")`,
    `nav("operations/emails")`, `nav("reports", true, "month")` — rather than relying on the stored tab.
  - Clicking in a suite: `#topnav button[data-page="operations"]` then `#operations-tabs-<key>`; Reports › Money is
    `#reports-tabs-money`. The old `#topnav button[data-page="emails"|"import"|"data"|"money"]` and `#nav-money` are gone.

**R86 notes — "Second factor", TOTP two-step sign-in (`tests/r86_mfa.js` 123, incl. the R86 · V verifier round).** The contract is
R86-DESIGN.md; the server side is `db/r86/01_session_ok.sql` (settings seed + `session_ok()` +
`is_staff()/is_admin_or_owner()/is_owner()` re-created as role AND `session_ok()`),
`02_rpc_guards.sql` (fourteen live RPC bodies, VERBATIM, one guard each tagged `-- R86`) and
`03_get_team_mfa.sql`. Decision (Daniel, 8 Sep 2026): ENFORCED for owner + admin, OPTIONAL for
advisers; a lost phone = the Owner removes the factor in the Supabase dashboard.

  - **THE SERVER GATE.** `public.session_ok()`: role null → false; role not in
    `settings.mfa_enforced_roles` (comma list, trimmed, lower-cased) → true; enforced →
    `coalesce(auth.jwt()->>'aal','aal1') = 'aal2'`. It sits inside the three RLS helpers, so all
    63 policies gate on it, and inside every RPC caller guard (get_briefing, get_reports,
    get_protection_pipeline(+_total), get_data_quality, get_staff_activity, get_dashboard_counts,
    find_duplicate_clients, reassign_holdings, has_bank_details, mark_tour_seen, and — on their
    SIGNED-IN branch only, the cron/service-role path with `auth.uid()` null untouched —
    run_watchtower, queue_automated_emails and queue_comms_extras (the last two gained the
    run_watchtower-pattern guard as their first statement, R86 · V P2; VERIFY expects 18 names). Each keeps its own refusal shape ('[]' / '{}' / {"total":0} / 42501 / false / no-op).
    `my_role()` is deliberately NOT gated — the app learns the role at aal1 to pick a screen.
    **RULE FROM HERE ON: any NEW RPC guard must include `public.session_ok()`** (and the mock
    mirror must call `isStaff()` / `isAdminOrOwner()` / `isOwner()`, which carry it).
  - **DEPLOY ORDER (R86 · V, read before applying db/r86).** CLIENT FIRST, THEN THE SQL. The
    SQL makes every owner/admin session at aal1 read NOTHING; only the R86 client knows to show
    the enrolment screen. Apply 01 with the settings value `''` (enforcement OFF), push the
    client, then flip the row to `'owner,admin'`. The seven gated edge functions (below) deploy
    after 01 — they call `session_ok()` and would 42883 on a database without it.
  - **THE BREAK-GLASS — and its limits.** `update settings set value = '' where key =
    'mfa_enforced_roles';` — enforcement off, every session reads as before R86. (b) It unblocks
    users WITHOUT a factor only: a user who already holds a verified factor is still challenged
    at every sign-in (GoTrue's aal rule — `nextLevel` is aal2 whenever a verified factor exists,
    and the client challenges on that) until the factor is removed in the dashboard. (c)
    Removing a factor in the dashboard does NOT revoke an existing aal2 JWT (up to an hour) —
    for a compromised device also "Sign out user from all sessions" (Auth → Users). (d) A TYPO
    in the settings value fails OPEN for the misspelt role (it is simply "not enforced"): after
    any edit run the parsed-list VERIFY in `01_session_ok.sql`, which prints the list exactly as
    `session_ok()` reads it (trimmed, lower-cased). In the mock: set the `mfa_enforced_roles`
    row's value on `__mock.db.settings` (r86_mfa §F), or pre-load with
    `window.__mockSettingsPatch = { mfa_enforced_roles: "…" }`.
  - **EDGE FUNCTIONS (R86 · V1).** Every edge function that acts for a SIGNED-IN user calls
    `session_ok()` through the caller's own JWT right after resolving the user and refuses with
    `{ error: "second factor required" }` 403 before doing anything: `edge/invite-user-v6.ts`,
    `send-sms-v5.ts`, `owner-digest-v8.ts` (R152 links; manual trigger only — the cron-key path never
    reaches the gate), `outlook-sync-v6.ts`, `assistant-v9.ts`, `parse-offer-v6.ts`,
    `ai-import-v4.ts` — each VERBATIM from its predecessor plus the gate (header "R86 · V1").
    Verify a deploy by reading the function back. The mock gates the same seven names in its
    fetch dispatcher (`MFA_GATED_EDGE`) with the same 403 shape (r86_mfa §H).
  - **THE CLIENT (app.js `R86 · A<n>` / `R86 · V<n>` tags).** `enterApp(session)` sits between
    the session and `showApp()` on BOTH doors (init()'s restored session and the sign-in submit):
    (a) FRESH TRUTH FIRST (V3): `listFactors()` says a verified factor exists and the session is
    not at aal2 → `showMfaChallenge` (6-digit code, auto-submit on the sixth digit, "Lost your
    authenticator? Ask Daniel", Sign out = reload) — `getAuthenticatorAssuranceLevel()` reads the
    STORED session's factors and is stale until refresh, so it is never the deciding read; (b)
    else `resolveMyRole` (non-staff → showApp's own gate signs them out) and THE SERVER DECIDES
    (V4): `db.rpc("session_ok")` — true → showApp; false + no factor → `showMfaEnrol` (QR `<img>`
    from the SVG data URI + the secret in a `<code>` + code; unverified leftovers unenrolled
    first); false + factor → challenge; the function MISSING (42883, pre-R86 database) → straight
    in, exactly as before R86. `MFA_ENFORCED_ROLES` survives ONLY for the Security card's copy.
    RECOVERY (V2): `showRecovery(session)` challenges first when a verified factor exists and the
    recovery session is aal1 (GoTrue refuses `updateUser({password})` there with
    `insufficient_aal`), then paints the new-password card (`paintRecoveryCard`). Both screens render INSIDE `#login-form` like
    showRecovery; `showLogin()` now restores the password form (`LOGIN_CARD_HTML`, captured at
    eval) so a session that ends after a takeover never leaves a stale code screen. Settings →
    **"Security" card (`#security-panel`, every role; no jump-nav chip — r37 pins the chip set)**:
    own status (on since / not set up); advisers get Set up (house overlay, `#ovl-mfa-code`) and
    Remove (fresh code → challenge + verify → unenroll); enforced roles get status + the
    dashboard-reset note and NO Remove; Owner/Admin get the team table from
    `db.rpc("get_team_mfa")` (`#sec-team-tbl`) or one honest "isn't available" line
    (`#sec-team-note`) on 42883 / refusal — no toast, no ERROR_LOG entry. The secret never
    reaches a toast or a log, and the enrol card is replaced before showApp paints.
  - **MOCK MFA MODEL (`admin/mock-supabase.js`, block by PERSONAS).** `MFA[persona] = { factors:
    [{id, status, friendly_name, factor_type, created_at, updated_at}], aal }`. **PERSONA
    DEFAULTS: p4 Daniel + p1 Kim = one verified factor + aal2 (a `?as=` boot is a RESTORED,
    already-verified session — which is why the 89 earlier suites are untouched); p2/p3 advisers
    + p5 = no factor, aal1.** `signInWithPassword` ALWAYS lands at aal1 (a password proves one
    factor) — the one behaviour an old suite could feel: r76_intake §D3 signs back in as Kim
    through the form and now meets the challenge first (re-pointed, commented R86). `auth.mfa` =
    enroll / challenge / verify / unenroll / listFactors (`totp` = VERIFIED totp factors only,
    `all` = everything, as supabase-js does) / getAuthenticatorAssuranceLevel (`nextLevel` =
    aal2 iff a verified factor exists). Fixed code **"000000"** (`__mock.mfaCode`); anything
    else answers `{ error: { message: "Invalid TOTP code entered", status: 422, code:
    "mfa_verification_failed" } }`; the secret is **"MOCKSECRET"**; enroll answers `{ id, type,
    totp: { qr_code: "data:image/svg+xml;utf8,…", secret, uri } }`. `sessionOk()` mirrors the SQL
    line for line off the `mfa_enforced_roles` settings row (seeded "owner,admin");
    `isStaff/isAdminOrOwner/isOwner` = role AND sessionOk(); `readFilter` answers `[]` on every
    staff table (profiles: own row only) and `writePolicy` 42501s every write for a non-staff
    caller — which an enforced persona at aal1 now IS; every RPC mirror guards through the same
    three helpers (the ones that had no guard at all — get_briefing, get_reports,
    get_data_quality, get_protection_pipeline(+_total), find_duplicate_clients — gained prod's,
    with prod's refusal shape). `rpc_get_team_mfa` + `RPC_ARGS.get_team_mfa: []` + migration flag
    **`m14`** (`setMigrations({m14:false})` ⇒ 42883, the card's "not available" path);
    `rpc_session_ok` (the SQL, line for line) under flag **`m15`** (off ⇒ 42883 ⇒ the app's
    pre-R86 behaviour, r86_mfa §J2). `queue_automated_emails` / `queue_comms_extras` answer `{}`
    to a non-staff signed-in caller (P2). `storage.from(bucket)` refuses every object call
    (`{ statusCode: "403", error: "Unauthorized", … }`) for a non-staff caller — prod's
    objects policies are is_staff()-gated. `auth.updateUser` refuses at aal1 with a verified
    factor (`insufficient_aal`, 403). `readTableAs(persona, table)` keeps its meaning and now
    honours that persona's aal.
  - **HOOKS.** Pre-load seeds in an addInitScript (the R82 · B1 __mockMigrations idiom — the
    only way to meet the challenge / enrol screen on a RESTORED session): `window.__mockMfa = {
    p4: { aal: "aal1" }, p1: { factors: [], aal: "aal1" } }`, `window.__mockStale = { p4: true }`
    (the aal call reports NO factor while listFactors shows it — V3), `window.__mockSettingsPatch
    = { mfa_enforced_roles: "owner,admin,adviser" }`. After load: `window.__mock.setMfa(persona,
    { factors | verified: true|false, aal })` (busts the Book as a delete — a different aal is a
    different reader), `__mock.mfaState(persona)`, `__mock.setStaleFactors(persona, bool)`,
    `__mock.mfaCode`.
  - **SEAMS, named:** (1) a `?as=` boot never exercises the challenge on its own — a suite that
    wants it seeds aal1 or signs in through the form; (2) the enforced-roles read at aal1 cannot
    tell "row hidden by RLS" from "row absent on a pre-R86 database" — both fall back to the
    mirror, so on a database without db/r86 an owner is asked to enrol although the server would
    not insist (apply 01 with the client, as the round ships); (3) a settings-row change
    mid-session (break-glass flipped) is felt on the next sign-in, not the open one — the R76
    strip / empty states already cover a session the server has stopped answering.

**R85 · A notes — "One book", agent A (`tests/r85_book.js` 97 = §B–§G 95 green + §A's two
walk-count assertions, RED BY DESIGN until the consumer agents land).** The foundation the
consumer conversions (agents B…) build on. Every contract, then the seams:

  - **THE BOOK (A1, app.js beside boardCache; R85-DESIGN.md is the binding text).** ONE
    `cases` + `clients` snapshot per session, loaded ONCE (both tables in parallel,
    `readAll(..., {cap: OWNER_ROW_CAP})`, `.order("id")`) and kept fresh INCREMENTALLY.
    API (hoisted `function`s, nothing on `window` in the shipped app):
      · `await bookLoad()` → `{ cases, clients, caseById, clientById, casesByClient, capHit,
        syncedAt, syncedAtMs, error }`. Decides full / incremental / nothing; one in-flight promise
        shared by concurrent callers; never throws.
      · `bustBookCache(kind)` — `"cases" | "clients"` mark that table dirty; `undefined` both;
        `"delete"` forces a FULL reload. A bust never drops the snapshot.
      · `await bookCases()` / `await bookClients()` — the two arrays. `bookPeek()` — the last
        snapshot or null, sync, no network (repaint paths).
      · `sortRows(rows, key, dir)` → a COPY in server order (`asc` ⇒ nulls last, `desc` ⇒ nulls
        first, stable ties); `key` may be a column or an array of columns / `[col, dir]` pairs
        (`sortRows(cases, [["updated_at","desc"], "id"])` is the board's order).
      · `BOOK_CASE_COLS` (61) / `BOOK_CLIENT_COLS` (15) — explicit, every one a real prod column
        (`node db/check-schema-drift.js` → Schema OK). `BOOK_STALE_MS` = 60 000.
    ROWS: `caseRow.clients` is a SYNTHESISED embed `{ id, first_name, last_name, email, phone,
    sms_opt_out, comms_optout, is_vulnerable, suppress_automation }` (null when the client is
    missing) — a superset of every `clients!client_id(…)` shape the app reads; `clientRow.cases`
    is the reverse embed (same objects, created_at desc). Arrays come back cases-by-id-asc,
    clients-by-last_name,id. **Row objects are SHARED between arrays and maps and between
    callers: treat them as frozen (never mutate, never sort in place — sortRows copies).**
    FRESHNESS: (1) the db.from write-wrap (top of app.js) busts on every insert/upsert/update/
    delete of cases/case_events/clients (`"delete"` for delete; case_events counts as cases);
    (2) the NEW db.rpc wrap beside it busts on `BOOK_WRITER_RPCS` = reassign_holdings,
    queue_automated_emails, queue_comms_extras (the three whose bodies write cases/clients —
    read against the mock's mirrors and db/r84/*.sql; run_watchtower / mark_tour_seen / every
    get_* are reads or write other tables); `runAutomation` busts after process-emails returns
    (the one writer that reaches cases through neither door); `reloadPipelineFresh` /
    `reloadProtectionFresh` bust the book too (R82 · A2's "proven wrong" now means the book);
    `__setOwnerRowCap` busts as a delete. (3) A snapshot older than BOOK_STALE_MS syncs on the
    next bookLoad regardless — a colleague's write is at most a minute old on any nav.
    The sync reads `updated_at >= (syncedAt − 2 s)` per dirty table, merges by id, rebuilds the
    maps; `syncedAt` = max updated_at SEEN (server clock, never Date.now()). A `capHit` book
    (`rows.length === OWNER_ROW_CAP`, R23 semantics preserved) never merges — full reload on
    every bust. A 42703 from the book read is retried ONCE with the named column parsed out
    (both PostgREST's `column cases.x does not exist` and psql's `column "x" of relation`
    spellings) and dropped from the SESSION's select, logged via logClientError; the first case
    row of every FULL load feeds notePropAddrFromStarRow / noteDocsFromStarRow /
    noteCallPackFromStarRow so the probes stay honest. ERRORS: a failed FULL load →
    `dbFail("book", err)` once, an EMPTY snapshot carrying `error`, book left null (next caller
    retries); a failed INCREMENTAL sync → old snapshot served, still dirty, a "caught" ERROR_LOG
    entry (`where: "bookSync"`) + error_events fingerprint, NO toast (the consumer's own copy
    stays the one voice). **RULE FOR CONSUMERS: `bookCases()` / `bookClients()` + local filter /
    sort / pick, output shape identical to the read you replace; the book serves LISTS — every
    single-row editor read, every bulk runner's pre-write selection read and every importer
    stays a live read. Keep your LoadSeq guard exactly as it is: the book is a source, the seq
    decides who paints.**
  - **R85 · V (CTO verifier pass, after the B/C/D/E merge).** (V1) a bulk SEND gate reads care
    FRESH: `loadClientCare(ids, { fresh: true })` in bulkSendDocsRequestsRun, as in the other
    two sweeps — any verdict that gates a send never comes off the cached book. (V2) `sendChat`
    busts the book when the assistant reports actions (assistant-v8 creates/updates cases and
    clients server-side — through neither door). (V3) COLLATION: production collates text as
    en_US.UTF-8, so a server `.order("last_name")` is case-insensitive and accent/punctuation-
    blind at the first level; `cmpBookVal` (and therefore `sortRows`, bookAssemble's clients
    order, both client pickers) now compares strings through `Intl.Collator("en", {sensitivity:
    "base", ignorePunctuation: true})` with a code-point tie-break — and the MOCK's `cmp` does the
    same, so an order the app derives from the book and the order the mock "server" returns
    agree (they used to agree on the WRONG answer: "de Souza" below "Zimmer"). (V4) bookLoad
    CLAIMS the dirty flags before the read goes out and restores them on failure, so a bust that
    lands during an in-flight walk survives to the next call (it used to be wiped). (V5) a
    capHit book reloads in full on a BUST or when stale, not on every consumer call. (V6) after a
    failed sync, dirty-driven retries back off for `BOOK_RETRY_MS` (15 s); a stale-driven sync
    still goes. (V7) `window.__mock.setMigrations()` now busts the book as a delete — flipping a
    migration is "a different database", and a snapshot taken under the old schema must not
    survive it (r5_batch6's M2-off section found this; every "older database" section is covered
    by the hook rather than by per-suite bust lines).
  - **THE BOARD (A3).** `loadPipeline` takes `cases` from the book (a `sortRows` copy in the R23
    order), keeps ONLY `stageEntry` in `boardCache` (keyed to the snapshot's `syncedAt`, so a
    colleague's synced write re-reads case_events once; the choke point still nulls it on every
    write here). `BOARD_CASE_COLS` STAYS as the board's column CONTRACT: **r24 §D/§E now assert
    the book's select CONTAINS every BOARD_CASE_COLS column + the three gated columns, that the
    rows carry the synthesised embed, and that the tokens / offer_doc_path / lost_detail are
    NOT in the book** (proc_fee and property_value left the "dropped" list — they are in the
    book for Reports / Data health). r24's §D/§E bust the book as a delete to observe the walk.
  - **get_dashboard_counts (A5/A6, `db/r85/01_get_dashboard_counts.sql`, staff-guarded, RAISES
    42501 to non-staff — an empty count object would read as "nothing stuck").** One SECURITY
    DEFINER RPC returns `{ queued_emails, failed_emails, queued_sms, new_leads,
    docs_overdue_tasks, open_watch_alerts, tour_seen_at, heartbeat: {key: value} }` with the
    EXACT predicates of the nine reads it replaces (documented field-by-field in the SQL and
    in the mock's `rpc_get_dashboard_counts`). `loadDashboard` fires it ONCE
    (`fetchDashboardCounts()` → data or null) and hands the promise to `refreshHeartbeatKeys(pre)`,
    `renderOpsStrip(cases, pre)`, `maybeStartTour(pre)`, `renderWhatsNewBand(pre)` and
    `loadWatchtower(pre)` — the last ONLY when run_watchtower did not just run (a count taken
    before the sweep is the old book). Every consumer keeps its old read as the FALLBACK when the
    promise resolves null (42883 on an older database, a refused call) or when called without
    one (the "Run now" repaint, r12b's direct `maybeStartTour()` re-ask, the watchtower's
    dismiss/snooze repaints). Heartbeat presence is read off KEY PRESENCE in `heartbeat`, exactly
    as the row set was. Output byte-identical either way (r85_book §E12 pins the fallback chips
    against the rpc chips). `db/r85/02_clients_updated_at_idx.sql` adds the index the clients
    sync walks — **CREATE INDEX CONCURRENTLY: apply it OUTSIDE a transaction, on its own.**
  - **MOCK PARITY (A4).** (a) `updated_at` bump on update: ALREADY THERE — `_runUpdate` stamps
    `iso(new Date())` on every cases/clients/vault_entries update (unconditionally, like the
    BEFORE UPDATE triggers) and the upsert-onto-existing path stamps it on a real diff. (b)
    `.gte("updated_at", iso)` compares ISO strings via `cmp` (string order = time order for the
    mock's uniform `toISOString()` stamps) — verified. **(c) FOUND AND FIXED: inserted
    cases/clients rows defaulted `updated_at` to the fixture's LOAD-TIME `NOW`, not the insert
    moment** (`default now()` in prod) — a row inserted minutes into a session sat BEFORE a
    later sync point and the book never saw it (r85_book §B10 caught it). `applyInsertDefaults`
    now stamps `iso(new Date())` for those three tables; `created_at` keeps the fixture NOW (no
    suite compares them, and a day-boundary risk is the documented midnight window either way).
    (d) `rpc_get_dashboard_counts` + `RPC_ARGS.get_dashboard_counts: []` + migration flag
    **`m13`** (`setMigrations({m13:false})` ⇒ 42883 — the fallback-path toggle). (e)
    **`window.__mock.failNextSelect(table[, {message, code}])`** — the NEXT select on `table`
    answers with a pg error ONCE (default 57014 statement timeout; pass `{code:"42703",
    message:'column cases.x does not exist'}` to exercise the book's column-drop retry). Writes
    untouched; readAll's per-page await means one page of one read fails. **Arm it right before
    the read you mean to fail — a nav to the diary reads cases too (loadPropContext).**
  - **SANDBOX HOOKS (A7, reports-money.js `__isMock` block):** `__bustBookCache(kind)`,
    `__bookStats()` → `{ fullLoads, syncs, failedSyncs, lastSyncRows, syncedAt, dirty:{cases,
    clients,full}, capHit, loaded, cases, clients, caseSelect, clientSelect }`,
    `__setBookStaleMs(n)`, `__bookPeek()`.
  - **THE SUITE'S TECHNIQUE (`tests/r85_book.js`):** r78_fast's `__net` init script extended —
    every mock `_run` is LOGGED (`table, op, preds, head, single, limit, range, gte[], cols`)
    with the builder's `gte` wrapped to note its columns, every rpc by name. A "walk page" =
    `cases` select with `preds === 0 && !head && !single` and not a 1-row probe; `updated_at`
    in `gte` = an incremental sync. §A prints the real walk counts (build A alone: cases 14,
    clients 6 — the consumer agents drive both to 1).
  - **SEAMS, named:** (1) a COLLEAGUE'S DELETE is invisible to an incremental sync (the row is
    simply absent) — it lands on the next full reload (this tab's own delete, a cap change, a
    reload); (2) `syncedAt` is one clock for both tables (the max over both) — correct because
    every write stamps now(), and the 2 s slack covers commit-after-now() skew; (3) a
    consumer holding an old snapshot's row objects sees their `.clients`/`.cases` embeds
    re-pointed by the next assemble (our own bookkeeping, same rows) — its LoadSeq repaints from
    the new snapshot anyway.

**R84 (2026-09-07 evening, "optimum performance + structurally sound" — server-side review + build step):**
Four server-side reviewers (RPCs/cron · triggers/RLS/schema · public edge fns · staff edge fns) + one
migration verifier; 13 migrations applied via MCP (all in `db/r84/*.sql`, each with a VERIFY query;
`04_reassign_holdings` was withdrawn in favour of fallback-at-successor-creation inside `02`); 12 edge
functions redeployed from `edge/*-vN.ts` (hash-verified read-back). **THE BUILD STEP (build.js +
package.json + vercel.json buildCommand/outputDirectory=dist): the repo stays readable, Vercel serves
esbuild whitespace+syntax-minified copies (identifiers NEVER renamed — three classic scripts share one
global scope). app.js 2,561 KB → 1,150 KB (gzip 831 → 346 KB). THE HARNESS IS UNAFFECTED: smoke/tests
serve the repo tree, so §A of r81_platform still compares source to source. LIVE-VERIFY CHANGES: the
served SHA-256 must equal `node build.js --hash`, NOT `git show origin/main:…`.** Build output `dist/` is
gitignored; `npm install` (esbuild only) is needed to run `node build.js` locally. Migration numbering:
01–06 S1 (queue fns), 10–15 S2 (views/policies/triggers/grants), 20 S3 (bucket), 30 S4 (ai_usage).
Storage note: `delete from storage.objects` is blocked by `storage.protect_delete()` — retire a bucket by
`update storage.buckets set public=false` and delete objects through the Storage API.

**MERGED BATTERY, R83 (2026-09-07, bug-review round — eight slice reviewers + one adversarial verifier over
the merged diff):** smoke (152) + 88 suites, **7,900 ✓, 0 failures** on the merged tree, `Schema OK`. Five goto
stalls during the run (`r11_ux`, `r13`, `r23`, `r80_ledger` + one baseline `r79_send`) were ALL green re-run
alone — **START `python3 -m http.server 8099` BEFORE a battery; a suite's self-spawned server racing the
previous suite's teardown is what those `page.goto: Timeout` reds are.** Five contract changes, each tagged
`R83` in the suite: `r14` C1/C2 (a SECRET field's VALUE is no longer searchable — R37·K4 and the R73 empty-state
copy win over the R14 replica), `r21` §F (the dashboard's v_alerts read is paged now, so the failure stub must be
chainable: select/order/range/then), `r5_batch5` S3a / `r64_small` §A2 / `r64_retention` §A2 (the bulk rate-end
sweep is hold-aware like the single send — release `email_hold` in the fixture before asserting follow-up
tasks), `r64_retention` §A3c (a hand-seeded successor must carry its source's `rate_end_date` — R58 same-cycle).
Defect classes fixed this round (the ones to grep for next time): `.limit()` whole-book reads still capped at
1,000 (8 sites → readAll), loaders without a LoadSeq guard (9 → guarded), `{ data }` destructures dropping
`error` (6 → dbFail), listeners re-added to STATIC hosts per paint (`#diary-day-lane`, `#data-content`), single-
path rules missing on the bulk path (hold-aware chase tasks, suppression gate on retry-all, cycle-aware
successors, `assigned_to` on bulk stage moves), the AI importer's provenance note counting as contact
(`SYSTEM_NOTE_RE`), UTC month/day bounds (referrals-out, adoption strip, change history), vault search over
secret values, and O(n²) hot paths (pipeline sort key, rateBookSelect, diary clash scan, matcher key recompute,
import preview). Edge: `edge/process-emails-v21.ts` + `edge/unsubscribe-v2.ts` are SOURCE ONLY (not deployed);
the mock's process-emails and `previewComposeEmail` count prior docs/review rows as `sent` only, matching v21.

**MERGED BATTERY, R82 (2026-09-04, CTO run on the merged r82a+r82b tree):** smoke + 88 suites,
**8,052 checks, 0 failures**, zero `MOCK STRICT` throws, and `node db/check-schema-drift.js`
reporting **"Schema OK"** — the mock's strict-mode column registry now provably agrees with
production on every modelled table (see the R82 · CTO section below; that check found a live
production bug on its first run).
  Two reds in the run, both diagnosed and neither a regression: `r11_ux` died on a
`page.goto: Timeout 30000ms exceeded` and is green alone (the documented 2-core infra stall —
it landed on a *different* suite than R81's, which is how you tell infra from code); `r13 §I1`
went red AT MIDNIGHT because it spelled a 1-3 Sep 2026 absence span and the absences panel
lists only "today or in the future" — the row still saved (that assertion kept passing) but was
never rendered, so the delete button the next line clicks was never drawn. **Fixed properly:
the span is computed in Europe/London now.** Its own passing sibling assertion is what proved
it was a fixture bug and not a permissions regression — when a suite half-fails, read which
half. `r73_system` also showed "Target page, context or browser has been closed" — that is the
chunk-budget kill again (it runs ~281 s); keep the foreground chunk budget at **250 s**, not
300+, or a long suite starting late overruns the 600 s Bash cap and is lost mid-run.

**MERGED BATTERY, R81 (2026-09-03, CTO run on the merged r81a+r81b tree):** smoke + 86 suites,
**7,846 checks, 0 failures**, and **zero `MOCK STRICT` throws anywhere** — so the carve moved no
column reference and strict mode is clean against the three-file app, not just the two-file one.
ZERO re-points: not one test file needed changing to merge the two halves. Ops note for the
2-core sandbox: `tests/r78_hands.js` runs ~250-500 s and will be killed mid-run by a foreground
chunk budget under ~600 s — a "Target page, context or browser has been closed" at `mkCase` in
its log is that kill, not a failure; re-run it alone (53/0).

**R81 · A notes — "Platform #2", agent A (`tests/r81_platform.js` 57).** Four items, all
platform — NO on-screen fact changed anywhere. The binding rules, then the map:

  - **CARVE #2: admin/reports-money.js (A1).** The ENTIRE Reports + Money page family —
    everything from app.js's old `/* ---------- Reports ---------- */` marker down to and
    including the R44 reconciliation wiring IIFE (5,841 lines, 245 top-level declarations + 14
    `window.*` verbs: loadReports, loadMoneyPage, every report panel renderer/model, the jump
    nav, the row-cap machinery, the R44 reconciliation, the R80 promoters block) — moved
    VERBATIM to `admin/reports-money.js`. **SCRIPT ORDER IS A CONTRACT AND IT IS PROVEN, NOT
    ASSUMED: core.js → reports-money.js → app.js.** Why reports-money.js loads BEFORE app.js
    (the R78 rule applied in reverse): its own top-level eval touches ONLY core.js's `$` and JS
    globals (AST-verified, both directions — app.js's top-level eval names nothing moved); and
    app.js must stay LAST because its final line calls `init()`, whose awaits resolve from
    MICROTASKS — and microtask checkpoints run BETWEEN classic scripts, so a deep link to
    #reports/#money could reach nav()'s page map (which names loadReports/loadMoneyPage) before
    a script loaded after app.js had evaluated. The R78 declare-before-use / no-duplicate-const
    rules apply across all THREE scripts now. The sandbox hook block (`__setReportsRowCap`,
    `__setOwnerRowCap`, `__bustBoardCache`, `__bustProtCache`, `__reloadSettings`,
    `__r74RateBookCounts`, `__r74AllRepChips`) moved with the family, so those hooks are now
    DEFINED IN reports-money.js (the Test-hooks section's "defined in admin/app.js" for
    `__setReportsRowCap` should be read as "in admin/reports-money.js since R81").
    reports-money.js DEPLOYS (app code — NOT in .vercelignore); r81_platform §A md5-checks the
    served set against the repo and spot-checks one function per moved family on its page.
    ONE load-order accommodation (tagged "R81 · A1" in the file — the dependency the identifier
    audit could not see, because it is a DOM dependency): the R44 wiring block binds at
    DOMContentLoaded rather than at script eval, because #procrates-file / #recon-file are
    CREATED by app.js's eval-time mountDropZone(), which now runs after this file; DCL fires
    only after every classic script has evaluated, so the bind-once semantics are unchanged.
  - **MONEY WAVES (A2), pinned by r81_platform §B: ≤ 2 (measured 2; was 6).** `loadMoneyPage`
    wave 1 = every read that does not need the cases rows (case_tasks + leads + case_events +
    loadCaseExtraColumns + the NEW `moneyQuoteStampsAll()` + `loadProcRates(true)` + the R44
    statements list + the propAddrSupported probe when uncached); wave 2 = the big cases read
    fired TOGETHER with `renderReconPanel(pre)` so the per-line counter read shares the wave.
    `moneyQuoteStampsAll()` reads every quoted case's stamps server-side-filtered
    (`.eq("protection_status","quoted")`) with the feature-detect FOLDED IN (42703 ⇒ {} and
    PROT_QUOTE_SUPPORTED stamped) — the exact superset the old loadQuoteStamps(ids) call gave
    this page. `renderProcRatesPanel(pre)` / `renderReconPanel(pre)` take an optional prefetch
    (the R80 renderClawbackWindow(pre) pattern); every other caller passes nothing and keeps
    the old read-here behaviour byte-for-byte. `moneyLoadSeq` is the R78 seq-guard idiom.
  - **THE BUILD-TAG DEPLOY HANDSHAKE (A3).** sw.js is network-first with NO precache, so a
    deploy window can pair a fresh index.html with stale cached JS (now THREE files) — silent
    breakage. index.html declares inline `window.NX_BUILD_TAG = "r81"`; each JS file ends with
    `window.__nxTag_core` / `__nxTag_reportsmoney` / `__nxTag_app` (same literal);
    `nxCheckBuildTags()` (app.js, top of init()) compares all four: mismatch ⇒ non-dismissable
    `#nx-tag-strip` ("A new version of this app has part-loaded — reloading…") + ONE
    `location.reload()` guarded by sessionStorage `nx_tag_reloaded`; still mismatched with the
    guard set ⇒ the strip stays and says a hard refresh (Ctrl+F5) should fix it, and NOTHING
    loops; a match clears strip + guard. SANDBOX SEAM: `window.__nxTagReload` (reload observer)
    and `window.__nxCheckBuildTags` (drive the compare directly). **THE DELIVERY RULE — ON
    EVERY ROUND'S CHECKLIST FROM NOW ON: any round that edits ANY of index.html / core.js /
    reports-money.js / app.js bumps the tag IN ALL FOUR PLACES.** r81_platform §C asserts the
    four SOURCE-file literals are equal (a partial bump fails the battery at merge time) and
    walks strip/reload/no-loop/heal in-page. The strip exists in the DOM ONLY on mismatch, so
    no DOM-census suite sees it on a healthy load.
  - **dbFail SWEEP #2 (A4).** 75 custom-worded DB-failure toast sites (69 in app.js, 6 in the
    moved reports-money.js — storage upload/signed-url included) now route through
    `dbFail(where, error, customMsg)`: wording BYTE-IDENTICAL (r81_platform §D forces three and
    demands the exact old sentence + the new ERROR_LOG "caught" entry), logging added. PLUS two
    formerly-SILENT write results: the fact-find legacy-token back-fill (a refused update used
    to still present the dead link — now `dbFail("factFindToken")` and the dialog refuses) and
    the R44 import's clean-up delete (failure now logged quietly — the lines toast stays the
    one the user reads; an orphaned statement row blocking re-import is no longer invisible).
    Deliberately NOT converted: XLSX/file-parse errors, ensureXlsx script-load, edge-function
    fetch failures (Outlook/SMS/Automation — not db.from/db.rpc), the 23505 "already imported"
    duplicate-upload guard (the guard working, not a failure), and best-effort case_notes
    side-writes already documented as best-effort. Every converted line carries an
    `// R81 · A4` tag.
  SEAMS, named: (1) the FIRST deploy of R81 itself is the one transition the handshake cannot
  fully guard — a cached pre-R81 app.js has no compare to run (every later deploy is covered);
  (2) a stale loadMoneyPage that loses the seq race can still have painted the statements list
  via renderReconPanel(pre) before the guard bites — same rows either way, cosmetic only;
  (3) moneyQuoteStampsAll reads stamps for ALL quoted cases rather than the visible page's ids —
  a superset read, never fewer rows than before. Battery: everything passes UNCHANGED (the
  carve is verbatim); no re-points were needed anywhere.
**R81 · B notes — strict column mode (`tests/r81_strict.js` 40).** The mock now refuses ghost
COLUMN names the way it always refused ghost tables (42P01) and RPCs (42883): a per-table
COLUMN REGISTRY (union of every seeded fixture row's keys, snapshotted eagerly at load so a
suite that wipes a table can't wipe the schema, plus `STRICT_EXTRA_COLUMNS` hand lists for
tables seeded empty on purpose and for real prod columns no fixture carries) is enforced on
every select-string column (embeds recursed at any depth, `alias:col`/`::cast`/JSON-path
tokens resolved to the real column), every filter/order/`.or()` column (dotted
embedded-resource filters validate against the embedded table), every insert/update/upsert
payload key (and `onConflict` list), and every rpc ARG NAME per known RPC (`RPC_ARGS` —
`reassign_holdings` registers only prod's `(p_from, p_to)`, not the mock body's old
`from_id`/`to_id` tolerance). A violation THROWS synchronously in the caller's stack:
`MOCK STRICT: unknown column '<t>.<c>' — prod would 42703 (add it to the registry if prod
really has it)`. Migration-toggle behaviour is unchanged: a column an OFF migration removes
is still the RETURNED 42703 `{error}` app.js feature-detects on, never a strict throw
(r81_strict §D6 pins that seam). **The only escape hatch is `window.__mockStrict = false`
(default TRUE; set it before or after load). There is deliberately NO per-call allowlist —
fix the caller, or fix the registry; a suite that needs the lenient mock for one probe flips
the flag around that probe and flips it back.** `window.__mock.columnRegistry()` returns the
whole registry (or one table's) for assertions — 28 entries (27 tables + `v_alerts`), 334
columns; §A2 asserts every `__mock.db` table has a non-empty entry, so a table added later
can't arrive with no schema behind it.
  Findings from running the FULL battery under strict (detail in `docs/rounds/R81-strict-findings.md`):
  smoke 152/0 and all 84 pre-existing suites 0 failed (7,597 checks) + r81_strict 40/0 —
  **zero `MOCK STRICT` throws anywhere in the logs**. (`r12b`/`r14`/`r63_docs` hit the
  runner's 900 s wall on the first pass, stalled on a `page.evaluate` with the box idle and
  no strict string in their logs; re-run serially they are green 157/169/74 — Playwright
  flakes on a 2-core box, not strict failures.)
  **(a) app ghost columns: NONE** — every strict violation traced to the harness, not app.js
  (a static sweep of every literal select/filter column in app.js/core.js against the
  registry also came back clean; the sweeper was self-tested against four planted ghosts and
  named all four, so the clean result is a result). **(b) registry/parity gaps fixed:**
  `email_queue.lead_id` is REAL in prod (the leads AFTER-INSERT trigger's `lead_ack` rows
  carry it, the Emails page reads `e.lead_id` — the mock's row shape never had the key, the
  R79-nps_token situation again; now registered AND nulled by applyInsertDefaults on the
  standing parity rule), `case_emails.from_name` (run_watchtower's client_waiting rule reads
  it), the R66 `email_queue` subject/body_html/attachment_path trio (defaulted on app inserts
  but absent from every load-time fixture row, so the row-union alone missed them), and hand
  lists for `duplicate_dismissals`, `error_events`, `saved_views`, `referrals`, `audit_log`,
  the three R44 tables, and `cases.protection_quoted_at`/`_by`. **(c) suite ghost columns
  patched (both commented R81):** r69_polish wrote `email_queue.body` (prod's column is
  `body_html`), r78_hands wrote `sms_queue.body` twice (no such column exists anywhere —
  send-sms composes from `sms_type`). No assertion in either suite changed, only the ghost
  keys. Ops note: the patched `/tmp` copies rule and REPO/PORT hardcoding are unchanged.
**R80 · A notes — "Mine the book", agent A (`tests/r80_protect.js` 58).** The CTO rewrote the
LIVE `get_protection_pipeline` (already deployed): the 250-row cap is now the **BEST 250 —
`ORDER BY score DESC` before the limit** (it used to be an arbitrary, unordered 250 of ~1,531
candidates), each row carries the same shape PLUS `score`, and a NEW companion RPC
**`get_protection_pipeline_total(p_scope)` → `{"total": N}`** reports the uncapped candidate
count. Non-admin callers are FORCED to `p_scope='mine'` server-side. The Protection page became
a worked call list around it. Every contract:

  - **THE SCORE (pinned formula, live + mock + suite all agree):** stage urgency (offer 100 ·
    exchange 95 · application 90 · DIP 80 · fact_find 70 · enquiry 50 · completed 30) +
    warm-quote bonus (quoted +15 · referred +10 · discussed +5) + loan size (loan_amount ÷
    50,000, capped at 20) + 3 when the client has an email. `est_commission` is NO LONGER the
    old status-probability weight: it is the `protection_avg_commission` setting × a loan band
    (0.7 under £100k · 1.0 to £250k · 1.3 to £500k · 1.6 above) — the KPI tile's basis label
    changed with it (r5_batch6 patched, commented R80).
  - **A1a — the honest headline.** `#prot-cap-line` above the table: cap biting ⇒
    "Showing the best 250 of 1,531 opportunities (~£X estimated commission on this page)."
    (total via `toLocaleString("en-GB")`; £ = Σ est_commission over the rows the RPC returned,
    fmtM); total ≤ cap ⇒ just "N opportunities (~£X …)"; a database missing the total RPC says
    plainly that whether the ceiling bites is unknown. The line's `title` explains the score
    formula in words; the `#` cell's tooltip (`protScoreTitle`) spells out each row's own
    arithmetic. **The cap-line £ is the ONE owner-approved exception to the money gate**: the
    RPC scopes rows server-side, so the sum is the reader's own scope by construction —
    `#prot-money-note` says whose money it is per role (adviser wording contains "YOURS" and
    "scoped server-side"; r80_protect §F pins it). The KPI tile + per-row Est. £ stay
    Owner-only exactly as before.
  - **A1b — waves + the session cache.** `loadProtectionPage` = **wave 1: BOTH RPCs in one
    Promise.all**; **wave 2: loadPropContext + loadQuoteStamps + loadClawbackRows in one
    Promise.all** (was 4 serial waves; ≤2 pinned by r80_protect §B with r78_fast's
    instrumentation). The result lives in **`protCache`** for the session: search / status
    filter / scope clicks re-render from it with **ZERO network** (`renderProtectionPage` is a
    pure renderer; `renderClawbackWindow(pre)` too). **BUST RULE: `bustProtCache()` rides R78's
    choke point** — every cases/case_events write (which covers every protection_status /
    gi_status quick-set and every score-moving edit) busts it eagerly, exactly like the board
    cache; `protLoadSeq` is the R78 seq-guard idiom. Sandbox hook `window.__bustProtCache` (a
    suite that seeds via `__mock.seedProtectionBook` bypasses db.from, so the choke point never
    sees it). SEAM, named: a `protection_avg_commission` settings change mid-session does not
    bust this cache — next cases write or reload picks it up.
  - **A1c — R61's STATUS BANDS ARE RETIRED.** The table preserves the RPC's score-desc order in
    every view (filters are stable) — regrouping by status would bury the best candidates. NO
    `tr.prot-band` rows render any more (r61 §D, r65_pipeline E14, r66_comms B21–B24 all
    re-pointed, commented R80). The row verbs: **📞 Log call** (`protLogCall` → the ONE
    `openLogCallModal`, own `panelId: "prot-logcall-panel"` per R75 · A4's both-entry-points
    contract; icon-only in the table cell for the R69 1280 fit — `.prot-actions .btn-sm` gave
    back 3px side padding each; full label on the call-list/GI rows), **Task** (`protCallTask`,
    unchanged), **Email** (`protQueueEmail` — its native `confirm()` is now the house
    `confirmDestructive({danger:false})`: title "Queue the protection intro email?", body keeps
    the principal-approval sentence + R79's held line verbatim while held, ids
    `#ovl-confirm-body`/`#ovl-confirm-ok`; r79_send §D5 re-pointed to press the overlay), and
    the protection/GI **quick-set selects** (unchanged writers `setProtStatus`/`setGiStatus` —
    plain db.from updates, so the audit trigger fires; r80_protect §E2 pins the audit row).
  - **A1d — BULK "Queue protection intro to N".** `#prot-bulk-intro` on the existing S3c bulk
    bar → `bulkQueueProtIntro()`: re-reads the selected cases' client emails (chunked), then a
    house overlay (`#prot-bulk-intro-box`) that names the REAL queue count on its button,
    carries R79's held sentence verbatim while held, and states no-email skips (count + reason)
    BEFORE anything queues. Confirm inserts `protection_offer` rows for exactly the emailed
    clients and drives the SAME scoped `runAutomation({queueIds})` path as the row's own Email
    button — under the hold the rows STAY queued and `sendResultToast`'s held branch speaks
    (r80_protect §C).
  - **A2 — THE GI CALL LIST.** `gi_status` finally has a working surface: `#prot-gi-panel`
    ("GI never discussed") between the completed-book call list and the clawback window — cases
    where `gi_status` is `not_discussed` (the column's only "never started" value; quoted /
    policy_taken / declined / not_applicable are all closed-out) on a GI-applicable kind
    (`caseGiApplies`: purchase / FTB / BTL / remortgage — a product transfer keeps its cover).
    **Derived from the SAME cached RPC rows — zero extra network** (gi_status rides on every
    pipeline row), same score order, scope buttons apply / status drop-down does not, top 25
    shown, honest empty state, and the same cap-honesty sentence as the call list when the 250
    ceiling bites ("Counted within the best-250 pipeline this page holds"). Row verbs: 📞 Log
    call, Task, the GI quick-set (same options + writer as the table's `.prot-gi-set`), Open.
  - **A3 — MOCK PARITY + THE CAP CANARY.** `rpc_get_protection_pipeline` mirrors the rewrite
    exactly: same predicate as ever (stage ≠ not_proceeding; the four OPEN statuses), forced
    `'mine'` for non-admin (T1-5's ownerless quirk kept), score computed per the formula,
    **sort score desc (case_id asc tie-break), `.slice(0, PROT_PIPE_CAP)`** — the one mock RPC
    that now enforces an honest cap — plus `rpc_get_protection_pipeline_total` (same predicate,
    uncapped count). **`window.__mock.protPipeCap`** exposes the cap (= 250) so a suite can
    seed past it and assert the lowest scores fell off without hardcoding it twice.
    **`window.__mock.seedProtectionBook(n)`** (append-only fixture hook, nothing seeded until
    called — no other suite's counts move): n (default 300) deterministic synthetic candidates,
    ~90% completed back book, varied stages/loans/statuses/owners, every 9th client email-less,
    far-future rate ends so retention/alert surfaces stay untouched. r80_protect §A recomputes
    the score for EVERY candidate from fixture ground truth and asserts the RPC's 250 are
    EXACTLY the top 250, with planted hot/cold rows beyond position 250 by fixture order.
  Old-suite patches (all commented R80): r5_batch6 (Est. commission basis label → "firm average
  × loan band"), r61 §D (bands → rank order), r65_pipeline E14 (layout without bands) **and
  §D's send-through precondition** (the R79 hold-off + resend-key rule applied late — its D12
  trio had been red on the R79 base ever since R79's scoped-hold parity landed), r66_comms
  B21–B24 (referred keeps badge/settability/rank, no band), r79_send §D5 (protection confirm →
  overlay body). Everything else in the battery passes unchanged — the full battery was re-run
  to prove it. KNOWN PRE-EXISTING RED, not caused or touched by R80: `r75_diary` §C2 (the
  week-view drag leg) fails identically on the untouched R79 base under early-September 2026
  dates — the drag never registers, the appointment stays put; date-sensitive environment, not
  a contract change. Four other suites (r12b B1, r41 §C1, r42 §D3, r63_tasks A3/B1) fail ONLY
  inside the 23:00–00:00 UTC hour when Europe/London's date is already tomorrow — all four
  re-ran green past midnight UTC; they are the localDateStr-vs-UTC seam, not defects.

**R80 · B notes — "mine the book", agent B (`tests/r80_ledger.js` 87).** Three items, every
contract written down:

  - **B1 — "Promoters never asked" (the referral list).** New block
    **`#adv-block-promoters`** inside `#report-advocacy-panel`, SIXTH after the five R9 blocks —
    the panel's owner-gate is UNTOUCHED (Advocacy stays Owner-only; r9_adv §9 / r42 §B /
    r11_ux R11-C all pass unpatched). MEMBERSHIP: one row per CLIENT whose case carries
    `caseReviewScore ≥ 9` (the panel's ONE score reading — nps_score today), keeping the
    newest-completed scored case; a client is "asked" — and off the list — when EITHER record
    exists: `cases.referral_requested_at` on ANY of their cases (real prod column, stamps when a
    referral request queues; the mock's mkCase + nullable list now carry it, and `queueEmail`
    stamps it on a referral_request queue, best-effort, exactly the review_request shape beside
    it), OR any non-cancelled `email_queue` `referral_request` row. The queue read rides the
    reports Promise.all (plus a clients id/email read and a soft comms_optout read); a FAILED
    queue read ⇒ the list REFUSES to render (`#adv-promoters-empty` says a list shown anyway
    would over-ask). **OPT-OUT MEANS PHONE, NOT SILENCE:** an opted-out promoter is LISTED,
    flagged `.adv-promo-optout` ("opted out — ask by phone"), with the call verb only — the queue
    verb is withheld because v19 would cancel the send; a no-email promoter gets the twin flag
    `.adv-promo-noemail` for the twin reason. `#adv-promoters-phone` says an opted-out promoter
    can still be ASKED BY PHONE. CONTRACT IDS: `#adv-promoters-basis` (names the ≥9 rule and
    BOTH halves of never-asked), `#adv-promoters-asked` (the asked-count exclusion line), rows
    `.adv-promo-row[data-client][data-case]` (`.adv-promo-score` as `9/10`/`10/10`, completed
    date, lender, adviser), Open case button. THE VERBS ARE EXISTING PATHS: `.adv-promo-call` →
    `window.advPromoCallTask` → ONE case_tasks insert titled "Call <name> — thank them and ask
    for a referral", assigned to the case's own adviser, **due tomorrow rolled off a weekend
    (weekendRollYmd)** — protCallTask's exact shape, toast wording included; `.adv-promo-ask` →
    `window.advPromoAsk` → **`queueEmail(caseId, clientId, "referral_request", …)`** — the ONE
    email writer, so R79's holdLine rides the confirm and the held toast ("Email queued and
    HELD — …") rides the result, wording untouched, and the stamp is written by queueEmail
    itself. advPromoAsk adds ONE pre-flight: a `comms_optout` client is REFUSED with a toast
    naming the certain cancellation and the phone (the R13 suppression-pre-flight judgement;
    v19's send-time gate stays the backstop). On success `loadReports()` re-renders and the row
    leaves; the asked-count line takes it over.
  - **B2 — price the unreachable (Data health + one Retention sentence).** The ~90 no-email
    clients are silently skipped by EVERY automation; the missing-email panel now says what that
    costs and orders itself by it. (a) HEADLINE `#dh-atrisk-email` (`.dh-atrisk-line`, directly
    under the h3): "**N unreachable clients** hold **£X** of maturing lending — the automation
    cannot chase any of it: the rate-end reminder is an email, and there is no address to send
    it to." — the £ behind `showMoney()` (non-owner keeps the count and gets "The £ at stake is
    shown to the Owner."), and **THE BASIS IS STATED IN THE LINE** because the funnel's
    £-at-risk model lives inline in renderRetOutcomeFunnel with no reusable helper: the loan on
    the affected clients' in-window completed cases added up, a case with no loan amount counts
    as nothing, "It is not a fee forecast." — Retention's exact value-at-risk reading, named as
    such, never a second money model. WINDOW: `rate_reminder_months × 30` days from
    `localDateStr()` — rateBookSelect's arithmetic, the same edge R78 · B7b bounded the
    gone-quiet badge to, so Data health and Retention agree about which rates are "coming".
    (b) **THE RANK:** the missing-email list is ordered by that £, biggest first (soonest rate
    end breaks a tie; the unpriced majority keeps the RPC's order under a stable sort) — Kim
    fixes the expensive ones first. Affected rows carry **`.dh-rate-tag[data-client]`** ("rate
    ending <fmtD soonest> · £loan", £ behind showMoney), amber badge. Nothing affected ⇒ NO
    line and NO tags. The R77 `.dh-fix` inline-fix rows, counters and tiles are untouched
    around it (rows are keyed by data-client; position is nothing to them). The missing-PHONE
    panel is deliberately untouched — those clients still get every email. (c) The SHORT form
    of the same clause on the Retention gone-quiet summary (`#ret-cold-sub`, same window, same
    loan reading): "N of these clients have no email on file, so every automated chase skips
    them — the call is the only chase there is (£X of maturing lending rides on it … not a fee
    forecast; Data health's missing-email list is where the address gets fixed)." — rendered
    only when it applies; Retention's structure untouched.
  - **B3 — audit coverage: verified and closed.** Mock parity: **`AUDITED` gains `fact_finds`,
    `leads` and `sms_queue`** — production's table-level `audit_row` triggers cover them
    (CTO-verified list: cases, clients, case_tasks, case_notes, case_documents, case_files,
    appointments, leads, settings, profiles, sms_queue, fact_finds, watch_alerts,
    duplicate_dismissals, staff_absences, introducers) and the mock under-mirrored exactly those
    three, so e.g. the R79 fact-find regenerate audited in prod and not here. `email_queue` is
    DELIBERATELY still absent (prod carries `log_email_event` only — the accepted gap in the
    table below; long-standing and not R80's to change). Labels: mock
    `AUDIT_TABLE_WORD`/`rowLabel` (a fact-find is labelled by its case's client; a lead by its
    name; an SMS by `to_phone`) and app `AUDIT_TABLE_LABEL` ("Fact-find" / "Lead" / "Text
    message"). R79 · B1's export scrub already masks `/token$/` values inside audit `changes`,
    so the newly-audited fact_finds token rotations export as "(withheld)" with zero new code.
    FIXTURES (R80 pass, blast radius in the mock comment): Peter Thackeray's scored case gets a
    SENT `referral_request` row (35d ago) + the corroborating stamp (the queue-row exclusion);
    **Bruce Lindquist's scored case gets the STAMP ALONE** (-160d, no queue row — the stamp-only
    exclusion); **Damian Fairhurst joins Chloe/Harold with `comms_optout=true`** (the R79 pair
    contained no promoter; r79_send's `.limit(1)` optout pick still lands on Chloe by insertion
    order); **Yvonne Kerr** (already missing BOTH email and phone, live fact-find case) gains
    the round's ONE new case row — a back-book completed remortgage, rate ending +100d, loan
    £168,000, completed 14 months ago (outside every YTD/monthly figure), **nps_score 9** (so
    she is B1's no-email promoter AND B2's priced unreachable client; the score dates by
    review_requested_at's fallback, 14 months back — outside the 6-month advocacy series), fee
    paid back then, review asked long ago, `rate_reminder_queued_at` stamped +
    `reminder_guarded: true` (the R45 guard shape — the queueing RPC never touches it),
    milestone dates set, protection/GI `declined` — it joins the retention-feed window (+1),
    which every counting suite computes from the DB at runtime.

  **AUDIT COVERAGE (R80)** — the post-R74 verbs, what audits each, and the test pinning it
  (all in `tests/r80_ledger.js` §E):

  | verb | audited via | proven in |
  |---|---|---|
  | bulkMoveStage (bulk stage move) | `cases` update → audit_row (mock: update-path auditRow) | §E1 |
  | single stage move + **stage-move Undo** (`moveCaseToStage` / `undoStageMove`) | `cases` update ×2 — the move and the Undo are BOTH audited, the trail keeps both | §E2 |
  | R76 completion overlay (moveCaseToStage + entry prompt) | `cases` update (stage/completed_at; ticked emails also stamp fee/review columns — audited) | §E3 |
  | diary drag + Undo (`diaryMoveAppt`) | `appointments` update ×2 (move + undo) | §E4 |
  | client merge (fast + keyword paths share the writer) | `cases`/queue-table `client_id` updates, `clients` update (survivor), `clients` delete (loser), `case_notes` insert (the merge note) | §E5 |
  | dup-create-anyway (`#dup-client-create`) | `clients` insert | §E6 |
  | R79 regenerate-link (`#ff-regen` / `#docs-link-regen`) | `fact_finds` update (NEW parity) / `cases` update — token diffs scrubbed on export by R79 · B1 | §E7 |
  | reassign_holdings (book handover RPC) | per-case `cases` update auditRow inside the mock RPC (prod: the `cases` table trigger fires on the RPC's writes — service role does not bypass triggers) | §E8 |
  | R80 · B1's own verbs (advPromoCallTask / advPromoAsk) | `case_tasks` insert / `cases` update (the stamp) — both on the trigger list; the queue row itself is the accepted gap below | §B (behavioural) |
  | **ACCEPTED GAP** — anything touching ONLY `email_queue` (queue/cancel/retry an email; the completion overlay's queued rows) | NO audit_log row in prod: email_queue carries `log_email_event` only, not audit_row. B1's queue path stamps `cases.referral_requested_at`, which IS audited. Pinned as an invariant: `audit_log` never holds a `table_name='email_queue'` row | §E3b |

  Old-suite patch (ONE, commented R80): r11_ux R11-REGRESSION's owner-dashboard height ceiling
  2900 → 2950 — Yvonne Kerr's fixture case is one more genuine row in the Today rate feed
  (measured 2,902). Everything else passes unchanged: the advocacy owner-gate never moved, so
  r9_adv §9, r42 §B, r77_health §A8c and r11_ux R11-C hold as written; the Data-health and
  Retention pins (r77_health, r25, r71_health, r75_queues, r70_retention, r64) compute their
  counts from the DB at runtime and absorb the fixture.

**R79 · A notes — "Trust the send", agent A (`tests/r79_send.js` 91).** Five items around the
same fact: email sending is held pre-go-live, process-emails v18 is deployed, and the CTO ships
agent A's **v19** (a deliverable FILE in this repo — `edge/process-emails-v19.ts`, v18 verbatim
plus four `v19:`-commented changes — and `edge/unsubscribe.ts`) at round close, together with the
migration: `clients.comms_optout` bool NOT NULL default false, `clients.comms_token` uuid (mock
seeds a unique token per client), `fact_finds.expires_at` timestamptz, `cases.doc_token_expires_at`
timestamptz. Every contract:

  - **THE FOUR MARKETING-ADJACENT TYPES (owner decision — binding list):**
    `["birthday_greeting", "completion_anniversary", "referral_request", "review_request"]` —
    v19's `MARKETING_TYPES`, mirrored verbatim in the mock and as app.js's
    `EDGE_MARKETING_TYPES`. Opt-out is honoured for ALL FOUR; all four carry the unsubscribe
    footer. Link expiry is **30 days** (the other owner decision).
  - **A1 — v19 + unsubscribe.** v19's exact four changes: (1) the UNSCOPED candidate query gains
    `.order("scheduled_for", { ascending: true })` (oldest-due first, still `.limit(50)`; scoped
    path unchanged); (2) the send loop RE-READS `clients.comms_optout` at send time for the four
    types — true ⇒ the row goes `status:'cancelled'` with error **exactly
    `client opted out of these emails`**, `results.skipped_optout++`, nothing sends (a failed
    re-read falls back to the joined row's value, never blocks); (3) the four templates append
    one small footer line above the grey house footer —
    "Prefer not to get emails like this? Unsubscribe." linking
    `${FN_BASE}/unsubscribe?c=<client_id>&t=<comms_token>` (comms_token from the already-joined
    clients row); (4) a successful factfind send stamps that fact_finds row
    `expires_at = now()+30d`; a successful docs_request send that CARRIED an upload link (case
    doc_token + site_url) stamps `cases.doc_token_expires_at = now()+30d`. `edge/unsubscribe.ts`
    is public GET `?c=&t=`: constant-time-ish compare against comms_token, sets
    `comms_optout = true`, always answers 200 HTML — a good token gets the friendly branded page
    ("You won't get relationship emails from us again. Emails about your own mortgage are
    unaffected."), a wrong/missing token gets a generic "link not recognised" page with NO
    information leak (same shape, no echo of any client fact).
  - **A2 — the preview IS v19's wording.** `previewComposeEmail(type, row, ctx)` (app.js) is a
    faithful client-side replica of v19's compose(): per type the ACTUAL sentences and ACTUAL
    subject, from the same inputs — per-adviser rules (profile full_name/phone falling back to
    settings; sign-off = the profile's `email_signoff` block, else v19's exact
    `Best regards, / <adviser> / <company>` — `previewSignoffLines` is that ladder), v19's
    property mentions (in-sentence on/for/of fragments vs the standalone `Regarding:` line), the
    docs chase variant, the review reminder variant, the offer-attachment sentence
    (row.attachment_path), the NPS-vs-review-link CTA ladder, and the unsubscribe footer on the
    four types (rendered `.em-prev-unsub`, sentence exactly
    "Prefer not to get emails like this? Unsubscribe."). **RULE: if the edge function's wording
    changes, update this replica in the same commit** — the fold now claims, verbatim,
    "This is the exact wording the send composes." and r79_send §A pins the sentences type by
    type. Dates render via a LOCAL `edgeFmtDate` (en-GB long months — the edge's own format),
    deliberately NOT fmtD; money via `edgeMoney` (Intl GBP). The fold leads with a
    **`Subject:`** line — for a template email that is the COMPOSED subject (the send overwrites
    the stored column), for a stored (custom) body the stored subject; the stored body still
    wins outright (R74's rule). Variant flags (`docChase`/`reviewReminder`) are derived from the
    rows the page already lists (prior non-cancelled same-type row on the case, older
    created_at) — window-bounded by EMAIL_ROW_LIMIT, the one stated divergence from the edge's
    whole-table read. The queue's explicit `review_reminder` rows render the reminder variant
    (they ARE v19's reminder). What the replica cannot mint says so in its own lines: the
    fact-find link stays NAMED not invented (R75 rule), and the fee request's bank lines show
    real values only where settings carry them (Owner) — otherwise one line says the send fills
    them in (bank details are Owner-only at the database). `loadPropContext` gained
    `opts.extraCols` (BASE columns only — the emails page passes
    `rate_end_date,rate_type,rate_percent,broker_fee,nps_token,doc_token`); no-arg callers are
    byte-identical. MOCK-SHAPE: `cases.nps_token` joined mkCase + the nullable list (real prod
    column since NPS capture; null on every fixture row).
  - **A3 — Emails page truth at scale.** **RULE: every chip/summary count on the Emails page
    comes from whole-table `head:true` count queries** (one per status + the queued-due count +
    the since-midnight sent read, all inside wave 1's Promise.all — R78's two-wave budget holds;
    r78_fast §B passes unchanged), never from filtering the newest-EMAIL_ROW_LIMIT window (which
    read ~4× low at seeded scale). `renderQueueChips` takes an optional 6th arg `counts`
    (key→number override; SMS passes nothing and keeps window counts). A failed count read falls
    back to the window figure AND restores the old "at least in the newest 100 rows" doubt; with
    real counts the cap sentence is
    " Only the newest 100 rows are listed below — the counts here cover the whole queue." The
    LIST stays windowed with its honest wording. **Backlog honesty:** due-now > 50 ⇒ the summary
    carries " Sends go out up to 50 per run — at this rate the N due emails take ~X runs (~X days
    at one 8am run a day)." and the healthy branch says the run "sends the oldest 50 of them"
    instead of promising all N. **`#em-morning`** ("Sent this morning", index.html panel between
    `#em-summary` and the list): everything `status='sent'` with `sent_at >=` today 00:00
    **Europe/London** (computed against localDateStr — the two-offset probe), grouped by type
    (`.em-morning-row[data-morning-type]`, count in `.em-morning-n`, first ≤3 recipients named +
    "…and N more"), sub-line `#em-morning-sub`; empty state is honest and, while held, says the
    silence is expected.
  - **A4 — held honesty on per-case sends.** While `emailHoldOn()`, EVERY per-case send confirm
    carries the holdLine, word for word:
    "Sending is currently ON HOLD (Settings › Email sending) — this will queue and wait; nothing
    is sent now." — the queueEmail confirm (fee request, review request, docs request, fact-find,
    rate-end reminder), protQueueEmail's own confirm, and emailOfferToClient (now hold-aware; its
    old hardcoded "Client email is not switched on yet" sentence is gone — when NOT held it
    states the R54 far-ahead parking instead). `sendResultToast(res, queuedMsg, opts)` gained the
    HELD branch — the v18/v19 response carries `{held:true, warning}` — toast, word for word:
    **"Email queued and HELD — nothing sends until the hold is released (Settings › Email
    sending)."** (+ `opts.heldNote` appended). **RULE: no chase task while held** — the rate-end
    7-day follow-up and the fact-find 3-day chase are the two auto-tasks tied to "the client got
    this email"; both are SKIPPED while held (bulk `{bulk:true}` callers included — they share
    the same branches), the confirm's extraLine says so beforehand ("No follow-up/chase task will
    be created while sending is held — the client is not getting this email yet, so there is
    nothing to chase."), and the held toast appends "No chase task was created while the hold is
    on." The fact-find case NOTE is still written (it records intent).
  - **A5 — mock parity.** The mock's process-emails now mirrors v19: (a) **the SCOPED path
    honours the hold** — `{queue_ids:[…]}` under `email_hold ≠ 'off'` answers
    `{held:true, pending:<named due>, warning}` and rows stay queued (this was the repro'd gap:
    a per-case "send now" under the seeded hold used to toast "Email sent ✓");
    **LAST_EMAIL_RUN** is written `{scoped:true, held:true, sent:0}`. The no-Resend-key half of
    prod's gate is DELIBERATELY still not mirrored for scoped sends (documented divergence — the
    hold is the state production lives in). **RULE (extends R76's): a suite that drives a
    per-case send through to "sent" must set `email_hold` "off" AND `__mock.setResendKey(true)`
    first.** (b) the unscoped run sorts due rows scheduled_for-ascending nulls-last and takes at
    most 50 (`considered` ≤ 50); (c) the optout gate cancels marketing rows with the exact error
    string above and reports `skipped_optout`; (d) composeEmail appends the footer sentence to
    `body_lines` and exposes `unsubscribe_url` (client id + comms_token) on the four types, null
    elsewhere; (e) expiry stamping on successful factfind (`fact_finds.expires_at`) and
    link-carrying docs_request (`cases.doc_token_expires_at`) sends. FIXTURES: every client row
    carries `comms_optout` (false) + a unique `comms_token` (agent B's seed lines, byte-identical
    on both branches so the merge is clean); **exactly two rows are flipped `comms_optout=true`
    by an A5 mutation pass — Chloe Pennington (38) and Harold Mainwaring (39)** — chosen off the
    completed book so no drip/count anywhere moves. NOTE: the mock's own composeEmail still
    carries its pre-R79 line-model divergences from v18 (sign-off without "Best regards,",
    docs.html link path) — the app's preview replica follows the AUTHORITATIVE v19 source, not
    the mock's older model; reconciling the mock's line model wholesale was out of scope and is
    named here rather than left to be rediscovered.
  Old-suite patches (all commented R79): r5_batch1 (scoped-send + accept-lead sections state the
  hold-off + key precondition), r5_batch8 (compose-parity leg, same), r64 (H-02 confirm wording +
  MOCK(b) compose parity, same), r12a §D3 (fact-find send path, same), r66_comms §A20–A24 (custom
  send-through, same), r69_polish §D9 (RE-POINTED: a scoped run under the hold now answers
  {held, pending} and touches nothing — the old pin WAS the mock-only gap), r72_admin §D7/D7b
  (composed subject + "exact wording" note), r74_forms §E2c (same note), r75_queues §F1
  (HOUSE_TPL_OPENING is gone — inventory asserted through previewComposeEmail itself; v19
  sentences). Everything else in the battery passes unchanged.

**R79 · B notes — "Trust the send", agent B (`tests/r79_locks.js` 63).** Six items, every
contract written down:

  - **B1 — export without live keys.** `exportScrubTokens(rows)` (app.js, beside EXPORT_TABLES)
    runs on every table's rows BEFORE they touch the payload: any column whose NAME ends in
    `token` (`/token$/i` — cases.doc_token, cases.nps_token, fact_finds.token, clients.comms_token,
    and anything future) has its non-null VALUE replaced with the literal **`"(withheld)"`**; the
    column and the row both survive, so per-table counts still match the database exactly (r13's
    pin holds unpatched). `audit_log` rows get the same rule INSIDE their `changes` diff (a token
    write is audited with old AND new values — both are scrubbed as one). Columns that merely
    CONTAIN "token" (`doc_token_expires_at`) are dates about a token and are kept. The payload
    gains a top-level **`tokens_withheld`** manifest sentence and the on-screen/toast summary
    appends **"· link tokens withheld"**. The vault was never exported and still isn't.
    Withheld tokens are unrecoverable from the file by design — regenerate from the case.
  - **B2 — 30-day links (owner decision).** Migration contract (CTO applies at close; the app and
    mock assume the columns): `fact_finds.expires_at` timestamptz, `cases.doc_token_expires_at`
    timestamptz, both nullable, NO backfill — a pre-R79 link has no expiry and the app says so.
    `LINK_TOKEN_DAYS`/`linkExpiryIso()`/`linkExpiryLine()` (app.js, beside newDocToken) are the
    ONE stamping + wording implementation: every client-side mint — factFind's first insert, its
    legacy-token back-fill, "New blank fact-find", copyDocUploadLink's create — stamps
    `now()+30d` as ISO (fmtD for display only; nothing stores a walked local date). HONEST STATE:
    **`#ff-link-state`** in the fact-find dialog (hidden once status=submitted — the link has done
    its job) and **`#docs-link-state`** under the docs actions, wording exactly
    "Link valid until <date>." / "Link expired <date> — regenerate to send a fresh one." /
    the no-expiry legacy sentence. REGENERATE (staff, house `confirmDestructive`): **`#ff-regen`**
    updates that fact_finds row's token to `ffToken()` (crypto.randomUUID) + fresh expiry —
    saved answers live on the ROW and survive; **`#docs-link-regen`** → `regenDocLink()` does
    cases.doc_token likewise (then `refreshOpenedStamp`, repaint). Both confirms state the old
    link is invalidated BY VALUE ("the current link stops working immediately — the old address
    itself becomes invalid"). Copy buttons and the bearer warning are otherwise unchanged; the
    warning's expiry sentence is per-link honest (stop date / expired / "does not expire on its
    own" only for legacy). MOCK: columns in applyInsertDefaults (fact_finds.expires_at,
    clients.comms_optout/comms_token defaults per the migration — no UI reads the comms pair yet)
    + mkCase (doc_token_expires_at); fixtures: Ellingham's doc link valid (+21d), **Quirke's doc
    link EXPIRED (−3d)**, Osei's legacy (null), fact-find `ff-demo-0002-sent` **EXPIRED (−5d)**
    — the two expired fixtures keep both "regenerate" states permanently on screen.
  - **B3 — bust the board cache after cases-writing RPCs.** **RULE (new, standing): any `db.rpc`
    whose function writes `cases` or `case_events` must call `bustBoardCache()` eagerly at its
    call site** — RPCs bypass R78's db.from write-wrap choke point (runtime-proven: a
    reassign_holdings handover left the board serving the leaver's snapshot). Swept sites:
    `reassignHoldingsRpc` (reassign_holdings) and `runQueueNow` (queue_automated_emails creates
    retention successor cases + stamps rate_reminder_queued_at; queue_comms_extras stamps
    review_requested_at). run_watchtower/mark_tour_seen/the read RPCs write no cases and do not
    bust. Busting is eager (call time, even if the RPC then fails), the wrap's own rule.
  - **B4 — tour resilience.** An outside click NO LONGER ends the tour: a click ON the current
    step's spotlighted target ADVANCES it (last step's target click = Finish, mark_tour_seen);
    any other stray click is ignored (tourClickHandler, still capture-phase). Progress is
    remembered under **`nx_tour_step_<uid>`** — written on every tourRender, cleared ONLY by the
    deliberate exits (Finish / Skip / Escape, the same three that call mark_tour_seen) — so a
    quiet interruption (nav, openModal — both still tourEnd(false)) or a reload resumes at the
    same step; an explicit Retake (`{force:true}`) always starts at 0. No steps added; every
    role's list, the target-vanished skip, and the DB seen-flag gates are untouched.
  - **B5 — what's-new knows who arrived when.** The band's dismissal state is now the per-user
    **last-seen-release marker `nx_whatsnew_last_<uid>`** (an integer, e.g. "79" =
    WHATSNEW_RELEASE) replacing the per-release nx_whatsnew_r72 key — which is still HONOURED on
    read as "seen up to 72". FIRST-EVER sign-in (tour_seen_at null): the band stays hidden AND
    the marker is stamped CURRENT, so day two does not greet a brand-new user with changes
    predating their existence; it stays quiet until a genuinely newer release ships. ENTRIES
    (WHATSNEW_ENTRIES) carry `{rel, roles, text}` — `roles: null` = everybody (the default
    posture), a roles array limits it (the go-live-list clause is owner/admin; R79's export
    clause is owner-only) — an adviser is never shown an owner-only screen's name. The band
    renders ONLY the newest eligible release's entries (a greeting, not a changelog — r11's
    height budget and r69_today §B's phone budget both depend on one line). Suites clearing
    band state must clear the MARKER key now (r72_owner §D7 patched, commented R79).
  - **B6 — explicit sign-out reloads.** `#logout-btn` awaits `db.auth.signOut()` then
    `location.reload()` — the prior user's book (DOM, boardCache, closures) is torn down on a
    shared machine and the login screen comes up on a clean page. ONLY the explicit button
    reloads: the involuntary `!session` path keeps R76 · B4's signed-out strip over open work,
    typed text preserved, no reload — both halves pinned (r79_locks §F; r76_intake unpatched).
    HARNESS caveat: the mock's SIGNED_OUT flag is in-memory and `?as=` re-signs the persona in on
    the fresh load, so the suite pins the NAVIGATION + heap teardown, not the login screen.
  Old-suite patches (commented R79): r72_owner §D7 (dismissal key → `nx_whatsnew_last_p4` =
  current release), r9_docs Amery cleanup (also nulls doc_token_expires_at). Everything else in
  the battery passes unchanged — the full battery was re-run to prove it (r11_ux's owner-height
  budget is what forced the newest-release-only band rule).

**R78 · B notes — "fast and solid", agent B (`tests/r78_hands.js`).** Seven items, every
contract written down:

  - **B1 — every house overlay traps focus.** openOverlay's capture-phase Tab handler now WRAPS
    (it used to only stopPropagation, so focus walked out of "Type DELETE to confirm" into the
    page): the record modal's exact rule — same focusable selector, same `offsetParent !== null`
    visibility test — scoped to `#overlay-modal`'s own controls; Shift+Tab from the first goes to
    the last, Tab from the last to the first, and focus found OUTSIDE the box is pulled to its
    first control. One handler fixes confirmTyped / confirmDestructive / confirmDiscard /
    lost-reason / bulkMoveStage / stage-back / hold-release / promptBulkTask at once. Escape
    still cancels (unchanged). CLOSE-RESTORE RULE: finish() re-focuses prevFocus only while it is
    still `document.contains`-ed; otherwise, in order: the element now holding prevFocus's ID
    (the repainted twin), the open record modal's first focusable (never `.modal-close`), then
    `document.body` (given `tabindex="-1"` — programmatically focusable, never a tab stop).
  - **B2 — the diary gets a keyboard.** `activateDiaryAppts(scopeSel)` runs after each of the
    three diary paints (month `#diary-grid .appt`, week `#diary-week-view .appt-block`, day
    `#diary-day-lane .appt-block`) applying R73's makeActivatable: tabindex 0, role="button",
    Enter/Space → the block's own click → openAppt, whose form re-times/re-dates — the stated
    keyboard substitute for pointer-only drag (DIARY_DRAG_HINT, unchanged). Blocks now carry
    `data-title` (the appointment title, esc'd) and aria-label `Open appointment: <title>`.
    Tab order is DOM order = start-time order. RENDER-side only; no fetch code touched.
  - **B3 — week-on-phone opens on today, with chevrons.** `#diary-week-view` sits inside
    **`#diary-week-wrap`** (index.html), a `.board-scroll-wrap` carrying the board's own ‹ ›
    discs and edge fades via the same `can-scroll-left/right` classes (CSS override
    `.diary-week-wrap` drops the 38px reserved strip; the discs centre on the grid's midline via
    the existing `:not(--table)` rule). `syncDiaryWeekScroll(scrollToToday)` runs after every
    week paint: when the grid genuinely overflows AND `.dw-lane.today` is in the rendered week,
    `scrollLeft` = the lane's content offset minus `.dw-hours`' width. **MEASURE-GUARD:** a
    hidden/unpainted view (clientWidth 0) or a zero-width lane writes NOTHING — one retry on a
    double requestAnimationFrame, then silence. Leaving the week view strips the wrap's
    can-scroll classes (setDiaryViewMode) so no disc floats over the month grid. Arrows step
    `max(160, 70% of viewport)`.
  - **B4 — weekend-aware relative dues (owner decision: SKIP WEEKENDS).**
    `weekendRollYmd(ymd)` → `{date, rolled}` (noon-anchored calendar walk; Sat→+2, Sun→+1;
    exposed as `window.weekendRollYmd` for suites). RULE: a RELATIVE verb keeps its stated
    length, then rolls a Sat/Sun LANDING to Monday; an EXPLICIT date typed/picked in any date
    field is never touched (snoozeTaskTo, the 📅 pick, plain date inputs — and a chip-filled
    date the operator overtypes is theirs). Covered verbs: `snoozeTask` +1d/+3d/+1wk (TOAST
    CONTRACT when rolled: starts `Snoozed to Monday — skipped the weekend`), the case modal's
    Due chips and the log-call `.fu-chip`s (they FILL the visible date box with the rolled
    date), `tomorrowDateStr()` (the No-answer/voicemail call-back prefill), the dateless task
    submit default (toast when rolled: `Task added — due Monday (no date was picked — skipped
    the weekend)`), `protCallTask` ("…added for Monday — skipped the weekend"), and
    promptBulkTask's +3d/+1wk chips ("Today" never rolls). NOT covered, deliberately: playbook
    step offsets (computed schedule, not a pressed verb — playbookDateShift untouched) and
    Watchtower alert snoozes (`snoozed_until` is a reappearance gate, not a due date).
    Old-suite patches (commented R78): r17 §D (expected snooze landings run through the roll),
    r70_calls (call-back due = rolled tomorrow), r75_diary §E3b (same), r12a §D10 (dateless
    default toast/due branch on whether tomorrow is a weekend).
  - **B5 — SMS queue selection parity.** Same selectable statuses as email (`queued`/`failed` —
    `sending` is with the sender and stays untickable, as its per-row Cancel always refused).
    Namespaced contracts: **`.sms-cb`** (data-id, data-status) / **`.sms-cb-gap`** (gutter on
    history rows), bar **`#sms-bulk-bar`** with `#sms-bulk-n`, `#sms-bulk-cancel`,
    `#sms-bulk-retry` (scoped to the FAILED subset, disabled at zero, count in the label),
    `#sms-bulk-clear`. Bulk cancel confirms through the HOUSE overlay — **`#smscancel-ok` /
    `#smscancel-cancel`** (openOverlay; wording says a cancelled SMS never sends, names the
    8:05am run) — writes `status: cancelled` guarded `.in(["queued","failed"])` in chunks,
    case-notes the batch (one insert, "(bulk)" suffix, best-effort and disclosed), one repaint.
    Bulk retry loops the existing silent `retrySms` (re-reads the client's current number).
    Deliberately a MIRROR of the email functions, not a shared template — the email dialog's
    pinned wording must not be one refactor away from an SMS sentence.
  - **B6 — introducer portal reset + honest copy.** `admin/introducer.html` gains
    `#forgot-btn` ("Forgot password?") → `resetPasswordForEmail(email, { redirectTo:
    INTRODUCER_URL })` where INTRODUCER_URL is the introducer page itself (NOT the admin page —
    its staff gate bounces introducers); `init()` now watches for the `PASSWORD_RECOVERY` auth
    event (`type=recovery` hash → wait, exactly app.js's pattern) and `showRecovery()` swaps the
    login card for a new-password form (`updateUser({password})`, then replaceState + reload).
    The login submit handler guards `if (!$("#login-email")) return` — the recovery form has
    taken over (app.js's own guard). Lede corrected: "Refreshed each time you sign in" (it
    fetches once; it never streamed). The invite result copy (app.js) now sends people to
    `/admin/introducer.html` and points at that page's "Forgot password?". UNTESTABLE in this
    harness: the live reset email round-trip and the PASSWORD_RECOVERY event itself
    (introducer.html runs against real Supabase, not the mock) — r78_hands pins the page's
    STATIC contracts (elements, redirect target, recovery handler, copy) only.
  - **B7 — nits.** (a) The case identity card's Loan stat renders a stored `loan_amount` of 0 as
    "—" (fmtM's not-recorded word — the same thing null renders), matching the board card and
    pipeline table which both drop a zero; nowhere that a genuine £0 renders as £0 changed.
    (b) The Gone-quiet "rate coming" badge is bounded to the SAME forward window the rest of
    Retention uses (`rate_reminder_months` × 30 days, rateBookSelect's arithmetic) — a 2099 rate
    end keeps its "next rate ends …" line and its sort position but gets NO amber badge.
    (c) `#locale-note-host` (index.html, with the Today notices) paints `#locale-note` via
    `renderLocaleNotice()` when `window.localeNoticeNeeded()` — Intl's RESOLVED locale ≠ en-GB
    AND localStorage **`nx_locale_note`** unset; "Got it" (`#locale-note-dismiss`) writes the
    key and the note never returns on that browser. NOTE FOR SUITE AUTHORS: Playwright's default
    context locale is en-US, so the note IS present on Today unless the context passes
    `locale: "en-GB"` or the localStorage key is seeded.

**R78 · A notes — "fast and solid", agent A (`tests/r78_fast.js` 71).** Seven items, all
performance/robustness — NO on-screen fact changed anywhere. The binding rules, then the map:

  - **THE core.js / app.js SPLIT (A7).** `admin/core.js` is loaded by a classic `<script>` tag
    DIRECTLY BEFORE `/admin/app.js` in `index.html` (and therefore `mock.html` — smoke.js copies
    the tag through). Classic scripts share the global lexical scope, so the moved declarations
    are visible to app.js exactly as before. **WHAT LIVES IN core.js: strictly pure,
    dependency-free leaf utilities** — the R21/R30 error capture (`ERROR_LOG`, `logClientError`,
    the two global handlers, `window.__errorLog`), R78's `dbFail`, `$`, `esc`, `debounce`,
    `FMT_MONTHS`/`fmtD`, `_localDateFmt`/`localDateStr`/`localMonthStr`, `fmtM`/`fmtM2`, the
    toast machinery (`TOAST_MS`/`TOAST_ACTION_MS`/`toast`), `IN_CHUNK`/`inChunks`,
    `READ_PAGE`/`readAll`. **RULE: a declaration may move to core.js only if it references
    nothing that stays in app.js at DEFINITION time** (call-time references to late globals — ME,
    MY_ROLE, db, OWNER_ROW_CAP — are fine); overlay/modal/dialog code, the prop engine and
    anything page-specific stay in app.js. A duplicate top-level `const` across the two scripts
    is a SyntaxError that kills the whole second script — moving something means DELETING it from
    app.js in the same commit. sw.js untouched (network-first, no precache — nothing to
    invalidate).
  - **dbFail (A6).** `dbFail(where, error[, msg])` (core.js) = the user toast PLUS a
    `logClientError("caught", …, {where, quiet:true})` entry and R30's error_events fingerprint
    (`detail.quiet` suppresses only logClientError's generic toast so the user sees ONE toast —
    the specific one). Default message is byte-identical to the old idiom (`"Error: " + m`,
    including "Error: undefined" for a message-less object); `msg` overrides for the custom-worded
    sites ("Error reading offer: …"). All 79 `toast("Error…")` DB-failure sites were swept.
    **RULE: every NEW DB-failure toast goes through dbFail.** The R76 fact-find "New blank
    fact-find" insert now checks its error (it used to ignore the result entirely).
  - **WAVE BUDGETS (A1/A2/A3), pinned by `tests/r78_fast.js` §B** with in-page db.from/rpc
    instrumentation (40ms added latency; a "wave" = a request starting while nothing is in
    flight): **dashboard ≤ 6** (measured 2; was 14 with ~1,005ms of pure latency at 75ms RTT),
    **emails ≤ 3** (measured 2; was 8), **each diary view ≤ 3** (measured 2; was 3–4). How:
    · `loadDashboard` fires loadProtection / loadBriefing / loadWatchtower / loadUnactioned
      straight off wave 1 instead of after the awaited rate-feed chain (none reads the feed —
      verified). Two orderings survive as CHAINS, not awaits: publishAdviserTaskLoad →
      loadBriefing (R7-5's lead-routing map), run_watchtower → loadWatchtower (T1-11/R55 · F3).
    · `loadBriefing` = wave 1 (RPC + the four never-dependent reads) → wave 2 (failed-rows'
      cases + appt/client/lead lookups) → the briefCaseMeta cases read; merges still run in the
      ORIGINAL order with the ORIGINAL intermediate sorts, so item order (stable-sort ties
      included) is unchanged.
    · **`loadPropContext(caseIds, opts)` gained `opts.clientIds` — a HINT, never trusted**: the
      sibling read fires beside the case read, is FILTERED to the client ids the case read
      proves, topped up if the hint missed any (normally zero extra waves). v_alerts rows, queue
      rows and appointments all carry client_id; no-hint callers keep the exact old two-wave
      behaviour. **RULE: pass the hint where the caller already holds client ids; never
      hand-derive context facts from the hint itself.**
    · `loadEmails`: wave 1 = email_queue + sms_queue together; wave 2 = ONE merged
      loadPropContext over BOTH queues' visible rows (the exact union the two old calls covered,
      so registerClientProps feeds on the same clients) + case_documents + the lead lookup.
    · `loadDiaryRange(start, end, who)` → `{appts, ctx, tasks}` (2 waves) is the ONE fetch layer
      for loadDiary / loadDiaryDay / loadDiaryWeek; the render functions were deliberately not
      touched (agent B owns their internals this round).
  - **THE KPI FLICKER (A1c).** `renderTodayKpis` remembers the last markup it wrote ON THE
    ELEMENT (`row._nxKpiHtml`) and skips the innerHTML write when the rebuilt markup is identical
    AND the row still holds `.kpi` tiles (so renderLoadError's takeover disarms the guard). A
    repeat load over unchanged data writes ZERO times; changed data writes exactly ONCE
    (r78_fast §D pins both). renderTodayKpis is still called twice per dashboard load — the
    second call is what applies the R74 collapse keys on the FIRST load of a session.
  - **BOARD CACHE + THE SEQ-GUARD IDIOM (A5).** `boardCache` = ONE `{cases, stageEntry}`
    snapshot per session (stage entries read over the FULL book so every filter is served);
    `#board-search`/`#board-adviser` re-filter in memory with ZERO network (the Clients-page
    treatment). **THE BUST RULE: any write to `cases` or `case_events` busts it — enforced at
    ONE choke point**, a wrap of db.from's insert/update/upsert/delete for those two tables
    installed beside createClient (top of app.js), so no call-site sweep and no forgettable new
    write path; busting is eager (at call time, even if the write then fails). The R23
    `ownerCapNotice` still reads the cached rows' length — r29_scale's canary passes unchanged.
    **THE SEQ-GUARD IDIOM: a per-page `let <page>LoadSeq` token, `const seq = ++…` at the top of
    the loader, `if (seq !== …) return;` after EVERY await before anything paints.** Applied to
    loadPipeline, loadDashboard, loadEmails and the three diary loaders (one shared
    `diaryLoadSeq` — the newest load of ANY view wins). Use it on any new loader with a
    user-repeatable trigger.
  - **buildJumpNav (A4).** `buildJumpNav(barId, wrapId, sections, visibleFn, opts)` +
    `jumpNavActivePaint(wrapId, attr, chipIdPrefix, key)` are the ONE implementation behind
    buildSettingsJumpNav and buildReportsJumpNav (chip markup, <2-items guard, click = beforeJump
    → smooth scroll → setActive, active-chip scroller nudge). Each page keeps only its own:
    Settings opens ancestor `<details>` in beforeJump; Reports passes `guardOn:"all"` (R74 · A4c —
    a one-panel SECTION keeps its chip) and its section scoping via `filterItems`. Chip ids,
    data attributes, aria and behaviour are byte-identical to the twins this replaced; the
    scroll-spies and offset measurement stay per-page (they genuinely differ).
  - **Watchtower micro-fold (A1a):** the owner lookup + loadMyDataHealthAlerts now run in one
    Promise.all; the owner read carries `client_id` so wtCtx resolves in one hinted wave.
    loadProtection's select gained `client_id` for the same reason. Failure semantics unchanged.
  - **VERIFIED DEAD CODE DELETED (A7):** CSS `.note .nd`, `.note-refile-marker`, `.note-review`,
    `.note-review-detractor`, `.note-review-passive`, `.nowrap-date`, `.sec-sub`,
    `.cs-section-head` + `#case-tasks` (both only lived in the scroll-margin group),
    `.spark-svg` (its `#report-advisers svg` twin stays); `propLineHoldsRun()` (no caller since
    RV-03); 12 orphaned id attributes stripped from index.html (em-bulk-note, the six dead
    money-*-panel ids, report-diag-panel, report-mine-title, report-ref-scope, rev-heading,
    wt-bulk-note — each verified unreferenced in app.js/mock/css/tests before removal; the
    ELEMENTS stay, only the ids went).
  Old-suite patches (commented R78): r24 §D calls `window.__bustBoardCache()` before its
  navigate-away-and-back walk (it OBSERVES the board's select string, which the cache would
  otherwise serve silently); `window.__setOwnerRowCap` itself now busts the board cache (a cached
  snapshot taken under the old cap must not be served under a new one — which is also what keeps
  r23 §D green unpatched). Everything else in the battery passes unchanged — every other change
  is behaviour-preserving by construction, and the full battery was re-run to prove it.

**R77 · B notes — "the owner decides", agent B (`tests/r77_health.js` 75).** Four items, every
contract written down:

  - **B1 — appointment outcomes get their first reader.** `renderApptOutcomes()` →
    **`#report-outcomes-panel`**, Reports §5 Service & quality (last panel of the section; its
    entries were appended to `REPORT_SECTIONS`' quality list and to `REPORT_JUMP_SECTIONS` as
    `["apptoutcomes", "Appointments", …]` — chip id `rep-nav-apptoutcomes`, section-scoped so it
    only paints with §5 selected). **OWNER-ONLY (showMoney)** — per-adviser conduct numbers, the
    same gate as Advocacy's per-adviser scores, and the gate that keeps r42 §B true (an adviser
    still has NO Service & quality section). WINDOW: appointments that have already **started**
    in the last 90 days (`APPT_OUTCOME_WINDOW_DAYS`; boundary walked from localDateStr) — future
    bookings are *pending*, never "unrecorded". CONTRACT IDS: `#report-outcomes-basis`,
    `#report-outcomes-headline` (the FIRST kpi is `#outcomes-unrecorded-kpi` /
    `#outcomes-unrecorded-pct` — "N% unrecorded — the chips on Today record it"; also
    `#outcomes-noshow-n`), `#report-outcomes-table` (one `tr[data-adviser]` per staff_id:
    total / attended / no-show / rearranged / not-recorded (n + that adviser's own %)), and
    `#report-outcomes-noshow-list` (`row-item[data-client]` per client with **2+ recorded
    no-shows**, Open only — no verbs). HONESTY RULES: all-null outcomes ⇒ 100% unrecorded and
    the empty no-show register says it "can only be as good as the recording"; an empty window ⇒
    `emptyState` ("an empty diary, not a clean sheet"); a failed read names itself on the basis
    line. The r12b chips/radios remain the ONE writer; the r12b comment block now points here.
    MOCK: `outcomeSpreadLastMonth()` seeds 11 previous-month appointments (attended ×3, no_show
    ×3 — Ruby Sinclair twice, so the 2+ register always has a fixture row — rearranged ×1, null
    ×4; prod's exact strings) on days 3–25 of the PREVIOUS month, clients reused from
    liveCases[0..5]+RUBY (each already has a newer current-month appointment, so no gone-quiet /
    comms-radar drift), `case_id: null` (a real prod shape) so no case modal list changes length.
  - **B2 — the backup nag runs the export.** The Today banner's button is now
    **`#dash-export-run-btn`** → `window.dashBackupNow(btn)`. THE SPLIT: an **owner** gets
    `exportFirmData()` DIRECTLY — the identical house confirm ("Export the firm's data?",
    `#ovl-confirm-ok`/`#ovl-confirm-cancel`, unencrypted-file warning intact, NOT weakened), the
    same file and the same `last_full_export_at` stamp, then `renderDashNotices()` so the nag
    clears in place (Cancel stamps nothing and the nag stays); a **non-owner** gets
    `nav('settings')` + `goliveJump('#firm-export-panel')` after 700ms — the Data & backup
    section, not the top of the page. The banner itself is STILL owner-only (r13 §A2's pin,
    untouched), so the non-owner leg is a guard, exercised via `window.dashBackupNow()` directly.
    Banner copy: the r13-pinned phrases ("No firm backup has ever been taken", "in N days")
    survive; the tail is now "— the button exports one from here."
  - **B3 — the completed-file audit watchlist.** **`#dh-tile-completedgaps`** ("Completed with
    file gaps · 6 months ▾") + reveal **`#dh-completedgaps-panel`**, **owner-only**
    (`dhCompletedGapsOn = isOwner()`), in the **WATCH band** on the Vulnerable-clients model:
    NOT in `dhReadinessChecks`, NEVER in the headline, NEVER `warn`/amber (the R71
    no-amber-back-book decision holds on a closed file), never folded (no dhFault). MEASURE:
    `caseCompleteness` — the one definition — at the case's pre-completion requirements: stage
    `decision_in_principle` with `objectiveOn:false, waitingOn:false` through the function's own
    gates, leaving exactly the three durable artefacts (document checklist / fact find / case
    papers); waiting-on + expected-completion are progress questions, meaningless on a finished
    case, and the objective is prose. WINDOW: `completed_at` within 6 calendar months, walked
    from localDateStr. The reveal is a READ-ONLY register (newest completion first): client,
    lender, completed date, have/of, missing list, **Open case + Client buttons and nothing
    else — no chase/send/remind verbs anywhere**. The live tile's isLiveStage filter and the
    case modal's hide-chip-on-completed rule (R71) are both deliberately untouched.
    Old-suite patch (commented R77): r74_numbers §E1f's WATCH ground-truth list gains
    `dh-tile-completedgaps` (run as p4; the band's discipline applies to it unweakened).
  - **B4a — inline contact fixes.** The four contact panels — `#dh-missing-panel` (its rows are
    now `.row-item`s like the other three, not a table), `#dh-phone-panel`,
    `#dh-invalid-email-panel`, `#dh-invalid-phone-panel` — carry `dhFixCellClient()`: a `.dh-fix`
    with **`data-client`** (not data-case) + `data-col` email|phone, `.dh-fix-input`
    (type email/tel; the INVALID panels PREFILL the broken value) and the shared `.dh-fix-save`
    delegation. `dhInlineFixSave` grew a client branch: validated by the client form's OWN
    `isValidEmailLike`/`isValidPhoneLike` and refused with the client form's message **verbatim**
    (`"X" isn't a valid email address.` / `"X" isn't a valid phone number — UK numbers need 11
    digits (e.g. 07700 900123).`); the write is `clients.update({col}).eq(id)` — one column,
    nothing else read or sent; an open client modal on the same record is re-baselined via
    `refreshOpenedClientStamp`. Saves run the SAME repair path as the case fixes: row leaves,
    tile decrements — the "N of M" email/phone tiles come down on BOTH numbers, format kept
    (r29 §G still pins `^\d+ of \d+$`) — rollup row, headline, and the panel's own
    "N left in this list" counter (all four panels joined `DH_FIX_PANEL_TILE`).
  - **B4b — the headline's honest reason.** "…to clear before importing" → "…to clear —
    automations and reports read these exact fields." at BOTH render sites (the initial
    `#dh-readiness-headline` paint AND `dhDecrementHeadline`'s rewrite); no suite pinned the old
    tail, and r31/r74's structural pins (`N data-quality issues`, `across N checks`,
    data-total/data-checks) are untouched.

  Pre-existing base failures (verified identical on pristine 3363305 before this round, NOT
  caused or touched by R77-B): r25 §F1 (FORWARD_SUPPORTED already resolved at boot), r19 §C ×2
  (velocity/scoreboard date drift), r12b §B3 diary month has-outcome badge.

**R76 · A notes — "close the loop" (`tests/r76_case.js`).**
Seven items, all on the case/board/diary loop. **A1 · Completed stage-entry overlay** —
`promptCompletedEntry()` replaces the native completed confirm on EVERY interactive single-case
path into Completed (drag, card select/arrow, modal advance/select, gate panel); bulk
(`skipConfirm`) untouched and still stamps now(). Ids are contracts: `#stage-completed-date`
("Completed on", defaults today via localDateStr; `completed_at` is written from it anchored at
LOCAL MIDDAY — `new Date(d+"T12:00:00")` — so no TZ walk shifts the day), `#stage-completed-fee`
/ `#stage-completed-review` (PRE-TICKED — Daniel's decision; each disabled-unticked with its
stated reason when it can't work: no client email, no broker fee, fee already requested/paid,
review already requested, no review link, no bank details — the bank check is the
`has_bank_details` RPC, so on the mock the fee box is live only after the OWNER seeds the three
bank settings; they are owner-RLS'd, seed them as p4), `#stage-completed-rate` (read-only rate-end
line, or the "no rate end date — retention won't chase this case; add it on the case" warning),
`#stage-completed-ok` / `#stage-completed-cancel` (Cancel aborts the move entirely). Ticked boxes
queue through **queueEmail(..., {bulk:true})** — the SAME writer the Actions ▾ buttons use (same
fee/review stamps, same email_queue row; queued only, never sent from here) — and the move toast
names each one in `heldWord()` tense ("fee request email held/queued"); a failure reads "could
NOT be queued (reason)". **RULE (now written down): stage Undo is disabled whenever an entry
prompt wrote data** — ticking either email counts (email_queue + fee/review stamps carry no ids
the undo holds), so a completed move that queued anything offers NO Undo; an untouched overlay
(both boxes dead/unticked) keeps the R74 Undo, and the chosen completed_at is inside its
snapshot. The mock's completion trigger still queues its own `completion_congrats` row — suites
counting email_queue rows on a completion must expect it. **A2 · stale-board guard** — every
single-case move entry that renders a stage passes `opts.expectedStage` (card arrow + card select
bake `c.stage`; board drag captures `dataset.stage` at dragstart via `boardDragFromStage`; the
modal advance/stage-select pass the opened row's stage); after moveCaseToStage's fresh read, a
mismatch aborts with toast "This case moved to <stage word> since this board loaded — refreshing
the board", repaints the board, and returns the new status string **"stale"**. Bulk never passes
it. Board cards now carry `data-stage`. **A3 · fact-find Apply closes its task** — on a
successful `#ff-apply-confirm`, the case's OPEN task titled exactly "Review submitted fact-find"
(trim/case-tolerant match on the fixed trigger string — deliberately NOT
playbookStepMatchesTitle) is completed; toast gains "· closed the review task" and its Undo
reopens exactly that task (never the applied fields). No such open task → nothing changes. **A4 ·
attended → log it** — `toast()` accepts an optional THIRD arg `action2` (`#toast-action-2`,
rendered only when a primary action exists; `#toast-action` stays first-in-DOM and primary, so
old suites keep pressing it for Undo). An outcome flipping to `attended` on a CASE-LINKED
appointment (quick ✓ on My Day, or the editor's radios on save) offers "Log what was discussed" →
`window.apptLogDiscussed(caseId)` → the ONE log-call overlay with panelId **`appt-logcall-panel`**
(third entry point; `ret-logcall-panel`/`cs-logcall-panel` untouched). **A5 · inbound email on
the case** — the timeline's case_emails read now selects `id,triage_status`; an inbound row
renders its snippet under the subject in `.tl-snippet` (esc'd, muted, 2-line clamp) and, while
`triage_status === 'new'`, a `.tl-mark-handled` chip calling `tlMarkEmailHandled(id, this)` — the
same write My Day's Mark handled makes (`markEmailHandledWrite()`, one writer) — which swaps the
chip for "handled ✓" in place; My Day's count agrees on next load, no live sync. **A6 ·
past-booking warning (warn, never block)** — clause text, verbatim in all three places: "This
books into the past — recording something that already happened?". In the booking form it is
`#appt-past-note` (hidden/shown live off the date field vs localDateStr()); on save it joins the
"Appointment saved" toast; a drag onto a past day appends it to the existing Undo toast.
**A7 · natives → house** — (a) the interactive REOPEN of a settled case is now
`confirmTyped({keyword:"REOPEN"})` (same msg text; `#ovl-typed-input` + `#ovl-typed-ok`) —
matching the bulk path's gate; (b) `bulkAssignCases` confirms via `confirmDestructive`
(non-danger, `#ovl-confirm-ok`); (c) the referral thank-you offer is a house overlay
(`confirmDestructive`, non-danger, `#ovl-confirm-ok`/`#ovl-confirm-cancel` — OK creates the task,
Cancel declines) so it can no longer pop behind toasts. Old-suite patches (commented R76:):
r9_adv §3 (a)–(f) — completing now opens the Completed overlay (fire the move UNAWAITED, wait for
`#stage-completed-ok`, press it; the referral question is `#ovl-confirm-body`/`#ovl-confirm-ok`
after the move; the reopen leg types REOPEN into `#ovl-typed-input`; the dialog-message
assertions now read overlay bodies).
**R76 · B notes — "close the loop", agent B (`tests/r76_intake.js` 96).** Five items, every
contract written down:

  - **B1 — run-now honesty + mock hold parity.** Prod's process-emails **v18** enforces the
    global hold SERVER-SIDE: while `settings.email_hold` ≠ `'off'`, a FULL (unscoped) run does
    the queueing RPCs, stamps `last_cron_run_at`, then sends NOTHING and answers
    `{warning, held, pending}`. The client's `runQueueNow` now reads `emailHoldOn()` after the
    queueing step: **while held** it raises a house dialog via `confirmDestructive({danger:false})`
    — ids `#ovl-confirm-title/-body/-ok/-cancel`, body element `#runnow-held-body` — whose
    WORDING RULE is: says the run *queues new automation emails and stamps the heartbeat*, that
    the *N waiting emails stay held*, that *only an Owner can release the hold (Settings › Email
    sending)*, and it must carry **no recipient list**. OK still calls `runAutomation` (queueing +
    heartbeat are the point; the stuck-cron banner clears because the heartbeat moved) and the
    server's held warning surfaces through runAutomation's ordinary warning toast. **While NOT
    held, the classic native confirm ("Send ALL N… Recipients: …") is a pinned contract and is
    byte-for-byte untouched.** MOCK: the full-run path of `process-emails` now matches v18 —
    after queueing + stamping, `email_hold ≠ 'off'` OR no `MOCK_RESEND_KEY` ⇒ nothing sends,
    rows stay `queued`, response is `{held, pending, warning}` (held warning starts
    "email_hold is on — nothing was sent"; key warning is the existing "RESEND_API_KEY not set"
    sentence). `LAST_EMAIL_RUN` is still written ({scoped:false, sent:0, held:true}) so
    `__mock.lastEmailRun()` can testify. The SCOPED path (named queue_ids) deliberately still
    sends key-or-no-key — every per-case send suite drives it and r69_polish §D9 pins it with
    the hold ON. **RULE: a suite that wants the classic consent-and-send flow must set
    `email_hold` "off" AND `__mock.setResendKey(true)` first** (r5_batch1 R5-1 and r69_today §C
    now do exactly that, commented R76).
  - **B2 — the duplicate matcher guards the hand-typed doors.** `dupClientGate(q, opts)`
    (app.js, directly under `findClientMatches`) is ONE shared helper with TWO call sites: the
    New-client modal's Save (create branch ONLY — an edit never trips it) and the New-case
    modal's inline "+ New client…" (exactly once per Save click, before any insert). Trigger
    conditions: it runs the shared matcher over the typed name/email/phone; `match.exact`
    (email/phone/name) ⇒ overlay `#dup-client-overlay[data-match="exact"]` "This looks like an
    existing client — <name> (<why>)"; otherwise the first near match ⇒ `[data-match="near"]`
    with acceptLead's did-you-mean sentence. Buttons: `#dup-client-existing` (modal path OPENS
    the record; inline path ATTACHES the case — label "Use the existing client"),
    `#dup-client-create`, `#dup-client-cancel` (Escape/backdrop = cancel). A clean unique create
    paints NO overlay. Side effect worth knowing: the inline path's old shape could insert a
    SECOND client when a later validation refused the save and Save was pressed again — the gate
    now catches the just-created record as an exact match.
  - **B3 — joint-lead accept is ONE overlay.** `acceptLead` on a joint name (`isJointName`) no
    longer prompts: `#lead-joint-overlay` carries the joint note (`#ljo-note`), prefilled
    `#ljo-first`/`#ljo-last` (K-3's rule kept: an emptied field falls back to the parsed guess,
    per field; a wholly unparseable name still files the raw string), and — when the shared
    matcher has candidates — one radio per candidate (`input[name="ljo-pick"]`, "Attach to
    <name> — <evidence>", exact match pre-checked) plus a "Create a new client" radio
    (pre-checked when there is no exact match); no candidates ⇒ no `#ljo-candidates` block at
    all. `#ljo-ok` proceeds down the EXACT existing accept logic (attach vs create via
    acceptLeadCore); `#ljo-cancel`/Escape/backdrop ABORT: `releaseLead(id)` puts the enquiry
    back in the inbox (contract change — the old prompts couldn't host a real Cancel; r12a §D2b
    now pins the abort). **Non-joint accepts do NOT share the chain — their native
    exact/did-you-mean confirms are untouched** (r5_batch7 §4b pins the wording). PLAYWRIGHT
    note: `window.acceptLead` on a joint lead now resolves only after the overlay is answered —
    suites must fire-and-forget (`{ window.acceptLead(id); }`) and drive the overlay, never
    await the call.
  - **B4 — the signed-out strip.** New element `#signedout-strip` in `admin/index.html` (after
    `#overlay-backdrop`; z-index 120, above modal 50 / overlay 70 / tour 90). On the `!session`
    auth event, `showLogin()` calls `signedOutOverOpenWork()`: when `#modal-backdrop` or
    `#overlay-backdrop` is open it reveals the strip ("You've been signed out — copy anything
    unsaved, then sign in again.") and disables the modal's save/submit buttons
    (`SIGNEDOUT_DISABLE_SEL`, each marked `data-signedout-disabled`). The modal is NEVER closed.
    Non-dismissable; `showApp()` (the real sign-in path) clears the strip and re-enables. With
    no modal open the strip stays hidden. Note the login form sits UNDER the preserved modal —
    a suite signs back in by filling `#login-email`/`#login-password` and `requestSubmit()` on
    `#login-form` (pointer clicks are intercepted by the modal, by design).
  - **B5 — Fix contact offers the retry.** `fixContactOpen(kind, rowId, clientId, attempted)` is
    now the ONE entry point for every Fix-contact link (Emails failed rows, SMS rows, My Day's
    comms_failed items — which now carry `fix_row`/`fix_kind`); it records the originating queue
    row and calls `openClient` fix-focused exactly as before. `openClient` consumes the context
    once (same client + focus set, else discarded). After a successful save, IF the flow was
    fix-focused AND the fixed field (email/phone by kind) changed, the toast is
    `Client saved — retry the failed <email|SMS> to <new address> now?` with a
    **"Retry now"** action (`#toast-action`) invoking the existing `retryEmail`/`retrySms`
    (safe: both re-read the current address). Any other save keeps the plain "Client saved".
  Old-suite patches (commented R76): r5_batch1 R5-1 (hold off + key before the classic flow;
  R5-43 title matches `fixContactOpen(`), r69_today §C (same hold-off precondition), r5_batch7
  §4 (joint did-you-mean now read off the overlay's candidate list; facts unchanged), r12a §D2
  (overlay instead of prompts; Cancel now pins the abort; 115 → 114 — the "cancel keeps the
  guess" fact no longer exists), r68_admin §A5/A9 (overlay + no-prompt assertion; 112-ish → 114),
  r63_tasks §A (accepts the first NON-joint lead — the playbook write is the thing under test,
  the joint flow lives in r76_intake §C).

**R77 · A notes — "the owner decides", agent A (`tests/r77_owner.js` 62).** Four items on the
owner surfaces (Reports money panels walked as p4; capture prompts as p1). Every new contract:

  - **A1a — the forecast meets the target.** `renderForecastBuckets` now also fills
    `#report-forecast-target` (new div in index.html between the buckets and the hint; cleared on
    the non-owner path with the rest of the panel). Inside it, WORDING RULES:
    `#report-forecast-target-line` reads exactly
    `≤30 days weighted £X vs monthly target £T → gap £Y` when the ≤30-days weighted figure is
    short of `settings.monthly_fee_target` (the SAME key the hero/target bar read), and
    `≤30 days weighted £X vs monthly target £T → £Y ahead of target` when it is not — never a
    negative gap. Target unset ⇒ the line is
    "No monthly fee target is set, so there is no gap to read this against — set one in
    Settings › Targets." with `#report-forecast-target-set` (nav('settings')) as the link — no
    invented gap against zero. Beside it, `#report-forecast-none-line`
    ("N case(s) (£Z weighted) has/have no expected completion date") calls the EXISTING
    `toggleForecastNoneList()` — same list, same `#report-forecast-none-toggle` flip. The
    £-target marker on the MI run-rate chart was consciously SKIPPED: the chart scales to its own
    max month, usually far below the target, so a marker would either overflow or force a shared
    scale that squashes every bar (it "fights the chart code").
  - **A1b — expected-completion capture at stage entry.** `stageEntryExpectedHtml/-Patch` add an
    optional `#se-expected` date field to the APPLICATION and OFFER prompts only (Exchange keeps
    its waiting-on-only dialog; DIP/Fact Find untouched). Rules, all pinned: prefilled with the
    case's current `expected_completion_date`; blank writes NOTHING and never blocks; an
    UNCHANGED prefill also writes nothing (so the R74 stage-move Undo survives a Save that
    changed nothing); the question can raise the dialog ON ITS OWN (so "already answered → not
    asked" now means waiting_on AND expected at Application — r65_pipeline §A2 seeds the date,
    commented R77); a case whose date is set is never asked on its own account; the move toast
    gains `· expected completion <fmtD>` only when a write happened. `expected_completion_date`
    joined moveCaseToStage's fresh-read select (base column, no gate). MOCK-PARITY:
    `expected_completion_date` and `lead_source` joined applyInsertDefaults' cases nullable list.
  - **A2a — lead-source capture.** `knownLeadSources()` (beside knownLenders, same softRows
    shape) feeds a new `<datalist id="case-lead-sources">` behind the case form's UNCHANGED
    free-text `lead_source` input: distinct sources on the book, case-insensitively deduped, the
    variant offered is the casing the book uses MOST (tie → first seen). FIXTURES: an R77 pass
    flips exactly ONE "Google" row to "google" and ONE "Website" row to "WEBSITE" (mutation
    only — no new rows, no count anywhere moves, and the original casing stays the majority so
    merged tables read exactly as before).
  - **A2b — lead sources read.** The panel's table moved to `renderLeadSourcesPanel(all, mv)`
    (state `sourcesState`/`sourcesAllTime`, test-invisible) with the Losses panel's exact toggle:
    `#report-sources-scope-btn` ("All time"/"This month") → `window.toggleSourcesScope()`.
    This-month scope line is BYTE-UNCHANGED ("Set the lead source on cases to build this up.
    Scoped to leads created in <label>."); All time = EVERY case on the book (matching Losses'
    choice), scope line "…Every case on the book, all time (N). Sources are grouped
    case-insensitively — “google” and “Google” are one row." Grouping key is trim+lowercase,
    display is the majority casing, "(not set)" bucket kept, columns/convCell (n<5)/owner-only
    Revenue all unchanged.
  - **A3 — the MI coverage guard (never print 3000%).** `renderPipelineMI` counts
    `missMilestone` (per case, earliest missing milestone its stage implies: rank ≥ application
    with no submitted_at, else rank ≥ offer with no offer_issued_date; not_proceeding exempt —
    Data health's dh-tile-milestone rule without its 180-day back-book cut). WORDING RULE
    (verbatim, `.mi-coverage-clause`, a linkish button):
    `date coverage too thin — N case(s) is/are missing application/offer dates → fix in Data
    health`, wired to `window.miGotoMilestoneHealth()` = nav('data') + reveal (never toggle)
    `#dh-milestone-panel` after the page's async render. It replaces (a) any conversion Step %
    whose numerator EXCEEDS its denominator (the row and its count always stay), and (b) the
    median/average cells (one colspan-2 cell; n column kept) of any velocity row with n≤1 —
    but only while missMilestone > 0: a genuinely tiny book with nothing missing keeps its plain
    figures, because the link would have nothing to fix. The funnel CSV carries the guard as
    plain text: `date coverage too thin (N missing dates)`; the velocity CSV still emits raw
    numbers + n. Old-suite patches (commented R77): r20 §B1 (the "300%" cell was pinned — now
    expects the CSV clause), r19 §C (velocity row 4 n=1 → clause; PLUS a calendar-flake fix
    found on Sep 1: group E's this-month completions now carry an explicit created_at one day
    after their completed_at, because the previously-defaulted created_at=now flipped their
    cycle gap positive on the 1st/2nd of any month), r25 §F1 (stale pin, red on the R76 base:
    the boot-time combined probe resolves FORWARD_SUPPORTED, so "still null" became "null or
    true, never false"). Same-day flake also fixed in r12b §B3 (the diary month-grid jump was a
    no-op `window.diaryMonth` write; it now presses ‹ Prev to the month containing the
    appointment).
  - **A4 — business mix by case type.** New panel `#report-mix-panel` in Money & book (index.html,
    directly after the forecast panel — the Reports select has always carried case_kind, so no
    new query), rendered by `renderBusinessMix(all, yr)` from loadReports. Owner-only
    (showMoney(), like its neighbours). One table `#report-mix`: a row per case_kind in the case
    form's KINDS order — Completed YTD (by completed_at on the localDateStr year, same yearOf as
    the KPI tiles) and Live pipeline (the six MI_LIVE_STAGES) — count, broker-fee sum (fmtM),
    average (sum/count, "—" at n=0), plus a Total foot row; a case with no kind keeps its row as
    "(not recorded)", LAST, styled loss-unrecorded. Scope line `#report-mix-scope` names all
    three bases. CSV via `#report-mix-csv` → miCsv (`nexmoney-business-mix-<date>.csv`).
    Jump-nav: ONE new entry `["mix","Business mix","#report-mix-panel"]` in
    REPORT_JUMP_SECTIONS (after forecast, DOM order) and `#report-mix-panel` added to the money
    section's membership in REPORT_SECTIONS — nothing else in either list touched.

**R75 notes — speed round (`tests/r75_diary.js` 102, `tests/r75_queues.js` 153).**
Diary half: **WEEK is the desktop default** (owner decision; storage key `nx_diaryview_<uid>` —
stored choice wins; phone keeps Day). `loadDiaryWeek()`/`renderDiaryWeek()` → `#diary-week-view`
(7 lanes, blocks via `diaryLaneBlocksHtml` EXTRACTED from the Day view — one implementation);
toggle Month | Week | Day; prev/next step ±7 in week mode; legend shows month+week. Today =
NAVY (`.diary-day.today`, `.dw-head.today`; `.has-clash` red still wins). Click-a-slot: month
cell → date-prefilled modal; week/day lane → date + half-hour (openAppt already defaults Who to
the diary filter — T1-14; R72 defaultAssignee paths re-asserted). DRAG: `wireDiaryDnD()` (R65
shape) on `.appt`/`.appt-block` → day cells / week lanes / day lane; month drop preserves
time-of-day, lane drops snap to the half hour; clash → house overlay ("Move it anyway"), never
silent; toast old→new + Undo writes back CAPTURED ISO strings. **Staff filter carries across
views** — `diaryStaffMonthVal`/`diaryStaffDayVal` deleted for ONE `diaryStaffVal`
(day-defaults-to-mine dropped entirely; r34's INITIAL default-to-me contract intact). Day empty
state = `emptyState()` overlay (click-through except the button). **One log-call presentation:**
`openLogCallModal(c, {panelId,…})` — Retention AND the case modal both open the titled overlay
(panelIds `ret-logcall-panel`/`cs-logcall-panel` are suite contracts); the case's inline drawer
is GONE (typing a call note no longer trips the case unsaved guard — by design). Case details:
six `<h4 class="cs-sub-h">` groups (BTL gated on kind OR held values; Waiting on/Solicitor moved
into Dates & progress); `caseLtvPct(c)` + `#cs-ltv` on the identity card; security fold keeps
Name/DOB/Property/Home/Mortgage no./Product ONLY. Queues half: `dropZoneHtml/wireDropZone/
mountDropZone` styled zones over the four file inputs (SAME ids — `#import-file`, `#rev-file`,
`#recon-file`, `#procrates-file`; drop re-dispatches `change`; filename in `#<id>-name`);
`rowPersonCheck()` shared by the Revolution AND AI import paths (person-less rows start UNTICKED
with the reason; edits re-check BEFORE the write); `importAssignToMe` defaults by
`newCaseSelfAssigns()` (advisers ON, admin/owner OFF; `#imp-assign-why`); review lede one
sentence + badges titled in the `#imp-review-blurb` fold; review table sticky bulk-col +
`#imp-scroll-hint`; disabled-empty import buttons with reasons; Revolution panel
`.panel-secondary`. Funnel chips are BUTTONS filtering the ended group by `rateEndOutcomeOf`
(`retOutcomeFilter`; other groups drop out while filtered; `#ret-outcome-filter-note` + "Show
everything"; counts still `rateBookCounts` — untouched); **£ at risk** = sum of loan over
no-outcome rows, same window/scope, behind showMoney(), "not a fee forecast". Gone quiet
(`#ret-cold-*`, renderer `loadRetentionCold`): rows carry loan (showMoney-gated), next rate end,
`phoneActionsHtml` + Log call (calls `retLogCall` → the shared modal); **sort = next-rate-end
ascending** (was silence-length); shared silence sentence once in `#ret-cold-sub`; the clients
embed in loadClientData gained `loan_amount` (original-schema column, no new read). Pipeline
table: `pipeVisibleCols()` — default NINE columns (client, property, stage, days_in_stage,
waiting_on, expected_completion_date, lender, fee_status, assigned); rules: property dropped
when >½ visible rows lack an address, assigned dropped under an adviser filter, the SORTED
column never dropped; `#pipe-cols-toggle` "All/Key columns" (`nx_pipe_cols`) — **suites reading
non-default cells press it first (r24 pattern)**; body renders FROM the column list
(`pipeCellHtml`); `aria-sort` + CSS `↕/▲/▼` (header TEXT unchanged); `#pipe-sorted-by`;
`.bulk-col` sticky left:0 + `.stick-col` left:38px; CSV in `#pipe-table-head`; `#pipe-legend` in
table view. BOARD_CASE_COLS untouched. `previewComposeEmail` map now covers review_request,
welcome, lead_ack, referral_request, birthday_greeting, completion_anniversary + factfind (link
NAMED, not minted; wording mirrored word-for-word into the mock's EMAIL_OPENING — still the
written-down v17 contract); `custom` deliberately absent (stored body wins). `bulkMoveStage`:
the native confirm + "type REOPEN" prompt are now ONE house overlay (`confirmTyped` /
`confirmDestructive`); batch semantics unchanged — suites press `#ovl-confirm-ok`. Mock:
`finishImportRow` keeps data-carrying person-less rows (drops only truly-empty rows). Old-suite
patches (commented R75:): r5_batch9 §1/§3/§5/§6 (Week default; filter carries; the §6 scope
fence re-pointed at the SHIPPED week view), r12b B3/B5 + r13 I2 (press `#diary-view-month`
before reading the month grid — it is unpainted under the week default), r24 B14/C14 (press
`#pipe-cols-toggle` before reading non-default cells), r5_batch2 R5-20 + r63_tasks B7 (bulk-move
overlay: read `#ovl-confirm-body`, press `#ovl-confirm-ok`).

**R74 notes — trust round (`tests/r74_numbers.js` 125, `tests/r74_forms.js` 110).**
Numbers half: **ONE rate-book predicate** — `rateBookSelect()`/`rateBookCounts(feed, rows)` →
{ended, ending, ercOnly, inWindow, ercAll, total}; the definition: in-window (incl. lapsed) OR
erc_outlasts_rate, minus live-retention-successor suppression (`notSelfNag`), scope-filtered,
Today additionally floored at −18mo (R47), all POST-collapse (R7-2). Surfaces: Today KPI
("Rates in the 6-month window"), `#rate-erc-panel h3`, Retention h3 + THREE headed groups
(`.ret-g-ended/-soon/-erc`) whose badges ARE the group counts; chip "6 months + ERC conflicts".
**RULE: any new rate-book count goes through rateBookCounts — never an inline filter** (Today's
KPI was two inline filters missing notSelfNag; that WAS the 13-vs-11 bug). Reports: KPI renamed
"Broker fees outstanding (all stages)" + sibling "Owed on completed cases" (`#report-kpi-owed`,
from moneyOwedModel — never re-derive); attach headers carry basis ("Attach (Aug)" / "Attach
(2026)"); `naDash(why)`/`zeroMoney(n)` — "—" only for not-applicable, £0 for real zeros.
"HELD" wording: `heldWord()`/`cronHealth()` — while email_hold is on every surface says held;
"stuck" survives ONLY when hold off + cron stale; `#em-summary` has three readings (held /
waiting-on-stale-cron / healthy + clock); DH stuck-notice: hold outranks sender. Reports hero
`#report-hero` ("£X earned · N% of target") + money-bases legend inside a closed
`.rep-howcounted` details (suites read it via textContent — innerText is "" in closed details);
scoreboard essay behind `#report-scoreboard-how`; **OVERDUE column dropped from the scoreboard**
(adoption strip + Money still carry it); level-2 report chips are SECTION-SCOPED
(`repSetSection`; membership derived by `repSectionOfEl` walking live section heads; deep links
via `window.repRevealPanel(sel)` — switch section then scroll; both bars sticky with measured
offsets). Data health: headline decrements (`dhDecrementHeadline`) + per-panel "N left"
(`dhSyncPanelLeft`); tile wall = two bands sorted count-DESC — "Counts toward the N" (the
READINESS_TILE_IDS) and "Watchlist — context, not counted"; CLIENTS TOTAL moved to the page sub;
`#dh-key` colour key. Forms half: Settings dirty bar `#settings-dirty-bar` (per-handler dirty
keys; Save routes to the three EXISTING writers; nav-while-dirty asks via `confirmDiscard()`,
bounded to push===true); boolean selects wear `role="switch"` buttons that write THROUGH the
select (selectOption still works); groups `#set-group-blockers`/`#set-group-bank`; export
demoted under Data & backup with an overlay confirm; scroll-spy measures real positions (the
old bug: 0×0 sections inside the collapsed Advanced details); `setFieldHtml()` pairs each field
with its own explainer. Modals: sticky `.modal-topbar` (×) + sticky footer `.modal-actions`;
`markRequiredFields`/`showFieldError` inline errors on client/case/appt forms; DOB badge
suppressed on blank create; `.cs-sticky-actions` pins under the topbar (r65_pipeline E7 reads
the measured strip height). House guards: `confirmDiscard()`/`confirmDestructive()`/
`confirmTyped()` (openOverlay); 10 destructive confirms + the 2 destructive prompts
(hard-delete/merge) converted; **`.btn-danger-solid`** is the ONE addition to the R73 button
system (filled red, destructive dialog confirm); 36 non-destructive confirms deliberately left
native (list in the R74 memo); bulkMoveStage's confirm+REOPEN prompt pair left for R75.
Stage-move UNDO: `autoAddStagePlaybookTasks` returns inserted `ids`; `moveCaseToStage` snapshots
{fromStage, completedAt touch, taskIds}; Undo on the toast ONLY when the footprint is fully
reversible; `undoStageMove` deletes captured ids (NEVER title matches); backward moves offer
"remove the N tasks the earlier move added" (`#stage-back-*` overlay; reopening Completed is
excluded — it has its own confirm). Emails: `previewComposeEmail(type,row,ctx)` renders the
composed house wording for template emails (client-side replica of process-emails' composition —
**if the edge function's wording changes, update the replica**; the fold SAYS it is a preview);
default view = "Needs you" (queued+failed; `EMAIL_QUEUE_VIEWS`, `renderQueueChips` takes
[key,label,test] triples now); `R7_ALERT_LINKS` gained retention_gap + workload
(`gotoStaffOverdue` → My Day All scoped, `data-brief-owner` rows). Old-suite patches (commented
R74:): r11_ux (tile-3 oracle = shared predicate; section-walk chip collection; em-summary
hold-aware; email chips 5→7 + needs-you default), r12a D7 (hold off for run arithmetic), r19 §A
(press the MI pill), r25/r27 A6 (banded wall, no adjacency), r26 E1 (colspan 9), r37 §9c (three
verdicts) + §4 (overlay), r42 §A3 (sticky strips), r5_batch6 R5-17 (domText for closed details),
r63_docs D4, r66_comms C2b, r69_polish D8b ("held and will wait"), r72_admin D7b (preview
renders wording), r62 §A (press All first), r13/r14/r43/r9_docs (overlay dialogs +
`#ovl-confirm-body`), r63_tasks §B2 (answer the residue question), r65_pipeline E7/E7b/E10
(topbar-relative pin).

**R73 notes — UI/UX round (`tests/r73_visible.js` 86, `tests/r73_system.js` 73).** Spec was the
R73 UI/UX panel report (5 personas + design critic; `R73-ui-ux-panel-findings.md` in Daniel's
folder). Layout half: `#briefing-list`/`#unactioned-list` cages → `min(62vh,720px)` via
`applyDashCage(listId,total,unit)` (whole-row cuts, `.dash-cage-foot` "N more ↓" from the
renderer's own counts, `recageDashLists()` on drawer/resize); **My Day bands now TODAY → URGENT →
WORTH DOING** (owner decision — order-sensitive suites updated); `#briefing-group-sub`/
`#leads-accept-bar-sub` behind `Why? ▸` folds (clamps deleted; both are `<div>` now); leads bar
counts the unambiguous set ("Accept 3 unambiguous leads (1 needs you)" via `leadsAcceptSplit()`);
`#wt-bulk-bar` sticky top-0 + height RESERVED (`.is-empty` visibility, NOT hidden — r72_admin
reads visibility now) + Select-all auto-expands folded groups + `.wt-group-sel` "· N selected";
pipeline bulk bar in `#pipe-bulk-dock` sticky bottom AFTER the scroller (keeps its `hidden`
attr — r5_batch5/r71_backfill read it) + paragraph behind `ⓘ`; case modal: `CASE_ACTION_TOP` +
`data-act-tier="top|stage|rest"` + `Actions ▾` overflow (id unchanged) — bar is ONE row 65px
desktop / ≤96px phone; backdrop padding moved onto `.modal`, `scroll-margin-top` on headings/
fields/`#new-note`. **RULE: suites that click a demoted stage action must open `Actions ▾` first
(`r73OpenAction` helper pattern); `actionLocation()`-style checks read `data-act-tier`.** Phone:
44px targets (`.contact-link`/`.row-sms-link` render as Call/Text chips via font-size:0 +
::after — the NUMBER stays in textContent for r70_calls/r64_retention), `cardifyTables(root)` +
`table.mob-cards` (data-lbl per cell) on protection/duplicates/shared-address/waiting-docs
tables; `updateSidenavScrollHint()` re-run from showApp/nav/ResizeObserver; Diary defaults DAY
≤760px when no stored choice; `.ret-month-chips` one-line scroller; KPI fade mask +
`updateKpiScrollHint()`. `wireChipStripOverflow()` chevrons on rep-nav/settings-jump/
reports-jump; Advocacy grid `minmax(min(340px,100%),1fr)` + detractors span 2; board gets
paired ‹/› arrows + scroll-snap. System half: `--focus-ring` double ring + `--focus-ring-dark`
(sidebar) + `.btn-ghost:focus-visible`; `makeActivatable`/`activateAll` on board cards, client
rows, dashboard/DH/Reports KPI tiles (tabindex+role+Enter/Space); `#toast` role=status
aria-live=polite bottom-RIGHT, `TOAST_MS` 4500; **`--muted` = #5b6a7e** (contrast ≥4.9 on all
grounds), `.rate-uplift` literal #b35309 (the `var(--orange-600, fallback)` trap), one amber
overdue badge on Reports+Money, `.adopt-h .count.hot` amber pill; **three button sizes only**
(btn 13.5 / btn-sm 12.5 / btn-xs 11.5 — `.ret-row-chip`/`.appt-quick-btn` are btn-sm;
`.snooze-btn`/`.wt-group-all`/`.vf-*`/`.adv-open-btn` are btn-xs; `.seg-btn` 12.5);
`.btn.scope-active` KEPT as a class but never paints navy — segments sit in `.segment` grey
tracks (index.html wrappers ×6), active = lifted white pill; `.hover-quiet` = 0.75 and sits on
Book review ALONE (Log call is a full button; `.ret-out-chip` full opacity + solid border);
`.prot-actions` 0.75 + `.prot-gi-set` 96px; `.kpi-click` DELETED → `.dq-clickable` everywhere;
emails Cancel is bordered + `.email-cb-gap` reserves the gutter; `.panel-sub { max-width:78ch }`;
`.panel h3:not([class])` (board col heads = `.col-h` H3, diary day cells = `.diary-day-h` H3 —
tag selectors on those no longer match); `td.num/th.num` right-aligned + `syncNumHeaders()`;
**`fmtD` uses a fixed month table — "Sep" never "Sept"; test oracles must NOT use Intl short
months** (r72_admin's was patched); `lang="en-GB"`; `document.title` per page via
`setPageTitle()`; `stageChip()` (= stageBadge canonical) + `stageWordFor()` (My Day keeps
compact text — phone budget); case history enums humanised via `eventEnumWord()`; dashed pill =
ESTIMATE only (vault Shared solid amber, Today purple solid); `emptyState()` component on
clients/pipeline/vault/protection with real Clear-filters; `WT_RULE_LABELS` all 12 filled
(R7_ALERT_LINKS untouched — that's R74). Old-suite patches all commented `R73:` — the big ones:
r11_ux height ceiling 2900; r15/r66_comms read tiers; r64_retention §C1e (quiet = Book review
only, stronger); r68_admin A2c/A3c label re-points; r69_polish B6/B8 (protection cards don't
scroll sideways); r72_admin visibility + Intl-month oracle; r18/r23 `.col-h span`; r36 A3e
`.empty-state`.

**R72 notes — owner + admin (`tests/r72_owner.js` 83, `tests/r72_admin.js` 145).**
Owner side: adoption strip `#report-adoption` on the Reports scoreboard panel (rides its
`showMoney()` gate; roster = TEAM incl. the administrator, NOT `advisingStaff()`): Last active =
max audit_log.happened_at per human actor (90-day window, `.in("actor", staffIds)` — automation
rows carry `actor IS NULL` so the filter excludes them at the database), Cases touched 30d,
Overdue tasks (case_tasks done_at null + due < today, one readAll grouped in JS). Rate-end
outcomes: `rateEndOutcomeOf(caseRow, extras)` → retained (a `retention_source_case_id` successor
reached completed — beats a note) / renewed_elsewhere / sold (both from the 📌 case-note prefix,
matched by `rateEndOutcomeNoteKind()`, never `===`; `property_sold_at` deliberately NOT the sold
source) / none; ONE extra bounded readAll (`readRateEndOutcomeNotes()`) joined into
`loadRetentionRates`' existing Promise.all; funnel `#ret-outcome-funnel` (window = last 366 days,
both feed rows and note-dated departures, Mine/All aware) + row clause `.ret-row-outcome` on
ended rows. Settings `#settings-golive` (8 ordered blocker rows, r42 §J manners, reuses R68's
`emailSendingState` — never probes twice; owner + admin read-only; no jump-nav chip so r37's
pinned chip sets stay); tour steps per role via `TOUR_STEPS_BY_ROLE`/`tourStepsFor(MY_ROLE)` —
`TOUR_STEPS` is a let reassigned by `runFirstRunTour`, machinery untouched, every role ends on
Retention; `#whatsnew-band` on Today (static `WHATSNEW_LINE`, key `nx_whatsnew_r72`, returning
users only, hidden ≤640px by media query — NOT dismissed — to keep r69_today §B's phone budget).
Admin side: `defaultAssignee(c.assigned_to)` on BOTH case-scoped booking paths (`#act-appt`,
`retBookReview`); `#appt-staff` + `#appt-whose-note` + `syncApptWhose()`, save toast names whose
diary. New case: `newCaseSelfAssigns()` — ADVISER defaults to self, admin/owner default UNASSIGNED
(`#case-assign-sub` explains; keyed off MY_ROLE exactly). Watchtower bulk triage: `.wt-cb` per
row, `.wt-group-all` per rule (sibling of the head button in `.wt-group-headrow` — the head is a
<button>, can't nest), `#wt-bulk-bar` Snooze 7d/30d/Dismiss, ONE overlay confirm with one optional
reason (REQUIRED when the batch holds a critical — matches the per-row compliance rule), batched
`.in()` writes via inChunks to snoozed_until/note/by/resolved_at only, ONE repaint. Emails page:
`.email-cb` + preview fold on queued AND failed rows; `emailBodyPreviewHtml()` renders body_html
INERTLY (DOMParser into a detached doc, allow-list rebuild copying ZERO attributes; `<a>` becomes
text + the URL as text — R13's no-live-links rule); `#email-bulk-cancel` (one guarded `.in()`
update + one confirm); Retry scoped to the failed subset (`Retry failed (k)`). DIP joined
`CHECKLIST_BACKFILL_STAGES` (owner decision 28 Aug). Test hook: `window.__wtPaints()` (next to
`renderWatchtower`) counts Watchtower paints. CORRECTION to the R71 note below: `isAdminOrOwner()`
DOES exist (app.js ~645) — the new bulk verbs simply stay ungated like the existing bars.
Old-suite patches (commented R72:): r41 §A2b child-order lock gains `whatsnew-band` (+ §F2 note);
r70_retention §D4b harness fix (await the settle, not the promise — any extra read in the
retention Promise.all wave destroyed the in-page execution context; reproduced at base);
r71_backfill §B DIP expectations; r5_batch2 §7 re-pointed (p1 asserts unassigned, p2 still self).

**R71 notes — back-fill the book + data health (`tests/r71_backfill.js` 95, `tests/r71_health.js` 78).**
Pipeline bulk bar gains `#pipe-bulk-playbook` "＋ Apply stage playbooks" (loops the idempotent
`autoAddStagePlaybookTasks` per case at ITS stage/kind, assignee = the case's `assigned_to`; honours
the `playbook_auto_tasks` setting; pre-flight names terminal / no-steps / already-done skips in ONE
`openOverlay` confirm) and `#pipe-bulk-checklists` 🗂 "Build checklists" (`insertDocItems` +
`docSuggestionsFor(kind).suggested` — the Fact Find prompt's writer — for Fact Find→Exchange cases
with no `case_documents` rows; Enquiry/DIP named as premature; creates rows only, queues NO email).
Playbook steps are now resolved through `playbookStepPlan(stage, kind, {rateEndDate})` and titles
matched through `playbookStepMatchesTitle` (steps may carry `titlePrefix` — the PT Enquiry call step
"Ring client — rate ends <date>" is prefix-matched so the R63 stale rule and idempotency survive the
embedded date). **RULE: never compare a playbook step's `title` with `===` — go through
`playbookStepMatchesTitle`/`playbookStepPlan`.** PT Enquiry set (kind `product_transfer`): Ring client
(due = min(today+3, rate_end−42d) clamped to today, Europe/London), Confirm current lender + balance
(call+1d), Issue recommendation (+7d); website steps gained `notKinds:["product_transfer"]`. Three
Application file steps for every kind: illustration/ESIS +1d, research +2d, suitability letter +5d
(steps, not a gate). `autoAddStagePlaybookTasks` takes `opts.rateEndDate` (undefined = "not looked",
null = "none") and only fetches it when a step needs it; `moveCaseToStage`/`bulkMoveStage` selects
gained `rate_end_date`. — `loadDataHealth()` (~29120) resolves feature gates then issues ALL reads in
ONE `Promise.all` (optional columns stay separate parallel reads, never widened into the main select
— 42703-safety per column). New tiles `#dh-tile-address` / `#dh-tile-loan` (completed, not_proceeding
excluded, protection-only shape excluded via `dhIsMortgageCase` = account number OR `MORTGAGE_KINDS`
— deliberately NOT R45's literal predicate, which is circular for the loan tile) and
`#dh-tile-completeness` "Live cases with file gaps". Fix panels (rate-end, completion date, address,
loan) have inline per-row inputs + Save (`dhFixCell`/`dhInlineFixSave` — single-column update,
`refreshOpenedStamp` only when that case's modal is open, row leaves list, `dhDecrementTile`, named
toast). `caseCompleteness(c, extras)` counts 6 artefacts with a per-stage denominator (objective+
checklist → Enquiry, fact find → Fact Find, files → DIP per `CASE_SECTION_RULES.files`, waiting_on →
Application, expected_completion_date → Offer; unreadable table drops from `of`, never "missing");
modal header chip `📁 File n/m` via two `limit(1)` existence reads added to `openCase`'s existing
opening `Promise.all`. NO pipeline column (r24 `BOARD_CASE_COLS` untouched). Old-suite patches
(commented `R71:`): r42 §J `READINESS_TILE_IDS` + two-clean-tiles-at-rest + `insertNoLoanCase()`
(162→165), r63_tasks/r17 playbook maps gain the file steps + PT gating (counts recomputed, no
assertion weakened), r31 C11 (every seeded live case also has file gaps, so `#dh-tile-completeness`
grows in lockstep and stays on top — C11 now asserts the seeded tile outranks every smaller tile;
C11b still pins the full worst-first ordering). Note: `isAdminOrOwner()` does not exist — bulk verbs are ungated, matching the
existing bulk bar. r25 F1 confirmed failing at base 6a60ed9 (pre-existing, not a date artefact of
this round).

**R70 notes — work the back book.** Two suites: `tests/r70_retention.js` (118 — ended chips, sort
direction, the five reminder-badge states, guard eligibility/clearing, repaint after outcome, ONE
bulk overlay, GI partner) and `tests/r70_calls.js` (94 — chip-only call save + auto call-back,
last-contact clause + "Never contacted first" toggle, outcome chips, tel:/sms:, radar sort+cap).
Things a future session needs to know:

  - **`cases.reminder_guarded boolean` is a REAL prod column** (migration `r70_reminder_guard_flag`;
    1,710 true; exposed on `v_alerts`). It marks R45's import-guard stamps (stamp set, no reminder
    email ever). The mock mirrors it (mkCase + applyInsertDefaults + v_alerts builder) and seeds
    ca017/ca018/ca051 as guarded — **ca018 is no longer a plain stamped case** (r5_batch3 was
    patched for this). Every path that queues a reminder / starts retention / marks reminded clears
    the guard in the same write; the CRON still honours `rate_reminder_queued_at` untouched.
  - **`reminderState(a, feed)`** is the ONE reading of a row's reminder truth (sent / queued-held /
    failed / guarded / marked / pending) and its `workable` gates the Start-retention affordances —
    including `rowOutcomeChipsHtml`'s third chip (merge fix: an entry point to startRetentionCase
    obeys the same rule as the badge-area button; the two OUTCOME chips render regardless).
  - **Default Retention sort is NEWEST-ended first** (`nx_ret_sortdir`, `#ret-sort-dir`; ended3/
    ended12 chips under the existing `nx_ret_month`). Tests seeding row pairs for order assertions
    must make the "upper" row the more recently ended (r70_calls B3d was re-dated for this).
  - New localStorage keys for clear-lists: `nx_ret_sortdir`, `nx_ret_untouched`.
  - `logCallSave` now saves on an outcome chip alone; No answer / Left voicemail pre-fill a
    "Call again" tomorrow follow-up unless the adviser touches the fields.
  - `bulkStartRetentionRun` opens ONE `openOverlay` confirm (`#bulkret-ok`) and passes
    `assumeConfirmed` — no native per-case confirms (r64_retention §A3 patched to assert this).

**R69-HF1 notes — the mock now enforces PostgREST's 1,000-row ceiling.** Production finding (27 Aug,
Daniel's browser): `.limit(20000)` returns **1,000** rows — Supabase's `max-rows` is a hard server
ceiling that `.limit()` can only lower. Every `OWNER_ROW_CAP` / `REPORTS_ROW_CAP` read had been
silently truncated since the back-book import (1,161 clients / 2,015 cases). Three things a future
session needs to know:

  - **`readAll(q, opts)`** (app.js, beside `inChunks`) is now the ONLY way to read a big table: pass an
    already-built, already-ORDERED builder with no limit/range and it walks `.range()` pages of
    `READ_PAGE` (1,000) up to `opts.cap` (default `OWNER_ROW_CAP`), returning `{data, error, count}`.
    Every paged read needs a UNIQUE order — add `.order("id")` after a non-unique sort (`last_name`,
    `updated_at`…); `v_alerts` has no id, so it sorts by `case_id` (one row per case in prod).
    Never pass `.single()` / `.maybeSingle()` / `head:true` builders. postgrest-js 2.110.7 (re-checked on 2.120.0, R153) lets one
    builder be re-awaited after re-setting `.range()` (`set`, not append), which is what readAll does.
  - **`MOCK_MAX_ROWS = 1000`** in `mock-supabase.js` `_runSelect`: `.limit(n)` → `min(n, 1000)`,
    `.range(a,b)` clamped to 1,000 from `a`, no limit → first 1,000, `count:'exact'` stays the true
    total. `__mock.setMaxRows(n)` / `__mock.maxRows()` (0 disables). A NEW read that forgets `readAll`
    now fails `tests/r29_scale.js` (the 2,500-row canary) the way production would.
  - Tests that read ground truth from `__mockDb` over >1,000 rows must page themselves —
    `tests/r29_scale.js` has `window.__readAllRaw(table, cols)` for exactly that; `tests/r23.js`'s
    read recorder wraps `.limit`/`.range`/`.then` and asserts "is PAGED to the cap".

**R69 notes — polish pack.** Two new suites: `tests/r69_today.js` (71 — My Day case folds, Today on
a phone, ▶ Run now on the stuck-cron banner, bounded radar) and `tests/r69_polish.js` (103 — lender
favicons, Protection column clip, Reports table scroll, process-emails v18 probe parity, loan-above-
value Data health tile). Things a future session needs to know:

  - **My Day folded rows are now permanently in the DOM** (`<details class="brief-more">` under the
    primary row, closed by default, holding the case's other rows in full as `.brief-row.brief-subrow`).
    A broad `#briefing-list .brief-row …` selector can land on a hidden sub-row: use
    `.brief-row:not(.brief-subrow)` for "a primary row". `innerText` stops at a closed `<details>`, so
    text-count assertions still see only the primary rows. Band header = bare number in
    `.brief-sec-n` (r61 sums it) + `.brief-sec-unit` "rows · N items". Leads are never grouped.
  - **`runQueueNow(btn, after)`** is the ONE run-automation path (Emails `#run-now-btn` and the Today
    banner's `▶ Run now` both call it). It queues before it asks — inherited behaviour.
  - **`loadUnactioned`** reads are capped at `OWNER_ROW_CAP` (cases ordered oldest-touched first);
    `#unactioned-cap-notice` says when the cap is hit.
  - **Favicons:** `lenderDomain()` memoises one canonical domain per lender name; `LFAV_DEAD` (module
    scope) remembers domains whose image errored and later paints emit no `<img>` at all. Two surfaces
    painted at different times can therefore differ by a whole `<img class="lfav">` — r64_retention §D2
    strips the tag on both sides for that reason.
  - **Protection table**: rows are `.prot-row`; the two sentence columns (`.prot-col-case`,
    `.prot-col-status`) wrap instead of the table sticky-scrolling, so rows are taller at 1280.
  - **Reports tables** are wrapped in `.table-scroll` by `wrapReportTables()` off a MutationObserver on
    `#page-reports` (debounced, idempotent).
  - **Data health** gained `#dh-tile-ltv` (loan above property value) + `#dh-ltv-panel`; it is in
    `READINESS_TILE_IDS` (r42 §J4, 12 tiles). Fixtures: ca015 (127%) and ca004 (102%).
  - Old-test patches, all commented: r5_batch3 (fold summary wording + primary-row selector), r42 §J4
    (12th readiness tile), r64_retention §D2 (favicon normalisation).

**R68 notes — admin fast paths (agent B).** One new suite: `tests/r68_admin.js` (112 checks —
§A accept-all leads, §B duplicate-merge fast path, §C protection-gate chips, §D palette verbs).
No old test changed. Things a future session needs to know:

  - **`acceptLead` is now a wrapper around `acceptLeadCore(lead, {assignTo, firstName, lastName,
    jointNote, client})`** plus `claimLead(id)` / `releaseLead(id)`. The core does every write
    after the decisions and RETURNS `{caseId, warnings[], welcomeId, …, error}` — it never toasts
    and never calls `runAutomation`; the callers do (single accept: one scoped send; accept-all:
    ONE scoped send for the whole batch). Single-accept behaviour is byte-for-byte what r5_batch7
    / r12a expect.
  - **Accept-all seeds its own leads.** `tests/r68_admin.js` parks the fixture's four `new` leads
    as `discarded` and mints six of its own on the page under test, because adding new leads to
    `mock-supabase.js` would move `lead_slow`, My Day and Lead-response counts in a dozen suites.
    Round-robin order is asserted against the app's own "· lightest load" marker.
  - **`#leads-accept-bar`** is its own element between `#briefing-date` and `#briefing-list`
    (the briefing's row count is unchanged). Hidden below two new leads.
  - **Merge fast path** (`openMergeClients`) applies ONLY when same email (case-insensitive) AND
    the loser has zero cases AND the surnames do not differ — a household sharing an inbox
    (the Merricks fixture) still gets the typed keyword.
  - **The protection gate** now passes `{revealProtection:true, gateTo:targetStage}` to
    `openCase`, which renders `#prot-gate-chips`; a chip writes `protection_status` and re-runs
    the same stage move. The bulk-move blocked bucket is unchanged (still a native confirm).
  - **Palette verbs** are `.palette-row.palette-verb` rows with `data-verb`; `>` at the start of
    the query shows actions only. `PALETTE_VERBS` is a top-level const (15 rows, owner-gated
    Monday money via `when`).

**R68 notes — MI + settings (agent A).** One new suite: `tests/r68_mi.js` (126 checks, §A–§E —
the adviser's own target on Reports › My numbers, the Change history CSV, the Email sending
status strip, the Today ops strip, the protection referral partner setting). Four things a
future session needs to know:

  - **The mock now seeds `settings.email_hold = "on"`**, which is what production actually
    holds. It is the first row in the harness that ever mattered to a screen (nothing read the
    key before R68), so a suite that expects email to be releasable must write `"off"` itself.
    `settings` therefore counts 49 rows rather than 48 — nothing asserts that number directly
    (r13 compares the export against `__mock.counts()`, both derived from the same DB).
  - **`process-emails` grew a SAFE-PROBE branch, and it is checked FIRST.** An invoke with
    `{queue_ids: []}` names zero rows and returns `{held, pending, warning?}` without queueing,
    sending, failing or stamping `last_cron_run_at` — and, deliberately, **without touching
    `LAST_EMAIL_RUN`**, so opening Settings can never clobber what `__mock.lastEmailRun()` says
    about the last real run. `warning` carries "RESEND_API_KEY not set"; app.js keys off that
    substring.
  - **A new harness flag: `MOCK_RESEND_KEY`, default FALSE** (production has no key), read only
    by that probe. Flip it with `__mock.setResendKey(true)` / read it with `__mock.resendKey()`.
    It is a server secret, not a settings row, which is why it is a flag and not a fixture.
  - **A new SANDBOX-ONLY app hook: `window.__reloadSettings()`** (defined beside
    `__setOwnerRowCap`, so it cannot exist in the shipped app). Production re-reads `settings`
    at sign-in and after a Save; a test that nudges a row — an adviser fee target, the email
    hold — needs that refresh without owning the Save button. Note that an ADVISER cannot write
    to `settings` at all (the mock enforces the real owner-only policy), so seed targets by
    mutating `__mock.db.settings` directly and then calling this.

  Three deliberate patches to old files, all commented in place: `tests/r41.js` §A2b's locked
  `#page-dashboard` child order gains `ops-strip` (one entry, between `dash-notices` and
  `today-heading` — R11-1's heading → numbers → briefing adjacency is untouched, which is why
  the strip went above the title); and `tests/r42.js` §H8 + `tests/r9_docs.js` follow the
  document-chase caveat's new wording ("Requires email sending to be **working** — see the
  Email sending status at the top of this page" instead of restating "a verified From address
  and a Resend key"). No assertion was weakened in any of the three.

**R65 notes — Watchtower: two new checks and one that now counts clients.** The mock's
`run_watchtower` mirror goes from TEN rules to TWELVE, and rule 5 changes shape:

  - **`offer_before_completion`** (per case, dedupe `offer_before_completion:<case_id>`) — a case
    at `offer` or `exchange` with BOTH `offer_expiry_date` and `expected_completion_date` set,
    where the offer expires FIRST. `crit` once the offer itself is within 30 days, else `warn`.
    Fixture: `ca058` (Gareth Pollard) already carried an offer expiring in 10 days against a
    completion 27 days out, so it fires there and nowhere else — every other live offer in the
    book expires after its expected completion, which is the right way round.
  - **`erc_before_completion`** (per case, dedupe `erc_before_completion:<case_id>`) — a LIVE
    case with a `retention_source_case_id` whose SOURCE has an `erc_end_date`, completing inside
    it. Always `warn`. Fixture nudge (see the `(g) R65` block beside the other watchtower fixture
    nudges): the first live retention successor's source gets `erc_end_date = rate_end_date`
    (EQUAL, so `v_alerts.erc_outlasts_rate`'s strict `>` is untouched and no ERC-conflict list
    anywhere gains a row) and the successor an expected completion 25 days before it.
  - **`email_unanswered` is now PER CLIENT** — dedupe `email_unanswered:c:<client_id>`, title
    `Client email unanswered: <sender>`, detail `N message(s) waiting · latest "<subject>"
    received DD Mon HH:MI`, `case_id` = the LATEST message's case. An email with no `client_id`
    keeps the old per-email key. In the stock fixtures this takes the open `email_unanswered`
    count from 3 to 2 (Ruby Sinclair's two, across two cases, are one row now), so the whole
    book's open alerts read 26 rather than 25.
  - **Rules 11/12 print British dates, not ISO** — `DD Mon YYYY` (and `DD Mon HH:MI` for the
    email timestamp), Europe/London, matching production's `to_char`. app.js's
    `humanizeAlertDates()` only rewrites whole `YYYY-MM-DD` substrings, so these pass through it
    unchanged; a test asserting alert copy must expect `05 Sep 2026`, not `2026-09-05`.
  - **App side:** `WT_RULE_LABELS` (app.js, beside `wtGroupLabel`) is the first written label map
    this panel has ever had — three entries only ("Offer expires before completion", "Completing
    inside old ERC", "Client emails unanswered"), because those three titles use `"<what>: <who>"`
    and the group-label heuristic has no `" — "` to split on. Every other rule still names itself
    from the data. `WT_GROUP_UNIT` makes the email group's header tooltip count *clients waiting
    on a reply* rather than *alerts*. Neither new rule is in `R7_ALERT_LINKS`: the case IS the
    destination, and the row's own Open button already goes there.
  - `tests/r13.js`'s `PROD_RULES` list was extended with the two new names — its J1 assertion
    ("every rendered group's rule is one of the ten") would otherwise fail on the new groups.

**R64 notes (2026-08-26).** One new suite: `tests/r64_retention.js` (88 — §A the Retention
rates panel's bulk bar, §B the month chips, §C the workable row, §D drawer parity, §E every
persona). It required ZERO repairs to any pre-existing suite. Three things a future session
needs to know:

  - **A NEW localStorage KEY: `nx_ret_month`** — the Retention page's month window
    (`"ended" | "this" | "next" | "3mo" | "all"`, default `"all"` = the page's pre-R64
    behaviour). Any suite that depends on the rates panel showing its whole feed must clear
    it alongside `nx_ret_scope`; `tests/r38.js`'s `NX_KEYS` list and `tests/r64_retention.js`'s
    own list are the two places it is cleared today. It is a WINDOW, not a scope — it composes
    with Mine/All rather than replacing it.
  - **`renderRateErcRow(a, feed, opts)` takes a third argument now.** With no `opts` (Today's
    Rate & ERC drawer) the markup is byte-for-byte what R38 §C proved; `opts.page` adds the
    `.ret-cb` checkbox, the `.ret-row-acts` chip cluster and the `tel:` link. `§D2` proves the
    parity directly: it lifts `.ret-cb`/`.ret-row-acts` out of a page row and string-compares
    the result against the drawer's row for the same case (normalising only the lender
    favicon's runtime `style="display: none;"`).
  - **The case modal's Log-call panel is now three shared functions**, not inline markup:
    `logCallPanelHtml(c)` / `wireLogCallPanel(root, handlers)` / `logCallSave(root, c, hooks)`.
    Same ids (`#cs-call-note`, `#cs-call-prot`, `#cs-call-fu-title`, `#cs-call-save`, …), same
    order of writes, same copy — so `tests/r5_batch2.js` and `tests/r12b.js` are untouched. The
    Retention row's "📞 Log call" opens that same panel inside an overlay whose wrapper id is
    `#ret-logcall-panel` (deliberately NOT `#cs-logcall-panel`, so `hasUnsavedLogCall()` cannot
    mistake an overlay for an open case modal).

**R64 notes — the three small items (M5 / M9 / L5).** New suite `tests/r64_small.js`
(93 checks, §A–§D). §A the far-out guard on the BULK rate-end reminder: a rate more than
274 days out is now named in the confirm under its own ⚠ "Too early — rate ends in more
than nine months (not queued)" block and is NOT queued (the single-case `#act-reminder`
send WARNS in the same words and still sends if you accept; `markRateReminded` is
untouched — it is not a send). §B `nx_clients_adviser`: the Clients page's adviser filter
now defaults to `ME.id` for non-admin/owner staff, "all" for the Owner and the
Administrator, and persists — **add this key to any suite's localStorage clear list**.
§C `client_quiet_months`: the gone-quiet window is a numeric setting read through ONE
function (`clientQuietMonths()`, default 6 when absent/blank/zero/rubbish); the comms
read window (`clientCommsWindowDays()`) follows it and never drops below the original 210
days. The mock seeds `client_quiet_months: "6"`, so every pre-R64 figure is unchanged.
TWO deliberate patches to old files, both commented in place: `tests/r5_batch5.js` §S3a's
FIXTURE picker now asks for four cases whose rate is within 274 days (two of the four it
used to pick are Offer/Exchange rows carrying the NEW mortgage's five-year fix, 59 months
out — exactly the emails M5 exists to stop; no assertion was weakened, the suite is still
79/79), and `tests/r37.js` §4a/§4e read `clientQuietMonths()` instead of
`CLIENT_SEG_CONTACT_MONTHS` because the starter view's name now comes from the setting
(same value, 6). Nine other suites gained `"nx_clients_adviser"` in their key-clear array
only. Merge-time patch: `tests/r18.js` §C widens the Clients adviser filter to "All advisers"
before measuring the 100-row cap (the page now opens on the adviser's own clients).

**R63 notes (2026-08-26).** Two new suites: `tests/r63_docs.js` (74 — chase-count rule, the
mock's `auto_stage_comms` mirror, bool10 "on", SMS-cron copy, the Fact Find checklist prompt)
and `tests/r63_tasks.js` (99 — playbook tasks written on lead accept and on every stage move,
the `playbook_auto_tasks` switch, the stale earlier-stage task rule in the header / task list /
radar, the Mine-scope lead default). Two OLD suites carry deliberate contract patches, each
commented in place: `tests/r9_docs.js` (chase ground truth = extra `docs_request` rows, because
`docs_chase` is not a production email type) and `tests/r9_adv.js` (§R9-1(d) counts only
thank-you tasks, because a move to Completed now legitimately writes the Completed playbook).
**Mock-parity rules added this round:** (1) every `email_type` the mock writes MUST be a member
of the production enum (`docs_chase` was not — chases are further `docs_request` rows); (2) the
mock now mirrors production's `auto_stage_comms` trigger on every case update that changes
`stage` (stage emails gated on their settings, accepting "1" OR "on"; the solicitor-chase task
at Exchange), so a suite counting `email_queue` / `case_tasks` rows after a move sees those rows;
(3) the `bool10` settings (`auto_*`) are "on" when the value is "1" OR "on" — production seeds
'on', the Settings form writes "1". `tests/r44.js` / `tests/r48.js` need
`/tmp/r44/node_modules/xlsx/dist/xlsx.full.min.js` (`cd /tmp/r44 && npm i xlsx@0.18.5`).
Known date-dependent flakes not fixed here: r12a D11, r12b B5 (both around the fixture's
"Protection review" appointment on the 27th), r25 F1 (pre-existing since the R55 boot probe).

**Full battery: 4,655 checks run, all green.** (`tests/r48.js` — 119 checks,
§A–§I, new this round — required ZERO repairs to any pre-existing suite: the
full battery was re-run to completion, not assumed, and all 48 pre-existing
`tests/*.js` files plus `smoke.js` passed at their exact pre-R48 counts,
unedited — see the "R48 notes" section below. The R47 test pass pinned a
real one-line inconsistency in the `ercFlags` KPI tile — the tile above the
rate tile was not floored while its drawer was; it was fixed in the same
round, so §D3 now passes and the suite is 44/44.)
`tests/r9_docs.js` included (255/0), `smoke.js` 152/0. R47 Gate 0 shipped two
independent day-one fixes from the post-import red team, both `admin/app.js`
+ `admin/mock-supabase.js` only (the SQL floor was already migrated to prod;
no `index.html`/`admin.css`/schema change here) — **Bug A**, a rate-recency
floor (`RATE_ACTION_FLOOR_DAYS` ≈ -548 days / 18 months,
`rateWithinActionFloor(a, on)`) on the "today" rate surfaces: My Day's `get_briefing`
rate_urgent block (mirrored inline in the mock), the dashboard KPI strip's
"Rates ending" tile, and `buildRateErcFeed`'s new `opts.recentOnly`, which
the dashboard drawer (`#alerts-rateerc`) passes and the Retention page
(`#ret-rates-list`) deliberately does NOT — the full lapsed recovery book is
the Retention page's whole purpose and must stay un-floored; and **Bug B**,
`isSystemProvenanceNote()` (`/^\s*SB-IMPORT-\d/`) teaching `loadClientData`'s
"last contact" map to stop counting the back-book import's own provenance
notes as client contact, which feeds both the Clients-page cold segment and
the Retention-page cold panel from the one shared builder (`clientDataCached`/
`coldClients`). `tests/r47.js` (44 checks, §A–§G — see the "R47 notes"
section below) required repairing ZERO pre-existing suites: the full battery
was re-run in full (not assumed, every one of the 47 files watched to
completion) and all 47 pre-existing `tests/*.js` files plus `smoke.js` passed
at their EXACT pre-R47 counts, unedited. That is exactly what the round's own
shape predicts, confirmed by grep before a single test was written: the base
fixture's oldest `rate_end_date` is only 132 days in the past (nowhere near
the 548-day floor) and contains zero `case_notes` bodies matching the
`SB-IMPORT-` prefix — so neither fix moves a single existing assertion; both
bugs only ever mattered against the real back-book import (production) or a
fixture a test deliberately seeds to be old/system-noted, which only
`r47.js`'s own §A–§D/§F/§G now do. The R47 test pass found a real, precise
inconsistency in the round's OWN diff — reported, then FIXED the same round
(one line, so §D3 passes and the suite is 44/44) rather than papered over:
`renderTodayKpis`' first R47 edit touched only its `ratesSoon` line
(the "Rates ending" KPI tile); `ercFlags` (the "ERC outlasts rate" tile, fed
by the SAME `alerts` array and linked to the SAME drawer via
`kpiGoto('erc')` → `#alerts-rateerc`) never gained `rateWithinActionFloor`.
So an ERC alert on a rate that ended years ago is correctly excluded from the
drawer (`buildRateErcFeed`'s own `ercFlagsAll` IS floored under
`recentOnly:true`) but is still counted by the tile sitting directly above
it — click the tile, get one fewer row than promised, the exact "badge
counts rows the list does not show" shape `app.js`'s own W-16 comment
already names two lines above the very code this round touched. The other
direction was checked and is clean: a LIVE (future-ending) ERC alert is
never wrongly dropped by the floor, on either surface (`r47.js` §B3/§B4,
§D4a/§D4b) — `rateWithinActionFloor` only ever excludes the past side. The
Retention-page side of the split was also checked and is clean: the same
old-ended case that the dashboard KPI/drawer correctly excludes is still
shown on the Retention page (`r47.js` §C4), proving `recentOnly` did NOT
leak onto the one surface it must never floor.

Current green counts (end of round 23; r21/r22 were never committed to this
checkout and are excluded from the run list and the count below). r8_touch/
r8_rev/r11_ux still carry the 151/176/123 figures the R13 note below already
flagged (fixture-derived counts, unrelated to R15/R16/R17/R18/R19/R20/R23 —
see "compute test expectations from fixtures at runtime" in Standing rules);
every other pre-existing suite's count is unchanged by R18, R19, R20 or R23
— R20 needed exactly ONE existing-suite edit, a one-line selector fix in
`tests/r19.js` (see the R20 notes below for exactly why — a real, precise,
non-masking fix, not a work-around) — every other existing suite (through
R23, re-run in full: r18/r19/r20/r13/r12b regression-checked green with
unchanged counts) passed completely unedited (see the R18 and R19 notes for
why those needed none at all: R18 is scale/perf hardening behind selectors
nothing else asserted the old shape of, and R19 is new owner-gated Reports
content that no earlier suite reaches; R23 is the same story again — see the
R23 notes below).

**Full battery: 4,492/4,492, `tests/r9_docs.js` included (255/0),
`smoke.js` 152/0.** R45's follow-up fix (the same round, one further commit
on `admin/app.js` only) closed the tile-vs-panel-vs-readiness-rollup
inconsistency the original R45 pass below had documented but deliberately
left unfixed: `noRateEnd` — the client-side list `#dh-rateend-panel` and
`#dh-readiness`'s "Completed, no rate-end" row both render off — now applies
the exact same four exclusions as `get_data_quality`'s
`completed_missing_rate_end` (tracker/variable, retention successor,
non-mortgage, superseded-by-a-strictly-newer-same-client-same-property
completed deal), so the tile, the panel and the rollup agree by
construction wherever the RPC's own predicate agrees with itself. `tests/
r45.js` grew a new §C (13 checks, up from 27 to 40) proving this: C1–C5
seed one fixture per exclusion family plus a genuine gap and check tile
`.num`, the panel's row COUNT, the panel's exact row-id SET, and the
rollup's count all agree with a from-scratch ground truth; C6–C7 seed a
same-day (tied `completed_at`) pair and confirm the supersede rule is
strictly-newer-only, so a tie supersedes neither and both count; C8–C10
found — and left standing, not papered over — a genuine, narrower defect:
an UNDATED completed case (no `completed_at` at all) with no rate-end,
sharing a client+property with a newer DATED completed case, is correctly
kept by the panel/rollup (`admin/app.js`'s own predicate explicitly guards
this — `cs.completed_at &&` before ever comparing dates) but WRONGLY
excluded by `get_data_quality` itself (`admin/mock-supabase.js`'s
supersede check has no such guard, and in JS an empty string sorts before
every non-empty one, so `"" > "2025-…"` is false but the RPC's own
comparison is written the other way round and the missing-date side always
loses the comparison it should never have entered). Net effect: the tile
undercounts by exactly the number of undated-but-superseded-in-address-only
completions in play — the same shape of bug the round set out to fix, now
narrower (one specific data shape, not every exclusion) and living one
file over, in the RPC mock rather than the client predicate the round's own
commit touched. Not fixed this pass — out of scope for what this
verification pass is permitted to commit (tests + this file only); see the
"R45 follow-up notes" section below for the exact fix a future round needs
(one line, the same shape as every other guard already in this predicate).
`tests/r45.js` §A/§B and every other pre-existing suite re-ran unedited at
its exact prior count (confirmed by re-running the full battery, not
assumed) — the follow-up fix touched only the client-side `noRateEnd`
predicate inside `loadDataHealth()`, which no suite besides `r45.js` itself
independently recomputes (same grep-confirmed fact the original R45 pass
below already established for `#dh-tile-rateend`, still true: only
`r25.js` and `r42.js` reference it at all, and neither recomputes its
number).

R45 follow-up notes (the fix verified above, `admin/app.js` only — no
`mock-supabase.js`, `index.html`/`admin.css`, or schema change): `noRateEnd`
(`admin/app.js` ~L23994-24029, feeding both `#dh-rateend-panel` and the
`#dh-readiness` "Completed, no rate-end" row) went from bare
`cs.stage === "completed" && !cs.rate_end_date` to the same four exclusions
`completed_missing_rate_end` already carried: tracker/variable `rate_type`,
`retention_source_case_id` set, non-mortgage (`loan_amount` null AND no
`mortgage_account_number`), and superseded by a STRICTLY newer completed
deal on the same client + normalized `property_address` (guarded by
`dhPropOn`, and by `cs.completed_at &&` so an undated completion is never
treated as superseded — the one guard the RPC itself is missing, see below).
The DH cases select (both the primary read and its M7-fallback re-read) was
widened to carry `rate_type,retention_source_case_id,loan_amount,
mortgage_account_number` so the client-side predicate has what it needs;
`tests/r24.js`'s own verbatim-select assertion (`§D3`, `BOARD_CASE_COLS`)
does not cover this select at all — confirmed by grep, `BOARD_CASE_COLS`
starts `"id,client_id,stage,…"`, a completely different column order and
call site (the pipeline board, not Data Health) — so nothing needed
repairing there. **Residual, NOT fixed here: `admin/mock-supabase.js`'s
`rpc_get_data_quality` (~L4681-4686) supersede clause —
`String(n.completed_at||"") > String(c.completed_at||"")` — has no guard
for the case under test having no `completed_at` at all. When it doesn't,
the comparison collapses to `"" > String(n.completed_at||"")`, which JS
string comparison makes true against ANY non-empty date on the other side —
so the RPC excludes an undated completion the instant ANY other completed
case shares its client+property, correct chronology or not. The fix is the
same one-line guard `noRateEnd` already carries: short-circuit the whole
supersede check on `c.completed_at &&` before ever comparing strings.
`tests/r45.js` §C8–§C10 pinned this precisely, with §C10 left failing until
the guard landed. **FIXED in the same round**: the mock's supersede clause
now short-circuits on `c.completed_at &&` exactly as `noRateEnd` and the
prod RPC do (prod's `n.completed_at > c.completed_at` is NULL — never true —
for an undated completion). §C10 passes; the suite is 40/40.

**Full battery is 100% green (4,479/4,479), `tests/r9_docs.js` included
(255/0), `smoke.js` 152/0.** R45 added `tests/r45.js` (27 checks, §A/§B —
the milestone-tile freshness window and the rate-end RPC parity exclusions,
see the "R45 notes" section below) and required repairing TWO pre-existing
suites, both for the identical reason: `tests/r25.js`'s and
`tests/r29_scale.js`'s own independent ground-truth recomputes of
`noMilestoneDate` predated R45's 180-day completed-case freshness guard, so
both were reimplementing the PRE-R45 predicate and genuinely disagreed with
the app's honest post-R45 count the moment either suite's fixture happened
to carry an old-enough completion (`r25.js`: 40/5 → 45/0; `r29_scale.js`, at
~2,500 seeded cases: 104/3 → 107/0, expected 207 got 195 before the repair).
Both repairs are identical in shape — add the same guard R45 added to
`noMilestoneDate` itself to the test's own from-scratch reimplementation of
that predicate — and neither repair added, removed, or reworded a single
assertion; every other check in both files, including every one of
`r25.js`'s six purpose-built boundary cases (none of which carry a
completed_at anywhere near the 180-day window), is untouched. Every other
existing suite (45 of the 47 pre-R45 files — `smoke.js` plus the 46
pre-existing `tests/*.js` files, minus the two just named) re-ran unedited
at its exact pre-R45 count — R45's rate-end parity change touched only the RPC's own
formula, which no OTHER suite independently recomputes (confirmed by grep:
only `tests/r25.js` and `tests/r42.js` reference `#dh-tile-rateend` at all,
and neither recomputes its number — `r25.js`'s §D is a light existence/
click check, `r42.js`'s §J4 only checks clean/hidden ⇔ absent-from-rollup
consistency, which holds regardless of what the underlying formula is).
`tests/r45.js` §A independently seeds and proves all six named freshness-
window boundaries (>180 excluded, ≤180 included, live stages untouched,
not_proceeding never, no-completed_at-at-all still shown, and the exact
180/181-day boundary) against a from-scratch reimplementation of the
predicate, then confirms the tile count and the panel's exact case-id set
match that ground truth over the WHOLE fixture (base rows + all six
synthetic cases) at once. §B independently seeds one case per rate-end
exclusion (tracker, variable, retention successor, non-mortgage) plus a
superseded pair (older excluded, newer counted) plus a genuine counted
mortgage, confirms the base fixture's own honest number didn't move this
round (§B7 — old naive formula and new parity formula already agree at 1,
since the fixture never happened to contain a case any exclusion applies
to), then matches a from-scratch reimplementation of the FULL parity
predicate against the live RPC's `completed_missing_rate_end` and the
tile's own `.num` over the whole fixture. One real, precise inconsistency
was found while writing `tests/r45.js` (not fixed — test-only change scope)
and is reported in full under "R45 notes" below: `#dh-tile-rateend`'s
displayed number now reads the new, honest RPC value, but its own
click-through panel and the `#dh-readiness` rollup both still read a
separate, un-migrated local predicate R45 never touched, so the two can
now disagree the moment any of the four new exclusions is actually in
play.

**Full battery is 100% green (4,452/4,452), `tests/r9_docs.js` included
(255/0), `smoke.js` 152/0.** R44 added `tests/r44.js` (175 checks, §A–§J,
Stonebridge payment reconciliation — proc-rate card upload plus the weekly
commission-statement importer/matcher/review/confirm flow) — see the "R44
notes" section below — and required ZERO repairs to any pre-existing suite:
every one of the other 46 files (`smoke.js` through `tests/r43.js`) re-ran
unedited at its exact pre-R44 count. That is exactly what R44's shape
predicts rather than a coincidence worth double-checking away — the whole
feature lives inside two brand-new panels (`#money-recon-panel`,
`#money-procrates-panel`) appended at the FOOT of `#money-body`, after
`#money-advisers-panel`, and behind three brand-new, is_owner()-gated
tables (`proc_rates`, `commission_statements`, `commission_lines`) that no
earlier suite reads, writes, or even knows exist; nothing it touches
(`loadMoneyPage()`'s own non-owner branch, `feePaidPatch()`, `FEE_TYPES`) had
its EXTERNAL behaviour changed, only reused — `feePaidPatch()` was lifted out
of `markFeePaid` verbatim (R13-M2 note, `admin/app.js` ~L13359) specifically
so R44 could reuse the R13-M2 legacy-column rule rather than reimplement a
second copy of it, and `tests/r5_batch2.js` (112/0) and `tests/r13.js`
(142/0) — the fee-machinery and per-fee-type-date suites — were re-run
UNEDITED and green to prove the extraction changed nothing about what a
plain Mark-fee-paid click still does. `smoke.js` was deliberately left
untouched: its `PAGES` list sweeps eleven pages reachable by ≥1 of the four
personas on an ordinary nav, and `money` has never been one of them (it is
Owner-gated and behind `#nav-money.hidden` for everyone else) — R38 added
`retention` to that list because retention was ALREADY one of the pages
smoke swept and stayed reachable; R44's panels live inside a page smoke has
never visited, so there is no existing anchor to extend, unlike R38's case.
Sandbox note for whoever writes the next XLSX-driving suite: `cdn.sheetjs.com`
403s in here exactly like every other CDN this harness has hit before, and
the fix is the same shape — `page.addScriptTag({ path: XLSX_PATH })` with a
LOCAL copy of the `xlsx` package's UMD bundle
(`/tmp/r44/node_modules/xlsx/dist/xlsx.full.min.js` — a real npm install
already sitting in this sandbox; NOT the workbooks living alongside it,
which are real client data this suite never opens) injected before anything
calls `XLSX.*`, never a `<script src="https://cdn...">` tag and never
relaxing the sandbox's proxy. `tests/r44.js`'s `bootXlsx()` helper is the
reusable shape:
inject the bundle, then define two tiny in-page functions (`__mkFile` builds
a real `.xlsx` `File` from an array-of-arrays via `XLSX.utils.aoa_to_sheet`/
`book_new`/`book_append_sheet`/`XLSX.write(...,{type:"array"})`; `__drop`
puts that `File` on an `<input type=file>` via a `DataTransfer` and fires
`change`) — copy both verbatim into any future suite that needs to drive a
real spreadsheet upload. The two PARSER functions themselves
(`parseProcRatesSheet`/`parseStatementSheet`) need no workbook at all for
most of their own coverage — they take a plain array-of-arrays, so §A/§B of
`tests/r44.js` call them directly with in-memory JS and only reach for
`bootXlsx()`/a real `.xlsx` round-trip where the file-input flow itself is
what's under test (§E onward).

**Full battery is 100% green (4,277/4,277), `tests/r9_docs.js` included
(255/0), `smoke.js` 152/0.** R43 added `tests/r43.js` (78 checks, §1–§12,
covering both the mock `get_briefing` rate_urgent/retention-successor parity
fix and the saved-views-move-to-the-server feature) and RECREATED
`tests/r21.js` (52 checks, §A–§J, the in-session client-error-capture/
skip-and-count-rendering/Diagnostics-panel suite that predates this
checkout's history and was never committed until now) — see the "R43 notes"
and "R21 notes" sections below. Also fixed a pre-existing, unrelated process
hang in `tests/r9_docs.js` (spawns its own fallback static server
`detached:true` without `.unref()`, and never called `process.exit()` on its
own success path — every sibling suite that spawns the same kind of server
calls `process.exit()` explicitly at the end for exactly this reason; the
255 checks themselves are untouched — see the "R43 notes" section) — the
suite already existed and already passed 255/0, it simply never returned
control to the shell afterward. Required two genuine, non-masking repairs to
pre-existing suites whose own ground truth moved out from under them when
R43's saved views moved from `localStorage` alone to the server-backed
`public.saved_views` table (localStorage kept as a fallback, never removed):
`tests/r31.js` §B1c–f/§B2b–d (and, proactively, the now-vacuous §B1k/§B2g)
now read the saved-view row straight off `window.__mockDb.from("saved_views")`
instead of `localStorage.nx_views_v1`'s content, because a fresh pipeline/
clients load settles into DB mode and every Save/Delete this file drives
lands in the table, not local storage (55/0, count unchanged — see the "R43
notes" section); `tests/r37.js` §4d no longer reloads the page to prove a
deleted starter "stays deleted" (a reload wipes the mock's whole in-memory
table, which used to re-seed all three starters from nothing and produced a
false failure, not a proof of anything) and instead forces a second,
same-session read by resetting `loadSavedViews()`'s own re-entry guard
(`viewsLoadStarted`, a top-level `let` — readable/writable by bare
identifier from `page.evaluate`); §4f now reads the adviser-pinned starter
off the table instead of `localStorage` for the same DB-mode reason (123/0,
count unchanged — see the "R43 notes" section). Every OTHER pre-existing
suite (`smoke.js` through `tests/r42.js`) re-ran unedited at its exact
pre-R43 count, and no other real product bug was found: `admin/app.js`'s
saved-views/briefing changes and `admin/mock-supabase.js`'s mirrored table/
predicate were already built/uncommitted before this session started, and
every behaviour `tests/r43.js` set out to prove held on first run.

**Full battery is 100% green (4,147/4,147), `tests/r9_docs.js` included
(255/0), `smoke.js` 152/0.** R42 added `tests/r42.js` (155 checks, §A–§J) —
see the "R42 notes" section below — and required exactly one genuine,
non-masking repair to a pre-existing suite: `tests/r27.js` §A7 (later renamed
§A6b–§A7) clicked `#dh-tile-deadbook` to reveal `#dh-deadbook-panel`, and on
the base fixture that tile's own count is 0 — R42's clean-tile fold
(`admin/app.js`'s `dhFault()`) now folds it behind `#dh-clean-toggle`
(`display:none` via `.kpi.dh-clean`, revealed by `.dh-show-clean` on
`#dh-kpi-row`), so a direct Playwright `.click()` on a genuinely
non-visible element timed out and killed sections B–E outright (an
unhandled promise rejection, not a soft failure). The fix reveals the tile
through the toggle first — proving the toggle itself works (starts
`aria-expanded=false`, flips to `true` on click, the tile becomes visible),
which this suite would otherwise never have touched — then clicks the tile
exactly as before; the assertion's PURPOSE (clicking the tile reveals its
panel) is unchanged, only the ONE missing step (reveal it first) was added
(48/0, up from 43 — five new toggle assertions, §A6b–§A6f). Every OTHER
pre-existing suite (`smoke.js` through `tests/r41.js`) re-ran unedited at its
exact pre-R42 count, including the suites the task brief specifically
flagged as at-risk and grepped for: `tests/r25.js` (`#dh-tile-milestone`,
count 41 on the base fixture — never clean, 45/0 unchanged), `tests/r31.js`
§C (never clicks a `.kpi` tile directly — its `.dh-readiness-item` rows
invoke a plain DOM `.click()` from an inline `onclick=`, which fires on a
`display:none` element exactly as it always did, so R42 never touched it;
55/0 unchanged), and `tests/r34.js` (grepped for `dh-tile`; zero hits — 60/0
unchanged); `tests/r29_scale.js`'s own `#dh-tile-deadbook` probe seeds
thousands of synthetic rows before ever reading a tile, so that tile is
never clean there either (107/0 unchanged). The Reports DOM-order suite,
`tests/r11_ux.js`, was already passing before this round started — R42's own
`REPORT_JUMP_SECTIONS` reorder (the money panels/lead-response/advocacy/
conveyancer block moving beneath the new section headers) was written to
match what r11_ux already asserted, not the other way round (123/0
unchanged). No suite anywhere in the tree asserted the old
`#month-legend`/`#report-owed-basis` text, the ⬇ glyph, `#doc-chase-note`
being a `<p>`, or the Emails explainer paragraphs' plain *visibility* (as
opposed to their *content*, read via `textContent`, which traverses into a
closed `<details>` unchanged) — grepped exhaustively, confirmed by a full
unedited re-run of the whole pre-R42 battery. `admin/app.js`/
`admin/index.html`/`admin/admin.css` were not touched by this test-writing
pass — R42's product code (the five Reports sections + jump nav, the six
ledger drawers, the basis-repeat trim, the CSV glyph unification, the
doc-chase/Emails expanders, the Data-Health clean-tile fold) was already
built/committed (`ef54ded`) before this session started, and every behaviour
`tests/r42.js` set out to prove held on first run.

**Full battery is 100% green (3,987/3,987), `tests/r9_docs.js` included
(255/0), `smoke.js` 152/0.** R41 added `tests/r41.js` (88 checks, §A–§I) — see
the "R41 notes" section below — and required genuine, non-masking repairs to
nine pre-existing suites whose own selectors/ids R41's Today-page declutter
(the four dashboard drawers — New website leads, Today's appointments, Tasks
due, Retention pipeline — deleted outright, their actions folded into My Day
rows) moved out from under them, plus one further repair (in `tests/r5_batch3.js`,
found by grepping every removed id across `tests/`, not in the originally
flagged list) whose own `#retention-stats` read had been silently broken by
R38, not R41, and was only now caught: `tests/r38.js` §F2 now asserts the four
removed drawer ids are gone from the dashboard while the Retention *page*
still carries everything the old drawer only showed a capped slice of (95/0,
count unchanged); `tests/r17.js` §D now drives every snooze scenario through
My Day (`#snooze-3d-brief-*` etc.) or, where a task is deliberately snoozed
off My Day's horizon, through `window.snoozeTask`/`snoozeTaskTo` directly,
adding an explicit "does NOT render on My Day" assertion the old drawer-based
version had no equivalent for (116/0, up from 112 — 4 new checks); `tests/r12a.js`
§D1 now proves a lead's adviser choice survives a My Day repaint via the
single `#brief-scope-all`/`#brief-scope-mine` toggle rather than staying in
sync across two now-nonexistent panels, and §D12's "hand a task back" path
reads/acts on `#briefing-list`/`briefDone` in place of the deleted
`#tasks-list`/`window.doneTask` (115/0, up from 114 — the second task now
needs its own fresh case, since My Day's `groupBriefRows()` folds same-case
rows the old Tasks-due drawer never grouped); `tests/r12b.js` fixed 3×
`#leads-list`→`#briefing-list`, re-pointed its quick-outcome click at
`#briefing-list .appt-quick-btn[onclick^="quickApptOutcome(...)"]` with a
genuinely-started (not merely today-dated) appointment fixture, and replaced
C1's hardcoded "of 6" tour-step count with one read live off `TOUR_STEPS`
(TOUR_STEPS shrank 6→4 in R41) (157/0, down from 158 — one fewer assertion in
the now-computed tour-step check); `tests/r29_scale.js` A5/A6 now assert the
Retention/Tasks drawer ids are gone even at scale, rather than `$eval`-ing
selectors that no longer exist (a false-pass the original assertions were
silently committing), and a new A8 checks `#ret-rates-list` stays bounded to
the live `RET_LIST_CAP` (107/0, up from 106); `tests/r34.js` D1/D2 re-point
drawer-persistence at `#rate-erc-panel`/`#revenue-panel` (both still
collapsed-by-default, no auto-open) in place of the deleted `#leads-panel` (60/0,
count unchanged); `tests/r5_batch1.js` fixed 8× `#leads-list`→`#briefing-list`
(60/0, count unchanged); `tests/r5_batch3.js` rewrote its "hand a task back"
section (§9) the same way as r12a §D12, and — the one repair outside the
original list — fixed §"R5-6" which read `#retention-stats` directly (a
selector that had been dead since R38 moved retention stats onto its own
page, not something R41 broke) to read `#ret-pipeline-stats` on the Retention
page instead, adding a post-navigation re-check since the stats line is now a
separate page-load, not an in-place repaint (69/0, up from a sum contributing
+1 to the batch total); `tests/r8_touch.js` re-points its 14-day/15-row-cap
probe at `#brief-scope-all`/`#briefing-list` in place of the deleted
`#tasks-scope-all`/`#tasks-list`, with updated prose noting My Day carries no
such cap (151/0, count unchanged). Every OTHER pre-existing suite (`smoke.js`
through `tests/r40.js`, including all of `r5_batch2/4-9`, `r64`, `r8_rev`,
`r9_adv`, `r9_docs`, `r9_embed`, `r11_ux`, `r13`–`r16`, `r18`–`r20`, `r23`–`r27`,
`r30`, `r31`, `r33`, `r35`–`r37`) re-ran unedited at its exact pre-R41 count —
see the "R41 notes" section below for what the new suite covers and exactly
why each repair above is faithful to what R41 actually shipped, never a
weakened assertion standing in for a broken one.

**Full battery is 100% green (3,893/3,893), `tests/r9_docs.js` included
(255/0), `smoke.js` 152/0.** R40 added `tests/r40.js` (63 checks, §1–§7) — see
the "R40 notes" section below — and required three genuine, non-masking
repairs to pre-existing suites whose own selectors R40's product change
(`#notes-list` deleted; the case modal's notes now render inside the SAME
unified `#case-events-list` timeline the client record already used) moved
out from under them, none of them loosening what the suite was proving —
every repair swaps a stale selector/markup assumption for the new one and
reads back exactly the same fact:
`tests/r33.js` C1b now checks the typed note landed in `#case-events-list`
rather than the deleted `#notes-list` (55/0, count unchanged);
`tests/r64.js`'s H-01 re-file block (the happy path, the escaping check and
the in-flight-failure retry check) now finds a note's row by its
`.note-refile-btn[data-note-id]` / by its struck `<s class="tl-refiled">`
text inside `#case-events-list`, in place of the deleted `#notes-list
.note[data-note-id]`/`.note-body` markup — the same strike/badge/escaping
facts, read off the new markup (91/0, count unchanged); `tests/r9_adv.js`
R9-3(a) now finds the review-feedback row by its ⭐ icon and
`.review-score-chip` inside `#case-events-list` rather than the deleted
`#notes-list .note-review` class, and reads the comment text by cloning
`.tl-title` and stripping the chip/author-chip/Re-file-button children
rather than reading a separate `.note-body` element that no longer exists
(169/0, count unchanged). Every OTHER pre-existing suite (`smoke.js` through
`tests/r38.js`) re-ran unedited at its exact pre-R40 count — see the R40
notes below for what the new suite covers and why the three repairs above
are faithful to what R40 actually shipped (`admin/app.js`'s R40 commits,
09832e2 included).

**Full battery is 100% green (3,830/3,830), `tests/r9_docs.js` included
(255/0), `smoke.js` 152/0.** R38 added `tests/r38.js` (95 checks, §A–§G) — see
the "R38 notes" section below — and required one genuine, non-masking repair
to a pre-existing suite whose own ground truth R38's product change moved
out from under it: `tests/r33.js` A5c (plus its surrounding prose) now
asserts 13 `button[data-page]`s, not 12, because R38 added the Retention
button to the Book group — the assertion's PURPOSE (every nav destination
still lives inside `#topnav`, none orphaned by the grouping) is unchanged,
only the true count changed (55/0, count unchanged — this was a wording fix,
not a new assertion). Every OTHER pre-existing suite (`smoke.js` through
`tests/r37.js`) re-ran unedited at its exact pre-R38 count. `smoke.js` itself
was already updated by the build agent before this session started (152
checks, up from 144 — the new page and its rows) and needed no further
change. R37 added `tests/r37.js` (123 checks, §1–§12) — see the "R37 notes"
section below — and required three genuine, non-masking repairs to
pre-existing suites whose own ground truth R37's product change moved out
from under them (none of the three loosened what the suite was proving):
`tests/r31.js` B1/B2 pre-seed `nx_views_v1` with a PRESENT-but-empty store
before their "starts from nothing" assertions, because R37's starter-views
feature now seeds 1-3 views into a genuinely ABSENT key and every `newPage()`
call is a fresh, isolated browser context (so the key was always absent
there, regardless of the suite's own `clearViews()`) — a present-but-empty
key is the R31-era ground truth those blocks were written against, and
seedStarterViews() treats "present" as "leave it alone" by design, so this
restores the exact original assertions rather than relaxing them (55/0,
count unchanged); `tests/r5_batch5.js` §S3c now fills `#prot-comm-input` and
clicks `#prot-comm-save`/`-skip` instead of answering a `prompt()`, because
R37 moved the required-commission capture onto its own overlay — the
downstream `confirm()` and its wording are untouched, so only the STEPS
between the bulk-status pick and the confirm changed (79/0, count unchanged);
`tests/r24.js` D4/D5/E4 now assert the board's clients embed reads
`clients!client_id(first_name,last_name,email)` rather than the pre-R37
string, because R37's board duplicate-hint (W9) widened it to carry `email`
— the assertion's PURPOSE (a named, non-`"*"` embed, appended last) is
unchanged, only the new true string (89/0, count unchanged). `tests/r26.js`
§F (`p2`, non-owner) still holds verbatim — R37's admin read-only targets
section is additive for `MY_ROLE === "admin"` only, and p2 is an adviser —
so it needed no edit at all; `tests/r37.js` itself adds the admin-side
coverage §F never had (§11a-d). Every OTHER pre-existing suite (`smoke.js`
through `tests/r36.js`) re-ran unedited at its exact pre-R37 count. R36 added
`tests/r36.js` (83 checks, §A–§D) — see the "R36 notes"
section below — and required one genuine, non-masking fix to a pre-existing
suite whose own flow R36's product change now interrupts (`tests/r8_touch.js`
R8-2's bulk-task block — see the R36 notes for exactly why: 151/0, count
unchanged, only the steps between the click and the confirm changed); every
other pre-existing suite (`smoke.js` through `tests/r35.js`) re-ran unedited at
its exact pre-R36 count. R35 added `tests/r35.js` (43 checks) — see the "R35 notes" section
below — and required one genuine, non-masking fix to a pre-existing suite whose
own assertion R35's product change directly inverted (`tests/r16.js` A4 — see
the R35 notes for exactly why: 81 → 83), plus one deliberate strengthening of
`tests/r5_batch3.js`'s existing retention flow (66 → 68, two new assertions,
see the R35 notes); every other pre-existing suite re-ran unedited at its
exact pre-R35 count. R34 added `tests/r34.js` (60 checks) — see the "R34 notes" section
below — and required two genuine, non-masking fixes to pre-existing suites
whose seeded fixtures collided with R34's new adviser-scoped `#board-adviser`
default (`tests/r18.js` §B and `tests/r24.js` §C — see the R34 notes for
exactly why and how), plus a third to `tests/r5_batch9.js` where R34's diary
default change altered the very state the check's PRE-condition assumed (see
the R34 notes); every other pre-existing suite re-ran unedited at its exact
pre-R34 count. R33 added `tests/r33.js` (55 checks) — see the "R33 notes" section
below — and re-pointed three pre-existing suites at their new homes/fixed a
genuine cross-suite selector collision (see those notes for the exact,
non-masking fixes and why each was needed); every other pre-existing suite
re-ran unedited at its exact pre-R33 count. R31 added `tests/r31.js` (55
checks) — see the "R31 notes" section below — and every pre-existing suite
(`smoke.js` through `tests/r30.js`) re-ran unedited at its exact pre-R31
count; `admin/app.js`/`admin/index.html`/`admin/mock-supabase.js` were not
touched by this test-writing pass (R31's product code was already
built/uncommitted before this session started).
R30 added `tests/r30.js` (37 checks) — see the "R30 notes" section
below — and every pre-existing suite (`smoke.js` through `tests/r29_scale.js`)
re-ran unedited at its exact pre-R30 count; `admin/app.js`/`admin/mock-supabase.js`
were not touched by this test-writing pass (R30's product code was already
built/uncommitted before this session started). R28 is a small, already-built,
uncommitted change to R26's per-adviser fee targets (`admin/app.js` only —
see the "R28 notes" section below) that required updating `tests/r26.js`
in place: its check count rose from 36 to 38 (two new assertions proving the
editor's new advisingStaff()-only scoping — see the R28 notes). No other
suite needed any edit; the rest of the battery (`smoke.js` through
`tests/r27.js`) re-ran unedited at its exact pre-R28 counts. `admin/app.js`
was not touched by this test-maintenance pass.

R27 added `tests/r27.js` (43
checks) into a full re-run of every pre-existing suite. Two pre-existing
suites needed a fix, both DATE-FRAGILITY — the same class already documented
for R17's `r12b.js` B1/B5, not anything R27's own `admin/app.js` change
touched — and both fixed the same non-masking way (a real date chosen so it
can never coincide with the fixture, not a loosened assertion), with their
check COUNTS unchanged either side of the fix:
  - `tests/r12a.js` D11 booked its two probe appointments on `today + 10`
    days, which lands on day 28 of the month whenever that offset reaches or
    passes it — colliding with THREE pre-existing fixture appointments the
    `mock-supabase.js:2001` loop piles onto day 28 via its own `Math.min(28,
    …)` cap, pushing the day's total past the diary's month-cell 3-tile cap
    (`tests/r12b.js`'s own W-26) and hiding the probe row the assertion
    expected to find. Fixed by picking an ODD day-of-month (clamped ≤27) in
    the current month instead — the exact rule R17 already wrote down for
    this fixture, applied a second time (`tests/r12a.js` ~814). 113/1 → 114/0.
  - `tests/r5_batch9.js`'s Day-view §2 asserts "today has exactly 3
    appointments for p2" (the fixture's own deliberately-seeded Ruby/Duncan
    clash pair plus Marcus's plain-titled one). The SAME `mock-supabase.js`
    loop places 16 more appointments on absolute days 2–28 of the current
    month using real `Date.now()`, uncoordinated with those three — so on any
    day-of-month where that spread happens to land a `staff_id:"p2"` entry
    (days 2/10/18/26), "today" silently grows a 4th p2 appointment and the
    count assertion goes red. This is a fixture bug, not a test bug: the loop
    has no awareness of the dedicated "today" set seeded right after it, and
    the day it happened to hit this round (the 18th) is exactly as arbitrary
    as the next one will be. Fixed in `mock-supabase.js` itself — the loop
    now nudges that one day off `NOW.getDate()` by 1 when they'd otherwise
    coincide (always landing on an odd day the loop never otherwise uses, so
    it can't newly collide with another seeded day), leaving all 16
    appointments' hours/staff/titles/count untouched. 25/2 → 27/0. Every
    other test file was grepped for a hardcoded appointment count/id from
    this fixture (`APPT_TITLES`, the specific titles, `"appointments":20`)
    and none exists — this suite alone reads that spread's composition.
  Both fixes are pure test/harness maintenance, in `tests/r12a.js` and
  `admin/mock-supabase.js` — `admin/app.js` was not touched for either.
  Every OTHER suite passed at its EXACT pre-R27 count (see the table below).
  R24 also FIXED a 2-check regression
R23 had introduced in `tests/r11_ux.js`: R23's hidden `#dash-cap-notice` sits
between `#kpi-row` and `#briefing-panel`, which r11_ux's `R11-A` top-of-page
adjacency check didn't expect (R23's own regression run hadn't included r11_ux,
so origin briefly shipped it 2-red). The two `R11-A` asserts now skip the optional
hidden notice — the "numbers first" intent is preserved (kpi-row still immediately
follows the heading), non-masking. r11_ux is back to 123/0. R17 also made two long-standing
date-fragile checks in `r12b.js` deterministic (B1 "Earlier today" crossed
midnight when run just after 00:00; B5's month-cap date collided with the
even-day appointment seed at `mock-supabase.js:2001`) — see the R17 notes below.

| Suite | Checks |
|---|---|
| `smoke.js` | 152 (R38 — up from 144: the new Retention page and its rows, see the R38 notes) |
| `tests/r5_batch1..9.js` (sum) | 560 (BATCH 9's day-collision fixed in R27 — see the R27 notes; R33 re-pointed a nav click in BATCH 1 and BATCH 8's `gotoSettings()` at the collapsed Firm group — see the R33 notes; R34 pre-seeded BATCH 9's Month/Day scenario with `nx_diary_staff="all"` so its Month-vs-Day memory check still guards what it always guarded — see the R34 notes; R35 added two assertions to BATCH 3's retention flow proving the live successor doesn't renag its own Rate & ERC row — see the R35 notes; R37 re-pointed BATCH 5 §S3c at the new `#prot-comm-box` overlay in place of the retired commission `prompt()` — see the R37 notes; R41 fixed 8× `#leads-list`→`#briefing-list` in BATCH 1, rewrote BATCH 3's task-handback (§9) onto My Day/`briefDone`, and re-pointed BATCH 3's `#retention-stats` read (dead since R38, not an R41 break) at `#ret-pipeline-stats` on the Retention page — see the R41 notes; sum 559 → 560) |
| `tests/r64.js` | 91 (R40 re-pointed the H-01 re-file block at `#case-events-list`/`.note-refile-btn[data-note-id]`/`s.tl-refiled` in place of the deleted `#notes-list` markup — see the R40 notes; count unchanged) |
| `tests/r8_touch.js` | 151 (R36 resolved the new bulk-task case-picker overlay before its confirm-dialog assertions — see the R36 notes; R41 re-pointed the 14-day/15-row-cap probe at `#brief-scope-all`/`#briefing-list` in place of the deleted `#tasks-scope-all`/`#tasks-list` — see the R41 notes; count unchanged) |
| `tests/r8_rev.js` | 176 |
| `tests/r9_adv.js` | 169 (R33 re-scoped a `.case-details` reveal to `#modal .case-details` — see the R33 notes; R40 re-pointed R9-3(a) at the ⭐/`.review-score-chip` row inside `#case-events-list` in place of the deleted `#notes-list .note-review` — see the R40 notes; count unchanged) |
| `tests/r9_docs.js` | 255 (same R33 `#modal .case-details` re-scope; R43 fixed the process never exiting on its own success path — its fallback server was spawned `detached:true` with no `.unref()`, and the missing `process.exit()` was the only thing standing between it and the same teardown every sibling batch-spawn suite already uses — see the R43 notes; the 255 checks themselves are untouched) |
| `tests/r9_embed.js` | 104 |
| `tests/r11_ux.js` | 123 (R11-A adjacency asserts updated in R24 to skip R23's hidden `#dash-cap-notice`) |
| `tests/r12a.js` | 115 (D11's date-fragility fixed in R27 — see the R27 notes; R41 re-pointed §D1's lead-adviser sync at the single `#brief-scope-all`/`#brief-scope-mine` toggle and §D12's task-handback at `#briefing-list`/`briefDone`, giving the handed-back task its own fresh case (My Day groups same-case rows the old Tasks-due drawer never did) — see the R41 notes; up from 114) |
| `tests/r12b.js` | 157 (date-fragile B1/B5 made deterministic in R17; R41 fixed 3× `#leads-list`→`#briefing-list`, re-pointed the quick-outcome click at `#briefing-list .appt-quick-btn[onclick^="quickApptOutcome(...)"]` with a genuinely-started appointment fixture, and read the tour step count live off `TOUR_STEPS` (6→4) instead of a hardcoded "of 6" — see the R41 notes; down from 158) |
| `tests/r13.js` | 142 |
| `tests/r14.js` | 167 |
| `tests/r15.js` | 160 |
| `tests/r16.js` | 83 (R33 re-scoped its `openCase()` details-opener to `#modal .case-details` — see the R33 notes; R35's own §A4 was intentionally inverted by the round's own affordability-never-vanishes change — see the R35 notes; count rose from 81) |
| `tests/r17.js` | 116 (same R33 `#modal .case-details` re-scope; R41 §D rewritten to drive every snooze scenario through My Day or, for a task deliberately off My Day's horizon, `window.snoozeTask`/`snoozeTaskTo` directly, adding an explicit "does NOT render on My Day" check — see the R41 notes; up from 112) |
| `tests/r18.js` | 43 (same R33 `#modal .case-details` re-scope; R34 pinned `#board-adviser` to "all" before its board-cap seed of unassigned cases — see the R34 notes; count unchanged) |
| `tests/r19.js` | 39 (unchanged count — R20 fixed HOW one row is queried, not what it asserts) |
| `tests/r20.js` | 81 |
| `tests/r21.js` | 52 (RECREATED in R43 — §A–§J, never committed to this checkout before now, see the "R21 notes" section) |
| `tests/r23.js` | 76 |
| `tests/r24.js` | 89 (R34 pinned `#board-adviser` to "all" before §C's p3-assigned kitchen-sink seed, viewed as p2 — see the R34 notes; R37 re-pointed D4/D5/E4 at the board's `email`-widened clients embed — see the R37 notes; count unchanged) |
| `tests/r25.js` | 45 (R45 re-pointed `groundTruth()`'s and §F's own inline recomputes of `noMilestoneDate` at the new 180-day completed-case freshness guard — the base fixture genuinely carries old completions the tile now correctly stops flagging that the pre-R45 recompute still expected — see the R45 notes; count unchanged, corrected expectation only) |
| `tests/r26.js` | 38 (R28 updated the basis/scoping assertions and added 2 new checks — see the R28 notes) |
| `tests/r27.js` | 48 (R42 reveals `#dh-tile-deadbook` via `#dh-clean-toggle` before §A7's click — the tile is `dh-clean`/hidden on the base fixture — and asserts the toggle itself works while doing it — see the R42 notes; up from 43) |
| `tests/r29_scale.js` | 107 (R41 re-pointed A5/A6 at the now-absent Retention/Tasks drawer ids instead of `$eval`-ing selectors that no longer existed — a false-pass the pre-R41 assertions were silently committing — and added A8, `#ret-rates-list` bounded to `RET_LIST_CAP` — see the R41 notes; up from 106; R45 applied the same 180-day freshness guard to §G's `gt.noMilestone` ground truth — at this suite's ~2,500-case scale seed the pre-R45 recompute genuinely disagreed with the tile (expected 207, got 195) — see the R45 notes; count unchanged, corrected expectation only) |
| `tests/r30.js` | 40 (R33 re-pointed §C/§D4/§E from Reports to Settings' `#diag-details` and added 3 assertions proving the wrapper itself gates correctly — see the R33 notes; count rose from 37) |
| `tests/r31.js` | 55 (R37 pre-seeds a present-but-empty `nx_views_v1` before B1/B2 so the new starter-views seeding doesn't fire ahead of their "starts from nothing" assertions — see the R37 notes; R43 re-pointed §B1c–f/§B2b–d/§B1k/§B2g at `window.__mockDb.from("saved_views")` in place of `localStorage.nx_views_v1`'s content, because R43 moved the store to the server and a fresh load under presetEmptyViews() settles into DB mode — see the R43 notes; count unchanged) |
| `tests/r33.js` | 55 (R38 bumped A5c's 12→13 `data-page` buttons — the new Retention button in the Book group — see the R38 notes; R40 re-pointed C1b at `#case-events-list` in place of the deleted `#notes-list` — see the R40 notes; count unchanged, prose-only fixes) |
| `tests/r34.js` | 60 (R41 re-pointed D1/D2 drawer-persistence at `#rate-erc-panel`/`#revenue-panel` in place of the deleted `#leads-panel` — see the R41 notes; count unchanged) |
| `tests/r35.js` | 43 |
| `tests/r36.js` | 83 |
| `tests/r37.js` | 123 (new — §1–§12, see the R37 notes; R43 re-pointed §4d at a forced same-session re-read in place of a `page.reload()` (which wipes the mock's whole in-memory table and would have re-seeded the starters it was proving deletion of) and §4f at the `saved_views` table in place of `localStorage` — see the R43 notes; count unchanged) |
| `tests/r38.js` | 95 (new — §A–§G, see the R38 notes; R41 rewrote §F2 to assert the four removed dashboard drawer ids are gone while the Retention page still carries everything — see the R41 notes; count unchanged) |
| `tests/r40.js` | 63 (new — §1–§7, see the R40 notes) |
| `tests/r41.js` | 88 (new — §A–§I, see the R41 notes) |
| `tests/r42.js` | 155 (new — §A–§J, see the R42 notes) |
| `tests/r43.js` | 78 (new — §1–§12, see the R43 notes) |
| `tests/r44.js` | 175 (new — §A–§J, see the R44 notes) |
| `tests/r45.js` | 40, 40/40 green (new — §A/§B, see the R45 notes; the follow-up fix added §C — tile/panel/readiness-rollup parity, up from 27 — see the "R45 follow-up notes" section: 1 check, §C10 initially pinned a mock supersede-guard defect, fixed the same round — suite 40/40) |
| `tests/r47.js` | 44, 44/44 green (new — §A–§G; §D3 pinned an `ercFlags` KPI tile that wasn't floored while its drawer was — fixed same round, now green) |
| `tests/r48.js` | 119, 119/119 green (new — §A–§I, see the R48 notes) |
| **Total** | **4,655, all green** |

R48 notes: independent regression suite + full battery for commission
attribution, the "needs you" queue, and no case hard-delete
(`admin/app.js` ~L9174/12440-13010/23200-24100, `admin/mock-supabase.js`
`commission_lines.attributed_to`) — already built/uncommitted before this
test-writing pass started, same as R44's own pass. `tests/r48.js` (119
checks, §A–§I) found no defect in either half of the round; every behaviour
it set out to prove held on the first run.

  - **§A — no case hard-delete.** `#del-case-btn` was already confirmed absent
    by grep across every existing test file before a single new test was
    written (`grep -rn "del-case-btn\|delCaseBtn" tests/` — zero hits), so
    zero pre-existing suites could possibly break here; §A independently
    confirms the same thing live, in the DOM, for all four personas (owner,
    admin, and the two advisers, who never had the button to begin with),
    plus a text scan of every button in the modal for anything that reads
    like a hard-delete. §A then drives `#case-mark-np` for real (through the
    More-actions overflow, the confirm dialog, and the `promptLostReason`
    overlay) on a case this file owns, and proves the row is not merely
    "still closed" but still literally present in `window.__mock.db.cases`
    afterwards — the thing a hard-delete would have removed. Each persona's
    fixture case had to be created ON that persona's own page: this mock's
    DB is per-browser-tab in-memory, so a case inserted via one page's
    `__mockDb` does not exist on a different page's `?as=` load — the first
    draft of this section got that wrong (readCase() returning `null`) and
    was fixed before the file was considered done, not left as a known gap.
  - **§B/§C — attribution never lands on null.** §B calls `r44AttributeLine`
    directly (synthetic `matchedCase`/`nameToId`/`ownerId`, no DOM, no
    import) to pin all six branches of Daniel's rule in isolation: a matched
    case's `assigned_to` wins over whatever name is on the sheet (for both
    mortgage AND takeback — the comment's "same rule" claim, not assumed);
    an unmatched line falls to the sheet's named adviser only when that name
    resolves through `r44NameKey` to a CURRENT profile; an ex-broker name or
    no name at all falls to the owner; and misc insurance (protection/
    renewal/other, or any line whose `policy_group` isn't literally
    "Mortgage") goes to the owner unconditionally — proven by naming a
    CURRENT adviser on a protection/renewal line and getting the owner back
    anyway, not merely by never naming one. `r44NameKey`'s trim/lowercase/
    whitespace-collapse and `r44IsMiscInsurance`'s group-overrides-kind rule
    are each pinned directly too. §C repeats the matched-case-wins and
    name-fallback proofs against a REAL 9-line `.xlsx` import (real
    `parseStatementWorkbook` → `suggestStatementMatches` → `r44AttributeLine`
    pipeline, not a synthetic call), including the exact "sheet names a
    different current adviser than the matched case's owner" shape the pure
    §B1 test only implies, and closes with a blanket sweep — not one of the
    9 lines is null-attributed, which is the guarantee the whole "needs you"
    queue design (§F) depends on holding at import time.
  - **§D — confirm re-homes attribution, and the R44 fee-paid write survives
    R48 untouched.** A line attributed to adviser X at import (via the name
    fallback, no case matched) is confirmed against a DIFFERENT adviser Y's
    case; §D proves `attributed_to` moves to Y — overriding the import-time
    guess, exactly as the product comment for `r44ConfirmLine`'s
    `linePatch.attributed_to = c.assigned_to || null` claims — and, in the
    SAME assertion block, that `proc_fee_paid_at` still gets set and the
    banked-fee case note still gets written. This is the one place R48
    touches R44's own write path (one line, `admin/app.js` ~L23975), so it
    is the one place a regression was most likely, and `tests/r44.js`'s own
    175 checks (re-run in full below) cover the rest of that path
    unmodified.
  - **§E — manual attribution, and its refusal on a confirmed line.**
    `r44AttributeLineTo` is proven both as a direct call (sets
    `attributed_to`; the `noCase` variant additionally parks `match_status`
    at `na`; a call against §D's now-confirmed line is refused with a toast
    naming the reason, and `attributed_to` is left exactly as it was) and
    through the actual `#recon-attr-<id>` select / `#recon-attr-nocase-<id>`
    checkbox / `#recon-attr-set-<id>` button, driven with real DOM events —
    proving the delegated `#recon-review` click handler's `.recon-attr-set`
    branch reads the right sibling controls out of the right `.recon-attr`
    wrapper, not merely that the underlying function works.
  - **§F — the tally.** Every expected number is computed independently
    inside the SAME `page.evaluate` call, straight off `reconState.lines`
    (never imported from `r44TallyHtml` itself — the standing rule this file
    inherits from `r44.js`/`r35.js`), for a statement built with one
    dismissed line sharing an adviser with a kept line (so a leak into the
    sum would silently overstate that adviser's total) and one line
    deliberately null-attributed by hand after import (proving the
    "Unassigned — needs you" bucket and its count independently of import
    ever producing one). `#recon-needs-count` is cross-checked against an
    independently-filtered `r44NeedsYou` count rather than a hardcoded
    number, and the manually-nulled line's own `data-needs="1"` is checked
    directly.
  - **§G — owner-only.** p1 (admin) and p2 (adviser) get the same `nav()` +
    forced-`loadMoneyPage()` self-gate proof R44's own §D established
    (panel hidden, review left empty, zero leaked DOM), extended to check
    specifically for zero `#recon-tally`/`.recon-needs-line` nodes anywhere
    — the R48-specific surfaces R44's suite predates and cannot cover. The
    "is the manual control writable by a non-owner" question in the task
    brief is answered at the layer that actually enforces it: a direct
    `commission_lines.attributed_to` write comes back 42501 for both
    personas, same as every other R44/R48 write, which is what makes "the
    UI simply doesn't render the control for them" a safe design rather
    than a decoration over a writable table — `r44AttrControl` never even
    gets a `reconState` to read on a non-owner page, so there is no DOM
    control to click in the first place.
  - **§H — XSS spot-check.** A hostile `adviser_name`
    (`<script>window.__R48XSS=3</script>Adviser`), `provider`
    (`"><svg onload="window.__R48XSS=2">`) and `addressee`
    (`<img src=x onerror="window.__R48XSS=1">`) are imported for real; no
    flag ever fires, no live `img`/`svg` element exists anywhere in
    `#recon-review`, and the hostile line — unmatched, so it lands on the
    owner and stays a pending matchable line — is confirmed to actually
    render inside the needs-you queue (`data-needs="1"`) with the raw
    markup present only as escaped, inert text.
  - **Repairs to pre-existing suites: ZERO.** The full battery was re-run to
    completion (not assumed) — all 48 pre-existing `tests/*.js` files plus
    `smoke.js` passed at their exact pre-R48 counts (4,536 checks, confirmed
    by summing every suite's own reported total after the run, not taken on
    faith from the pre-R48 HARNESS.md figure). `tests/r44.js` in particular
    — the suite most likely to catch an R48 regression in the one shared
    write path §D exercises — passed at its full 175/175, unedited.
    `tests/r34.js`/`tests/r35.js`/`tests/r38.js`, named in the task brief as
    the suites whose case-close/case-modal behaviour R48 could plausibly
    have disturbed, all passed unedited too — `r35.js`'s own §E already
    drives `#case-mark-np` end-to-end (confirm → lost-reason overlay →
    `not_proceeding` → button gone on reopen) and needed no change at all,
    confirming R48 left that path exactly as R35 left it. r17 was re-run
    outside the 23:00–00:00 UTC flake window (10:21 UTC) for a trustworthy
    green.
  - **No real defect found.** Both halves of the round — the hard-delete
    removal and the attribution/tally/needs-you machinery — behaved exactly
    as the task brief and the code's own comments describe on every
    scenario this suite could construct, including the adversarial ones
    (ex-broker names, non-current adviser names on misc-insurance lines,
    hostile spreadsheet strings, a write attempted by a non-owner). This was
    a regression-and-edge-case pass against already-correct code, not a bug
    hunt that came up empty by luck — the fee-paid-write and
    `#case-mark-np`-still-exists checks specifically targeted the two
    places a real regression was most plausible, and both held.

R47 notes: Gate 0 of the post-import red team's two day-one bugs — both
`admin/app.js` + `admin/mock-supabase.js` only; the SQL side of Bug A
(`get_briefing`'s rate_urgent block gaining `and c.rate_end_date >=
current_date - interval '18 months'`) was already migrated to prod, so this
round's own commit is the app/mock mirror of it plus Bug B outright. No
`index.html`/`admin.css`/schema change.

  - **Bug A · rate-recency floor.** Rate feeds had no lower age bound, so a
    back-book rate that ended years ago (oldest 2017 in production) flooded
    My Day, the dashboard KPI strip and the dashboard Rate & ERC drawer
    equally with a rate ending next month. Four call sites, one shared
    constant/predicate:
      - `RATE_ACTION_FLOOR_DAYS = -Math.round(18 * 30.44)` (≈ -548) and
        `rateWithinActionFloor(a, on)` — `admin/app.js`, new module-level
        consts, `!on || a.days_to_rate_end >= RATE_ACTION_FLOOR_DAYS`.
      - `renderTodayKpis`' `ratesSoon` (the "Rates ending ≤Nmo" KPI tile)
        gained `&& rateWithinActionFloor(a, true)`.
      - `buildRateErcFeed` gained `opts.recentOnly`: when true, BOTH
        `ratesSoonAll` and `ercFlagsAll` require the floor. `loadDashboard`'s
        call (feeding `#alerts-rateerc`) passes `recentOnly:true`;
        `loadRetentionRates`' call (feeding `#ret-rates-list`) does NOT —
        deliberately, the full lapsed recovery book is the Retention page's
        whole purpose.
      - `mock-supabase.js`'s `rpc_get_briefing` rate_urgent block mirrors the
        same floor inline: `days <= 60 && days >= -Math.round(18 * 30.44)`.
    `tests/r47.js` §A pins the floor at the RPC directly (get_briefing,
    bypassing every renderer): ~4y-ago excluded, 3mo-ago and a future 30-day
    rate both present, the ~18mo boundary at both whole-month (17mo present/
    19mo absent, the round brief's own framing) and single-day precision
    (read live off `RATE_ACTION_FLOOR_DAYS` rather than a hardcoded -548, so
    it can never silently drift from the app's own constant — §A6/§A7 prove
    the exact floor day is included and the very next day is the first
    excluded one). §B calls `buildRateErcFeed` directly with and without
    `opts.recentOnly` (the exact two call shapes the dashboard and Retention
    page use) and proves the SAME old-ended case is excluded under one and
    present under the other, at the one function both surfaces share,
    before ever touching a DOM. §C drives the real pages: the same old-
    ended case is invisible to the dashboard KPI tile (a before/after seed
    delta) and to `#alerts-rateerc`'s rendered rows, then — same case, same
    page session — still shown on `#ret-rates-list` once navigated to
    Retention. This dashboard-floored/retention-unfloored split is the
    crux of Bug A and is tested explicitly, not merely implied by a passing
    count.
  - **Bug B · cold segment ignored import provenance.** The back-book import
    wrote 2,854 notes dated import-day, one per imported policy/deal
    (`"SB-IMPORT-1 · …"`); `loadClientData`'s "last contact" map counted ANY
    note as contact, so ~1,133 of 1,162 imported clients read "contacted
    today" and the cold segment collapsed to ~29 — the dangerous direction
    of wrong, a real gap presenting as a clean book.
      - `SYSTEM_NOTE_RE = /^\s*SB-IMPORT-\d/` and
        `isSystemProvenanceNote(body)` — new module-level in `admin/app.js`.
      - `loadClientData`'s `case_notes` read widened to
        `select("case_id,created_at,body")`; its bump loop now skips a note
        where `isSystemProvenanceNote(n.body)` is true, so a
        provenance-only note leaves NO entry in the `last` map at all
        (filtered before the bump, not merely down-ranked).
      - ONE builder, both surfaces: `loadClientData` feeds `clientDataCached`/
        `coldClients`, which is what BOTH the Clients-page cold segment and
        the Retention-page cold panel read from — one fix, two surfaces
        fixed together, by construction rather than by coincidence.
      - The dashboard's "no-next-action radar" (`loadUnactioned`) is
        unaffected — it never reads `case_notes` at all, only live cases.
    `tests/r47.js` §E proves the pure predicate directly (page.evaluate
    against the bare `isSystemProvenanceNote` function): the prefix matches
    with and without leading whitespace, a mid-body mention of the same text
    does NOT match (it is a prefix regex, not a substring search), no digit
    after the dash does not match, null/undefined/empty all read false, and
    (a defensive spot-check, not a promised behaviour) the match is
    case-sensitive. §F proves it live at the module-state level
    (`clientDataCached`'s own `last` map, `coldClients()`): a client whose
    ONLY note is an SB-IMPORT provenance note has no `last` entry and reads
    as cold; a client with a real human note dated today has a `last` entry
    timestamped today and reads as NOT cold. §G proves the same thing on the
    real Clients page (`#client-segment`'s Cold chip): the system-note-only
    client's row is in the list with a "no contact" `.client-lastcontact`
    line (not a phantom "contacted today"), the real-note client's row is
    absent from it entirely.
  - **Repairs to pre-existing suites: ZERO.** The full battery was re-run to
    completion (not assumed) — all 47 pre-existing `tests/*.js` files plus
    `smoke.js` passed at their exact pre-R47 counts, unedited. Confirmed
    by grep before writing a single test, then confirmed again by the run
    itself: the base fixture's oldest `rate_end_date` is `ca018` at -132
    days (nowhere near the -548 floor — the nearest fixture case is roughly
    a third of the way to it), and zero `case_notes` bodies in the base
    fixture match `/^\s*SB-IMPORT-\d/`. Every test file that seeds its own
    `rate_end_date` (`r12b.js`, `r35.js`, `r38.js`, `r43.js`, `r5_batch*`,
    `r29_scale.js`'s ~2,500-case PAST/FUTURE arrays which DO reach as far
    back as -900 days) was individually checked: none of them assert an
    exact rate_urgent/ratesSoon/ercFlags COUNT that an old-ended synthetic
    case would move (`r29_scale.js`'s own `#briefing-list` check is a bare
    `>= 0` sanity, not a number; `r12b.js`'s two far-past `rate_end_date`
    literals feed the case-modal's own `#cs-retention-btn`/`.ret-tome-cb`
    widget, an unrelated code path buildRateErcFeed never touches). The
    battery run confirms this held: r5_batch1–9 (560 combined), r64, r8_rev,
    r8_touch (151 — unaffected, exactly as predicted: it recomputes "cold"
    from `case_notes` with NO provenance filter, but the base fixture has
    no provenance notes to disagree over, so its ground truth and the app's
    honest one already agreed before this round), r9_adv, r9_docs (255/0),
    r9_embed, r11_ux through r45 — every one unchanged.
  - **A REAL DEFECT FOUND, NOT FIXED (test + HARNESS.md change scope only),
    reported rather than papered over — `tests/r47.js` §D.** `renderTodayKpis`'
    R47 edit touched exactly one line: `ratesSoon` (`admin/app.js` ~L5685)
    gained `&& rateWithinActionFloor(a, true)`. The very next line,
    `ercFlags` (~L5686, the "ERC outlasts rate" KPI tile) did NOT:
    `const ercFlags = alerts.filter((a) => a.erc_outlasts_rate &&
    alertMine(a));` — same source array (`dashKpiData.alerts`, i.e. the
    live `v_alerts` read), same drawer both tiles open
    (`kpiGoto('rates')`/`kpiGoto('erc')` both scroll to `#alerts-rateerc`),
    but only one of the two tiles was floored. §D1 confirms the drawer
    itself is correct — `buildRateErcFeed`'s `ercFlagsAll` IS floored under
    the dashboard's `recentOnly:true`, so an ERC-outlasts-rate alert on a
    rate that ended years ago never renders as a row. §D2 confirms the
    mismatch is real, not a wording quibble — seeding exactly that case
    moves the KPI tile's own number up by one. §D3 asserts the tile stays in sync with the drawer its own click opens.
    It initially failed (click the tile, get one fewer row than promised —
    precisely the "badge counts rows the list does not show"
    shape `app.js`'s own W-16 comment already names two lines above the very
    code this round edited. §D4a/§D4b confirm the OTHER direction is clean
    on the same real page: a live, future-ending ERC alert is not wrongly
    dropped by the floor either (`rateWithinActionFloor` only ever excludes
    the past side — a case with `days_to_rate_end > 0` always clears it
    regardless of `on`), matching the builder-level proof at §B3/§B4. Root
    cause and fix, both one line, same shape as the round's own `ratesSoon`
    edit: `admin/app.js` ~L5686 gained `&& rateWithinActionFloor(a, true)`
    on the `ercFlags` filter, identical to what `ratesSoon` carries one line
    above it. FIXED the same round — §D3 now passes, suite 44/44.

R44 notes: Stonebridge payment reconciliation — two Owner-only panels at the
foot of Monday money (`#money-recon-panel`, `#money-procrates-panel`),
already built/uncommitted before this test-writing pass started
(`admin/app.js` ~L22840-23915, `admin/index.html` #money-recon-panel/
#money-procrates-panel, `admin/mock-supabase.js`'s three new R44_TABLES).
No real product bug was found — every behaviour `tests/r44.js` set out to
prove held on first run once the suite's OWN bugs (below) were fixed; this
was a test-writing pass against already-correct code, not a bug hunt that
came up empty by luck.

  - **§A/§B — the two parsers, called directly with a plain array-of-arrays
    (no spreadsheet needed at all).** `parseProcRatesSheet`/
    `parseStatementSheet` are pure functions over an AoA, so §A proves the
    header-name-driven column mapping (including the fallback preference
    order — "Stonebridge" beats bare "Rate" beats "Proc Fee" when more than
    one is present), the skip/keep/count rules for a blank, non-numeric, or
    out-of-[0,1] rate cell, and that an EXPLICIT nought is kept in `rows` but
    excluded from `usable` (an expected-fee check must never be invented out
    of a rate the card never gave). §B proves the Ref: scan (rows 0-4, any
    cell), the header row detected via newline-bearing header text collapsed
    by `r44Head()`, firm-row-vs-adviser-row classification via the "Total for
    X" trailer pre-scan, subtotal/total-row skip, £-and-comma and
    accounting-format-negative money-cell parsing, and totals taken from the
    "Total for this statement" row when present vs SUMMED from the lines when
    it is absent.
  - **§C — the matcher, called directly with synthetic case/line objects (no
    DB, no spreadsheet).** `suggestStatementMatches` is deliberately pure for
    exactly this reason (its own comment in `admin/app.js` says so); §C
    exercises both admission rules (surname hit OR account-history hit —
    proving account-history admits ALONE, the deliberate exception a takeback
    needs since a takeback's addressee carries no useful surname), the
    scoring breakdown (acctHist +10, lender +2, amount +2, unpaid +1),
    confidence (high iff untied AND (acct OR surname+lender+amount)), a
    genuine SCORE TIE forcing confidence to low even though a case was
    picked, `r44ReversalPairs`'s tight tolerance (exact/near-exact same-
    account opposite-sign pairs; a positive-gross "takeback" never initiates
    a pair; a candidate partner that is itself a takeback is excluded),
    `r44ExpectedFee`/`r44FeeVerdict` boundary math (±10% of the NEAREST
    bound, delta measured from the RAW expected bound not the tolerant one),
    and `r44Surnames` edge cases (hyphenated surnames kept whole, a bare
    single-letter fragment or a title-only fragment dropped, comma/&/and
    splitting, dotted-initial collapsing, cross-person de-duplication).
  - **§D-§J — the real upload/import/review/confirm flow**, driven through
    an actual `.xlsx` file input (see the CDN-403 note in the battery
    paragraph above for the `bootXlsx()`/`addScriptTag` technique). Uses
    deterministic, uniquely-tagged fixture cases inserted straight into the
    mock (`mkFixtureCase()`, following the same `insertClient`/`insertCase`
    pattern `tests/r38.js` uses) rather than picking arbitrary rows off the
    base fixture, so every matcher/confirm assertion is checkable by
    construction. Covers: owner-only gating on p1 AND p2 (panels hidden,
    forced `loadMoneyPage()` self-gates, reads empty, write 42501); the rate
    card's replace-wholesale semantics; a genuine duplicate-ref 23505 with no
    half-import; a FORCED `commission_lines` insert failure (monkey-patching
    `db.from` — see the gotcha below) proving the statement row is deleted
    (FK cascade) rather than left half-imported; all five review groups
    rendering, pre-ticked-only-when-confident checkboxes, the re-pick
    `<select>`, the renewal per-adviser aggregate, and the takeback tint
    class; every confirm variant — a plain mortgage receipt (dates + the
    R13-M2 legacy-column rule + note), all FOUR fee-fix shapes (case with no
    proc fee → always set regardless of the checkbox; a ≤£1 delta → no
    checkbox rendered at all, amount untouched; a >£1 delta left UNticked →
    checkbox shown, OFF by default, amount untouched; the same >£1 delta
    TICKED → amount updated to the banked gross), a same-statement reversal
    pair (one net-£0 note, no task, BOTH halves confirmed together), a real
    unreversed clawback found by ACCOUNT HISTORY ALONE with a deliberately
    mismatched addressee surname (CLAWBACK note + an owner `case_tasks` row
    due `localDateStr()` today, paid date never touched), a protection
    receipt (note only, no fee column touched), the bulk "Confirm ticked"
    path, dismiss/un-dismiss, and a CONFIRMED line refusing dismiss; the
    statement-list's confirmed/takeback counters; review re-rendering FROM
    THE DB (recomputes suggestions fresh but reads matched_case_id/
    match_status straight off the stored row) after a close+reopen; and a
    hostile-spreadsheet-string (`<script>`/`<img onerror>`/`<svg onload>`)
    spot-check proving `esc()` renders every cell inert.
  - **Two bugs found and fixed IN THE TEST FILE itself, not the product**,
    both worth a note for whoever writes the next suite in this style:
    (1) A forced-write-failure monkey-patch of `db.from("commission_lines")`
    that keys off the TABLE NAME alone is wrong the moment the code under
    test reads that table before it writes to it — `r44LoadPriorLines()`
    calls `db.from("commission_lines").select(...)` before
    `r44ImportStatement()`'s own bulk `.insert(...)`, so a one-shot "fail the
    next call to this table" flag gets silently consumed by the READ and the
    real INSERT sails through untouched. The fix wraps `.insert` itself
    (consuming the flag only when insert is actually called), never the
    table lookup. (2) `reconState`/`FEE_TYPES`/`db`/every other top-level
    `let`/`const` in `admin/app.js` is reachable from `page.evaluate` as a
    BARE identifier (same JS realm, same lexical global scope) but NEVER as
    `window.reconState` — only `var`/function declarations attach to
    `window`; `let`/`const` do not. `window.reconState.picks[...]` threw
    `Cannot read properties of undefined`; `reconState.picks[...]` (bare)
    works. `tests/r38.js`/`tests/r43.js` already establish this pattern for
    `window.__mockDb`/`window.__mock` (both deliberately `var`-attached test
    hooks — see `admin/mock-supabase.js` ~L6335) but nothing previously
    documented the bare-identifier route for the PRODUCT's own `let`/`const`
    globals; worth remembering for any future suite that wants to peek at
    `app.js` module state directly.
  - **`smoke.js` deliberately left untouched** — see the battery paragraph
    above for why (money has never been one of smoke's swept pages, unlike
    R38's retention which already was).
  - `tests/r5_batch2.js` (112/0) and `tests/r13.js` (142/0) were re-run
    UNEDITED specifically to prove the `feePaidPatch()` extraction (lifted
    verbatim out of `markFeePaid`, R13-M2 note at `admin/app.js` ~L13359, so
    R44's mortgage-receipt confirm could reuse the exact same "paid only once
    every fee with an amount is dated" rule rather than reimplement it) left
    the Mark-fee-paid overlay itself byte-for-byte unchanged in behaviour —
    both suites' counts are unmoved from their pre-R44 baseline.

R45 notes: post-import Data Health honesty — two independent predicate
tightenings shipped together (`admin/app.js` ~L24173 + `admin/mock-
supabase.js` ~L4670 — no `index.html`/`admin.css` change, no schema).

  - **1 · `noMilestoneDate` (#dh-tile-milestone / #dh-milestone-panel) gained
    a 180-day completed-case freshness guard.** A COMPLETED case whose
    `completed_at` is more than 180 days old is now excluded outright — the
    back book will never get an application/offer date backfilled, and MI
    velocity only counts cases carrying both dates anyway, so an old
    completion's blank milestone reads as history, not a fault. Deliberately
    narrow: live stages are untouched (guard only ever fires for
    `stage === "completed"`); a completed case with NO `completed_at` at all
    (`cs.completed_at &&` short-circuits) keeps showing — that's
    `#dh-tile-nocompleted`'s fault to resolve first, and once a date lands
    this rule takes over. Boundary is `daysSince(completed_at) > 180`:
    exactly 180 days is still included, 181 is the first excluded day —
    `tests/r45.js` §A6 pins both sides of that boundary with date-only ISO
    strings (immune to time-of-day flake, same technique R27/R42's own
    day-boundary seeding already uses).
  - **2 · `completed_missing_rate_end` (mock-supabase.js's `get_data_quality`
    RPC, which `#dh-tile-rateend`'s `.num` renders verbatim) brought to full
    parity with the just-migrated prod RPC.** Four new exclusions: tracker/
    variable rate_type (no fixed end to chase), retention successors
    (`retention_source_case_id` set — the question belongs to the source
    case), non-mortgage records (`loan_amount` null AND no
    `mortgage_account_number` — not a mortgage at all), and a completed deal
    SUPERSEDED by a newer completed deal on the same client + normalized
    property address (the back-book import writes exactly this shape on a
    remortgage-with-us). `tests/r45.js` §B1–§B6 seed one case per exclusion
    (plus a genuine counted mortgage with no property address at all, so no
    superseded-pair match is even possible) and prove each one lands on the
    correct side; §B7 confirms the base fixture's own honest number didn't
    move this round (old naive formula and new parity formula already agree
    at 1) — the fixture simply never happened to contain a case any of the
    four new exclusions apply to, which is exactly why the synthetic seeds
    in §B1–§B6 exist.
  - **FIXED — see "R45 follow-up notes" above.** (History: this was
    originally a REAL, PRECISE inconsistency found while writing
    `tests/r45.js` — `#dh-tile-rateend`'s `.num` read the new, honest
    `dq.completed_missing_rate_end`, but its own click-through panel
    (`#dh-rateend-panel`) and the `#dh-readiness` rollup both still read
    `noRateEnd`, a separate, un-migrated local predicate carrying NONE of
    the four new exclusions, so an operator could see "N" on the tile,
    click it, and get MORE than N rows — left deliberately unfixed and
    reported rather than papered over, test-only change scope at the time.
    A same-round follow-up fix then pointed `noRateEnd` at the identical
    four exclusions `completed_missing_rate_end` already applies, closing
    the gap for every case except one narrower residual the follow-up's own
    verification (`tests/r45.js` §C8–§C10) found in the RPC mock itself —
    see "R45 follow-up notes" above for that one.)

R43 notes: two independent, already-built, uncommitted features shipped
together (`admin/app.js` ~L8278-8600 + `admin/mock-supabase.js` — no
`index.html`/`admin.css` change), plus one unrelated harness fix bundled into
the same pass.

  - **T1 · briefing rate_urgent/retention-successor parity.** The mock's
    `rpc_get_briefing` (`admin/mock-supabase.js` ~L4429) gained the same two
    rules production's RPC already had and app.js's own client-side
    `retentionSuccessorSets` (R35 §4) already enforced on the Rate & ERC
    drawer: a case with a LIVE retention successor (`retention_source_case_id`
    pointing at it, successor's own stage not `completed`/`not_proceeding`)
    is silent in `rate_urgent`, and a live successor is silent about its OWN
    (inherited) rate end too — both because the conversation is already open
    on a case. A `not_proceeding` successor suppresses nothing and never
    alerts itself; completing a successor returns the source's alert and
    frees the successor to raise its own. Zero base-fixture rows change
    under the new predicate.
  - **T2 · saved views move to the server.** `public.saved_views` (PK
    `user_id,scope,name` — the mock's `pkCols()` gained multi-column PK
    support for this) is now the primary store for Clients/Pipeline saved
    filter views; `localStorage.nx_views_v1` is DEMOTED to a fallback and is
    never deleted, so a browser still pointed at an un-migrated database
    keeps working exactly as R31/R37 shipped it. `viewsMode` ("db"/"local"/
    null) decides which store `savedViews()`'s synchronous cache reads from;
    `loadSavedViews()` fires once a session (from `loadPipeline`/
    `loadClients`, before `seedStarterViews`), reads the table, and either:
    finds rows (uses them), finds zero rows with a present local key (ONE-TIME
    MIGRATION — writes the local views as rows plus a `{scope:'_meta',
    name:'seeded'}` marker row, leaves the local key in place), or finds zero
    rows with no local key and a resolved identity (seeds the three
    role-appropriate starters plus the marker). The marker is the whole
    reason deleting every named view never re-seeds the starters: the table
    is never reporting genuinely zero rows again, because the marker row
    survives every delete a user can drive (it is not offered in either
    dropdown, so `deleteView()` can never reach it). A failed write mirrors
    into the cache AND `localStorage` and fires exactly one "this device
    only" toast a session (`viewsWriteWarned`), never a second one for a
    second failure. RLS is per-user on select/update/delete, enforced in the
    mock's `_matching()` (not `readFilter()`, which only redacts the SELECT
    path) — a row seeded directly into `window.__mock.db.saved_views` under
    a different `user_id` is invisible to this persona's own `select()` and
    untouched by a same-named `delete()`. `window.__setSavedViewsSupported
    (false)` makes every op on the table answer 42P01, exercising the local
    fallback end to end (starter seed included) exactly as R30's
    `__setErrorEventsSupported` does for `error_events`. The table's own
    `saved_views_name_chk` CHECK (1–120 chars) is mirrored as a `23514` in
    the mock's `writePolicy`; the app does not pre-truncate a saved name
    before sending it, so an over-long name degrades exactly like any other
    write failure — the cache and local mirror keep it for the rest of this
    session, the table never does.
  - **Unrelated harness fix bundled into this pass: `tests/r9_docs.js` never
    exited on its own.** Pre-existing, not something this round's product
    code touched. Its fallback server (started only when nothing already
    answers on :8099) is spawned with `{stdio:"ignore", detached:true}` and
    a `process.on("exit", …)` handler that kills the server's process group
    — the exact pattern every sibling batch-spawn suite
    (`tests/r5_batch1..9.js`, `tests/r9_adv.js`, `tests/r9_embed.js`,
    `tests/r64.js`) also uses. The difference: every one of those siblings
    ALSO calls `process.kill(-server.pid, …)` in their own `finally` block
    AND ends with an explicit `process.exit(failures.length ? 1 : 0)`.
    `r9_docs.js` had neither — it only called `process.exit(1)` on the
    failure branch, never on success. A detached child process, unless
    `.unref()`'d, keeps Node's event loop alive indefinitely waiting on it
    (Node's own documented behaviour: "By default, the parent will wait for
    the detached child to exit"), so once the 255 checks finished the
    process simply never reached the end of the file — the `process.on
    ("exit", …)` cleanup that WOULD have killed the server never got the
    chance to fire, because `exit` never fires until something calls
    `process.exit()` or the event loop drains, and the un-unref'd child kept
    it from ever draining. Confirmed by direct comparison against
    `tests/r42.js` (spawns the SAME kind of fallback server, non-detached,
    and calls `server.kill()` + `process.exit()` explicitly — exits
    cleanly). Fixed the same way every sibling suite already does it: added
    an unconditional `process.exit(failures.length ? 1 : 0)` at the very end
    of the success path (mirroring the existing `.catch(… process.exit(1))`
    on the outer promise) — the `process.on("exit", …)` cleanup registered
    at spawn time still runs synchronously as part of `process.exit()`
    exactly as it always would have, it just needed the call to actually
    happen. None of the 255 checks were touched. Verified: `node
    tests/r9_docs.js; echo EXIT:$?` now prints `R9_DOCS: 255 checks, 0
    failures` followed by `EXIT:0`, both standalone and as part of the full
    battery.

`tests/r43.js` (78 checks, §1–§12) covers T1 and T2 on fresh, isolated pages
per section, the same convention every suite in this harness uses. §1/§2
prove T1 by calling `get_briefing` directly (`p_scope:"all"`) against a
seeded source+successor pair, never the rendered Today list — before/during/
after-completing for the live-successor case, and the not_proceeding case
separately; §3 is a light R35 spot-check confirming the CLIENT-SIDE Rate &
ERC drawer (an entirely different code path from the mock RPC T1 touches)
is unaffected. §4 proves the DB-mode starter seed (role-appropriate names,
correct `user_id`, `localStorage` genuinely untouched) for both an adviser
and an owner. §5/§6 drive the REAL UI (`#board-view-save`/`#board-view-del`
+ a stubbed `prompt()`/`confirm()`) to prove save-is-upsert (re-saving the
same name updates the one row, never appends a second) and delete removes
the row and the dropdown option. §7 proves the anti-reseed marker by
deleting every named view through the app's own `deleteView()` and then
forcing a second, same-session read (`viewsLoadStarted = false;
await loadSavedViews()` — a top-level `let`, readable/writable by bare
identifier from `page.evaluate`, the same fact `window.__errorLog`
(tests/r30.js) and the `window.__mockDb.from` monkeypatch (tests/r13.js)
already establish for this harness) rather than reloading the page, which
would wipe the mock's whole in-memory table and prove nothing. §8 proves
the one-time migration (a preset local store + an empty table migrates into
rows, the local key survives, no starter double-seed). §9 proves the local
fallback reproduces R31/R37 in full via `__setSavedViewsSupported(false)`.
§10 proves the write-failure mirror + exactly-one-toast contract across two
consecutive failed saves. §11 proves the over-120-char name is refused with
`23514` and degrades like any other write failure, both through
`saveView()` and via a direct `upsert()` against the table. §12 proves
cross-persona isolation by seeding a foreign-owned row directly into the
shared `window.__mock.db.saved_views` array (CURRENT_UID itself is not
exposed for swapping mid-page — it lives inside `mock-supabase.js`'s own
closure, and `window.__mock.readTableAs()` deliberately bypasses
`saved_views`' own per-user filter, since that filter lives in
`_matching()` rather than `readFilter()` — confirmed live before relying on
either fact) and proving this persona's own `select()`/`delete()` never
reach it.

No product bug found. `admin/app.js` and `admin/mock-supabase.js` were not
modified for this pass beyond what `tests/r9_docs.js`'s teardown fix
required (a test file, not product code) — R43's product code (the
`rate_urgent` predicate, the `saved_views` table + RLS + PK-list upsert
support + feature-gate, `loadSavedViews`/`saveView`/`deleteView`/
`seedStarterViews`'s R43 rewrite) was already built/uncommitted before this
session started, and every behaviour `tests/r43.js` set out to prove held
on first run. Ran the WHOLE regression battery (`smoke.js` through
`tests/r42.js`, plus the recreated `tests/r21.js`) alongside the two new/
repaired suites; every pre-existing suite passed at its exact pre-R43 count
(see the table above) except the two documented, non-masking repairs to
`tests/r31.js` and `tests/r37.js`. `node smoke.js` alone: 152/0. Full
battery: 4,277/4,277.

R21 notes: RECREATED, not new — `tests/r21.js` covers ROUND 21's
resilience/observability work, which predates this checkout's committed
history (`admin/app.js` still carries the "R21 Part A/B/C" comments the
product code was written against; R30's and R33's own notes above already
refer to "R21 Part A"/"R21 Part C" as prior art) but whose OWN acceptance
suite was never committed. Recreated by reading `admin/app.js`'s R21
comments directly (~L22 Part A, ~L8777/14200/20407 Part B, ~L20696 Part C)
rather than reverse-engineering intent from a later round's notes about it.
Three parts, all in-SESSION (the persisted-diagnostics half, `error_events`
and everything downstream of it, is R30's own territory and is deliberately
NOT re-proven here — see the file's own header comment for the exact
boundary):

  - **Part A — global capture.** `window` `error`/`unhandledrejection`
    listeners feed `logClientError()`, which pushes onto `ERROR_LOG` (an
    in-memory ring buffer, `ERROR_LOG_CAP`=100, session-only, never
    persisted client-side — a reload starts it empty). A repeat of the
    LAST entry's message within `ERROR_DEDUPE_MS`=5s bumps `.count` instead
    of pushing a new row and raises no second toast; a genuinely new entry
    raises exactly one. Messages are truncated to 500 characters.
  - **Part B — skip-and-count resilient rendering.** Three render loops
    (the pipeline board's cards, the client list's rows, Reports' Pipeline
    MI aggregation) each wrap ONE record's work in try/catch: a genuine
    exception calls `logClientError("caught", …, {recordId, where})` and
    lets every OTHER record keep rendering, with a small "N record(s)
    couldn't be displayed — logged" note in place of a white screen.
  - **Part C — the Diagnostics panel**, relocated to Settings by R33
    (`#diag-details` → `#report-diag-section`): `#diag-error-table` renders
    `ERROR_LOG` newest-first; `#report-diag-csv`/`#report-diag-copy`/
    `#report-diag-clear` export/copy/clear the SESSION log (never the
    persisted one — that button is `#report-diag-persist-clear`, R30's own).

`tests/r21.js` (52 checks, §A–§J) proves Part B with REAL, naturally
occurring exceptions rather than simulated calls into `logClientError` —
each of the three loops calls a `function`-declared (therefore
`window`-overridable, confirmed live: a top-level `function` in this
classic, non-module script becomes a `window` property, unlike a top-level
`const`/`let`) helper that is invoked ONLY inside that loop's own per-record
try/catch, never in any earlier, unguarded code path (this matters: `cardAge`
is called both inside the board's per-card try AND in its earlier, unguarded
sort comparator, so overriding it throws before a single card is
skip-counted — `nextStageFor` is the one actually used here, called only
inside the try). Reports' Pipeline MI is proven differently, and more
strongly: `renderPipelineMI()` is called DIRECTLY with a landmine object (a
`get completed_at()` that throws), proving the catch is genuinely
unconditional rather than tolerant of one specific known-bad shape. §F
proves the OLDER, sibling `renderLoadError()` safety net for a CONTROLLED
`{error}` response — the key negative assertion is that a controlled query
failure adds NOTHING to `ERROR_LOG`, which is Part A's territory alone.

No product bug found. `admin/app.js` was not modified for this pass. Ran
alongside the rest of the R43 battery; every check passed on first run,
including the full battery (see the table above).

R42 notes: Reports regrouped into five labelled sections with a jump-nav, six
report ledgers folded behind `<details>` drawers, basis-repeat prose trimmed,
the CSV glyph unified, the Settings doc-chase note and the Emails explainer
folded behind ⓘ expanders, and Data-Health's zero-count fault tiles hidden
behind a clean-toggle — all already-built and committed (`ef54ded`) before
this session started (`admin/app.js` + `admin/index.html` + `admin/admin.css`
only, no schema).

**Reports DOM order + jump nav.** `#reports-jump` (new, `hidden` until built,
NOT `position:sticky` — `#rep-nav`, R11-4, is the sticky strip on this page
and a second one would stack on it) sits above the unchanged `#rep-nav`. Five
`<h3 class="report-section-head" id="rsec-*">` headers now split the page —
My numbers → This month → Pipeline MI → Money & book → Service & quality —
with three whole blocks physically moved to match (forecast/completions+
introducers/LTV up into §4; lead response/NPS/advocacy/conveyancers down into
§5). `REPORT_SECTIONS` declares the five groups' member panels; exactly like
`REPORT_JUMP_SECTIONS`/`buildReportsJumpNav()` before it, `buildReportSectionNav()`
never re-tests `MY_ROLE` — it asks each section's own panels whether any of
them is visible (`repJumpVisible()`, shared with `#rep-nav`), so a section
with nothing visible loses BOTH its button and its header (`tests/r42.js` §A,
§B: owner loses "My numbers", adviser loses "Service & quality", each proven
on both the button and the header).

**Six ledger drawers.** Each of the six Reports panels that leads with a
figure and then a full row-listing table now wraps that listing in
`<details class="report-ledger">`, closed by default: `#report-owed-table`
(`.owed-case-row`), `#report-rateend-table` (`tr.rb-bucket-row`),
`#report-nps-list` (`.nps-row`), `#report-ltv`, `#report-conveyancer-body`
(`tr[data-firm]`), `#report-introducers` — `REPORT_LEDGERS` names all six,
each with its own row selector and noun (a total-row or header is never
counted as evidence). `buildReportLedgerCounts()` appends the live count to
each `<summary>` via a trailing `span.ledger-n` — free, because the rows are
already in the DOM by the time it runs. `#owed-csv-btn`/`#report-owed-buckets`/
`#report-rateend-recover` all sit outside the drawer and stay fully usable
with it closed (`tests/r42.js` §C, §D). One drawer behaves differently by
design, not by bug: `#report-nps-list`'s panel (`#report-nps-panel`) is
itself opt-in, reached only via the "Avg review score ▾" tile
(`#report-nps-tile` → `toggleNpsList()`) — revealing THAT panel also opens
its ledger drawer, because making a reader click twice to see the same list
they just asked for would be a disclosure behind a disclosure (`tests/r42.js`
§C4–§C7).

**Basis-repeat prose trimmed, not rewritten.** `#report-basis-legend` (the
one legend every money label on the page points back to) is byte-for-byte
unchanged — it is the panel-specific repeats of ITS content that were cut.
`#month-legend` no longer restates which figure is earned-vs-banked (that is
`#report-basis-legend`'s own job, four panels up on the same page, to the
same Owner-only reader); it now ends "…scoped to the month selected above
(bases: see legend above)." `#report-owed-basis` no longer says "the same
basis as 'Fees banked' above" nor recaps the definition of "outstanding" in a
parenthetical; it now ends "— basis: outstanding (see legend above)". Neither
change touches a calculation, a basis, or the panel-specific facts each line
still states in full (`tests/r42.js` §E, §F).

**One download glyph.** Every CSV control on the app now reads ⭳ — the glyph
the MI panels, the diagnostics export and the drill-downs already used —
rather than a second glyph (⬇) meaning the same thing on three controls:
`#owed-csv-btn` ("⭳ CSV"), `#csv-btn` ("⭳ Download CSV"), `#client-bulk-csv`
("⭳ Export CSV"). Ids, labels and behaviour are otherwise untouched; zero ⬇
remain anywhere in the rendered app (`tests/r42.js` §G, checked via
`page.evaluate` over the live DOM, not the source).

**Settings doc-chase note.** `#doc-chase-note` moves from `<p>` to `<div>` —
a `<details>` inside a `<p>` is parser-closed, which would have thrown the
folded rules OUT of the element the copy tests read — and now holds one
short, visible sentence (still interpolating `docChaseDays()`) plus
`<details id="doc-chase-more"><summary>ⓘ Full rules</summary>` around the
original ~1,020-character paragraph, both interpolations intact
(`tests/r42.js` §H).

**Emails explainer.** The page's opening prose — close to 2,000 characters
before the status chips and the list — is cut to two sentences; everything
else, including the R8/R9 copy-audit paragraphs (`#emails-r8-note`/
`#emails-r9-note`, reproduced WORD FOR WORD, ids intact), now sits inside
`<details id="emails-explainer">`, closed by default. `textContent` traverses
into a closed `<details>` unchanged, so any suite reading these notes by
content rather than by visibility was never at risk (`tests/r42.js` §I).

**Data Health's clean-tile fold.** Thirteen fault tiles — the 11
`dhReadinessChecks` tiles plus `#dh-tile-failed` and `#dh-tile-nopolicystart`
— get class `dh-clean` (`display:none` via `.kpi-row:not(.dh-show-clean)
.kpi.dh-clean`) the moment `dhFault()` sees their own count is 0; nothing is
removed from the DOM, so every tile keeps its id, wiring and number.
`#dh-clean-toggle` ("✓ N checks clean ▸" ⇄ "▾ hide", `aria-expanded`,
Enter/Space via its own `onkeydown`) reveals them by adding `.dh-show-clean`
to `#dh-kpi-row`; it renders only when `dhCleanN > 0`, so it is absent
outright once nothing is clean. The four informational tiles — waiting on
documents, shared property addresses, vulnerable clients, automation
suppressed — and Clients-total are never wrapped in `dhFault()` at all, so
they are never hidden at any count, proven at a genuine 0 by wiping every
case and neutralising every client's `is_vulnerable`/`suppress_automation`
flag rather than merely reading the fixture's current (non-zero) numbers
(`tests/r42.js` §J3, `wipeToZeroInformational()`). `#dh-readiness` (R31,
unchanged) already excludes every clean tile by construction — it only ever
lists checks with count > 0 — so the two mechanisms can never disagree;
`tests/r42.js` §J4 cross-checks all 11 shared tile ids directly rather than
assuming it.

**The one repair, and why it is the only one.** `tests/r27.js` §A7 clicked
`#dh-tile-deadbook` on the base fixture, where its count is 0 — now `dh-clean`
and `display:none`. A Playwright `.click()` on a non-visible element blocks
until its 30s actionability timeout and then throws, which R27's own
structure turns into an unhandled promise rejection that kills sections
B–E outright (not a soft assertion failure — the process crashes). The whole
`tests/` tree was grepped for every other direct `.click()`/visibility
assertion on a `#dh-tile-*` id (per the task brief's own worked hypotheses):
`tests/r25.js`'s `#dh-tile-milestone` (count 41 on the base fixture, never
clean), `tests/r31.js`'s readiness-rollup click (a plain DOM `.click()` fired
from an inline `onclick=`, which fires on a `display:none` element exactly as
it always did — R31 was never at risk), and `tests/r34.js` (zero `dh-tile`
hits at all) — none needed a repair. `tests/r29_scale.js`'s own
`#dh-tile-deadbook` probe seeds thousands of synthetic overdue cases before
ever reading the tile, so it is never clean there either. See the repair
itself, and its five new toggle assertions, in the table above.

R41 notes: the Today page declutter — four dashboard drawers deleted, their
actions folded into My Day (`admin/app.js`, branch `r41/today-declutter`).

**Gone outright.** The New website leads drawer (`#leads-panel`/`#leads-list`/
`#leads-count`/`#leads-order`), Today's appointments (`#today-appts-panel`/
`#today-appts`), Tasks due (`#tasks-panel`/`#tasks-list`/`#tasks-scope-mine`/
`#tasks-scope-unassigned`/`#tasks-scope-all`) and the Retention pipeline
drawer (`#retention-panel`/`#retention-stats`/`#retention-list`/
`#retention-open-page`) are all gone from the dashboard — every one of those
ids is absent from `#page-dashboard` regardless of how much fixture data
would previously have filled them (`tests/r41.js` §A). `DASH_DRAWER_PANEL_ID`/
`DASH_DRAWER_KEYS` shrank to just `{rateerc: "rate-erc-panel"}` /
`["watchtower","unactioned","rateerc","revenue"]` — briefing (My Day),
watchtower, unactioned, rate-erc and revenue survive, in that locked DOM
order (`tests/r41.js` §A2b).

**My Day absorbed the actions, not just the data.** A `lead_new` row on My
Day now carries the adviser-routing select plus Accept and ✕ (discard,
through the same custom `#lead-discard-reason`/`#lead-discard-note` overlay
as before — never `window.prompt`) inline. A task row carries its snooze
chips and Done inline, repainting My Day alone (`snoozeRepaintAll` is now
just `loadBriefing`). A brand-new addition, not a straight port: an
appointment row on My Day gets quick-outcome buttons — both Attended/No-show
for a past-or-in-progress, unset appointment; neither once an outcome is set
(replaced by a persisted badge + Undo); neither for a future appointment.
`groupBriefRows()` folds multiple rows sharing one `case_id` behind a
"+N more" toggle — something the old, separately-scoped drawers never did —
which is why every repaired suite that drives a second task/lead/appointment
through My Day now gives it its own fresh case rather than reusing one across
fixtures (`tests/r12a.js` §D12, `tests/r5_batch3.js` §9).

**Retention's page absorbed everything its drawer only showed a capped slice
of.** The drawer's stats now live solely at `#ret-pipeline-stats` on the
Retention page, read via `loadRetentionPipelinePanel()`/
`readRetentionPipeline()` — nothing on the dashboard repaints them any more,
so a suite that changes the pipeline and expects the number to change has to
navigate to the Retention page to see it (`tests/r5_batch3.js`'s R5-6 fix).
The cold-clients panel there also gained a secondary sort: when two
never-contacted clients tie (`lc` empty for both), the tie now breaks by
`clientNextRateEnd()` — soonest future `rate_end_date` first, clients with no
rate-end date last, then name — proven with three fixture clients
(`ZZSoonest`/`MMLater`/`AANone`) deliberately named in reverse-alphabetical
order so the sort can't be mistaken for alphabetical (`tests/r41.js` §H).

**The tour shrank with the drawers it used to point at.** `TOUR_STEPS` went
from 6 steps to 4 (`#briefing-panel`, `#watchtower-panel`, the Pipeline nav
button, `#help-btn`) — the two removed steps pointed at drawers that no
longer exist. `tourRender()` still skips a dead target silently rather than
erroring, so `tests/r41.js` §F drives the tour to completion and asserts no
step names an id absent from the page; `tests/r12b.js`'s C1 now reads the
step count live off `TOUR_STEPS` instead of a hardcoded "of 6".

**Cross-surface plumbing, unchanged in shape, re-aimed at My Day.**
`window.gotoLeadInbox` still finds a lead by `select.lead-adviser[data-lead]`
and flashes its row (`.lead-flash`, 2200ms) — the row is now on My Day, not
the old leads drawer, so `tests/r41.js` §E asserts the flash lands on the My
Day row. The command palette's lead jump still navigates to the dashboard
and scrolls `#briefing-panel` into view (no per-lead target at that call
site — unchanged from before R41, just re-verified against the new panel
set).

**The Clients page also got a chrome tightening pass** — `.client-controls`
consolidated to three visible control groups; the harness verified 7 real
ids inside it (`client-views`, `client-view-save`, `client-view-del`,
`client-adviser`, `client-adv-note`, `cl-sort`, `cl-sort-note` — grepped
directly off `admin/index.html`, since the task brief's claimed count of 11
did not match what is actually on the page), all still live and functioning,
sorting still works from the new layout position, and the page's chrome
height is measurably shorter than its pre-R41 shape (`tests/r41.js` §G; the
height bound was widened from an initial 320px to 360px after the first run
measured 318px — too tight a margin given this environment's font metrics —
while still proving a real improvement over the documented ~397px pre-R41
figure).

`tests/r41.js` covers (§A–§I): the four removed drawers absent in locked DOM
order while the five survivors remain; the My Day lead row driven end-to-end
including the full discard-reason dialog and its "blank reason refused"
guard; task snooze+Done repainting My Day only; appointment quick-outcome
across past/in-progress/future/already-set states including Undo and title
escaping; the shrunk `DASH_DRAWER_KEYS`/`PANEL_ID`; `gotoLeadInbox`'s
`.lead-flash` landing on the My Day row; the command palette's lead jump; the
4-step tour completing with no dead target; the Clients page chrome
consolidation; the Retention cold panel's new secondary sort; and the
lightest-load lead-suggestion logic, unchanged and still exercised end to
end. None of the nine repairs above weaken what the original suite was
proving — each swaps a selector/surface the product moved for the new one
and reads back the identical fact.

R40 notes: the unified client timeline moved into the case modal
(`admin/app.js`, commits `9ba8e4b` + CTO follow-up `09832e2`).

**`#notes-list` is gone.** The case modal's notes used to render in their own
list, painted by a now-deleted `noteRowHtml()`. They now render inside the
SAME shared timeline the client record has used since SP3b — `#case-events-list`,
built by `buildClientTimeline()` and painted by `renderTimelineList()` /
`timelineRowHtml()`, scoped to the one open case. `#tl-more`'s single
hardcoded id is gone too (the case modal can be open over the client record,
so two `.tl-more` buttons can exist on screen at once) — each caller now
wires its own by class, through its own container: `#tl-list .tl-more` on
the client record, `#case-events-list .tl-more` in the case modal.

**Eight sources, one of them new.** `buildClientTimeline()` already read
notes, sent/failed emails, sent/failed SMS, appointments (by `client_id`,
so a client-level appointment with no `case_id` still lands on the right
client), inbound client emails and fact-finds; R40 adds a ninth
client-record filter chip and an eighth builder source for completed
`case_tasks` (`done_at` truthy) → `cat:"task"`, icon ✅, title
`"Task done: {title}"` (escaped, same as every other free-text source here).
The client record's `#tl-filters` grew its 9th chip, `[data-cat="task"]`
("Tasks done"), deliberately left OUT of `CONTACT_TL_CATS` — ticking a task
off is work done ON the case, not a conversation, so it cannot freshen the
"Last contact" line (`tests/r40.js` §7).

**The case modal has its own, smaller filter set and cap.** `#case-tl-filters`
carries just two chips — "All" (default) and "Activity" — because inside one
case's own history the stage-change rows ARE the history, not cross-case
noise the client record needs to default away from. `CASE_TL_CAP = 30` past
rows before "Show more" (+100 from there), against the client record's 100.
Every row (both surfaces) now carries `data-case` — the case it belongs to,
or `""` for a client-level row — because the case modal has to answer
"which case is this row on?" without re-parsing a chip (`tests/r40.js` §1/§2).

**CTO fix (`09832e2`): the case modal strips the per-row case tag.** Every
row `buildClientTimeline()` builds carries a `caseChip`/`caseLabel` (the
`.tl-prop` property chip or the `.tl-case` kind·lender label); inside a
single case's own modal every row already belongs to the case the header
names, so `window.openCase()` maps the scoped `tlItems` to blank those two
fields before render — no `.tl-prop`, no `.tl-case`, anywhere inside
`#case-events-list`, address or no address. The client record's own
`#tl-list` is a different call site and is untouched — the same case's
property chip still renders there (`tests/r40.js` §1l/§1m/§1w).

**`eventTimelineHtml()`/`noteRowHtml()` are deleted outright** — the former
painted the case modal's old stage-only event list, the latter its old
notes list; both jobs are now done by the one shared builder/renderer pair.
Any `page.evaluate` calling either by name now throws — none of the
repaired suites did.

`tests/r40.js` covers: multi-source rendering (note/email/SMS/appointment/
fact-find/system stage-change/task-done) inside the case modal, `data-case`
population including the empty-string client-level case, another case's
appointment excluded while a null-case one is included, the two-chip
default/Activity toggle, the `CASE_TL_CAP=30`/Show-more cap, the composer's
in-place insert (visible under both chips, call-prefix → `data-cat="call"`,
no reopen needed), a re-file surviving a modal reopen (read back off the
mock db, not just the optimistic repaint), XSS escaping of a task title and
a note body (`0 <img>` nodes), the CTO chip/label strip vs. the client
record's unchanged `.tl-prop`, the client record's 9 chips/Tasks-done
filter/Upcoming block/100-row cap, and the completed-task-is-not-contact
rule.

R38 notes: a new Retention page, already-built and uncommitted before this
session started (`admin/app.js` + `admin/index.html` only — no schema, no
`admin.css` change beyond what already existed for `.seg-btn`/`.panel`/
`.row-item`).

**The page.** A 13th nav destination, `data-page="retention"` (🔁), added to
the BOOK group (Clients/Protection/Retention) rather than hidden inside the
collapsible Firm group R33 introduced — every staff role sees it without
opening anything, the same reasoning the Vault nav item already used. No
`PAGE_ROLE_GATE` entry, so it is reachable by every role and by hash
deep-link (`#retention`). `#page-retention` holds three panels behind ONE
scope control, `#ret-scope-mine`/`#ret-scope-all` (persisted
`localStorage.nx_ret_scope`), defaulting Mine for an adviser and All for
admin/owner — `retScopeResolved()`, the same pattern `wtScope`/`rateScope`/
`#board-adviser` already use.

**Shared-builder extraction, not a second implementation.** The three panels
are the SAME data the dashboard drawers already render, reached through
builders now shared rather than duplicated:
  - `#ret-rates-panel` reads `buildRateErcFeed()`/renders with
    `renderRateErcRow()` — the exact functions `loadDashboard()`'s Rate & ERC
    drawer now also calls (both were pulled out of what used to be
    drawer-only code). The page groups the SAME rows into "Ended" and
    "Ending soon" (`.ret-group-h`) and shows up to `RET_LIST_CAP` (100)
    rather than the drawer's 15 — un-truncated is the whole reason the page
    exists.
  - `#ret-pipeline-panel` reads `readRetentionPipeline()`/
    `retentionPipelineStats()`/`renderRetentionRows()` — again the same
    functions the dashboard's Retention drawer now shares, scoped by the
    retention CASE's own `assigned_to` (not the source case's — a hand-off
    via "assign to me" moves the pipeline row's ownership, and Mine has to
    follow that, not the client's original adviser).
  - `#ret-cold-panel` reads the Clients page's own cold segment, factored out
    as `coldClients()` = `clientHasAdviser()` + `clientInSegment(..,"cold")`
    over the existing `clientDataCached()` read — re-deriving "cold" here
    with a different query would give this panel and the Clients segment two
    different answers to the same question, which is the whole reason it
    isn't done that way. `#ret-cold-goto` hands off to Clients via
    `gotoClientSegment("cold", adviser)` — R38's one addition to that
    function (an optional `adviser` argument, defaulting to the pre-R38
    firm-wide behaviour) — so "work this list on Clients" keeps the page's
    own Mine/All choice instead of silently widening to the whole firm.

**One source of truth, said out loud.** Before this round the drawer's
15-row Rate & ERC slice and 12-row retention-pipeline slice were the ONLY
view of either list — an adviser with 20 rates ending inside the window
could not see the last 5 short of scrolling to the case list itself and
re-deriving them by hand, and "won/lost/conversion" existed nowhere outside
the drawer's own one-line summary. Pulling `buildRateErcFeed`/
`renderRateErcRow`/`readRetentionPipeline`/`retentionPipelineStats`/
`renderRetentionRows`/`coldClients` out from under the drawers and sharing
them with the page means the drawer and the page can never quietly disagree
about which alerts count, whose they are, or what a row looks like — the
page's h3 badges and the drawer's report the SAME scoped count for the SAME
scope, proven in `tests/r38.js` §C2. The drawers themselves are otherwise
UNCHANGED (same 15/12 caps, same rows) — each only gained a link to the new
page: the Rate & ERC drawer's header grew `#rate-erc-open-retention`
(`.ret-page-link`), and both drawers' "…and N more" overflow tails now read
"…see the Retention page" instead of dead-ending on a number with nowhere to
go.

**`smoke.js`.** Already updated by the build agent before this session
started (144 → 152 checks — the new page, its default-scope render for each
persona, and its row counts) and needed no further change from this pass.

**The one non-masking repair.** `tests/r33.js` A5c ("owner: `#topnav` still
has all 12 `data-page` buttons") and its surrounding prose (the §A summary
and the A5 `console.log` header) now say 13, because R38 genuinely added a
13th nav button to the group R33's own suite is proving the SHAPE of (every
`data-page` button lives inside `#topnav`, none orphaned by the grouping
machinery). The assertion's PURPOSE — that the sidebar regrouping never
drops or duplicates a nav destination — is unchanged; only the true count
of destinations changed under it, exactly the same class of fix R30/R31/R34/
R37 each made to a pre-existing suite whose own ground truth a later round's
product change moved out from under it (see those notes above). 55/0, count
unchanged (a prose/expected-value fix, not a new assertion). No other
pre-existing suite needed any repair — grepped for `12` alongside
`data-page`/`button`/`nav` across the whole `tests/` tree and `r33.js` was
the only hit; every other suite either doesn't count nav buttons at all or
counts a different, unaffected set (e.g. `r5_batch1.js`'s/`r5_batch8.js`'s
Firm-group-toggle clicks, already re-pointed for R33 itself and untouched by
where Retention sits).

**No product bug found.** `admin/app.js`/`admin/index.html` were not
modified for this pass — R38's product code (the page, the shared-builder
extraction, the drawers' links) was already built/uncommitted before this
session started, and every behaviour `tests/r38.js` set out to prove held on
first run: the scope default/persistence/clear-key-reverts cycle, the
Ended-before-Ending-soon grouping, the page/drawer count parity, the sort
toggle, `startRetentionCase()` repainting the page it was pressed from, the
pipeline stats matching the mock db independently, the cold segment's
last-contact ages matching `lastContactAgeLabel()` read live off the page,
and `gotoClientSegment`'s new adviser argument. Ran the WHOLE regression
battery (`smoke.js` through `tests/r37.js`) alongside the new suite; every
pre-existing suite other than `tests/r33.js` passed unedited at its exact
pre-R38 count (see the table above). `node smoke.js` alone: 152/0.

R37 notes: 12 polish items off the R32 panel, plus one CTO follow-up, all
already-built and uncommitted before this session started (`admin/app.js`/
`admin/index.html`/`admin/admin.css` only — no schema, no
`admin/mock-supabase.js` changes; `admin/mock.html` is smoke.js's own
regenerated copy).

  1. **K2 — doc deep-link.** `openCase(id, {scrollTo:"docs"})`: Data health's
     "Waiting on documents" row's Open button now opens the case scrolled (and,
     at completed/not_proceeding, expanded) onto `#modal #case-docs` — the
     block the row is ABOUT. `openCase(id)` with no second argument is
     unchanged, which matters because it is window-exposed and called from
     inline handlers and tests all over the app.
  2. **P-settings — Settings jump nav.** The same device Reports has had since
     R11-4 (`REPORT_JUMP_SECTIONS`/`buildReportsJumpNav`), applied to
     Settings: `#settings-jump` (built `hidden`) + `#settings-jump-chips` with
     `#settings-nav-<key>` chips. The chip list is READ off the rendered page
     at the end of `renderSettings()`, never declared, so a role only ever
     sees a chip for a section it genuinely has — an adviser is never offered
     a chip for a panel with no panel behind it. New anchors: `#set-sec-*` on
     the General/Advanced headings, plus `#introducers-panel`. A chip whose
     target sits inside a collapsed `<details>` opens every disclosure the
     target sits inside, outermost first, before scrolling.
  3. **P1-corrected — funnel scope labels.** Two funnels on Reports read as
     duplicates and are not: Pipeline MI's "Funnel & conversion" is a LIVE
     snapshot of the whole book by stage, unaffected by the month picker;
     "Pipeline funnel" further down is the selected month's COHORT (cases
     created that month). Both scopes are now said outright, with a pointer
     from each to the other — the Pipeline-MI-ward pointer on
     `#report-funnel-scope` only for admin/owner, since Pipeline MI is
     `isAdminOrOwner()`-gated and pointing an adviser at a panel they cannot
     see would be worse than saying nothing.
  4. **L7 — starter saved views.** R31 shipped the saved-views MECHANISM and
     an empty cupboard — both dropdowns read "Saved views…" and nothing else
     until somebody worked out the Save button captures the current filters.
     `seedStarterViews()` now seeds 1-3 views (role-appropriate names/adviser
     pinning) the FIRST time it is called with a known identity (`ME`) against
     a genuinely ABSENT `nx_views_v1` key — never against a present-but-empty
     one, which is exactly what a user who deleted every starter would be
     left holding, and re-seeding that would be the app arguing with them.
     Storage-blocked (throwing `getItem`) degrades to no seeding, the same way
     R31's save/delete already degrade to no-ops.
  5. **W9 — board duplicate hint (`.card-dupe-hint`), + the CTO follow-up.**
     Data health finds duplicate clients; the board — where an adviser
     actually works — gave no hint at all. A card now carries an amber
     "dupe?" badge when its client shares a normalised EMAIL or an exact
     sorted-tokens NAME key with another `client_id`, computed over the
     board's FULL read (never the filtered/searched one, so narrowing the
     board never hides a real duplicate). The CTO follow-up: the fixture's
     real duplicate pair (Debbie/Deborah Ashworth) share an EMAIL under
     different forenames, invisible to any name key — so the board's clients
     embed widened from `clients!client_id(first_name,last_name)` to
     `...(first_name,last_name,email)` to make the email signal possible at
     all. This is the one product change that reached across into another
     round's suite (`tests/r24.js`, which asserts that embed string verbatim
     — see the non-masking repair above).
  6. **W10 — protection commission capture, as an overlay.** R7-3 made a
     commission figure required for "policy taken" and implemented "required"
     as a `prompt()` in a three-try loop with no honest way to say "the policy
     IS taken and I don't know the number yet." It is now the app's own
     second-layer overlay (`openOverlay` — the same host the lost-reason and
     fee-date captures use): `#prot-comm-box`/`-input`/`-err`/`-save`/`-skip`/
     `-cancel`, prefilled from the case's existing commission or
     `settings.protection_avg_commission`. Save writes a number above zero;
     Skip writes the status with the commission column OMITTED from the patch
     (an existing figure survives — it is not overwritten with a guess or a
     null); Cancel/Escape/backdrop write nothing. Invalid input shows
     `#prot-comm-err` next to the box and the overlay stays open — no re-nag
     toast, no lost attempt. Both `setProtStatus` and `bulkSetProtStatus` call
     through it now (the bulk path's own confirm(), naming the count and
     whether a commission will be written, is unchanged — see the non-masking
     repair to `tests/r5_batch5.js` §S3c above).
  7. **W11 — appointment title quick-picks.** `#appt-title-chips` (5 titles
     this back office actually books) sit above the still-free-text `#appt-title`
     field. A click only WRITES the field and dispatches a real `input` event
     (so the unsaved-changes guard and the clash notice see it exactly as
     typing) — nothing is stored as a category, and "Ring Deborah back re: the
     survey" is exactly as valid a title as it always was.
  8. **K4 — vault login token (`.vault-user`).** Three "Test Bank A" vault
     entries share a name and differed only by a small owner pill; the one
     fact that actually told them apart (the login the entry is FOR) was four
     lines down inside the fields block. `vaultUserToken()` lifts it into the
     card's title row — but ONLY from a field the entry itself marked
     non-secret, and prints no value `vaultFieldHtml` would not already print
     in plain form. The three rows now read daniel.p / luke.r / wayne.k.
  9. **K5 — one canonical stuck-emails warning, not three.** Today's banner,
     Data health, and the Emails page were all independently arguing the same
     fact. Today (most-seen, first place anyone would find out) keeps the
     full sentence; Emails (where it's actually fixed) keeps everything; Data
     health now keeps only a POINTER — `#dh-stuck-notice` (one line, the
     count + live/not-live verdict) + `#dh-stuck-link` → `dhGotoEmails(false)`.
     The id, container and click-through are unchanged, so nothing that
     looked for `#dh-stuck-notice` lost it — it just says less.
 10. **L10 — rate-end sort tail.** The "(+N more)" tail already existed
     inside "Rate ends YYYY" segments; the plain "Next rate end" SORT view had
     no count at all, because `clientNextRateEnd` always returned `n: 0`. It
     now counts properly and the same `.client-rateend-more` tail renders
     there too ("(+N more)", no year qualifier — the population being counted
     is "rate ends still ahead", not "rate ends in this year").
 11. **P3 — admin sees per-adviser targets, read-only.** Admin already reads
     the scoreboard these targets feed (the Target column, the over/under)
     with no way to look up what a target actually WAS. `renderAdviserTargetsEditor`
     now also renders for `MY_ROLE === "admin"`, every `.adv-target-input`
     disabled, an `#adviser-targets-readonly` lock note in place of the Save
     button. Owner's view is untouched (editable + Save); an adviser still
     gets no section at all — `tests/r26.js` §F already proved that half and
     needed no edit (see the non-masking note above); `tests/r37.js` §11
     covers the admin half R26 never tested.
 12. **item 22 — admin money note.** `#report-money-note` already told an
     adviser which money panels are Owner-only; an admin's page simply
     stopped where those panels begin, with nothing saying the stop was
     deliberate. The sentence now grows one admin-only clause naming exactly
     which panels are Owner-only and pointing at the Pipeline MI run-rate as
     "the admin view of the firm's money." Owner sees no note at all
     (unchanged); adviser sees the pre-R37 base note with no admin clause
     (unchanged) — the clause is appended only when `MY_ROLE === "admin"`.

R36 notes: three parallel, already-built, uncommitted branches merged into one
round (`admin/app.js`/`admin/admin.css` only — `admin/index.html` gained
exactly one input, `#prot-search`, for build A; no schema, no
`admin/mock-supabase.js` changes anywhere in the round).

  - **A — protection on the client record + client-row extras + protection
    search.** Every case row on a client's drawer (grouped or not) now carries
    a `.cl-prot-chip` (`data-prot="<status>"`, grey None/Declined, amber
    Discussed/Quoted, green Policy) reading straight off `protection_status` —
    nowhere on the client record answered "is any of this protected?" before.
    The client LIST gained `.client-prop-n` (a grey "N properties" badge,
    shown only when a client's cases sit on more than one distinct building,
    fed by a `propAddrSupported()`-gated `,property_address` widening of the
    clients embed) and `.client-lc-age` (a muted last-contact age on EVERY
    row, from the existing 210-day comms window) — the Cold segment keeps its
    own richer "last contact 12 Mar (note)" line instead, never both on one
    row. The Protection page gained `#prot-search` (debounced 250ms, same
    contract as `#board-search`): it composes scope → search → status, the
    KPI tiles re-read against it, and the empty state names the term when a
    search produced it.
  - **B — searchable client/referrer/appointment pickers + a slim new-case
    form.** `upgradeSelectToCombobox` progressively enhances
    `#case-client-select`, `#case-referrer-select` and `#appt-client`: the
    native `<select>` stays in the DOM (hidden, `.combo-native`) as the real
    value carrier — every `.value` read, every `change` listener and FormData
    itself are untouched — while a `.combo-input` + `.combo-list` sit beside
    it, filtering by token-AND across the option's whole text (so a FIRST name
    finds a "Last, First" option, which a native select's own type-ahead never
    could), with pinned sentinels (`__new__` "+ New client…") that survive a
    zero-match search. The NEW-case form is now a `.case-core-grid` (client,
    property, kind, stage, assigned-to) above the fold, with the other ~39
    fields folded into the SAME `<details class="case-details">` accordion the
    EDIT form has always used — one `<form id="case-form">` throughout, so an
    unopened accordion still writes its markup's defaults on save. The EDIT
    form is byte-identical to before: no `.case-core-grid`, everything in the
    accordion.
  - **C — bulk-task property picker for multi-case clients.** `clientTaskTarget`'s
    `many_live` refusal now carries the live cases it refused to choose between
    (`{why:"many_live", choices}`) instead of only naming the refusal. The bulk
    "＋ Add task…" flow resolves this BEFORE the confirm dialog: one
    `.bulk-task-case-pick` select per ambiguous client in `#btaskc-pick-rows`
    (their own live cases, property · lender · stage, plus "Skip this one"),
    `#btaskc-pick-ok` disabled until every select has a value, and
    `#btaskc-pick-cancel`/Escape aborts the WHOLE batch — nothing is written.
    An unambiguous-only selection never sees the overlay. Chosen clients join
    the SAME target list and write loop as single-case clients, and a new
    title-dedupe (matched by `playbookTitleKey` against each target case's OPEN
    tasks) means running the same batch twice adds nothing the second time —
    "N already had that task open".

`tests/r36.js` (83 checks, §A–§D) seeds every client/case it needs directly
against `window.__mockDb`, exactly like `tests/r35.js`/`r34.js` before it —
never relying on the fixture's current, shifting composition. §A1 forces the
GROUPED drawer render path on purpose (two cases sharing one property among
three) so the chip assertion covers `clientCaseRowHtml`'s `opts.grouped`
branch, not just the flat one. §C mirrors real user gestures throughout
(clicking the actual `.bulk-task-case-pick` select, the actual
`#btaskc-pick-ok`/`#btaskc-pick-cancel` buttons, actual Escape) rather than
writing to the mock db directly, because the thing under test IS the overlay
sequencing.

One genuine, NON-MASKING fix to a pre-existing suite: `tests/r8_touch.js`'s
R8-2 bulk-task block (§3, the block that proves a many_live client is REFUSED
a task rather than guessed at) selects, among others, two `many_live` clients
and then goes straight from clicking `#client-bulk-task` to filling
`#btaskc-title` — which R36-C's new case-resolution overlay now intercepts:
that click no longer opens the confirm dialog directly when the selection
holds an ambiguous client, it opens `#btaskc-pick-rows` first. The fix adds
exactly one resolution step in between, driven the same way a real operator
would drive it: if `#btaskc-pick-rows` is present, set every
`.bulk-task-case-pick` to `"__skip"` (dispatching a real `change` so the
picker's own Continue-gating logic runs) and click `#btaskc-pick-ok`, THEN
continue into the confirm dialog exactly as before. `"__skip"` is not an
arbitrary choice: this block's whole point is that a many_live client is
skipped, not guessed at, and R36-C's picker offers precisely that as one of
its two paths — choosing it for every many_live row here preserves the exact
scenario the block was built to prove, so every downstream assertion (the
skip-count in the confirm dialog, `/several live cases/i` still matching the
picker's own — reworded but still true — "have several live cases and you
skipped them" copy, nothing landing on a many_live client's cases, the toast,
the "stays selected" check) holds unedited. No assertion was loosened,
deleted or had its target changed; the fix is purely the one new UI step R36-C
inserted into a flow the block already drove end-to-end. 151/0 → 151/0 (same
count: nothing was added or removed, only the path between two existing steps
changed).

Ops note for whoever runs this battery next: `smoke.js` and every file in
`tests/` hardcode `REPO = "/root/nx"` and `PORT = 8099` — they are not meant to
be portable across checkouts, and this session's run confirmed that hardcoding
is still exactly right for this environment (no `REPO`/`PORT` edits were
needed anywhere in the R36 pass).

One environment-clock note, unrelated to any R36 code: a first full-battery
run landed squarely inside the 23:00–00:00 UTC hour, and `tests/r17.js`'s §D
(snooze arithmetic / "today" in the briefing) went red — 2 failures, then a
locator timeout crash on a re-run seconds later. This is the SAME pre-existing
harness artefact `admin/mock-supabase.js` already documents at its own `TODAY`
constant ("R12b flake fix" — `dateOnly()` reads the Node/browser process's own
local timezone, which during BST disagrees with `app.js`'s Europe/London
`localDateStr()` for exactly that one hour each day). Nothing in R36 touches
task snoozing, briefing or any date arithmetic, and `tests/r17.js` itself is
untouched. Re-run after 00:00 UTC: 112/0, clean — the count the table above
already carries. No file was edited to produce this; it was purely waiting out
the documented window.

R35 notes: a small, already-built, uncommitted round shipping a CASE IDENTITY
pack (`admin/app.js` only, no schema, no `admin/index.html`/`admin/mock-supabase.js`
changes) — every path already existed; this round only changes what they render.

  - **Board cards always show the case KIND.** The `.cd` line used to drop the
    kind the instant ANY chip rendered at all, so an addressed remortgage and
    the BTL beside it on the board read identically apart from the lender —
    the one fact separating a landlord's home remortgage from the BTL next to
    it vanished the moment the address chip appeared. The kind is now dropped
    ONLY when the chip itself already says it — the hollow no-address chip
    (`propChip`'s own `fallback` label, shown only when the client has more
    than one case and at least one of them carries a real address) — every
    addressed card's `.cd` is `kind · lender`.
  - **Same-property live twins get a stage tail.** Two LIVE (non-terminal)
    cases for the same `client_id` + `propKey`, on a card that carries a real
    address chip, get ` <span class="case-tag">Stage label</span>` appended to
    `.cd` — Duncan Armitage's Application/Offer pair on 4 Seafield Gardens
    (the app's own worked example in the source comment) is the canonical
    case. Off entirely on a solo card, on a hollow (no-address) chip, or once
    a twin completes and the count falls back to one.
  - **BTL affordability never silently vanishes.** `#cs-btl-icr` used to
    require `btlIcr(c)`, which is `null` until a rent is captured — so the one
    BTL case where affordability is genuinely UNKNOWN (arguably the case most
    worth flagging, since it is the one most likely to get sent to a lender
    that will refuse it) rendered nothing at all, indistinguishable from "not
    a BTL". The row is now drawn for EVERY `buy_to_let` case: the existing ICR
    chip when there is a rent, an amber "Rent — not captured" badge plus a
    `#cs-btl-add-rent` button (same gesture as the expected-completion nudge —
    opens `#modal .case-details`, focuses `[name=monthly_rent]`) when there is
    not. Non-BTL cases are unchanged: still no row at all.
  - **Retention self-nag stops.** Starting a retention case copies the
    source's `rate_end_date` onto the new live successor, which is right — but
    the successor was then itself a case with a rate end in the past, so the
    Rate & ERC drawer grew a SECOND "rate ended N days ago" row for the same
    client/building/mortgage: one for the completed source and one for the
    live case that already IS the answer to it. A live successor
    (`retention_source_case_id` set, stage not terminal) is now excluded from
    the feed's own sets before the list, the heading's scoped counts and the
    tooltip's firm-wide figures are built, so none of them can disagree. The
    SOURCE row is untouched — it is what still carries "Start retention case"
    and the 🔁 badge.
  - **The modal grows a move-to-any-stage control.** `#cs-stage-select`
    (class `card-stage-move`, same shape and same options as the board card's
    own per-card select) sits beside `#cs-advance-btn`, all 8 STAGES with the
    current one selected; its `onchange` routes through the SAME
    `moveCaseToStage` single path as Advance, the board's drag-and-drop and
    the board card's own select — the protection gate, the lost-reason
    capture and the reopen/complete confirms all still apply, because there is
    only ever the one write path. `#case-mark-np` ("🚫 Mark not proceeding")
    is new in the More-actions overflow at every stage except not_proceeding
    itself (where "Record reason" already does that job) — a confirm names
    the consequence, then the same lost-reason capture Not Proceeding has
    always required.

`tests/r35.js` (43 checks, §A–§F) seeds/reads every fixture it needs directly
against `window.__mockDb` (never relying on the shifting fixture's current
composition) except §B's twin pair, which reuses Duncan Armitage's own
fixture cases — the round's own source comment cites them as the worked
example, and they are a live Application/Offer pair on one property that
needs no seeding to demonstrate. §B's "complete one twin, then look again"
step does NOT call `page.reload()` — a real reload rebuilds the mock db's
whole in-memory fixture from scratch (see "What this is" above), which would
silently undo the very update the check depends on. It re-navigates to the
same page instead (`window.nav("pipeline")`, called again): `nav()`
unconditionally re-runs the destination page's loader even when already on
it, which is the "come back and look again" the check needs without the
reset.

One genuine, NON-MASKING fix to a pre-existing suite: `tests/r16.js` §A4
asserted that `#cs-btl-icr` is entirely ABSENT for a BTL case with no rent —
true before this round, and exactly the behaviour R35 §3 deliberately
inverted (see above). The fix does not loosen or delete the assertion; it
replaces the absence-check with three new ones proving the STRONGER
replacement behaviour: the row is present, it carries `.badge.amber` reading
"Rent — not captured", and it carries `#cs-btl-add-rent`. A3 (the
rent-present ICR chip) is untouched, because R35 did not touch that path.
81/0 → 83/0.

One deliberate strengthening, not a fix: `tests/r5_batch3.js`'s existing
"Start retention case" flow (driven from a live Rate & ERC row, same as
before) now asserts — right after the button-gone check, using the successor
id the block already resolved — that the re-rendered drawer shows exactly
ONE row for Kwame Boateng (the source; unchanged) and that the successor's
own case id never appears in it. This is the R35 §4 behaviour exercised
through the real UI flow rather than a direct seed, complementing
`tests/r35.js` §D's independent (seeded, not button-driven) coverage of the
same rule. 66/0 → 68/0.

Every OTHER pre-existing suite (`smoke.js` through `tests/r34.js`, minus the
two above) re-ran unedited at its exact pre-R35 count — grepped for
`#cs-btl-icr`, `case-tag`, `cs-stage-select` and `case-mark-np` and none of
the others touch any of them. `admin/mock-supabase.js` was not touched by
this test-writing pass (R35's product code was already built/uncommitted
before this session started, and no fixture needed changing to exercise it).

R34 notes: a small, already-built, uncommitted round shipping an adviser
SCOPING pack (`admin/app.js` + `admin/index.html` only, no schema).

  - **Watchtower Mine/All scope.** `#wt-scope-mine`/`#wt-scope-all` seg-btns
    in the Watchtower header, the same shape the Tasks and Rate & ERC drawers
    already carry. Default is a role judgement — Mine for an adviser (p2/p3),
    All for admin/owner (p1/p4) — beaten in both directions by a stored
    `localStorage nx_wt_scope` ("mine"/"all"). Scoping is by the ALERT's
    CASE's adviser (`wtLast.assignedBy`, one bounded `cases` read keyed on
    the case ids already in hand — costs nothing extra per chip click or
    scope flip, both of which re-filter what is already in memory). The one
    carve-out: an alert with NO case behind it (`workload`, `retention_gap`,
    `fee_aging_60`, a slow `lead_slow`) is a firm-level fact, shown to
    admin/owner in BOTH scopes and to an adviser in NEITHER — flipping an
    adviser to All must not hand them somebody else's firm-wide to-do list.
    Chips, the panel's own count, and `autoDrawer`'s auto-open all read off
    the same scoped list, so none of them can disagree with what is on
    screen.
  - **Board/diary default-to-me + persist.** `#board-adviser`
    (`nx_board_adviser`) and `#diary-staff` (`nx_diary_staff`) now open on: a
    stored VALID value if one exists (a leaver's id silently falls through
    rather than leaving the select on a value nothing matches); else the
    signed-in adviser's own id for p2/p3; else "all" for admin/owner. The
    default itself writes nothing — only a real choice persists — so
    clearing the key genuinely restores the role default. Wired into R31's
    saved-view apply on the board too: a view that pins the adviser filter
    is a choice like any other and now re-persists the moment it is applied.
  - **Drawer persistence.** `toggleDrawer` now writes `nx_drawer_<key>`
    ("open"/"closed") for every dashboard drawer (watchtower/unactioned/
    leads/todayappts/tasks/rateerc/retention/revenue — the "-panel" id
    convention has two exceptions, `todayappts`→`#today-appts-panel` and
    `rateerc`→`#rate-erc-panel`, both accounted for). `applyStoredDrawers()`
    runs at the very top of `loadDashboard`, before any loader can call
    `autoDrawer`, so a restored drawer is never briefly re-collapsed on the
    way past; a stored preference now outranks the auto-open/auto-close
    heuristic permanently rather than just for the session that set it.
  - **Synthetic adviser data-health rows.** Two rules computed client-side,
    purely additive, from an adviser's OWN book (never shown to admin/owner,
    who already have the firm-wide Data health page): `my_missing_email`
    (warn — a live case whose client has no email on file) and
    `my_no_rateend` (info — a completed case with no rate_end_date),
    de-duplicated against whatever `run_watchtower` already returned on the
    same rule+case identity. Rows carry `data-wt-synth="<rule>"` and class
    `wt-row-mine`, are Open-only (no Snooze/Dismiss — there is no
    `watch_alerts` row behind them to snooze or dismiss), and cap at 8 with
    a tail "…and N more" row linking to Data health.

`tests/r34.js` (60 checks: §A watchtower scope 17, §B synthetic rows 13, §C
board/diary defaults 18, §D drawer persistence 12) covers all of the above on
fresh, isolated pages per persona/section, seeding its own cases/clients
straight into `window.__mockDb` (never depending on the fixture's current
composition, per the Standing rules) for the synthetic-row and board-cap
scenarios.

Two pre-existing suites needed a genuine, non-masking fix, both the SAME root
cause: `#board-adviser` no longer opens on "all" for an adviser, and both
suites seed cases that are deliberately NOT the viewing adviser's own (to
prove something about rendering/caps that has nothing to do with who owns the
case) — so the new default silently hid the very rows each suite went on to
assert against. Both are fixed by pinning `#board-adviser` to "all" with a
real `selectOption` right after the page's own board load, before the
assertions that need every row visible — the mechanism each suite was
actually written to test is untouched:
  - `tests/r18.js` §B seeds 55 `assigned_to: null` cases to prove the board
    column's render CAP (50) against its TRUE total (header count); as p2,
    the new adviser default filtered them all out, so the header read the
    baseline (1) instead of 56, and the next assertion's `.board-show-more`
    lookup then threw outright (an uncaught rejection, never reaching a final
    tally) rather than reporting a clean red. 43/0 after the fix.
  - `tests/r24.js` §C seeds one `assigned_to: "p3"` kitchen-sink case and
    opens it AS p2, specifically to prove the board/table render every field
    correctly regardless of who is looking — the new p2-own-id default hid
    a p3-owned card from a p2-scoped board entirely, and everything gated
    behind "is the card/row actually there" (19 further C-block assertions)
    never ran either: 68/2 (70 executed of 89) → 89/0 after the fix.

A third fix, in `tests/r5_batch9.js`, is the SAME root cause reaching a
PRE-condition rather than an assertion: R34 also changed the plain default —
an adviser's diary now opens on their OWN id in Month view too, not just Day
— but `r5_batch9`'s "Month's own adviser selection ('all'/Everyone) is
restored, untouched by Day's default" check exists to prove a DIFFERENT
mechanism (that Month and Day each keep their own remembered selection when
you flip between them), which only means something if Month actually starts
on something other than Day's default. The fix pre-seeds
`localStorage.nx_diary_staff = "all"` before that scenario, restoring the
exact starting condition the check was written to assume, rather than
weakening what it asserts — the alternative (asserting `"p2"` instead of
`"all"`) would have quietly stopped testing the Month/Day memory mechanism
altogether, since both views would then trivially agree. 26/1 → 27/0 (same
27 the R27 fix already left it at; this pass changed a precondition, not the
check count).

LOCALSTORAGE KEYS a test must clear before exercising any of the above:
`nx_wt_scope`, `nx_board_adviser`, `nx_diary_staff`, `nx_ret_scope`,
`nx_clients_adviser` (R64 · M9 — the Clients page's adviser filter now
persists and defaults to the signed-in adviser, so a suite that expects the
Clients list to open on the whole firm MUST clear this key first, exactly as
it already clears `nx_board_adviser` for the board), and one `nx_drawer_<key>`
per drawer key (watchtower/unactioned/leads/todayappts/tasks/rateerc/
retention/revenue) — `tests/r34.js` clears all of them (plus `nx_views_v1`,
since §C's saved-view test touches it) at the top of every block that needs a
clean slate, the same per-block convention `tests/r33.js` uses for
`nx_nav_firm`/`nx_import_blurb`.

`admin/app.js`/`admin/index.html` were not touched by this test-writing pass
(R34's product code was already built/uncommitted before this session
started) — no product bug was found; the two pre-existing-suite fixes above
are fixture/assertion adjustments in the TEST files only.

R33 notes: a small, already-built, uncommitted round shipping a role-aware
GROUPED sidebar plus five small, independent quick wins (`admin/app.js` +
`admin/index.html` + `admin/admin.css` only, no schema).

  - **Sidebar regroup.** `#topnav` gained `.nav-group-head` labels
    (Work/Book/Money) and a collapsible "Firm" group (`#nav-firm-group`:
    Emails/Import/Data health/Settings, toggled by `#nav-firm-toggle`,
    `aria-expanded`). The default state is a ROLE judgement computed once at
    sign-in (`applyNavRole()`, app.js ~L4103): collapsed for an adviser
    (p2/p3), expanded for admin/owner (p1/p4) — unless `localStorage
    nx_nav_firm` ("open"/"closed") already holds an answer, which beats the
    role default in both directions the moment the operator has touched the
    toggle. `nav(page)` (app.js ~L4374) additionally auto-expands the group
    — without writing to `nx_nav_firm` — whenever it lands on a page inside
    it (a command-palette jump, a deep link, `gotoDataHealth()`), so the
    active tab is never hidden behind a folded group; this expansion does
    not survive a reload once the operator has navigated off that page.
    `smoke.js` needed one accommodation (expand `#nav-firm-group` before
    driving pages; page count still 144) which the build agent had already
    made — left as-is. All 12 `button[data-page]`s are unchanged and still
    live inside `#topnav`.
  - **Diagnostics relocation.** `#report-diag-section` (CSV/copy/clear/
    health, `#diag-error-table`, R30's `#diag-persist-table` +
    `#report-diag-persist-clear`) moved from Reports to a new
    `<details id="diag-details">` at the bottom of Settings, collapsed by
    default and hidden outright for an adviser (same `isAdminOrOwner()`
    gate it always had — `renderDiagnostics()`, app.js ~L18872). Called
    from `renderSettings()` with no Reports read behind it (`all == null`),
    so the "Records loaded" fragment is omitted rather than reported as a
    fake zero.
  - **Quick wins.** `#new-note` (case-modal note box) is now a `<textarea>`
    (Enter still submits). A new Settings field, `name="doc_chase_days"`
    ("Document chase interval"), finally lets an owner SET the number
    `docChaseDays()` already read (blank = the 3-day default). The import
    preview's four-hundred-word rules paragraph is now foldable
    (`#imp-review-blurb` / `#imp-blurb-toggle`, persisted via `localStorage
    nx_import_blurb`). `#diary-staff` and `#client-adviser`'s first option
    LABEL is now "All advisers" (matching `#board-adviser`, unchanged since
    R31) — the VALUE stays "all".

`tests/r33.js` (55 checks: §A sidebar/adviser 17, §A5 owner 5, §B
diagnostics 12, §C quick wins 21) covers all of the above on fresh, isolated pages per
persona/section, the same convention every suite in this harness uses. §A's
sharpest assertion is proving the auto-expand is genuinely NOT persisted:
naively reloading right after `window.nav('settings')` would always show the
group open again regardless of `nx_nav_firm`, because the reload itself
re-lands on the `#settings` hash and re-triggers the very same auto-expand —
so §A4e navigates AWAY to `#dashboard` first, THEN reloads, which is the only
way to isolate "was this remembered" from "did I just land somewhere that
auto-expands". §C2 proves the `doc_chase_days` round-trip through the actual
rendered prose (`#doc-chase-note`), not just the input's echoed value, since
that prose is where the blank-defaults-to-3 promise is user-visible.

Three pre-existing suites needed a genuine, non-masking re-point because the
UI they drive genuinely moved or is now selectively unreachable by a raw
click, not because anything they asserted stopped being true:

  - **`tests/r30.js` §C/§D4/§E** drove Diagnostics on Reports; it now lives
    on Settings inside a collapsed `<details>`. Fixed by navigating to
    `settings` instead of `reports` and opening the details
    (`document.getElementById("diag-details")?.setAttribute("open","")`)
    before reading `#diag-persist-table`/`#report-diag-section` — the exact
    accommodation the round brief specified. §E was rewritten to check
    `#diag-details` itself (hidden for p2, present+openable for p1/p4) IN
    ADDITION to the pre-existing `#report-diag-section` checks, which is why
    its count rose by 3 (37 → 40) rather than staying flat like the other
    two files — a real, additional assertion about the new wrapper's own
    gate, not a loosening of anything that was there before.
  - **`tests/r5_batch8.js`'s `gotoSettings()`** and **`tests/r5_batch1.js`'s
    p2 `[data-page="emails"]` click** both drove `#topnav` buttons that now
    sit inside the collapsed-by-default Firm group for an adviser (p2/p3) —
    a raw Playwright click on a `display:none` button times out. Both fixed
    by switching to `page.evaluate(() => window.nav("<page>"))`, the exact
    route the button's own click handler ends up calling (and which
    auto-expands the group when it lands on a page inside it), so it works
    for every persona unconditionally — not a weaker check, the same
    destination reached a different way. Neither file's check count moved
    (`r5_batch8.js` 42, `r5_batch1.js` 54).

One GENUINE PRODUCT BUG found and fixed, reported loudly per the round
brief — not test-only fragility:

  1. **`.case-details` selector collision breaking five real, user-facing
     "reveal the field that needs fixing" flows.** `#diag-details` (Settings'
     new diagnostics wrapper) carries the SAME `class="case-details
     settings-details"` the case-modal's own collapsible section and
     Settings' pre-existing General/Advanced sections already share (a
     class that exists purely to reuse `<details>` disclosure-triangle CSS,
     not to identify "the current case"). Settings' General/Advanced copies
     of this class were already latent — but harmless in practice, because
     `renderSettings()` only ever creates them once Settings has actually
     been visited in that session. `#diag-details` is different: it is
     STATIC markup in `index.html`, present in the DOM from initial page
     load regardless of navigation. The effect: `admin/app.js`'s own
     internal `$(".case-details")` — used at five call sites to force open
     the case modal's collapsible section right before pointing the
     operator at a field inside it (a blocked stage-move pending a
     protection status, a missing protection commission, the "Set expected
     completion" nudge, the "Discuss protection →" prompt, and
     `openCase({revealProtection|openDetails})` after applying a mortgage
     offer) — now resolves to `#diag-details` FIRST (it sits earlier in the
     DOM than the modal, which is injected later), leaving the ACTUAL
     field the operator was just told to go fix sitting collapsed and
     invisible. Confirmed with a standalone repro
     (`document.querySelector(".case-details")` resolves to `#diag-details`
     both before and after opening a case) before touching anything.
     Fixed by scoping all five call sites to `$("#modal .case-details")` —
     the exact pattern `admin/app.js`'s own `revealProtection` sibling code
     already used one line below one of them (`$("#modal .client-details")`
     at ~L13766), so this is bringing the other five in line with an
     existing, already-correct convention, not inventing a new one.
  2. **The SAME collision was silently masking a second, harness-only
     effect first**: it broke the *test* helper pattern six suites share —
     `document.querySelector(".case-details")`, used to force-open the
     modal's collapsed details drawer before driving fields inside it
     (documented in `tests/r13.js` as the origin of the pattern, which
     already scoped it to `#modal .case-details` and was therefore
     unaffected). `tests/r16.js`, `tests/r17.js`, `tests/r18.js`,
     `tests/r5_batch2.js` (3 call sites), `tests/r9_adv.js` and
     `tests/r9_docs.js` all used the unscoped form and went red running the
     full battery (always the same shape: a `selectOption`/`fill` timeout
     on a field that "exists" per `$eval` but is not actionable because the
     wrong `<details>` opened). Fixed the same way, in every file, restoring
     each test's own documented intent rather than loosening any assertion
     — re-run individually AND as part of the full battery afterward, all
     green at their exact pre-existing counts (r16 81, r17 112, r18 43,
     r5_batch2 112 as part of the 557 batch sum, r9_adv 169, r9_docs 255).
  3. **A second, smaller, related bug**: the round's own new "Document
     chase interval" prose used `settings.doc_chase_days ?? "3"` in three
     places (the Settings note, the Data Health "Waiting on documents"
     panel) to fall back to the 3-day default. `??` only falls back on
     `null`/`undefined` — but saving a BLANK input genuinely upserts
     `value: ""` (an empty string, not absent), so a firm that saved blank
     — exactly the documented, intended way to ask for the default — saw
     "Emails a client every&nbsp;&nbsp;days" (the number silently missing),
     not "every 3 days" as the round's own code comment promised. Confirmed
     with a standalone repro before and after. Fixed by reusing the
     existing `docChaseDays()` helper (`Number(x) || 3`, which already
     handled this correctly) at all three template sites instead of
     re-deriving the same fallback a third, subtly different way.

`tests/r33.js` §C2d's blank-save assertion (`/every 3 days/.test(noteBlank)`)
now exercises the FIXED behaviour directly — it would have failed against
the pre-fix code, and was written and verified against the bug before the
fix was applied, not backfilled to match whatever the code happened to do.

Ran the WHOLE regression battery (`smoke.js` through `tests/r31.js`)
alongside the new suite, twice — once to catch the two issues above, once
clean afterward. Final run: every suite green, `node smoke.js` alone
144/0, full battery 3,414/3,414 (table above), zero new console errors
anywhere. `admin/app.js` was modified for the two genuine product-bug fixes
above (the `#modal`-scoped `.case-details` selectors at five call sites, and
the three `docChaseDays()` template sites) — both minimal, precise,
non-masking fixes matching an existing in-file convention, not new
behaviour; `admin/index.html` and `admin/admin.css` were not touched.

R31 notes: a small, already-built, uncommitted round shipping THREE
independent features in `admin/app.js` + `admin/index.html` only (no schema,
no `admin/mock-supabase.js` change beyond what R31's own tests needed to
seed, which was nothing — every check rides the existing mock surface).

  - **A · main-nav accessibility.** `a.skip-link[href="#main"]` ("Skip to
    main content") is now the first element in `<body>`, off-screen
    (`left:-9999px`) until `:focus` brings it on-screen (`left:0`) via a
    small inline `<style>` block in `index.html` scoped to this feature; its
    click handler (app.js ~L4076) `preventDefault()`s the native fragment
    jump and calls `#main.focus()` directly. `<main id="main" tabindex="-1">`
    makes that focus call legal without adding `#main` to the normal Tab
    order. `#topnav` gained `aria-label="Main navigation"`. `nav()` (app.js
    ~L4312) now sets `aria-current="page"` on the active `#topnav
    button[data-page]` and strips it from every other one on every
    navigation — both the programmatic `nav()` path and the existing
    `#topnav` click-delegate route through the same function, so a raw
    button click keeps the attribute correct too.
  - **B · saved filter views**, Clients + Pipeline, `localStorage` key
    `nx_views_v1` (`{clients:[{name,filters}], pipeline:[{name,filters}]}`).
    Deliberately per-BROWSER only — no server row, no schema, never synced
    across devices/users. `savedViews`/`saveView`/`deleteView` (app.js
    ~L7396) wrap every store access so a disabled, quota-full or corrupt
    localStorage degrades to "no saved views" and can never throw. Pipeline's
    bar (`#board-views`/`#board-view-save`/`#board-view-del`) captures
    `#board-search`, `#board-adviser`, `pipelineSegment`, `stageTab`,
    `sortKey`, `sortDir`, `pipelineView`; Clients' bar
    (`#client-views`/`#client-view-save`/`#client-view-del`) captures
    `#client-search`, `clientAdviser`, `clientSegment`, `clientSort`. Save
    reads `window.prompt()`, delete reads `window.confirm()`; selecting a
    saved option restores every captured filter and re-renders.
  - **C · data-health readiness rollup**, `#dh-readiness` (app.js ~L21320),
    rendered above the tile row inside `#page-data` and rebuilt on every
    `loadDataHealth()`. Rolls up ONLY the page's genuine data-quality FAULT
    tiles (missing/invalid email/phone, live cases unassigned, completed
    with no fee/rate-end/completion date, missing milestone date, R27's
    dead-book/overdue) into one worst-first list, each row's real count
    read off the SAME arrays the tiles themselves already computed — no new
    data, no new query. It deliberately EXCLUDES the page's informational /
    Consumer-Duty care lists (shared addresses, waiting-on-documents,
    vulnerable, automation-suppressed) — those are not faults to "clear".
    Zero issues renders a plain "…looks clean… ✅" empty state instead of
    the list. Each row is wired via the SAME `wireTile`/`wireTileScroll`
    handler its tile already had (an inline `onclick` resolves
    `document.getElementById(<realTileId>)` and clicks it), so clicking a
    rollup row scrolls to, and — for tiles whose panel starts hidden — also
    expands, the exact same panel the tile itself opens.

`tests/r31.js` (55 checks) covers all three on fresh, isolated pages per
section (§A, §B1/§B2/§B3, §C), the same per-page-isolation convention every
suite in this harness uses. §A proves the skip-link is genuinely first in
tab order with one real `page.keyboard.press("Tab")` from a page where
nothing is focused yet (not merely "exists in the DOM somewhere early"),
checks its off-screen/on-screen CSS contract via `getComputedStyle`, proves
clicking it moves focus to `#main`, and proves `aria-current="page"` moves
between tabs — and only the active one carries it — across three separate
navigations (two via `window.nav()`, one via a raw `#topnav` button click,
proving both routes stay correct). §B1 (Pipeline, the full round-trip) sets
`#board-search` + `#board-adviser`, stubs `prompt`, saves, and checks BOTH
the new `#board-views` option AND the exact `localStorage.nx_views_v1` shape
(name + captured filters) — not just that *something* got written; then
changes the live filters away from the saved values, selects the saved view,
and proves both fields are RESTORED to the saved values, not merely that the
select's own value changed; then stubs `confirm`, deletes, and checks the
option AND the storage array are both empty. §B2 repeats a lighter version
on Clients (save → verify option + storage + one restore assertion → delete
→ verify both are empty). §B3 seeds `localStorage.nx_views_v1 = "not json"`,
reloads, and confirms zero new console errors and that both saved-view
selects still render (degrading to just their placeholder option, not a
crash). §C reads the rollup's existing structure off the fixture first
(headline total/checks-count math, worst-first ordering, every row's target
`tileId` resolving to a real element) with a headline-math fallback in place
of the (impractical-to-reach-live) empty state, then SEEDS — independent of
fixture composition, the same `window.__mockDb` insert technique
`tests/r25.js`/`tests/r27.js` use — enough freshly-unassigned live cases
(count computed from the fixture's own current worst count at runtime, so it
is always strictly larger, never a hardcoded guess) to prove "Live cases
unassigned" sorts to the very top after reload, plus one deliberately
malformed-email client so the click-to-expand assertion never depends on the
fixture already having one; the first seed batch sets `submitted_at` so it
trips ONLY the unassigned predicate and not R25's milestone-date one too
(the first draft of this suite caught exactly that double-count — see
below). §C's final assertion clicks the "Invalid email" row (a `wireTile`
tile, panel starts hidden) rather than "Live cases unassigned" (a
`wireTileScroll` tile, panel always rendered) specifically because only the
former can prove the "expands" half of "scrolls/expands its tile's panel";
a spied `Element.prototype.scrollIntoView` proves the "scrolls" half on the
same click.

One self-caught, self-fixed test bug during authoring, not a product bug:
the first draft's seeded unassigned cases left `submitted_at` null, which
also tripped R25's "Missing application/offer date" tile
(`dh-tile-milestone`) — since that tile's own baseline count in the fixture
happened to already be the run's largest, seeding N more onto both tiles
made `dh-tile-milestone` grow faster than the case actually being tested for
top-of-sort, and §C11 failed on this pre-existing tile's count, not R31's.
Fixed by setting `submitted_at` on the seeded rows so they trip only the
predicate under test — a real, precise, non-masking fix to the TEST's own
seed data, not a loosened assertion; `admin/app.js` was never in question.

No product bug found otherwise. `admin/app.js`, `admin/index.html` and
`admin/mock-supabase.js` were not modified for this pass — R31's product
code was already built/uncommitted before this session started. Ran the
WHOLE regression battery (`smoke.js` through `tests/r30.js`) alongside the
new suite; every pre-existing suite passed unedited at its exact pre-R31
count (see the table above). `node smoke.js` alone: 144/0.

R30 notes: a small, already-built, uncommitted round persisting a
SANITISED client-error fingerprint to a new `error_events` table, plus a
cross-session view in the owner/admin Diagnostics panel — no `index.html`
markup change beyond the pre-existing R21 Part C panel gaining an
"Across sessions (persisted)" sub-section (`#diag-persist-table`,
`#report-diag-persist-clear`) inside the same `#report-diag-section`.

  - **Table**: `error_events` — EXACTLY four sanitised columns beyond the
    key: `error_type` (the JS error CLASS name, parsed off the stack, never
    the message), `location` (code file:line/fn only), `page` (the base hash
    route, ids stripped), `role` (the staff role). No `message`, `stack`,
    `recordId`, `user`/`email` or `view` column exists on the table AT
    ALL — by construction, not by filtering — mirroring the in-memory
    `ERROR_LOG`'s richer shape (which keeps message/stack/recordId/user/view,
    session-only, never persisted, exactly as R21 Part A documented).
  - **Write path**: `logClientError` (app.js ~L42) fires the persist insert
    ONLY on a genuinely-NEW `ERROR_LOG` entry — the existing R21 de-dupe
    branch (identical message within `ERROR_DEDUPE_MS`=5s bumps `.count` and
    returns early) sits BEFORE the R30 persist block, so a repeat within the
    window adds zero new rows, not a second one. The insert is
    fire-and-forget with both `.then` handlers present (so it can never
    raise an `unhandledrejection` and recurse back into `logClientError`)
    and gated by `errorEventsOff` — a session-local flag that latches TRUE
    the first time the DB answers 42P01/42501/PGRST205/PGRST106, so an
    unsupported/denied table degrades to "keep logging in-memory, stop
    trying to persist" rather than a console-error storm on every
    subsequent client error.
  - **RLS (production intent, documented here since the mock doesn't model
    row-level security beyond `duplicate_dismissals`/`case_documents`/etc.'s
    explicit `writePolicy` blocks — `error_events` has none, so the mock
    allows any signed-in persona to read/write it at the DB layer, same as
    every other table with no bespoke policy)**: insert = any staff member
    (any authenticated admin app session logs its own errors); read/delete
    = owner/admin only. In this build that read/delete gate is enforced at
    the UI layer — `#report-diag-section` (and therefore
    `#diag-persist-table` inside it) is hidden for a plain adviser by the
    same `isAdminOrOwner()` check that already gates R21 Part C's session
    table and R19's Pipeline MI — exactly like every other owner/admin-only
    Reports panel in this codebase; §E of `tests/r30.js` confirms adviser
    (p2) never sees the section while admin (p1) and owner (p4) both do.
  - **Read/aggregate path**: `loadPersistedDiagnostics()` reads
    `error_type,location,page,role,created_at` (never more), groups by
    `error_type|location|page` into ×count + last-seen + the set of roles
    that hit it, and renders `#diag-persist-table`; any read failure
    (including the feature-gate's 42P01) degrades to a plain "Cross-session
    error log isn't enabled on this database." note — the function is
    written to NEVER throw and NEVER call `logClientError` (either would
    re-enter the error path). `#report-diag-persist-clear` deletes every row
    (`.gte("id", 0)` — delete needs a filter, so this is the "match
    everything" idiom) and re-renders.
  - **Feature-gate test hook**: `window.__setErrorEventsSupported(false)`
    (mock-supabase.js) makes every op on `error_events` answer with a
    PostgREST-shaped 42P01, exercising `errorEventsOff` end to end without
    faking a network failure.

`tests/r30.js` (37 checks) proves this on fresh, isolated pages per section
(each Playwright page load re-executes `mock-supabase.js` from scratch, so
`error_events` starts empty every time — the same per-page-isolation fact
R29's notes already establish). §A is the round's core: as owner (p4), with
`location.hash` set to `#case/ca001` immediately before the call, one error
is logged whose message AND stack deliberately contain an obviously-
sensitive string ("SECRET-CLIENT-NAME") and the case id ("ca001"). The
persisted row is read straight off `window.__mock.db.error_events` — the
mock's live in-memory table, not a `select()`-shaped copy — and asserted:
exactly one row; its keys are a SUBSET of
`{id,created_at,error_type,location,page,role}`; `error_type==="TypeError"`
(parsed off the stack, not the message); `location==="app.js:9"`;
`page==="case"` (the id stripped off the hash route); `role==="owner"`; and,
the crucial negative assertions, the row's `JSON.stringify`'d text contains
NEITHER the secret client name NOR the original message text NOR the case
id NOR the stack's own line:col — proving no client string reaches the
table, not merely that the expected four fields look right. §B proves the
de-dupe/persist interaction directly: two identical `logClientError` calls
within the 5s window leave `ERROR_LOG` at exactly one entry (`.count`
bumped to 2) and `error_events` at exactly one row, not two. §C seeds two
DISTINCT messages sharing one `error_type`/`location`/`page` (so the
in-memory de-dupe never fires — each persists its own row) and confirms
`#diag-persist-table` renders one aggregated ×2 row naming the role, then
that `#report-diag-persist-clear` empties both the DOM table and the
underlying `error_events` store. §D flips `__setErrorEventsSupported(false)`
and proves `logClientError` still doesn't throw, `window.__errorLog` still
grows, `error_events` stays empty, and the panel shows the "isn't enabled"
note — then restores the flag so it can't leak into a later suite sharing
the browser. §E is the audience check described above. §F (no new console
errors) is checked per-section throughout, the same `page.__err` convention
every suite in this harness uses.

No product bug found. `admin/app.js` and `admin/mock-supabase.js` were not
modified for this pass — R30's product code (the persist block +
`errorEventsOff` in `logClientError`, `loadPersistedDiagnostics`, the
`error_events` table + `errorEventsSupported` feature-gate +
`window.__setErrorEventsSupported`) was already built/uncommitted before
this session started, and the sanitisation guarantee held on first run: no
loosening, no masking, no test written around a gap. Ran the WHOLE
regression battery (`smoke.js` through `tests/r29_scale.js`) alongside the
new suite; every pre-existing suite passed unedited at its exact pre-R30
count (see the table above). `node smoke.js` alone: 144/0.

R29 notes: started as a VERIFICATION round (no product-code changes) and
became a find-then-fix round within the same pass once the finding below was
confirmed. The brief was to prove the back office is robust at the
production scale it is heading for (R23's own comment on `OWNER_ROW_CAP`
already calls out "2,000+ ≫ Daniel's book") and leave a permanent regression
suite behind. `tests/r29_scale.js` (106 checks) seeds ~2,500 clients and
~2,500 cases DIRECTLY into the mock's in-memory store — one `Builder.insert()`
array-payload call per table (`window.__mockDb.from("clients"/"cases")
.insert([...2,500 rows...]).select("id")`), so `applyInsertDefaults()` still
runs (ids, timestamps, the M2/M7/M10/M11 null-default columns) exactly as any
other insert this harness makes, but in TWO round trips instead of 2,500 —
the fastest canonical path the mock exposes. The seed is realistic and
varied on purpose: all 8 stages (weighted 72% live / 18% completed / 10% not
proceeding), `assigned_to` spread across the team plus ~1/7 unassigned, a
genuine mix of past/future `rate_end_date` and `expected_completion_date`,
and clients/cases missing email/phone/`submitted_at`/`offer_issued_date` at
realistic minority rates. Because each Playwright `page` re-executes
`mock-supabase.js` from scratch (its `DB` is a fresh IIFE-scoped variable per
page load, not a shared/global store), the owner pass and the adviser pass
each carry their OWN seed — proven held via `window.__mock.counts()` and a
live `window.__mockDb` read (not a copy) before every page is driven.

Every owner page (Dashboard, Pipeline board, Clients, Reports incl. Pipeline
MI + adviser scoreboard, Monday money, Data health, Emails) and the lighter
adviser pass (Dashboard, Pipeline, Clients) render at this scale with ZERO
new console errors and ZERO new `window.__errorLog` entries. Every DOM render
cap that exists in `admin/app.js` holds exactly as documented and un-touched:
Clients' `CLIENT_LIST_CAP=100` (with `.client-list-cap-note` correctly
reading "Showing 100 of &lt;2,500+&gt;"), the board's `BOARD_COL_CAP=50`/column
(with a working "Show N more" control on every over-cap column, and the
column HEADER counts — deliberately uncapped — summing exactly to the true
case total), the dashboard's rate/ERC (15) and retention (12) panels,
Monday money's rate-ends (top 5) and cold-quotes (top 10) lists, and every
adviser scoreboard (team-sized, never case-sized). The R23 OWNER_ROW_CAP
notices (`#dash-cap-notice`/`#board-cap-notice`/`#clients-cap-notice`/
`#data-cap-notice`) all correctly stay HIDDEN at ~2,600 rows — OWNER_ROW_CAP
is 20,000, so this is R23's own "never fires for Daniel" claim, verified.
Every KPI/MI number checked renders as a real number — no `NaN`/`undefined`
in any kpi-row, MI panel or money strip touched.

**The finding — FOUND then FIXED, same round:** the original scale run found
Data health's per-issue list panels (`#dh-unassigned-panel`,
`#dh-nofee-panel`, `#dh-phone-panel`, `#dh-milestone-panel`,
`#dh-deadbook-panel`, `#dh-both-panel`, and siblings) had NO render cap at
all — unlike every other page (Clients 100, board 50/column, dashboard
15/12/15, Money top-5/top-10). `loadDataHealth()` was computing these lists
off the full OWNER_ROW_CAP-limited read and rendering one DOM row per match
with no CLIENT_LIST_CAP/BOARD_COL_CAP-style slice and no "Showing N of M"
note. At this round's realistic (not deliberately adversarial) seed,
`#dh-tile-deadbook` alone reached **1,021 rows** (live cases whose
`expected_completion_date` or `rate_end_date` had already passed — a 25%
past-date rate among live cases with a date), `#dh-tile-unassigned` reached
260 and `#dh-tile-milestone` reached 207, pushing `#data-content`'s total DOM
node count to 37,774. No crash, no console error, no `NaN` — but a
data-quality issue that is common at real scale (a bulk import, a quiet
quarter) would have grown an unbounded DOM tree on this one page.

That gap was FIXED in `admin/app.js`, same round: `const DH_PANEL_CAP = 200;`
plus a `dhMoreNote(n)` helper now slice every one of those list panels to
`.slice(0, DH_PANEL_CAP)` and append `<div class="empty">…and N more not
shown — clear the ones above first, or use the firm export to work the whole
list.</div>` whenever the true count exceeds 200 (`#dh-missing-panel`'s
`<table>` — already capped at 300 inside the `get_data_quality` RPC — gets
the same treatment via a `<tr><td colspan="2">…and N more not shown…</td></tr>`
row, since it is a table, not `.row-item`s). `tests/r29_scale.js` §G was
updated in place (the same file, no new test file — this is the round's own
fix being verified, not a separate feature) to prove the FIX: for every
panel, an independent ground-truth recompute off `window.__mockDb` is
checked against the KPI tile's own number (unchanged — tiles still report
the TRUE, un-sliced count), the panel's rendered row count (now exactly
`min(true count, 200)`), and the overflow note (present, naming the exact
remainder, iff the true count exceeds 200; asserted absent otherwise).
`#dh-deadbook-panel` — the panel that hit 1,021 raw rows — is pinned to
exactly 200 rendered rows plus its overflow note, the direct regression test
for the fix; a dedicated check also confirms deadBook's ground truth is
still well over 200 at this seed, so the fix is actually exercised, not
vacuously true. Post-fix, `#data-content`'s total DOM node count at the same
~2,600-row seed is 33,277 (down from 37,774, and — the point of the fix —
no longer proportional to the underlying book: the panels that were near or
past the cap are now flat at 200 regardless of how large the true count
grows). `tests/r29_scale.js` rose from 98 to 106 checks (the 8 new checks:
one "overflow note present/absent" assertion per panel-plus-the-deadbook
exercised-not-vacuous check). `tests/r25.js`/`tests/r27.js` (Data health's
other Data-health-touching suites, both re-run in the full battery below at
their exact pre-existing counts, 45/0 and 43/0) are unaffected — their
synthetic fixtures are single-digit/low-double-digit per tile, nowhere near
DH_PANEL_CAP=200, so the cap never engages for them; "below the cap,
byte-identical" (R23's own governing rule, extended here).

`tests/r9_docs.js`'s two pre-existing, R29-unrelated failures (its R9-8 "no
surname, email, address or money on /docs.html" check tripping on the
mandatory FCA `£375` fee-disclosure footer the "Compliance: Stonebridge
remedial review Aug 2026" commit added to `docs.html` before this round
started) were fixed separately, outside `tests/r29_scale.js`, by stripping
that one boilerplate sentence before the money check
(`bodyNoFeeBoilerplate`) rather than loosening the privacy guarantee itself
— re-run as part of this round's full battery and confirmed 255/0.
`tests/r29_scale.js` was not touched for that fix and did not need to be —
it never exercises `docs.html`.

R28 notes: a small, already-built, uncommitted refinement of R26's
per-adviser monthly fee targets — `admin/app.js` only, no schema, no
`index.html` change. Two changes, both test-visible:
  1. **Attainment basis refolded.** `mkAdvRow`'s row field was renamed
     `feeEarnedBroker` → `feeEarnedTotal`, and its formula now sums
     `proc_fee + broker_fee + sols_fee` over the adviser's completions in the
     selected report month (was `broker_fee` alone) — `advTargetCell` and the
     foot-row sum both read the renamed field. This makes the per-adviser
     Target column match the firm "Fees earned vs target" bar's basis
     EXACTLY (`earnedOnCompletion` = proc+broker+sols on the month's
     completions), where R26 measured broker fee only.
  2. **Editor scoped to advisers.** `renderAdviserTargetsEditor(owner)` now
     builds its `.adv-target-input[data-staff]` rows from `advisingStaff()`
     (app.js ~762, `TEAM.filter(isAdvisingStaff)`) instead of the whole
     `TEAM` STAFF_ROLES subset — an owner/admin who doesn't personally advise
     no longer gets a target input. (The Reports scoreboard itself is
     unchanged: `mkAdvRow`/`advRows` still iterate the whole `TEAM`, so a
     non-advising team member still gets a scoreboard row, just never a
     target — same "—" / `data-pct=""` treatment as any other untargeted
     row.)

`tests/r26.js` was updated in place (no new test file — this is a small
in-round refinement of the same feature, not a new one) to 38 checks (was
36): §A's editor-shape assertion now derives its expected input-id set from
`window.advisingStaff()` (confirmed exposed as a plain global — app.js is a
classic `<script>` tag, not a module) instead of `window.TEAM`, plus two new
checks (A1b/A2b) that a non-advising TEAM member (the admin persona, p1 Kim
— guaranteed never-advising regardless of fixture load, since `isAdvisingStaff`
only allows role `"adviser"` unconditionally or `"owner"`/`"staff"` when
carrying live cases, and `"admin"` is in neither list) gets no input at all.
§C's independent recompute (`earnedForMonth`) now sums `proc_fee +
broker_fee + sols_fee`, not `broker_fee` alone, and the seeded probe case
(assigned to p3, an adviser — always in `advisingStaff()`) now carries
distinctive `proc_fee`/`broker_fee`/`sols_fee` values so a regression that
dropped proc/sols back out of the fold would be caught (a broker-only seed
could not have told the difference). §B/§D/§F needed no changes: §B/§C's p2/
p3 are both role `"adviser"` so stay in `advisingStaff()` unconditionally,
and §D's/§F's assertions don't touch a specific non-advising id.

No product bug found — `admin/app.js` was not modified for this pass; the
change described above was already shipped/built before this session
started. Ran the WHOLE regression battery (`smoke.js` through `tests/
r27.js`) after updating `tests/r26.js`; every other suite passed unedited at
its exact pre-R28 count (see the table above and the "Full battery is 100%
green" paragraph). `node smoke.js` alone: 144/0.

R27 notes: Data health's new "dead-book" hygiene check — every LIVE case
(stage NOT `completed`, NOT `not_proceeding`) whose own forward date has
already elapsed, entirely `admin/app.js`, no schema and no `index.html`
change. `expected_completion_date` and `rate_end_date` both already ride the
page's main `caseRows` select (~app.js:20477) as plain columns — unlike
R25's `offer_issued_date`, neither needed a separate forward-dates-gated
read. Predicate `deadBook` (loadDataHealth()): for each live case, prefer
`expected_completion_date` when it is strictly in the past (`daysSince(...)
> 0`, reason `"expected completion N days ago"`); only when that date is
absent or not yet overdue does it fall back to `rate_end_date` (`"rate ended
N days ago"`). A case with BOTH dates in the past gets the expected-
completion reason, never the rate-end one — a deliberate preference, not an
either/or. Sorted most-overdue (largest N) first. `#dh-tile-deadbook` sits
right after `#dh-tile-milestone`, `.warn` when its count is >0, wired
through the same `wireTile` helper as every other list-panel tile;
`#dh-deadbook-panel`'s rows carry the stage label and reason in `.s`
("`<Stage> · <reason>`"), same shape as every other Data health list.

`tests/r27.js` (43 checks) proves this end to end on ONE continuing p4
(owner) page for §A–§C, the same shared-page pattern `tests/r25.js`'s A/B
and `tests/r26.js`'s B–E already use. §A confirms the tile/panel exist,
`.warn` tracks count, placement immediately after `#dh-tile-milestone`, and
clicking it reveals the panel. §B is the core: an independent recompute of
`deadBook` straight off `window.__mockDb` (STAGES' canonical list read off
the page as a fair-game shared ordering constant, the filtering/day-math
logic reimplemented from the round's own spec, not borrowed from app.js) is
compared against the panel's exact rendered case-id set — not merely the
same length. Seven purpose-built synthetic cases (the `insertCase` technique
`tests/r25.js` uses), independent of fixture composition, pin every named
boundary: ~90 days past `expected_completion_date` (flagged, exact day count
recomputed and cross-checked against an independent formula, sanity-checked
within 2 days of the ~90 seeded); `rate_end_date`-only overdue (flagged,
"rate ended", no "expected completion" wording); BOTH dates in the past
(flagged with the PREFERRED expected-completion reason, proving the
preference order rather than an accidental either/or); a FUTURE
`expected_completion_date` with no rate-end date (not flagged — `daysSince`
clamps negative diffs to 0, never negative, so this also proves the `> 0`
guard genuinely excludes it rather than merely not triggering by luck); a
COMPLETED case with a past `rate_end_date` (not flagged — that date is
legitimately historic for a closed case); a not_proceeding case with a past
date (not flagged — a dropped case owes no forward date); and two more live
overdue cases at deliberately different overdue amounts. §C confirms the
more-overdue of those last two renders ABOVE the less-overdue one in the
panel — sort order, not just membership. §D is a light regression check that
`#dh-tile-milestone`/`#dh-tile-nocompleted` and their panels still exist and
still open on click (r13.js/r25.js own full coverage of those two). §E
confirms zero console errors on Data health for both owner (p4) and admin
(p1), and that the tile also renders for admin.

No product bug found — `admin/app.js` was not modified for R27's own
feature. Ran the WHOLE regression battery (every suite `smoke.js` through
`tests/r26.js`) after adding `tests/r27.js`, unedited, and found two
PRE-EXISTING, date-fragile failures — both entirely unrelated to R27's own
`admin/app.js` change (confirmed by re-running each against the pre-R27,
committed `admin/app.js` via `git stash`, where they failed identically) —
and fixed both the same way R17 already established for this exact class of
bug: a real, non-masking date choice, never a loosened assertion. See the
"Full battery is 100% green" paragraph above for the two fixes
(`tests/r12a.js` D11, and the `mock-supabase.js:2001` appointment seed
itself) and exactly why each was needed.

R26 notes: per-adviser monthly fee targets, entirely `admin/app.js`, no
schema and no `index.html` change. Storage is ONE new settings row —
`key="adviser_fee_targets"`, `value=JSON.stringify({staffId:number})` —
parsed everywhere through one defensive `adviserTargets()` (a bad/missing/
non-object/array value degrades to `{}`, never throws). Two new pieces:
(1) `renderAdviserTargetsEditor(owner)`, an owner-only editor built in JS and
injected right after `#settings-saved` on every `renderSettings()` run
(`#adviser-targets-section`, one `.adv-target-input[data-staff]` per `TEAM`
member, `#adviser-targets-save`), removed outright for a non-owner — same
`isOwner()` gate every other owner-only Settings block already uses; (2) a
new "Target" column on the owner Reports scoreboard (`#report-advisers`,
inside the pre-existing `showMoney()`-gated `#report-scoreboard-panel`),
right after "Fees banked (paid)". The attainment basis is `feeEarnedBroker`
— broker fee EARNED (paid or not) on that adviser's completions in the
selected report month, the same basis as the firm "Fees earned vs target"
bar, deliberately not the cash "Fees banked" column beside it — against the
target set in Settings, `pct = Math.round(earned/target*100)`. No target (or
the Unassigned/off-team rows) renders "—" / `data-pct=""`, never `0%`. The
foot row sums earned/target only over advisers who have a target on both
sides.

`tests/r26.js` (36 checks) proves this end to end, on ONE continuing
page/session for §B–§E (mock-supabase.js's whole DB and `settings` live in
that page's own in-memory JS state, reinitialized fresh on every navigation
to `mock.html` — so state written in one section has to be read back within
the same page, not a fresh `newPage()`, exactly like `tests/r25.js`'s A/B
share one page). §A confirms the editor's shape against `window.TEAM` read
off the page, never hardcoded. §B saves a target through the real editor UI
and reads `settings.adviser_fee_targets` straight back off
`window.__mockDb`, exact JSON, then confirms a fresh Settings render
prefills it. §C is the critical arithmetic case the build agent flagged it
could not exercise off the stock fixture: a case is seeded (via the same
`insertCase` technique `tests/r25.js` uses) assigned to an adviser, with a
`broker_fee` and a `completed_at` inside the SAME month Reports defaults to
(`localMonthStr()`, read off the page). That adviser's true
`feeEarnedBroker` for the month is recomputed independently off
`window.__mockDb` (so the assertion holds regardless of what the fixture
already contributed that month, not merely off the one seeded case), a
target is set that does NOT divide the earned total evenly (so a truncation-
vs-rounding bug in the pct formula would actually be caught), and the
scoreboard's `data-pct` and cell text are asserted against that independent
recompute exactly. §D confirms a no-target adviser row and the Unassigned
row both render "—" / `data-pct=""`. §E confirms the header's `<th>`
colspan-sum (10) equals every body row's and the foot row's `<td>`
colspan-sum, so the new column didn't misalign any row. §F confirms a
non-owner (p2) gets neither the Settings editor nor a visible scoreboard
panel, with no console error on either page.

No bug found — the pct arithmetic (including the deliberately non-round
target case) matched an independent recompute exactly, the editor round-
trips through the real settings table with no schema, and the full
regression run above (every suite `smoke.js` through `tests/r25.js`, in
full) passed completely unedited at its exact pre-R26 count. `admin/app.js`
was not modified.

R24 notes: narrows the Pipeline board's `cases` read (`loadPipeline()`,
app.js ~7275 — the app's fattest read, up to `OWNER_ROW_CAP` rows on the
screen brokers keep open all day) from `select("*, clients!client_id
(first_name,last_name)")` to a named column list: a fixed `BOARD_CASE_COLS`
(22 always-present columns) plus three migration-gated columns appended only
when their own feature detector currently answers true —
`property_address` (`propAddrSupported()`, M7), `waiting_on,solicitor_firm`
(`docsSupported()`, m10) and `application_status` (`lenderTrackSupported()`,
a plain no-migration-toggle column, still probed defensively) — then the
pre-existing `clients!client_id(first_name,last_name)` embed and
`.order("updated_at",{ascending:false}).limit(OWNER_ROW_CAP)` (R23),
unchanged. Frontend-only, no schema, no other function touched.

`tests/r24.js` (89 checks) proves the narrowing two ways, not just by
reading the source: (1) monkeypatches `window.__mockDb.from` to wrap
`.select()` (same technique tests/r23.js's `installLimitRecorder` uses for
`.limit()`) and captures the literal string `loadPipeline()` passes —
confirmed NOT `"*"`, confirmed to start with `BOARD_CASE_COLS` verbatim,
confirmed to include the clients embed, and confirmed to exclude four
deliberately-dropped columns that ARE real schema used elsewhere in app.js
(`proc_fee`, `notes`, `offer_doc_path`, `property_value` — so the check is
meaningful, not just probing for typos); (2) a purpose-built "kitchen sink"
case carrying a real, non-null value in every field the board's select must
still provide is inserted independently for the owner (p4) and an adviser
(p2), and every field the round's own spec calls out — client name, stage,
adviser, lender, loan amount, rate, rate-end date, fee status, protection
status, property, the waiting/solicitor chip, and the submit-to-lender
status badge — is read back off the live board card AND the live table row,
never re-derived from app.js's own constants except the same handful of
pure DISPLAY formatters (`fmtM`/`fmtD`/`staffName`/`propLabel`/
`STAGE_LABEL`) r19/r20 already treat as fair game. `product_name` (selected
but never displayed directly — it only feeds the board search filter) is
proven live via an actual `#board-search` query on a token unique to the
seeded case, not just left unchecked because it has no visible field.

The un-migrated-safety path (§E) is the one part of the round's own spec
that isn't reachable through the mock's normal migration toggles:
`application_status` ships as a plain nullable column with no `m*` toggle in
`mock-supabase.js` (same rule as `mortgage_account_number`/the R16 BTL
trio), so `window.__mock.setMigrations({...})` cannot make it 42703 the way
`m7`/`m10` can for `property_address`/`waiting_on`. `tests/r24.js` instead
sets the three module-scope feature-detect caches app.js itself checks with
`!== null` (`PROP_ADDR_SUPPORTED`/`DOCS_SUPPORTED`/`LENDER_TRACK_SUPPORTED`)
directly to `false` from the test — reachable because these are top-level
`let`s in a classic (non-module) `<script>`, so a page-scoped global, not a
closure variable; verified this actually resolves to the same runtime state
a real un-migrated database produces, not a shortcut around it. With all
three forced false, the board reloads with zero console errors, zero
42703s, `#board` stays visible and rendered (not the `renderLoadError`
branch), and the captured select is proven to have OMITTED exactly
`property_address`/`waiting_on`/`solicitor_firm`/`application_status` while
still carrying the base list and the clients embed — the gated columns are
structurally impossible to 42703 because they are simply never asked for
when their detector says no, not because the mock happens to be forgiving.

No bug found: every field the board's named select is supposed to carry
renders with a real value on both the card and the table, for both the
owner and an adviser; the un-migrated path never 42703s; and the full
regression battery (`smoke.js`, `r8_rev.js`, `r13.js`, `r18.js`, `r23.js`)
passed unedited at its pre-R24 counts. The one regression R24's full run
surfaced — `tests/r11_ux.js`'s R23-era `#dash-cap-notice` ordering failure —
was FIXED in R24 (the two `R11-A` asserts now skip the hidden notice); r11_ux
is back to 123/0.

R25 notes: Data health's new "Missing application/offer date" check
(`loadDataHealth()`, app.js), a new `#dh-tile-milestone` tile (placed right
after `#dh-tile-nocompleted`, `.warn` when its count is >0) + `#dh-milestone-
panel`, wired through the pre-existing `wireTile` helper exactly like
`#dh-tile-nocompleted`. The `noMilestoneDate` predicate walks every case
outside `not_proceeding` stage, via STAGES' canonical rank: a case that has
reached >= application with `submitted_at` blank is flagged for the
application date; otherwise, if forward dates are supported, a case that has
reached >= offer with `offer_issued_date` blank is flagged for the offer
date — earliest-missing wins, so a case can only ever appear once. This is
deliberately independent of the pre-existing `#dh-tile-nocompleted` tile
(missing `completed_at`) — a completed case with both earlier dates present
but no `completed_at` must not appear here, and doesn't. `submitted_at`
joined the page's main (already-existing) `cases` select; `offer_issued_date`
is read in its own soft query behind `forwardDatesSupported()`, the same
pattern `dhExchangeBy` already uses for `exchange_date`, so an un-migrated
database is never asked for a column it doesn't have.

`tests/r25.js` (45 checks) proves this two ways: §B recomputes the whole
`noMilestoneDate` set independently off `window.__mockDb` (STAGES' order is
read directly off the page, the same fair-game shared-constant convention
r19/r20/r24 already use for `STAGE_LABEL`/`fmtM`/etc. — but the filtering
logic itself is reimplemented from the round's spec, not borrowed from
app.js) and asserts the panel's exact case-id set (parsed off each row's
`Open` button `onclick`) against it — not merely a matching count. Six
purpose-built synthetic cases, inserted independently of fixture composition
per the standing rule (the natural fixture happens not to contain a
completed case with a blank `completed_at` but both earlier dates present —
the one scenario that most directly tells this tile apart from
`#dh-tile-nocompleted`), pin down every boundary the round's spec names:
past-application-no-submitted_at (flagged), pre-application (not),
not_proceeding (not), both-dates-present (not), completed-missing-only-
completed_at (not — the key one), and a genuine offer-date miss (flagged).
§C checks the reason-text format for one app- and one offer-reason row,
picked programmatically off the recomputed ground truth. §D is a light
regression check that `#dh-tile-nocompleted`/`#dh-tile-rateend` still exist
and work (r13.js owns their full coverage). §E checks no console errors for
owner and admin. §F forces `FORWARD_SUPPORTED = false` directly (same
module-scope-`let` technique r24.js §E already uses) before Data health's
first load and confirms the offer half of the predicate is genuinely
skipped (not merely empty by chance — no row cites the offer-date reason)
with no console error and no 42703 anywhere on the page.

No bug found: the predicate matches its independent recompute exactly on
both the natural fixture and all six synthetic boundary cases, the reason
text is formatted exactly as specified, the forward-dates-off path never
42703s, and the full regression run below (`smoke.js`, `tests/r13.js`,
`tests/r18.js`, `tests/r23.js`, `tests/r24.js`) passed completely unedited
at its pre-R25 counts — R25 did not perturb `#dh-tile-nocompleted`/
`#dh-tile-rateend` or anything else on the page. (An earlier draft of this note
repeated a stale "r11_ux still failing" line from the R24 notes; in fact R24
FIXED r11_ux — it runs 123/0 on this HEAD, verified.)

R23 notes: defeats the silent 1,000-row PostgREST cap on the 19 OWNER-facing
full-table reads R18-P7's `REPORTS_ROW_CAP` fix never reached (that round
only bounded Reports/Monday money). One new shared ceiling,
`let OWNER_ROW_CAP = REPORTS_ROW_CAP;` (app.js, just after `renderCapNotice()`,
= 20,000), added to: `readDashboardCases` (all 3 branches), `loadPipeline`,
`loadClientData`, `loadDataHealth` (cases/clients primary reads + the
42703-retry + `case_documents` + `email_queue` + waiting-on cases +
`exchange_date` cases + care/vulnerability clients), `fetchMatchClients`,
`clientDobStats`, `openCase`'s `fetchClientPicker`, `openAppt`'s client read,
`revFetchClients`, `revFetchCases` — every one gets `.order(<pk>).limit
(OWNER_ROW_CAP)`. A truncation-disclosure notice mirrors Reports' own
`renderCapNotice`/`#report-cap-notice` pattern exactly but stays a fully
separate mechanism: `ownerCapHit(rows)` + `renderOwnerCapNotice(sel, hit)`,
four new hidden `.dq-notice` containers (`#dash-cap-notice`,
`#board-cap-notice`, `#clients-cap-notice`, `#data-cap-notice`), rendered
right after each page's relevant read. Reports (`REPORTS_ROW_CAP`) and
Monday money (which reads under `REPORTS_ROW_CAP`, not the new cap) are
deliberately untouched — two independent ceilings, proven independent in
`tests/r23.js` §E (moving one never moves the other, and each notice fires
only off its own cap). `window.__setOwnerRowCap(n)` (mock-only, guarded
behind `window.supabase.__isMock` exactly like the pre-existing
`window.__setReportsRowCap`) is what lets `tests/r23.js` make the cap bite
on this book's 69-case/50-client fixture without needing a 20,000-row seed.

`tests/r23.js` (76 checks, re-created from scratch this session — a prior
session's copy was written and green-lit but lost to a sandbox recycle
before being committed; this file both re-establishes the coverage and
independently verifies the round's hand-reconstruction) monkeypatches
`window.__mockDb.from` to wrap each returned builder's `.limit()` call,
recording the table name, the limit argument AND the row count the read
actually resolved with — so every assertion is proof a real `.limit()` call
fired and truncated real data, not just a source-level grep. §A confirms the
two constants and both test hooks. §B (the most important section — "zero
regression below the cap") loads Dashboard/Pipeline/Clients/Data health as
the owner with the cap at its 20,000 default and asserts each page's
cases/clients read resolves with the FULL fixture count (never merely
`<=` the cap), every page renders normally, and all four notices stay
hidden. §C spot-checks two of Data health's subsidiary capped reads
(`case_documents`, `email_queue`). §D sets `__setOwnerRowCap(10)` (below the
fixture), reloads all four pages, and confirms each read now resolves with
EXACTLY 10 rows, the matching notice becomes visible with the exact expected
text, and the page still renders on the truncated set (e.g. the client list
renders exactly 10 rows, not zero and not 50) — then resets the cap and
confirms every notice hides again and the client list is back to the full
50. §E proves Reports/Monday money independence as described above. §F is
the gating light-check: an adviser (p2) navigating to `#money` is bounced to
the dashboard with the hash rewritten off `#money` too, while Pipeline and
Clients stay reachable and render content for that same adviser; no console
errors anywhere in the file. To confirm the suite isn't trivially green, one
of the nineteen `.limit(OWNER_ROW_CAP)` call sites (`loadPipeline`'s cases
read) was temporarily reverted during this session and re-run — `tests/r23.js`
failed exactly the 6 checks that call site's own reads feed (§B2, §D2), then
passed 76/76 again once restored. No bug was found in the R23
reconstruction itself: every read named in the round's own spec carries its
`.limit`, every notice fires and clears correctly, and Reports/Monday money
are untouched, confirmed by the full regression run below.

R20 notes: "actionable" Pipeline MI — per-panel CSV export + click-through
drill-downs on top of R19's `#report-mi-section`, frontend + tests only, no
new DB schema. Everything filters the SAME in-memory `all`/`rows` array
`renderPipelineMI` (app.js ~18041) already reads for R19's panels — no new
query, no new `REPORTS_ROW_CAP` walk.

**CSV export.** Each of the four MI panels gets a small "⭳ CSV" button in
its header — `#report-mi-csv-funnel` / `#report-mi-csv-velocity` /
`#report-mi-csv-revenue` / `#report-mi-csv-scoreboard` (static markup in
`admin/index.html`, wired at the END of `renderPipelineMI`, app.js
~18258-18288) — plus the drill-down modal's own `#mi-drilldown-csv`
(app.js ~18339). All five emit through one shared `miCsv(filename, header,
rows)` (app.js ~18297), which is **NOT** exposed on `window` and reuses
`exportCsv`'s (app.js ~8735) EXACT serialization contract byte-for-byte —
same `q2()` quote-doubling, same `=+-@\t\r` formula-injection guard (prefix
a literal `'`), same UTF-8 BOM, same `Blob` + `<a download>` click — rather
than a second CSV library. Filenames `nexmoney-mi-<panel>-YYYY-MM-DD.csv`
(the panel CSVs' date is fixed at RENDER time inside the `dstr` closure
variable; the drill-down CSV's is computed fresh at CLICK time inside
`miDrilldown`'s own `csvBtn.onclick` — a real, if very low-probability,
UTC-midnight-crossing distinction `tests/r20.js` notes but doesn't chase).
Because the owner/admin gate (`isAdminOrOwner()`) is an early `return`
at the TOP of `renderPipelineMI`, before any of the panel content or CSV
wiring runs, an adviser's `#report-mi-csv-*` buttons exist in the DOM
(they're static HTML in the panel headers) but their `.onclick` is simply
never assigned — `tests/r20.js` §A asserts this directly
(`typeof btn.onclick === "function"`) rather than only checking the
section's `.hidden` class, which is the precise mechanical reason they
"aren't reachable" for an adviser.

**Drill-down modal.** `window.miDrilldown(title, cases)` (app.js ~18316,
window-exposed) renders `#mi-drilldown` (class `mi-drilldown`) inside the
pre-existing `#modal` / `openModal()` / `closeModal()` infra — no new modal
system. A titled table (`.mi-drill-table`): client (`clients.first_name` +
`last_name`, joined — the Reports `cases` select already embeds
`clients!client_id(first_name,last_name)`, present since before R19) ·
stage (`STAGE_LABEL`) · adviser (`staffName`, "Unassigned" when
`assigned_to` is null) · fee (`fmtM`, broker+proc) · an `Open` button
(`onclick="closeModal(); openCase('<id>')"` — verified live, not just by
reading the code: `tests/r20.js` §F clicks it and reads `#case-form`'s
`data-case-id`, since `openCase` renders `<form id="case-form"
data-case-id="...">`, app.js ~10380). A `.mi-drill-count` header chip
states the exact row count; `#mi-drilldown-csv` only renders when the list
is non-empty ("nothing to export" — `tests/r20.js` §G proves the empty
path: `window.miDrilldown('x', [])` → "No cases match.", count chip `0`,
`#mi-drilldown-csv` absent from the DOM entirely, not just hidden).
`#mi-drilldown-close` closes it the normal way (`closeModalGuarded`).

**Click-through figures, and their exact filters** (all real `<button>`s,
so Enter/Space work with no extra keydown handling — `tests/r20.js` §E
proves the Enter path end to end, not just the tag name):
- Funnel stage bars — `#report-mi-funnel .mi-bar-row[data-mi-stage]` → live
  cases where `c.stage === s`. **The bar's tag changed from a plain `<div>`
  to a real `<button class="mi-bar-row" data-mi-stage="…">`** (title/
  `aria-label` carry the click affordance and the count) — this is the ONE
  shared-markup change R20 made that an earlier suite's selector reached: see
  the `tests/r19.js` fix below. A zero-count bar (this round's fixture
  deliberately leaves "Fact Find" at 0 live cases to prove it) renders
  `disabled` — nothing to open behind it, and a disabled `<button>` is
  neither focusable nor clickable, so this is a real a11y guarantee, not
  just a visual dimming.
- Scoreboard adviser rows — `#report-mi-scoreboard .mi-adv-link[data-mi-adv]`
  → **ALL** of that adviser's cases, `(c.assigned_to || "__unassigned") ===
  key` — live AND terminal both, not scoped to the Reports month picker
  (unlike the scoreboard table's own `completedPeriod`/`feesPeriod`
  columns) — `tests/r20.js` §D3 proves this by seeding a p2 case with NO
  period-relevant dates and confirming it's still in the drill-down.
- Win-rate figure — `#report-mi-winrate-link` (only rendered at all once
  `terminal >= 5`, same thin-data guard as the headline text it replaces)
  → every terminal case, `c.stage === "completed" || c.stage ===
  "not_proceeding"`, unfiltered by adviser or month.
- Conversion steps and velocity rows are NOT click-through this round
  (SPEC20.md marked them optional/"do if cheap"; not done — noted here so a
  future agent doesn't go looking for a test that was never going to exist).

**The one existing-suite edit, and exactly why it was correct (not a
mask).** `tests/r19.js`'s own funnel assertion
(`#report-mi-funnel > div`, then `querySelectorAll("span")[0]`/`[1]` by
POSITION for label/count) broke against current `app.js` on two counts: (1)
the div→button change above, and (2) the funnel bar's progress-fill is
nested one level deeper than the r19 author's positional-span assumption
expected (`<span class="mi-bar-track"><span class="mi-bar-fill"
…></span></span>` — `querySelectorAll("span")` walks depth-first, so
`spans[1]` lands on the empty-text `.mi-bar-track` wrapper, not
`.mi-bar-n`). Both are genuine R20-era shared-markup changes to the same
funnel row R19 already asserted against, not new assertions and not a
pre-existing bug the fix happens to paper over — grepping `#report-mi-funnel`
confirms `tests/r19.js` was the ONLY other file that ever queried inside a
funnel row. The fix (`tests/r19.js`, Panel-1-funnel block) replaces both the
row selector (`#report-mi-funnel > .mi-bar-row`) and the label/count reads
(`.querySelector(".mi-bar-lbl")` / `.querySelector(".mi-bar-n")` by CLASS,
not position) — same two facts asserted (stage order + exact count per
stage), same expected values, zero change to what the test proves, only to
how it locates the DOM it's reading. Re-ran the full `tests/r19.js` suite
after the fix: 39/39, unchanged from its R19-era count. Every other R19
selector this round's `grep` checked (`#report-mi-winrate`,
`#report-mi-scoreboard table tr`, all four panel container ids, all four
jump-nav chip ids) reads via `.textContent`/`td` values that don't care
whether their ancestor is a `<div>` or a `<button>`, or was never touched by
R20 at all, and needed no change.

**Why the rest of the pre-existing battery needed zero edits for R20.**
Grepped every test file for `report-mi-`, `mi-bar`, `mi-adv-link`,
`mi-drill`, `openCase`, `exportCsv`, and `#modal`/`openModal`/`closeModal`
before writing anything new: no suite before r19/r20 reaches
`#report-mi-section` at all (owner-gated Reports content an adviser never
sees, same as R19), `exportCsv`'s own callers (`tests/r8_touch.js`'s CSV
export panel, `tests/r13.js`'s bulk client export) are untouched fixed-shape
CSVs with their own filenames/columns that `miCsv` doesn't touch, and
`openModal`/`closeModal`/`openCase` are called exactly the same way R20
calls them (no signature change) so every earlier modal-driving suite
(r5_batch1/2/4, r12b) kept passing unmodified. Ran the WHOLE battery in
HARNESS order after building `tests/r20.js` and fixing `tests/r19.js`: every
suite passed, confirming no other shared selector or count drifted.

R19 notes: owner/admin Pipeline MI on Reports — four panels, no new DB
schema, computed client-side in ONE O(n) pass over the same `cases` read
Reports already does (plus `submitted_at`/`offer_issued_date`, now added to
that select alongside the pre-existing `completed_at`/`created_at`).
**Everything is derived from milestone DATE columns, never from
`stage_changed` case_events** — the CTO spec called this out explicitly
because the DB carries only ~36 pre-launch stage-change events, nowhere near
enough to drive a funnel; date columns are populated on every real case and
only get richer as the book grows.

**Container + gate.** `#report-mi-section` (`renderPipelineMI`, app.js ~18041)
holds all four panels; gated as a whole with the same `classList.toggle
("hidden", !isAdminOrOwner())` mechanism the pre-existing money panels use —
NOT `isOwner()`, MI is explicitly owner-AND-admin per spec. The Reports jump
nav (`REPORT_JUMP_SECTIONS`) reads that same `.hidden` via `repJumpVisible()`,
so an adviser gets neither the section nor any of its four chips
(`#rep-nav-mi` / `-mivelocity` / `-mirevenue` / `-miboard`) — verified on
both personas, not just read from the source.

**Panel 1 — funnel & conversion** (`#report-mi-funnel-panel`,
bodies `#report-mi-funnel` / `#report-mi-conversion` / `#report-mi-winrate`).
Funnel = live-stage counts (`MI_LIVE_STAGES` = enquiry/fact_find/
decision_in_principle/application/offer/exchange) as horizontal bars.
Conversion walks `created → submitted_at set → offer_issued_date set →
completed_at set`, each step's % = `round(thisStageCount / previousStageCount
* 100)` — note this is **not clamped to 100%** anywhere in the code (a case
can have `completed_at` without `offer_issued_date`, since these are
independent date-presence checks, not a strict funnel), and `tests/r19.js`'s
own fixture deliberately keeps `reachedCompleted` comfortably below
`reachedOffer` to stay in the intuitive range while still proving the exact
un-clamped formula. Win rate = `completedN / (completedN + notProceedingN)`
among cases that reached a terminal stage, with a `< 5` terminal thin-data
guard ("not enough completed cases yet for a reliable rate (N terminal
case(s))") in place of a noisy %.

**Panel 2 — velocity** (`#report-mi-velocity-panel`, bodies
`#report-mi-velocity` / `#report-mi-bottleneck`). Four transitions —
created→application, application→offer, offer→completion, created→completion
(total) — each counted ONLY where both its endpoints exist and the gap is
`>= 0` days; median is the headline (`miMedian`: sorted-array middle, or the
rounded average of the two middles when even-length), average alongside
(`miMean`: rounded mean), `n=` shown per row. Bottleneck names the sub-step
(to application / underwriting / completion — the total-cycle row is
excluded from bottleneck candidacy) with the LARGEST median, or "Not enough
dated cases yet to identify a bottleneck." when none of the three have any
data at all.

**Panel 3 — revenue** (`#report-mi-revenue-panel`, bodies
`#report-mi-forecast-headline` / `#report-mi-runrate` / `-basis` /
`#report-mi-forecast`). Run-rate = `sum(broker_fee + proc_fee)` for cases
whose `completed_at` falls in each of the last 12 calendar months
(oldest→newest, host-local Y/M exactly like the existing 6-month completions
trend), rendered as bars with a `title="YYYY-MM: £X"` attribute per bar (the
easiest, least-brittle way for a test to read the exact bucketed figure) plus
a 12-month total in the basis line. Forecast = `Σ(live-stage fee × stage
weight)`; weight is `MI_STAGE_DEFAULT_WEIGHT` (enquiry .1 / fact_find .2 /
decision_in_principle .4 / application .6 / offer .85 / exchange .95) UNLESS
`reachedCompleted >= 5` (NOT thin) AND that specific stage's own reach count
is `>= 5`, in which case application/offer are individually replaced with
their historical `stageAndCompleted / stageReached` rate — enquiry/fact_find/
DIP/exchange never calibrate (no historical reach counted for them at all in
this round's formula), so the label reads "(application/offer weights
calibrated from history; other stages default likelihoods)" the moment
EITHER one calibrates, "(default likelihoods — will calibrate as cases
complete)" otherwise. `tests/r19.js` exercises BOTH branches on two separate,
fully-wiped-and-reseeded case books (Block B: 2 terminal cases, thin,
zero-value default-weight forecast; Block C: a larger known set with
`reachedCompleted/reachedApp/reachedOffer` all `>= 5`, calibrated).

**Panel 4 — scoreboard** (`#report-mi-scoreboard-panel`, body
`#report-mi-scoreboard`). Grouped by `cases.assigned_to` (`|| "__unassigned"`
→ an "Unassigned" row, name resolved via `staffName`/profiles); columns are
live count (now), completed + fees written (both scoped to the Reports
MONTH PICKER's selected month, `mv` — defaulting to the current month, same
variable `renderMonthReport` already uses), win rate + median cycle (BOTH
all-time, not period-scoped — `winPct` and `medCycle` read the FULL history
of `stage==='completed'`/`'not_proceeding'` regardless of when), sorted by
fees-written-(period)-descending. Win rate carries its own `< 5`-terminal
"weak" wrapper (`.stat-weak`) per adviser row, same threshold and same
textual shape as Panel 1's headline guard, just per-row instead of once;
`tests/r19.js`'s fixture deliberately puts one adviser exactly AT the
term-5 boundary (confident) and the Unassigned row at term=1 (weak) to prove
both branches render.

**Test design note for anyone extending `tests/r19.js`.** Every panel reads
the WHOLE `cases` table (bounded by `REPORTS_ROW_CAP`, not date-filtered to
the selected month — only the scoreboard's completed/fees columns are
period-scoped), so a meaningful precision test has to fully control that
table: each block starts `await window.__mockDb.from("cases").delete()`
(unconditional — Owner/Administrator only, which `p4` is) then reseeds a
fully-known row set, rather than trying to reason about fixture composition.
`computeExpectedMI()` in the test file is an independent re-implementation of
every formula above (never calls `renderPipelineMI`); the only app.js
functions it calls directly are pure DISPLAY formatters (`fmtM`,
`localMonthStr`) used purely to render the SAME already-independently-computed
number the same way the page would, exactly as `tests/r17.js` unit-tests
`fmtM`/`fmtM2` directly — never the feature logic itself. Velocity/conversion/
run-rate/forecast rows are built with deliberately DECOUPLED milestone dates
(e.g. a row testing `submitted_at → offer_issued_date` omits `created_at`
entirely, which defaults to "now" in the mock and therefore yields a NEGATIVE
`created_at → submitted_at` gap that the `>= 0` guard excludes) so one fixture
row never silently pollutes an arithmetic array it isn't meant to be part of.

R18 notes: scale/speed hardening — five fixes (P1 perf-only, no behaviour to
test) plus P2/P3/P4/P6/D1/P7, frontend + mock only, no new DB columns.

**P2 — `debounce()`** (app.js ~224), a plain trailing-edge wrapper (default
250ms) around `#client-search` and `#board-search`'s `input` listeners, and
the client-row bulk-select checkbox handler is now ONE delegated listener on
`#client-list` instead of one per row (perf only — the existing bulk-bar
suites already cover its behaviour, nothing new to assert). **RULE FOR
FUTURE TESTS: never assert on a search/filter box's result within ~250ms of
the last keystroke** — `tests/r18.js` §D checks the list is UNCHANGED at
~50ms and HAS updated by ~450ms, the same margin `tests/r17.js`'s snooze
waits already use, comfortably clear of the 250ms boundary in either
direction.

**P3 — the unactioned radar's 90-day activity read** (app.js ~7154, inside
the existing `loadUnactioned()` from R17 §2). MEMBERSHIP is still the 7-day
`UNACTIONED_DAYS` rule (a case with any note/event inside the last 7 days is
never quiet); what changed is the LABEL's basis — `lastActivity` is now read
from a 90-day window (previously it only ever saw what the 7-day query
returned, i.e. nothing for a genuinely quiet case, so the label ALWAYS fell
back to `created_at`). A note 8–90 days old now shows its TRUE age ("quiet N
days"); a note beyond 90 days is invisible to the read and the label still
falls back to `created_at`, exactly as before this round.
`tests/r18.js` §F proves all three bands on fresh `mkQuietCase()` fixtures
(30-day note → true age shown; 3-day note → excluded from the radar
entirely, membership unchanged; 100-day note on a case with a KNOWN
`created_at` → falls back to that date, not the invisible note).

**P4 — render caps.** `BOARD_COL_CAP` (50, app.js ~7211) per pipeline-board
column: `boardExpandedStages` (a `Set` of stage keys) plus `window.
boardShowMore(stage)` and a `.board-show-more` "Show N more" button reveal
the rest; the column's `<h4><span>` count is always the TRUE total, never the
capped render count, and the Set persists across re-renders (a search/filter
change, or any other `loadPipeline()` call) so an expanded column stays
expanded with no re-click. `CLIENT_LIST_CAP` (100, app.js ~12112) on the
client list works the same way but has no expand control — a
`.client-list-cap-note` ("Showing 100 of N — refine your search to narrow the
list.") is the only way past it, and BOTH the segment chip counts
(`renderClientSegments`, reads the full `searched` array) and the bulk bar's
"Select all N shown" (`renderClientBulkBar`, reads the full `list`) describe
the uncapped total throughout. `tests/r18.js` §B/§C seed fresh rows ON TOP OF
whatever the fixture book already has and read the BASELINE count off the
app's own rendered header/total before seeding — no test in this file
assumes fixture composition, exactly the "compute from fixtures at runtime"
standing rule.

**D1 — client-save optimistic-concurrency guard** (app.js ~13376), mirroring
the case-save guard from an earlier round exactly: `openedClientUpdatedAt` is
captured the moment `openClient(id)` loads the row (`null` for a brand-new
client — an INSERT is never guarded) and the save is `.update(row).eq("id",
id).eq("updated_at", openedClientUpdatedAt)`. Zero rows back means the row
changed since it was opened; a `confirm()` offers OK (reload — discards the
on-screen edit and re-opens showing the CONCURRENT value) or Cancel (keep
editing — `refreshOpenedClientStamp(id)` re-baselines the stamp to the
current row and returns WITHOUT writing, so a second Save then succeeds and
applies the operator's edit on top of the concurrent one). `tests/r18.js` §E
drives all three paths for real (happy path / Cancel-then-retry / OK-reload)
against `window.__mockDb`-mutated rows, checking the database state at each
intermediate step so a silent overwrite would be caught even if the dialog
handling looked right.

**P6 — client-picker cache.** `clientPickerCache` (app.js ~9676) holds the
case modal's `#case-client-select` option list for the session;
`invalidateClientPicker()` drops it and is called from every client-INSERT
path (`openClient`'s own Save, the case modal's inline "+ New client…" flow,
the Revolution importer). A case already open on a client absent from the
cache self-heals with one refetch (`if (id && c.client_id && !clients.some
(...)) clients = await fetchClientPicker()`), for a path that forgot to
invalidate or a race — this affects only an EXISTING case being reopened, not
a brand-new one. `tests/r18.js` §G drives the real UI (not a direct DB
insert) — clicks "+ New client…", saves, then opens a brand-new case in the
SAME session with no reload — and confirms the client is in the select.

**P7 — `REPORTS_ROW_CAP`** raised 5000 → 20000 (app.js ~18242): at current
scale `stage_changed` case_events alone already exceed 5000, so the old cap
was silently truncating Reports/MI reads. `tests/r18.js` §A reads the live
constant directly (`page.evaluate(() => REPORTS_ROW_CAP)`, the same top-level-
lexical-scope trick `tests/r17.js` already uses for `localDateStr()`) —
checked FIRST in the file, before anything could call the test hook
`window.__setReportsRowCap(n)` and mutate it away.

**Server-side note (not testable in this harness, carried here for the
record):** the CTO spec's index recommendations for the newly-hot `cases`
(`assigned_to`, `stage`), `case_notes`/`case_events` (`case_id, created_at`)
columns are a production-database concern with no mock-Supabase equivalent —
`mock-supabase.js` has no query planner to regress, so there is nothing for
a harness test to assert here; noted so a future agent doesn't go looking
for a test that was never going to exist.

**Why the pre-existing battery needed zero edits for R18 or R19.** Grepped
every test file for the touched symbols/selectors before writing anything
new — `BOARD_COL_CAP`/`.board-show-more`/`boardExpandedStages`,
`CLIENT_LIST_CAP`/`.client-list-cap-note`, `debounce`, `openedClientUpdatedAt`
/`refreshOpenedClientStamp`, `UNACTIONED_DAYS`/the radar's old 7-day activity
read, `clientPickerCache`/`invalidateClientPicker`, `REPORTS_ROW_CAP`, and
every R19 MI id/selector — and nothing in the pre-R18 battery asserted the
OLD (uncapped / undebounced / unguarded / 7-day-only) shape of any of them,
nor does any earlier suite reach `#report-mi-section` or its chips (R19 is
new, additively-gated content an adviser never sees and the jump nav only
draws for owner/admin). Ran the WHOLE battery (smoke + r5_batch1..9 + r64 +
r8_touch + r8_rev + r9_adv + r9_docs + r9_embed + r11_ux + r12a + r12b + r13
+ r14 + r15 + r16 + r17) after building both rounds: every suite passed
UNCHANGED, confirming no shared selector or count drifted.

R17 notes: proactive workflow (three features) + six papercut fixes, frontend
+ tests only, no new DB columns — every task write in this round uses the
existing `case_tasks` table.

**§1 Stage playbooks.** `CASE_STAGE_PLAYBOOK` (app.js) maps each stage to an
array of `{title, dueOffsetDays, notKinds?, onlyKinds?}` suggested tasks —
enquiry(2) / fact_find(3) / decision_in_principle(2) / application(4,
one BTL-only) / offer(3, one non-PT) / exchange(2) / completed(3);
not_proceeding has no entry on purpose. `caseStageChecklistHtml(c, tasks)`
renders it as a "Stage checklist" panel for the case's CURRENT stage only —
`#case-stage-checklist` wraps `#stage-checklist-items`, each row either a
`.playbook-add` button (`aria-label="Add task: <title>"`) or, once an OPEN
(`done_at` null) `case_tasks` row with a matching title exists, a disabled
`.playbook-done` "✓ added" marker — the map returns `""` (no panel at all)
when the stage has no entry, which is how not_proceeding stays clean.
`window.playbookAdd(caseId, stage, kind, idx)` RE-READS the case's open tasks
at click time before inserting, so a double-click (or a second tab) can never
write a duplicate — it just repaints to the ✓ state. `#playbook-add-all` /
`window.playbookAddAll` inserts every not-yet-open step in ONE call and only
renders while at least one step is outstanding. Kind-gating: "Instruct
valuation" and "Confirm solicitor instructed" carry `notKinds:
["product_transfer"]`; "Confirm ICR / rental income" (application stage)
carries `onlyKinds: ["buy_to_let"]` — verified live (not just by reading the
code) by opening a fresh buy_to_let application case and a fresh
product_transfer application/offer case through the mock and reading the
rendered checklist for both.

**§2 Unactioned-cases radar.** `#unactioned-panel` / `#unactioned-list` on the
dashboard, `loadUnactioned()` (app.js). Predicate: stage NOT IN
(completed, not_proceeding) AND zero OPEN `case_tasks` AND no `case_notes` /
`case_events` row in the last `UNACTIONED_DAYS` (7) days. Adviser-scoped
exactly like the rest of Today: `mine = !!(ME && ME.id) && !isAdminOrOwner()`
— an adviser sees only cases whose `assigned_to` is them, owner/admin see the
whole firm. The panel is a `dash-drawer` that starts `class="collapsed"`;
`autoDrawer("unactioned", quiet.length > 0)` auto-opens it whenever there is
something to show (same pattern as the Watchtower and Leads drawers) —
content is always in the DOM and readable via `$eval` regardless of the
collapsed state, only a real click needs the drawer opened first.
**MOCK BEHAVIOUR THAT MATTERS FOR TESTING THIS**: every `cases` insert
auto-logs a `case_created` `case_events` row stamped "now"
(`mock-supabase.js`'s `_runInsert`: `if (table === "cases") caseEvent(row.id,
"case_created", …)`), so a case fresh out of `mkClientCase` is NEVER quiet on
its own — it always has activity inside the 7-day window. `tests/r17.js`'s
`mkQuietCase()` helper creates the case and then deletes its `case_events` (and
`case_notes`, belt-and-braces) to reach the same end-state a real case reaches
only once its creation-day activity has aged out — this is a TEST-SETUP
technique, not a mock or app change. No mock table/column gaps were found —
`case_tasks`, `case_notes` and `case_events` already supported everything the
radar reads and the playbook/dedupe writes (a generic `.not(col, op, val)`
filter already existed in the query builder for the `stage NOT IN (...)`
read).

**§3 Task snooze.** `taskSnoozeControlsHtml(taskId, ctx)` renders
`#snooze-1d-<ctx>-<taskId>` / `-3d-` / `-1wk-` (buttons, each with its own
`aria-label`) and `#snooze-pick-<ctx>-<taskId>` (a labelled date input),
`ctx` is `"tasks"` (Tasks-due panel) or `"brief"` (My Day) — the same task can
carry both simultaneously since it can appear on both lists.
`window.snoozeTask(id, days)` moves `due_date` FORWARD by `days` from
`max(today, current due_date)` — an overdue or undated task snoozes from
today, a task already due in the future snoozes from its OWN due date, so
+1d on a task due in 5 days lands on +6, never pulls it earlier.
`window.snoozeTaskTo(id, value)` sets an exact date outright. Both call
`snoozeRepaintAll()` (`loadTasks(); loadBriefing();`), repainting both lists
regardless of which one the click came from. **TEST-HARNESS NOTE**: `#tasks-panel`
is a `dash-drawer` that starts `class="collapsed"` and — unlike Watchtower/
Leads/the radar — has NO `autoDrawer()` call, so it never auto-opens; a real
click on a snooze button needs the drawer opened first
(`tests/r17.js`'s `openDrawer()`, same pattern `tests/r12b.js` already uses).
My Day (`#briefing-panel`) is a plain panel, not a drawer, always visible.

**§4-9 Papercut fixes**, each confirmed at the line the CTO spec named:
1. GI badge (Protection page, ~8888) — `caseGiApplies(r.case_kind)`
   (`GI_KINDS` = purchase/first_time_buyer/buy_to_let/remortgage) replaces the
   old `["purchase","first_time_buyer"].includes(...)`. **No existing suite
   needed updating** — grepped every test file for `gi_status`/`GI_BADGE`/
   `loadProtectionPage` assertions and none asserted the old (buggy)
   behaviour for a BTL/remortgage case; `tests/r17.js` §E is the first
   coverage of this path, on fresh cases.
2. Singular "1 day ago" — both sites (~5478 dashboard rate chip, ~19190
   Reports rate-end recovery) already carry the `=== 1 ? "day" : "days"`
   branch.
3. `fmtM`/`fmtM2` (~399-401) — both now read
   `n == null || n === "" || isNaN(Number(n)) ? "—" : …`; `fmtM(0)` still
   formats as a real currency figure (0 is a valid number, not "missing").
4. `admin/index.html` — `aria-label` confirmed present on `#board-search`,
   `#board-adviser`, `#prot-filter`, `#client-search`, `#report-month`.
5. Tour — `tourRender()` focuses `#tour-next` after rendering (~4140).
6. `.more-actions-menu` (~7633) no longer carries `role="menu"`.

**Why no existing suite needed a fixture/assertion edit.** Grepped every test
file for the six fixed symbols/behaviours (GI badge, "1 day"/"day ago",
`fmtM`/`fmtM2`, the five aria-label ids, `#tour-next`, `role="menu"`) —
nothing in the pre-R17 battery asserted the OLD buggy shape of any of them,
so nothing needed correcting. **Ran the WHOLE battery** (smoke +
r5_batch1..9 + r64 + r8_touch + r8_rev + r9_adv + r9_docs + r9_embed + r11_ux
+ r12a + r12b + r13 + r14 + r15 + r16) after the R17 build. Two `r12b.js`
checks were failing on a date/wall-clock artifact (the session had rolled past
UTC midnight); Fable made them DETERMINISTIC in R17 rather than leave the
battery amber (a trustworthy battery is the loop's safety net):
  - **B1** constructed an "earlier today" appointment as `Date.now() - 3h`,
    which lands on the PREVIOUS calendar day when the run is within ~3h of
    local midnight. Fixed: clamp the timestamp to no earlier than the start of
    today, so it is always same-day (`tests/r12b.js` ~529).
  - **B5** booked its 4th appointment on `today + 12`, which collided with the
    even-day appointment seed (`mock-supabase.js:2001` seeds days 2..28) whenever
    `today+12` was even. Fixed: pick an ODD day-of-month (clamped ≤27) in the
    current month, which the seed never touches (`tests/r12b.js` ~716).
  RULE for future date-sensitive fixtures: never key a fixture date off raw
  `Date.now()` near a day boundary, and never reuse the even-day appt-seed days
  (2..28) — choose odd days in the current month.

R16 notes: BTL rental + ICR affordability, and a submit-to-lender tracker.
Six new plain nullable `cases` columns, mirrored into the mock with NO
migration toggle — same precedent as R14b's `mortgage_account_number`: they
just exist on every row (null until written), defaulted in both `mkCase()`
and `applyInsertDefaults()`, so `btlIcrSupported()`/`lenderTrackSupported()`'s
`hasOwnProperty` probe always sees them and the block/tracker always render in
this harness. The BTL trio — `monthly_rent`, `icr_stress_rate` (defaults to
5.5 when null/0/NaN), `icr_required_pct` (defaults to 145) — feeds ONE
canonical helper, `btlIcr(c)` in app.js: `icrPct = round(annualRent /
stressInterest * 100)` (integer, null with no loan), `pass = icrPct >=
required`, `yieldPct = round(annualRent / propertyValue * 1000) / 10` (1dp).
The chip (`#btl-icr-chip`, echoed at `#cs-btl-icr` in the case header) is red
on fail, green on pass, grey ("ICR — add loan amount") when there is rent but
no loan, and renders nothing at all when there is no rent — the block itself
(`#case-btl-block`) is kind-gated to `case_kind === 'buy_to_let'` and re-gates
LIVE on the Type `<select>` via `kindSel.onchange`, no reopen needed; the chip
recomputes live too, on a form-level `input` listener, independent of Save.
The tracker trio — `lender_reference`, `application_status`
(submitted/underwriting/valuation/offer_issued/null), `application_status_at`
— drives a header chip (`#cs-lender-status`) and a board-card badge
(`lenderStatusBadgeHtml`), both gated to `LENDER_TRACK_STAGES`
(decision_in_principle/application/offer/exchange — the same R15 relevance
window), and a chase nudge (`#cs-lender-chase`,
`⏰ In {Status} {N} days — chase the lender`) that fires only for
submitted/underwriting/valuation whose `application_status_at` (falling back
to `submitted_at`) is `>= LENDER_CHASE_DAYS` (10) days old — never for
offer_issued or a null status, however old. **The board's `📤 sub {date}`
badge was NOT deleted** — `lenderStatusBadgeHtml` falls back to that exact
markup whenever `application_status` is null (or the stage is outside the
tracker window), so it only supersedes the old badge on a case that actually
has a tracked status; `tests/r16.js` §F asserts both shapes on two fresh
cases. On Save: `application_status_at` is (re)stamped only when
`application_status` actually CHANGES on that save (an unrelated edit to a
case that already has a status/stamp leaves the stamp untouched — the chase
clock does not reset on every edit); a `submitted_at` set for the FIRST time
(the case had none before) with the status left blank defaults
`application_status` to `'submitted'` and stamps it too; a case that already
carried a `submitted_at` before this round does NOT get a status invented for
it retroactively. Grepped app.js to confirm no existing test asserted the old
board badge text/emoji before touching anything — **none did**, so the whole
pre-existing battery (smoke + every suite through r15) needed ZERO edits; only
`admin/mock-supabase.js` (the six columns, `mkCase()`, `applyInsertDefaults()`,
and a light fixture pass on four already-existing cases — Gareth Pollard's
application/offer-stage BTL cases for a live ICR fail/pass example, Harold
Mainwaring's exchange case and the Fairweathers' BTL offer case for a
chaseable/not-chaseable lender-tracker example — chosen to avoid Melanie
Underhill's `ca061`, which R13's own fixture pass already uses for the
`app_not_submitted` watchtower rule) and the new `tests/r16.js` changed.
`tests/r16.js` mints every one of its own exact-scenario cases fresh via
`mkClientCase`, on ONE shared page for the whole file, exactly like
`tests/r15.js` — and needed the same `.case-details` collapsed-by-default fix
r13.js already carries (`<details class="case-details" ${id ? "" : "open"}>`
starts CLOSED on an existing case, which hides every field inside it —
including Type, the BTL block and the lender-tracker fields — from
Playwright's actionability checks even though `$eval` can still read their
text; `openCase()` now force-opens it after every call). Not tested (no
harness path exists for it, same as `mortgage_account_number`): the
"database without the migration" degrade branch — neither R16 column trio was
wired into `MIGRATION_COLUMNS`, on purpose, matching the R14b precedent.

R15 notes: the case modal's action bar is now stage/kind-reactive.
`CASE_ACTION_RULES` (app.js) maps each of the eight ORIGINAL action ids —
act-factfind, act-appt, act-offer, act-fee, act-paid, act-review,
act-reminder, act-evidence — to the stages where it belongs in the PRIMARY
row; everywhere else it renders into `#case-more-actions`, an overflow menu
that starts `class="hidden"` and is opened by `#case-more-actions-toggle`
(click flips the class, nothing more). **Every id keeps its handler and stays
in the DOM at every stage** — gating only decides which row paints it, never
whether it exists — so `page.click("#act-XXX")` on a non-primary action now
needs the toggle opened first. One brand-NEW id, `#act-record-reason`, is
different: it exists in the DOM ONLY at `not_proceeding` (primary/hero
there), everywhere else it is genuinely absent, not just overflowed —
`caseActionBarHtml`'s `onlyStage` guard. `act-offer`/`act-view-offer` also
carry a kind override (`notKinds: ["product_transfer"]`) that drops them to
overflow even at a stage (offer/exchange/completed) where they would
otherwise be primary. Sections: the security card (`#case-sec-wrap`) and
Files (`#case-files`) are wrapped and hidden via `class="hidden"` at
enquiry/fact_find, shown DIP→terminal (`CASE_SECTION_RULES`); Documents
renders as a plain `<div>` up to Exchange and collapses into a `<details>` at
completed/not_proceeding (`#case-docs-body` exists identically in both).
Type reactivity (`c.case_kind`): a product_transfer case hides
`#case-solicitor-field`, drops the "Solicitor" option from the waiting-on
`<select>`, hides `#case-exchange-field` even at a stage that would normally
show it, and `nextStageFor()` skips `exchange` in the Advance stepper (offer
→ completed directly) — the manual stage `<select>` is untouched, this only
narrows the one-click hero button. `GI_KINDS` (buildings-insurance field)
widened to purchase/first_time_buyer/buy_to_let/remortgage, never
product_transfer. Wording: the Documents and History section intros were CUT
outright (bare `<h3>` + a `title=` tooltip on a `?` span, no `<p>` left) —
Files, by contrast, kept a shortened one-line `<p>`, so "no intro paragraph"
is NOT true of every section, only Documents/History.

Existing suites fixed for the overflow relocation (all via the same
`clickAction(page, id)` helper — checks visibility, opens the toggle first if
needed, then clicks): `tests/r5_batch1.js` (#act-reminder), `r5_batch2.js`
(#act-reminder, #act-paid ×2), `r9_adv.js` (read `#case-referrer-field`'s
`title` attr instead of the now-removed `#case-referrer-hint` element — the
hint moved to a tooltip, not overflow), `r12a.js` (#act-factfind ×2),
`r13.js` (#act-review ×2, #act-evidence ×3 via a sibling `ensureActionOpen`
that opens the menu without also clicking, for call sites already wrapped in
their own `Promise.all([waitForEvent, click])`), `r12b.js` (#act-appt).
`tests/r5_batch3/4/5/6/7/8/9.js`, `r8_touch.js`, `r8_rev.js`, `r9_docs.js`,
`r9_embed.js`, `r11_ux.js`, `r64.js` needed no change — none of them click an
action id that R15 moved for the stage/kind their fixture case happens to be
at. No mock-fixture gap: R15 reads only `stage`/`case_kind`, both already
represented at every value the fixture book needs (product_transfer cases
exist at enquiry/application/completed already); `tests/r15.js` creates every
stage/kind combination it needs fresh via `mkClientCase`, including the one
combination (product_transfer AT the offer stage) nothing else in the
harness had exercised, so no fixture edit was required either. One process
note for anyone extending this suite: `mock-supabase.js`'s whole in-memory
DB is rebuilt by the IIFE that runs when `mock.html` loads, so it is
PER-PAGE — a case id minted on one `page` is meaningless to a different
`newPage()` instance. r15.js therefore runs its entire battery on one shared
page for the whole file, not a fresh page per section like most suites here.

R14 notes: `vault_entries` (company password safe) added — RLS staff read (gated by
visible_to text[]: null/empty = all staff), staff insert/update, OWNER/ADMIN delete
only; a dedicated audit path masks every secret field VALUE to "(hidden)" while
keeping non-secret fields + labels. Mock fixtures are DELIBERATELY FAKE (test-pass-N,
bluecar) — never seed real credentials. Production holds 203 REAL entries imported
from Passwords MASTER.xlsx (not in the mock, not in the repo). vault_entries is
EXCLUDED from EXPORT_TABLES (the firm export) on purpose — never add it. The case
modal gained a "Client — security check" strip (securityCardHtml) at the top: name,
DOB, home address, property, loan, lender, product, rate, LTV — real columns only,
each copyable. R14 follow-up: the card now starts COLLAPSED by default
(`#case-sec-card.sec-collapsed`, `#sec-toggle` expands, `.sec-who` shows the name
while collapsed, `#sec-grid` holds the expanded grid) and gained a
`cases.mortgage_account_number` row (nullable text, editable via `#case-mortgage-acct`,
mirrored in the mock). Mock `sameValue()` fix: array/object-valued
columns now diff by JSON.stringify, not String() — needed so vault `fields` edits
actually write + audit.

(Several suites derive check counts from fixture data — r11_ux now reports 123,
r8_touch 151, r8_rev 176 after the R13 fixture/mirror changes. The table above
reflects what the suites actually print today.)

R13 notes: the mock's run_watchtower now mirrors production's TEN rules
(offer_stale, app_not_submitted, exchange_no_chase, lead_slow, email_unanswered,
fee_aging, workload, retention_gap, fee_aging_60, protection_quote_stale) plus
the auto-resolve sweep — the old 7-rule stub had drifted and produced a false
"offer expiry unwatched" panel finding. THE STORAGE BUCKET IS **client-docs**
(production has web/offers/client-docs; "case-documents" never existed — an
R12a mock invention, since hotfixed in app.js). storage_path values carry the
"client-docs/" prefix, exactly as the deployed doc-upload writes them.
suppress_automation is enforced in every mock queueing path, mirroring the
r13_m2/m3 production migrations. process-emails stub stamps last_cron_run_at on
full runs only (v13 mirror). New tables staff_absences + case_files carry the
production RLS in writePolicy. Fixture flags: cl012 vulnerable+suppressed,
cl021 suppressed; p3 Luke absent today; last_cron_run_at seeded stale (-3d).

R12b notes: leads default to the lightest-loaded ADVISING staff member (never the
admin) — r5_batch1's R5-5 block asserts the rule, not a name. Advisers see no
fee-chase My Day rows while bank details are absent (r5_batch3 R5-28 updated).
Doc chasing covers every live stage (r9_docs:569 copy check updated; the
`checklistCases` lock is now `>= 4` protecting the four named chase-state
fixtures, and a DIP-stage checklist case exists). Three midnight-London flakes
(r5_batch1 R5-13, r5_batch2 R5-12, r9_docs feedback-tomorrow) were fixed at the
source with Europe/London date derivations — never widen tolerances for these.
The mock mirrors r12b prod migrations: cases call-pack columns
(current_balance/reversion_rate/monthly_payment/erc_amount),
profiles.tour_seen_at + mark_tour_seen() RPC, appointments.outcome, widened
queue_comms_extras. The first-run tour fires only for a profile with null
tour_seen_at (fixture: p3 Luke); tests can suppress it via window.__NEX_SKIP_TOUR.

R12a notes: the mock's process-emails stub mirrors the DEPLOYED v12, which added
the `factfind` email type (per-row fact_finds resolution, site_url-required
failure path, status advance to 'sent' on real send only). The `case-documents`
storage bucket is now exercised (signed URLs, same semantics as `offers`).
`tests/r12a.js` regression-locks the 12 broker-panel defects (D1–D12).

R11 notes: the three conveyancer-average literal anchors in `tests/r9_docs.js`
used to flake with the time of day the battery ran — the cause was fixture
inconsistency (date-only `submitted_at` paired with load-time `completed_at`,
and two "calendar months ago" derivations), fixed in the fixtures via
`shiftNoon()` + fixed day offsets, NOT by widening tolerance. The mock `leads`
table now carries `discard_reason` and `first_contact_at` to mirror the r7/r11
production migrations — the Lead response panel's real path renders in the
harness now; keep new prod columns mirrored here or `hasOwnProperty`-style
feature detection in app.js will silently take the degraded branch in tests.

`tests/r9_docs.js` is the only file in the battery that drives pages OUTSIDE
`/admin`: the two client-facing pages `/docs` and `/feedback`. It loads them
with `admin/mock-supabase.js` injected via `page.addInitScript` (which runs
before the page's own script, so `window.fetch` is already stubbed) and sets
`window.__NEX_FN_BASE` to the mock's function host. Both pages read that
variable and otherwise have no idea they are being tested — do not add
test-only branches to them.

Its `newPublicPage(..., {record:true})` wraps the mock's `window.fetch` a
second time and records what the PAGE built — method, headers, whether the body
was a `FormData`, and each part. That exists because the mock stub being happy
with a request proves nothing about the deployed function: the first version of
`docs.html` posted JSON, passed a lenient stub, and would have 400'd for every
real client. `doc-upload`'s stub now mirrors the deployed v1 contract strictly
(multipart only, `token` in the body, `item_id` not the item name, extension-
authoritative typing plus a magic-byte check, a honeypot that answers a bare
`{ok:true}`, and status-code semantics), so **keep the stub strict** — loosening
it to make a test pass is how a page ships broken.

**A stub can also be too LAX, and that is the harder bug to see.** The round-9
verification pass found `nps-capture`'s stub resolving a submission by `case_id`
first and only falling back to the token, with no check that the two agreed —
so a forged POST carrying somebody else's case id and no token at all "worked"
in the harness. The deployed function has always had
`if (!kase || !kase.nps_token || kase.nps_token !== token) return 404` ahead of
every write, so production was never open to it; the mock was simply wrong, and
a mock that is more permissive than the thing it mirrors makes a page look safe
on a property nothing is actually testing. The stub now carries the identical
unconditional guard, the score is write-once (`effective = stored ?? request`),
and `tests/r9_docs.js` § **R9-8b** asserts the whole forged-path matrix — every
refusal checked for zero writes as well as for its status code. Two consequences
for anyone writing tests here:

- **A feedback link has to be MINTED on the case** (`cases.nps_token`) before it
  will do anything. No fixture seeds one, so an invented token is a 404. The
  R9-8 block mints its own after page load; copy that, do not relax the guard.
- **A stored score outranks the one in the URL.** Clear `nps_score` on the case
  first if the band under test is meant to come from the request.

**The embed resolver is strict, and that is deliberate.** Round 9's m11
migration gave `cases` and `clients` TWO foreign keys
(`cases_client_id_fkey` and `cases_referrer_client_id_fkey`), so real PostgREST
refuses every unhinted embed between them — in both directions, at every
nesting depth — with HTTP 300 / `PGRST201`. The mock's resolver used to take the
first FK column it found, which is why 1,528 checks watched the deployed
Pipeline 300 without noticing. `relationCandidates()` / `resolveRelation()` in
`mock-supabase.js` now enumerate EVERY relationship between a pair, return the
exact PostgREST error when more than one matches with no hint, and honour the
`!column_name` and `!constraint_name` hints (plus `!inner`). `FK_COLUMNS` is the
relationship map: a target lists every FK column that reaches it. Two rules
follow:

- **Write app and test queries in the hinted form** — `clients!client_id(...)`,
  `cases!client_id(...)`, `clients!referrer_client_id(...)`. An unhinted
  cases↔clients embed is now a failing query here, exactly as in production.
- **Do not loosen the resolver to make a query pass.** The permissive version is
  the bug. If a new pair becomes ambiguous, add its columns to `FK_COLUMNS` and
  hint the call sites.

Every run should end 0 failures. Playwright's chromium browser is preinstalled
in this environment — no `npx playwright install` needed.

## Test hooks

Exposed on `window` by `admin/mock-supabase.js` (and one by `app.js`) for the
test scripts to reach into the mock without going through the UI:

- `window.__mock.setMigrations({m2: false, ...})` — **R90 · A: the migration layer is
  retired.** The app no longer feature-detects any M1–M13 column, table or RPC (every one
  is live in production — verified against `db/columns.json` and
  `db/_live_functions_snapshot.sql`), so flags **m1–m13 are INERT**: the hook (and the
  pre-load seed `window.__mockMigrations`) accepts them and changes nothing. Only **m14**
  (`get_team_mfa`) and **m15** (`session_ok`) stay LIVE — their functions ship in
  `db/r86/*.sql`, newer than the Sep-8 snapshot, so the app keeps those 42883 fallbacks.
  The hook **still busts the session Book as a delete (R85)** — suites keep calling it for
  that. To reach an app fallback that remains (a refused/failed RPC or read), shim
  `window.db.rpc` / `window.db.from` in-page (r82_mock §C, r85_book E10, r78_fast §E).
  openCase's eleven `*Supported()` probes went with R90 · D1 (and with them the fenced
  "R90 · A openCase compatibility block") — no probe name is left in admin/*.js.
- `window.__mock.lastEmailRun()` — what the last `process-emails` invocation
  actually sent, including the composed per-adviser sign-off text for every
  message.
- `window.__mock.setDocUploadRateCap(n)` / `resetDocUploadRate()` /
  `failDocStorageOnce()` — the deployed `doc-upload` returns 429 on a per-link
  rate cap and 500 when storage fails. Both are real rules with no other way
  in (the cap needs twenty-one uploads to reach; the failure needs storage to
  fall over), so these shrink/arm them rather than the handler softening them —
  what the tests exercise is the same code path a real client hits.
- `window.__mock.expireSnooze(alertId)` — fast-forwards a watch_alerts row's
  `snoozed_until` into the past so snooze-expiry behaviour can be tested
  without waiting.
- `window.__mock.queueAutomatedEmails()` / `queueCommsExtras()` — run the
  production queueing RPCs directly, without sending.
- `window.__mock.readTableAs(personaKey, table)` — read a table as if logged
  in as a different persona, for RLS-style visibility checks, without
  disturbing the actual current session.
- `window.__mockDb` — the mock's live supabase client handle (same object
  `app.js` uses); tests call `.from(...)`, `.rpc(...)` etc. directly on it to
  read ground truth out of the fixture DB.
- `window.__setReportsRowCap(n)` — defined in `admin/reports-money.js` since
  R81 (in `admin/app.js` before that; not the mock), lets a test shrink the
  reports row cap (default 5000) to prove the "showing first N — truncated"
  notice actually appears without needing 5000 rows of fixtures. The rest of
  the sandbox hook block (`__setOwnerRowCap`, `__bustBoardCache`,
  `__bustProtCache`, `__reloadSettings`, `__r74RateBookCounts`,
  `__r74AllRepChips`) moved with it — same behaviour, new file.
- `window.__bustBookCache(kind)` / `__bookStats()` / `__setBookStaleMs(n)` /
  `__bookPeek()` — R85's session-book seams (reports-money.js, same block);
  `window.__mock.failNextSelect(table[, {message, code}])` — the next select on
  that table fails once (R85 · A4). See the R85 · A notes.
- `window.__mockMfa` / `__mockStale` / `__mockSettingsPatch` (pre-load seeds),
  `window.__mock.setMfa(persona, state)` / `mfaState(persona)` /
  `setStaleFactors(persona, bool)` / `mfaCode` — R86's per-persona MFA state
  (factors + aal). See the R86 notes.

## Standing rules

- **Compute test expectations from fixtures at runtime, never hardcode
  date-relative values.** The mock's fixture dates are generated relative to
  "now" at load time (`shift(-N)` etc.), so a hardcoded date or day-count in a
  test will quietly go stale. Read the real state back out via
  `window.__mockDb.from(...)` / `window.__mock.counts()` inside `page.evaluate`
  and assert against *that*, the same way the existing batches do.
- **Never commit fixtures with real client data.** Everything in
  `admin/mock-supabase.js` is synthetic (deterministic PRNG seed), and it must
  stay that way — no real NexMoney client names, emails, phone numbers or
  addresses, ever.
- **The build tag is bumped in ALL EIGHT places (boot.js + the seven scripts; R93 added site.js; R95 · C moved
  NX_BUILD_TAG out of index.html into boot.js, so index.html carries NO tag and no inline script), every round that edits any of
  them (R81 · A3; seven since R90 · F — was four).** boot.js
  (`window.NX_BUILD_TAG`), core.js (`window.__nxTag_core`), reports-money.js
  (`window.__nxTag_reportsmoney`), diary.js (`window.__nxTag_diary`), import.js
  (`window.__nxTag_import`), vault.js (`window.__nxTag_vault`), site.js (`window.__nxTag_site`), app.js
  (`window.__nxTag_app`) must carry the SAME literal — it is the deploy
  handshake that catches a mixed-deploy cache (nxCheckBuildTags compares all
  eight). `tests/r81_platform.js` §C and `tests/r90_carve.js` §A fail the
  battery on a partial bump, so this is a delivery-checklist item: edit any of
  those files ⇒ bump the tag in all eight.
- **A column the mock does not know is a 42703 (R81 · B).** `admin/mock-supabase.js` runs
  STRICT COLUMN MODE by default: every select/filter/order/payload/rpc-arg column name is
  checked against the per-table registry and an unknown one THROWS
  (`MOCK STRICT: unknown column '<t>.<c>'`) instead of silently passing as prod's 42703 would
  not. So: adding a real prod column means registering it (a fixture row key, or
  `STRICT_EXTRA_COLUMNS` for tables no fixture carries) IN THE SAME ROUND, and a strict throw
  in a battery log is a REAL ghost-column bug in the caller — fix the caller or fix the
  registry, never reach for an allowlist. `window.__mockStrict = false` disables it wholesale
  and exists only for a deliberate one-probe exception that flips it straight back.
- **Every RPC guard carries `public.session_ok()` (R86).** A new SECURITY DEFINER
  function that checks the caller's role must AND it with `public.session_ok()`, and its
  mock mirror must refuse through `isStaff()` / `isAdminOrOwner()` / `isOwner()` (which
  carry the mirror). A guard without it lets an owner/admin session that has not verified
  its authenticator read through the RPC door what RLS already refuses at the table.
- **Mock files are excluded from the live deploy.** Since R84 the served tree is
  `dist/`, written by `build.js`; its `SKIP_DIRS` / `SKIP_FILES` / `SKIP_EXT` lists
  are what keep `admin/mock.html`, `admin/mock-supabase.js`, `tests/`, `smoke.js`,
  docs and configs out (R94 · A/B). If you add a new harness file, add it there —
  `.vercelignore` is vestigial.

## Deploy — every change is a PR (R94)

Function names cited in the older round sections below (e.g. `buildJumpNav`, `protPhoneHtml`,
`autoDrawer`) describe code as it was then; R94 · B removed the dead ones. `git log -S<name>` finds the history.

**`origin/main` is the only durable store; nobody pushes main.** The sandbox is ephemeral, so a
green local run is pushed as a BRANCH straight away — but it reaches main only through a PR:
  1. Claude pushes `r<nn>-<slice>` (or `r<nn>-<name>`) through its GitHub route (the session's
     attached repo, push access) and opens a PR against main. Commits carry the round prefix.
  2. The ruleset on main requires the four `battery` shards (and `build-check`, which gates them)
     to pass on the PR; there is no bypass. A red shard in the 23:00–00:00 UTC hour: re-run first.
  3. Daniel reviews and merges. Claude never merges its own PR.
  4. Vercel builds main (`build.js` → `dist/`) and deploys production.
  5. Live-verify on the deployed host: every file `node build.js --hash` lists serves that SHA-256,
     the eight build tags agree (no tag-mismatch strip), and `window.__errorLog` is empty (0).
     SQL in `supabase/migrations/` IS applied to production by the merge (review it as live SQL);
     one-off scripts in `db/` are pasted by Daniel. Edge is separate: the CTO deploys it via MCP.
**RETIRED for code (do not use):** `device_commit_files` into Daniel's folder, GitHub web upload
through Chrome, `git` / `deploy.bat` (deleted R97) in Daniel's Windows tree. They skipped the battery and caused
the R52 stale-tree clobber. Daniel's folder is a reader's copy; refresh it with `git pull`.

**Repository layout.** Root: the public site (`*.html`, `style.css`, `enhance.js`, `assets/`),
`build.js`, `smoke.js`, `vercel.json`, `README.md`, this file and `GO-LIVE-RUNBOOK.md`.
`admin/` the back office (`boot.js` + seven classic scripts, `index.html` with nine script tags and none inline, `sw.js`, `mock*`); `tests/` the
battery; `db/` hand-applied SQL by round + `check-schema-drift.js`; `supabase/migrations/` the
exported migration record; `edge/` edge-function SOURCE, highest `-vN` per function only (older
versions are in git history); `docs/` audits and reference papers; `docs/rounds/` closed rounds'
contracts, slice reports and verifier notes (a round's own `R<nn>-*.md` sit at the root until it
merges, then move there). Nothing under `docs/`, `tests/`, `db/`, `edge/` or `supabase/` ships.

**R64-HF1 (2026-08-26) — chunked `.in()` reads.** PostgREST answers 400 when an `.in()` list
runs past ~500 UUIDs (the list is in the URL). Production hit it silently on the Retention feed
(725+ cases; v_alerts 1,000 rows): `loadPropContext` returned nothing, so property chips,
shared-property flags and R64's tel: links all vanished with no console error — invisible on the
69-case mock. `inChunks(ids, build)` (app.js, next to `telLink`) now wraps every feed-sized batch
read (loadPropContext ×2, loadStageEntries, retRowPhones, the four bulk verbs' case reads, the
successor read, the prot-quote read, the client-modal cases read) in 150-id slices run in parallel.
**RULE: any new `.in(col, ids)` whose list can be feed-sized MUST go through `inChunks`.**
`tests/r64_hf1.js` (12) pins the split, the error shape, loadPropContext at 469 ids, and the
Retention page's tel:/chips.

**R65 notes — pipeline triage (agent A, `tests/r65_pipeline.js`, 127).** Stage-entry prompt asks
"waiting on whom?" at Application/Offer/Exchange when `waiting_on` is empty (Offer shares one
dialog with the expiry question); `Waiting on` and `Completing` are sortable table columns (the
⏳ chip MOVED out of the Stage cell — `td.pipe-col-waiting`); starter view "Waiting on solicitor";
board columns sort by days-in-stage desc; the Current segment lands on the TABLE while no view
preference is stored; `#pipe-bulk-chase` (task `Chase solicitors for completion date`, idempotent)
and `#pipe-bulk-docs` (reviewed-batch document request, one named confirm); milestones `<details>`
open at application/offer/exchange; `#cs-sticky-actions` sticky against `#modal-backdrop`; below
700px the table renders `boardCardHtml()` cards with `#pipe-mobile-sort`. Old-suite patches
(commented `PATCHED R65`): r24 B16 split, r9_docs chip-location inverted, r43 starter counts
(4 + `_meta`), r5_batch6 S7 reads `.cs-name`. Harness midnight window: between 23:00 and 00:00
UTC in BST the mock's `TODAY` (UTC) and the app's `localDateStr()` (Europe/London) disagree — a
batch of due-date suites fails only in that hour; re-run after 00:00 UTC.

**R66 notes — client book + comms (`tests/r66_book.js` 45, `tests/r66_comms.js` 81).** Clients search
matches embedded cases' `lender` and `property_address` (outcode "BH6" works); `#client-portfolio`
strip on clients with ≥2 properties (current case per property via R60 ranking; SOLD excluded and
noted; LTV blanked when any counted property has no value; cover = rent×12 ÷ Σ(loan×stress 5.5%));
client modal timeline folded (`#client-timeline-fold`) from 3 cases; `.cprop-prev` summary reads
"N other live case(s)" / "N previous" / mixed. Email type `custom` ("Email (written by adviser)") via
`#act-write` → `queueCustomEmail` (row: case_id, client_id, email_type 'custom', to_email, subject,
body_html = escaped `<p>`/`<br>` paragraphs; process-emails **v17** wraps it, never re-escapes);
mock `EMAIL_TYPES_ENUM` mirror (unknown type → 22P02). `REFERRAL_META` + mock CHECK gain
`protection`/`gi`; `protection_status` `referred` (form, chips, bulk, bands, gap card, pipeline
RPC weight 10 in prod / 0.5 in mock scoring); Reports §6 "Referrals out" (`#report-referrals-panel`,
`REPORT_SECTIONS` six, `REPORT_LEDGERS` seven, `⭳ CSV`). Old-suite patches (commented R66):
r8_touch search ground truth, r12b C4 + r5_batch3 R5-53 open the timeline fold first, r42 §A1/A2/A5/C0
counts, r11_ux R11-C chip list. Prod: `referrals_kind_check` widened, `email_type` has 'custom',
`get_protection_pipeline` keeps 'referred'. `protection_referral_partner` is read for the protection
referral's default "referred to" but has NO Settings field yet.


**R82 · CTO notes — the mock's schema is CHECKED against production, not trusted.**
`db/columns.json` is a snapshot of production's real `information_schema` (the query that
makes it is `db/columns.sql`; `backup_*` tables are deliberately excluded — they are the
SB-IMPORT-1 safety net, due to be dropped, and are not part of the app's schema contract).
`node db/check-schema-drift.js` boots the mock, reads `window.__mock.columnRegistry()`, and
diffs the two in both directions. **Run it after every migration; refresh the snapshot when
production is the thing that changed.**

  WHY IT EXISTS, stated plainly: R81 gave the mock strict column mode, which makes the mock
  refuse column names the way prod's 42703 does — but strict mode only knows what its own
  hand-built registry says. A registry that is merely self-consistent will certify a
  falsehood, and R81's did: it concluded `sms_queue.body` did not exist and DELETED the
  column from `tests/r78_hands.js` (twice) as a ghost. **`sms_queue.body` is a real
  production column.** R82 restored it and corrected the comment.

  **THE LIVE BUG IT FOUND ON ITS FIRST RUN (24 disagreements): `clients.updated_at`.**
  Since R18, `app.js` has read it to baseline the client modal's stale-write guard
  (`refreshOpenedClientStamp`, app.js:19652) and filtered on it when saving
  (`.eq("updated_at", openedClientUpdatedAt)`, app.js:25084), mirroring the case guard. The
  column was never created — production answers `select updated_at from clients` with 42703,
  verified directly. **So that guard could never have worked, and 86 suites / ~7,900
  assertions were green over it, because the mock had the column and production did not.**
  This is the exact failure mode strict mode was built to prevent, and it took a source of
  truth outside the mock to see it. Migration `r82_clients_updated_at` adds the column, a
  backfill (1,161 rows, no nulls) and a `touch_client()` BEFORE UPDATE trigger mirroring
  `cases`/`touch_case`.

  **RULE: the three-way direction test.** in-prod-not-in-registry ⇒ the mock will throw
  MOCK STRICT on a legitimate column, and someone will "fix" working code (R81 did).
  in-registry-not-in-prod ⇒ the mock permits what prod 42703s, and the battery is green over
  a real bug (`clients.updated_at` was). **Before removing anything from the registry, grep
  app.js for it first** — that is how `clients.updated_at` was told apart from
  `proc_rates.created_at`, `settings.updated_at` and `v_alerts.assigned_to`, which were
  genuinely unused and were removed (prod's `settings` is `(key, value)` only; the mock's
  `v_alerts` view now emits production's real column list — `assigned_to` gone,
  `client_email`/`product_name`/`review_requested_at` added; nothing reads `assigned_to` off
  an alert row, app.js takes it from the widened cases read every v_alerts consumer is
  paired with).

  Two production tables are knowingly unmodelled and reported as INFO, not error:
  `assistant_actions` and `sync_state`. Adding a table to the mock later must not arrive with
  no schema behind it — r81_strict §A2 already pins that.

  ALSO THIS ROUND (CTO, server-side; none of it ships by push):
  · **`get_staff_activity()`** — new SECURITY DEFINER RPC, house staff guard, returns
    `[{id, has_signed_in, last_sign_in_at, invited_at}]`. The app could not see sign-ins at
    all before this (the adoption panel said so, honestly); agent A consumes it to stop
    routing enquiries to colleagues who have never logged in, agent B to make the adoption
    panel tell the truth. `authenticated` only — never `anon`.
  · **`process-emails` v20 deployed** (the financial-promotions gate — see R82 · A1).
    ⚠ **NUMBERING TRAP: the v20 SOURCE is deployed as function VERSION 21.** Version 20 was a
    bad deploy — a placeholder body — caught and replaced within minutes; nothing sent,
    `email_hold` was on throughout. `edge/process-emails-v20.ts` is the source of truth and
    matches what is live. Verify a deploy by reading the function back, always.
  · **Hardening:** `audit_vault_row()` and `get_protection_pipeline_total(text)` were
    executable by `anon`; both revoked (neither was a live hole — the first is a trigger
    function, the second carries the staff guard — but neither should be reachable unsigned).

**R82 · A notes — "put it right", agent A (`tests/r82_correct.js` 92).** A FIX round: five defects,
every one measured against the live production database by discovery panel #6. No new surfaces.
Every changed line carries an `// R82 · A<n>` tag.

  - **⚠ BUILD TAG — AGENT B MUST BUMP THE OTHER TWO.** This round edits `admin/index.html` and
    `admin/app.js`, and both are bumped to **`"r82"`**. `admin/core.js` (`__nxTag_core`) and
    `admin/reports-money.js` (`__nxTag_reportsmoney`) are **agent B's files and still say `"r81"`
    on branch `r82a`** — `tests/r81_platform.js` §C asserts all four SOURCE literals are equal and
    will fail the merged battery until B bumps them. It is not only a test: on a tree with a
    partial bump `nxCheckBuildTags()` fires on every load, reloads once and leaves the
    non-dismissable `#nx-tag-strip` up. (Both files were bumped LOCALLY to run this round's
    battery against a coherent tree, then reverted, so nothing outside A's named files is
    committed here — the battery figures below were all measured with all four tags at r82.)
  - **⚠ FOR AGENT B — REGISTER `get_staff_activity()` IN THE MOCK (A3).** It is LIVE in production
    now (the CTO shipped it; no migration needed from anyone). Contract, verbatim: **name
    `get_staff_activity`, NO arguments (so no `RPC_ARGS` entry beyond the empty list), guarded to
    signed-in staff, returns a JSON ARRAY with one entry per row of `profiles`:
    `{ id, has_signed_in (boolean), last_sign_in_at (timestamptz|null), invited_at
    (timestamptz|null) }`.** app.js consumes it DEFENSIVELY and that is pinned: a 42883, an RLS
    refusal, a transport failure or an unrecognised shape all set `STAFF_ACTIVITY_SUPPORTED=false`
    and the app then behaves EXACTLY as it did before R82 (r82_correct §D1 pins that against the
    mock as it stands today, with the RPC absent). `neverSignedIn(id)` is true ONLY where the RPC
    positively reported `has_signed_in:false` — never inferred, never guessed. §D2/§D3 exercise the
    live half through an in-page shim of that exact shape, so the suite is also the written record
    of it; once B registers the RPC those sections keep passing unchanged and §D1 will need the
    mock's own "function missing" toggle (or re-pointing) — that is B's call, flagged here rather
    than left to be discovered.
  - **A1 — THE COMPLIANCE GATE (gate it AND reword it — the owner's decision).**
    `settings.financial_promotions_approved` was read in exactly ONE enforcement point in the whole
    system: the server-side `queue_automated_emails` RPC, gating `referral_request` only. Both
    `protection_offer` queue paths — the case row's own Email button (`protQueueEmail`) and R80's
    bulk `bulkQueueProtIntro` — inserted straight into `email_queue` and immediately fired a scoped
    send, with no gate at all. `gi_exchange` has no insert site anywhere in the codebase. Production
    runs the switch OFF. Now: **`FIN_PROMO_TYPES = ["referral_request","protection_offer",
    "gi_exchange"]` + `finPromosApproved()` + `finPromoRefusal(what)`** (one sentence, two call
    sites) beside `emailHoldOn()`; both protection paths refuse BEFORE reading, asking or writing —
    the refusal names the switch and the exact path to it ("Settings › Rules that block work ›
    'Financial promotions approved'"), says a protection intro is a regulated financial promotion,
    and says nothing was queued and nothing was sent. Deliberately NOT a disabled button. **The two
    UI strings are reworded** (`#setting-note-financial_promotions_approved` and the `golive-promos`
    checklist row) to name the three enforcement points that exist and nothing else, to say what the
    switch does NOT touch, and to state out loud that no button in this app queues a GI email at all.
    **SERVER-SIDE BELT: `edge/process-emails-v20.ts`** — v19 verbatim plus three `v20:`-marked
    changes: the `FIN_PROMO_TYPES` list (deliberately NOT `MARKETING_TYPES`, which answers a
    different question — who may unsubscribe), a send-time refusal beside v19's opt-out gate that
    sets the row `status:'cancelled'` with error exactly
    `financial promotions not approved (settings.financial_promotions_approved)`, and
    `results.skipped_promos` counted alongside v19's `skipped_optout`. Fail-closed default
    (`?? "off"`), same as the hold's. **NOT DEPLOYED BY A — the CTO deploys edge functions.**
    **REPLICA RULE, discharged:** v20 changes NO wording a client sees — the refusal cancels the row
    *before* `compose()` is reached — so `previewComposeEmail` is untouched; r82_correct §A5h/§A5i
    prove it by diffing v19 against v20 (exactly ONE v19 line replaced, the `results` initialiser;
    no added line touches a template or a subject).
  - **A2 — THE BOARD-CACHE LIVELOCK, and the same shape on Protection.** `boardCache` is busted by
    THIS TAB'S writes only (no polling, no realtime, no `visibilitychange` anywhere in the app), so
    R76's stale-board guard toasted "…refreshing the board", called `loadPipeline()`, and repainted
    the identical cache: press again, same toast, for ever, F5 the only escape. **`reloadPipelineFresh()`
    / `reloadProtectionFresh()`** (bust, then load) are the fix and the idiom. **THE RULE: a path
    that refuses an action BECAUSE a fresh read disagreed with what is on screen must reload FRESH;
    a path that refuses for a reason unrelated to freshness (a cancelled confirm, an abandoned
    lost-reason capture) keeps the cheap cached repaint — nothing changed underneath it.** Applied
    to the stale-stage guard AND to its sibling, the protection-gate refusal just below it (decided
    on the fresh row's `protection_status`, so the cached chip can be a lie), and to the case form's
    concurrent-edit branch. **Protection got the guard it never had:** `PROT_OPEN_STATUSES` (the
    RPC's own predicate) + `protRowClosedOut(freshStatus, verb)` on `protLogCall` and
    `protQueueEmail` — a colleague recording `policy_taken`/`declined` used to leave the ranked list
    re-offering that client for the whole session; the verb now refuses, names where the case went,
    and re-reads. r82_correct §B presses the stale control TWICE and asserts convergence (the
    repainted card carries the true stage and the second press goes through); §C does the same on
    the call list. Both simulate the colleague with a FIXTURE write (`window.__mock.db.cases`) —
    **a write through `window.__mockDb` goes through the app's own db.from choke point and busts the
    caches, which is exactly what a colleague's write does not do.** New suites: use the fixture.
  - **A3 — ROUTING TO PEOPLE WHO HAVE NEVER LOGGED IN.** 1,575 of 2,017 cases, and 119 of the 130
    OPEN ones, sit on staff who have never signed in: `leastLoadedAdviser()` ranks by open cases +
    open tasks and a dormant desk scores perfectly on both, permanently. R13 · M-31 had already
    written the reasoning for the adjacent case ("SOMEBODY ON HOLIDAY IS NOT THE LIGHTEST DESK,
    THEY ARE AN EMPTY ONE"); this is that rule one step further down, and **the away rule's shape is
    copied exactly, waiver included**: `here → present` (away skipped, waived if that empties it),
    then `present → active` (never-signed-in skipped, waived if THAT empties it). Applied in
    `leastLoadedAdviser()` AND in `leadRoundRobinOrder()` (accept-all-leads states "same pool and
    the same away-rule" as a contract, so it inherits both). They stay in the dropdown and stay
    selectable, labelled **`" (never signed in)"`** — `neverSignedInSuffix`, rendered LAST beside
    `awaySuffix` so the `(me)` and `· lightest load` markers every older suite reads do not move —
    and `leadLoadTitle` says the exclusion (and its waiver) out loud. **BULK "ASSIGN TO ME" (the
    missing half):** `confirmBulkRetentionStart` now renders `#bulkret-tome` (+ `#bulkret-tome-label`,
    and `#bulkret-dormant` naming any dormant desk the batch would otherwise land on) whenever there
    is a real choice — I am on the team and at least one case would go elsewhere — exactly the rule
    `retentionToMeHtml` uses on the single row; the overlay resolves `{toMe}` (Cancel/Escape still
    falsy) and the runner passes `assignTo` into `startRetentionCase`, so case, call task and queued
    reminder read the ONE value. `assigned_to` joined the pre-flight read for it. The tally names it.
  - **A4 — SCOPE KEYS LEAK BETWEEN USERS.** `nx_board_adviser`, `nx_diary_staff` and
    `nx_clients_adviser` were stored UN-namespaced, against the rule app.js states about itself at
    the `lsGet`/`lsSet` block, and in all three resolvers a stored value OUTRANKS the signed-in
    user's role default — so on a shared browser Wayne's first-ever Pipeline, Diary and Clients
    pages all opened filtered to Daniel Potts. **`userKey(base)` → `` `${base}_${authUid}` ``**,
    applied INSIDE `staffFilterDefault` / `persistStaffFilter` / `clientAdviserResolve` and the two
    Clients writers, so the constants keep their names and meaning (the BASE key) and the uid is
    read at call time (it is only known after sign-in). **MIGRATION: NONE — an existing
    un-namespaced value is DROPPED, not moved** (`restoreUserPrefs` deletes all three at sign-in).
    Moving it would hand whichever colleague signs in first somebody else's answer, which is the
    defect wearing a migration; the cost of dropping is one re-pick of a filter, once, per person.
  - **A5 — CONFLICT RECOVERY THAT CANNOT SILENTLY CLOBBER.** The R18 `updated_at` guard fired
    correctly; what followed was the defect — "Save again to overwrite" replayed ~40 opened-at form
    fields, wiped the colleague's change, and toasted the bare words "Case saved", with neither
    party ever told which field it was. Now, on a conflict the row is RE-READ and diffed against the
    snapshot the modal opened on, over the columns the form would write:
    **`keep`** (they changed it, you did not) and **`clash`** (you both did). A **house overlay
    `#case-conflict-box`** (the native `confirm()` is gone — the R68 house rule, and a field-by-field
    before/after cannot be said in a confirm at all) names every one of them with values, in
    `#case-conflict-keep` / `#case-conflict-clash`, and offers `#case-conflict-reload` (discard mine)
    / `#case-conflict-keepmine` (keep editing). `caseConflictPlan` is armed BEFORE the dialog, so an
    Escape gets the protection too. **The retry then DROPS every `keep` column the operator still has
    not touched** (a field they have since typed into is a decision, not a stale replay, and is
    written), and the success toast names both halves — `· kept your colleague's N change(s) (…)`
    and `· OVERWROTE N field(s) your colleague changed (…)`. The plan is per case id, cleared on
    any `openCase` and on a successful save. A failed re-read leaves `keep` empty — the old
    replay-everything behaviour, which is the honest fallback when we could not find out what moved,
    and the overlay says so.
  Old-suite patches, all commented `PATCHED R82`, every one deliberate:
    · **r79_send §D5** and **r80_protect §C** — NEW PRECONDITION: both drive a `protection_offer`
      queue through, which A1 now refuses while `financial_promotions_approved` is off (the fixture
      default and production's state). Each sets the setting on and calls `__reloadSettings()` first,
      the same shape as R79's own hold-off + resend-key precondition. **RULE (extends R79's): a suite
      that drives a protection intro through to a queued row must approve financial promotions
      first.**
    · **r34.js** — `R34_KEYS` now clears the bare AND the per-persona forms of the three scope keys;
      C1e/C1f clear `nx_board_adviser_p2` / `nx_diary_staff_p2`; C3a2/C3c read `nx_board_adviser_p2`.
    · **r64_small.js** — same treatment for `NX_KEYS`; §B1b/§B3a/§B3c read `nx_clients_adviser_p2`.
      (§B4a/§B4d still pass unpatched, and now for a second reason: a bogus BARE key is dropped.)
    · **r5_batch9.js** — the Month/Day pre-seed writes `nx_diary_staff_p2`.
    · **r5_batch2.js §R5-3** — the case-form conflict is an overlay, not a native confirm: the block
      now reads `#case-conflict-box`, asserts it NAMES the colleague's field, asserts zero native
      dialogs, and presses `#case-conflict-keepmine`. Everything it existed to prove (typing
      preserved, nothing written by the refused save, Save again writes the operator's version) is
      unchanged and still asserted.
  BATTERY (measured on `r82a` with all four build tags at r82): smoke 152/0 plus **r82_correct 92/0** (133/0 after the A6-A9 addendum below)
  and 41 existing suites re-run green with ZERO further re-points — r5_batch1/2/3/6/7/8/9, r9_adv,
  r11_ux, r12b, r13, r18, r24, r34, r35, r40, r41, r42, r43, r57, r63_tasks, r64, r64_hf1,
  r64_retention, r64_small, r65_pipeline, r66_book, r66_comms, r68_admin, r69_polish, r69_today,
  r70_calls, r70_retention, r72_admin, r72_owner, r73_system, r73_visible, r74_forms, r74_numbers,
  r75_diary, r75_queues, r76_case, r76_intake, r77_owner, r78_fast, r79_locks, r79_send, r80_ledger,
  r80_protect, r81_platform, r81_strict. (`r75_diary` §C2, the known date-sensitive week-drag red,
  passed in this window.)
  DELIBERATELY NOT DONE, and why: (1) the v20 gate is **not mirrored in the mock's process-emails** —
  `admin/mock-supabase.js` is agent B's file this round; the client-side gate is what the suite can
  reach and it is pinned, and B can mirror the send-time cancel (`FIN_PROMO_TYPES`, status
  `cancelled`, `skipped_promos`) whenever it suits. (2) The `" (never signed in)"` label is added to
  the LEAD ROUTING select only, not to every `awaySuffix` call site (the task-assignee select, the
  handover pickers) — that is the surface the defect is about, and widening it is a wording change
  on controls this round has no measurement for. (3) `protCallTask` did NOT get the closed-out
  guard: it reads only `assigned_to`, and adding a column to its select to police a task somebody
  deliberately typed is not the same defect. (4) No polling / realtime / `visibilitychange` was
  added — the caches still only re-read on a bust, and A2 makes every refusal that PROVES staleness
  bust first; a live-sync design is a round of its own, not a fix.

**R82 · A ADDENDUM — four more fixes (A6-A9), same branch, `tests/r82_correct.js` now 133.**
Same fix-round rules; every changed line tagged `// R82 · A6`…`A9`. Build tags UNCHANGED at
`"r82"` — **agent B's core.js / reports-money.js bump is still outstanding** (see the ⚠ above).

  - **APPLIED FROM AGENT B (merge cleanliness).** B has registered `get_staff_activity` in the
    mock, so §D1 — which pins the RPC-ABSENT path — had to ask for the absence rather than assume
    it. B's measured fix, applied verbatim: §D's first `boot(browser, "p1")` now passes
    `() => { window.__mockMigrations = { m12: false }; }` as boot's existing third argument
    (an `addInitScript`), so the function is missing and answers 42883 — the production state the
    defensive path exists for. D1a/D1b/D1c are otherwise unchanged. §D2/§D3 shim `db.rpc` in-page
    and are unaffected either way.
  - **A6 — TODAY'S PROTECTION TAB IGNORED "MINE".** `loadProtection()` had no `assigned_to` filter
    and no scope control of any kind, while the Fees tab beside it has been gated since
    BACKEND-R4 §1 and the Rate & ERC drawer above it grew its own scope in R12b · W-16 for exactly
    this reason. Verified on production: signed in as Wayne, who carries nothing, EVERY panel on
    Today reads 0 except this one, which lists five strangers with "discuss protection" on each —
    and with 119 of the 130 open cases assigned to people who have never signed in (A3), that is
    what every new adviser sees on day one. It now follows **`briefingScope`, My Day's own Mine/All
    toggle**, rather than growing a fourth segment on one screen: the control is already there,
    already role-defaulted at sign-in (adviser ⇒ mine, Owner/Administrator ⇒ all — the R12b · W-7
    split). The filter is applied **server-side, before `.limit(12)`** (narrowing twelve firm-wide
    rows afterwards would hand an adviser two of their own and call it a list); `#protection-scope-note`
    says whose list it is, in the shape the Fees tab's own caption uses; `setBriefScope` repaints it.
  - **A7 — PHONE NUMBERS ON THE PROTECTION PAGE.** The firm's best revenue surface ("best 250 of
    1,516 opportunities (~£248,710 estimated commission on this page)") carried ZERO `tel:` and
    ZERO `sms:` across the table, the completed-book call list and the GI band, because
    `get_protection_pipeline` returns `has_email` and no phone — so ringing the top-ranked name
    cost a case modal: 30-45s and a broken rhythm on every call, 2-3 hours per 250-name pass.
    **`protRowPhones(rows)`** is `retRowPhones`' pattern verbatim (client-side lookup for rows the
    RPC did not carry), riding **wave 2's existing Promise.all** and cached with everything else —
    no migration, no new wave (r80_protect §B's ≤2 still passes), and search/filter/scope clicks
    still cost zero network. **`protPhoneHtml(phones, r, opts)`** is the one place the three
    protection surfaces turn a row into its affordance. Two additions to the ONE shared helper
    `phoneActionsHtml` (R70 · B4), both stated:
      · **`opts.smsOptOut`** — `clients.sms_opt_out` has been a real column and a field on the
        client form since the schema was written and NOTHING has ever read it. A pre-drafted text
        to somebody who asked not to be texted is the one thing a NEW texting affordance must not
        ship, so the 💬 half is replaced by the reason and the 📞 stays (a call is not a text).
        **NAMED FOLLOW-UP, deliberately not done here:** the three OLDER callers (Retention's rate
        rows, the Gone-quiet list, My Day / no-next-action) take their number from reads that do
        not carry the column, and widening those would change what those rows render for the two
        opted-out fixture clients — a behaviour change this fix round did not measure. One helper,
        one flag; they adopt it by passing it.
      · **`opts.compact`** — icons only, number in the title, **for the TABLE only**. R69 · B2 pins
        the Protection table fitting 1280 with nothing to scroll, and the printed number plus the
        word "Text" is ~150px that layout does not have (measured: r69_polish B2 went red, then
        green). The row-item bands (call list, GI band) and every Retention surface keep the full
        form; r82_correct §H3c pins the two forms apart so they cannot silently converge.
    The no-phone state is Retention's exactly: nothing renders at all, never a dead "📞 —".
  - **A8 — WORK ASSIGNED TO SOMEBODY NEVER REACHED THEM.** A task assigned to Wayne, due in ten
    days, was invisible on every page in this app except a Diary walked forward a month — no badge,
    no count, no "assigned to me" anywhere. `publishAdviserTaskLoad` gains ONE COLUMN (`due_date`)
    on the read the dashboard already makes — no new query, no new horizon — and publishes
    **`advTaskAhead`** (adviser id → `{n, soonest}` for open tasks due AFTER today, inside the same
    fortnight). `briefAheadLine()` paints **`#brief-ahead`**, a `.badge` in My Day's own `<h3>`
    reading "N due later", whose `title`/`aria-label` carry the whole sentence (how many, whose,
    when the first lands, and that they are deliberately NOT the rows below) and which opens the
    diary when pressed. It follows `briefingScope`. TWO measured constraints decided the shape,
    both stated because a later round will want to move it:
      · **it is not a block element.** R69 · B's phone contract is that the first actionable My Day
        row starts above 900px and the margin left is ~0 — a `<div class="panel-sub">` there
        measured 931 and turned r69_today §B and r11_ux's dashboard-height regression red. A
        heading badge costs no vertical space.
      · **it is NOT `class="count"`.** `panelCount(listSel, n)` writes into the FIRST `h3 .count`
        it finds in a panel, and My Day's own row count already owns that slot — a second `.count`
        is simply overwritten on the next paint (measured: the badge read "14"). `.badge` says the
        same thing in the same heading and cannot collide.
  - **A9 — THE FREE 290ms.** The Google Fonts stylesheet was RENDER-BLOCKING (A/B: 596ms vs 306ms
    to first paint) on every one of the 505+ `goto`s in the battery and on every real sign-in.
    `media="print" onload="this.media='all'"` takes it off the critical path and swaps it in when
    it lands; a `<noscript>` keeps the old blocking link for a JS-off browser. The fallback is
    already real and is what the reader sees for those milliseconds: admin.css's `--font` is
    `"Inter", -apple-system, "Segoe UI", system-ui, Roboto, Arial, sans-serif`, and the URL's
    existing `&display=swap` means text paints in it rather than hiding. The two `preconnect`s
    stay — they make the now-non-blocking fetch faster. Measured after the change: the `load`
    event fires at ~230ms on this box. r82_correct §J asserts the SOURCE shape and that the page
    still renders (wall-clock assertions are flaky here and are deliberately not made).
  Old-suite patches from this addendum: **NONE.** Every existing suite passes unchanged — the two
  reds A8 and A7 first produced (r69_today §B / r11_ux dashboard height; r69_polish §B2·1280) were
  fixed in the APP, not in the tests, which is what those contracts are for.
  BATTERY (addendum, all four tags at r82): smoke 152/0, **r82_correct 133/0**, and re-run green:
  r5_batch1, r5_batch6, r11_ux, r12b, r13, r23, r29_scale, r34, r61, r63_tasks, r64, r66_comms,
  r68_admin, r69_polish, r69_today, r70_calls, r72_admin, r73_visible, r75_queues, r78_fast,
  r79_send, r80_protect, r81_platform.
  KNOWN ENVIRONMENTAL REDS during this addendum's run, A/B-PROVEN NOT OURS: the run crossed the
  documented 23:00-00:00 UTC seam (London was already the next day while the mock's fixture TODAY
  is UTC). `r41` §C1 and `r76_case` §F3c both fail in that window — and both fail IDENTICALLY on
  the untouched R81 base (`git worktree add /tmp/wt-base a1e9f4d`, served on 8124, same two
  assertions, same values). Both were green earlier in this same session before 23:00 UTC. Re-run
  them past midnight UTC rather than treating either as a contract change.
**R82 · B notes — "the app can see sign-ins now", agent B (`tests/r82_mock.js` 71).** A FIX round.
Four items: one new RPC registered in the mock, the build tag, the adoption panel's blind spot
closed, and v20's send gate mirrored. Every changed line carries an `// R82 · B<n>` tag.

  - **⚠ BUILD TAG — DISCHARGED ON B'S TWO FILES (B2).** `admin/core.js` (`__nxTag_core`) and
    `admin/reports-money.js` (`__nxTag_reportsmoney`) are bumped to **`"r82"`**, matching agent A's
    `admin/index.html` and `admin/app.js`. `tests/r81_platform.js` §C is green on the merged tree.
    (index.html / mock.html / app.js were bumped LOCALLY to run this round's battery against a
    coherent tree, then reverted — nothing outside B's named files is committed on `r82b`.)
  - **⚠ FOR AGENT A — `get_staff_activity()` IS REGISTERED, AND §D1 NEEDS THE TOGGLE (B1).**
    `tests/r82_correct.js` §D1 asserts `STAFF_ACTIVITY_SUPPORTED === false` at boot on the grounds
    that "the mock does not register get_staff_activity yet". It does now, so **§D1 must boot with
    the RPC switched off**, and the mock has the toggle for it. TWO WAYS IN, both mine to provide
    and both pinned by r82_mock §A5/§A6:
      · `window.__mock.setMigrations({ m12: false })` — post-load, the existing house pattern; the
        call then answers `42883 {error}` with production's own
        `function public.get_staff_activity() does not exist` wording, which is exactly what
        `isMissingFunctionError()` feature-detects on. `{m12:true}` puts it back.
      · **NEW: `window.__mockMigrations`, a PRE-LOAD migration seed.** `setMigrations()` can only be
        called once the page has loaded, which is already too late for anything read inside
        `init()` — and `loadStaffActivity()` is read inside `init()`. A suite that needs a migration
        off from the very first read sets it in a Playwright `addInitScript`, which runs before any
        page script:
            await page.addInitScript(() => { window.__mockMigrations = { m12: false }; });
        Unknown keys are ignored, exactly like `setMigrations`. **This is the one-line change §D1
        needs, and it is MEASURED, not guessed:** on a scratch merge of `r82a`+`r82b` §D1 fails
        exactly once (D1a, `STAFF_ACTIVITY_SUPPORTED` true where it wants false) and passing
        `() => { window.__mockMigrations = { m12: false }; }` as `boot()`'s existing third argument
        at §D's `boot(browser, "p1")` takes r82_correct back to **92/0** with D1a/D1b/D1c unchanged,
        still proving exactly what they were written to prove. §D2/§D3 shim `db.rpc` themselves and are
        unaffected either way. `m12` is NOT a migration anyone has to take (the RPC is deployed and
        live); it is registered as a migration FUNCTION purely so the harness keeps a way to model
        a database without it. Default ON.
  - **B1 — THE RPC, MIRRORED FAITHFULLY.** `get_staff_activity()`: **no arguments**
    (`RPC_ARGS.get_staff_activity = []`, so an invented arg name throws the strict
    `MOCK STRICT: unknown rpc arg` message — r82_mock §A2); **guarded to signed-in staff**, and the
    guard **returns `[]`, it does not raise** (an introducer gets an empty array — §A4b); returns a
    JSON **array**, one entry per `profiles` row — the deactivated colleague p6 and the introducer
    p5 included, because it reports on LOGINS, not on advisers — each
    `{ id, has_signed_in: boolean, last_sign_in_at: ts|null, invited_at: ts|null }`, with
    `last_sign_in_at` null wherever `has_signed_in` is false (the only combination `auth.users` can
    produce). **NOT MODELLED AS `profiles` COLUMNS, deliberately:** in production these facts live
    in `auth.users`, which the browser client cannot read at all — that is *why* a SECURITY DEFINER
    function exists. Putting them on `profiles` would let a ghost `select("last_sign_in_at")` pass
    R81's strict column mode that production would 42703, so the mock keeps them in their own side
    table reachable only through the RPC. **The strict registry is therefore unmoved** (28 entries,
    334 columns — r81_strict §A2 unchanged and green).
    **THE DEFAULT IS "EVERYBODY HAS SIGNED IN", AND THAT IS A DECISION.** No fixture has ever
    carried sign-in data, so all 86 suites were written on the assumption that every colleague is a
    live desk; making Kim/Wayne/Luke dormant by default — the true production situation — would
    silently re-point `leastLoadedAdviser()`, the lead round-robin and everything built on them.
    The production situation is expressed by a HOOK instead, the `seedProtectionBook(n)` /
    `__mock.protPipeCap` house pattern:
        window.__mock.seedStaffActivity({ p1: false, p2: false, p3: false })
    `false` is shorthand for "invited, never signed in"; `true` the mirror; an object
    `{ has_signed_in, last_sign_in_at, invited_at }` sets the row outright, so "invited N days ago"
    is expressible exactly. `window.__mock.staffActivity()` reads it back. Append-only: nothing
    changes until a suite calls it, and **no fixture count moved this round** (r42 166/0, r68_mi
    126/0, r72_owner, r75_queues 153/0 and r80_ledger 87/0 all re-run green).
    ONE derived rule, not a moved default: **a profile with no row is an invite that has not
    landed.** Every profile that exists at load time is seeded signed-in; a profile created AFTER
    load (the `invite-user` edge function) has no row and the RPC reports it as production would
    report a freshly invited login — `has_signed_in:false`, `last_sign_in_at:null`,
    `invited_at = created_at`. That is the one state an invite is actually in.
  - **B3 — THE ADOPTION PANEL CAN SEE SIGN-INS (`reports-money.js`).** The panel used to say, and
    had to: *"It is not a sign-in. This app cannot see sign-ins: that lives in the authentication
    service and is not readable from here."* True until this round; a false claim about the app
    after it, and this panel's whole character is scrupulousness about what a number means. It
    matters because of what the live book says today: **Kim, Wayne and Luke were invited on 4 July
    2026 and have never signed in; Daniel is the only human who has ever used this system** — and
    the owner's only view of that was a column that could not tell "signed in and read quietly"
    from "never came". Both read `never`, which is a claim about a person made on missing evidence.
    · **NEW COLUMN `Signed in`, immediately BEFORE `Last active`** (`td.adopt-signin`, always
      carrying `data-signin` = `never` | `yes` | `unknown`; `data-invited` / `data-last-signin` hold
      the real timestamps). THREE states and no fourth, because a fourth would be a guess: `never`
      (+ "invited N days ago" when known — two months and never came is a different fact from
      invited yesterday), a sign-in DATE with the panel's own today/yesterday/N-days-ago idiom, or
      the panel's **em dash** for unknown — never a bare 0, never the word "never".
    · **DORMANT PILL `#report-adoption-dormant`** ("3 never signed in") in the h4, second, only when
      the RPC answered and the count is non-zero — a "0 never signed in" would itself be a claim.
      The original `N of M active` pill keeps its place and wording, so `.adopt-h .count` (r73_system
      B10) still finds it first.
    · **THE PARAGRAPH IS REWRITTEN** (`adoptionSubHtml`): it now names the two columns as the two
      different questions they are, and is exactly as precise about the NEW limitation, which is
      real — **a sign-in is not usage**. A recent sign-in beside "never" active means they came and
      did nothing, and the panel says so rather than letting it read as work. The `never` cell's own
      title says which of the two it is, per person. The nightly-automation exclusion and the
      "everyone with a login, not only advisers" promise are untouched.
    · **CONSUMED DEFENSIVELY, and this is the part that matters most: never let a failed read make
      a colleague look inactive — that is a claim about a person.** `readStaffActivity()` treats a
      42883, an RLS refusal, a transport rejection and an unrecognised shape as ONE answer ("we do
      not know"): the column goes to em dashes, NOBODY is flagged, the pill does not render, and the
      paragraph reverts to today's honest wording (plus one sentence saying the read failed, so the
      dashes are not read as findings). `adoptionNeverSignedIn(id)` is true only where the RPC
      positively reported `has_signed_in:false` — the `known` discipline, mirroring app.js's
      `neverSignedIn`. r82_mock §C drives all three failure modes.
    · **ITS OWN READ, not app.js's, on purpose.** app.js keeps `STAFF_ACTIVITY` for lead routing;
      reports-money.js loads FIRST (R81 · A1's proven script order) and must not depend on a global
      declared after it. The panel therefore asks the same question for itself, with its own state
      (`ADOPTION_ACTIVITY` / `ADOPTION_ACTIVITY_SUPPORTED` — deliberately different names from
      app.js's, so the R78 no-duplicate-declaration rule across the three scripts holds). **NO NEW
      WAVE:** the call is folded into the `Promise.all` the panel already fires, and it resolves to
      a boolean and never rejects, so it cannot take the panel down with it.
  - **B4 — v20's SEND-TIME REFUSAL MIRRORED IN THE MOCK (`process-emails`).** HARNESS's standing
    mock-parity rule requires this mock's `process-emails` to match the deployed function on every
    path; it already mirrored v19's hold, oldest-due-first ≤50 and the opt-out cancel. v20 adds one
    more, read straight off agent A's `edge/process-emails-v20.ts`:
    **`FIN_PROMO_TYPES = ["referral_request","protection_offer","gi_exchange"]`** (a DIFFERENT list
    from `MARKETING_TYPES`, which answers who may unsubscribe) — when
    `settings.financial_promotions_approved` is anything but `"on"`, the row is set
    **`status:'cancelled'`** with error **exactly**
    `financial promotions not approved (settings.financial_promotions_approved)` and counted as
    **`results.skipped_promos`** (in the invoke result AND in `__mock.lastEmailRun()`). Placed in
    v20's own position — after the missing-address failure and after v19's opt-out cancel, BEFORE
    `compose()`, so no template is touched and a type in both lists (`referral_request`) still takes
    v19's opt-out cancel first. **Fail-closed:** an absent settings row reads "off". Asymmetry with
    the hold, and it is the point: the hold PARKS mail and releases it later (rows stay `queued`);
    this is a refusal, so the row is closed out with the reason on it and never retried.
  Old-suite patches, both deliberate, both commented in the file:
    · **`tests/r72_owner.js` §A1c** — CONTRACT CHANGE. The adoption panel has a fourth column, so
      `cols.slice(2)` is now `["Signed in","Last active","Cases touched (30d)","Overdue tasks"]`.
      The three original columns are unchanged in name, meaning and order; one was added ahead of
      them. Everything else in §A (§A1d "not a sign-in", §A1e "automation is excluded", the overdue
      recount, the System-rows test, the "never" row, the owner's own write) passes UNPATCHED — the
      reworded paragraph still says both of those things, and still means them.
    · **`tests/r64.js` MOCK (b)** — NEW PRECONDITION, extending R82 · A's rule. That block queues one
      row of eight email types and drives a run to assert every template's WORDING; two of the eight
      (`protection_offer`, `gi_exchange`) are financial promotions and are now cancelled before
      `compose()` while the switch is off, so it composed 12 of 16. It approves financial promotions
      before the run. **RULE (extends R79's hold-off and R82 · A's): a suite that drives a financial
      promotion through to a COMPOSED or SENT row approves financial promotions first.**
    · **`tests/r5_batch1.js` §R5-1 (run-now) and `tests/r76_intake.js` §A6** — the SAME precondition,
      one step further out, and worth naming because it is a real production consequence of v20 and
      not a harness artefact: **the full run's consent confirm counts QUEUED rows, and v20 cancels
      financial promotions at SEND time**, so on a book with unapproved promos in the queue the
      number consented to is legitimately larger than the number sent (measured: promised 14, sent
      12 — the fixture holds two). Both blocks exist to pin *consent*, so both now approve financial
      promotions alongside the hold-off they already set, which puts the assertion back on the
      invariant it was written for. The gap itself is deliberate and is pinned in its own right by
      r82_mock §D1/§D2 — it is the belt working, not a defect. (If the owner ever wants the confirm
      to name the refusal in advance, that is a client-side change to `runAutomation`'s confirm and
      belongs to whoever owns app.js.)
  MERGE, MEASURED on a scratch merge of `r82a`+`r82b` (HARNESS.md is the only conflict, and it is
  the trivial one both halves expected — the battery-list line and the two appended sections; A's
  section first, B's last): **r81_platform 57/0** (the four build tags agree), **r82_mock 71/0**,
  **r72_owner 85/0**, and **r82_correct 92/0 once §D1 takes the one-line init script above** (91/1
  without it, D1a only).
  BATTERY (measured on `r82b`, all four build tags at r82): **r82_mock 71/0**, plus re-run green —
  r72_owner 85/0 (patched), r64 91/0 (patched), r5_batch1 54/0 (patched), r76_intake 96/0 (patched),
  r5_batch5 79/0, r5_batch8 42/0, r12a 114/0, r13 144/0, r42 166/0, r68_mi 126/0, r69_polish 103/0,
  r73_system 73/0, r74_numbers 125/0, r75_queues 153/0, r77_owner 62/0, r79_send 92/0, r80_ledger
  87/0, r80_protect 58/0, r81_platform 57/0, r81_strict 40/0 — **zero `MOCK STRICT` throws
  anywhere.** Every suite that invokes `process-emails` was run (`r5_batch1`, `r5_batch5`,
  `r5_batch8`, `r12a`, `r64`, `r68_mi`, `r69_polish`, `r75_queues`, `r76_intake`, `r79_send`), and
  every suite that renders the Reports adoption strip.
  DELIBERATELY NOT DONE, and why: (1) `neverSignedIn` is NOT read by anything in reports-money.js
  other than this panel — the adviser scoreboard, Monday money and the Data-health panels are about
  what the BOOK holds, not about who logged in, and adding a dormancy flag to them would be a new
  surface in a fix round. (2) The panel does not tint a never-signed-in row `row-warn`; that class
  means "nothing recorded in the change history" and it is now the weaker of the two findings, so
  overloading it would blur both. The dormant pill and the cell carry the new fact. (3) The mock's
  `queue_automated_emails` was NOT given a second gate — production reads
  `financial_promotions_approved` there already for `referral_request`, and this mock never queues
  that type automatically, so there is nothing to mirror. (4) No suite was given a
  `seedStaffActivity` call except r82_mock's own — the default stays "everybody has signed in" so
  that no other suite's routing, counts or assertions move.