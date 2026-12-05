# R144 — Never lose a typed figure

Round 2 of the December 2026 review (project doc `claude/crm-ui-review-2026-12`), items S1 and S3. Daniel: "proceed", 5 Dec 2026. Real mode (save-as-you-go only exists there); the close guard and the reload hand-over are shared code.

**S1 — a field that did not save says so.** Case and client records.
- A failed write leaves a red **"Not saved — retry"** button on the field's label (`.unsaved-msg`, `role="alert"`) and `data-unsaved` on the form. What was typed stays in the box.
- Only the first failure raises a toast, and it reads "No connection — that didn't go through…" (R143's `isNetFail`).
- The write goes again when the button is pressed, when the browser reports the connection back (`online`), and on a timer (8 s, 16 s, 24 s). Every waiting field goes in the one write.
- The record will not close or redraw over an unsaved field without the "Discard your unsaved changes?" question (`hasUnsavedModalEdits`).
- Escape or ✕ from a box that has just been typed in waits for that write (`form.nxChain`), so a failure is asked about on the record. A write still out after four seconds gets its own question — "A save has not finished… It may yet be saved, or it may be lost. Close the record anyway?" (Keep waiting / Close anyway) — because a write already on its way cannot be called back. The browser's Back does the same: it leaves the box, and while that write is out it hands over to the guarded close (`form.nxPending`).
- `autosaveUnsaved(form, cols)`, `autosaveSaved(form, cols)`.

**S3 — a save inside a record leaves the pages behind it alone.**
- The 600 ms after-save reload of Pipeline and Today (and Data health) no longer runs while a record is open. It runs once when the record closes (`behindStale`, `reloadBehind()` in `closeModal`). The alert checker is still marked stale at once.
- The case's new `updated_at` is taken from the write's own returned row; the separate read is kept only as a fallback. Checked on the live database first: `cases_touch` is the only BEFORE trigger and no AFTER trigger writes `cases`.
- Mock, one field changed in an open case: 3 database calls or fewer, and no Today reload until close.

Not changed: the client record's own after-save refresh (alert check + client list), and the "changed again underneath" messages.

Tests: `tests/r144_keep_the_figure.js` (28). Eight tags → r144.

Added after review on the pull request:
- Only "Discard changes" retires a record's form (`modalDiscarded`). Any other close — a button that opens something else — lets a queued save finish.
- A field whose write failed on the network is "in doubt" (`form.nxDoubt`): the write may have landed. It is sent again until a write of it succeeds, even when the box has been put back to its old value.
