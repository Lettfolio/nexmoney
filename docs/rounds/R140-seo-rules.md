# R140 — two SEO dashboard rules say less that is not true (2 Dec 2026)

Daniel, 2 Dec: could the items on the SEO dashboard (old address, two pages competing, nearly page one) be fixed without changing signed-off content? Checked live: nothing on the public site was broken — every old address redirects — and the real fixes for competing / nearly-page-one need new wording, which is Stonebridge's to approve. Two of the dashboard's own rules were over-reporting. **Daniel: "go".**

**Old address.** The rule read Google's 28-day figure, so an address Google stopped showing weeks ago stayed on the list until the window rolled past it. Now it also needs at least `SEO_OLD_WEEK_MIN` (5) impressions in the newest seven days of `gsc_page_day`, and the fact line names that week ("… of them in the week to 29 Nov"). On the live figures this drops `/calculators/rental-income-calc` and `/mortgages/shared-ownership` (nothing since 9 Nov) and keeps the ASU and home-mover addresses, which Google is still showing. With no daily rows the rule behaves as before.

**Two pages competing.** The rule compared the top two addresses for a search even when one was an old address redirecting to the other — one page, counted as two. It now compares live (audited) pages only.

**Nearly page one** is unchanged: those are real, and only new wording or time moves them.

If that daily read ever comes back full (1,000 rows — today a fortnight is about 320) it is thrown away and the 28-day rule applies, so a lost row cannot hide an address that is still listed (raised by the Graphify review on the PR).

`seoLoadLatest()` makes one more read (14 days of `gsc_page_day`, ≤1,000 rows); `seoModel(rows, prev, recent)` carries `week` / `weekTo`. No database change, public site untouched.

**Tests:** `tests/r93_seo.js` F17 re-based, F20a–F20e new (70); `tests/r93_data.js` D1 / D4 / D20 fixture counts re-based (96). Locally: lint, type-check, smoke, 18 suites that read the changed files. Tag r138 → r140.
