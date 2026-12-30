# R155 — UI, UX and layout review loop (30 Dec 2026)

Asked for by Daniel: a CTO-led review of the back office (not the public site) with Opus testers and developers,
repeated until the CTO was satisfied. Three rounds were run on the mock harness in real mode (`?scope=default`),
as administrator, adviser and owner, at 1920, 1366, 1280 and 1024 wide on desktop and at 390, 360, 844×390,
820 and 1180 wide on touch.

| Round | Testers | Found | Built |
|---|---|---|---|
| 1 | adviser desktop, admin/owner desktop, phone, design | 94 findings (4 serious) | ~70 fixes, four slices (A–D) |
| 2 | desktop, phone/tablet, design | 79 of 88 fixed, 7 partly, 7 new medium | 24 fixes, two slices (E, F) |
| 3 | desktop, phone/tablet | all round-2 items fixed, no regression | sign-off from both; one small phone fix |

## What changed (highlights)
- **Row "⋯" menus** are drop-downs hung from their button (were laid out in the row). The button no longer moves, so
  a second click can no longer land on Accept, Done or Cancel. Opens upward near the page foot; capped and scrollable
  when there is no room either way; Vault uses the same placement.
- **Case record:** Actions menu no longer opens under the sidebar at 1366; header buttons one height on desktop;
  Documents on the Documents tab for Completed / Not proceeding cases; a note or task updates the summary at once;
  History and Timeline run down the page; one main button on a Not proceeding case; stage names in words in History.
- **Client record:** "+ New case" beside "Log call", with the client filled in; Cancel returns to the client.
- **Lists:** the bulk bar shows on long Protection / Retention lists; Today warnings are never cut; phone search rows
  show the client's name; Retention's pressed chip is in view; outcome chips follow the search.
- **Pipeline:** below about 1280px the board keeps readable columns and scrolls in its own box (150px minimum with a
  mouse, 165px on touch); nothing changes at 1280 and wider. Table contrast, heading cell and chip alignment.
- **Diary:** title and tools on one line in every view down to 1263px; Prev / Today / Next together on a phone.
- **Reports, Operations, Settings, Vault, Import:** figures under their headings in eleven tables; "Send N texts now?"
  asks once; import tick-all follows its rows; Data health date rows on one line with focus moving to the next row;
  Settings switches under their labels; read-only fields look read-only; spacing, stray quote, link colour.
- **Overlays:** Help opens at the top; Esc closes the assistant; the page behind a dialog no longer scrolls on a
  phone; phone Back closes Search, More or Help first; toasts are capped and keep clear of a dialog's buttons.
- **Touch:** 44px targets on search results, diary task lines, Vault ⋯, email tick-boxes, Call / Text on tablets.

## Held for the owner (would reverse an earlier decision)
- "Run automation now" queues before its dialog opens (G1I-Q1) — Cancel does not undo the queueing.
- The "(defaulted to you — this is your feed)" caption on Today's lead rows (R63) — squeezes the enquiry text.
- Stat tile labels pinned to the tile's foot (leaves a hollow middle).
- At 1920 the page header shifts sideways between Board and Table (R147 · D5 made the table full width).
- Settings › Data is nearly empty for the administrator (hide the tab?).
- The record's top bar holds only ✕ (put the name in it?).
- "Log call" has a pencil on Protection (R87, pinned by a test) and a phone on Retention.
- Client names read "Brodie, Callum" on Clients and "Callum Brodie" elsewhere.
- Reports month picker position.

## Left as they are
- Diary Month / Week task chips stay about 24px tall on touch (44px would stretch the cells).
- About a third of live-stage cases still have header buttons on two lines at 1366 (long first button + Book appointment).
- "✓ Attended" on Today drops keyboard focus to the page; the stage picker in Actions cuts "Not Proceeding".
- Three button styles on Today's notice strips; raw keys such as `home-mover` on Website and Lead response.

## Tests
New: `tests/r155_A.js` … `r155_F.js` (287 checks; each slice's checks were shown to fail without its fix).
Re-based: `r88_book_c` C1 (button order). Extended: `r113_search` (non-selected client rows).
Local battery on the merged code: every suite passes except the sandbox-only gaps (no esbuild, SheetJS, node_modules
or full git history here): r137_asset_names, r44, r48, r82_correct A5, r90_carve B2, r93_data C, r94_csp A24/B, r97_docs.
Not tested: a real iPhone or iPad, real Windows scroll bars, live data.

Build tag r155.
