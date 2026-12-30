/* R155 · slice D — reports, operations, settings, vault, import (UI/UX review, Dec 2026). Real mode.
   §A figures sit under their headings; §B Reports on a phone; §C texts ask once; §D the import tick-all;
   §E Data health; §F Settings; §G vault; §H touch sizes; §S the harness seam. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (w, h, as, seam) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(w < 900 ? { isMobile: true, hasTouch: true } : {}) });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + (seam ? "" : "&scope=default"));
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    return p;
  };
  const nav = async (p, x, ms) => { await p.evaluate((x) => window.nav(x), x); await p.waitForTimeout(ms || 1800); };
  const tab = async (p, page, t) => { await p.evaluate(([page, t]) => [...document.querySelectorAll(page + " .page-tabs button")].find((x) => x.textContent.trim() === t).click(), [page, t]); await p.waitForTimeout(700); };
  // Every column of a table whose cells are figures (all .num) has a heading on the same side; and no plain count or pound cell is left of it.
  const columns = (p, sel) => p.evaluate((sel) => {
    const t = document.querySelector(sel); if (!t) return { missing: sel };
    const rows = [...t.rows], head = rows[0], bad = [];
    rows.slice(1).forEach((r) => { if ([...r.cells].some((c) => c.colSpan > 1)) return; [...r.cells].forEach((c, i) => {
      const txt = c.textContent.trim(); if (c.querySelector("svg") || !/^(£[\d,.]+|\d[\d,]*|\d+(\.\d+)?d|\d+%.*)$/.test(txt)) return;
      const side = getComputedStyle(c).textAlign, hs = getComputedStyle(head.cells[i]).textAlign;
      if (side !== "right" || hs !== "right") bad.push([head.cells[i].textContent.trim().slice(0, 20), txt, hs, side]);
    }); });
    return { n: rows.length, bad: bad.slice(0, 6) };
  }, sel);

  console.log("§A — figures under their headings");
  let p = await boot(1366, 768, "p4");
  await nav(p, "reports", 2500);
  let t = await columns(p, "#report-advisers table");
  ok("A1 · the scoreboard: Open, Completions, Fees banked and Banked sit under their headings", t.n > 2 && !t.bad.length, J(t));
  t = await p.evaluate(() => { const f = document.querySelector("#report-scoreboard-foot"); return { a: getComputedStyle(f.cells[1]).textAlign, n: f.cells[1].textContent.trim(), x: Math.abs(f.cells[1].querySelector("strong").getBoundingClientRect().right - (() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("#report-advisers table").rows[1].cells[1]); return r.getBoundingClientRect().right; })()) }; });
  ok("A2 · the Total is under the column it adds up", t.a === "right" && t.x < 1.5, J(t));
  await p.evaluate(() => [...document.querySelectorAll("#page-reports button")].find((x) => /Who.s using it/.test(x.textContent)).click()); await p.waitForTimeout(700);
  t = await p.evaluate(() => [...document.querySelectorAll("#report-adoption-table th")].slice(-2).map((x) => getComputedStyle(x).textAlign));
  ok("A3 · Who's using it: Cases touched and Overdue tasks head their figures", t.length === 2 && t.every((x) => x === "right"), J(t));
  const TABS = [["Pipeline MI", [["lead sources", "#report-sources table"], ["losses", "#report-losses table"], ["funnel milestones", "#report-mi-conversion table"], ["velocity", "#report-mi-velocity table"], ["forecast", "#report-mi-forecast table"]]],
    ["Money & book", [["business mix", "#report-mix table"], ["introducers", "#report-introducers table"], ["rate-end book", "#rateend-table"], ["client lifetime value", "#report-ltv table"]]]];
  for (const [tb, list] of TABS) {
    await tab(p, "#page-reports", tb); await p.waitForTimeout(700);
    for (const [n, sel] of list) {
      t = await columns(p, sel);
      const pct = (t.bad || []).filter((x) => !/Step/.test(x[0]));   // Step % shares its column with a sentence, so it stays left
      ok("A4 · " + n + ": counts and pounds are on one side", t.n > 1 && !pct.length, J(t));
    }
  }
  await tab(p, "#page-reports", "This month");
  await p.evaluate(() => [...document.querySelectorAll("#page-reports button")].find((x) => /Pipeline & outcomes/.test(x.textContent)).click()); await p.waitForTimeout(700);
  t = await columns(p, "#report-mi-scoreboard table");
  ok("A4 · pipeline scoreboard: counts and pounds are on one side", t.n > 1 && !t.bad.length, J(t));
  t = await p.evaluate(() => [...document.querySelectorAll("#month-kpis .kpi-trend, .rep-hero-trend .kpi-trend")].map((x) => getComputedStyle(x.querySelector("span")).fontSize));
  ok("A5 · “12 months” is one size in the headline and on the tiles", t.length >= 4 && new Set(t).size === 1, J(t));
  await tab(p, "#page-reports", "Referrals out"); await p.waitForTimeout(700);
  t = await p.evaluate(() => { const b = document.querySelector("#report-ref-csv"), rows = document.querySelectorAll("#report-ref-list tr.refout-row").length; return { rows, dis: b.disabled }; });
  ok("A6 · Referrals out: the CSV button is off when there is nothing to export", t.rows === 0 ? t.dis === true : t.dis === false, J(t));
  await tab(p, "#page-reports", "This month");
  t = await p.evaluate(() => document.querySelector("#report-month-panel").getBoundingClientRect().top - document.querySelector("#report-basis-fold").getBoundingClientRect().bottom);
  ok("A7 · “How these are counted” does not touch the panel under it", t >= 8, String(t));

  console.log("§C — texts ask once");
  await nav(p, "operations", 1800);
  t = await p.evaluate(() => [document.querySelector(".em-cancel"), document.querySelector(".sms-cancel")].map((x) => x && [getComputedStyle(x).borderTopColor, getComputedStyle(x).backgroundColor, getComputedStyle(x).color]));
  ok("C4 · an SMS “Cancel” looks like an email “Cancel”", t[0] && t[1] && J(t[0]) === J(t[1]), J(t));
  const queued = () => p.evaluate(async () => (await window.__mockDb.from("sms_queue").select("id").eq("status", "queued")).data.length);
  const q0 = await queued();
  await p.evaluate(() => document.querySelector("#run-sms-btn").click()); await p.waitForTimeout(700);
  t = await p.evaluate(() => { const o = document.querySelector("#overlay-modal"); return { on: o.checkVisibility(), txt: o.textContent.replace(/\s+/g, " ").trim() }; });
  ok("C1 · “Send SMS now” asks, with the number of texts", q0 > 0 && t.on && t.txt.includes(`Send ${q0} text${q0 === 1 ? "" : "s"} now?`), J([q0, t]));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok("C2 · saying no sends nothing", (await queued()) === q0);
  await p.evaluate(() => document.querySelector("#run-sms-btn").click()); await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll("#overlay-modal button")].find((x) => x.textContent.trim() === "Send")?.click()); await p.waitForTimeout(1200);
  ok("C3 · saying yes sends them", (await queued()) === 0, String(await queued()));

  console.log("§D — the import tick-all");
  await nav(p, "operations/import", 1200);
  // Two rows with a date the app will not guess at (start unticked) and one clean one.
  const analyse = async (csv) => { await p.fill("#import-text", csv); await p.click("#analyse-btn"); await p.waitForSelector("#imp-review-table"); await p.waitForTimeout(500); };
  await analyse("name,email,stage,rate end\nAnn Clean,ann@example.com,enquiry,2027-06-30\nBob Vague,bob@example.com,enquiry,01/03/2027\nCy Vague,cy@example.com,enquiry,02/03/2027");
  const st = () => p.evaluate(() => { const a = document.querySelector("#imp-all"), r = [...document.querySelectorAll(".imp-row")]; return { all: a.checked, some: a.indeterminate, rows: r.map((x) => x.checked) }; });
  const right = (s) => { const n = s.rows.filter(Boolean).length; return s.all === (n === s.rows.length) && s.some === (n > 0 && n < s.rows.length); };
  t = await st();
  ok("D1 · the heading box says what the rows say when the table opens", t.rows.length === 3 && t.rows.includes(false) && right(t), J(t));
  await p.evaluate(() => document.querySelectorAll(".imp-row").forEach((x) => { if (x.checked) x.click(); })); await p.waitForTimeout(100);
  t = await st(); ok("D2 · …none ticked, box empty", !t.all && !t.some && right(t), J(t));
  await p.evaluate(() => document.querySelector("#imp-all").click()); await p.waitForTimeout(100);
  t = await st(); ok("D3 · one press ticks every row", t.all && t.rows.every(Boolean), J(t));
  await p.evaluate(() => document.querySelectorAll(".imp-row")[1].click()); await p.waitForTimeout(100);
  t = await st(); ok("D4 · untick one and the box goes to the dash", !t.all && t.some, J(t));
  t = await p.evaluate(() => { document.querySelector("#imp-scroll").scrollLeft = 0; const r = document.querySelector("#imp-review-table").rows[0]; const c = r.cells[1].getBoundingClientRect(), e = r.cells[2].getBoundingClientRect(); return { cRight: c.right, eLeft: e.left }; });
  ok("D5 · the frozen Client column does not cover the start of Email", t.cRight <= t.eLeft + 0.5, J(t));

  console.log("§E — Data health");
  await nav(p, "operations/data", 1800);
  t = await p.evaluate(() => [...document.querySelectorAll('#page-data .kpi.dq-clickable .lbl')].filter((x) => /▾/.test(x.textContent)).map((x) => /\u00a0▾\s*$/.test(x.textContent)));
  ok("E1 · the ▾ on a tile stays with its last word", t.length > 5 && t.every(Boolean), J(t));
  await p.evaluate(() => document.querySelector("#dh-tile-milestone").click()); await p.waitForTimeout(700);
  t = await p.evaluate(() => { const r = document.querySelector("#dh-milestone-panel .kit-row"); const n = r.querySelector(".row-main, .t").getBoundingClientRect(), f = r.querySelector(".dh-fix").getBoundingClientRect(); return { h: r.getBoundingClientRect().height, same: f.top < n.bottom && f.bottom > n.top, prose: /Open each and set the date/.test(document.querySelector("#dh-milestone-panel").textContent) }; });
  ok("E2 · the date box is on the name's line (row was 103px)", t.h < 72 && t.same, J(t));
  ok("E3 · the panel no longer says to open each case", !t.prose);
  const save = async (i, v) => { await p.evaluate(([i, v]) => { const x = document.querySelectorAll("#dh-milestone-panel .dh-fix-input")[i]; x.focus(); x.value = v; }, [i, v]); await p.keyboard.press("Tab"); await p.evaluate((i) => document.querySelectorAll("#dh-milestone-panel .dh-fix-save")[i].focus(), i); await p.keyboard.press("Enter"); await p.waitForTimeout(700); };
  const second = await p.evaluate(() => document.querySelectorAll("#dh-milestone-panel .dh-fix")[1].dataset.case);
  await save(0, "2026-11-20");
  t = await p.evaluate(() => { const a = document.activeElement, f = a.closest && a.closest(".dh-fix"); return { tag: a.tagName, id: f && f.dataset.case }; });
  ok("E4 · after a save the cursor is in the next row's box", t.tag === "INPUT" && t.id === second, J(t));
  await p.evaluate(() => window.openMergeClients("cl003", "cl004", "same email address", 0.95)); await p.waitForTimeout(1200);
  t = await p.evaluate(() => { const r = [...document.querySelectorAll("#modal tr")].find((x) => /Date of birth/.test(x.textContent)); return r && r.textContent.replace(/\s+/g, " ").trim(); });
  ok("E5 · the merge shows a date of birth as the app writes dates", /\d{1,2} [A-Z][a-z]{2} \d{4}/.test(t || "") && !/\d{4}-\d{2}-\d{2}/.test(t || ""), t);
  await p.context().close();

  console.log("§F — Settings");
  p = await boot(1366, 768, "p4");
  t = await p.evaluate(() => { const n = document.querySelector("#dash-notices"), w = document.querySelector("#whatsnew-band"); if (!n.children.length || !w.checkVisibility()) return null; return w.getBoundingClientRect().top - n.getBoundingClientRect().bottom; });
  ok("F0 · Today's notice and the “New since” strip do not touch", t === null || t >= 8, String(t));
  await nav(p, "settings", 2000);
  t = await p.evaluate(() => document.querySelector("#golive-ready-fold > summary").textContent.replace(/\s+/g, " ").trim());
  ok("F1 · the ready list has both its quote marks or neither", (t.match(/“/g) || []).length === (t.match(/”/g) || []).length, t);
  const switches = (p) => p.evaluate(() => [...document.querySelectorAll("#settings-form label > .set-switch-wrap")].filter((x) => x.checkVisibility()).map((w) => { const r = document.createRange(); r.selectNodeContents(w.parentElement.firstChild); const l = r.getBoundingClientRect(), s = w.getBoundingClientRect(); return s.top >= l.bottom - 1 && Math.abs(s.left - w.parentElement.getBoundingClientRect().left) < 3; }));
  t = await switches(p); const s1 = t.length && t.every(Boolean);
  await tab(p, "#page-settings", "Automations");
  t = await switches(p);
  ok("F2 · every switch is under its own label, at the same left edge", s1 && t.length > 6 && t.every(Boolean), J(t));
  t = await p.evaluate(() => ({ link: getComputedStyle(document.querySelector("#birthday-missing-link")).color, h: [...document.querySelectorAll("#settings-form h3")].filter((x) => x.checkVisibility()).map((x) => getComputedStyle(x).fontSize + getComputedStyle(x).color) }));
  ok("F3 · “N missing” is the app's link colour, not the browser's", t.link !== "rgb(0, 0, 238)", t.link);
  ok("F4 · section headings are one size and colour", t.h.length > 3 && new Set(t.h).size === 1, J(t.h));
  await tab(p, "#page-settings", "Team & security");
  t = await p.evaluate(() => { const s = document.querySelector("#adviser-targets-save").getBoundingClientRect(), g = document.querySelector("#adviser-targets-section .settings-grid").getBoundingClientRect(); return s.top - g.bottom; });
  ok("F5 · “Save targets” does not touch the box above it", t >= 8, String(t));
  t = await p.evaluate(() => [...document.querySelectorAll(".team-row")].map((r, i, a) => ({ cut: [...r.querySelectorAll(".team-signoff")].some((x) => x.scrollHeight > x.clientHeight + 2), inner: getComputedStyle(r.querySelector(".row-item")).borderBottomWidth, outer: getComputedStyle(r).borderBottomWidth, last: i === a.length - 1 })));
  ok("F6 · a colleague's sign-off is shown whole", t.length > 2 && !t.some((x) => x.cut), J(t));
  ok("F7 · the line closes the person, not their name", t.every((x) => x.inner === "0px" && (x.last || x.outer === "1px")), J(t));
  await tab(p, "#page-settings", "Data");
  await p.waitForTimeout(800);
  t = await p.evaluate(() => { const n = document.querySelector("#firm-export-notice"), b2 = document.querySelector("#firm-export-btn").getBoundingClientRect(), l = document.querySelector(".ch-list"); return { gap: n.checkVisibility() ? b2.top - n.getBoundingClientRect().bottom : null, box: l ? [l.clientHeight, l.scrollHeight, getComputedStyle(l).overflowY] : null }; });
  ok("F8 · the export button does not touch its notice", t.gap === null || t.gap >= 8, J(t));
  ok("F9 · change history is not a box with its own scroll bar", !!t.box && t.box[1] <= t.box[0] + 1 && t.box[2] === "visible", J(t.box));

  console.log("§G — vault");
  await nav(p, "vault", 1200);
  await p.evaluate(() => [...document.querySelectorAll("#page-vault button")].find((x) => /New entry/.test(x.textContent)).click()); await p.waitForTimeout(500);
  t = await p.evaluate(() => { const l = document.querySelector(".ve-f-label"), c = document.createElement("canvas").getContext("2d"), s = getComputedStyle(l); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return { gate: document.querySelector(".ve-gate-head").textContent, need: c.measureText(l.placeholder).width, room: l.getBoundingClientRect().width - 2 - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) }; });
  ok("G1 · “Who can see this” is in plain words", !/future|today's behaviour|database/i.test(t.gate) && /every staff member/.test(t.gate), t.gate);
  ok("G2 · the field-name hint fits its box", t.need <= t.room, J(t));
  await p.context().close();
  p = await boot(1366, 768, "p1");
  await nav(p, "settings", 2000);
  t = await p.evaluate(() => { const i = document.querySelector("#settings-form input[name=company_name]"); return { dis: i.disabled, bg: getComputedStyle(i).backgroundColor, white: getComputedStyle(document.querySelector(".panel")).backgroundColor }; });
  ok("F10 · a box the administrator cannot change is grey, not white", t.dis && t.bg !== t.white && t.bg !== "rgb(255, 255, 255)", J(t));
  await p.context().close();

  console.log("§B · §H — phone");
  p = await boot(390, 844, "p4");
  await nav(p, "reports", 2500);
  t = await p.evaluate(() => { const m = document.querySelector("#report-month-panel"); const cut = [...document.querySelectorAll("#month-kpis .kpi")].filter((k) => k.scrollWidth > k.clientWidth + 1).length; return { sw: m.scrollWidth, cw: m.clientWidth, cut }; });
  ok("B1 · Monthly business fits the phone", t.sw <= t.cw && !t.cut, J(t));
  await tab(p, "#page-reports", "Service & quality");
  t = await p.evaluate(() => { const bad = []; document.querySelectorAll("#report-advocacy-panel th, #report-advocacy-panel td").forEach((c) => { if (!c.checkVisibility()) return; const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { for (const m of n.data.matchAll(/[A-Za-z]{4,}/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) bad.push(m[0]); } } }); return bad; });
  ok("B2 · no word in the Advocacy tables is split in half", !t.length, J(t));
  await nav(p, "operations", 1800);
  t = await p.evaluate(() => { const x = [...document.querySelectorAll(".email-cb")].find((y) => y.checkVisibility()); x.scrollIntoView({ block: "center" }); const r = x.getBoundingClientRect(); return [r.width, r.height]; });
  ok("H1 · an email's tick-box is 44px on a phone", t[0] >= 44 && t[1] >= 44, J(t));
  await nav(p, "vault", 1200);
  t = await p.evaluate(() => { const r = document.querySelector(".vault-more-btn").getBoundingClientRect(); return [r.width, r.height]; });
  ok("H2 · a vault row's ⋯ is 44px", t[0] >= 44 && t[1] >= 44, J(t));
  await p.evaluate(() => { document.body.insertAdjacentHTML("beforeend", '<table class="mob-cards" id="r155-card"><tbody><tr><th></th></tr><tr><td data-lbl="Clicks" class="num">12</td></tr></tbody></table>'); });
  t = await p.evaluate(() => getComputedStyle(document.querySelector("#r155-card td")).textAlign);
  ok("H3 · a figure on a phone card sits with the text, not at the far edge", t === "left", t);
  t = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  ok("H4 · nothing slides sideways", t);
  await p.context().close();

  console.log("§S — the harness seam");
  p = await boot(1366, 768, "p4", true);
  await nav(p, "operations", 1800);
  await p.evaluate(() => document.querySelector("#run-sms-btn").click()); await p.waitForTimeout(1200);
  t = await p.evaluate(async () => ({ q: (await window.__mockDb.from("sms_queue").select("id").eq("status", "queued")).data.length, o: document.querySelector("#overlay-modal").checkVisibility() }));
  ok("S1 · without scope=default the texts send with no question, as before", t.q === 0 && !t.o, J(t));
  await p.context().close();

  ok("Z · no script errors", !errs.length, J(errs.slice(0, 3)));
  console.log(`\nR155-D: ${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
