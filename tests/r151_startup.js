/* R151 — start-up, one wave fewer (review item S6). The factor check (listFactors) used to finish before my_role()
   and session_ok() were asked; the three now go out together, and the decisions are unchanged (r86_mfa covers
   every branch). Every call is slowed by 40 ms here so "together" can be told from "one after another". */
const { chromium } = require("playwright");
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log("  ✓ " + n); } else { fail++; console.log("  ✗ " + n + (d ? " — " + d : "")); } };
const LAG = 40;
const init = (lag) => {
  window.__NEX_SKIP_TOUR = true; window.__log = [];
  let real;
  const slow = (o, label) => new Proxy(o, { get(t, k) {
    const v = t[k];
    if (k === "then") return (res, rej) => { const e = { what: label.what, range: label.range || null, start: performance.now(), end: null }; window.__log.push(e);
      return new Promise((r) => setTimeout(r, lag)).then(() => t.then((x) => { e.end = performance.now(); return x; })).then(res, rej); };
    if (typeof v !== "function") return v;
    return function () { const out = v.apply(t, arguments); const l = k === "range" ? { what: label.what, range: [arguments[0], arguments[1]] } : label;
      return out && typeof out.then === "function" ? slow(out, l) : out; };
  } });
  const wrap = (c) => { const from = c.from.bind(c), rpc = c.rpc.bind(c);
    c.from = (t) => slow(from(t), { what: t }); c.rpc = (n, a) => slow(rpc(n, a), { what: "rpc " + n });
    const mfa = c.auth && c.auth.mfa; if (mfa && mfa.listFactors) { const lf = mfa.listFactors.bind(mfa); mfa.listFactors = function () { const e = { what: "listFactors", start: performance.now(), end: null }; window.__log.push(e); return new Promise((r) => setTimeout(r, lag)).then(() => lf()).then((x) => { e.end = performance.now(); return x; }); }; }
    return c; };
  Object.defineProperty(window, "supabase", { configurable: true, get() { return real; }, set(v) {
    if (v && v.createClient && !v.__w) { const cc = v.createClient.bind(v); v.createClient = function () { return wrap(cc.apply(null, arguments)); }; v.__w = 1; } real = v; } });
};
const boot = async (b, as) => { const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(String(e)));
  await p.addInitScript(init, LAG); await p.goto("http://localhost:8099/admin/mock.html?as=" + as + "&scope=default");
  await p.waitForFunction(() => document.querySelector("#briefing-list .brief-row, #briefing-list .empty"), null, { timeout: 30000 }); await p.waitForTimeout(1200); return p; };
const log = (p) => p.evaluate(() => window.__log.map((e) => ({ what: e.what, start: Math.round(e.start), end: e.end == null ? null : Math.round(e.end) })));
(async () => { const b = await chromium.launch();
  for (const [as, who] of [["p4", "owner"], ["p2", "adviser"]]) {
    console.log(`§A — start-up (${who})`);
    const p = await boot(b, as); const l = await log(p);
    const lf = l.filter((e) => e.what === "listFactors"), role = l.filter((e) => e.what === "rpc my_role"), sok = l.filter((e) => e.what === "rpc session_ok");
    ok(`A1 · ${who}: the factor check, my_role() and session_ok() are each asked once`, lf.length === 1 && role.length === 1 && sok.length === 1, JSON.stringify([lf.length, role.length, sok.length]));
    const starts = [lf[0], role[0], sok[0]].filter(Boolean).map((e) => e.start);
    ok(`A2 · ${who}: …all three together, not the factor check first`, starts.length === 3 && Math.max(...starts) - Math.min(...starts) < LAG / 2, JSON.stringify(starts));
    const set = l.find((e) => e.what === "settings");
    ok(`A3 · ${who}: nothing else is read before all three have answered`, set && [lf[0], role[0], sok[0]].every((e) => e && e.end != null && set.start >= e.end), JSON.stringify([set, lf[0], role[0], sok[0]]));
    ok(`A4 · ${who}: the app is up and no page error`, await p.evaluate(() => !document.querySelector("#app-view").classList.contains("hidden")) && p.errs.length === 0, JSON.stringify(p.errs.slice(0, 2)));
    await p.context().close();
  }
  console.log(`\nR151: ${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
