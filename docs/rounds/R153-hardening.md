# R153 · Hardening from the December review (20 Dec 2026)

Daniel, 20 Dec: "do not switch on the emails at the moment, do everything else recommended and the required changes to supabase". Review: Claude Doc "NexMoney — improvements, upgrades and security, December 2026". `email_hold` stays on; the queue is untouched.

## Dashboard changes (made in Daniel's browser, 20 Dec)
- Supabase Auth → "Allow new users to sign up" **off**. Verified: `GET /auth/v1/settings` → `disable_signup: true`. Staff are still added by `invite-user` (`auth.admin.createUser`, unaffected).
- Minimum password length 6 → **12**. Leaked-password protection was already on. The back office's "Choose a new password" forms (app.js, introducer.js) now say `minlength="12"` to match.
- Redirect URLs: the old nexmoney-two.vercel.app entry was already gone (two nexmoney.co.uk entries remain).
- Daily backups confirmed (Pro, physical, ~02:48 UTC). Storage objects (client documents) are not in them.
- GitHub → Dependabot security updates **on**.

## In this PR
- **Supabase client 2.110.7 → 2.120.0**: `admin/vendor/supabase-js-2.120.0.js` is the npm package's `dist/umd/supabase.js` byte for byte; SRI updated in index.html, introducer.html and r94_csp A8d2. `.range()` still `set`s offset/limit (readAll's re-await pager holds).
- **CI browser Playwright 1.56 → 1.65.2**, image pinned by digest (R97 carried item). r90_queues B8 accepts Chromium's newer `flow-end` spelling of `flex-end`.
- **eslint 10.16, globals 17.15, marked 18.4** (supersedes Dependabot PR #13); `npm audit fix` clears cross-spawn and minimatch. The tests' xlsx 0.18.5 (npm, never patched) → 0.20.3 from cdn.sheetjs.com, lockfile pinned by sha512 (computed from the tarball in Daniel's browser; the sandbox cannot reach that host, so xlsx-using suites were verified in CI only).
- **email_queue INSERT guard** (`20261220120000_r153_email_queue_insert_guard.sql`, R97 carried item): a signed-in caller cannot insert a row already `sent`/`sending` or with `sent_at`. Mock mirrors it; r97_sql §A7b–d.
- **Battery flakes**: `run-battery.sh` re-runs a failing suite once, after rebuilding mock.html, only when the UTC day has changed since the shard began (the 23:00–00:00 class, 7 Dec r41/r117). r110_autosave waits for A8's close to land before B and logs any navigation away from the app (8 and 9 Dec CI-only crash; not reproduced locally even at 6× CPU throttle).
- Build tag r153 (eight places).

## Not done
- Email release (Daniel: not now).
- The two advisers without an authenticator (Daniel's decision).
- CAA records and DNSSEC: request written for the IT provider (`/mnt/project-files/security-2026-12/dns-request-for-it-provider.md`).
- Migration must be applied to production after merge (the Supabase GitHub integration applies `supabase/migrations/` on merge; verify the trigger def afterwards).
