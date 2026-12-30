/* R155 · slice F — layout fixes from the second review round. Real mode.
   §A Today's warnings and tablet rows; §B records; §C Reports and Settings; §D toast and Diary; §E touch sizes. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (w, h, as, touch) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + "&scope=default");
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    return p;
  };
  const done = (p) => p.context().close();
  const nav = async (p, x, ms) => { await p.evaluate((x) => window.nav(x), x); await p.waitForTimeout(ms || 1500); };
  const press = async (p, sel, t) => { await p.evaluate(([sel, t]) => [...document.querySelectorAll(sel)].find((x) => x.textContent.trim().startsWith(t)).click(), [sel, t]); await p.waitForTimeout(700); };
  const openCase = async (p, id) => { await p.evaluate((x) => window.openCase(x), id); await p.waitForFunction((x) => { const f = document.querySelector("#modal #case-form"); return f && f.dataset.caseId === x; }, id); await p.waitForTimeout(600); };
  const sides = (p) => p.evaluate(() => [...document.querySelectorAll("#briefing-list .brief-side")].filter((e) => e.checkVisibility()).map((e) => { const t = e.querySelector(".brief-side-t"), a = e.querySelector(".brief-side-acts"), q = a && a.getBoundingClientRect(), hit = q && [...e.closest(".brief-row").children].filter((x) => !x.contains(e) && x.checkVisibility()).some((x) => { const r = x.getBoundingClientRect(); return r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top; }); return { t: t.textContent.trim().slice(0, 40), cut: t.scrollWidth - t.clientWidth, w: t.clientWidth, hit: !!hit }; }));
  let p, t;

  console.log("§A — Today");
  for (const [w, h, as, touch, min] of [[1024, 768, "p4", 0, 150], [1366, 768, "p4", 0, 150], [1366, 768, "p1", 0, 150], [1920, 1080, "p4", 0, 150], [1180, 820, "p1", 1, 120], [820, 1180, "p4", 1, 120], [390, 844, "p4", 1, 120], [360, 740, "p1", 1, 120]]) {
    p = await boot(w, h, as, touch); t = await sides(p);
    ok(`A1 · ${w}${touch ? " touch" : ""} (${as}): no warning is cut or squeezed, and its buttons cover nothing`, t.length > 5 && t.every((x) => x.cut <= 0 && x.w >= min && !x.hit), J(t.filter((x) => x.cut > 0 || x.w < min || x.hit)));
    if (w === 820) {
      t = await p.evaluate(() => [...document.querySelectorAll("#briefing-list .brief-row")].filter((r) => r.checkVisibility() && r.querySelector(":scope > .row-contact-moved") && r.querySelector(":scope > .row-more")).map((r) => { const k = [...r.children], c = r.querySelector(":scope > .row-contact-moved"), n = k[k.indexOf(c) + 1], m = r.querySelector(":scope > .row-more"); return [Math.round(n.getBoundingClientRect().left - c.getBoundingClientRect().right), Math.round(m.getBoundingClientRect().left - n.getBoundingClientRect().right), n.textContent.trim() + "@" + Math.round(c.getBoundingClientRect().left)]; }));
      ok("A2 · tablet: Call, Text, the main button and ⋯ stand together at the right of every row", t.length > 4 && t.every((x) => x[0] <= 8 && x[1] <= 8), J(t));
      ok("A3 · tablet: Call is at the same place on every row that ends Done and ⋯", new Set(t.filter((x) => /Done/.test(x[2])).map((x) => x[2])).size === 1, J(t));
    }
    if (w === 1180) {
      t = await p.evaluate(() => [...document.querySelectorAll("#briefing-list .brief-row")].filter((r) => r.checkVisibility() && r.querySelector(":scope > .row-contact-moved") && !r.querySelector(":scope > .lead-adviser")).map((r) => Math.round(r.querySelector(":scope > .row-contact-moved").getBoundingClientRect().top - r.querySelector(":scope > .row-main").getBoundingClientRect().bottom)));
      ok("A4 · tablet held sideways: the round buttons sit beside the text, not on a line of their own", t.length > 5 && t.every((x) => x < 0), J(t));
    }
    await done(p);
  }

  console.log("§B — records");
  for (const [w, h, touch] of [[1366, 768, 0], [390, 844, 1]]) {
    p = await boot(w, h, "p1", touch); await openCase(p, "ca002"); await press(p, "#modal .rec-tabs button", "History");
    const box = () => p.evaluate(() => [...document.querySelectorAll("#modal .tl-list")].filter((e) => e.checkVisibility()).map((e) => [e.clientHeight, e.scrollHeight, getComputedStyle(e).overflowY]));
    t = await box(); ok(`B1 · ${w}: the case history is on the page, not in a scrolling box`, t.length === 1 && t[0][1] > 600 && t[0][0] === t[0][1], J(t));
    await p.evaluate(() => window.openClient("cl001")); await p.waitForTimeout(1200); await press(p, "#modal .rec-tabs button", "Timeline");
    t = await box(); ok(`B2 · ${w}: so is the client's timeline`, t.length === 1 && t[0][1] > 600 && t[0][0] === t[0][1], J(t));
    t = await p.evaluate(() => { const b = document.querySelector("#modal-backdrop"); b.scrollTop = 1e6; const l = [...document.querySelectorAll("#modal .tl-list")].find((e) => e.checkVisibility()).lastElementChild.getBoundingClientRect(); return [b.scrollTop, Math.round(l.bottom), innerHeight]; });
    ok(`B3 · ${w}: the page scrolls to the last line of it`, t[0] > 300 && t[1] <= t[2], J(t));
    await done(p);
  }
  for (const [w, h, as] of [[1366, 768, "p1"], [1280, 720, "p4"], [1024, 768, "p1"]]) {
    p = await boot(w, h, as);
    for (const id of ["ca001", "ca002"]) {
      await openCase(p, id);
      t = await p.evaluate(() => { const s = document.querySelector(".cs-sticky-actions"), bs = [...s.querySelectorAll(".btn")].filter((e) => e.checkVisibility() && !e.closest(".more-actions-menu")); return { h: Math.round(s.getBoundingClientRect().height), n: bs.length, tops: [...new Set(bs.map((e) => Math.round(e.getBoundingClientRect().top)))], tome: !!s.querySelector(".ret-tome") }; });
      ok(`B4 · ${w} ${as} ${id}: a colleague's completed case has its buttons on one line`, t.tome && t.n >= 4 && t.tops.length === 1 && t.h < 90, J(t));
    }
    if (w === 1366) {
      const ids = await p.evaluate(async () => { const seen = {}; return (await window.__mockDb.from("cases").select("id,stage")).data.filter((c) => (seen[c.stage] = (seen[c.stage] || 0) + 1) === 1).map((c) => c.id); });
      const bad = [];
      for (const id of ids) { await openCase(p, id); await press(p, ".cs-sticky-actions .btn", "Actions"); const r = await p.evaluate(() => { const m = document.querySelector("#case-more-actions").getBoundingClientRect(), s = document.querySelector(".sidebar").getBoundingClientRect(); return [Math.round(m.left - s.right), Math.round(innerWidth - m.right), Math.round(innerHeight - m.bottom)]; }); if (r.some((x) => x < 0)) bad.push([id, r]); }
      ok(`B5 · the Actions menu is clear of the sidebar and on the screen at every stage (${ids.length})`, ids.length >= 7 && !bad.length, J(bad));
    }
    await done(p);
  }

  console.log("§C — Reports, Data health, Settings, Vault");
  const split = (p) => p.evaluate(() => [...document.querySelectorAll("#report-advocacy-panel th")].filter((c) => { const n = c.firstChild; if (!n || n.nodeType !== 3) return false; const r = document.createRange(); return [...n.data.matchAll(/[A-Za-z]+/g)].some((m) => { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1; }); }).map((c) => c.textContent));
  for (const [w, h, touch] of [[768, 1024, 1], [820, 1180, 1], [960, 800, 0], [1024, 768, 0], [390, 844, 1]]) {
    p = await boot(w, h, "p4", touch); await nav(p, "reports", 2200); await press(p, "#page-reports .page-tabs button", "Service"); t = await split(p);
    const s = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelectorAll("#report-advocacy-panel th").length]);
    ok(`C1 · ${w}: no Advocacy heading breaks inside a word`, !t.length && s[0] <= 0 && s[1] > 8, J([t, s])); await done(p);
  }
  p = await boot(1920, 1080, "p4"); await nav(p, "reports", 2200); await press(p, "#page-reports .page-tabs button", "Service");
  t = await p.evaluate(() => { const g = document.querySelector("#report-advocacy-grid").getBoundingClientRect(), d = document.querySelector("#adv-block-detractors").getBoundingClientRect(); return [Math.round(d.width), Math.round(g.width)]; });
  ok("C2 · with room for it, Detractor follow-ups still spans two columns", t[0] > t[1] / 2 + 10, J(t));
  await done(p);
  p = await boot(1366, 768, "p4"); await nav(p, "reports", 2200); await press(p, "#page-reports .page-tabs button", "Pipeline MI");
  t = await p.evaluate(() => { const e = document.querySelector("#report-losses th .money-basis"), h = e.closest("th"), r = document.createRange(); r.selectNodeContents(e); return Math.round(h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight) - r.getBoundingClientRect().right); });
  ok("C3 · Losses: \"(earned · never billed)\" ends where its column does", Math.abs(t) <= 1, String(t));
  await nav(p, "operations/data", 2500);
  t = await p.evaluate(() => [...document.querySelectorAll("[data-band] .lbl")].filter((l) => /[▾→]$/.test(l.textContent)).filter((l) => { const n = [...l.childNodes].filter((x) => x.nodeType === 3).pop(), r = document.createRange(); r.setStart(n, n.length - 1); r.setEnd(n, n.length); const a = r.getBoundingClientRect().top; r.setStart(n, n.length - 3); r.setEnd(n, n.length - 2); return Math.abs(a - r.getBoundingClientRect().top) > 4 || !/\u00a0[▾→]$/.test(l.textContent); }).map((l) => l.textContent));
  ok("C4 · Data health: no tile drops its ▾ or → on to a line alone", !t.length, J(t));
  await nav(p, "settings"); await press(p, "#page-settings button", "Team & security");
  t = await p.evaluate(() => [...document.querySelectorAll(".team-contact")].filter((e) => e.checkVisibility() && e.querySelector(".team-signoff")).map((e) => Math.round(e.querySelector(".team-phone").getBoundingClientRect().top - e.querySelector(".team-signoff").getBoundingClientRect().top)));
  ok("C5 · Team: every phone box is level with the top of its sign-off", t.length > 2 && t.every((x) => x === 0), J(t));
  await nav(p, "vault", 1800); await p.evaluate(() => document.querySelector("details.vault-more > summary").click()); await p.waitForTimeout(200);
  t = await p.evaluate(() => [...document.querySelectorAll("details.vault-more[open] .vault-more-menu > .btn")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return Math.round(r.getBoundingClientRect().left - e.getBoundingClientRect().left); }));
  ok("C6 · Vault: the ⋯ menu's words start at the left, like every other menu", t.length > 1 && t.every((x) => x <= 14), J(t));

  console.log("§D — toast, Diary");
  await p.evaluate(() => window.toast("Case created for Owen Trelawney → Wayne Kellow. A welcome email is queued and a first call task is on their list for tomorrow morning.")); await p.waitForTimeout(350);
  t = await p.evaluate(() => { const e = document.querySelector(".toast"); return [parseFloat(getComputedStyle(e).borderRadius), Math.round(e.getBoundingClientRect().height)]; });
  ok("D1 · a message on two lines is a rounded box, not an oval", t[1] > 50 && t[0] <= 20, J(t));
  await done(p);
  for (const w of [1366, 1280, 1263]) {   // 1263 = 1280 with a Windows scroll bar
    p = await boot(w, 720, "p1"); await nav(p, "diary", 1800); const bad = [];
    for (const v of ["agenda", "month", "week", "day"]) for (const s of [0, 1, 2]) {
      await p.evaluate(([v, s]) => document.getElementById(s ? "diary-next" : "diary-view-" + v).click(), [v, s]); await p.waitForTimeout(350);
      const r = await p.evaluate(() => [document.querySelector("#diary-title").textContent, new Set([...document.querySelectorAll("#page-diary .page-tools > *, #diary-title")].filter((e) => e.checkVisibility()).map((e) => { const b = e.getBoundingClientRect(); return Math.round((b.top + b.bottom) / 8); })).size]);
      if (r[1] > 1) bad.push([v, ...r]);
    }
    ok(`D2 · ${w}: the Diary's title and tools share one line in every view, and on the next two pages`, !bad.length, J(bad)); await done(p);
  }

  console.log("§E — touch");
  const links = (p) => p.evaluate(() => { const l = [...document.querySelectorAll("main .ret-row-tel .contact-link, main .row-sms-link")].filter((e) => e.checkVisibility()); return [l.length, l.filter((e) => { const b = e.getBoundingClientRect(); return b.height < 43.5 || b.width < 43.5; }).length, document.documentElement.scrollWidth - innerWidth]; });
  for (const [w, h] of [[1180, 820], [1366, 1024]]) {
    p = await boot(w, h, "p1", 1);
    for (const pg of ["dashboard", "clients", "protection", "retention"]) { await nav(p, pg, 1200); t = await links(p); ok(`E1 · ${w} touch, ${pg}: every Call and Text is 44px`, t[0] > 8 && !t[1] && t[2] <= 0, J(t)); }
    if (w === 1180) { await nav(p, "pipeline", 1600); await press(p, "#page-pipeline button", "All");
      t = await p.evaluate(() => { const c = document.createElement("canvas").getContext("2d"); return [...document.querySelectorAll(".card-stage-move")].filter((e) => e.checkVisibility()).map((e) => { const g = getComputedStyle(e); c.font = g.font; return Math.round(e.clientWidth - parseFloat(g.paddingLeft) - parseFloat(g.paddingRight) - c.measureText("Application").width - 18); }); });
      ok("E2 · 1180 touch: a card's stage picker has room for \"Application\"", t.length > 3 && t.every((x) => x >= 0), J(t.slice(0, 8))); }
    await done(p);
  }
  p = await boot(1366, 768, "p1"); t = await p.evaluate(() => [document.querySelectorAll(".row-contact-moved").length, [...document.querySelectorAll("#briefing-list .ret-row-tel")].filter((e) => e.checkVisibility()).length]);
  ok("E3 · a mouse at 1366 keeps the number in the text", t[0] === 0 && t[1] > 5, J(t)); await done(p);
  for (const [w, h] of [[390, 844], [820, 1180]]) {
    p = await boot(w, h, "p2", 1); await p.evaluate(() => { document.querySelector("#brief-more").open = true; });
    t = await p.evaluate(() => { const e = document.querySelector("#brief-ahead"); return [e.checkVisibility(), Math.round(e.getBoundingClientRect().height)]; });
    ok(`E4 · ${w}: "N due later" is a 44px target`, t[0] && t[1] >= 44, J(t));
    if (w === 820) {
      t = await p.evaluate(() => { const e = document.querySelector("#user-email"), h = document.querySelector("#help-btn").getBoundingClientRect(), l = document.querySelector("#logout-btn").getBoundingClientRect(), at = (r) => document.elementFromPoint(r.left + 2, r.top + r.height / 2); return { email: e.clientWidth, help: [h.width, h.height], out: [l.width, l.height], over: Math.round(h.right - l.left), edge: Math.round(l.right - document.querySelector(".sidebar").getBoundingClientRect().right), hit: [at(h).closest("button")?.id, at(l).closest("button")?.id] }; });
      ok("E5 · the sidebar email has its old room back; Help and Sign out are still 44px and do not overlap", t.email >= 115 && t.help[0] >= 44 && t.out[0] >= 44 && t.help[1] >= 44 && t.over <= 0 && t.edge <= 0 && t.hit[0] === "help-btn" && t.hit[1] === "logout-btn", J(t));
    }
    const ticks = () => p.evaluate(() => [...document.querySelectorAll("#overlay-modal label input[type=checkbox]")].filter((e) => e.checkVisibility()).map((e) => { const w = document.createTreeWalker(e.parentElement, 4), r = document.createRange(); let n; while ((n = w.nextNode()) && !n.textContent.trim()); r.selectNodeContents(n); const g = [...r.getClientRects()].find((q) => q.width > 4), c = e.getBoundingClientRect(); return [Math.round(g.left - c.right), Math.round(g.top + g.height / 2 - c.top - c.height / 2)]; }));
    await nav(p, "pipeline"); const id = await p.evaluate(async () => { const d = new Set((await window.__mockDb.from("case_documents").select("case_id")).data.map((x) => x.case_id)); return (await window.__mockDb.from("cases").select("id,stage")).data.find((c) => c.stage === "enquiry" && !d.has(c.id)).id; });
    await openCase(p, id); await p.evaluate(() => document.querySelector("#cs-advance-btn").click()); await p.waitForTimeout(800); t = await ticks();
    ok(`E6 · ${w}: a stage dialog's document ticks have air before their words`, t.length > 2 && t.every((x) => x[0] >= 6 && x[0] <= 14 && Math.abs(x[1]) <= 2), J(t));
    await p.evaluate(() => document.querySelector("#se-cancel").click()); await p.waitForTimeout(300);
    await openCase(p, "ca049"); await p.evaluate(() => document.querySelector("#cs-advance-btn").click()); await p.waitForTimeout(800); t = await ticks();
    ok(`E7 · ${w}: the completing dialog's ticks are level with their first line`, t.length > 1 && t.every((x) => x[0] >= 6 && Math.abs(x[1]) <= 2), J(t));
    await done(p);
  }
  ok("Z · no page errors", !errs.length, errs.slice(0, 2).join(" | "));
  await b.close();
  console.log(`\nR155 slice F: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
