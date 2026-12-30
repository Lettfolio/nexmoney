/* R155 · slice B — the case record, the client record and their forms (review round 1). Real mode, bar §H.
   §A the header lines follow a note, a task and a logged call; §B a finished case's Documents tab and review score;
   §C one button height, icons kept with their text, the phone header on one line; §D new case: focus, title gap,
   started from a client; §E "today / tomorrow / in Nd"; §F tick-box words beside their box, 44px assign circle;
   §G icons, initials, labels, Mine's sentence, long emails; §H the harness seam. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (w, h, as, o = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(o.touch ? { isMobile: true, hasTouch: true } : {}) });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + (o.seam ? "" : "&scope=default"));
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    return p;
  };
  const tab = async (p, t) => { await p.evaluate((x) => document.querySelector(`#modal .rec-tabs [data-tab="${x}"]`).click(), t); await p.waitForTimeout(300); };
  const openCase = async (p, id, t) => { await p.evaluate((x) => window.openCase(x), id); await p.waitForFunction((x) => { const f = document.querySelector("#modal #case-form"); return f && f.dataset.caseId === x; }, id); await p.waitForTimeout(600); if (t) await tab(p, t); };
  const openClient = async (p, id, t) => { await p.evaluate((x) => window.openClient(x), id); await p.waitForSelector("#client-form", { state: "attached" }); await p.waitForTimeout(600); if (t) await tab(p, t); };
  const txt = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); return e ? e.textContent.replace(/\s+/g, " ").trim() : null; }, s);
  const header = (p) => p.evaluate(() => [...document.querySelectorAll("#cs-sticky-actions .btn")].filter((e) => e.checkVisibility() && !e.closest(".more-actions-menu")).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id, y: Math.round(r.top), h: Math.round(r.height), r: Math.round(r.right) }; }));
  // Each icon in a contact line shares a line with the link that follows it.
  const pairs = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s + " svg.ic")].map((ic) => { const box = ic.closest(s), a = [...box.querySelectorAll("a")].find((x) => ic.compareDocumentPosition(x) & 4), i = ic.getBoundingClientRect(), r = a.getClientRects()[0]; return { dy: Math.round(Math.abs((i.top + i.bottom) / 2 - (r.top + r.bottom) / 2)), dx: Math.round(r.left - i.right) }; }), sel);

  let p = await boot(1366, 768, "p2"), t;
  console.log("§A — the header follows what was just added");
  await openCase(p, "ca049", "work");
  const task0 = await txt(p, "#cs-task-val");
  await p.fill("#new-note", "Rang about the exchange date"); await p.click("#add-note-btn"); await p.waitForTimeout(500);
  t = await txt(p, "#cs-note-val");
  ok("A1 · a note shows in Last note at once", /Rang about the exchange date · just now/.test(t), t);
  await p.fill("#new-task", "Later job"); await p.fill("#new-task-due", "2031-01-15"); await p.click("#add-task-btn"); await p.waitForTimeout(500);
  t = await txt(p, "#cs-task-val");
  ok("A2 · a first task replaces “none open”", task0 === "none open" && /^Later job · due 15 Jan 2031$/.test(t), J([task0, t]));
  await p.fill("#new-task", "Sooner job"); await p.fill("#new-task-due", "2031-01-10"); await p.click("#add-task-btn"); await p.waitForTimeout(500);
  t = await txt(p, "#cs-task-val");
  ok("A3 · an earlier one takes its place", /^Sooner job · due 10 Jan 2031$/.test(t), t);
  await p.fill("#new-task", "Last job"); await p.fill("#new-task-due", "2031-02-01"); await p.click("#add-task-btn"); await p.waitForTimeout(500);
  t = await txt(p, "#cs-task-val");
  ok("A4 · a later one does not", /^Sooner job/.test(t), t);
  await p.click("#cs-logcall-btn"); await p.waitForTimeout(400);
  await p.evaluate(() => { [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "No answer").click(); });
  t = await p.evaluate(() => [...document.querySelectorAll("#overlay-modal label, #overlay-modal .cs-call-fu-lbl")].filter((e) => e.checkVisibility() && !e.querySelector("[type=checkbox]")).map((e) => { const c = getComputedStyle(e); return c.fontSize + " " + c.color + " " + c.fontWeight; }));
  ok("G1 · Log a call: every field label is one size, weight and colour", t.length >= 5 && new Set(t).size === 1, J(t));
  await p.click("#overlay-modal #cs-call-save"); await p.waitForTimeout(900);
  t = [await txt(p, "#cs-note-val"), await txt(p, "#cs-task-val")];
  ok("A5 · a logged call shows there too, with its call-back as the next task", /just now/.test(t[0]) && !/Sooner job/.test(t[1]) && /due/.test(t[1]), J(t));
  const shown = t[1];
  await openCase(p, "ca049", "work");
  t = await txt(p, "#cs-task-val");
  ok("A6 · and a fresh open says the same", t === shown, J([shown, t]));

  console.log("§B — a finished case");
  for (const id of ["ca001", "ca022"]) {
    await openCase(p, id, "work");
    t = await p.evaluate(() => { const d = document.querySelector("#case-docs"), h = document.querySelector("#modal .cs-h3-row").getBoundingClientRect(); return { inTab: !!d.closest('.rec-panel[data-tab="docs"]'), onWork: d.checkVisibility(), gaps: [...document.querySelectorAll("#modal > .panel-sub")].map((x) => Math.round(x.getBoundingClientRect().top - h.bottom)) }; });
    await tab(p, "docs");
    const d = await p.evaluate(() => { const x = document.querySelector("#case-docs"); return { open: x.open, body: x.querySelector("#case-docs-body").checkVisibility(), hint: x.querySelector("summary .cs-muted").checkVisibility() }; });
    ok(`B1 · ${id}: the checklist is in the Documents tab, open, and nowhere else`, t.inTab && !t.onWork && d.open && d.body && !d.hint, J([t, d]));
    ok(`B2 · ${id}: the lines under the title do not run into it`, t.gaps.length > 0 && t.gaps.every((g) => g >= 0), J(t.gaps));
  }

  console.log("§C — the record's header");
  await openCase(p, "ca046", "work");
  t = await header(p);
  ok("C1 · every button in the case header is 36px on a desktop", t.length >= 4 && t.every((x) => x.h === 36), J(t));
  t = await pairs(p, ".cs-contact");
  ok("C2 · each contact icon sits beside its own number or address", t.length === 2 && t.every((x) => x.dy <= 3 && x.dx >= 0 && x.dx <= 10), J(t));
  await openClient(p, "cl001", "cases");
  t = await p.evaluate(() => [...document.querySelectorAll(".client-contact-line .btn")].map((x) => [x.textContent.trim(), Math.round(x.getBoundingClientRect().height)]));
  ok("C3 · the client header has Log call and + New case, the same height", J(t) === J([["Log call", 36], ["+ New case", 36]]), J(t));
  t = await pairs(p, ".client-contact-line");
  ok("C4 · and its icons sit with their text", t.length === 2 && t.every((x) => x.dy <= 3 && x.dx <= 10), J(t));
  t = await p.evaluate(() => [...document.querySelectorAll("#modal .cl-card-icon")].map((x) => (x.querySelector("svg.ic") ? "" : x.textContent)).join(""));
  ok("G2 · the case cards carry line icons", t === "", t);

  console.log("§D — a new case");
  await p.click("#client-newcase-btn"); await p.waitForFunction(() => document.querySelector("#modal #case-form") && !document.querySelector("#modal #case-form").dataset.caseId); await p.waitForTimeout(700);
  t = await p.evaluate(() => ({ v: document.querySelector("#case-client-select").value, shown: document.querySelector("#case-client-select-combo").value, f: document.activeElement.id }));
  ok("D1 · + New case on a client opens the form with that client in it, on the property", t.v === "cl001" && /Sinclair/.test(t.shown) && /^case-prop-/.test(t.f), J(t));
  const n0 = await p.evaluate(async () => (await window.__mockDb.from("cases").select("id").eq("client_id", "cl001")).data.length);
  await p.click("#modal-save"); await p.waitForTimeout(1200);
  const n1 = await p.evaluate(async () => (await window.__mockDb.from("cases").select("id").eq("client_id", "cl001")).data.length);
  ok("D2 · and Save files it under them", n1 === n0 + 1, J([n0, n1]));
  await p.evaluate(() => { const m = document.querySelector("#modal-backdrop"); if (!m.classList.contains("hidden")) window.closeModal(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press("n"); await p.waitForSelector("#case-client-select-combo"); await p.waitForTimeout(700);
  t = await p.evaluate(() => ({ f: document.activeElement.id, gap: Math.round(document.querySelector("#case-form label").getBoundingClientRect().top - document.querySelector("#modal .cs-h3-row").getBoundingClientRect().bottom) }));
  ok("D3 · a blank one starts in the Client box", t.f === "case-client-select-combo", J(t));
  ok("D4 · with air under its title", t.gap >= 8, String(t.gap));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(300);

  console.log("§E — how far off an appointment is");
  await p.context().close();
  // The clock is pinned to 09:00 London time so "later today" exists whenever the suite runs.
  const c2 = await b.newContext({ viewport: { width: 1366, height: 768 } }); p = await c2.newPage(); p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(URL + "?as=p2&scope=default"); await p.waitForTimeout(1500);
  t = await p.evaluate(() => { const real = Date.now; Date.now = () => Date.parse("2026-12-30T09:00:00Z"); const RD = Date; window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now()); } }; const r = ["2026-12-30T10:00:00Z", "2026-12-31T08:00:00Z", "2026-12-31T18:00:00Z", "2027-01-02T09:30:00Z"].map((x) => tlWhen(x)); window.Date = RD; RD.now = real; return r; });
  ok("E1 · today with its time, tomorrow by the calendar, then in Nd", J(t) === J(["today 10:00", "tomorrow", "tomorrow", "in 3d"]), J(t));
  await c2.close();

  console.log("§F — a phone");
  p = await boot(390, 844, "p2", { touch: true });
  // An enquiry carries the diary button as well: the longest row a phone header has.
  await openCase(p, await p.evaluate(async () => { const cl = new Set((await window.__mockDb.from("clients").select("id,phone")).data.filter((x) => x.phone).map((x) => x.id)); return (await window.__mockDb.from("cases").select("id,stage,client_id")).data.find((c) => c.stage === "enquiry" && cl.has(c.client_id)).id; }), "work");
  t = await header(p);
  ok("F1 · the case header is one line of 44px buttons", t.length >= 5 && new Set(t.map((x) => x.y)).size === 1 && t.every((x) => x.h >= 44 && x.r <= 374), J(t));
  await openCase(p, "ca046", "work");
  t = await pairs(p, ".cs-contact");
  ok("F2 · the envelope is on its address's line", t.length === 2 && t.every((x) => x.dy <= 3), J(t));
  t = await p.evaluate(() => { const c = document.querySelector("#tasks-inline .chip-set"); if (!c) return null; c.scrollIntoView({ block: "center" }); const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return [[0, 0], [0, 21], [0, -21], [21, 0]].map(([a, d]) => document.elementFromPoint(x + a, y + d) === c); });
  ok("F3 · the task's assign circle takes a 44px tap", !!t && t.every(Boolean), J(t));
  t = await p.evaluate(() => { const d = document.querySelector("#case-fold-checklist"), s = d.querySelector("summary"), g = document.createRange(); g.selectNodeContents(s); const r = [...g.getClientRects()]; return Math.round(d.getBoundingClientRect().bottom - Math.max(...r.map((x) => x.bottom))); });
  ok("F4 · a closed fold keeps room under its text", t >= 6, String(t));
  await openClient(p, "cl001", "details");
  const beside = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((l) => l.checkVisibility()).map((l) => { const i = l.querySelector("input").getBoundingClientRect(), g = document.createRange(); w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT); let n = w.nextNode(); while (n && !n.nodeValue.trim()) n = w.nextNode(); g.selectNodeContents(n); const r = g.getClientRects()[0]; return Math.round(Math.abs((i.top + i.bottom) / 2 - (r.top + r.bottom) / 2)); }), sel);
  t = await beside("#modal .care-check");
  ok("F5 · Care & contact: the words are beside the box", t.length === 2 && t.every((d) => d <= 4), J(t));
  await openCase(p, "ca046", "docs");
  await p.evaluate(() => [...document.querySelectorAll("#case-docs button")].find((x) => /Add items/.test(x.textContent)).click()); await p.waitForTimeout(500);
  t = await beside("#overlay-modal label.doc-pick");
  ok("F6 · and in a dialog's list", t.length > 2 && t.every((d) => d <= 4), J(t));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(300); await p.evaluate(() => window.openCase(null)); await p.waitForSelector("#case-client-select-combo"); await p.waitForTimeout(700);
  t = await p.evaluate(() => document.activeElement.id);
  ok("F7 · a new case does not raise the keyboard on touch", t !== "case-client-select-combo", t);
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(300);
  await p.setViewportSize({ width: 360, height: 740 }); await p.evaluate(() => window.nav("clients")); await p.waitForTimeout(1000);
  t = await p.evaluate(() => [...document.querySelectorAll("#clients-list .row-fact, #page-clients .kit-row .row-fact")].filter((x) => { const g = document.createRange(); g.selectNodeContents(x); const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), edge = x.getBoundingClientRect().right + 1; let n; while ((n = w.nextNode())) { g.selectNodeContents(n); if ([...g.getClientRects()].some((r) => r.right > edge)) return true; } return false; }).map((x) => x.textContent.slice(0, 30)));
  ok("G3 · at 360 wide no client's email is cut off", t.length === 0, J(t));
  await p.context().close();

  console.log("§G — words and icons");
  p = await boot(1366, 768, "p2");
  t = await p.evaluate(() => { const d = document.createElement("div"); d.textContent = "🕰️ 🔐 🏘️ ♻️ ✆ 📉 📆 🙈 👁 ℹ️ x"; document.body.appendChild(d); iconize(d); const r = [d.querySelectorAll("svg.ic").length, d.textContent.replace(/\s+/g, "")]; d.remove(); return r; });
  ok("G4 · every leftover emoji has a line icon", t[0] === 10 && t[1] === "x", J(t));
  await p.evaluate(() => window.nav("pipeline")); await p.waitForTimeout(900);
  t = await p.evaluate(() => [...document.querySelectorAll("#board .chip")].filter((x) => x.checkVisibility()).map((c) => { const g = document.createRange(); g.selectNodeContents(c); return Math.round((c.getBoundingClientRect().width - g.getBoundingClientRect().width) * 10) / 10; }));
  ok("G5 · an adviser's initials clear their circle", t.length > 0 && t.every((x) => x >= 3.5), J([...new Set(t)]));
  await p.evaluate(() => window.nav("clients")); await p.waitForTimeout(900);
  t = await txt(p, "#client-seg-def");
  await p.evaluate(() => { const x = [...document.querySelectorAll("#page-clients .list-scope button, #page-clients .list-tools .seg-btn")].find((e) => e.textContent.trim() === "All"); x.click(); }); await p.waitForTimeout(800);
  const all = await txt(p, "#client-seg-def");
  ok("G6 · Mine says whose clients these are, All says every client", t === "Your clients." && all === "Every client on the book.", J([t, all]));
  await p.context().close();

  console.log("§H — the harness seam");
  p = await boot(1366, 768, "p2", { seam: true });
  await openCase(p, "ca046");
  t = await p.evaluate(() => ({ pair: !!document.querySelector(".contact-pair"), docs: !!document.querySelector("#modal #case-docs") }));
  await openClient(p, "cl001");
  t.btn = await p.evaluate(() => !!document.querySelector("#client-newcase-btn"));
  ok("H1 · keeps its markup and has no new button", !t.pair && t.docs && !t.btn, J(t));
  await p.context().close();

  ok("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  await b.close();
  console.log(`\nR155 B: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
