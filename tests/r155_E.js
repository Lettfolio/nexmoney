/* R155 · slice E — behaviour after round 2. Real mode (?scope=default) unless said.
   §A a ⋯ menu that fits neither way scrolls inside itself, Vault's too, and Snooze shuts with it; §B Cancel on a client's
   "+ New case", the quiet client box; §C the phone's Back over Search, More and Help; §D where the cursor goes after Done,
   Clear and Snooze; §E words and buttons on a Not proceeding case; §G the seam. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (w, h, as, touch, seam) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + (seam ? "" : "&scope=default"));
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    return p;
  };
  const go = async (p, pg) => { await p.evaluate((x) => window.nav(x), pg); await p.waitForTimeout(1100); };
  const vis = (p, q) => p.evaluate((x) => { const e = document.querySelector(x); return !!e && e.checkVisibility(); }, q);
  const data = (p) => p.evaluate(async () => { const out = []; for (const t of ["cases", "clients", "case_tasks", "case_notes", "email_queue", "website_leads"]) { const r = await window.__mockDb.from(t).select("*"); out.push(JSON.stringify(r.data || [])); } return out.join("|"); });
  let p, t;

  console.log("§A — a menu with no room either way");
  for (const [w, h] of [[844, 390], [390, 664], [360, 600]]) {
    p = await boot(w, h, "p1", true); const was = await data(p); let capped = 0;
    for (const pg of ["dashboard", "protection", "retention"]) {
      await go(p, pg);
      const n = await p.evaluate((id) => { const s = [...document.querySelectorAll(`#page-${id} details.row-one > summary`)].filter((x) => x.checkVisibility()); s.forEach((x, i) => { x.dataset.t155 = id + i; }); return s.length; }, pg);
      const bad = [];
      for (let i = 0; i < Math.min(n, 12); i++) {
        const s = p.locator(`[data-t155="${pg}${i}"]`);
        await s.evaluate((e, k) => e.scrollIntoView({ block: ["center", "start", "end"][k % 3] }), i); await p.waitForTimeout(60);
        const a = await s.evaluate((e) => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return { x, y, sy: scrollY, hit: e.contains(document.elementFromPoint(x, y)) }; });
        if (!a.hit) continue;   // under the bar or the fixed header: nobody can tap it there
        await p.touchscreen.tap(a.x, a.y); await p.waitForTimeout(130);
        const o = await s.evaluate((e, a) => {
          const d = e.parentElement, r = e.getBoundingClientRect(), box = d.querySelector(".row-more-body"), m = box.getBoundingClientRect(), bar = document.querySelector("#phone-bar");
          const floor = bar && bar.checkVisibility() ? bar.getBoundingClientRect().top : innerHeight, kids = [...box.children].filter((x) => x.checkVisibility()), last = kids[kids.length - 1];
          box.scrollTop = 9999; const q = last.getBoundingClientRect(), reach = last.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)); box.scrollTop = 0;
          return { open: d.open, moved: Math.abs(r.y + r.height / 2 - a.y) > 1 || scrollY !== a.sy, under: e.contains(document.elementFromPoint(a.x, a.y)), out: m.top < 0 || m.bottom > floor + 1 || m.left < 0 || m.right > innerWidth, reach, tight: box.classList.contains("tight") };
        }, a);
        if (o.tight) capped++;
        await p.waitForTimeout(320); await p.touchscreen.tap(a.x, a.y); await p.waitForTimeout(120);
        const shut = !(await s.evaluate((e) => e.parentElement.open)) && !(await vis(p, "#modal")) && !(await vis(p, "#overlay-modal"));
        if (!o.open || o.moved || !o.under || o.out || !o.reach || !shut) { bad.push({ i, ...o, shut }); await p.keyboard.press("Escape"); await p.waitForTimeout(200); await p.keyboard.press("Escape"); }
      }
      ok(`A · ${w}x${h} · ${pg}: ⋯ stays put, the last entry can be reached, a second tap shuts it (${n} rows)`, n > 0 && !bad.length, J(bad.slice(0, 3)));
    }
    ok(`A · ${w}x${h}: some menus did have to be capped, and nothing was written`, capped > 0 && (await data(p)) === was, String(capped));
    if (h === 390) {
      await go(p, "dashboard");
      t = await p.evaluate(async () => {
        const wait = (n) => new Promise((r) => setTimeout(r, n));
        for (const d of [...document.querySelectorAll("#briefing-list details.row-one")].filter((x) => x.checkVisibility() && x.querySelector("details.snooze-menu"))) {
          d.querySelector("summary").scrollIntoView({ block: "center" }); d.open = true; await wait(60);
          const box = d.querySelector(".row-more-body"), sn = d.querySelector("details.snooze-menu");
          if (!box.classList.contains("tight")) { box.style.maxHeight = "90px"; box.classList.add("tight"); }
          sn.open = true; await wait(60);
          const m = box.getBoundingClientRect(), hidden = [...sn.querySelectorAll("button, input")].filter((x) => { x.scrollIntoView({ block: "nearest" }); const q = x.getBoundingClientRect(); return q.left < m.left || q.right > m.right + 1 || q.width < 20; }).length;
          d.open = false; return { hidden, n: sn.querySelectorAll("button, input").length };
        }
        return null;
      });
      ok("A · Snooze inside a capped menu: every choice can be scrolled to", !!t && t.n === 4 && !t.hidden, J(t));
    }
    await p.context().close();
  }
  for (const [w, h] of [[390, 844], [360, 740], [820, 1180], [844, 390]]) {
    p = await boot(w, h, "p4", true); await go(p, "vault"); await p.evaluate(() => scrollTo(0, 99999)); await p.waitForTimeout(150);
    const s = p.locator("#vault-list .vault-more-btn").last(), a = await s.boundingBox(); await p.touchscreen.tap(a.x + a.width / 2, a.y + a.height / 2); await p.waitForTimeout(200);
    t = await p.evaluate(() => { const d = [...document.querySelectorAll("#vault-list details.vault-more")].pop(), x = d.querySelector(".vault-del"), q = x.getBoundingClientRect(), bar = document.querySelector("#phone-bar"), f = bar.checkVisibility() ? bar.getBoundingClientRect().top : innerHeight; return { open: d.open, clear: q.bottom <= f, hit: x.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)), y: Math.round(d.querySelector("summary").getBoundingClientRect().y) }; });
    ok(`A · Vault ${w}x${h}: Delete on the last entry is clear of the bottom and can be tapped`, t.open && t.clear && t.hit && Math.abs(t.y - a.y) <= 1, J([t, a.y]));
    await p.context().close();
  }
  p = await boot(1366, 768, "p1");
  t = await p.evaluate(async () => {
    const wait = (n) => new Promise((r) => setTimeout(r, n)), d = [...document.querySelectorAll("#briefing-list details.row-one")].find((x) => x.checkVisibility() && x.querySelector("details.snooze-menu")), sn = d.querySelector("details.snooze-menu");
    d.querySelector("summary").focus(); d.open = true; await wait(60); sn.open = true; await wait(60);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); await wait(60);
    const shut = !d.open; d.open = true; await wait(60); const again = sn.open; d.open = false; return { shut, again };
  });
  ok("A · Snooze is shut when its ⋯ is opened again after Escape", t.shut && !t.again, J(t));

  console.log("§B — a new case from a client, and the client box");
  await go(p, "clients");
  const row = p.locator("#page-clients .kit-row .t").nth(2), rowKey = await row.getAttribute("data-args"), clientId = JSON.parse(rowKey)[0];
  const openForm = async () => { await p.click("#client-newcase-btn"); await p.waitForFunction(() => { const f = document.querySelector("#modal #case-form"); return f && !f.dataset.caseId; }); await p.waitForTimeout(600); };
  const back = async () => { await p.waitForTimeout(1500); return p.evaluate((id) => ({ client: !!document.querySelector("#modal #client-form") && document.querySelector("#modal").checkVisibility(), hash: location.hash === "#client/" + id, on: document.activeElement.id, title: document.title }), clientId); };
  const good = (x) => x.client && x.hash && x.on === "client-newcase-btn" && !/^NexMoney/.test(x.title);
  await row.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(1400);
  await openForm(); await p.click("#modal-cancel"); t = await back(); ok("B · Cancel goes back to the client, on + New case", good(t), J(t));
  if (!good(t)) { await p.evaluate((i) => window.openClient(i), clientId); await p.waitForTimeout(1200); }
  await openForm(); await p.keyboard.press("Escape"); t = await back(); ok("B · so does Escape", good(t), J(t));
  if (!good(t)) { await p.evaluate((i) => window.openClient(i), clientId); await p.waitForTimeout(1200); }
  await openForm(); await p.click("#modal .modal-close"); t = await back(); ok("B · and ✕", good(t), J(t));
  if (!good(t)) { await p.evaluate((i) => window.openClient(i), clientId); await p.waitForTimeout(1200); }
  await openForm(); await p.goBack().catch(() => {}); t = await back(); ok("B · and the browser's Back", good(t), J(t));
  if (!good(t)) { await p.evaluate((i) => window.openClient(i), clientId); await p.waitForTimeout(1200); }
  await openForm(); await p.fill('#case-form [name="lender"]', "Halifax").catch(() => p.evaluate(() => { document.querySelector('#case-form [name="lender"]').value = "Halifax"; }));
  await p.click("#modal-cancel"); await p.waitForTimeout(500);
  const asked = await vis(p, "#overlay-modal"); await p.click("#ovl-confirm-cancel"); await p.waitForTimeout(300);
  const kept = await p.evaluate(() => (document.querySelector('#case-form [name="lender"]') || {}).value);
  await p.click("#modal-cancel"); await p.waitForTimeout(500); await p.click("#ovl-confirm-ok"); t = await back();
  ok("B · with something typed it asks; Keep editing keeps it, Discard goes back to the client", asked && kept === "Halifax" && good(t), J([asked, kept, t]));
  await p.keyboard.press("Escape"); await p.waitForTimeout(1200);
  t = await p.evaluate(() => ({ up: document.querySelector("#modal").checkVisibility(), hash: location.hash, args: document.activeElement.getAttribute("data-args") }));
  ok("B · closing the client then lands on its row in the list", !t.up && t.hash === "#clients" && t.args === rowKey, J(t));
  await row.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(1300); await openForm(); await p.click("#modal-save"); await p.waitForTimeout(1800);
  t = await p.evaluate(() => ({ id: (document.querySelector("#modal #case-form") || { dataset: {} }).dataset.caseId, up: document.querySelector("#modal").checkVisibility() }));
  ok("B · Save still opens the new case", t.up && !!t.id, J(t)); await p.keyboard.press("Escape"); await p.waitForTimeout(900);
  ok("B · …and closing that one does not bring the client back", !(await vis(p, "#modal")));

  const list = () => p.evaluate(() => { const l = document.querySelector("#case-client-select-combo-list"); return { on: document.activeElement.id, open: !!l && !l.classList.contains("hidden"), up: document.querySelector("#modal").checkVisibility() }; });
  const blank = async () => { await p.evaluate(() => { document.activeElement.blur(); window.openCase(null); }); await p.waitForSelector("#case-client-select-combo"); await p.waitForTimeout(600); };
  await blank(); t = await list(); ok("B · a blank new case has its cursor in the client box and the list shut", t.on === "case-client-select-combo" && !t.open, J(t));
  await p.keyboard.press("Escape"); await p.waitForTimeout(600); t = await list(); ok("B · one Escape closes it", !t.up, J(t));
  if (t.up) await p.evaluate(() => window.closeModal());
  await blank(); await p.keyboard.press("ArrowDown"); const down = await list(); await p.keyboard.press("Escape"); const e1 = await list(); await p.keyboard.type("Rub"); const typed = await list();
  ok("B · ↓ opens the list, Escape shuts only the list, typing opens it", down.open && !e1.open && e1.up && typed.open, J([down, e1, typed]));
  await p.keyboard.press("Escape"); await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400);
  await blank(); await p.click("#case-client-select-combo"); await p.waitForTimeout(80); t = await list(); ok("B · a click opens it too", t.open, J(t));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400); await p.context().close();

  console.log("§C — Back on a phone, with something in front");
  p = await boot(390, 844, "p4", true); await go(p, "retention"); await go(p, "clients");
  await p.evaluate(() => scrollTo(0, 220)); await p.waitForTimeout(200);
  const at = () => p.evaluate(() => ({ hash: location.hash, y: Math.round(scrollY), page: [...document.querySelectorAll(".page")].filter((e) => e.checkVisibility()).map((e) => e.id)[0], pal: document.querySelector("#palette-backdrop").checkVisibility(), over: document.querySelector("#overlay-modal").checkVisibility(), lock: getComputedStyle(document.documentElement).overflowY }));
  const y0 = (await at()).y, still = (x) => x.hash === "#clients" && x.page === "page-clients" && !x.pal && !x.over && x.lock !== "hidden" && x.y === y0;
  for (const [name, open] of [["Search", async () => { await p.locator("#phone-bar [data-bar=search]").tap(); await p.waitForTimeout(300); await p.keyboard.type("ash"); }], ["More", () => p.locator("#phone-bar [data-bar=more]").tap()], ["Help", () => p.evaluate(() => openHelpPanel())]]) {
    await open(); await p.waitForTimeout(500); const up = await at(); await p.goBack({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(900); t = await at();
    ok(`C · Back closes ${name} and leaves the page where it was`, (up.pal || up.over) && y0 > 100 && still(t), J([y0, t]));
    if (!still(t)) { await p.evaluate(() => { const x = document.querySelector("#palette-close-btn"); if (x.checkVisibility()) x.click(); }); await go(p, "clients"); await p.evaluate(() => scrollTo(0, 220)); await p.waitForTimeout(200); }
  }
  await p.goBack({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(900); t = await at(); ok("C · and the next Back goes to the page before", t.page === "page-retention", J(t));
  await p.locator("#phone-bar [data-bar=search]").tap(); await p.waitForTimeout(300); await p.fill("#palette-input", "ash"); await p.waitForTimeout(1100); await p.locator(".palette-row").first().tap(); await p.waitForTimeout(1400);
  const rec = await vis(p, "#modal"); await p.goBack({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(900); t = await at();
  ok("C · a record opened from Search closes on one Back, to the same page", rec && !(await vis(p, "#modal")) && t.page === "page-retention" && !t.pal, J([rec, t]));
  await p.context().close();

  console.log("§D — the cursor after a row's action");
  p = await boot(1366, 768, "p1");
  // The row's first control and the one below it, then the verb pressed by keyboard.
  const act = async (sel, inMenu, keys) => {
    const w = await p.evaluate(([sel, inMenu]) => {
      const rows = [...document.querySelectorAll("#briefing-list .brief-row:not(.brief-subrow)")].filter((x) => x.checkVisibility()), first = (r) => r && [...r.querySelectorAll('a[href], button, [tabindex="0"]')].find((x) => x.checkVisibility()), k = (e) => e && (e.dataset.act + e.dataset.args);
      const el = [...document.querySelectorAll("#briefing-list " + sel)].find((x) => { const r = x.closest(".brief-row"); return !r.classList.contains("brief-subrow") && rows.includes(r) && !!x.closest("details.row-one") === inMenu && !r.querySelector(".brief-side"); }); if (!el) return null;
      const r = el.closest(".brief-row"), i = rows.indexOf(r); document.querySelectorAll("[data-e155]").forEach((x) => x.removeAttribute("data-e155"));
      const d = el.closest("details.row-one"); if (d) d.open = true; const s = el.closest("details.snooze-menu"); if (s) s.open = true; el.dataset.e155 = "1"; el.focus();
      return { own: k(first(r)), next: k(first(rows[i + 1])), n: rows.length, on: document.activeElement === el };
    }, [sel, inMenu]);
    if (!w) return null;
    for (const x of keys || ["Enter"]) { await p.keyboard.press(x); await p.waitForTimeout(x === "Enter" ? 1300 : 60); }
    const now = await p.evaluate(() => { const a = document.activeElement; return { on: a.dataset && a.dataset.act ? a.dataset.act + a.dataset.args : a.tagName, row: !!a.closest("#briefing-list .brief-row"), modal: document.querySelector("#modal").checkVisibility() }; });
    return { ...w, now };
  };
  t = await act('[data-act="briefDone"]', false); ok("D · Done on a task: the cursor is on the next row", !!t && t.on && t.now.on === t.next, J(t));
  t = await act('[data-act="snoozeTask"]', true); ok("D · Snooze, inside ⋯: the same", !!t && t.on && t.now.on === t.next, J(t));
  t = await p.evaluate(() => { const el = [...document.querySelectorAll('#briefing-list .brief-side [data-act="wtDoneAlert"]')].find((x) => x.checkVisibility()); const r = el.closest(".brief-row"), f = [...r.querySelectorAll('a[href], button, [tabindex="0"]')].find((x) => x.checkVisibility()); el.focus(); return f.dataset.act + f.dataset.args; });
  await p.keyboard.press("Enter"); await p.waitForTimeout(1500);
  const cl = await p.evaluate(() => { const a = document.activeElement; return { on: a.dataset.act ? a.dataset.act + a.dataset.args : a.tagName }; }); ok("D · Clear on a warning: the row still stands, so the cursor stays on it", cl.on === t, J([t, cl]));
  t = await p.evaluate(() => { const l = document.querySelector("#briefing-list"), b = [...l.querySelectorAll('[data-act="briefDone"]')].find((x) => x.checkVisibility()); b.focus(); const k = b.dataset.args; window.scrollTo(0, 60); renderBriefing(); return { same: document.activeElement.dataset.args === k && document.activeElement.isConnected, y: scrollY }; });
  ok("D · a refresh of the list leaves the cursor on the button it was on, and the page still", t.same && t.y === 60, J(t));
  t = await p.evaluate(() => { document.activeElement.blur(); renderBriefing(); return document.activeElement.tagName; }); ok("D · a refresh takes no cursor that was not in the list", t === "BODY", t);
  await p.evaluate(async () => { const c = (await window.__mockDb.from("cases").select("*").eq("id", "ca046")).data[0]; await window.__mockDb.from("case_tasks").insert([{ case_id: c.id, title: "One", due_date: "2027-02-01" }, { case_id: c.id, title: "Two", due_date: "2027-02-02" }]); await window.openCase("ca046"); }); await p.waitForTimeout(900);
  const tick = p.locator('#tasks-inline [data-act="doneTaskInCase"]'); let left = await tick.count(); await tick.first().focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(1500);
  t = await p.evaluate(() => document.activeElement.dataset.act || document.activeElement.textContent); ok("D · a task ticked on a case: the cursor is on the next task, not on Advance", left > 1 && t === "doneTaskInCase" && (await tick.count()) === left - 1, J([left, t]));
  for (left = await tick.count(); left > 0; left--) { await tick.first().focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(1400); }
  t = await p.evaluate(() => document.activeElement.textContent); ok("D · …and on the Tasks heading after the last one", t === "Tasks", t);
  await p.context().close();
  p = await boot(820, 1180, "p1", true);
  await p.evaluate(() => { const x = [...document.querySelectorAll('#briefing-list [data-act="briefDone"]')].find((e) => e.checkVisibility()); x.focus(); x.click(); }); await p.waitForTimeout(1300);
  t = await p.evaluate(() => document.activeElement.tagName); ok("D · on touch the cursor is left alone", t === "BODY", t); await p.context().close();

  console.log("§E — words and buttons");
  p = await boot(1366, 768, "p1");
  for (const [id, has] of [["ca022", true], ["ca025", false]]) {
    await p.evaluate((i) => window.openCase(i), id); await p.waitForTimeout(1300);
    t = await p.evaluate(() => ({ solid: [...document.querySelectorAll("#cs-sticky-actions .btn-primary")].filter((x) => x.checkVisibility()).map((x) => x.id), link: !!document.querySelector(".case-lost-banner a"), btn: document.querySelector("#act-record-reason").checkVisibility(), hist: [...document.querySelectorAll("#modal .tl-item, #case-events-list > *")].map((x) => x.textContent).filter((x) => /Stage: /.test(x)).join() }));
    ok(`E · Not proceeding, reason ${has ? "recorded" : "missing"}: no link in the red line, one solid button`, !t.link && t.btn && J(t.solid) === J([has ? "cs-logcall-btn" : "act-record-reason"]), J(t));
    ok("E · its history says the stage in words", /Stage: /.test(t.hist) && !/Stage: [a-z]/.test(t.hist) && !/_/.test((t.hist.match(/Stage: \w+/g) || []).join()), t.hist.slice(0, 200));
  }
  await p.click("#act-record-reason"); await p.waitForTimeout(400); ok("E · Record reason still asks for it", await vis(p, "#overlay-modal")); await p.context().close();

  console.log("§G — the harness seam");
  p = await boot(1366, 768, "p1", false, true); await p.evaluate(() => window.openCase("ca022")); await p.waitForTimeout(1300);
  ok("G · keeps its link and both buttons", await p.evaluate(() => !!document.querySelector(".case-lost-banner a") && document.querySelectorAll("#cs-sticky-actions .btn-primary").length >= 2)); await p.context().close();

  console.log("§H — a browser without checkVisibility");
  p = await boot(390, 844, "p2", true, false); const n0 = errs.length;
  await p.evaluate(() => { delete Element.prototype.checkVisibility; });
  const h = await p.evaluate(async () => { const d = [...document.querySelectorAll("#briefing-list details.row-more")].find((x) => x.offsetParent); d.querySelector("summary").click(); await new Promise((r) => setTimeout(r, 400)); const r = d.querySelector(".row-more-body").getBoundingClientRect(); const bar = document.querySelector("#phone-bar").getBoundingClientRect(); return { open: d.open, inView: r.height > 0 && r.top >= 0 && r.bottom <= bar.top + 1 }; });
  ok("H · the row menu still opens and is placed above the bottom bar", h.open && h.inView && errs.length === n0, JSON.stringify(h) + " " + errs.slice(n0).join("|").slice(0, 200)); await p.context().close();

  ok("Z · no page errors", errs.length === 0, errs.join(" | ").slice(0, 300));
  await b.close();
  console.log(`\nr155_E: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
