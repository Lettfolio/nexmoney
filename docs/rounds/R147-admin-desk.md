# R147 — The administrator's desk

Round 5 of the December 2026 review (project doc `claude/crm-ui-review-2026-12`): D1, D3, D4, D5, D7, D8. Daniel: "proceed", 5 Dec 2026. Not in this round: D2 (it reverses a decision the page states on purpose — see below) and D6 (waits for his tick).

Real mode only (`ROW_ONE()`), except the picker's order (D8), the Enter/Space rule in core.js, and one CSS rule.

**D1 — a missing application or offer date is typed on the row.** Operations → Data health → "Missing application/offer date": each row carries a date box, Save and Open, as the address and rate-end rows do. The date saves onto the case (`submitted_at` or `offer_issued_date`), the row leaves the list and the tile count drops. A date after today is refused with the reason.

**D3 — Today uses the page's height.** My Day was a 62vh box (five rows at 768px) with its own scroll bar and a fold button. The page scrolls instead; the "Show 20 more" row cap still bounds the list. *Not changed:* the banners above the heading. The system-health ones already fold to one line when there are two; the other two (what's new, the date-format note) are one-time and dismissible.

**D4 — a row's name works from the keyboard, and focus comes back.**
- A row name that opens a record (Today, the list kit's rows, the Pipeline table's rows) is a tab stop and reads as a button (`keyAct`). Enter or Space presses it (core.js; native buttons are untouched).
- Closing a record puts the cursor back on the control that opened it even when the page behind was redrawn: the opener is remembered by its id or its action, and for two seconds after the close its redrawn twin takes focus if focus has fallen to the page (`focusKeyOf`, `refocusAfterRepaint`).

**D5 — the Pipeline table.** In the table view the page is no longer capped at 1,400px, so a wide screen shows more columns. Column headings are tab stops: Enter or Space sorts, and the heading keeps the cursor. *Not changed:* at 1366px the table is still wider than the screen and scrolls sideways.

**D7 — "g o".** g then o opens Operations for those who have the page. After any g jump the page's heading takes the cursor, so Tab starts in the page.

**D8 — the diary form and pickers.**
- One clash warning: if the form is already showing the clash notice for that appointment, Save does not ask "Book anyway?" as well. If the notice is not showing (the slot changed a moment before Save), it still asks.
- In a type-to-search picker, with something typed the matches come first and "— none —" / "+ New client…" follow. The first Down-arrow after typing stays on the first match, so Down then Enter picks the person; it used to clear the box when there was one match.

**D2 — not done, needs a decision.** The review suggested tick boxes and "Chase selected" on the Data health documents list. That panel says, in its own text, that there is deliberately no way to send to several at once ("each request is its own decision"). Adding one reverses that, so it waits for Daniel.

Tests: `tests/r147_admin_desk.js` (30). Eight tags → r147.
