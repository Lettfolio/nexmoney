# R146 — Read an enquiry, and the phone layout

Round 4 of the December 2026 review (project doc `claude/crm-ui-review-2026-12`): P1, P3, P4 (part), P6, P9, and the open point from the review of R145. Daniel, 5 Dec 2026: "proceed with the rest, also I need to have the option to review new leads through the website and then junk them if they are spam". P2 and P7 are not in this round: they wait for his tick.

Everything visible is real mode only (`ROW_ONE()`), except the three phone-width CSS rules.

**Website enquiries — read, then accept or junk.**
- The lead row's second line now carries the property value and a number to ring, and a third line carries the start of the message (P9). Before, the row showed the type and the email only.
- The row's name, or **Review**, opens the enquiry in full: phone, email, property value, the page it was sent from, and the whole message. The message is shown as text.
- Three choices on the sheet: **Accept** (the cursor starts here), **Discard…** (the reason dialog, unchanged), and **Junk as spam**.
- Junk as spam is one press, from the sheet or the row's menu. It records the existing "spam" discard reason with no contact, and cancels the enquiry's acknowledgement email if it is still queued. The toast offers **Undo**, which puts both back.
- An enquiry already accepted or discarded does not open for a second decision.
- `reviewLead`, `junkLead`, `leadSubLineHtml`. No database change: `leads` and `email_queue` already let staff make these updates (policies and `guard_email_queue_status` read on the live database first).

**P1 — Today on a phone.** The worklist is no longer a 459px scroll box inside the page; the page scrolls. A check with three buttons (Lead inbox, Snooze, Dismiss) lets its text take a full line instead of wrapping one letter wide.

**P3 — a new case for a new person.** A name typed in the Client box is carried into First and Last name when "+ New client…" is picked, and the cursor moves to the next empty box. After Save the new case opens.

**P4 (part) — the case record on a phone.** The tab strip stays under the close bar when the record is scrolled. A received document is one block with its buttons beside it (148px → 94px). *Not done:* the contact icons beside the name in place of the two text lines; a document still waiting keeps its three buttons on their own line.

**P6 — a new appointment.** Opens on the adviser's next free half-hour (09:00–18:00, working days; their next eight days are read once and every slot offered as free has been checked) instead of 10:00 today. On a touch screen no field takes the cursor, so the keyboard stays down. Today / Tomorrow / +1 week chips under the date.

**Carried from R145's review.** The marker that stops a call note being filed twice is kept for the browser tab (`sessionStorage`, with the day), so it survives a refresh between the failed task write and the retry.

Tests: `tests/r146_phone_and_leads.js` (37). Eight tags → r146.
