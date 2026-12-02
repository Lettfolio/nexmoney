# R141 — the SEO history charts look finished (2 Dec 2026)

Daniel, 2 Dec: "make the graphs on the seo dashboard look a bit more professional. 3D etc."

**Done** (Search history panel only):
- each chart sits in its own card, and is taller (84 → 128 px);
- bars have gradient fills and soft top corners; the position line is heavier, with a soft shadow and a gradient area beneath it;
- every plot has a scale: two dashed rules, labelled in a gutter on the right (largest value and the value at the second rule; best position and the one at the second rule).

**Not done — real 3-D bars.** A perspective projection makes bar heights unreadable against the scale; gradients and shadow give depth without that. Said to Daniel.

No data, read or behaviour change: hover read-out, ranges and what-to-chart are as before. One series colour throughout (`currentColor` on `.seo-svg`); gradient ids `seo-g-clicks` / `-impressions` / `-position`. The stylesheet stays at 3,946 lines (three rules share one line for that).

**Tests:** `r93_seo` F5a / F5b new (72). Locally: lint, type-check, smoke, 24 suites that read `site.js` / `admin.css`. Looked at in the mock at 1280 and 390 wide. Tag r140 → r141.
