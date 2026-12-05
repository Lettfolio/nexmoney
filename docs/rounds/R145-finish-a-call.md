# R145 — Finish a call on the row

Round 3 of the December 2026 review (project doc `claude/crm-ui-review-2026-12`), items C1, P5, P8, the rest of F5 and F7, and the lookup fallback carried from the review of R143. Daniel: "proceed", 5 Dec 2026. C2 (retention outcomes as call chips) is not in this round: it waits for his tick.

Everything visible is real mode only (`ROW_ONE()`); the harness seam keeps the old row and header, so the older suites and `r90_case_split`'s fixture are untouched.

**C1 — a call task on Today is finished from its row.**
- A task whose title says call, ring or phone (`isCallTask`) and that sits on a case: **✓ Done** opens five buttons under the row's text — No answer, Left voicemail, Spoke — will call back, Spoke — actioned, and "Done, no note". Pressing Done again puts them away. Nothing is written until one is pressed.
- No answer / Left voicemail: files "Call: No answer" on the case and moves **this** task to the next working day. No second task.
- Spoke — …: files the note and closes the task. The toast offers "Reopen task".
- Done, no note: the old tick.
- If the note cannot be saved the task is left as it was. If the note saves and the task write fails, pressing the same outcome again retries the task only; the note is not filed twice (`briefCallNoted`, added after review). Two outcomes pressed at once on one task: the first is applied and the second ignored (`briefCallBusy`, added after review).
- `briefCallDone`, `briefCallOutcome`; the four outcomes are one list (`CALL_OUTCOMES`) shared with the Log call sheet.

**F5 (rest) — Log call answers the call task it was for.**
- An unanswered call logged from the sheet moves the case's open "Call again" task, as before; if there is none, it moves the case's open call task that is due today or overdue, which keeps its title and owner. A call task booked for a later date is left alone and the call-back is its own task.
- The case record's task list shows a moved task once.
- If the lookup for an open task fails, nothing is booked (it used to fall back to adding a task). The note is kept and the toast reads "Call logged, but the call-back was not booked — add it on the case".

**P5 — the phone icon dials; Log call is a labelled button.**
- Case header: 📞 is a `tel:` link to the client's number (`#cs-dial-btn`, shown when there is a number), and the button beside it reads **Log call**.
- Client header: the number dials as before, and the same line carries **Log call** (`#client-logcall-btn`). It logs over the client record, with no jump to the case: a client with one case, or one open case, goes straight to the sheet; otherwise the adviser is asked which case. The Timeline's "📞 Log call" chip does the same thing.
- `clientLogCall(clientId, caseId)`, `clientContactLineHtml`.

**P8 — dial, then log.**
- A dial link says who it rings (`data-call`, from `callCtxAttr`): Today, Retention, Protection, Clients, the Rate & ERC drawer, search, and both record headers.
- When the app comes back into view after one was tapped, the toast asks "Log call to Ruby Sinclair?" with one button, for 20 seconds, once. Nothing is written until it is pressed. Not offered if the app never left the screen, if 45 minutes have passed, or while another sheet is open.

**F7 (rest) — the log-call sheet on a phone.**
- At 760px and under, the follow-up fields (task, assign to, due) stay away until there is a follow-up: an unanswered outcome books the call-back and shows it; a day chip shows it. The day chips and Save stay on screen. Desktop is unchanged.

Not done here: closing an open "Call again" task when a later call from the sheet connects (the row's Done does that); C2.

Tests: `tests/r145_finish_a_call.js` (43). Eight tags → r145.
