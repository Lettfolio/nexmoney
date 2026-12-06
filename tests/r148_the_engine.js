/* R148 — "The engine", the parts that need no decision (review items C5, C9, C12, C13 search). Real mode.
   §A completing a case asks for a missing rate end; §B the owner's board shows the fees in each column;
   §C search finds a lender reference, a mortgage account number and a solicitor firm; §D the rate card's figure
   beside the proc fee; §E the harness seam. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (as, real) => {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + "?as=" + as + (real ? "&scope=default" : ""));
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__toasts = []; new MutationObserver(() => { const x = (document.querySelector("#toast .toast-msg") || document.querySelector("#toast")).textContent.trim(); if (x && window.__toasts[window.__toasts.length - 1] !== x) window.__toasts.push(x); }).observe(document.querySelector("#toast"), { childList: true, subtree: true, characterData: true }); });
    return p;
  };
  const one = (p, id) => p.evaluate(async (id) => (await window.__mockDb.from("cases").select("*").eq("id", id).single()).data, id);
  // open cases one stage short of completed, with their rate end cleared (or not), ready to be completed
  const ready = (p, n, keepRate) => p.evaluate(async ([n, keepRate]) => {
    const all = (await window.__mockDb.from("cases").select("*")).data.filter((c) => c.stage !== "completed" && c.stage !== "not_proceeding" && c.client_id);
    const picked = all.slice(0, n);
    for (const c of picked) await window.__mockDb.from("cases").update(Object.assign({ stage: "exchange", referrer_client_id: null, protection_status: "discussed" }, keepRate ? { rate_end_date: "2029-03-31", rate_end_estimated: false } : { rate_end_date: null, rate_end_estimated: false })).eq("id", c.id);
    return picked.map((c) => c.id);
  }, [n, keepRate]);
  const complete = async (p, id) => { const left = await p.evaluate(() => { const o = document.querySelector("#overlay-backdrop"); return o && !o.classList.contains("hidden") ? document.querySelector("#overlay-modal").innerText.slice(0, 160) : ""; }); if (left) { console.log("    (an overlay was still open: " + left.replace(/\s+/g, " ") + ")"); await p.keyboard.press("Escape"); await p.waitForTimeout(400); } p.evaluate((id) => window.moveCaseToStage(id, "completed"), id); await p.waitForSelector("#overlay-modal #stage-completed-ok"); await p.waitForTimeout(250); };

  console.log("§A — completing a case with no rate end");
  let p = await boot("p4", true);
  const ids = await ready(p, 4, false);
  await complete(p, ids[0]);
  let t = await p.evaluate(() => { const o = document.querySelector("#overlay-modal"); return { warn: o.querySelector("#stage-completed-rate").textContent.trim(), box: !!o.querySelector("#stage-completed-rateend"), chips: [...o.querySelectorAll("#stage-completed-rate-chips [data-years]")].map((x) => x.textContent), done: o.querySelector("#stage-completed-date").value }; });
  ok("A1 · the dialog still warns, and now asks for the date with 2-year and 5-year chips", /No rate end date — retention won't chase this case/.test(t.warn) && t.box && J(t.chips) === J(["2 years", "5 years"]), J(t));
  await p.evaluate(() => document.querySelector('#stage-completed-rate-chips [data-years="2"]').click());
  const y2 = await p.evaluate(() => document.querySelector("#stage-completed-rateend").value);
  ok("A2 · \"2 years\" counts from the completion date", y2 === (Number(t.done.slice(0, 4)) + 2) + t.done.slice(4), J([t.done, y2]));
  // the completion date is changed after the chip: the chip's date follows it; then it is put back
  await p.fill("#stage-completed-date", "2026-11-02"); await p.waitForTimeout(150);
  ok("A2b · changing the completion date afterwards moves the chip's date with it", await p.evaluate(() => document.querySelector("#stage-completed-rateend").value) === "2028-11-02");
  await p.fill("#stage-completed-rateend", "2029-01-15"); await p.fill("#stage-completed-date", "2026-11-03"); await p.waitForTimeout(150);
  ok("A2c · a date typed by hand is left alone when the completion date changes", await p.evaluate(() => document.querySelector("#stage-completed-rateend").value) === "2029-01-15");
  await p.fill("#stage-completed-date", t.done); await p.evaluate(() => document.querySelector('#stage-completed-rate-chips [data-years="2"]').click());
  await p.evaluate(() => { window.__toasts.length = 0; document.querySelector("#stage-completed-ok").click(); }); await p.waitForTimeout(1500);
  let c = await one(p, ids[0]);
  t = await p.evaluate(() => ({ toasts: window.__toasts.slice(), undo: (document.querySelector("#toast-action") || {}).textContent || "" }));
  ok("A3 · the case completes with that rate end, saved as an estimate", c.stage === "completed" && c.rate_end_date === y2 && c.rate_end_estimated === true, J([c.stage, c.rate_end_date, c.rate_end_estimated]));
  ok("A4 · the toast says the date was saved as an estimate, and does not offer an Undo it could not honour", t.toasts.some((x) => /rate end .* saved as an estimate/.test(x)) && !/Undo/.test(t.undo), J(t));
  await complete(p, ids[1]);
  await p.fill("#stage-completed-rateend", "2031-06-30");
  await p.evaluate(() => { window.__toasts.length = 0; document.querySelector("#stage-completed-ok").click(); }); await p.waitForTimeout(1500);
  c = await one(p, ids[1]);
  ok("A5 · a date typed by hand is saved as stated, not as an estimate", c.stage === "completed" && c.rate_end_date === "2031-06-30" && c.rate_end_estimated === false && await p.evaluate(() => window.__toasts.some((x) => /rate end 30 Jun 2031 saved/.test(x) && !/estimate/.test(x))), J([c.rate_end_date, c.rate_end_estimated]));
  await complete(p, ids[2]);
  await p.fill("#stage-completed-rateend", "2020-01-01");
  await p.evaluate(() => { window.__toasts.length = 0; document.querySelector("#stage-completed-ok").click(); }); await p.waitForTimeout(600);
  c = await one(p, ids[2]);
  ok("A6 · a rate end before the completion date is refused; the dialog stays and nothing moves", c.stage !== "completed" && await p.evaluate(() => !!document.querySelector("#overlay-modal #stage-completed-ok") && window.__toasts.some((x) => /must be after the completion date/.test(x))));
  await p.fill("#stage-completed-rateend", "");
  await p.evaluate(() => { window.__toasts.length = 0; document.querySelector("#stage-completed-ok").click(); }); await p.waitForTimeout(1500);
  c = await one(p, ids[2]);
  ok("A7 · left empty, the case completes without a rate end, as before", c.stage === "completed" && !c.rate_end_date, J([c.stage, c.rate_end_date]));
  // a colleague records the rate end while the dialog is open: theirs stands
  await complete(p, ids[3]);
  await p.fill("#stage-completed-rateend", "2030-02-28");
  await p.evaluate(async (id) => { await window.__mockDb.from("cases").update({ rate_end_date: "2028-09-30", rate_end_estimated: false }).eq("id", id); }, ids[3]);
  await p.evaluate(() => { window.__toasts.length = 0; document.querySelector("#stage-completed-ok").click(); }); await p.waitForTimeout(1500);
  c = await one(p, ids[3]);
  ok("A7b · a rate end recorded by someone else meanwhile is kept, and the toast says yours was not saved", c.stage === "completed" && c.rate_end_date === "2028-09-30" && c.rate_end_estimated === false && await p.evaluate(() => window.__toasts.some((x) => /already been recorded on this case, so yours was not saved/.test(x))), J([c.rate_end_date, await p.evaluate(() => window.__toasts)]));
  const withRate = (await ready(p, 5, true))[4] || (await ready(p, 1, true))[0];
  await complete(p, withRate);
  t = await p.evaluate(() => ({ line: document.querySelector("#stage-completed-rate").textContent.trim(), box: !!document.querySelector("#stage-completed-rateend") }));
  ok("A8 · a case that has a rate end is told so and is not asked", /Rate end date on this case: 31 Mar 2029/.test(t.line) && !t.box, J(t));
  await p.evaluate(() => document.querySelector("#stage-completed-cancel").click()); await p.waitForTimeout(500);
  ok("A9 · Don't move leaves it where it was", (await one(p, withRate)).stage === "exchange");

  console.log("§B — the money on the board");
  await p.evaluate(async () => { const cs = (await window.__mockDb.from("cases").select("*")).data.filter((c) => c.stage === "application"); if (cs[0]) await window.__mockDb.from("cases").update({ broker_fee: 495, proc_fee: 1200 }).eq("id", cs[0].id); if (cs[1]) await window.__mockDb.from("cases").update({ broker_fee: 0, proc_fee: 800.5 }).eq("id", cs[1].id); });
  await p.evaluate(() => window.nav("pipeline")); await p.waitForTimeout(1200);
  if (!(await p.evaluate(() => !!document.querySelector("#board .col")))) { await p.evaluate(() => document.querySelector("#view-toggle").click()); await p.waitForTimeout(900); }
  t = await p.evaluate(async () => { const col = document.querySelector('#board .col[data-stage="application"]'); if (!col) return null; const ids2 = [...col.querySelectorAll(".card")].map((x) => x.dataset.id); const fee = col.querySelector(".col-h .col-fee"); const count = col.querySelector(".col-h > span").textContent; return { fee: fee && fee.textContent, tip: fee && fee.title, count, n: ids2.length }; });
  const expFee = await p.evaluate(async () => { const shown = new Set([...document.querySelectorAll("#board .col")].map((x) => x.dataset.stage)); const col = [...document.querySelectorAll('#board .col[data-stage="application"] .col-h > span')][0]; return col ? col.textContent : ""; });
  ok("B1 · the owner's column heading carries a fee total beside the count", t && /^£[\d,]+/.test(t.fee || "") && /Broker and proc fees recorded on \d+ of the \d+ case/.test(t.tip || "") && t.count === expFee, J(t));
  const sums = await p.evaluate(async () => { const out = []; for (const col of document.querySelectorAll("#board .col")) { const ids2 = [...col.querySelectorAll(".card")].map((x) => x.dataset.id), count = Number(col.querySelector(".col-h > span").textContent); if (!ids2.length || ids2.length !== count) continue; const rows = (await window.__mockDb.from("cases").select("*").in("id", ids2)).data; const want = rows.reduce((a, c2) => a + Number(c2.broker_fee || 0) + Number(c2.proc_fee || 0), 0); const fee = col.querySelector(".col-fee"); out.push([col.dataset.stage, Math.round(want), fee ? Number(fee.textContent.replace(/[£,]/g, "")) : 0]); } return out; });
  ok("B2 · each column's figure is the broker and proc fees of the cases in it", sums.length > 0 && sums.every(([, want, got]) => Math.abs(want - got) <= 1) && sums.some(([, want]) => want > 0), J(sums));
  t = await p.evaluate(() => [...document.querySelectorAll("#board .col")].map((c2) => [c2.dataset.stage, !!c2.querySelector(".col-fee"), c2.querySelectorAll(".card").length]));
  ok("B3 · an empty column shows no £0", t.filter((x) => x[2] === 0).every((x) => !x[1]), J(t));

  console.log("§C — search");
  const sc = await p.evaluate(async () => { const cs = (await window.__mockDb.from("cases").select("*")).data.filter((c) => c.client_id); await window.__mockDb.from("cases").update({ lender_reference: "LN445870" }).eq("id", cs[0].id); await window.__mockDb.from("cases").update({ mortgage_account_number: "7001 2345 88" }).eq("id", cs[1].id); await window.__mockDb.from("cases").update({ solicitor_firm: "Quillfeather & Zed LLP" }).eq("id", cs[2].id); return cs.slice(0, 3).map((c) => c.id); });
  const search = async (q) => { await p.keyboard.press("Escape"); await p.evaluate(() => { const i = document.querySelector("#palette-input"); if (!i.checkVisibility()) document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true })); }); await p.waitForTimeout(300); await p.fill("#palette-input", q); await p.waitForTimeout(900); return p.evaluate(() => [...document.querySelectorAll("#palette-results .palette-row, #palette-results [data-idx]")].map((r) => r.innerText.replace(/\s+/g, " ").trim()).filter(Boolean)); };
  t = await search("LN 445 870");
  ok("C1 · a lender reference typed with spaces finds the case, and the row says why", t.some((x) => /Ref LN445870/.test(x)), J(t.slice(0, 4)));
  t = await search("7001 2345");
  ok("C2 · a mortgage account number finds its case", t.some((x) => /Account 7001 2345 88/.test(x)), J(t.slice(0, 4)));
  t = await search("7001234588");
  ok("C2b · the same number typed without its spaces finds it too", t.some((x) => /Account 7001 2345 88/.test(x)), J(t.slice(0, 4)));
  t = await search("70012");
  ok("C2c · a short run of digits is matched as typed only, not loosely", !t.some((x) => /Account 7001 2345 88/.test(x)), J(t.slice(0, 4)));
  t = await search("Quillfeather");
  ok("C3 · a solicitor firm finds its case", t.some((x) => /Quillfeather & Zed LLP/.test(x)), J(t.slice(0, 4)));
  t = await search("zzqx-nothing");
  ok("C4 · a miss is still a miss", !t.some((x) => /Ref |Account /.test(x)), J(t.slice(0, 3)));
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);

  console.log("§D — the rate card beside the proc fee");
  const feeCase = await p.evaluate(async () => { await window.__mockDb.from("proc_rates").insert([{ lender: "Halifax", product: "Residential", rate: 0.0035 }, { lender: "Halifax", product: "BTL", rate: 0.004 }, { lender: "Skipton", product: "All", rate: 0.0038 }]); const cs = (await window.__mockDb.from("cases").select("*")).data.filter((c) => c.stage !== "completed" && c.stage !== "not_proceeding" && c.client_id); const c = cs[cs.length - 1]; await window.__mockDb.from("cases").update({ lender: "Halifax", loan_amount: 200000, proc_fee: null }).eq("id", c.id); return c.id; });
  await p.evaluate((id) => window.openCase(id), feeCase); await p.waitForSelector("#modal #case-form", { state: "attached" }); await p.waitForTimeout(900);
  t = await p.evaluate(() => { const h = document.querySelector("#proc-fee-hint"); return { hidden: h.classList.contains("hidden"), text: h.textContent.replace(/\s+/g, " ").trim(), btns: [...h.querySelectorAll("[data-proc-use]")].map((x) => x.dataset.procUse), box: document.querySelector("#case-form").elements.proc_fee.value }; });
  ok("D1 · with a lender and a loan, the owner sees the card's range and a button for each end; the box is not filled for them", !t.hidden && /Rate card: £700 – £800/.test(t.text) && J(t.btns) === J(["700", "800"]) && t.box === "", J(t));
  await p.evaluate(() => document.querySelector('#proc-fee-hint [data-proc-use="800"]').click()); await p.waitForTimeout(1500);
  t = await p.evaluate(() => ({ box: document.querySelector("#case-form").elements.proc_fee.value, btns: [...document.querySelectorAll("#proc-fee-hint [data-proc-use]")].map((x) => x.dataset.procUse) }));
  ok("D2 · the button fills the box and the case saves it", t.box === "800" && Number((await one(p, feeCase)).proc_fee) === 800 && J(t.btns) === J(["700"]), J([t, (await one(p, feeCase)).proc_fee]));
  await p.evaluate(() => { const f = document.querySelector("#case-form").elements; f.lender.value = "Skipton"; f.lender.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(900);
  t = await p.evaluate(() => document.querySelector("#proc-fee-hint").textContent.replace(/\s+/g, " ").trim());
  ok("D3 · a lender with one rate gives one figure, and it follows a change of lender", /^Rate card: £760 Use £760$/.test(t), t);
  // a new card is uploaded (the upload clears the Money page's cache): the line uses the new rate, not the one read earlier
  await p.evaluate(async () => { await window.__mockDb.from("proc_rates").update({ rate: 0.005 }).eq("lender", "Skipton"); procRatesCache = null; const f = document.querySelector("#case-form").elements; f.loan_amount.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(900);
  t = await p.evaluate(() => document.querySelector("#proc-fee-hint").textContent.replace(/\s+/g, " ").trim());
  ok("D3b · after a new rate card is uploaded the figure comes from the new card", /^Rate card: £1,000 Use £1,000$/.test(t), t);
  // two reads overlap and the EARLIER one lands last: the line still shows the lender the form holds now
  await p.evaluate(() => { const real = window.loadProcRates; let n = 0; window.loadProcRates = async (...a) => { const wait = n++ === 0 ? 700 : 30; const r = await real(...a); await new Promise((res) => setTimeout(res, wait)); return r; }; const f = document.querySelector("#case-form").elements; const go = (v) => { f.lender.value = v; f.lender.dispatchEvent(new Event("change", { bubbles: true })); }; go("Halifax"); go("Skipton"); window.__r148Restore = () => { window.loadProcRates = real; }; }); await p.waitForTimeout(1400);
  t = await p.evaluate(() => { window.__r148Restore(); return document.querySelector("#proc-fee-hint").textContent.replace(/\s+/g, " ").trim(); });
  ok("D3c · a slow read that lands after a newer one does not bring back the earlier lender's figure", /^Rate card: £1,000 Use £1,000$/.test(t), t);
  await p.evaluate(() => { const f = document.querySelector("#case-form").elements; f.lender.value = "A lender not on the card"; f.lender.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(700);
  ok("D4 · a lender the card does not know shows nothing", await p.evaluate(() => document.querySelector("#proc-fee-hint").classList.contains("hidden")));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(600);
  if (await p.evaluate(() => !document.querySelector("#overlay-backdrop").classList.contains("hidden"))) { await p.keyboard.press("Escape"); await p.waitForTimeout(300); }
  await p.context().close();

  p = await boot("p2", true);
  await p.evaluate(() => window.nav("pipeline")); await p.waitForTimeout(1200);
  if (!(await p.evaluate(() => !!document.querySelector("#board .col")))) { await p.evaluate(() => document.querySelector("#view-toggle").click()); await p.waitForTimeout(900); }
  ok("B4 · an adviser's board shows counts only", await p.evaluate(() => document.querySelectorAll("#board .col").length > 0 && document.querySelectorAll("#board .col-fee").length === 0));
  const advCase = await p.evaluate(() => { const c2 = document.querySelector("#board .card"); return c2 ? c2.dataset.id : null; });
  if (advCase) { await p.evaluate((id) => window.openCase(id), advCase); await p.waitForSelector("#modal #case-form", { state: "attached" }); await p.waitForTimeout(800); }
  ok("D5 · an adviser sees no rate-card line (the card is the owner's)", !advCase || await p.evaluate(() => { const h = document.querySelector("#proc-fee-hint"); return !h || h.classList.contains("hidden"); }));
  await p.context().close();

  console.log("§E — the harness seam");
  p = await boot("p4", false);
  const sid = (await ready(p, 1, false))[0];
  await complete(p, sid);
  t = await p.evaluate(() => ({ line: document.querySelector("#stage-completed-rate").textContent.trim(), box: !!document.querySelector("#stage-completed-rateend") }));
  ok("E1 · in seam mode the completion dialog is as it was", /add it on the case/.test(t.line) && !t.box, J(t));
  await p.evaluate(() => document.querySelector("#stage-completed-cancel").click()); await p.waitForTimeout(300);
  await p.context().close();

  ok("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  console.log(`\nR148: ${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
