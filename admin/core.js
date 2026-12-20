// @ts-check
/* ==========================================================================
   NexMoney Back Office — admin/core.js  (R78 · A7)
   The first carve of app.js: PURE, DEPENDENCY-FREE LEAF UTILITIES, loaded BEFORE app.js. A declaration
   may live here only if it references nothing in app.js at its own DEFINITION time (HARNESS.md "R78 · A").
   In order: the error-capture block (installed first so nothing can throw unseen) + dbFail(); $, esc,
   debounce; fmtD / localDateStr / localMonthStr; fmtM / fmtM2; the toast machinery; inChunks, readAll.
   ========================================================================== */

/* ==========================================================================
   R21 Part A — global client-side error capture (the safety net BELOW
   showFail()/renderLoadError()). Installed here, the earliest safe point after
   `db` exists, so the two window listeners are registered before init() runs and
   catch anything the per-view handlers and the bootstrap catch don't.

   ERROR_LOG is an in-memory ring buffer (capped, session-only, NEVER persisted,
   NEVER sent over the network). Each entry:
     { t:<ISO>, kind:"error"|"promise"|"caught", msg, where, count, [stack],
       [recordId], user:ME?.email, role:MY_ROLE, view:<hash/path> }
   De-dupe: a repeat of the LAST entry's msg inside ERROR_DEDUPE_MS bumps its
   `count` instead of pushing a new row (stops a render loop flooding the buffer)
   and shows NO extra toast. Only a genuinely-new error raises ONE non-blocking
   toast. logClientError() is itself fully try/caught — logging can never throw.
   Privacy: we record message/stack/where only, never the Supabase key or vault
   data, and the buffer is visible solely to owner/admin via the Diagnostics panel. */
