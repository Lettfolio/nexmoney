/* R155 · C — pipeline board and table, diary toolbar, retention chips, protection, Today bands. Real mode.
   §A board column widths, folds, empty state; §B the Pipeline table; §C the diary toolbar and task lines;
   §D retention chips; §E protection; §F Today's band counts. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (w, h, as, o) => {
    const { touch, page } = o || {};
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + "&scope=default");
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    if (page) { await p.evaluate((x) => window.nav(x), page); await p.waitForTimeout(1200); }
    return p;
  };
  // WCAG contrast of an element's own text on the nearest painted background, its opacity counted
  const contrast = (p, sel) => p.evaluate((sel) => {
    const el = [...document.querySelectorAll(sel)].find((e) => e.checkVisibility()); if (!el) return null;
    const px = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { c: m.slice(0, 3), a: m[3] == null ? 1 : m[3] }; };
    let bg = [255, 255, 255];
    for (let e = el; e; e = e.parentElement) { const x = px(getComputedStyle(e).backgroundColor); if (x.a === 1) { bg = x.c; break; } }
    const op = Number(getComputedStyle(el).opacity), fg = px(getComputedStyle(el).color).c.map((v, i) => v * op + bg[i] * (1 - op));
    const L = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
    const a = L(fg), z = L(bg); return Math.round((Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05) * 100) / 100;
  }, sel);
  const board = (p) => p.evaluate(() => { const x = document.querySelector("#board"), w = (e) => Math.round(e.getBoundingClientRect().width * 10) / 10;
    return { cw: x.clientWidth, sw: x.scrollWidth, cols: [...x.querySelectorAll(".col")].map(w), sel: [...x.querySelectorAll(".card-stage-move")].filter((e) => e.checkVisibility()).map(w), arrow: x.parentElement.classList.contains("can-scroll-right"), doc: document.documentElement.scrollWidth - innerWidth }; });
  const chips = (p) => p.evaluate(() => { const s = document.querySelector("#ret-segs"), a = s.querySelector(".seg-btn.active"), r = a.getBoundingClientRect(), t = s.getBoundingClientRect(); return { on: a.dataset.seg, l: Math.round(r.left - t.left), r: Math.round(t.right - r.right), page: scrollY }; });

  console.log("§A — the board");
  let p, t;
  // 1349 = a 1366 laptop with a 17px scroll bar, which headless Chromium does not draw
  for (const w of [1366, 1349, 1280]) {
    p = await boot(w, 768, "p4", { page: "pipeline" }); t = await board(p);
    ok(`A1 · ${w}px: six equal columns fill the board and nothing scrolls sideways`, t.cols.length === 6 && t.sw === t.cw && !t.arrow && t.cols.every((c) => Math.abs(c - (t.cw - 70) / 6) < 0.2), J(t));
    await p.context().close();
  }
  p = await boot(1024, 768, "p4", { page: "pipeline" }); t = await board(p);
  ok("A2 · 1024px: no column is under 150px; the board scrolls in its own box with its arrow, the page does not", t.cols.every((c) => c >= 150) && t.sw > t.cw && t.arrow && t.doc <= 0, J(t));
  await p.evaluate(() => document.querySelector("#board .col-fold").click()); await p.waitForTimeout(300); t = await board(p);
  ok("A3 · …with a column folded the strip is 44px and the rest keep the minimum", t.cols[0] === 44 && t.cols.slice(1).every((c) => c >= 150), J(t));
  await p.context().close();
  p = await boot(820, 1180, "p4", { touch: true, page: "pipeline" }); t = await board(p);
  ok("A4 · tablet: 244px columns and a stage picker you can read", t.cols.every((c) => c >= 244) && t.sel.length > 0 && t.sel.every((s) => s >= 150) && t.doc <= 0, J(t));
  await p.fill("#board-search", "zzz"); await p.waitForTimeout(600);
  t = await p.evaluate(() => { const x = document.querySelector("#board"); return { cw: x.clientWidth, sw: x.scrollWidth, w: x.querySelector(".empty-state").getBoundingClientRect().width }; });
  ok("A5 · tablet: “nothing matches” is not in one column of a scrolling board", t.sw <= t.cw && t.w > 300, J(t));
  await p.context().close();
  p = await boot(390, 844, "p4", { touch: true, page: "pipeline" });
  await p.evaluate(() => document.querySelector("#board .col-fold").click()); await p.waitForTimeout(300); t = await board(p);
  ok("A6 · phone: folding a column leaves the others at their card width", t.cols[0] === 44 && t.cols.slice(1).every((c) => c > 290), J(t));
  await p.context().close();
  p = await boot(1366, 768, "p4", { page: "pipeline" });
  await p.fill("#board-search", "zzz"); await p.waitForTimeout(600);
  t = await p.evaluate(() => { const x = document.querySelector("#board").getBoundingClientRect(), e = document.querySelector("#board .empty-state").getBoundingClientRect(); return { w: e.width, off: Math.abs((e.left + e.width / 2) - (x.left + x.width / 2)) }; });
  ok("A7 · desktop: “nothing matches” is centred in the board", t.w > 300 && t.off < 2, J(t));
  await p.fill("#board-search", ""); await p.waitForTimeout(600);

  console.log("§B — the Pipeline table");
  await p.click("#board-scope-all"); await p.waitForTimeout(500);
  await p.click("#view-toggle"); await p.waitForTimeout(700);
  t = [await contrast(p, "#pipe-table .fee-st-quiet"), await contrast(p, "#pipe-table .age-cell.age-amber")];
  ok("B1 · “not requested” and the amber days read at 4.5:1 or better", t.every((x) => x >= 4.5), J(t));
  t = await p.evaluate(() => { const c = document.querySelector("#pipe-table .wait-chip"), td = c.closest("td"), cs = getComputedStyle(td);
    return { gap: Math.round(c.getBoundingClientRect().left - td.getBoundingClientRect().left - parseFloat(cs.paddingLeft)), th: [...document.querySelectorAll("#pipe-table th")].map((x) => getComputedStyle(x).backgroundColor) }; });
  ok("B2 · a Waiting-on chip starts where its column does", t.gap === 0, J(t.gap));
  ok("B3 · the tick-box heading is the colour of the other headings", new Set(t.th.slice(0, 2)).size === 1, J(t.th.slice(0, 3)));
  const strip = () => p.evaluate(() => { const w = document.querySelector("#table-wrap .board-scroll-wrap--table"), s = document.querySelector("#pipe-scroll"); return { pad: parseFloat(getComputedStyle(w).paddingTop), over: s.scrollWidth - s.clientWidth }; });
  t = await strip();
  ok("B4 · 1366: the table scrolls sideways, so the arrows keep their strip", t.over > 4 && t.pad === 38, J(t));
  await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(500); t = await strip();
  ok("B5 · 1920: nothing scrolls, so there is no empty strip", t.over <= 4 && t.pad === 0, J(t));
  t = await p.evaluate(() => { sortKey = "updated_at"; sortDir = -1; return loadPipeline().then(() => { const a = document.querySelector("#pipe-sorted-by").textContent; sortKey = "client"; sortDir = 1; return loadPipeline().then(() => [a, document.querySelector("#pipe-sorted-by").textContent]); }); });
  ok("B6 · a date column's order is said in date words; a name's stays A→Z", /Latest first|latest first/.test(t[0]) && !/Z→A/.test(t[0]) && /A→Z/.test(t[1]), J(t));
  await p.context().close();
  p = await boot(820, 1180, "p4", { touch: true, page: "pipeline" });
  await p.click("#view-toggle"); await p.waitForTimeout(700);
  t = await p.evaluate(() => { const c = getComputedStyle(document.querySelector("#pipe-bulk-all")); return { w: c.width, bg: /svg/.test(c.backgroundImage), size: c.backgroundSize }; });
  ok("B7 · tablet: “Select all” is a 44px box with its outline inside it", t.w === "44px" && t.bg && t.size === "22px 22px", J(t));
  await p.tap("#pipe-bulk-all"); await p.waitForTimeout(400);
  ok("B8 · …and it still ticks every row", await p.evaluate(() => { const r = [...document.querySelectorAll("#pipe-table .bulk-cb")]; return r.length > 1 && r.every((x) => x.checked); }));
  await p.context().close();
  p = await boot(390, 844, "p4", { touch: true, page: "pipeline" });
  await p.click("#view-toggle"); await p.waitForTimeout(700);
  t = await p.evaluate(() => ({ n: [...document.querySelectorAll("#page-pipeline .board-scroll-arrow, #page-pipeline .board-scroll-arrow-left")].filter((e) => e.checkVisibility({ opacityProperty: true })).length, dir: document.querySelector("#pipe-mobile-sortdir").textContent.trim() }));
  ok("B9 · phone: no stray arrow under the card list", t.n === 0, J(t));
  ok("B10 · phone: the sort button on Updated says “Latest first”", /Latest first$/.test(t.dir), t.dir);
  await p.click("#view-toggle"); await p.waitForTimeout(600);
  ok("B11 · …and the board comes back with its arrow", await p.evaluate(() => document.querySelector("#board").checkVisibility() && document.querySelector("#board").parentElement.classList.contains("can-scroll-right")));
  await p.context().close();

  console.log("§C — the diary toolbar");
  const mid = (p, sels) => p.evaluate((s) => s.map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return Math.round(r.top + r.height / 2); }), sels);
  const TOOLS = ["#diary-view-toggle", "#diary-staff", "#diary-prev", "#diary-today", "#diary-next", "#new-appt-btn"];
  p = await boot(1349, 768, "p4", { page: "diary" });
  for (const v of ["agenda", "month", "week", "day"]) {
    await p.click("#diary-view-" + v); await p.waitForTimeout(800);
    // the longest label each view can carry: a Wednesday in September, a week across two months and two years
    await p.evaluate((v) => { if (v === "month") { diaryMonth = new Date(2026, 8, 1); return loadDiary(); } if (v === "week") { diaryWeek = new Date(2026, 11, 28); return loadDiaryWeek(); } if (v === "day") { diaryDay = new Date(2026, 8, 23); return loadDiaryDay(); } }, v); await p.waitForTimeout(400);
    t = await mid(p, ["#diary-title", ...TOOLS]); const name = await p.textContent("#diary-title");
    ok(`C1 · ${v}: the title and every tool share one line, centres within 1px`, Math.max(...t) - Math.min(...t) <= 1, name + " " + J(t));
  }
  ok("C2 · the Day title still names the weekday, date and year", /^Diary — Wed,? 23 Sept? 2026$/.test(await p.textContent("#diary-title")), await p.textContent("#diary-title"));
  await p.context().close();
  for (const w of [390, 360]) {
    p = await boot(w, 844, "p4", { touch: true, page: "diary" });
    t = await mid(p, TOOLS);
    ok(`C3 · ${w}px: Prev, Today and Next share a line, under the adviser and + Appointment`, t[2] === t[3] && t[3] === t[4] && t[1] === t[5] && t[1] < t[2], J(t));
    if (w === 390) {
      t = await p.evaluate(() => [...document.querySelectorAll("#diary-agenda .diary-task")].map((e) => Math.round(e.getBoundingClientRect().height)));
      ok("C4 · phone: the list's task lines are 44px tall", t.length > 0 && t.every((h) => h >= 44), J(t));
    }
    await p.context().close();
  }

  console.log("§D — retention chips");
  p = await boot(390, 844, "p4", { touch: true, page: "retention" }); t = await chips(p);
  ok("D1 · phone: the pressed chip is on screen when the page opens, and the page itself has not moved", t.l >= 0 && t.r >= 0 && t.page === 0, J(t));
  await p.evaluate(() => document.querySelector('#ret-segs [data-seg="cold"]').click()); await p.waitForTimeout(800); t = await chips(p);
  ok("D2 · …and stays on screen after another chip is pressed", t.on === "cold" && t.l >= 0 && t.r >= 0, J(t));
  await p.context().close();
  p = await boot(1366, 768, "p4", { page: "retention" });
  await p.click("#ret-scope-all"); await p.waitForTimeout(900);
  const oc = () => p.evaluate(() => [...document.querySelectorAll("#ret-segs .ret-outcome-chip")].map((c) => Number(c.querySelector(".seg-count").textContent)));
  const o0 = await oc();
  await p.click('#ret-segs [data-seg="none"]'); await p.waitForTimeout(700);
  const who = await p.evaluate(() => document.querySelector("#ret-rates-list .kit-row .t").textContent.trim());
  await p.fill("#ret-search", who); await p.waitForTimeout(900);
  t = { oc: await oc(), rows: await p.evaluate(() => document.querySelectorAll("#ret-rates-list .kit-row").length) };
  ok("D3 · “No outcome” counts the searched rows, the ones listed below it", o0[3] > 1 && t.oc[3] === t.rows && t.rows < o0[3] && t.rows > 0, J([o0, t]));
  await p.fill("#ret-search", "zzzz"); await p.waitForTimeout(900);
  t = { oc: await oc(), on: (await chips(p)).on };
  ok("D4 · a search that finds nobody reads 0, and the pressed filter is kept", t.oc.every((n) => n === 0) && t.on === "none", J(t));
  await p.fill("#ret-search", ""); await p.waitForTimeout(900); t = await oc();
  ok("D5 · clearing the search puts the counts back", J(t) === J(o0), J([o0, t]));
  await p.context().close();

  console.log("§E — protection");
  p = await boot(1366, 768, "p4", { page: "protection" });
  t = await p.evaluate(() => [...document.querySelectorAll("#prot-tools .list-scope .seg-btn")].map((x) => x.textContent.trim()));
  const pipe = await p.evaluate(() => [...document.querySelectorAll("#board-tools .list-scope .seg-btn")].map((x) => x.textContent.trim()));
  ok("E1 · Mine, All, Unassigned — the order Pipeline uses", J(t) === J(["Mine", "All", "Unassigned"]) && J(t) === J(pipe), J([t, pipe]));
  t = await p.evaluate(() => [...document.querySelectorAll("#rate-erc-panel .segment .seg-btn")].map((x) => x.textContent.trim()));
  ok("E1b · …and Today's rate drawer", J(t) === J(["Mine", "All", "Unassigned"]), J(t));
  await p.click("#prot-scope-unassigned"); await p.waitForTimeout(500);
  ok("E2 · …and Unassigned still presses", await p.evaluate(() => protScope === "unassigned" && document.querySelector("#prot-scope-unassigned").classList.contains("scope-active")));
  t = await p.evaluate(() => { const e = document.querySelector("#prot-clawback-count"), c = getComputedStyle(e); return { cls: e.className, r: c.borderRadius, n: e.textContent, h3: !!e.closest("h3"), vis: e.checkVisibility() }; });
  ok("E3 · the clawback count is the round panel-heading count", t.vis && /^count( hot)?$/.test(t.cls) && t.r === "20px" && t.h3 && /^\d+$/.test(t.n), J(t));
  await p.context().close();

  console.log("§F — Today's bands");
  p = await boot(1366, 768, "p4", {});
  const units = await p.evaluate(() => [...document.querySelectorAll(".brief-sec-unit")].filter((e) => e.checkVisibility()).map((e, i) => { e.dataset.r155 = i; return i; }));
  t = []; for (const i of units) t.push(await contrast(p, `[data-r155="${i}"]`));
  ok("F1 · every band's row count reads at 4.5:1 or better", t.length > 0 && t.every((x) => x >= 4.5), J(t));
  ok("Z · no page errors", errs.length === 0, errs.join(" | ").slice(0, 300));
  console.log(`\nr155_C: ${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
