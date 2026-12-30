/* R155 · slice A — rows, menus, overlays, search. Real mode (?scope=default).
   §A the row ⋯ stays under the pointer and a second press shuts it, at 1366, 820 and 390; §B the case Actions menu,
   My Day's empty ⋯, the lead warning; §C search on a phone, touch sizes on a tablet; §D the bulk bar on a long list;
   §E the page stays put behind a dialog; §F Help, the assistant and Escape, toasts, stray outlines; §G the seam. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
const DESK = { width: 1366, height: 768 }, TAB = { width: 820, height: 1180 }, PHONE = { width: 390, height: 844 };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (vp, as, touch, seam) => {
    const ctx = await b.newContext({ viewport: vp, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + (seam ? "" : "&scope=default"));
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    return p;
  };
  const go = async (p, pg) => { await p.evaluate((x) => window.nav(x), pg); await p.waitForTimeout(1200); };
  const counts = (p) => p.evaluate(async () => { const n = async (t) => (await window.__mockDb.from(t).select("*")).data; return [(await n("cases")).length, (await n("clients")).length, (await n("case_tasks")).filter((x) => x.completed_at || x.done_at).length, (await n("email_queue")).map((x) => x.status).join()].join("|"); });

  console.log("§A — the row's ⋯");
  for (const [name, vp, touch] of [["1366", DESK, false], ["820 touch", TAB, true], ["390 touch", PHONE, true]]) {
    const p = await boot(vp, "p1", touch), was = await counts(p);
    for (const pg of ["dashboard", "protection", "retention", "operations"]) {
      await go(p, pg);
      const n = await p.evaluate(() => { document.querySelectorAll("[data-t155]").forEach((e) => e.removeAttribute("data-t155")); const s = [...document.querySelectorAll("details.row-one > summary")].filter((x) => x.checkVisibility()); s.forEach((x, i) => { x.dataset.t155 = i; }); return s.length; });
      const bad = [];
      for (let i = 0; i < Math.min(n, 16); i++) {
        const s = p.locator(`[data-t155="${i}"]`);
        await s.evaluate((e, k) => { e.scrollIntoView({ block: k % 2 ? "center" : "end" }); if (!(k % 2)) scrollBy(0, 100); }, i); await p.waitForTimeout(50);
        const a = await s.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
        const press = () => touch ? p.touchscreen.tap(a.x, a.y) : p.mouse.click(a.x, a.y);
        await press(); await p.waitForTimeout(110);
        const o = await s.evaluate((e, a) => {
          const d = e.parentElement, r = e.getBoundingClientRect(), m = d.querySelector(".row-more-body").getBoundingClientRect(), bar = document.querySelector("#phone-bar");
          const floor = bar && bar.checkVisibility() ? bar.getBoundingClientRect().top : innerHeight;
          const hidden = [...d.querySelectorAll(".row-more-body > *")].filter((x) => { const q = x.getBoundingClientRect(); return !x.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)); }).length;
          return { open: d.open, moved: Math.abs(r.x + r.width / 2 - a.x) > 1 || Math.abs(r.y + r.height / 2 - a.y) > 1, under: e.contains(document.elementFromPoint(a.x, a.y)), out: m.left < 0 || m.right > innerWidth || m.top < 0 || m.bottom > floor + 1, hidden };
        }, a);
        if (!o.under) { bad.push({ i, ...o }); await p.keyboard.press("Escape"); continue; }
        if (touch) await p.waitForTimeout(320);   // two taps, not a double tap
        await press(); await p.waitForTimeout(70);
        if (!o.open || o.moved || o.out || o.hidden || (await s.evaluate((e) => e.parentElement.open))) bad.push({ i, ...o });
      }
      ok(`A · ${name} · ${pg}: ⋯ does not move, its menu is whole and on screen, a second press shuts it (${n} rows)`, n > 0 && !bad.length, J(bad.slice(0, 3)));
    }
    ok(`A · ${name} · …and none of those presses wrote anything`, (await counts(p)) === was);
    if (!touch) {
      await go(p, "retention");
      const r = await p.evaluate(() => { const row = [...document.querySelectorAll(".ret-row")].find((x) => x.querySelector("details.row-one")), g = () => [...row.querySelectorAll(".row-chip, .row-fact, .row-acts > .btn")].map((e) => { const q = e.getBoundingClientRect(); return [q.x, q.y, q.width].map(Math.round).join(); }).join(" "); const w = g(); row.querySelector("details.row-one").open = true; const same = g() === w; return { same }; });
      ok("A · opening it leaves the row's chips, facts and main button exactly where they were", r.same);
      await p.keyboard.press("Escape"); const sm = p.locator("#page-retention details.row-one > summary").first(); await sm.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(100); await p.keyboard.press("Tab");
      const inside = await p.evaluate(() => !!document.activeElement.closest(".row-more-body")); await p.keyboard.press("Escape");
      ok("A · by keyboard: Enter opens, Tab goes into it, Escape shuts it and the cursor is back on ⋯", inside && (await sm.evaluate((e) => document.activeElement === e && !e.parentElement.open)));
      await go(p, "dashboard");
      const edges = await p.evaluate(() => [...new Set([...document.querySelectorAll("#briefing-list .brief-row:not(.brief-subrow)")].filter((x) => x.checkVisibility()).map((x) => { const l = x.lastElementChild; return Math.round((l.matches("details") ? l.querySelector("summary") : l).getBoundingClientRect().right); }))]);
      ok("A · Today's rows end on one right edge, ⋯ or not", edges.length === 1, J(edges));
    }
    await p.context().close();
  }

  console.log("§B — other menus, the lead warning");
  let p = await boot(DESK, "p2");
  for (const id of ["ca031", "ca001", "ca027"]) {
    await p.evaluate((i) => window.openCase(i), id); await p.waitForTimeout(1300);
    const m = await p.evaluate(() => { document.querySelector("#modal .more-actions-toggle").click(); const r = document.querySelector("#modal .more-actions-menu").getBoundingClientRect(), k = document.querySelector("#modal-backdrop").getBoundingClientRect(); return { l: Math.round(r.left - k.left), r: Math.round(innerWidth - r.right), b: Math.round(innerHeight - r.bottom) }; });
    ok(`B · ${id}: the case Actions menu is clear of the sidebar at 1366`, m.l >= 0 && m.r >= 0 && m.b >= 0, J(m));
    await p.evaluate(() => window.closeModal()); await p.waitForTimeout(300);
  }
  await p.context().close();
  p = await boot(DESK, "p4");
  ok("B · owner: no ⋯ beside My Day when its menu would be empty", await p.evaluate(() => !document.querySelector("#brief-more").checkVisibility()));
  ok("B · …and it is back as soon as something is in it", await p.evaluate(() => { const x = document.querySelector("#brief-ahead"), h = x.classList.contains("hidden"); x.classList.remove("hidden"); const v = document.querySelector("#brief-more").checkVisibility(); x.classList.toggle("hidden", h); return v; }));
  await p.context().close();
  p = await boot(DESK, "p1");
  let t = await p.evaluate(() => [...document.querySelectorAll("#briefing-list .brief-side")].filter((s) => s.checkVisibility() && s.querySelectorAll(".brief-side-acts > .btn").length > 2).map((s) => { const x = s.querySelector(".brief-side-t"); return x.scrollWidth <= x.clientWidth + 1; }));
  ok("B · a warning with three buttons is readable whole at 1366", t.length > 0 && t.every(Boolean), J(t));
  t = await p.evaluate(() => { const s = [...document.querySelectorAll("#briefing-list select.lead-adviser")].find((x) => x.checkVisibility()); return { opt: s.options[s.selectedIndex].text, note: !!s.parentElement.querySelector(".lead-rr") }; });
  ok("B · 'lightest load' is said once, in the picker", /lightest load/.test(t.opt) && !t.note, J(t));
  const mine = await boot(DESK, "p2"); ok("B · an adviser's 'defaulted to you' caption stays (held for the owner)", await mine.evaluate(() => /defaulted to you/.test((document.querySelector("#briefing-list .lead-rr") || {}).textContent || ""))); await mine.context().close();

  console.log("§D — the bulk bar on a long list");
  await go(p, "protection");
  t = await p.evaluate(async () => { document.querySelector("#prot-list .bulk-cb").click(); await new Promise((r) => setTimeout(r, 500)); const k = [...document.querySelector("#prot-list").children].map((e) => e.className); const r = document.querySelector("#prot-bulk-bar").getBoundingClientRect(); return { rows: document.querySelectorAll("#prot-list .kit-row").length, shown: [...document.querySelectorAll("#prot-list .kit-row")].filter((x) => x.checkVisibility()).length, bar: document.querySelector("#prot-bulk-bar").checkVisibility(), in: r.bottom <= innerHeight + 1, last2: k.slice(-2) }; });
  ok("D · Protection: one tick on a 29-row list shows the bulk bar, and the list stays short", t.rows > 25 && t.shown === 20 && t.bar && t.in, J(t));
  ok("D · 'Show more' sits above the bar", /list-more/.test(t.last2[0]) && /bulk-dock/.test(t.last2[1]), J(t.last2));
  await go(p, "retention");
  t = await p.evaluate(async () => { const box = document.querySelector("#ret-rates-list"), src = box.querySelector(".kit-row"); for (let i = 0; i < 30; i++) { const c = src.cloneNode(true); c.removeAttribute("id"); box.insertBefore(c, box.querySelector(":scope > .bulk-dock")); } capLists(); document.querySelector("#ret-rates-list .bulk-cb").click(); await new Promise((r) => setTimeout(r, 500)); return document.querySelector("#ret-bulk-bar").checkVisibility(); });
  ok("D · Retention past 25 rows: the bar shows there too", t);
  await p.context().close();

  console.log("§C — search on a phone, a tablet's touch sizes");
  p = await boot(PHONE, "p4", true);
  await p.evaluate(() => document.getElementById("global-search-btn").click()); await p.waitForTimeout(500); await p.fill("#palette-input", "ash"); await p.waitForTimeout(1200);
  t = await p.evaluate(() => [...document.querySelectorAll('.palette-row:not(.sel)')].filter((r) => r.querySelector('.only-call')).map((r) => ({ name: Math.round(r.querySelector(".pr-title").getBoundingClientRect().width), call: Math.round(r.querySelector('[data-quick="call"]').getBoundingClientRect().height) })));
  ok("C · a client found but not highlighted shows its name beside Call", t.length > 1 && t.every((x) => x.name > 100), J(t));
  ok("C · the quick buttons are 44px tall under a finger", await p.evaluate(() => [...document.querySelectorAll(".pr-quick .btn")].filter((x) => x.checkVisibility()).every((x) => x.offsetHeight >= 44)));
  await p.context().close();
  p = await boot(TAB, "p1", true);
  for (const pg of ["dashboard", "clients", "protection", "retention"]) {
    await go(p, pg);
    t = await p.evaluate(() => { const l = [...document.querySelectorAll(".page:not(.hidden) .row-contact-moved :is(.ret-row-tel, .row-sms-link)")].filter((x) => x.checkVisibility()); const loose = [...document.querySelectorAll(".page:not(.hidden) .row-item:not(.brief-subrow) :is(.ret-row-tel, .row-sms-link)")].filter((x) => x.checkVisibility() && x.offsetHeight < 44).length; return { n: l.length, small: l.filter((x) => x.offsetWidth < 44 || x.offsetHeight < 44).length, loose, icon: l.every((x) => { const s = x.querySelector("svg").getBoundingClientRect(), r = x.getBoundingClientRect(); return Math.abs(s.x + s.width / 2 - r.x - r.width / 2) < 3 && Math.abs(s.y + s.height / 2 - r.y - r.height / 2) < 3; }), side: document.documentElement.scrollWidth - innerWidth }; });
    ok(`C · tablet · ${pg}: Call and Text are 44px round buttons, icon centred`, t.n > 0 && !t.small && !t.loose && t.icon && t.side <= 0, J(t));
  }
  ok("C · tablet: Help and Sign out are 44px", await p.evaluate(() => ["#help-btn", "#logout-btn"].every((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })));
  await p.context().close();

  console.log("§E — the page behind a dialog, by finger");
  p = await boot(PHONE, "p4", true);
  const cdp = await p.context().newCDPSession(p);
  const swipe = async (x, y, d) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); for (let i = 1; i <= 12; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + d * i / 12 }] }); await p.waitForTimeout(16); } await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(450); };
  const Y = () => p.evaluate(() => Math.round(scrollY));
  await swipe(200, 600, -250); const y0 = await Y(); ok("E · with nothing open the page scrolls", y0 > 150, String(y0));
  await p.locator("#phone-bar button:last-child").tap(); await p.waitForTimeout(400); await swipe(200, 400, -250); await swipe(200, 740, -250);
  const yMore = await Y(); await p.keyboard.press("Escape"); await p.waitForTimeout(300); ok("E · More sheet: the page does not move, and is where it was on closing", yMore === y0 && (await Y()) === y0, J([y0, yMore, await Y()]));
  await p.locator("#phone-bar [data-bar=search]").tap(); await p.waitForTimeout(500); await swipe(200, 775, -250); const yS = await Y(); await p.locator("#palette-close-btn").tap(); await p.waitForTimeout(300); ok("E · Search: the same", yS === y0 && (await Y()) === y0, J([y0, yS, await Y()]));
  await p.locator("#assistant-fab").tap(); await p.waitForTimeout(400); ok("E · the assistant still opens and closes", await p.evaluate(() => document.querySelector("#assistant-drawer").checkVisibility())); await p.locator("#assistant-close").tap(); await p.waitForTimeout(200);
  await go(p, "diary"); const yd = await Y(); await p.locator("#new-appt-btn").tap(); await p.waitForTimeout(700);
  for (let i = 0; i < 4; i++) await swipe(100, 600, -250);
  t = await p.evaluate(() => document.querySelector("#modal-backdrop").scrollTop); ok("E · New appointment: the form scrolls, the page does not", t > 50 && (await Y()) === yd, J([t, yd, await Y()]));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400);
  await p.evaluate(() => window.openCase("ca031")); await p.waitForTimeout(1300); await p.locator("#case-more-actions-toggle").tap(); await p.waitForTimeout(300); await swipe(150, 600, -250);
  ok("E · the case Actions menu still scrolls", await p.evaluate(() => document.querySelector("#case-more-actions").scrollTop > 50));
  await p.context().close();

  console.log("§F — Help, assistant, toasts, outlines");
  p = await boot(DESK, "p4");
  await p.keyboard.press("?"); await p.waitForTimeout(400);
  t = await p.evaluate(() => ({ top: document.querySelector("#overlay-backdrop").scrollTop, on: document.activeElement.tagName, y: document.querySelector("#overlay-modal h3").getBoundingClientRect().top, o: /g o/.test(document.querySelector("#help-keys").textContent) }));
  ok("F · Help opens at its heading, with g o in the list", t.top === 0 && t.on === "H3" && t.y > 0 && t.o, J(t));
  await p.keyboard.press("Shift+Tab"); ok("F · Shift+Tab from the heading stays in Help", await p.evaluate(() => !!document.activeElement.closest("#overlay-modal"))); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  const shut = () => p.evaluate(() => ({ shut: document.querySelector("#assistant-drawer").classList.contains("hidden"), on: document.activeElement.id }));
  await p.click("#assistant-fab"); await p.keyboard.type("remind me"); await p.keyboard.press("Escape"); t = await shut(); ok("F · Escape in the assistant closes it, focus on Ask AI", t.shut && t.on === "assistant-fab", J(t));
  await p.click("#assistant-fab"); ok("F · …and the half-typed question is still there", (await p.inputValue("#chat-input")) === "remind me"); await p.click("#assistant-close"); t = await shut(); ok("F · ✕ hands focus back too", t.shut && t.on === "assistant-fab", J(t));
  await p.evaluate(() => window.openCase("ca031")); await p.waitForTimeout(1300); await p.click("#assistant-fab"); await p.click("#chat-log"); await p.keyboard.press("Escape"); t = await shut();
  ok("F · over a case, Escape closes the assistant and leaves the case open", t.shut && (await p.evaluate(() => document.querySelector("#modal").checkVisibility()))); await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok("F · the next Escape closes the case", await p.evaluate(() => !document.querySelector("#modal").checkVisibility()));
  for (const [w, h] of [[1366, 768], [1920, 1080], [820, 1180], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => window.toast("Case created for Owen Trelawney → Wayne Kellow. A welcome email is queued and a first call task is on their list for tomorrow morning.")); await p.waitForTimeout(350);
    const free = await p.evaluate(() => document.querySelector("#toast").offsetWidth);
    await p.evaluate(() => window.openClient(null)); await p.waitForTimeout(700); await p.evaluate(() => { document.querySelector("#modal-backdrop").scrollTop = 9999; window.toast("Fill in the first name and the last name, then save again — nothing has been saved."); }); await p.waitForTimeout(350);
    t = await p.evaluate(() => { const q = document.querySelector("#toast").getBoundingClientRect(); return [...document.querySelectorAll("#modal .modal-actions button")].filter((x) => x.checkVisibility()).filter((x) => { const r = x.getBoundingClientRect(); return r.right > q.left && r.left < q.right && r.bottom > q.top && r.top < q.bottom; }).map((x) => x.textContent); });
    ok(`F · ${w}: a long toast is at most 480px wide and never over a dialog's buttons`, free <= 480 && !t.length, J([free, t])); await p.evaluate(() => window.closeModal()); await p.waitForTimeout(300);
  }
  await p.setViewportSize(DESK); await p.keyboard.press("/"); await p.waitForTimeout(400);
  ok("F · the search box has no second box inside the palette", await p.evaluate(() => { const c = getComputedStyle(document.querySelector("#palette-input")); return document.activeElement.id === "palette-input" && c.boxShadow === "none" && c.outlineStyle === "none"; })); await p.keyboard.press("Escape");
  await go(p, "clients"); await p.locator("#page-clients .kit-row .t").first().focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(1300);
  ok("F · a client opened by keyboard has no browser box round the name", await p.evaluate(() => { const a = document.activeElement; return /^H[23]$/.test(a.tagName) && getComputedStyle(a).outlineStyle === "none"; }), await p.evaluate(() => document.activeElement.tagName));
  await p.context().close();

  console.log("§G — the harness seam");
  p = await boot(DESK, "p1", false, true);
  ok("G · the seam keeps its note and has no ⋯ rows", await p.evaluate(() => !document.querySelector("details.row-one") && !!document.querySelector(".lead-rr")));
  ok("Z · no page errors", errs.length === 0, errs.join(" | ").slice(0, 300));
  await b.close();
  console.log(`\nr155_A: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