const ERROR_LOG = [];
const ERROR_LOG_CAP = 100;
const ERROR_DEDUPE_MS = 5000;
let errorEventsOff = false;   // R30 — once error_events is proven absent/denied this session, stop trying to persist (no console-error storms)
function logClientError(kind, message, detail) {
  try {
    detail = detail || {};
    let msg = String((message && message.message) || message || "").trim();
    if (!msg) msg = "(no message)";
    if (msg.length > 500) msg = msg.slice(0, 500);
    const now = Date.now();
    const last = ERROR_LOG[ERROR_LOG.length - 1];
    if (last && last.msg === msg && (now - (last._ms || 0)) <= ERROR_DEDUPE_MS) {
      last.count = (last.count || 1) + 1;   // de-dupe: bump count, no new row, no new toast
      last._ms = now;
      return;
    }
    const entry = { t: new Date().toISOString(), _ms: now, kind: kind || "error", msg, where: detail.where || "", count: 1 };
    if (detail.recordId != null) entry.recordId = String(detail.recordId);
    if (detail.stack) entry.stack = String(detail.stack).slice(0, 2000);
    try { entry.user = ME ? ME.email : undefined; } catch (_) {}
    try { entry.role = MY_ROLE; } catch (_) {}
    try { entry.view = (location.hash || location.pathname || ""); } catch (_) {}
    ERROR_LOG.push(entry);
    while (ERROR_LOG.length > ERROR_LOG_CAP) ERROR_LOG.shift();
    /* R78 · A6 — detail.quiet suppresses ONLY this generic toast (dbFail brings its own,
       specific one); the entry, the de-dupe and the fingerprint below are untouched by it. */
    if (!detail.quiet) { try { toast("Something went wrong — a diagnostic was logged."); } catch (_) {} }
    /* R30 — best-effort, SANITISED cross-session fingerprint. Only on the NEW-entry
       path (the de-dupe branch above early-returns, so a flood inserts at most one
       row per genuinely-new error). The payload has EXACTLY four coarse fields and
       is built ONLY from local vars — no way for message/stack/recordId/name/email
       to reach it. error_type = the JS error CLASS name from the stack (never the
       message after the colon) or the kind; location = code file:line/fn only;
       page = the base route (ids stripped); role = the staff role already captured.
       Fire-and-forget with BOTH .then handlers so it can never throw or raise an
       unhandledrejection (which would re-enter logClientError → infinite loop). */
    const m = String(detail.stack || "").match(/^\s*([A-Z][A-Za-z]*(?:Error|Exception))\b/);
    const etype = m ? m[1] : (kind || "error");
    const location_ = String(entry.where || "").slice(0, 120);
    let page = "";
    try { page = String(location.hash || "").replace(/^#/, "").split(/[/?]/)[0].slice(0, 40); } catch (_) {}
    try {
      if (!errorEventsOff && /** @type {any} */ (window).db && db.from) {
        db.from("error_events").insert([{ error_type: etype, location: location_, page: page, role: entry.role || null }])
          .then((res) => { const c = res && res.error && res.error.code;
                           if (c === "42P01" || c === "42501" || c === "PGRST205" || c === "PGRST106") errorEventsOff = true; },
                () => {});   // BOTH handlers present → no unhandledrejection → no recursion
      }
    } catch (_) {}
  } catch (_) { /* logging must NEVER throw */ }
}
window.logClientError = logClientError;      // so caught-but-notable errors + tests can record one
// @ts-ignore -- R94 · B4: the harness reads window.__errorLog; Window has no typing for it.
window.__errorLog = ERROR_LOG;               // stable reference; tests read .length (mutated in place)
try {
  window.addEventListener("error", (e) => {
    logClientError("error", (e && (e.message || (e.error && e.error.message))) || "Uncaught error",
      { where: e && e.filename ? (e.filename + ":" + (e.lineno || 0)) : "", stack: e && e.error && e.error.stack });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e && e.reason;
    logClientError("promise", (r && (r.message || r)) || "Unhandled promise rejection",
      { where: "unhandledrejection", stack: r && r.stack });
  });
} catch (_) { /* addEventListener unavailable — nothing else we can safely do */ }

/* ==========================================================================
   R78 · A6 — dbFail(where, error[, msg]): ONE DOOR FOR A DATABASE FAILURE.

   Seventy-eight call sites used to do `toast("Error: " + error.message)` and
   tell the diagnostics log nothing, so the Diagnostics panel (R30) heard only
   about UNCAUGHT errors while every refused write was swallowed with a toast.
   dbFail keeps each site's user-visible wording BYTE-IDENTICAL (the default
   message is exactly the old concatenation, including "Error: undefined" for
   a message-less object — honesty over polish) and ADDS the logging:
   a "caught"-kind ERROR_LOG entry + the best-effort error_events fingerprint,
   with logClientError's own generic toast suppressed (detail.quiet) so the
   user still sees ONE toast, the specific one.

   RULE (HARNESS.md "R78 · A"): every NEW db-failure toast goes through dbFail.
   Returns undefined, like toast, so `return dbFail(...)` keeps call-site shape.
   ========================================================================== */
/* R138 — "HAS THIS BROWSER WRITTEN ANYTHING SINCE?" One counter, bumped at the doors every write passes: the
   db.from(...).insert/update/upsert/delete and db.rpc wraps in app.js, and fnFetch below for the edge functions.
   Today reads it to decide whether a return visit inside a minute may keep what is already on screen. */
let dbWriteSeq = 0;
const READ_ONLY_RPC = /^(get_|has_|find_|my_role$|session_ok$)/;
function fnFetch(url, opts) { dbWriteSeq++; return fetch(url, opts); }
/* R143 · S2: a dropped connection reads as one plain sentence, never "TypeError: Failed to fetch". */
const NET_FAIL_RE = /failed to fetch|networkerror|load failed|network request failed/i;
/** @param {any} e @returns {boolean} */
function isNetFail(e) { return !!e && NET_FAIL_RE.test(String((typeof e === "object" && e.message) || e)); }
function dbFail(where, error, msg) {
  try { todayFresh = null; } catch (_) { /* app.js not evaluated yet */ }   // R138: a failed read is not a page worth keeping
  const m = error && typeof error === "object" ? error.message : error;
  try { logClientError("caught", m == null ? "(no message)" : String(m), { where: where || "", stack: error && error.stack, quiet: true }); } catch (_) { /* logging must never block the toast */ }
  if (isNetFail(error)) return toast("No connection — that didn't go through. Check the signal and try again.");
  return toast(msg != null ? msg : "Error: " + m);
}
window.dbFail = dbFail;

const $ = (s) => document.querySelector(s);
const esc = (s) => (s == null ? "" : String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));

/* ===== R95 DELEGATION KIT =====
   R95 · B1: script-src loses 'unsafe-inline', so markup names a GLOBAL fn and one document listener calls it.
   data-act=NAME data-args='[JSON]' ("$event"/"$this" substituted) data-on="change" (default click) — nearest match wins;
   data-stop = click barrier (stopImmediatePropagation: this is the FIRST document listener); data-prevent =
   preventDefault (a[href="#"] clicks and submits always). `this` and ev.currentTarget = the [data-act] element,
   as an inline handler saw them. error/toggle do not bubble: caught in capture, on the element itself only. */
/** @type {Set<string>} */
const actWarned = new Set();
/** @type {WeakSet<Element>} */
const actBusy = new WeakSet();
/** @param {Element} el @param {Event} ev @returns {any[]} */
function actArgs(el, ev) {
  const raw = el.getAttribute("data-args");
  let list = [];
  if (raw) {
    try { list = JSON.parse(raw); } catch (_) { list = []; }
    if (!Array.isArray(list)) list = [list];
  }
  return list.map((a) => (a === "$event" ? ev : a === "$this" ? el : a));
}
/** @param {Element} el @param {Event} ev */
function actRun(el, ev) {
  const name = el.getAttribute("data-act") || "";
  if (ev.type === "submit" || el.hasAttribute("data-prevent")
      || (ev.type === "click" && el.tagName === "A" && el.getAttribute("href") === "#")) ev.preventDefault();
  if (!name) return;
  const fn = /** @type {any} */ (window)[name];
  if (typeof fn !== "function") {
    if (!actWarned.has(name)) { actWarned.add(name); console.error(`data-act: no global function "${name}"`); }
    return;
  }
  try { Object.defineProperty(ev, "currentTarget", { value: el, configurable: true }); } catch (_) { /* best effort */ }
  /* R143 · S8: a second press while the first is still at work is ignored (a double tap wrote two tasks). Clicks
     only; the hold lets go when the handler settles, or after 8 s for one that never does. */
  if (ev.type === "click" && actBusy.has(el)) return;
  const out = fn.apply(el, actArgs(el, ev));
  if (ev.type !== "click" || !out || typeof out.then !== "function") return;
  actBusy.add(el);
  const free = () => { actBusy.delete(el); };
  const t = setTimeout(free, 8000);
  out.then(() => { clearTimeout(t); free(); }, (/** @type {any} */ e) => { clearTimeout(t); free(); throw e; });
}
/** @param {Event} ev */
function actDispatch(ev) {
  const t = /** @type {any} */ (ev.target);
  let el = t && t.nodeType === 1 ? t : t && t.parentElement;
  for (; el && el.nodeType === 1; el = el.parentElement) {
    if (el.hasAttribute("data-act") && (el.getAttribute("data-on") || "click") === ev.type) {
      actRun(el, ev);
      if (ev.type === "click" && el.hasAttribute("data-stop")) ev.stopImmediatePropagation();
      return;
    }
    if (ev.type === "click" && el.hasAttribute("data-stop")) { ev.stopImmediatePropagation(); return; }
  }
}
/** @param {Event} ev */
function actDispatchSelf(ev) {
  const el = /** @type {any} */ (ev.target);
  if (el && el.nodeType === 1 && el.hasAttribute("data-act") && el.getAttribute("data-on") === ev.type) actRun(el, ev);
}
["click", "change", "input", "submit", "keydown"].forEach((type) => document.addEventListener(type, actDispatch, false));
/* R147 · D4: a click-act on something that is not a native control (a row's name, a table row) answers Enter and
   Space when it has the cursor, as a button would. */
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  const el = /** @type {any} */ (ev.target);
  if (!el || el.nodeType !== 1 || !el.hasAttribute("data-act") || !el.hasAttribute("tabindex")) return;
  if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(el.tagName) || (el.getAttribute("data-on") || "click") !== "click") return;
  ev.preventDefault();
  el.click();
});
["error", "toggle"].forEach((type) => document.addEventListener(type, actDispatchSelf, true));
/** The kit attributes for generated HTML: actAttr("openCase", id) → data-act="openCase" data-args="[&quot;…&quot;]".
 * @param {string} name @param {...any} args @returns {string} */
