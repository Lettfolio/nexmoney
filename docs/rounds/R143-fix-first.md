# R143 — Fix first

The faults from the December 2026 review (project doc `claude/crm-ui-review-2026-12`). Daniel: "proceed", 5 Dec 2026. Real mode unless marked "both".

**Phone**
- **F1** The case's Actions menu shows the stage picker under its "Move to stage" heading, full width, 44px (it had dropped to the bottom of the menu at 88px). CSS, both.
- **F6** A row's "⋯" menu opened near the bottom of the screen scrolls clear of the bottom bar. Both.
- **F7** Log a call: the two explanatory paragraphs are hidden at ≤760px and Cancel / Save call stick to the bottom of the sheet (856px → 716px on an 844px screen). CSS, both.
- **F8** Sign out leaves the phone's top bar for the More sheet and asks first; Help and Search are 44px.
- **F9** Search results on touch: every client result with a number shows Call, and the first case result shows Log call / Add task / Book. The highlighted row is unchanged.
- **F11** Client and new-client Phone boxes are telephone fields (number pad). The new-client box in real mode only (the case fixture in `r90_case_split` compares its markup).
- **F12** Settings › Team: the authenticator table sits in a `.table-scroll`. Both.

**Desktop and everywhere**
- **F2** Escape closes the innermost open menu (case Actions, a row's "⋯") and returns focus to its button; the record stays open. A second Escape closes the record. `escCloseMenu()`. Both.
- **F3** The client record's header Call / email links follow a saved phone or email at once.
- **F4** A Today row whose rate has already ended offers **Log call** (not "Send reminder", whose email says the rate "is due to end").
- **F5** A second unanswered call moves the case's open "Call again" task; it no longer adds another. Both. *Not done here:* closing the original call task from Today — that is review item C1.
- **F13** Operations › Emails & SMS: the bulk bar docks at the bottom like other lists, two or more tickable rows get "Select all", SMS tick boxes match the email ones.
- **F15** Today's heading chip counts the rows listed (it counted items before grouping). The sidebar figure is still "due or overdue", as its tooltip says.
- **F16** Diary task lines lead with the client's name (`.dt-who`); the tooltip names the client too.
- **F17** Record tabs: Left / Right / Home / End move between them. Both.

**Reliability**
- **S2** A dropped connection at sign-in keeps the session and says "Can't reach the server…" with Retry (`roleUnreachable`); it never lets anyone in. Any database failure caused by the network reads "No connection — that didn't go through…" (`isNetFail`, `dbFail`). Both.
- **S8** A second press on a button whose handler is still running is ignored (`actBusy` in `actRun`; clicks only; released when the handler settles or after 8 s). Both.
- **S9** A failed "last contact" read is an error state on Clients / Retention, not an empty answer. Both.

**Left for Daniel's tick**
- **F10** Hide the Diary's Week view on a phone.
- **F14** Keep ticked Pipeline-table rows when the filter text changes. The pruning is deliberate (BUILD 7c: the bar only acts on rows on screen), so changing it is his call.

Tests: `tests/r143_fix_first.js` (26). Eight tags → r143.
