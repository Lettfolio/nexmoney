/* R150 — the engine, part two (review item C4) and the first speed item for a phone (S4). Real mode.
   §A the call task's due date is production's formula; §B a hand-started retention case and the 08:00 run make the
   same successor (product, loan, value, ERC end, term, "Repeat client", a purchase becomes a remortgage);
   §C the migration file changes only those lines of the live function and keeps its guard;
   §D on a phone the page tidy-up passes run once per frame, not once per DOM change, and still finish before paint. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const REPO = "/root/nx";
const URL = "http://localhost:8099/admin/mock.html?as=p4&scope=default";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const boot = async (vp) => {
    const ctx = await b.newContext({ viewport: vp, hasTouch: vp.width < 500, isMobile: vp.width < 500 });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss().catch(() => {}));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto(URL);
    await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty")); await p.waitForTimeout(900);
    return p;
  };
  // independent date maths, in whole days on UTC noon
  const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const expectDue = (today, end) => { const lead = [addDays(today, 35), addDays(end, -120)].sort()[1]; const capped = [lead, addDays(end, -14)].sort()[0]; return [capped, addDays(today, 1)].sort()[1]; };

  console.log("§A — the call task's due date");
  let p = await boot({ width: 1366, height: 768 });
  const today = await p.evaluate(() => localDateStr());
  const ends = [addDays(today, 200), addDays(today, 150), addDays(today, 60), addDays(today, 20), addDays(today, 3), addDays(today, -40)];
  const got = await p.evaluate((ends) => ends.map((e) => retentionTaskDue(e)), ends);
  ends.forEach((e, i) => ok(`A${i + 1} · rate ending ${e}: due ${expectDue(today, e)}`, got[i] === expectDue(today, e), J([e, got[i]])));

  console.log("§B — a retention case started by hand and by the 08:00 run");
  const made = await p.evaluate(async (end) => {
    const db = window.__mockDb;
    const src = (await db.from("cases").select("*")).data.find((c) => c.client_id && c.stage !== "completed" && c.stage !== "not_proceeding");
    const base = { stage: "completed", rate_end_date: end, rate_end_estimated: false, rate_reminder_queued_at: null, lender: "Nationwide", product_name: "2yr fixed 4.19%", loan_amount: 245000, property_value: 320000, erc_end_date: end, term_years: 27, completed_at: new Date().toISOString(), property_address: "14 Test Road, Bournemouth BH1 1AA" };
    const a = (await db.from("cases").insert(Object.assign({ client_id: src.client_id, case_kind: "purchase" }, base)).select().single()).data;
    const r = await window.startRetentionCase(a.id, null, { silent: true, assumeConfirmed: true });
    const succA = (await db.from("cases").select("*").eq("retention_source_case_id", a.id)).data[0];
    const taskA = (await db.from("case_tasks").select("*").eq("case_id", succA && succA.id)).data[0];
    const bsrc = (await db.from("cases").insert(Object.assign({ client_id: src.client_id, case_kind: "purchase" }, base, { property_address: "15 Test Road, Bournemouth BH1 1AA" })).select().single()).data;
    const pt = (await db.from("cases").insert(Object.assign({ client_id: src.client_id, case_kind: "product_transfer" }, base, { property_address: "16 Test Road, Bournemouth BH1 1AA" })).select().single()).data;
    await db.rpc("queue_automated_emails");
    const succB = (await db.from("cases").select("*").eq("retention_source_case_id", bsrc.id)).data[0];
    const taskB = (await db.from("case_tasks").select("*").eq("case_id", succB && succB.id)).data[0];
    const succPT = (await db.from("cases").select("*").eq("retention_source_case_id", pt.id)).data[0];
    return { r, succA, taskA, succB, taskB, succPT };
  }, addDays(today, 150));
  const pick = (c) => c && { kind: c.case_kind, product_name: c.product_name, loan_amount: Number(c.loan_amount), property_value: Number(c.property_value), erc_end_date: c.erc_end_date, term_years: Number(c.term_years), lead_source: c.lead_source };
  const want = { kind: "remortgage", product_name: "2yr fixed 4.19%", loan_amount: 245000, property_value: 320000, erc_end_date: addDays(today, 150), term_years: 27, lead_source: "Repeat client" };
  ok("B1 · started by hand: the successor carries the deal and is a remortgage", J(pick(made.succA)) === J(want), J([made.r && made.r.status, pick(made.succA)]));
  ok("B2 · by the 08:00 run: the same", J(pick(made.succB)) === J(want), J(pick(made.succB)));
  ok("B3 · a product transfer stays a product transfer", made.succPT && made.succPT.case_kind === "product_transfer", J(made.succPT && made.succPT.case_kind));
  ok("B4 · both call tasks fall due on the same day, production's", made.taskA && made.taskB && made.taskA.due_date === expectDue(today, addDays(today, 150)) && made.taskB.due_date === made.taskA.due_date, J([made.taskA && made.taskA.due_date, made.taskB && made.taskB.due_date]));

  console.log("§C — the migration");
  const migDir = path.join(REPO, "supabase", "migrations");
  const migName = fs.readdirSync(migDir).find((f) => /_r150_retention_successor_parity\.sql$/.test(f));
  const mig = migName ? fs.readFileSync(path.join(migDir, migName), "utf8") : "";
  ok("C1 · one R150 migration in supabase/migrations", !!migName && /^\d{14}_/.test(migName), migName);
  const body = (s) => { const a = s.indexOf("CREATE OR REPLACE FUNCTION public.queue_automated_emails()"); return a < 0 ? "" : s.slice(a, s.indexOf("end $function$", a) + 14); };
  const migBody = body(mig);
  ok("C2 · it keeps the staff + second-factor guard and the advisory lock", /public\.session_ok\(\)/.test(migBody) && /pg_advisory_xact_lock\(hashtext\('nexmoney\.queue_comms'\)\)/.test(migBody));
  ok("C3 · the successor insert names the five deal columns and 'Repeat client'", /property_address, product_name, loan_amount, property_value,\s+erc_end_date, term_years, lead_source\)/.test(migBody) && /'Repeat client'\)/.test(migBody));
  ok("C4 · and maps the kind", /case when r\.case_kind in \('buy_to_let','product_transfer'\) then r\.case_kind else 'remortgage' end/.test(migBody));
  const snap = body(fs.readFileSync(path.join(REPO, "db", "_live_functions_snapshot.sql"), "utf8"));
  ok("C5 · the function snapshot holds the same body", snap === migBody, `${snap.length} vs ${migBody.length}`);

  console.log("§D — a phone: the tidy-up passes once per frame");
  await p.context().close();
  p = await boot({ width: 390, height: 844 });
  const t = await p.evaluate(async () => {
    let n = 0; const real = window.capLists; window.capLists = function () { n++; return real.apply(this, arguments); };
    const box = document.querySelector("#briefing-list");
    for (let i = 0; i < 12; i++) { const d = document.createElement("div"); d.className = "r150-probe"; box.appendChild(d); await Promise.resolve(); }
    const sync = n;
    await new Promise((r) => requestAnimationFrame(() => r()));
    const afterFrame = n;
    document.querySelectorAll(".r150-probe").forEach((d) => d.remove());
    window.capLists = real;
    return { sync, afterFrame };
  });
  ok("D1 · twelve separate DOM changes run no pass straight away", t.sync === 0, J(t));
  ok("D2 · …and one pass before the next frame", t.afterFrame === 1, J(t));
  await p.evaluate(() => { location.hash = "#clients"; }); await p.waitForTimeout(1500);
  const cap = await p.evaluate(() => { const rows = [...document.querySelectorAll("#page-clients .client-row")]; return { rows: rows.length, shown: rows.filter((r) => !r.hidden).length, more: !!document.querySelector("#page-clients .list-more") }; });
  ok("D3 · Clients on a phone still shows its first 20 rows and Show more", cap.rows <= 25 || (cap.shown === 20 && cap.more), J(cap));
  const moved = await p.evaluate(() => { location.hash = "#today"; return new Promise((r) => setTimeout(() => { const rows = [...document.querySelectorAll("#briefing-list .brief-row:not(.brief-subrow)")]; r({ rows: rows.length, pr: rows.filter((x) => x.dataset.pr).length }); }, 1500)); });
  ok("D4 · every Today row on a phone has had its Call/Text moved onto its button line", moved.rows > 0 && moved.pr === moved.rows, J(moved));

  console.log("§E — the harness seam and errors");
  ok("E1 · no page errors", errs.length === 0, J(errs.slice(0, 3)));
  console.log(`\nR150: ${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