function actAttr(name, ...args) {
  return `data-act="${esc(name)}"` + (args.length ? ` data-args="${esc(JSON.stringify(args))}"` : "");
}
/* ===== END R95 DELEGATION KIT ===== */
/* R18-P2 — trailing-edge debounce for high-frequency search/filter inputs. The wrapped fn reads the live
   input value at fire time, so the delayed call always sees the latest keystroke. */
function howFold(o) {
  const x = o || {};
  const id = x.id ? ` id="${esc(x.id)}"` : "";
  const open = x.open ? " open" : "";
  const cls = "rep-howcounted how-fold" + (x.cls ? " " + esc(x.cls) : "");
  return `<details class="${cls}"${id}${open}><summary>${esc(x.title || "How this works")}</summary><div class="rep-howcounted-body">${x.html || ""}</div></details>`;
}

function debounce(fn, wait) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}
/* T1-21 — fmtD no longer hands a non-ISO string to new Date(). `new Date("01/02/2026")` is parsed
   by the engine as US month-first and silently renders "2 Jan 2026" for a UK 1 February, which is
   exactly how a mis-read import date survived review. Date objects, timestamps and ISO strings
   (the only thing the database ever stores) format as before; anything else is shown verbatim
   (esc'd, since the only source of non-ISO values is un-normalised imported text). */
