# R148 — The engine, part one

Round 6 of the December 2026 review (project doc `claude/crm-ui-review-2026-12`), the four parts that need no decision: C5, C9, C12 and the search half of C13. Daniel: "Proceed", 6 Dec 2026.

Real mode only (`ROW_ONE()`). No database change.

**C5 — completing a case asks for a missing rate end.**
- Moving a case to Completed already warned when it had no rate end date. The dialog now also offers "Rate ends on (optional)" with "2 years" and "5 years" chips that count from the completion date.
- A chip's date is saved as an estimate (`rate_end_estimated`), a date typed by hand as stated. A date on or before the completion date is refused. Left empty, the case completes as before.
- It only ever fills an empty rate end: a case that has one is told so and is not asked, and the write itself is conditional on the rate end still being empty, so a date a colleague recorded while the dialog was open is kept (added after review).
- A completion that saved a rate end offers no stage Undo, for the same reason one that queued an email does not: Undo could not take the date back.

**C9 — the rate card's figure beside the proc fee (owner).**
- On a case with a lender and a loan, under "Proc fee": "Rate card: £700 – £800" with a button for each end, or one figure when the lender has one rate. The button fills the box and the case saves it. Nothing is filled without that press.
- The card (`proc_rates`) is readable by the owner only, so only the owner sees the line. Letting advisers and the administrator see an expected fee means opening the card to them through a database function — a decision for Daniel, not made here.

**C12 — fee totals on the board (owner).** Each column heading shows the broker and proc fees recorded on its cases, beside the count; the tooltip says how many of the cases carry a fee. Nothing is shown for a column with no fees, or to anyone but the owner. The board's read now includes `proc_fee`.

**C13 (search half) — search finds what is on the lender's letter.** The search box also looks at the lender reference, the mortgage account number and the solicitor firm. A reference typed with spaces finds one stored without, and one typed without spaces (six characters or more) finds one stored with them. When the hit was on one of these, the result row says which ("Ref LN445870").

**Not in this round**
- C13's saved wordings for "Write to client": the wording goes to clients of a regulated firm, so it is Daniel's (and Stonebridge's) to supply.
- C4 and C10: server-side (the routine that opens retention cases; the owner digest). They ship as a migration file and a function for Daniel to apply.
- C3: waits for his tick.

Tests: `tests/r148_the_engine.js` (30). `tests/r24.js` A1 now pins 23 board columns (`proc_fee` added). Eight tags → r148.
