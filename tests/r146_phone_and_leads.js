/* R146 — "Read an enquiry, and the phone layout" (the lead review Daniel asked for on 5 Dec 2026, and review items
   P1, P3, P4, P6, P9 plus the note marker carried from R145). Real mode.
   §A a website enquiry is read in full, then accepted, junked as spam or discarded; §B Today and the case record
   on a phone; §C a new appointment; §D a new case for a new person; §E the call note survives a refresh;
   §F the harness seam. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html?as=p4";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const seed = async (p) => {
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__toasts = []; new MutationObserver(() => { const x = document.querySelector("#toast").textContent.trim(); if (x && window.__toasts[window.__toasts.length - 1] !== x) window.__toasts.push(x); }).observe(document.querySelector("#toast"), { childList: true, subtree: true, characterData: true }); });
  };
  const boot = async (vp, real) => {
    const ctx = await b.newContext({ viewport: vp, hasTouch: vp.width < 500, isMobile: vp.width < 500 });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + (real ? "&scope=default" : ""));
    await seed(p);
    return p;
  };
  const tbl = (p, t, where) => p.evaluate(async ([t, w]) => { let q = window.__mockDb.from(t).select("*"); Object.entries(w || {}).forEach(([k, v]) => { q = q.eq(k, v); }); return (await q).data || []; }, [t, where]);
  const leadRow = (p, id) => p.evaluate((id) => { const t = [...document.querySelectorAll('#briefing-list .t[data-act="reviewLead"]')].find((x) => x.getAttribute("data-args").includes(id)); if (!t) return null; const r = t.closest(".brief-row"); return { text: r.querySelector(".row-main").innerText, tel: (r.querySelector('a[href^="tel:"]') || { getAttribute: () => null }).getAttribute("href"), acts: [...r.querySelectorAll("[data-act]")].map((x) => x.dataset.act), msg: (r.querySelector(".lead-msg") || {}).textContent || "" }; }, id);
  const sheetDo = (p, what) => p.evaluate((w) => document.querySelector(`#overlay-modal [data-lead-do="${w}"]`).click(), what);

  console.log("§A — a website enquiry");
  let p = await boot({ width: 1366, height: 768 }, true);
  const leads = (await tbl(p, "leads", { status: "new" }));
  const L = leads.find((x) => x.message && x.phone && Number(x.property_value) > 0 && !/&/.test(x.name));
  let t = await leadRow(p, L.id);
  ok("A1 · the lead row shows the property value, the message and a number to ring", t && t.text.includes(Number(L.property_value).toLocaleString("en-GB")) && t.msg.includes(L.message.slice(0, 20)) && t.tel === "tel:" + L.phone.replace(/[^\d+]/g, ""), J(t));
  ok("A2 · the row offers Accept, Review and Junk as spam", t && ["acceptLead", "reviewLead", "junkLead", "discardLead"].every((a) => t.acts.includes(a)), J(t && t.acts));
  // an enquiry whose message is markup is shown as text
  const evil = await p.evaluate(async () => { const r = await window.__mockDb.from("leads").insert({ name: "Markup Test", email: "x@example.com", phone: "07700 900399", status: "new", enquiry_type: "remortgage", message: '<img src=x onerror="window.__pwn=1"> <b>buy now</b>\nline two', created_at: new Date().toISOString() }).select().single(); await window.__mockDb.from("email_queue").insert({ lead_id: r.data.id, email_type: "lead_ack", to_email: "x@example.com", status: "queued" }); await window.loadBriefing(); return r.data.id; });
  await p.waitForTimeout(900);
  await p.evaluate((id) => [...document.querySelectorAll('#briefing-list .t[data-act="reviewLead"]')].find((x) => x.getAttribute("data-args").includes(id)).click(), evil); await p.waitForTimeout(600);
  t = await p.evaluate(() => { const o = document.querySelector("#overlay-modal"); return { h: o.querySelector("h3").textContent, msg: (o.querySelector(".lead-fact-msg") || {}).textContent, img: o.querySelectorAll("img, b").length, pwn: window.__pwn || 0, btns: [...o.querySelectorAll("[data-lead-do]")].map((x) => x.textContent.trim()), focus: document.activeElement && document.activeElement.dataset.leadDo, facts: [...o.querySelectorAll(".lead-fact-l")].map((x) => x.textContent), rowImg: document.querySelectorAll("#briefing-list img").length }; });
  ok("A3 · the row's name opens the enquiry in full: phone, email and the whole message", t.h === "Markup Test" && t.facts.includes("Phone") && t.facts.includes("Email") && t.facts.includes("Message") && /line two/.test(t.msg), J(t));
  ok("A4 · a message is shown as text, never as markup", t.img === 0 && t.pwn === 0 && t.rowImg === 0 && t.msg.includes("<img"), J(t));
  ok("A5 · three choices, and the cursor starts on Accept, not on Junk", J(t.btns) === J(["Junk as spam", "Discard…", "Accept"]) && t.focus === "accept", J(t));
  await p.evaluate(() => { window.__toasts.length = 0; }); await sheetDo(p, "junk"); await p.waitForTimeout(900);
  let lead = (await tbl(p, "leads", { id: evil }))[0], ack = (await tbl(p, "email_queue", { lead_id: evil }))[0];
  ok("A6 · Junk as spam removes it in one press, recorded as spam with no contact", lead.status === "discarded" && lead.discard_reason === "spam" && !lead.first_contact_at && !(await leadRow(p, evil)), J(lead));
  ok("A7 · its acknowledgement email that had not gone is cancelled", ack.status === "cancelled", J(ack));
  t = await p.evaluate(() => ({ msg: (document.querySelector("#toast .toast-msg") || {}).textContent, act: (document.querySelector("#toast-action") || {}).textContent }));
  ok("A8 · the toast says so and offers Undo", /^Junked as spam · its acknowledgement email was cancelled/.test(t.msg || "") && t.act === "Undo", J(t));
  await p.evaluate(() => document.querySelector("#toast-action").click()); await p.waitForTimeout(900);
  lead = (await tbl(p, "leads", { id: evil }))[0]; ack = (await tbl(p, "email_queue", { lead_id: evil }))[0];
  ok("A9 · Undo puts the enquiry and its email back", lead.status === "new" && !lead.discard_reason && ack.status === "queued" && !!(await leadRow(p, evil)), J([lead.status, ack.status]));
  // from the row, twice at once
  await p.evaluate((id) => { const x = [...document.querySelectorAll('#briefing-list [data-act="junkLead"]')].find((y) => y.getAttribute("data-args").includes(id)); window.__j = [window.junkLead(id), window.junkLead(id)]; return !!x; }, evil); await p.waitForTimeout(900);
  t = await p.evaluate(async () => Promise.all(window.__j));
  ok("A10 · the row's own Junk works, and a double press junks once", (await tbl(p, "leads", { id: evil }))[0].status === "discarded" && t.filter(Boolean).length === 1, J(t));
  await p.evaluate((id) => window.reviewLead(id), evil); await p.waitForTimeout(500);
  ok("A11 · an enquiry already dealt with does not open for a second decision", await p.evaluate(() => document.querySelector("#overlay-backdrop").classList.contains("hidden")) && await p.evaluate(() => /was discarded/.test(window.__toasts[window.__toasts.length - 1] || "")));
  p.evaluate((id) => window.reviewLead(id), L.id); await p.waitForSelector("#overlay-modal [data-lead-do]"); await sheetDo(p, "discard"); await p.waitForTimeout(500);
  ok("A12 · Discard… asks for the reason, as before", await p.evaluate(() => !!document.querySelector("#overlay-modal #lead-discard-reason")));
  await p.evaluate(() => document.querySelector("#lead-discard-cancel").click()); await p.waitForTimeout(400);
  ok("A13 · cancelling that leaves the enquiry where it was", (await tbl(p, "leads", { id: L.id }))[0].status === "new");
  p.evaluate((id) => window.reviewLead(id), L.id); await p.waitForSelector("#overlay-modal [data-lead-do]"); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok("A14 · closing the sheet changes nothing", (await tbl(p, "leads", { id: L.id }))[0].status === "new" && await p.evaluate(() => document.querySelector("#overlay-backdrop").classList.contains("hidden")));
  p.evaluate((id) => window.reviewLead(id), L.id); await p.waitForSelector("#overlay-modal [data-lead-do]"); await sheetDo(p, "accept"); await p.waitForTimeout(2500);
  lead = (await tbl(p, "leads", { id: L.id }))[0];
  ok("A15 · Accept from the sheet makes the client and the case", lead.status === "converted" && !!lead.converted_case_id, J([lead.status, lead.converted_case_id]));
  await p.context().close();

  console.log("§B — Today and the case record on a phone");
  p = await boot({ width: 390, height: 844 }, true);
  t = await p.evaluate(() => { const l = document.querySelector("#briefing-list"); return { box: l.clientHeight, all: l.scrollHeight, max: getComputedStyle(l).maxHeight, ov: getComputedStyle(l).overflowY }; });
  ok("B1 · the worklist is not a scroll box inside the page", t.max === "none" && t.all <= t.box + 1 && t.ov === "visible", J(t));
  t = await p.evaluate(() => [...document.querySelectorAll("#briefing-list .brief-side")].filter((s) => s.querySelectorAll(".brief-side-acts > .btn").length >= 3).map((s) => Math.round(s.querySelector(".brief-side-t").getBoundingClientRect().width)));
  ok("B2 · a check with three buttons keeps a readable line of text", t.every((w) => w >= 200), J(t));
  const someLead = (await tbl(p, "leads", { status: "new" }))[0];
  p.evaluate((id) => window.reviewLead(id), someLead.id); await p.waitForSelector("#overlay-modal [data-lead-do]"); await p.waitForTimeout(300);
  t = await p.evaluate(() => { const o = document.querySelector("#overlay-modal").getBoundingClientRect(); return { bottom: Math.round(o.bottom), right: Math.round(o.right), btns: [...document.querySelectorAll("#overlay-modal [data-lead-do]")].map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.height), r.right <= innerWidth && r.left >= 0]; }) }; });
  ok("B3 · the enquiry sheet fits the phone, with full-size buttons", t.bottom <= 844 && t.right <= 390 && t.btns.every(([h, inb]) => h >= 44 && inb), J(t));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  const docCase = await p.evaluate(async () => { const d = (await window.__mockDb.from("case_documents").select("*")).data; const by = {}; d.forEach((x) => { by[x.case_id] = (by[x.case_id] || 0) + 1; }); return Object.entries(by).sort((a, c) => c[1] - a[1])[0][0]; });
  await p.evaluate((id) => window.openCase(id), docCase); await p.waitForSelector("#cs-logcall-btn"); await p.waitForTimeout(800);
  await p.evaluate(() => [...document.querySelectorAll("#modal .rec-tabs > button")].find((x) => /Documents/.test(x.textContent)).click()); await p.waitForTimeout(500);
  t = await p.evaluate(() => [...document.querySelectorAll('#case-docs .doc-row[data-status="received"]')].map((r) => { const m = r.querySelector(".doc-main").getBoundingClientRect(), a = r.querySelector(".doc-acts").getBoundingClientRect(); return { h: Math.round(r.getBoundingClientRect().height), beside: a.left >= m.right - 1 && a.top < m.bottom, over: r.scrollWidth > r.clientWidth + 1 }; }));
  ok("B4 · a received document is one block with its buttons beside it (was 148px)", t.length > 0 && t.every((r) => r.h <= 110 && r.beside && !r.over), J(t));
  await p.evaluate(() => { document.querySelector("#modal-backdrop").scrollTop = 700; }); await p.waitForTimeout(300);
  t = await p.evaluate(() => ({ tabs: Math.round(document.querySelector("#modal .rec-tabs").getBoundingClientRect().top), bar: Math.round(document.querySelector("#modal .modal-topbar").getBoundingClientRect().bottom), scrolled: document.querySelector("#modal-backdrop").scrollTop }));
  ok("B5 · scrolled down the record, the tab strip stays under the close bar", t.scrolled > 300 && Math.abs(t.tabs - t.bar) <= 2, J(t));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400);

  console.log("§C — a new appointment");
  p.evaluate(() => window.openAppt(null)); await p.waitForSelector("#appt-form"); await p.waitForTimeout(500);
  t = await p.evaluate(() => { const f = document.querySelector("#appt-form").elements, a = document.activeElement; return { date: f.date.value, time: f.time.value, clash: !document.querySelector("#appt-clash-note").classList.contains("hidden"), focusTag: a && a.tagName, chips: [...document.querySelectorAll("#appt-date-chips [data-appt-days]")].map((x) => x.textContent) }; });
  const at = new Date(t.date + "T" + t.time), now = new Date();
  ok("C1 · it opens on a coming half-hour in working hours on a working day, with no clash", /:(00|30)$/.test(t.time) && at > now && at.getHours() >= 9 && at.getHours() < 18 && ![0, 6].includes(at.getDay()) && !t.clash, J(t));
  ok("C2 · on a touch screen no field has the cursor, so the keyboard stays down", !["INPUT", "TEXTAREA", "SELECT"].includes(t.focusTag), t.focusTag);
  ok("C3 · the day chips are there", J(t.chips) === J(["Today", "Tomorrow", "+1 week"]), J(t.chips));
  const first = t;
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok("C4 · an untouched new appointment closes without a discard question", await p.evaluate(() => document.querySelector("#modal-backdrop").classList.contains("hidden") && !/Discard your unsaved changes/.test(document.body.innerText)));
  // book that slot, and the next new appointment moves past it
  await p.evaluate(async ([d, tm]) => { const st = new Date(d + "T" + tm); await window.__mockDb.from("appointments").insert({ title: "Held", staff_id: ME.id, starts_at: st.toISOString(), ends_at: new Date(st.getTime() + 60 * 60000).toISOString() }); }, [first.date, first.time]);
  p.evaluate(() => window.openAppt(null)); await p.waitForSelector("#appt-form"); await p.waitForTimeout(500);
  t = await p.evaluate(() => { const f = document.querySelector("#appt-form").elements; return { date: f.date.value, time: f.time.value, clash: !document.querySelector("#appt-clash-note").classList.contains("hidden") }; });
  ok("C5 · with that slot taken, the next one offered is free", (t.date + t.time) !== (first.date + first.time) && !t.clash && new Date(t.date + "T" + t.time) > new Date(first.date + "T" + first.time), J([first, t]));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400);
  // a diary with its next twenty half-hours taken: the slot offered is still one that was checked
  const held = await p.evaluate(async ([d, tm]) => { const st = new Date(d + "T" + tm), rows = []; for (let i = 0; i < 20; i++) { let x = new Date(st.getTime() + i * 30 * 60000); rows.push({ title: "Held " + i, staff_id: ME.id, starts_at: x.toISOString(), ends_at: new Date(x.getTime() + 30 * 60000).toISOString() }); } await window.__mockDb.from("appointments").insert(rows); return rows.length; }, [t.date, t.time]);
  p.evaluate(() => window.openAppt(null)); await p.waitForSelector("#appt-form"); await p.waitForTimeout(500);
  const full = await p.evaluate(async () => { const f = document.querySelector("#appt-form").elements, st = new Date(f.date.value + "T" + f.time.value); const mine = { staff_id: ME.id, starts_at: st.toISOString(), ends_at: new Date(st.getTime() + 60 * 60000).toISOString() }; const all = (await window.__mockDb.from("appointments").select("*").eq("staff_id", ME.id)).data; return { at: f.date.value + " " + f.time.value, hits: all.filter((o) => apptOverlaps(mine, o)).length, note: !document.querySelector("#appt-clash-note").classList.contains("hidden"), h: st.getHours(), day: st.getDay() }; });
  ok("C5b · with the next twenty half-hours taken, the slot offered is still free and in working hours", held === 20 && full.hits === 0 && !full.note && full.h >= 9 && full.h < 18 && ![0, 6].includes(full.day), J(full));
  const exp = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return window.weekendRollYmd(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`).date; });
  await p.evaluate(() => document.querySelector('#appt-date-chips [data-appt-days="1"]').click()); await p.waitForTimeout(300);
  ok("C6 · Tomorrow sets the next working day", await p.evaluate(() => document.querySelector("#appt-form").elements.date.value) === exp, exp);
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(400);
  await p.context().close();

  console.log("§D — a new case for a new person");
  p = await boot({ width: 1366, height: 768 }, true);
  const cases0 = (await tbl(p, "cases", {})).length;
  p.evaluate(() => window.openCase(null)); await p.waitForSelector("#case-client-select-combo"); await p.waitForTimeout(600);
  await p.click("#case-client-select-combo"); await p.keyboard.type("Zed Quillfeather"); await p.waitForTimeout(300);
  await p.evaluate(() => { const o = [...document.querySelectorAll("#case-client-select-combo-list .combo-opt")].find((x) => /New client/.test(x.textContent)); o.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })); }); await p.waitForTimeout(400);
  t = await p.evaluate(() => { const f = document.querySelector("#case-form").elements; return { first: f.nc_first_name.value, last: f.nc_last_name.value, focus: document.activeElement && document.activeElement.name, shown: !document.querySelector("#nc-new-client-fields").classList.contains("hidden") }; });
  ok("D1 · the name typed in the Client box is carried into First and Last name", t.shown && t.first === "Zed" && t.last === "Quillfeather", J(t));
  ok("D2 · the cursor moves to the next empty box", t.focus === "nc_email", J(t));
  await p.evaluate(() => document.querySelector("#modal-save").click()); await p.waitForTimeout(2500);
  t = await p.evaluate(async () => { const m = document.querySelector("#modal"), f = document.querySelector("#modal #case-form"); const cl = (await window.__mockDb.from("clients").select("*").eq("last_name", "Quillfeather")).data; const cs = cl.length ? (await window.__mockDb.from("cases").select("*").eq("client_id", cl[0].id)).data : []; return { shown: !document.querySelector("#modal-backdrop").classList.contains("hidden"), rec: m.dataset.record, openId: f && f.dataset.caseId, made: cs.map((x) => x.id), title: (m.querySelector("h3") || {}).textContent }; });
  ok("D3 · Save makes the client and the case", t.made.length === 1 && (await tbl(p, "cases", {})).length === cases0 + 1, J(t));
  ok("D4 · and the new case is open afterwards", t.shown && t.rec === "case" && t.openId === t.made[0], J(t));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(500);

  console.log("§E — the call note survives a refresh");
  await p.evaluate(() => window.nav("dashboard")); await p.waitForTimeout(900);
  const call = await p.evaluate(() => { const x = document.querySelector('#briefing-list [data-act="briefCallDone"]'); return x ? JSON.parse(x.getAttribute("data-args")) : null; });
  if (call) {
    const [taskId, caseId] = call;
    const n0 = (await tbl(p, "case_notes", { case_id: caseId })).length;
    await p.evaluate(() => { const from = db.from.bind(db); window.__deadUpd = "case_tasks"; db.from = (tn) => { const q = from(tn); if (tn === window.__deadUpd) q.update = () => ({ eq: () => Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } }) }); return q; }; });
    await p.evaluate((id) => window.briefCallOutcome(id[0], id[1], "Spoke — actioned"), call); await p.waitForTimeout(700);
    const n1 = (await tbl(p, "case_notes", { case_id: caseId })).length;
    t = await p.evaluate((id) => sessionStorage.getItem("nx-call-noted:" + id), taskId);
    ok("E1 · the note is saved and remembered for this browser tab when the task write fails", n1 === n0 + 1 && /\|Spoke — actioned$/.test(t || ""), J([n0, n1, t]));
    // a refresh loses every in-memory marker; the mock's rows reset too, so the proof is that the marker is read back
    await p.reload(); await seed(p);
    await p.evaluate((id) => { window.__ins = 0; const from = db.from.bind(db); db.from = (tn) => { const q = from(tn); if (tn === "case_notes") { const i = q.insert.bind(q); q.insert = (r) => { window.__ins++; return i(r); }; } return q; }; return window.briefCallOutcome(id[0], id[1], "Spoke — actioned"); }, call); await p.waitForTimeout(700);
    t = await p.evaluate((id) => ({ ins: window.__ins, left: sessionStorage.getItem("nx-call-noted:" + id) }), taskId);
    ok("E2 · after a refresh the same outcome retries the task and files no second note; the marker is then cleared", t.ins === 0 && t.left === null && !!(await tbl(p, "case_tasks", { id: taskId }))[0].done_at, J(t));
    await p.evaluate((id) => { sessionStorage.setItem("nx-call-noted:" + id[0], "2020-01-01|No answer"); window.__ins = 0; return window.briefCallOutcome(id[0], id[1], "No answer"); }, call); await p.waitForTimeout(700);
    ok("E3 · a marker from another day does not swallow today's note", await p.evaluate(() => window.__ins) === 1);
  } else ok("E · a call task is on Today to test with", false);
  await p.context().close();

  console.log("§F — the harness seam");
  p = await boot({ width: 1366, height: 768 }, false);
  t = await p.evaluate(() => ({ review: document.querySelectorAll('[data-act="reviewLead"], [data-act="junkLead"]').length, msg: document.querySelectorAll(".lead-msg").length, accept: document.querySelectorAll('#briefing-list [data-act="acceptLead"]').length }));
  ok("F1 · in seam mode the lead rows are as they were", t.review === 0 && t.msg === 0 && t.accept > 0, J(t));
  p.evaluate(() => window.openAppt(null)); await p.waitForSelector("#appt-form"); await p.waitForTimeout(400);
  t = await p.evaluate(() => ({ time: document.querySelector("#appt-form").elements.time.value, chips: !!document.querySelector("#appt-date-chips") }));
  ok("F2 · and a new appointment still opens at 10:00 with no day chips", t.time === "10:00" && !t.chips, J(t));
  await p.context().close();

  ok("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  console.log(`\nR146: ${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
