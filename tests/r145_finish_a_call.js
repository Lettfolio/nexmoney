/* R145 — "Finish a call on the row" (review items C1, P5, P8, the rest of F5 and F7). Real mode.
   §A a call task on Today is finished from its row; §B Log call moves the call task it answers and books nothing
   on a failed lookup; §C the case and client headers dial and log; §D coming back from a dialled number offers
   Log call; §E on a phone the follow-up fields wait for a follow-up; §F the harness seam is unchanged. */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const URL = "http://localhost:8099/admin/mock.html?as=p4";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (vp, real) => {
    const ctx = await b.newContext({ viewport: vp, hasTouch: vp.width < 500, isMobile: vp.width < 500 });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL + (real ? "&scope=default" : ""));
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(800);
    await p.evaluate(() => {
      window.__toasts = []; new MutationObserver(() => { const x = document.querySelector("#toast").textContent.trim(); if (x && window.__toasts[window.__toasts.length - 1] !== x) window.__toasts.push(x); }).observe(document.querySelector("#toast"), { childList: true, subtree: true, characterData: true });
      // a dialled number must not try to leave the page in a headless browser
      document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[href^="tel:"]'); if (a) e.preventDefault(); });
    });
    return p;
  };
  const tbl = (p, t, where) => p.evaluate(async ([t, w]) => { let q = window.__mockDb.from(t).select("*"); Object.entries(w || {}).forEach(([k, v]) => { q = q.eq(k, v); }); return (await q).data || []; }, [t, where]);
  const tomorrow = (p) => p.evaluate(() => { const d = new Date(localDateStr() + "T12:00:00"); d.setDate(d.getDate() + 1); return window.weekendRollYmd(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`).date; });
  const pressDone = (p, taskId) => p.evaluate((id) => { const x = [...document.querySelectorAll('#briefing-list [data-act="briefCallDone"]')].find((y) => y.getAttribute("data-args").includes(id)); if (!x) return false; x.click(); return true; }, taskId);
  const chip = (p, label) => p.evaluate((l) => { const x = [...document.querySelectorAll(".brief-call-out button")].find((y) => y.textContent.trim() === l); if (!x) return false; x.click(); return true; }, label);

  console.log("§A — a call task on Today");
  let p = await boot({ width: 1366, height: 768 }, true);
  let t = await p.evaluate(() => [...document.querySelectorAll('#briefing-list [data-act="briefCallDone"]')].map((x) => ({ args: JSON.parse(x.getAttribute("data-args")), title: x.closest(".brief-row").querySelector(".t").textContent.trim(), exp: x.getAttribute("aria-expanded") })));
  ok("A1 · a task whose title says call offers the outcome Done; other tasks keep the plain tick", t.length >= 1 && t.every((x) => /\b(call|ring|phone)\b/i.test(x.title)) && await p.evaluate(() => [...document.querySelectorAll('#briefing-list [data-act="briefDone"]')].every((x) => !/\b(call|ring|phone)\b/i.test(x.closest(".brief-row, .brief-subrow").querySelector(".t").textContent)) && document.querySelectorAll('#briefing-list [data-act="briefDone"]').length > 0), J(t));
  const [taskId, caseId] = t[0].args;
  const notes0 = (await tbl(p, "case_notes", { case_id: caseId })).length, tasks0 = (await tbl(p, "case_tasks", { case_id: caseId })).length;
  await pressDone(p, taskId); await p.waitForTimeout(200);
  t = await p.evaluate(() => { const o = document.querySelector(".brief-call-out"); return o ? { labels: [...o.children].map((x) => x.textContent.trim()), role: o.getAttribute("role"), name: o.getAttribute("aria-label"), focus: document.activeElement === o.children[0], exp: o.closest(".brief-row").querySelector('[data-act="briefCallDone"]').getAttribute("aria-expanded") } : null; });
  ok("A2 · Done opens the four outcomes and a plain tick on the row, named for a screen reader", t && J(t.labels) === J(["No answer", "Left voicemail", "Spoke — will call back", "Spoke — actioned", "Done, no note"]) && t.role === "group" && /call/i.test(t.name) && t.focus && t.exp === "true", J(t));
  ok("A3 · nothing is written until an outcome is pressed", (await tbl(p, "case_notes", { case_id: caseId })).length === notes0 && !(await tbl(p, "case_tasks", { id: taskId }))[0].done_at);
  await pressDone(p, taskId); await p.waitForTimeout(150);
  ok("A4 · pressing Done again puts the outcomes away", await p.evaluate(() => !document.querySelector(".brief-call-out")));
  await pressDone(p, taskId); await p.waitForTimeout(150); await chip(p, "No answer"); await p.waitForTimeout(900);
  let notes = await tbl(p, "case_notes", { case_id: caseId }), task = (await tbl(p, "case_tasks", { id: taskId }))[0];
  const tmr = await tomorrow(p);
  ok("A5 · No answer files \"Call: No answer\" on the case", notes.length === notes0 + 1 && notes.some((n) => n.body === "Call: No answer"), J(notes.map((n) => n.body).slice(-2)));
  ok("A6 · and moves the same task to the next working day — no second task", !task.done_at && task.due_date === tmr && (await tbl(p, "case_tasks", { case_id: caseId })).length === tasks0, J({ due: task.due_date, tmr }));
  ok("A7 · the toast says where the call went", await p.evaluate(() => /No answer logged — the call is back on/.test(window.__toasts[window.__toasts.length - 1] || "")), J(await p.evaluate(() => window.__toasts)));
  // bring it back to today so the row is on Today again
  await p.evaluate(async (id) => { await window.__mockDb.from("case_tasks").update({ due_date: localDateStr() }).eq("id", id); await window.loadBriefing(); }, taskId); await p.waitForTimeout(900);
  await pressDone(p, taskId); await p.waitForTimeout(150); await chip(p, "Spoke — actioned"); await p.waitForTimeout(900);
  notes = await tbl(p, "case_notes", { case_id: caseId }); task = (await tbl(p, "case_tasks", { id: taskId }))[0];
  ok("A8 · a connected outcome files the note and closes the task", notes.length === notes0 + 2 && notes.some((n) => n.body === "Call: Spoke — actioned") && !!task.done_at, J({ n: notes.length, done: task.done_at }));
  t = await p.evaluate(() => { const a = document.querySelector("#toast-action"); return { msg: document.querySelector("#toast").textContent, act: a && a.textContent }; });
  ok("A9 · the toast offers Reopen task, and it reopens it", /Call logged — task done/.test(t.msg) && t.act === "Reopen task", J(t));
  await p.evaluate(() => document.querySelector("#toast-action").click()); await p.waitForTimeout(900);
  task = (await tbl(p, "case_tasks", { id: taskId }))[0];
  ok("A10 · reopened: the task is open again and back on Today", !task.done_at && await p.evaluate((id) => [...document.querySelectorAll('#briefing-list [data-act="briefCallDone"]')].some((y) => y.getAttribute("data-args").includes(id)), taskId));
  await pressDone(p, taskId); await p.waitForTimeout(150); await chip(p, "Done, no note"); await p.waitForTimeout(900);
  notes = await tbl(p, "case_notes", { case_id: caseId }); task = (await tbl(p, "case_tasks", { id: taskId }))[0];
  ok("A11 · Done, no note is the old tick: task closed, no note written", !!task.done_at && notes.length === notes0 + 2, J({ n: notes.length - notes0 }));
  await p.evaluate(() => { const a = document.querySelector("#toast-action"); if (a) a.click(); }); await p.waitForTimeout(900);
  // two different outcomes pressed in the same instant: one call, one note
  const nQ = (await tbl(p, "case_notes", { case_id: caseId })).length;
  await pressDone(p, taskId); await p.waitForTimeout(150);
  await p.evaluate(() => { const bs = [...document.querySelectorAll(".brief-call-out button")]; bs.find((y) => y.textContent.trim() === "No answer").click(); bs.find((y) => y.textContent.trim() === "Spoke — actioned").click(); }); await p.waitForTimeout(1000);
  task = (await tbl(p, "case_tasks", { id: taskId }))[0]; notes = await tbl(p, "case_notes", { case_id: caseId });
  ok("A11b · two outcomes pressed at once file one note and apply that one outcome", notes.length === nQ + 1 && notes[notes.length - 1].body === "Call: No answer" && !task.done_at && task.due_date === tmr, J({ n: notes.length - nQ, due: task.due_date, done: task.done_at }));
  await p.evaluate(async (id) => { await window.__mockDb.from("case_tasks").update({ due_date: localDateStr() }).eq("id", id); await window.loadBriefing(); }, taskId); await p.waitForTimeout(900);
  // a note that cannot be written leaves the task alone
  await p.evaluate(() => { const from = db.from.bind(db); window.__deadIns = "case_notes"; db.from = (t) => { const q = from(t); if (t === window.__deadIns) q.insert = () => Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } }); return q; }; });
  await pressDone(p, taskId); await p.waitForTimeout(150); await chip(p, "Spoke — actioned"); await p.waitForTimeout(900);
  task = (await tbl(p, "case_tasks", { id: taskId }))[0];
  ok("A12 · if the note cannot be saved the task is not closed", !task.done_at && (await tbl(p, "case_notes", { case_id: caseId })).length === notes0 + 3);
  await p.evaluate(() => { window.__deadIns = null; });
  // the note saves but the task write fails: the same outcome pressed again retries the task and files no second note
  await p.evaluate(() => window.loadBriefing()); await p.waitForTimeout(900);   // A12 left the outcomes open on the row
  const nR = (await tbl(p, "case_notes", { case_id: caseId })).length;
  await p.evaluate(() => { const from = db.from.bind(db); window.__deadUpd = "case_tasks"; db.from = (t) => { const q = from(t); if (t === window.__deadUpd) q.update = () => ({ eq: () => Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } }) }); return q; }; });
  await pressDone(p, taskId); await p.waitForTimeout(150); await chip(p, "Spoke — actioned"); await p.waitForTimeout(900);
  task = (await tbl(p, "case_tasks", { id: taskId }))[0];
  const nR1 = (await tbl(p, "case_notes", { case_id: caseId })).length;
  await p.evaluate(() => { window.__deadUpd = null; });
  await pressDone(p, taskId); await p.waitForTimeout(150); await chip(p, "Spoke — actioned"); await p.waitForTimeout(900);
  const task2 = (await tbl(p, "case_tasks", { id: taskId }))[0];
  ok("A13 · a task write that fails after the note saved: pressing the outcome again closes the task and files no second note", !task.done_at && nR1 === nR + 1 && !!task2.done_at && (await tbl(p, "case_notes", { case_id: caseId })).length === nR + 1, J({ nR, nR1, done: task2.done_at }));
  await p.evaluate(async (id) => { await window.__mockDb.from("case_tasks").update({ done_at: null }).eq("id", id); await window.loadBriefing(); }, taskId); await p.waitForTimeout(900);

  console.log("§B — Log call answers the call task it was for");
  p.evaluate((id) => window.retLogCall(id), caseId); await p.waitForSelector("#overlay-modal #cs-call-save");
  await p.evaluate(() => [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "No answer").click());
  await p.evaluate(() => document.querySelector("#overlay-modal #cs-call-save").click()); await p.waitForTimeout(900);
  let tasks = await tbl(p, "case_tasks", { case_id: caseId }); task = tasks.find((x) => x.id === taskId);
  ok("B1 · No answer from Log call moves the open call task due today; it keeps its title and owner, and nothing is added", tasks.length === tasks0 && task.due_date === tmr && !tasks.some((x) => x.title === "Call again"), J(tasks.map((x) => [x.title, x.due_date])));
  ok("B2 · the toast says the call moved", await p.evaluate(() => /Call logged — the call is back on/.test(window.__toasts[window.__toasts.length - 1] || "")), J(await p.evaluate(() => window.__toasts.slice(-1))));
  // the task is now due tomorrow, i.e. later than today: a fresh unanswered call books its own "Call again"
  await p.evaluate(async (id) => { const d = new Date(); d.setDate(d.getDate() + 40); await window.__mockDb.from("case_tasks").update({ due_date: d.toISOString().slice(0, 10) }).eq("id", id); }, taskId);
  p.evaluate((id) => window.retLogCall(id), caseId); await p.waitForSelector("#overlay-modal #cs-call-save");
  await p.evaluate(() => { [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "Left voicemail").click(); document.querySelector("#overlay-modal #cs-call-save").click(); }); await p.waitForTimeout(900);
  tasks = await tbl(p, "case_tasks", { case_id: caseId });
  ok("B3 · a call task booked for a later date is left alone; the call-back is its own task", tasks.length === tasks0 + 1 && tasks.filter((x) => x.title === "Call again" && x.due_date === tmr).length === 1 && tasks.find((x) => x.id === taskId).due_date !== tmr, J(tasks.map((x) => [x.title, x.due_date])));
  p.evaluate((id) => window.retLogCall(id), caseId); await p.waitForSelector("#overlay-modal #cs-call-save");
  await p.evaluate(() => { [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "No answer").click(); document.querySelector("#overlay-modal #cs-call-save").click(); }); await p.waitForTimeout(900);
  tasks = await tbl(p, "case_tasks", { case_id: caseId });
  ok("B4 · a second unanswered call moves that \"Call again\"; still one", tasks.filter((x) => x.title === "Call again").length === 1 && tasks.length === tasks0 + 1);
  // the lookup fails
  const nB = (await tbl(p, "case_notes", { case_id: caseId })).length;
  await p.evaluate(() => { const from = db.from.bind(db); window.__deadSel = true; db.from = (t) => { const q = from(t); if (t === "case_tasks" && window.__deadSel) q.select = () => { const r = { data: null, error: { message: "TypeError: Failed to fetch" } }; const px = new Proxy(function () {}, { get: (_, k) => (k === "then" ? (res) => res(r) : () => px) }); return px; }; return q; }; window.__toasts.length = 0; });
  p.evaluate((id) => window.retLogCall(id), caseId); await p.waitForSelector("#overlay-modal #cs-call-save");
  await p.evaluate(() => { [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "No answer").click(); document.querySelector("#overlay-modal #cs-call-save").click(); }); await p.waitForTimeout(900);
  await p.evaluate(() => { window.__deadSel = false; });
  tasks = await tbl(p, "case_tasks", { case_id: caseId });
  t = await p.evaluate(() => ({ toasts: window.__toasts.slice(), open: !document.querySelector("#overlay-backdrop").classList.contains("hidden") }));
  ok("B5 · a failed lookup books nothing (no duplicate), keeps the note and says so; the sheet closes", tasks.length === tasks0 + 1 && (await tbl(p, "case_notes", { case_id: caseId })).length === nB + 1 && !t.open && /^Call logged, but the call-back was not booked/.test(t.toasts[t.toasts.length - 1] || ""), J(t));

  console.log("§C — the headers dial and log");
  const phone = await p.evaluate(async (id) => { const c = (await window.__mockDb.from("cases").select("client_id").eq("id", id).single()).data; const cl = (await window.__mockDb.from("clients").select("*").eq("id", c.client_id).single()).data; return { clientId: cl.id, phone: cl.phone, name: [cl.first_name, cl.last_name].filter(Boolean).join(" ") }; }, caseId);
  await p.evaluate((id) => window.openCase(id), caseId); await p.waitForSelector("#cs-logcall-btn"); await p.waitForTimeout(600);
  t = await p.evaluate(() => { const d = document.querySelector("#cs-dial-btn"), l = document.querySelector("#cs-logcall-btn"); return { href: d && d.getAttribute("href"), label: d && d.getAttribute("aria-label"), call: d && JSON.parse(d.dataset.call), log: l.textContent.trim(), next: d && d.nextElementSibling === l, h: d && [Math.round(d.getBoundingClientRect().height), Math.round(l.getBoundingClientRect().height)] }; });
  ok("C1 · the case header's 📞 dials the client's number and says who", !!phone.phone && t.href === "tel:" + String(phone.phone).replace(/[^\d+]/g, "") && t.label === "Ring " + phone.name && t.call.c === caseId && t.call.n === phone.name, J([t, phone]));
  ok("C2 · Log call is a labelled button beside it, the same height", t.log === "Log call" && t.next && t.h[0] === t.h[1], J(t));
  await p.evaluate(() => document.querySelector("#cs-logcall-btn").click()); await p.waitForTimeout(400);
  ok("C3 · it opens the log-call sheet over the case", await p.evaluate(() => !!document.querySelector("#overlay-modal #cs-logcall-panel #cs-call-save") && document.querySelector("#modal").dataset.record === "case"));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300); await p.evaluate(() => window.closeModal()); await p.waitForTimeout(500);
  await p.evaluate((id) => window.openClient(id), phone.clientId); await p.waitForSelector("#modal .client-contact-line"); await p.waitForTimeout(600);
  t = await p.evaluate(() => { const l = document.querySelector("#modal .client-contact-line"), a = l.querySelector('a[href^="tel:"]'), bt = l.querySelector("#client-logcall-btn"); return { tel: a && a.getAttribute("href"), call: a && a.dataset.call && JSON.parse(a.dataset.call), btn: bt && bt.textContent.trim(), vis: bt && bt.checkVisibility() }; });
  ok("C4 · the client header carries the same pair: the number dials, Log call logs", /^tel:/.test(t.tel || "") && t.call && t.call.cl === phone.clientId && t.btn === "Log call" && t.vis, J(t));
  const nC = (await tbl(p, "case_notes", {})).length;
  await p.evaluate(() => document.querySelector("#client-logcall-btn").click()); await p.waitForTimeout(700);
  t = await p.evaluate(() => ({ pick: !!document.querySelector("#overlay-modal #call-case-pick"), n: document.querySelectorAll("#overlay-modal #call-case-pick [data-case]").length, panel: !!document.querySelector("#overlay-modal #cs-call-save"), rec: document.querySelector("#modal").dataset.record, shown: !document.querySelector("#modal-backdrop").classList.contains("hidden") }));
  const cCases = await tbl(p, "cases", { client_id: phone.clientId }), live = cCases.filter((x) => x.stage !== "completed" && x.stage !== "not_proceeding");
  const direct = cCases.length === 1 || live.length === 1;
  ok("C5 · Log call stays on the client record: one (open) case goes straight to the sheet, otherwise it asks which case", t.rec === "client" && t.shown && (direct ? t.panel && !t.pick : t.pick && t.n === cCases.length), J([t, cCases.length, live.length]));
  if (!direct) { await p.evaluate(() => document.querySelector("#overlay-modal #call-case-pick [data-case]").click()); await p.waitForTimeout(700); }
  await p.evaluate(() => { [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "Spoke — actioned").click(); document.querySelector("#overlay-modal #cs-call-save").click(); }); await p.waitForTimeout(1500);
  t = await p.evaluate(() => ({ rec: document.querySelector("#modal").dataset.record, shown: !document.querySelector("#modal-backdrop").classList.contains("hidden"), tl: document.querySelector("#modal #tl-list") ? document.querySelector("#modal #tl-list").textContent : "" }));
  ok("C6 · the call is saved and the client record underneath shows it", (await tbl(p, "case_notes", {})).length === nC + 1 && t.rec === "client" && t.shown && /Spoke — actioned/.test(t.tl), J({ rec: t.rec, has: /Spoke — actioned/.test(t.tl) }));
  // the header line survives a save of the phone number
  await p.evaluate(() => [...document.querySelectorAll("#modal .rec-tabs > button")].find((x) => x.dataset.tab === "details").click()); await p.waitForTimeout(400);
  const ph = await p.evaluate(() => { const f = document.querySelector('#modal form [name="phone"]'); return f ? f.checkVisibility() : false; });
  if (ph) { await p.fill('#modal form [name="phone"]', "07700 900999"); await p.keyboard.press("Tab"); await p.waitForTimeout(900); }
  t = await p.evaluate(() => { const l = document.querySelector("#modal .client-contact-line"); return l ? { tel: l.querySelector('a[href^="tel:"]').getAttribute("href"), btn: !!l.querySelector("#client-logcall-btn") } : null; });
  ok("C7 · saving a new number repaints the line and keeps Log call", ph && t && t.tel === "tel:07700900999" && t.btn, J(t));
  await p.evaluate(() => window.closeModal()); await p.waitForTimeout(500);

  console.log("§D — dial, then log");
  const hide = (v) => p.evaluate((v) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v);
  await p.evaluate(() => window.nav("dashboard")); await p.waitForTimeout(900);
  t = await p.evaluate(() => { const a = document.querySelector('#briefing-list a[href^="tel:"][data-call]'); return a ? JSON.parse(a.dataset.call) : null; });
  ok("D1 · Today's 📞 says who it rings", t && (t.c || t.cl), J(t));
  const dial = t;
  await p.evaluate(() => { window.__toasts.length = 0; }); await hide(true); await hide(false); await p.waitForTimeout(200);
  ok("D2 · coming back to the app with no number tapped offers nothing", await p.evaluate(() => !window.__toasts.some((x) => /Log call to/.test(x))));
  await p.evaluate(() => document.querySelector('#briefing-list a[href^="tel:"][data-call]').click()); await p.waitForTimeout(150);
  ok("D3 · tapping the number alone offers nothing yet", await p.evaluate(() => !window.__toasts.some((x) => /Log call to/.test(x))));
  await hide(true); await hide(false); await p.waitForTimeout(250);
  t = await p.evaluate(() => { const a = document.querySelector("#toast-action"); return { msg: (document.querySelector("#toast .toast-msg") || {}).textContent, act: a && a.textContent, shown: !document.querySelector("#toast").classList.contains("hidden") }; });
  ok("D4 · back from the call: \"Log call to …?\" with one button", t.shown && t.msg === `Log call to ${dial.n || "this client"}?` && t.act === "Log call", J(t));
  await p.evaluate(() => document.querySelector("#toast-action").click()); await p.waitForTimeout(900);
  t = await p.evaluate(() => ({ panel: !!document.querySelector("#overlay-modal #cs-call-save"), pick: !!document.querySelector("#overlay-modal #call-case-pick") }));
  ok("D5 · the button opens the log-call sheet for that person", t.panel || t.pick, J(t));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__toasts.length = 0; }); await hide(true); await hide(false); await p.waitForTimeout(200);
  ok("D6 · the offer is made once", await p.evaluate(() => !window.__toasts.some((x) => /Log call to/.test(x))));
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); });
  t = await p.evaluate(() => [...document.querySelectorAll('a[href^="tel:"][data-call]')].length);
  await p.evaluate(() => window.nav("retention")); await p.waitForTimeout(1200);
  const tr = await p.evaluate(() => { const a = [...document.querySelectorAll('#page-retention a[href^="tel:"]')]; return { n: a.length, withCtx: a.filter((x) => x.dataset.call && JSON.parse(x.dataset.call).c).length }; });
  ok("D7 · Retention rows' numbers carry their case", tr.n === 0 || tr.withCtx === tr.n, J(tr));
  await p.context().close();

  console.log("§E — the log-call sheet on a phone");
  p = await boot({ width: 390, height: 844 }, true);
  p.evaluate((id) => window.retLogCall(id), caseId); await p.waitForSelector("#overlay-modal #cs-call-save"); await p.waitForTimeout(300);
  const fu = () => p.evaluate(() => { const q = (s) => document.querySelector("#overlay-modal " + s); return { row: q(".cs-call-fu-row").checkVisibility(), lab: q('label[for="cs-call-fu-title"]').checkVisibility(), chips: q(".due-chips").checkVisibility(), save: q("#cs-call-save").getBoundingClientRect().bottom <= innerHeight + 1, h: Math.round(document.querySelector("#overlay-modal").getBoundingClientRect().height) }; });
  t = await fu();
  ok("E1 · the follow-up fields are away until a follow-up is chosen; the day chips and Save are on screen", !t.row && !t.lab && t.chips && t.save, J(t));
  const h0 = t.h;
  await p.evaluate(() => [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "No answer").click()); await p.waitForTimeout(200);
  t = await fu();
  ok("E2 · No answer books the call-back and shows it", t.row && await p.evaluate(() => document.querySelector("#overlay-modal #cs-call-fu-title").value === "Call again"), J(t));
  await p.evaluate(() => [...document.querySelectorAll("#overlay-modal #cs-call-outcome-chips .tl-chip")].find((x) => x.dataset.outcome === "Spoke — actioned").click()); await p.waitForTimeout(200);
  t = await fu();
  ok("E3 · a connected outcome withdraws it and the fields go away again", !t.row, J(t));
  await p.evaluate(() => document.querySelector("#overlay-modal .fu-chip[data-days='3']").click()); await p.waitForTimeout(200);
  t = await fu();
  ok("E4 · a day chip brings them back with its date", t.row && await p.evaluate(() => !!document.querySelector("#overlay-modal #cs-call-fu-due").value), J(t));
  ok("E5 · the sheet is shorter than the screen when it opens", h0 < 844, String(h0));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  t = await p.evaluate(() => { const b2 = document.querySelector('#briefing-list [data-act="briefCallDone"]'); if (!b2) return null; const d = b2.closest("details"); if (d) d.open = true; b2.click(); const o = document.querySelector(".brief-call-out"); return [...o.children].map((x) => Math.round(x.getBoundingClientRect().height)); });
  ok("E6 · on a phone each outcome on the row is a full-size target", !t || t.every((h) => h >= 44), J(t));
  await p.evaluate((id) => window.openCase(id), caseId); await p.waitForSelector("#cs-logcall-btn"); await p.waitForTimeout(600);
  t = await p.evaluate(() => { const d = document.querySelector("#cs-dial-btn").getBoundingClientRect(), l = document.querySelector("#cs-logcall-btn").getBoundingClientRect(), a = document.querySelector("#cs-sticky-actions"); return { d: [Math.round(d.width), Math.round(d.height)], l: [Math.round(l.width), Math.round(l.height)], sameRow: Math.abs(d.top - l.top) < 2, fit: a.scrollWidth <= a.clientWidth + 1, text: document.querySelector("#cs-logcall-btn").textContent.trim() }; });
  ok("E7 · the phone case header shows 📞 and Log call side by side, both 44px, nothing off the edge", t.d[0] >= 44 && t.d[1] >= 44 && t.l[1] >= 44 && t.sameRow && t.fit && t.text === "Log call", J(t));
  await p.context().close();

  console.log("§F — the harness seam");
  p = await boot({ width: 1366, height: 768 }, false);
  t = await p.evaluate(() => ({ callDone: document.querySelectorAll('[data-act="briefCallDone"]').length, done: document.querySelectorAll('#briefing-list [data-act="briefDone"]').length }));
  ok("F1 · in seam mode every task keeps the plain tick", t.callDone === 0 && t.done > 0, J(t));
  await p.evaluate((id) => window.openCase(id), caseId); await p.waitForSelector("#cs-logcall-btn"); await p.waitForTimeout(500);
  t = await p.evaluate(() => ({ dial: !!document.querySelector("#cs-dial-btn"), log: document.querySelector("#cs-logcall-btn").textContent.trim() }));
  ok("F2 · and the case header is as it was", !t.dial && t.log === "📞 Log call", J(t));
  await p.context().close();

  ok("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
  console.log(`\nR145: ${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
