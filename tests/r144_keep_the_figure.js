/* R144 — "Never lose a typed figure" (review items S1, S3). Real mode.
   §A a case field whose write fails is marked, kept, guarded on close and retried; §B the same on a client;
   §C a save inside a record does not reload the pages behind it until the record closes. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
  await p.goto("http://localhost:8099/admin/mock.html?as=p4&scope=default");
  await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(700);
  /* The seam for a dead connection: writes to one table answer as supabase-js does when fetch throws; reads and
     rpc calls are counted by name. */
  await p.evaluate(() => {
    window.__dead = null; window.__calls = [];
    const from = db.from.bind(db), rpc = db.rpc.bind(db), lost = { data: null, error: { message: "TypeError: Failed to fetch" } };
    db.rpc = (n, a) => { window.__calls.push("rpc:" + n); return rpc(n, a); };
    window.__updates = [];
    db.from = (t) => { window.__calls.push("from:" + t); const q = from(t), u = q.update.bind(q); q.update = (row) => { window.__updates.push([t, row]); return window.__dead === t ? { eq: () => ({ eq: () => ({ select: () => Promise.resolve(lost) }) }) } : u(row); }; return q; };
    window.__toasts = []; new MutationObserver(() => { const x = document.querySelector("#toast").textContent.trim(); if (x && window.__toasts[window.__toasts.length - 1] !== x) window.__toasts.push(x); }).observe(document.querySelector("#toast"), { childList: true, subtree: true, characterData: true });
  });
  const openCase = async () => { await p.evaluate(() => window.nav("pipeline")); await p.waitForTimeout(900); await p.evaluate(() => { const a = [...document.querySelectorAll("#page-pipeline button")].find((x) => x.textContent.trim() === "All"); if (a) a.click(); }); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector("#board .card").click()); await p.waitForTimeout(1500); await p.evaluate(() => [...document.querySelectorAll("#modal .rec-tabs > button")].find((x) => x.dataset.tab === "details").click()); await p.waitForTimeout(500); };
  const mark = (sel, name) => p.evaluate(([s, n]) => { const f = document.querySelector(s).elements[n], lab = f.closest("label"), m = lab.querySelector(".unsaved-msg"), t = lab.querySelector(".saved-msg"); return { mark: m ? m.textContent : null, role: m && m.getAttribute("role"), tick: !!t, value: f.value, flag: document.querySelector(s).dataset.unsaved || null }; }, [sel, name]);
  const type = async (sel, v) => { await p.fill(sel, v); await p.keyboard.press("Tab"); await p.waitForTimeout(700); };

  console.log("§A — a case field that fails to save");
  await openCase();
  const caseId = await p.evaluate(() => location.hash.replace(/^#case\//, ""));
  await p.evaluate(() => { window.__dead = "cases"; window.__toasts.length = 0; });
  await type('#case-form [name="loan_amount"]', "234567");
  let t = await mark("#case-form", "loan_amount");
  ok("A1 · the field is marked \"Not saved — retry\" and keeps what was typed", t.mark === "Not saved — retry" && t.role === "alert" && t.value === "234567" && t.flag === "1" && !t.tick, J(t));
  t = await p.evaluate(() => window.__toasts.slice());
  ok("A2 · one plain sentence, not a fetch error", t.length === 1 && /^No connection/.test(t[0]) && !/TypeError|fetch/i.test(t[0]), J(t));
  t = await p.evaluate(async (id) => (await window.__mockDb.from("cases").select("loan_amount").eq("id", id).single()).data.loan_amount, caseId);
  ok("A3 · nothing was written", t !== 234567, String(t));
  await type('#case-form [name="property_value"]', "456789");
  t = await p.evaluate(() => ({ toasts: window.__toasts.length, marks: document.querySelectorAll("#case-form .unsaved-msg").length }));
  ok("A4 · a second failure marks its field and raises no second toast", t.toasts === 1 && t.marks === 2, J(t));
  await p.keyboard.press("Escape"); await p.waitForTimeout(700);
  t = await p.evaluate(() => ({ record: document.querySelector("#modal").checkVisibility(), ask: /Discard your unsaved changes/.test(document.body.innerText) }));
  ok("A5 · closing the record asks first", t.record && t.ask, J(t));
  await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Keep editing").click()); await p.waitForTimeout(400);
  t = await p.evaluate(() => { [...document.querySelectorAll("#modal .rec-tabs > button")].find((x) => x.dataset.tab === "work").click(); return new Promise((r) => setTimeout(() => { [...document.querySelectorAll("#modal .rec-tabs > button")].find((x) => x.dataset.tab === "details").click(); setTimeout(() => r(document.querySelector('#case-form [name="loan_amount"]').value), 300); }, 500)); });
  ok("A6 · a change of tab does not redraw the record over the unsaved figure", t === "234567", String(t));
  await p.evaluate(() => { window.__dead = null; document.querySelector("#case-form .unsaved-msg").click(); }); await p.waitForTimeout(900);
  t = await p.evaluate(async (id) => ({ db: (await window.__mockDb.from("cases").select("loan_amount,property_value").eq("id", id).single()).data, marks: document.querySelectorAll("#case-form .unsaved-msg").length, flag: document.querySelector("#case-form").dataset.unsaved || null, ticks: document.querySelectorAll("#case-form .saved-msg").length }), caseId);
  ok("A7 · the retry button saves every waiting field and clears the marks", t.db.loan_amount === 234567 && t.db.property_value === 456789 && t.marks === 0 && t.flag === null && t.ticks >= 2, J(t));
  await p.evaluate(() => { window.__dead = "cases"; }); await type('#case-form [name="loan_amount"]', "222222");
  await p.evaluate(() => { window.__dead = null; window.dispatchEvent(new Event("online")); }); await p.waitForTimeout(900);
  t = await p.evaluate(async (id) => ({ db: (await window.__mockDb.from("cases").select("loan_amount").eq("id", id).single()).data.loan_amount, marks: document.querySelectorAll("#case-form .unsaved-msg").length }), caseId);
  ok("A8 · the connection coming back saves it without a click", t.db === 222222 && t.marks === 0, J(t));
  await type('#case-form [name="loan_amount"]', "211111"); await type('#case-form [name="loan_amount"]', "212121");
  t = await p.evaluate(() => /colleague changed|changed again underneath/.test(document.body.innerText + " " + window.__toasts.join(" ")));
  ok("A9 · two saves in a row never read as a colleague's change (the stamp comes back with the write)", t === false);
  await p.evaluate(() => { window.__dead = "cases"; }); await p.fill('#case-form [name="loan_amount"]', "199999");
  await p.keyboard.press("Escape"); await p.waitForTimeout(900);
  t = await p.evaluate(() => ({ record: document.querySelector("#modal").checkVisibility(), ask: /Discard your unsaved changes/.test(document.body.innerText) }));
  ok("A10 · Escape straight from a box whose save then fails still asks (the close waits for the write)", t.record && t.ask, J(t));
  await p.evaluate(() => { window.__dead = null; [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Keep editing").click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector("#case-form .unsaved-msg").click()); await p.waitForTimeout(900);

  await p.evaluate(() => { const from = db.from; db.from = (t) => { const q = from(t); if (window.__slow && t === "cases") q.update = () => ({ eq: () => ({ eq: () => ({ select: () => new Promise((r) => setTimeout(() => r({ data: null, error: { message: "TypeError: Failed to fetch" } }), 6000)) }) }) }); return q; }; window.__slow = true; });
  await p.fill('#case-form [name="loan_amount"]', "188888"); await p.keyboard.press("Escape"); await p.waitForTimeout(4600);
  t = await p.evaluate(() => ({ record: document.querySelector("#modal").checkVisibility(), ask: /A save has not finished/.test(document.body.innerText) }));
  ok("A11 · a write still out after four seconds is asked about, not closed over", t.record && t.ask, J(t));
  await p.evaluate(() => { window.__slow = false; [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Keep waiting").click(); }); await p.waitForTimeout(2200);
  await p.evaluate(() => { const m = document.querySelector("#case-form .unsaved-msg"); if (m) m.click(); }); await p.waitForTimeout(900);
  t = await p.evaluate(() => document.querySelectorAll("#case-form .unsaved-msg").length);
  ok("A12 · and it saves once the connection is back", t === 0, String(t));

  await p.evaluate(() => { window.__slow = true; }); await p.fill('#case-form [name="loan_amount"]', "155555"); await p.keyboard.press("Escape"); await p.waitForTimeout(4600);
  t = await p.evaluate(() => { const o = document.querySelector("#overlay-modal"); return o ? o.innerText : ""; });
  ok("A12a · the slow-save question does not call it a discard: it says the change may yet be saved", /may yet be saved/.test(t) && /Close anyway/.test(t) && !/Discard/.test(t), t.slice(0, 160));
  await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Close anyway").click()); await p.waitForTimeout(900);
  t = await p.evaluate(() => ({ closed: !document.querySelector("#modal").checkVisibility(), ask: /A save has not finished|Discard your unsaved changes/.test(document.body.innerText), hash: location.hash }));
  ok("A12b · \"Close anyway\" closes the record at once and does not ask again", t.closed && !t.ask && !/^#case\//.test(t.hash), J(t));
  await p.waitForTimeout(4200); t = await p.evaluate(() => /A save has not finished|Discard your unsaved changes/.test(document.body.innerText));
  ok("A12c · …nor four seconds later", t === false);
  await p.evaluate(() => { window.__slow = false; }); await p.waitForTimeout(1800); await openCase();
  await p.evaluate(() => { window.__dead = "cases"; }); await p.fill('#case-form [name="loan_amount"]', "177777");
  await p.goBack().catch(() => {}); await p.waitForTimeout(1200);
  t = await p.evaluate(() => ({ record: document.querySelector("#modal").checkVisibility(), ask: /Discard your unsaved changes/.test(document.body.innerText), value: (document.querySelector('#case-form [name="loan_amount"]') || {}).value, hash: location.hash }));
  ok("A13 · the browser's Back from a box whose save then fails keeps the record and asks", t.record && t.ask && t.value === "177777" && /^#case\//.test(t.hash), J(t));
  await p.evaluate(() => { window.__dead = null; [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Keep editing").click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector("#case-form .unsaved-msg").click()); await p.waitForTimeout(900);
  await p.fill('#case-form [name="loan_amount"]', "166666"); await p.goBack().catch(() => {}); await p.waitForTimeout(1500);
  t = await p.evaluate(async (id) => ({ closed: !document.querySelector("#modal").checkVisibility(), db: (await window.__mockDb.from("cases").select("loan_amount").eq("id", id).single()).data.loan_amount, hash: location.hash }), caseId);
  ok("A14 · Back from a box whose save succeeds saves it and closes, without a question", t.closed && t.db === 166666 && !/^#case\//.test(t.hash), J(t));
  await openCase();

  await p.evaluate(() => { window.__dead = "cases"; }); await type('#case-form [name="loan_amount"]', "144444");
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Discard changes").click()); await p.waitForTimeout(700);
  await p.evaluate(() => { window.__dead = null; window.dispatchEvent(new Event("online")); const f = document.querySelector("#case-form"); if (f) f.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(900);
  t = await p.evaluate(async (id) => ({ closed: !document.querySelector("#modal").checkVisibility(), db: (await window.__mockDb.from("cases").select("loan_amount").eq("id", id).single()).data.loan_amount, flag: (document.querySelector("#case-form") || { dataset: {} }).dataset.unsaved || null }), caseId);
  ok("A15 · a discarded figure is never written afterwards — not when the connection returns, not by a late retry", t.closed && t.db !== 144444 && t.flag === null, J(t));
  await openCase();

  // A failed write may have landed all the same: putting the box back must still send the original value.
  const orig = await p.inputValue('#case-form [name="term_years"]');
  await p.evaluate(() => { window.__dead = "cases"; }); await type('#case-form [name="term_years"]', "33");
  await p.evaluate(() => { window.__dead = null; window.__updates.length = 0; }); await type('#case-form [name="term_years"]', orig);
  t = await p.evaluate(() => ({ sent: window.__updates.filter((u) => u[0] === "cases" && "term_years" in u[1]).map((u) => u[1].term_years), marks: document.querySelectorAll("#case-form .unsaved-msg").length }));
  ok("A16 · a failed field put back to its old value is still written, so the database cannot keep the lost one", t.sent.length === 1 && String(t.sent[0] ?? "") === String(orig === "" ? "" : Number(orig)) && t.marks === 0, J(t) + " orig=" + orig);
  await p.evaluate(() => { window.__updates.length = 0; }); await p.focus('#case-form [name="term_years"]'); await p.keyboard.press("Tab"); await p.waitForTimeout(500);
  t = await p.evaluate(() => window.__updates.length);
  ok("A17 · once that write has succeeded the field is no longer resent", t === 0, String(t));

  console.log("§C — the pages behind the record");
  await p.evaluate(() => { window.__calls.length = 0; }); await type('#case-form [name="loan_amount"]', "205000"); await p.waitForTimeout(1300);
  t = await p.evaluate(() => ({ n: window.__calls.length, briefing: window.__calls.filter((c) => c === "rpc:get_briefing").length, calls: [...new Set(window.__calls)] }));
  ok("C1 · one field saved in an open record makes at most 3 database calls and does not reload Today", t.n <= 3 && t.briefing === 0, J(t));
  await p.evaluate(() => { window.__calls.length = 0; window.closeModal(); }); await p.waitForTimeout(1500);
  t = await p.evaluate(() => ({ briefing: window.__calls.filter((c) => c === "rpc:get_briefing").length, n: window.__calls.length }));
  ok("C2 · closing the record reloads them once", t.briefing === 1 && t.n > 3, J(t));
  await p.evaluate(() => { window.__calls.length = 0; }); await openCase(); await p.evaluate(() => { window.__calls.length = 0; window.closeModal(); }); await p.waitForTimeout(1200);
  t = await p.evaluate(() => window.__calls.filter((c) => c === "rpc:get_briefing").length);
  ok("C3 · a record closed with nothing saved reloads nothing", t === 0, String(t));

  console.log("§B — a client field that fails to save");
  await p.evaluate(() => window.nav("clients")); await p.waitForTimeout(900); await p.evaluate(() => document.querySelector(".client-row .t").click()); await p.waitForTimeout(1300);
  await p.evaluate(() => [...document.querySelectorAll("#modal .rec-tabs > button")].find((x) => x.dataset.tab === "details").click()); await p.waitForTimeout(400);
  await p.evaluate(() => { window.__dead = "clients"; window.__toasts.length = 0; });
  await type('#client-form [name="phone"]', "07700 900444");
  t = await mark("#client-form", "phone");
  ok("B1 · the client's field is marked and kept", t.mark === "Not saved — retry" && t.value === "07700 900444" && t.flag === "1", J(t));
  await p.evaluate(() => { window.__dead = null; document.querySelector("#client-form .unsaved-msg").click(); }); await p.waitForTimeout(1200);
  t = await mark("#client-form", "phone");
  ok("B2 · retry saves it", t.mark === null && t.flag === null && t.tick, J(t));
  // A close that is still waiting on a save must not act on the record opened after it.
  t = await p.evaluate(async () => { const ids = (await window.__mockDb.from("clients").select("id").limit(3)).data.map((r) => r.id); return ids; });
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(500);
  await p.evaluate((id) => window.openClient(id), t[0]); await p.waitForTimeout(1300);
  await p.evaluate(() => { document.querySelector("#client-form").nxChain = new Promise((r) => setTimeout(r, 1000)); });
  await p.click("#modal .modal-close"); await p.waitForTimeout(250);
  await p.evaluate((id) => window.openClient(id), t[1]); await p.waitForTimeout(2200);
  const late = await p.evaluate(() => ({ open: document.querySelector("#modal").checkVisibility(), hash: location.hash, app: !document.querySelector("#app-view").classList.contains("hidden") }));
  ok("B3 · a close still waiting on a save does not close the record opened after it", late.open && late.hash === "#client/" + t[1] && late.app, J(late));
  // A close that is not a discard (a button that opens something else) must let a queued save finish.
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(500);
  await p.evaluate((id) => window.openClient(id), t[2]); await p.waitForTimeout(1300);
  await p.evaluate(() => [...document.querySelectorAll("#modal .rec-tabs > button")].find((x) => x.dataset.tab === "details").click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const from = db.from; let n = 0; db.from = (tb) => { const q = from(tb); if (tb === "clients" && n++ === 0 && q.update) { const u = q.update; q.update = (row) => { const real = u(row); return { eq: (a, b) => ({ eq: (c, d) => ({ select: () => new Promise((r) => setTimeout(() => real.eq(a, b).eq(c, d).select().then(r), 900)) }) }) }; }; } return q; }; });
  await p.fill('#client-form [name="address"]', "1 Slow Lane"); await p.keyboard.press("Tab"); await p.waitForTimeout(100);
  await p.fill('#client-form [name="notes"]', "Queued behind the slow one"); await p.keyboard.press("Tab"); await p.waitForTimeout(100);
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(2600);
  const q = await p.evaluate(async (id) => (await window.__mockDb.from("clients").select("address,notes").eq("id", id).single()).data, t[2]);
  ok("B4 · a plain close (not a discard) lets a queued save finish", q.address === "1 Slow Lane" && q.notes === "Queued behind the slow one", J(q));
  ok("Z · no page errors", errs.length === 0, errs.join(" | "));
  await b.close(); console.log(`\nr144_keep_the_figure: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