/* R73 · B4 — the month names are a FIXED TABLE, not toLocaleDateString's.
   `{ month: "short" }` under current ICU renders September as "Sept" (four
   letters) while the other eleven are three, so a column of dates went ragged
   exactly where the rate-end book is busiest, and the same date rendered
   differently on two machines with different ICU versions. Eleven strings is a
   cheaper guarantee than a locale negotiation. */
const FMT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* R101: one date-and-time style site-wide — "12 Nov 2026, 11:10", no seconds. */
const fmtDT = (d) => {
  const t = new Date(d);
  if (!d || isNaN(t.getTime())) return "—";
  return `${t.getDate()} ${FMT_MONTHS[t.getMonth()]} ${t.getFullYear()}, ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
};
const fmtD = (d) => {
  if (!d) return "—";
  if (typeof d === "string" && !/^\d{4}-\d{2}-\d{2}/.test(d)) return esc(d);
  const t = new Date(d);
  if (isNaN(t.getTime())) return esc(String(d));
  /* Date-only strings are read as the calendar day they name (getUTC*), exactly as
     toLocaleDateString did for them; a full timestamp keeps local-time reading. */
  const dateOnly = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const day = dateOnly ? t.getUTCDate() : t.getDate();
  const mon = dateOnly ? t.getUTCMonth() : t.getMonth();
  const yr = dateOnly ? t.getUTCFullYear() : t.getFullYear();
  return `${day} ${FMT_MONTHS[mon]} ${yr}`;
};
// UK-local (Europe/London) date-only string YYYY-MM-DD. en-CA gives ISO-style ordering.
// Used for "today"/overdue/horizon comparisons so they don't drift to the UTC calendar date after midnight BST.
// R18-P1: ONE module-level Intl.DateTimeFormat singleton — building a new formatter per call cost
// ~100k allocations on a Reports render (12.9s). Same locale/options, so output is byte-identical.
const _localDateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" });
const localDateStr = (d) => _localDateFmt.format(d ? new Date(d) : new Date());
// UK-local YYYY-MM month bucket for report grouping.
const localMonthStr = (d) => localDateStr(d).slice(0, 7);
const fmtM = (n) => (n == null || n === "" || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }));
// Exact-pence money — for fee figures on the case detail / evidence pack only. Dashboards keep fmtM (whole pounds).
const fmtM2 = (n) => (n == null || n === "" || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/* R12a·D12: THE TOAST CAN NOW CARRY ONE ACTION. It was text-only, which is why "Task done" was a one-way
   door: the row vanished from every list and the only route back was the database. */
const TOAST_ACTION_MS = 10000;
const TOAST_MS = 4500;   // R73 · B1 — non-action toasts
/* R76 · A4 — `action2`, a SECOND optional action on the same toast. The R12a·D12 "one action"
   rule stands for everything that existed before this round: nothing old passes it, and the one
   new caller (an appointment recorded as ATTENDED offering "Log what was discussed" beside its
   Undo) exists precisely because the two verbs belong to the same ten seconds. `#toast-action`
   stays the FIRST button in the DOM and stays the primary action (Undo, where there is one), so
   every suite that presses `#toast-action` keeps pressing what it always pressed; the second
   button is `#toast-action-2` and is ignored when no `action` came with it. */
function toast(msg, action, action2) {
  const t = $("#toast");
  clearTimeout(t._h);
  const live = action && action.label && typeof action.onClick === "function";
  const live2 = live && action2 && action2.label && typeof action2.onClick === "function";
  if (live) {
    t.innerHTML = '<span class="toast-msg"></span><button type="button" class="toast-action" id="toast-action"></button>'
      + (live2 ? '<button type="button" class="toast-action toast-action-2" id="toast-action-2"></button>' : "");
    t.querySelector(".toast-msg").textContent = msg;
    const wireA = (sel, act) => {
      const b = t.querySelector(sel);
      b.textContent = act.label;
      b.onclick = () => {
        clearTimeout(t._h);
        t.classList.add("hidden");
        t.classList.remove("has-action");
        act.onClick();
      };
    };
    wireA("#toast-action", action);
    if (live2) wireA("#toast-action-2", action2);
    t.classList.add("has-action");
  } else {
    t.classList.remove("has-action");
    t.textContent = msg;   // replaces any previous action markup outright
  }
  t.classList.remove("hidden");
  /* R73 · B1: 3.2s was under the ~4s a screen reader needs to finish announcing a long confirmation, and
     under what a reader needs to find a bar that has just moved to the corner of the screen. */
  t._h = setTimeout(() => { t.classList.add("hidden"); t.classList.remove("has-action"); }, live ? (action.ms || TOAST_ACTION_MS) : TOAST_MS);
}

/* R64-HF1 — CHUNKED .in() READS. PostgREST puts an .in() list in the URL; above roughly 500 UUIDs
   the request is a 400 Bad Request and the WHOLE read silently returns nothing. The 69-case mock
   never gets near that; production does (the Retention feed is 725+ cases, v_alerts is 1,000 rows,
   a select-all on the completed book is 1,871 ids) — which is how the property chips and R64's
   tel: links on the Retention rows rendered as "nothing" without a single console error. Every
   batch read that can be feed-sized goes through this: slices of IN_CHUNK ids run in parallel, the
   rows are concatenated, and the first error (if any) is returned in the usual {data, error} shape.
   `build(slice)` returns the query for one slice. Nothing here calls .catch on a builder. */
const IN_CHUNK = 150;
async function inChunks(ids, build) {
  const list = [...new Set((ids || []).filter(Boolean))];
  if (!list.length) return { data: [], error: null };
  const slices = [];
  for (let i = 0; i < list.length; i += IN_CHUNK) slices.push(list.slice(i, i + IN_CHUNK));
  const results = await Promise.all(slices.map((sl) => Promise.resolve(build(sl))));
  const bad = results.find((r) => r && r.error);
  return { data: results.flatMap((r) => (r && r.data) || []), error: bad ? bad.error : null };
}
/* R69-HF1 — PAGED FULL-TABLE READS. THE 1,000-ROW CEILING IS REAL AND `.limit()` CANNOT LIFT IT.

   R18/R23 raised REPORTS_ROW_CAP/OWNER_ROW_CAP to 20,000 and hung `.limit(OWNER_ROW_CAP)` on every
   owner-facing whole-table read, believing that lifted PostgREST's default `max-rows`. It does not.
   `max-rows` is a HARD SERVER ceiling: `.limit(n)` can only ever ask for FEWER rows than the server
   is willing to send, never more. Proven in Daniel's browser on 27 Aug, against the live database:

     db.from('clients').select('id',{count:'exact'}).order('last_name').limit(20000)
       → data.length 1000, count 1161          ← 161 clients simply absent, no error, no warning
     db.from('cases').select('id',{count:'exact'}).limit(20000)
       → data.length 1000, count 2015
     db.from('clients').select('id').order('last_name').range(1000, 1999)
       → 161 rows                              ← paging PAST the ceiling is the only way through

   So since the back-book import (1,161 clients / 2,015 cases) every one of those reads has silently
   returned the first 1,000 rows in its order: the case modal's client picker is ordered by surname,
   so "Whitcombe" onwards vanished — and a case whose client is not in the picker cannot be saved at
   all. The 69-case mock never reaches 1,000 rows, which is exactly why no suite ever noticed (the
   mock now enforces the same ceiling — see MOCK_MAX_ROWS in mock-supabase.js).

   readAll() takes an ALREADY-BUILT query (filters and ORDER applied, NO .limit()/.range() of its
   own) and walks it in PAGE-sized windows via `.range(from, from + PAGE - 1)` until a short page
   (the end of the table) or `cap` rows. It returns the SAME `{data, error}` shape every caller
   already handles, so a call site converts by wrapping the builder and deleting its `.limit(...)`.

   Notes that matter:
   · ORDER IS NOT OPTIONAL. Paging an unordered read can repeat or skip rows between requests, so
     every converted site keeps its ORDER clause, and where that order is not unique it gained a
     secondary `.order("id")` (e.g. `.order("last_name")` → `.order("last_name").order("id")`).
   · RE-AWAITING THE SAME BUILDER IS CORRECT in supabase-js v2 (verified against postgrest-js
     2.110.7, re-checked on 2.120.0 (R153), the version index.html pins). `.range(from, to)` does
     `url.searchParams.set('offset', from)` and `url.searchParams.set('limit', to - from + 1)` —
     `set`, not append, so calling `.range()` again overwrites the previous window (and would
     overwrite an earlier `.limit()` too). PostgrestBuilder is a thenable, not a promise: its
     `then()` builds and fires a FRESH fetch every time it is awaited and caches nothing. So one
     builder, re-ranged and re-awaited per page, is a correct pager and no builder FUNCTION is
     needed. (The mock's Builder behaves the same way: `_run()` per `then()`, `_range` overwritten.)
   · `Promise.resolve(...)` around every await, per the house rule — a PostgrestBuilder has no
     `.catch`, so it must never be treated as a real promise.
   · `count:'exact'` is preserved from the FIRST page (PostgREST reports the true total in
     content-range on every page regardless of the window, so the first one is enough).
   · An error on any page returns `{data: rowsSoFar, error}` — the rows already in hand, plus the
     error, so a tolerant caller (softRows) degrades exactly as it did before.
   · The cap still BITES at `cap` rows, so `ownerCapHit(rows)` / `noteRowCap(label, rows)`
     (`rows.length === CAP`) keep working unchanged — readAll stops AT the cap, never past it.
   · NEVER pass a `.single()`, `.maybeSingle()` or `head:true` builder to readAll: those are not
     row-window reads and `.range()` on them is meaningless. */
const READ_PAGE = 1000;   // PostgREST's default max-rows — asking for more per page just gets this
async function readAll(q, opts) {
  const o = opts || {};
  const cap = Number(o.cap) > 0 ? Number(o.cap) : OWNER_ROW_CAP;
  const pageSize = Number(o.page) > 0 ? Number(o.page) : READ_PAGE;
  const rows = [];
  let count = null, from = 0;
  for (;;) {
    const want = Math.min(pageSize, cap - rows.length);
    if (want <= 0) break;                                  // reached the cap — stop AT it, not past it
    let res;
    try {
      res = await Promise.resolve(q.range(from, from + want - 1));
    } catch (e) {
      return { data: rows, error: { message: String((e && e.message) || e), code: "READALL" }, count };
    }
    if (!res || res.error) return { data: rows, error: (res && res.error) || { message: "read failed" }, count };
    if (count == null && res.count != null) count = res.count;
    const got = Array.isArray(res.data) ? res.data : [];
    for (let i = 0; i < got.length; i++) rows.push(got[i]);
    if (got.length < want) break;                          // short page = end of the table
    from += got.length;
  }
  return { data: rows, error: null, count };
}

/* R81 · A3 — deploy handshake stamp. Every round that edits ANY of index.html / core.js /
   reports-money.js / app.js bumps the tag IN ALL FOUR PLACES (see nxCheckBuildTags in app.js). */
// @ts-ignore -- R94 · B4: window.__nxTag_* is the build-tag handshake; Window has no typing for it.
window.__nxTag_core = "r153";   // R89
