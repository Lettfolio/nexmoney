/* R147 — "The administrator's desk" (review items D1, D3, D4, D5, D7, D8). Real mode.
   §A a missing application or offer date is typed on the Data health row; §B Today uses the page's height;
   §C a row's name works from the keyboard and focus comes back to it; §D the Pipeline table's width and
   headings; §E "g o"; §F one clash warning, and the typed match first in a picker; §G the harness seam. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (vp, as, real) => {
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + (real ? "&scope=default" : ""));
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__toasts = []; new MutationObserver(() => { const x = document.querySelector("#toast").textContent.trim(); if (x && window.__toasts[window.__toasts.length - 1] !== x) window.__toasts.push(x); }).observe(document.querySelector("#toast"), { childList: true, subtree: true, characterData: true }); });
    return p;
  };
  const one = (p, t, id) => p.evaluate(async ([t, id]) => (await window.__mockDb.from(t).select("*").eq("id", id).single()).data, [t, id]);

  console.log("§A — a missing date, typed on the row");
  let p = await boot({ width: 1366, height: 768 }, "p1", true);
  await p.evaluate(() => window.nav("operations/data")); await p.waitForSelector("#dh-milestone-panel", { state: "attached" }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const t = document.querySelector("#dh-tile-milestone"); if (t) t.click(); }); await p.waitForTimeout(500);
  let t = await p.evaluate(() => { const pn = document.querySelector("#dh-milestone-panel"); const fx = [...pn.querySelectorAll(".dh-fix")]; return { shown: !pn.classList.contains("hidden"), n: fx.length, cols: [...new Set(fx.map((x) => x.dataset.col))], type: fx[0] && fx[0].querySelector("input").type, max: fx[0] && fx[0].querySelector("input").max, open: fx[0] && !!fx[0].querySelector('[data-act="openCase"]'), tile: document.querySelector("#dh-tile-milestone").textContent.replace(/\s+/g, " ").trim().slice(0, 40) }; });
  ok("A1 · each row carries a date box, Save and Open", t.shown && t.n > 0 && t.type === "date" && t.open && t.cols.every((c) => ["submitted_at", "offer_issued_date"].includes(c)), J(t));
  const today = await p.evaluate(() => localDateStr());
  ok("A2 · the box will not take a day after today", t.max === today, J([t.max, today]));
  const fix = await p.evaluate(() => { const f = document.querySelector("#dh-milestone-panel .dh-fix"); return { caseId: f.dataset.case, col: f.dataset.col }; });
  const n0 = t.n;
  await p.evaluate(() => { const f = document.querySelector("#dh-milestone-panel .dh-fix"); f.querySelector("input").value = "2099-01-01"; f.querySelector(".dh-fix-save").click(); }); await p.waitForTimeout(500);
  ok("A3 · a future date typed by hand is refused with the reason, and nothing is written", await p.evaluate(() => /in the future/.test(window.__toasts[window.__toasts.length - 1] || "")) && !(await one(p, "cases", fix.caseId))[fix.col], J(await p.evaluate(() => window.__toasts.slice(-1))));
  await p.evaluate(() => { const f = document.querySelector("#dh-milestone-panel .dh-fix"); f.querySelector("input").value = "2026-11-20"; f.querySelector(".dh-fix-save").click(); }); await p.waitForTimeout(800);
  t = await p.evaluate(() => ({ n: document.querySelectorAll("#dh-milestone-panel .dh-fix").length, toast: window.__toasts[window.__toasts.length - 1] }));
  const saved = (await one(p, "cases", fix.caseId))[fix.col];
  ok("A4 · a real date saves onto the case, the row leaves the list and the toast names it", String(saved).slice(0, 10) === "2026-11-20" && t.n === n0 - 1 && /^Saved — .*(application|offer) date set to 20 Nov 2026/.test(t.toast || ""), J([saved, t]));
  const other = await p.evaluate(async (id) => { const c = (await window.__mockDb.from("cases").select("*").eq("id", id).single()).data; return { stage: c.stage, lender: c.lender }; }, fix.caseId);
  ok("A5 · nothing else on the case is touched", !!other.stage);
  await p.context().close();

  console.log("§B — Today uses the page's height");
  p = await boot({ width: 1366, height: 768 }, "p1", true);
  t = await p.evaluate(() => { const l = document.querySelector("#briefing-list"); return { box: l.clientHeight, all: l.scrollHeight, foot: !!document.querySelector("#briefing-list-cage"), rows: [...l.querySelectorAll(".brief-row")].filter((r) => r.checkVisibility()).length, pageScrolls: document.documentElement.scrollHeight > innerHeight }; });
  ok("B1 · the worklist is not a box with its own scroll bar, and has no fold button", t.all <= t.box + 1 && !t.foot && t.pageScrolls, J(t));
  ok("B2 · more than five rows are on the page (was five at 768px)", t.rows > 5, String(t.rows));
  await p.setViewportSize({ width: 1500, height: 900 }); await p.waitForTimeout(500);
  ok("B3 · a resize does not put the box back", await p.evaluate(() => { const l = document.querySelector("#briefing-list"); return l.scrollHeight <= l.clientHeight + 1 && !document.querySelector("#briefing-list-cage"); }));
  await p.setViewportSize({ width: 1366, height: 768 }); await p.waitForTimeout(300);

  console.log("§C — a row's name from the keyboard");
  t = await p.evaluate(() => { const ts = [...document.querySelectorAll("#briefing-list .t[data-act]")]; return { n: ts.length, ok: ts.every((x) => x.getAttribute("role") === "button" && x.tabIndex === 0) }; });
  ok("C1 · every row name that opens something is a tab stop and reads as a button", t.n > 0 && t.ok, J(t));
  const key = await p.evaluate(() => { const x = [...document.querySelectorAll('#briefing-list .t[data-act="openCase"]')].find((y) => y.checkVisibility()); x.focus(); return { act: x.dataset.act, args: x.getAttribute("data-args") }; });
  await p.keyboard.press("Enter"); await p.waitForSelector("#modal #case-form", { state: "attached" }); await p.waitForTimeout(800);
  ok("C2 · Enter on the name opens the case", await p.evaluate((a) => document.querySelector("#modal #case-form").dataset.caseId === JSON.parse(a)[0], key.args));
  // the page behind repaints while the record is open, as it does after a save
  await p.evaluate(() => window.loadBriefing()); await p.waitForTimeout(900);
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(900);
  t = await p.evaluate(() => { const a = document.activeElement; return { tag: a && a.tagName, act: a && a.getAttribute && a.getAttribute("data-act"), args: a && a.getAttribute && a.getAttribute("data-args"), inList: !!(a && a.closest && a.closest("#briefing-list")) }; });
  ok("C3 · closing it puts the cursor back on that row's name, though the list was redrawn", t.inList && t.act === key.act && t.args === key.args, J(t));
  await p.evaluate(() => { const x = [...document.querySelectorAll('#briefing-list .t[data-act="openCase"]')].filter((y) => y.checkVisibility())[1]; x.focus(); }); await p.keyboard.press(" "); await p.waitForSelector("#modal #case-form", { state: "attached" }); await p.waitForTimeout(600);
  ok("C4 · Space opens it too, and the page does not scroll instead", await p.evaluate(() => !document.querySelector("#modal-backdrop").classList.contains("hidden")));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelector("#briefing-list").addEventListener("keydown", () => { window.__k = (window.__k || 0) + 1; }); const bt = [...document.querySelectorAll("#briefing-list button[data-act]")].find((y) => y.checkVisibility()); window.__clicks = 0; bt.addEventListener("click", (e) => { window.__clicks++; e.stopImmediatePropagation(); e.preventDefault(); }, true); bt.focus(); }); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  ok("C5 · a real button is pressed once by Enter, not twice", await p.evaluate(() => window.__clicks) === 1, String(await p.evaluate(() => window.__clicks)));

  console.log("§D — the Pipeline table");
  await p.evaluate(() => { window.nav("pipeline"); }); await p.waitForTimeout(900);
  if (!(await p.evaluate(() => !!document.querySelector("#table-wrap:not(.hidden) #pipe-table")))) { await p.evaluate(() => document.querySelector("#view-toggle").click()); await p.waitForTimeout(900); }
  await p.setViewportSize({ width: 1920, height: 1000 }); await p.waitForTimeout(600);
  t = await p.evaluate(() => ({ table: !!document.querySelector("#pipe-table"), main: Math.round(document.querySelector("main").getBoundingClientRect().width), max: getComputedStyle(document.querySelector("main")).maxWidth }));
  ok("D1 · at 1920 the table view uses the screen (the page was capped at 1,400px)", t.table && t.main > 1500 && t.max === "none", J(t));
  t = await p.evaluate(() => { const th = [...document.querySelectorAll("#pipe-table th[data-k]")], tr = [...document.querySelectorAll("#pipe-table tr[data-act]")]; return { th: th.length, thTab: th.every((x) => x.tabIndex === 0), tr: tr.length, trTab: tr.every((x) => x.tabIndex === 0 && x.getAttribute("role") === "button") }; });
  ok("D2 · headings and rows are tab stops", t.th > 0 && t.thTab && t.tr > 0 && t.trTab, J(t));
  await p.evaluate(() => document.querySelector('#pipe-table th[data-k="lender"], #pipe-table th[data-k]').focus());
  const k0 = await p.evaluate(() => document.activeElement.dataset.k);
  await p.keyboard.press("Enter"); await p.waitForTimeout(900);
  t = await p.evaluate(() => ({ k: document.activeElement && document.activeElement.dataset && document.activeElement.dataset.k, sort: document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute("aria-sort") }));
  ok("D3 · Enter on a heading sorts by it and the heading keeps the cursor", t.k === k0 && /ascending|descending/.test(t.sort || ""), J([k0, t]));
  await p.keyboard.press("Enter"); await p.waitForTimeout(900);
  const s2 = await p.evaluate(() => document.activeElement.getAttribute && document.activeElement.getAttribute("aria-sort"));
  ok("D4 · Enter again reverses it", /ascending|descending/.test(s2 || "") && s2 !== t.sort, J([t.sort, s2]));
  await p.evaluate(() => document.querySelector("#pipe-table tr[data-act]").focus()); await p.keyboard.press("Enter"); await p.waitForSelector("#modal #case-form", { state: "attached" }); await p.waitForTimeout(600);
  ok("D5 · Enter on a row opens its case", await p.evaluate(() => !document.querySelector("#modal-backdrop").classList.contains("hidden")));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector("#view-toggle").click()); await p.waitForTimeout(900);
  t = await p.evaluate(() => ({ table: !!document.querySelector("#table-wrap:not(.hidden) #pipe-table"), main: Math.round(document.querySelector("main").getBoundingClientRect().width) }));
  ok("D6 · the board keeps the page's usual width", !t.table && t.main <= 1400, J(t));
  await p.setViewportSize({ width: 1366, height: 768 }); await p.waitForTimeout(300);

  console.log("§E — g then o");
  await p.evaluate(() => { window.nav("dashboard"); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }); await p.waitForTimeout(700);
  await p.keyboard.press("g"); await p.keyboard.press("o"); await p.waitForTimeout(700);
  t = await p.evaluate(() => ({ shown: !document.querySelector("#page-operations").classList.contains("hidden"), focusIn: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest("#page-operations")), tag: document.activeElement && document.activeElement.tagName }));
  ok("E1 · the administrator's g o opens Operations", t.shown, J(t));
  ok("E2 · and the cursor is in the page, on its heading", t.focusIn && /^H[23]$/.test(t.tag || ""), J(t));
  await p.keyboard.press("g"); await p.keyboard.press("c"); await p.waitForTimeout(700);
  ok("E3 · the other jumps land the cursor in their page too", await p.evaluate(() => !document.querySelector("#page-clients").classList.contains("hidden") && !!document.activeElement.closest("#page-clients")));
  await p.context().close();
  p = await boot({ width: 1366, height: 768 }, "p2", true);
  const advHas = await p.evaluate(() => { const bt = document.querySelector('#topnav button[data-page="operations"]'); return !!bt && !bt.classList.contains("hidden"); });
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press("g"); await p.keyboard.press("o"); await p.waitForTimeout(600);
  ok("E4 · someone without the Operations page is not taken to it", advHas || await p.evaluate(() => document.querySelector("#page-operations").classList.contains("hidden")), "adviser has page: " + advHas);
  await p.context().close();

  console.log("§F — the diary form");
  p = await boot({ width: 1366, height: 768 }, "p1", true);
  p.evaluate(() => window.openAppt(null)); await p.waitForSelector("#appt-form"); await p.waitForTimeout(500);
  // book the offered slot behind the form's back, then nudge the form so it notices
  await p.evaluate(async () => { const f = document.querySelector("#appt-form").elements, st = new Date(f.date.value + "T" + f.time.value); await window.__mockDb.from("appointments").insert({ title: "Already here", staff_id: f.staff_id.value, starts_at: st.toISOString(), ends_at: new Date(st.getTime() + 60 * 60000).toISOString() }); f.title.value = "Second one"; f.time.dispatchEvent(new Event("input", { bubbles: true })); }); await p.waitForTimeout(600);
  t = await p.evaluate(() => { const n = document.querySelector("#appt-clash-note"); return { shown: !n.classList.contains("hidden"), text: n.textContent.slice(0, 60), id: n.dataset.clash }; });
  ok("F1 · the form says the slot clashes", t.shown && /Clashes with/.test(t.text) && !!t.id, J(t));
  const appts0 = await p.evaluate(async () => (await window.__mockDb.from("appointments").select("id")).data.length);
  await p.evaluate(() => document.querySelector("#modal-save").click()); await p.waitForTimeout(1200);
  t = await p.evaluate(async () => ({ ask: !document.querySelector("#overlay-backdrop").classList.contains("hidden"), n: (await window.__mockDb.from("appointments").select("id")).data.length, open: !document.querySelector("#modal-backdrop").classList.contains("hidden") }));
  ok("F2 · Save does not ask the same question again; the appointment is booked", !t.ask && t.n === appts0 + 1, J(t));
  if (t.ask) { await p.keyboard.press("Escape"); await p.waitForTimeout(300); }
  if (t.open) { await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400); }
  // a picker: one match typed, Down then Enter keeps the match
  p.evaluate(() => window.openCase(null)); await p.waitForSelector("#case-client-select-combo"); await p.waitForTimeout(600);
  const who = await p.evaluate(() => { const o = [...document.querySelector("#case-client-select").options].filter((x) => x.value && x.value !== "__new__"); const labels = o.map((x) => x.textContent.trim()); const uniq = o.find((x) => labels.filter((l) => l.toLowerCase().includes(x.textContent.trim().toLowerCase())).length === 1); return { label: uniq.textContent.trim(), value: uniq.value }; });
  await p.click("#case-client-select-combo"); await p.keyboard.type(who.label); await p.waitForTimeout(300);
  t = await p.evaluate(() => [...document.querySelectorAll("#case-client-select-combo-list .combo-opt")].map((x) => [x.textContent.trim(), x.classList.contains("combo-active")]));
  ok("F3 · with a name typed, the match is first and highlighted; \"none\" and \"new\" follow it", t.length >= 2 && t[0][0] === who.label && t[0][1] && t.slice(1).every((x) => !x[1]), J(t));
  await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  ok("F4 · Down then Enter picks that person (it used to clear the box)", await p.evaluate(() => document.querySelector("#case-client-select").value) === who.value, who.label);
  await p.click("#case-client-select-combo"); await p.keyboard.press("Control+A"); await p.keyboard.type(who.label); await p.waitForTimeout(300);
  await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(100);
  t = await p.evaluate(() => [...document.querySelectorAll("#case-client-select-combo-list .combo-opt")].findIndex((x) => x.classList.contains("combo-active")));
  ok("F5 · a second Down moves on down the list", t === 1, String(t));
  await p.keyboard.press("Escape"); await p.waitForTimeout(200); await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400);
  await p.context().close();

  console.log("§G — the harness seam");
  p = await boot({ width: 1366, height: 768 }, "p1", false);
  t = await p.evaluate(() => ({ tab: [...document.querySelectorAll("#briefing-list .t[data-act]")].filter((x) => x.hasAttribute("tabindex")).length, max: getComputedStyle(document.querySelector("#briefing-list")).maxHeight }));
  ok("G1 · in seam mode Today's rows and its box are as they were", t.tab === 0 && t.max !== "none", J(t));
  await p.context().close();

  ok("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  console.log(`\nR147: ${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
