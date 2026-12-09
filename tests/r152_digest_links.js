/* R152 — the owner digest's links (review item C10). edge/owner-digest-v8.ts links each section to the back-office
   page its numbers come from. §A the source: every link is built from settings.site_url + /admin/#<hash>, and v8 is
   v7 with only the link lines changed; §B each hash the email uses opens the right page from a cold load, and an
   alert's case link opens that case. Real mode, owner. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const J = (x) => JSON.stringify(x);
const REPO = "/root/nx";
(async () => {
  console.log("§A — the source");
  // v7 left the tree in R152 (r97_docs A2: one source per function); read it from history, else skip A5.
  let v7 = null;
  try { v7 = require("child_process").execSync("git -C " + REPO + " show ed38303~1:edge/owner-digest-v7.ts", { stdio: ["ignore", "pipe", "ignore"] }).toString(); } catch (e) { /* shallow checkout */ }
  const v8 = fs.readFileSync(path.join(REPO, "edge", "owner-digest-v8.ts"), "utf8");
  ok("A1 · links are built from settings.site_url and /admin/#", /settings\.get\("site_url"\)/.test(v8) && /\$\{site\}\/admin\/#\$\{hash\}/.test(v8));
  const hashes = [...new Set([...v8.matchAll(/(?:heading\("[^"]+", |link\()"([a-z/]+)"/g)].map((m) => m[1]))].sort();
  ok("A2 · the email links to Today, Money, Protection and Retention", J(hashes) === J(["money", "protection", "retention", "today"]), J(hashes));
  ok("A3 · an alert with a case links to that case", /link\(a\.case_id \? `case\/\$\{a\.case_id\}` : "today"/.test(v8) && /select\("title, detail, severity, created_at, case_id"\)/.test(v8));
  ok("A4 · every link's address is escaped", /href="\$\{esc\(adminUrl\(hash\)\)\}"/.test(v8));
  const body8 = v8.slice(v8.indexOf("// owner-digest v7"));
  if (v7) {
    const a = v7.split("\n"), b = body8.split("\n");
    const changed = b.filter((l) => !a.includes(l));
    ok("A5 · v8 is v7 plus the link lines only", changed.length <= 16 && changed.every((l) => /link\(|heading\(|adminUrl|site_url|case_id|R152/.test(l)), J(changed.map((l) => l.trim().slice(0, 80))));
  }
  ok("A6 · the R86 second-factor gate and the cron-key path survive", /uc\.rpc\("session_ok"\)/.test(v8) && /req\.headers\.get\("x-cron-key"\)/.test(v8) && /second factor required/.test(v8));

  console.log("§B — each link opens its page");
  const b2 = await chromium.launch();
  const errs = [];
  const open = async (hash) => {
    const ctx = await b2.newContext({ viewport: { width: 1366, height: 768 } });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e)));
    await p.addInitScript(() => { window.__NEX_SKIP_TOUR = true; });
    await p.goto("http://localhost:8099/admin/mock.html?as=p4&scope=default#" + hash);
    await p.waitForTimeout(2500);
    const r = await p.evaluate((h) => ({ page: (document.querySelector(".page:not(.hidden)") || {}).id, shown: pageIsShown(h === "today" ? "dashboard" : h), modal: !document.querySelector("#modal-backdrop").classList.contains("hidden") }), hash);
    return { p, ctx, r };
  };
  const want = { today: "page-dashboard", money: "page-reports", protection: "page-protection", retention: "page-retention" };
  for (const h of Object.keys(want)) {
    const { ctx, r } = await open(h);
    ok(`B · #${h} opens ${h === "money" ? "Reports › Money" : want[h]}`, r.page === want[h] && r.shown && !r.modal, J(r));
    await ctx.close();
  }
  let { p, ctx } = await open("today");
  const caseId = await p.evaluate(async () => ((await window.__mockDb.from("cases").select("id").limit(1)).data || [])[0].id);
  await ctx.close();
  ({ ctx } = await open("case/" + caseId).then((x) => (p = x.p, x)));
  const r = await p.evaluate(() => ({ modal: !document.querySelector("#modal-backdrop").classList.contains("hidden"), type: currentModal && currentModal.type, id: currentModal && String(currentModal.id) }));
  ok("B5 · #case/<id> opens that case", r.modal && r.type === "case" && r.id === String(caseId), J(r));
  await ctx.close();
  ok("B6 · no page errors", errs.length === 0, J(errs.slice(0, 3)));
  console.log(`\nR152: ${pass} passed, ${fail} failed`);
  await b2.close(); process.exit(fail ? 1 : 0);
})();
