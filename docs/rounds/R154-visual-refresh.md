# R154 · Visual refresh of the back office (23 Dec 2026)

Daniel, 22 Dec: "make the visuals of the back office site better". Read as look and feel only: no feature, wording, order or data change. All of it is in `admin/admin.css` (plus the eight build tags and two re-based test pins).

## What changed
- **Headings.** Page titles 18 → 24px. Section, column, table, tile and sidebar-group headings are sentence case in dark text; the small capitals are gone. The type scale (12/13/14/18/24) is unchanged; the 11px capitals exception from R101/R108 is no longer used.
- **Page tabs look like tabs.** Reports, Operations, Website and Settings use an underlined tab line, so a page's rooms no longer look the same as its filters. Record tabs share the orange underline.
- **Flatter, calmer surfaces.** Gradients removed (sidebar, My Day strip, Ask AI, chat, login); one light card shadow; no hover lift; the accent dash above every tile is gone.
- **Filters and switches** are rounded rectangles that match the buttons beside them. Status badges are square-cornered tags; counts stay round.
- **Today and Retention bands** keep their red / amber / grey fill (R61: contrasting colours split the sections). The rows under them are white with one coloured edge instead of band + tint + edge + badge.
- **Sidebar** active item: orange icon on a lighter row.
- **Diary list** sits on a white card.

## Faults fixed on the way
- Pipeline column headers ran the fee total into the case count ("£1,7851"). The fee is now on its own line, and columns without one keep the same header height.
- My Day rows had their text against the coloured edge: `.row-item`'s padding beat `.brief-row`'s.
- `--line` was used in seven places and never defined, so those borders (Reports hero, offer comparison, fact-find data) did not draw.
- 38px of empty space above the Pipeline board, reserved for arrows that only the table view puts there.
- Phone top bar: search, Ask AI and help sit at the right edge.

## Tests
- Re-based: `r62` C2 (band = filled and bold), `r73_system` D2 (nested panel heading 14px, sentence case), `r5_batch6` (two headings read as rendered text).
- `r102_decisions` C2 (first task in the top half of a 768px screen) holds: Today's heading and My Day padding were tightened to keep it.
