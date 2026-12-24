/* Values lab server: one entry point for both ways of running it on Cloudflare
   (a Pages Function on the lab site, recommended, or a separate Worker). See lab/server/README.md.
   The app only ever talks to this server. Each price source is a plug-in in sources/; swapping a source
   (e.g. Greysheet if Numista says no) means changing PLUGINS, not the app.

   Routes (all JSON):
     POST /api/check   body { coin, fresh }   -> { sample, checkedAt, numista, counts }
     GET  /api/counts                          -> lookup counter for Options
     GET  /api/numista-audit?go=1             -> live only: checks every series against Numista (about 200 lookups once), shows a report
     GET  /api/numista-designs?go=1           -> live only: searches each design program once (about 10-20 lookups), reports designs that don't match one type
     GET  /api/numista-types?ids=1,2&go=1     -> live only: Numista's own facts (metal, weight, mints, proof issues) for up to 12 types, 2 lookups each
     GET  /api/numista-cleanup?go=1           -> live only, no lookups: deletes the Numista lists kept before the 7-day rule (12-13)
     GET  /api/numista-candidates?go=1         -> live only: Numista's matches for each unfilled series row
   Nothing runs on its own: one check = one tap in the app. No retries. */
import * as core from "./core.js";
import * as numista from "./sources/numista.js";
import { sampleNumista } from "./sources/sample.js";
import { isOwner, passcodeSet, passcodeRight, makeCookie, clearCookie, tooManyMisses, addMiss, makeRunCookie, hasRunCookie } from "./owner.js";
import { NUMISTA_SERIES } from "./numista-series.js";
import { CATALOG_DATES, DESIGN_NAMES } from "./catalog-dates.js";
import * as audit from "./audit.js";

const PLUGINS = {
  live: { numista },
  sample: { numista: sampleNumista },
};

const json = (body, status = 200, env = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  },
});

let fallbackKV = null;

// Only the fields a lookup needs; anything else the app sends is ignored.
const COIN_FIELDS = ["typeId", "year", "mint", "grade", "gradeMode", "variety", "knownVar", "color", "inSet", "fbl", "sms", "cuColor", "metal", "nkind", "ndesign", "typeName", "melt", "face", "key"];
export const pickCoin = (c) => Object.fromEntries(COIN_FIELDS.filter((k) => c && c[k] != null && c[k] !== "").map((k) => [k, typeof c[k] === "string" ? c[k].slice(0, 60) : c[k]]));

async function runSource(role, plug, coin, ctx) {
  const pre = plug.precheck(coin, ctx.env);
  if (pre) return pre;
  if (!(await core.room(ctx.kv, role, ctx.now, plug.needs))) {
    return { status: "limit", msg: core.LIMITS[role].period === "month" ? core.MSG.limitMonth : core.MSG.limit };
  }
  // Review 12-13: a lookup that breaks (a bad reply, a storage hiccup) answers "couldn't be reached" instead of
  // failing the whole check (Cloudflare's error page). Its calls can't be counted then; the counter may run a little low.
  let reply;
  try { reply = await plug.lookup(coin, ctx); }
  catch { reply = { status: "unreachable", msg: core.MSG.unreachable("Numista"), requests: 0 }; }
  const { requests = 0, ...r } = reply;
  await core.count(ctx.kv, role, ctx.now, requests);
  return r;
}

export async function check(rawCoin, { env, kv, fetch, now, fresh, demo }) {
  // 12-14 (James): the app's practice demo always gets sample prices, even on the live lab, so it never spends a real
  // lookup and never shows a real price on made-up coins.
  const mode = !demo && env.SOURCES === "live" ? "live" : "sample";
  const plugs = PLUGINS[mode];
  const coin = pickCoin(rawCoin);
  // Sample prices (the demo, sims) use a throw-away memory store: no counter, no limit, no storage writes, so they can never use up or block a real lookup.
  const ctx = { env, kv: mode === "sample" ? core.memoryKV() : kv, fetch, now, fresh: !!fresh };
  const out = { sample: mode === "sample", checkedAt: now, color: core.copperColor(coin) };
  // Sim reviews only (12-14, James: tests must match the real thing): a local test copy started with SAMPLE_USE=yes
  // answers with made-up prices but looks exactly like the live lab (no sample banner or tags, Use works). The live
  // lab never runs in sample mode, so this never applies there.
  const simLook = mode === "sample" && env.SAMPLE_USE === "yes";
  if (simLook) out.sample = false;
  // Which rows may be saved with Use. Numista: only with NUMISTA_SAVE=yes (Numista's paid plan allows saving to each
  // user's own records; the free key does not). Sample prices: only in the practice demo and the sim copy, where
  // nothing real is touched. A keyless lab (sample mode for a real collection) never saves.
  const practice = !!demo || simLook;
  out.useOk = { numista: (mode === "live" && env.NUMISTA_SAVE === "yes") || practice };
  for (const role of ["numista"]) {
    const plug = plugs[role];
    out[role] = plug.ready(env) ? await runSource(role, plug, coin, ctx) : { status: "unreachable", msg: core.MSG.unreachable("Numista") };
    if (simLook) for (const k of ["label", "note", "msg"]) if (typeof out[role][k] === "string") out[role][k] = out[role][k].replace(/ ?\(sample\)/g, "");
  }
  out.counts = await core.counts(ctx.kv, now);
  return out;
}

// 12-13 (James): fill every series at once instead of on each first check. One search per unfilled series,
// U.S. types only, kept in storage (type numbers may be kept, Numista terms 8.2). Prices are never kept.
// Cloudflare's free plan allows 50 outside calls per request, and storage calls count toward that too.
// So all fill progress lives in ONE stored record (numista.STORE_ALL; kept 7 days, Numista terms), read once and written once per run, and each run
// does at most FILL_BATCH searches; the page reloads itself until every series is done.
export const FILL_BATCH = 20;
async function numistaFill(env, kv, fetchImpl, now) {
  const st = JSON.parse((await kv.get(numista.STORE_ALL)) || "null") || { types: {}, none: {} };
  const out = { filled: [], none: [], skipped: 0, stopped: false, more: false };
  const left = Math.max(0, core.LIMITS.numista.stopAt - (await core.used(kv, "numista", now)));
  let searched = 0;
  for (const [typeId, r] of Object.entries(NUMISTA_SERIES)) {
    if (r.kind === "perDesign" || Array.isArray(r.numista) || st.types[typeId] || st.none[typeId]) { out.skipped++; continue; }
    if (searched >= FILL_BATCH) { out.more = true; break; }
    if (searched >= left) { out.stopped = true; break; }
    let res;
    try { res = await fetchImpl("https://api.numista.com/v3/" + numista.searchPath(r), { headers: { "Numista-API-Key": env.NUMISTA_KEY } }); }
    catch { out.stopped = true; break; }
    searched++;
    const list = res.ok ? numista.readSearch(await res.json().catch(() => null)) : [];
    if (list.length) { st.types[typeId] = list; out.filled.push(typeId); }
    else { if (res.ok) st.none[typeId] = 1; out.none.push(typeId); } // searched, nothing U.S.: not searched again
  }
  if (searched) { // if the progress or the count can't be saved, stop here: reloading would spend the same searches again
    try { await kv.put(numista.STORE_ALL, JSON.stringify(st), { expirationTtl: numista.LIST_TTL }); } catch { out.stopped = true; out.more = false; }
    if (!(await core.count(kv, "numista", now, searched))) { out.stopped = true; out.more = false; }
  }
  return out;
}

// 12-13 Numista audit: search each series once (or reuse the stored list), then fetch each needed Numista type's
// issue list once. Kept 7 days ("naudit": catalog details only, no prices). At most AUDIT_BATCH calls per run
// (Cloudflare allows 50 per request); the page reloads itself until done, then shows the report.
export const AUDIT_BATCH = 20, AUDIT_TTL = 7 * 24 * 3600;
async function numistaAudit(env, kv, fetchImpl, now) {
  const st = JSON.parse((await kv.get("naudit")) || "null") || { types: {}, issues: {} };
  const fill = JSON.parse((await kv.get(numista.STORE_ALL)) || "null") || { types: {}, none: {} };
  const left = Math.max(0, core.LIMITS.numista.stopAt - (await core.used(kv, "numista", now)));
  const headers = { "Numista-API-Key": env.NUMISTA_KEY, Accept: "application/json" };
  let calls = 0, more = false, stopped = false, fillChanged = false;
  const get = async (path) => {
    if (calls >= AUDIT_BATCH) { more = true; return null; }
    if (calls >= left) { stopped = true; return null; }
    calls++;
    const res = await fetchImpl("https://api.numista.com/v3/" + path, { headers });
    if (!res.ok) return res.status === 404 ? { missing: true } : (stopped = true, null);
    return { body: await res.json().catch(() => null) };
  };
  for (const sid of Object.keys(CATALOG_DATES)) {
    if (Array.isArray(NUMISTA_SERIES[sid].numista) || st.types[sid]) continue;
    if (fill.types[sid]) { st.types[sid] = fill.types[sid]; continue; }
    const r = await get(numista.searchPath(NUMISTA_SERIES[sid]));
    if (!r) break;
    st.types[sid] = numista.readSearch(r.body);
    if (st.types[sid].length) { fill.types[sid] = st.types[sid]; fillChanged = true; }
  }
  if (!more && !stopped) { // 12-13: years no type covers get one more search by denomination over those years
    st.q2 = st.q2 || {};
    for (const sid of Object.keys(CATALOG_DATES)) {
      const s2 = NUMISTA_SERIES[sid].search2, qs = Array.isArray(s2) ? s2 : [s2 || numista.unitQuery(sid)];
      const want = Array.isArray(s2) ? 3 : s2 ? 2 : 1; // a row given its own second search(es) (12-13 audits #2, #3) searches again
      if ((st.q2[sid] || 0) >= want || Array.isArray(NUMISTA_SERIES[sid].numista)) continue;
      const ys = audit.uncoveredYears(st, sid);
      if (!ys.length) { st.q2[sid] = want; continue; }
      const range = Math.min(...ys) === Math.max(...ys) ? String(ys[0]) : `${Math.min(...ys)}-${Math.max(...ys)}`;
      let done = true;
      for (const q of qs.slice(st.q2part && st.q2part[sid] || 0)) {
        const r = await get(numista.searchPath(NUMISTA_SERIES[sid], range, q));
        if (!r) { done = false; break; }
        st.q2part = { ...(st.q2part || {}), [sid]: ((st.q2part && st.q2part[sid]) || 0) + 1 };
        const face = NUMISTA_SERIES[sid].face;
        const more2 = numista.readSearch(r.body).filter((t) => numista.faceIs(t.title, face) && !st.types[sid].some((x) => x.id === t.id));
        st.types[sid] = [...st.types[sid], ...more2];
        if (more2.length) { fill.types[sid] = st.types[sid]; fillChanged = true; }
      }
      if (!done) break;
      st.q2[sid] = want;
    }
  }
  if (!more && !stopped) {
    for (const id of audit.neededTypes(st)) {
      if (st.issues[id]) continue;
      const r = await get(`types/${id}/issues?lang=en`);
      if (!r) break;
      st.issues[id] = r.missing ? [] : audit.pack(r.body);
    }
    if (!more && !stopped && audit.neededTypes(st).some((id) => !st.issues[id])) more = true; // newly needed types
  }
  if (calls) {
    await kv.put("naudit", JSON.stringify(st), { expirationTtl: AUDIT_TTL });
    if (fillChanged) await kv.put(numista.STORE_ALL, JSON.stringify(fill), { expirationTtl: numista.LIST_TTL });
    await core.count(kv, "numista", now, calls);
  }
  const series = Object.keys(CATALOG_DATES).length, searched = Object.keys(CATALOG_DATES).filter((s) => st.types[s] || Array.isArray(NUMISTA_SERIES[s].numista)).length;
  return { st, calls, more, stopped, progress: `${searched} of ${series} series searched, ${Object.keys(st.issues).length} issue lists` };
}
// 12-13 chunk 1: design programs. One search per series (up to 3 pages of 100), kept like a first check would keep
// it, then a free report: which of the Mint's design names match exactly one Numista type. A design that matches
// none gets one search by its own name on its first check (1 lookup, once).
export const DESIGN_BATCH = 12;
async function numistaDesigns(env, kv, fetchImpl, now) {
  const left = Math.max(0, core.LIMITS.numista.stopAt - (await core.used(kv, "numista", now)));
  const lists = {};
  let calls = 0, more = false, stopped = false;
  for (const typeId of Object.keys(DESIGN_NAMES)) {
    const row = NUMISTA_SERIES[typeId], key = numista.STORE_DESIGN + typeId;
    let list = JSON.parse((await kv.get(key)) || "null");
    if (!list) {
      if (calls + 3 > DESIGN_BATCH) { more = true; break; }
      list = [];
      for (let page = 1; page <= 3; page++) {
        if (calls >= left) { stopped = true; break; }
        let res;
        try { res = await fetchImpl("https://api.numista.com/v3/" + numista.searchPath(row, null, null, page), { headers: { "Numista-API-Key": env.NUMISTA_KEY } }); }
        catch { stopped = true; break; }
        calls++;
        const body = res.ok ? await res.json().catch(() => null) : null;
        list.push(...numista.readSearch(body).filter((t) => !list.some((x) => x.id === t.id)));
        if (!(body && Number(body.count) > page * 100)) break;
      }
      if (stopped) break;
      if (list.length) await kv.put(key, JSON.stringify(list), { expirationTtl: numista.LIST_TTL });
    }
    lists[typeId] = list;
  }
  if (calls) await core.count(kv, "numista", now, calls);
  return { lists, calls, more, stopped };
}
export function designReport(lists) {
  const out = [];
  let ok = 0, all = 0, issues = 0;
  for (const [typeId, years] of Object.entries(DESIGN_NAMES)) {
    const list = lists[typeId];
    if (!list) { out.push(`${typeId}: not searched yet`); continue; }
    const bad = [];
    let good = 0;
    for (const [y, names] of Object.entries(years)) for (const name of names) {
      all++;
      const coin = { typeId, year: y, metal: NUMISTA_SERIES[typeId].metal };
      const hits = numista.designTypesFor(coin, list, name);
      if (hits.length === 1) { good++; ok++; continue; }
      if (hits.length > 1 && hits.length <= 3) { issues++; bad.push(`  ${hits.length} TYPES, issues decide ${y} ${name}: ${hits.map((h) => `N# ${h.id} ${h.title}`).join(" | ")}`); continue; }
      if (hits.length > 3) { bad.push(`  ${hits.length} TYPES ${y} ${name}: ${hits.slice(0, 3).map((h) => `N# ${h.id} ${h.title}`).join(" | ")}`); continue; }
      const host = numista.designHostTypes(coin, list);
      bad.push(`  NONE ${y} ${name}${host.length && host.length <= 3 ? ` (will look in the notes of ${host.map((h) => "N# " + h.id).join(", ")})` : ""}`);
    }
    out.push(`${typeId}: ${good} of ${good + bad.length} designs match one type (${list.length} types in Numista's list)`, ...bad);
  }
  return `DESIGN PROGRAMS: ${ok} of ${all} designs match one Numista type; ${issues} more have 2-3 look-alike types that the issues decide on the first check.\n`
    + `TYPES, issues decide = the type with a plain year + mint coin wins (a silver proof type has none); both = no value. NONE = searched by its own name on its first check (1 lookup, once).\n\n` + out.join("\n");
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function numistaCandidates(env, kv, fetchImpl, now) {
  const rows = Object.entries(NUMISTA_SERIES).filter(([, r]) => r.kind !== "perDesign" && !r.numista);
  const out = [];
  for (const [typeId, r] of rows) {
    if (!(await core.room(kv, "numista", now, 1))) { out.push({ typeId, stopped: "limit" }); break; }
    let res;
    try { res = await fetchImpl("https://api.numista.com/v3/" + numista.searchPath(r), { headers: { "Numista-API-Key": env.NUMISTA_KEY } }); }
    catch { out.push({ typeId, error: "unreachable" }); continue; }
    await core.count(kv, "numista", now, 1);
    const d = res.ok ? await res.json().catch(() => null) : null;
    const types = ((d && d.types) || []).filter((t) => /united states/i.test((t.issuer && t.issuer.name) || ""));
    out.push({ typeId, search: r.search, candidates: types.map((t) => ({ id: t.id, title: t.title, from: t.min_year, to: t.max_year })) });
  }
  return out;
}

export async function handle(request, env = {}, deps = {}) {
  const fetchImpl = deps.fetch || fetch;
  const now = deps.now || Date.now();
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  // Same address as the app (Cloudflare Pages), so no cross-site rules apply and no CORS headers are sent.
  const off = env.VALUES === "off"; // the kill switch: everything is refused and the app hides Values
  const owner = await isOwner(request, env, now);

  if (path.endsWith("/api/whoami")) return json({ owner, off }, 200, env);
  if (path.endsWith("/api/owner-signout") && request.method !== "POST") return json({ error: "Not available." }, 405, env);
  if (path.endsWith("/api/owner-signout")) return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Set-Cookie": clearCookie() } });
  if (path.endsWith("/api/owner-signin")) {
    if (request.method !== "POST" || off) return json({ error: "Not available." }, off ? 403 : 405, env);
    let body = null;
    try { body = await request.json(); } catch { return json({ error: "Bad request." }, 400, env); }
    if (await tooManyMisses(request, env.VL_KV)) return json({ error: "Too many wrong tries. Please wait 15 minutes and try again." }, 429, env);
    if (await passcodeRight(String((body && body.passcode) || ""), env)) {
      return new Response(JSON.stringify({ owner: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Set-Cookie": await makeCookie(env, now) } });
    }
    await addMiss(request, env.VL_KV);
    await new Promise((r) => setTimeout(r, deps.noDelay ? 0 : 1500)); // slows down guessing
    return json({ error: passcodeSet(env) ? "That passcode didn't match." : "Owner sign-in isn't set up." }, 401, env);
  }

  // The practice demo is open to everyone but only ever answers with made-up sample prices (no key, no real lookup).
  let demoBody = null;
  if (path.endsWith("/api/check") && request.method === "POST") {
    try { demoBody = await request.clone().json(); } catch { demoBody = null; }
  }
  const demoCall = !!(demoBody && demoBody.demo);
  if (off) return json({ error: "Values is switched off." }, 403, env);
  if (!owner && !demoCall) return json({ error: "Not signed in." }, 403, env);

  let kv = env.VL_KV;
  if (!kv) {
    if (env.SOURCES === "live" && !demoCall) return json({ error: "The lookup counter isn't set up yet, so nothing is answered." }, 503, env);
    kv = fallbackKV || (fallbackKV = core.memoryKV()); // sample only; resets when Cloudflare restarts the server
  }

  // Batch jobs need a tap on our own page first (see owner.js). A link alone only shows the "Start" page.
  const BATCH = { "/api/numista-fill": "about 85 Numista lookups", "/api/numista-audit": "about 200 Numista lookups", "/api/numista-designs": "about 10 to 20 Numista lookups", "/api/numista-types": "a few Numista lookups", "/api/numista-cleanup": "no Numista lookups (it deletes old saved lists)", "/api/numista-candidates": "about 85 Numista lookups" };
  const batchKey = Object.keys(BATCH).find((k) => path.endsWith(k));
  const html = (body, status = 200, extra = {}) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:18px system-ui;padding:20px">${body}</body>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...extra } });
  if (path.endsWith("/api/run-start")) {
    if (request.method !== "POST") return json({ error: "Not available." }, 405, env);
    const form = await request.formData().catch(() => null);
    const next = String((form && form.get("next")) || "");
    if (!/^\/api\/numista-[a-z]+\?[A-Za-z0-9=&,._-]*$/.test(next) || !Object.keys(BATCH).some((k) => next.split("?")[0].endsWith(k))) return json({ error: "Bad request." }, 400, env);
    return new Response(null, { status: 303, headers: { Location: next, "Set-Cookie": await makeRunCookie(env, now), "Cache-Control": "no-store" } });
  }
  if (batchKey && request.method === "GET" && url.searchParams.get("go") === "1" && !(await hasRunCookie(request, env, now))) {
    return html(`<p>This starts a batch job that uses ${esc(BATCH[batchKey])}.</p><form method="post" action="/api/run-start"><input type="hidden" name="next" value="${esc(path.slice(path.indexOf("/api/")) + url.search)}"><button style="font-size:20px;padding:12px 20px">Start</button></form><p class="muted">Nothing runs until you tap Start.</p>`);
  }

  if (path.endsWith("/api/counts")) {
    const mine = env.SOURCES === "live" ? kv : core.memoryKV(); // sample mode keeps no counter
    return json({ sample: env.SOURCES !== "live", counts: await core.counts(mine, now) }, 200, env);
  }
  if (path.endsWith("/api/check")) {
    let coin, fresh = false, demo = false;
    if (request.method === "POST") {
      coin = demoBody && demoBody.coin; fresh = !!(demoBody && demoBody.fresh); demo = demoCall;
    } else {
      return json({ error: "Checks start from the app." }, 405, env); // a link alone can't spend a lookup
    }
    if (!coin || typeof coin !== "object") return json({ error: "Bad request." }, 400, env);
    return json(await check(coin, { env, kv, fetch: fetchImpl, now, fresh, demo }), 200, env);
  }
  if (path.endsWith("/api/numista-fill")) {
    if (env.SOURCES !== "live" || !env.NUMISTA_KEY) return json({ error: "Needs the Numista key (live mode)." }, 400, env);
    if (url.searchParams.get("go") !== "1") return json({ note: "Uses about one Numista lookup per coin type. Add ?go=1 to run." }, 200, env);
    let r;
    try { r = await numistaFill(env, kv, fetchImpl, now); }
    catch (e) { return json({ error: "Stopped partway: " + String((e && e.message) || e).slice(0, 200) }, 500, env); }
    const counts = await core.counts(kv, now);
    const done = Object.entries(NUMISTA_SERIES).filter(([, x]) => x.kind !== "perDesign").length;
    if (r.more && !url.searchParams.has("json")) {
      return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="1">
<body style="font:18px system-ui;padding:20px">Filling Numista coin types… keep this page open. ${r.skipped + r.filled.length + r.none.length} of ${done} done.</body>`,
        { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    }
    return json({ done: !r.more && !r.stopped, more: r.more, filledNow: r.filled.length, noMatchNow: r.none, alreadyThere: r.skipped, numistaUsedThisMonth: counts.numista.used }, 200, env);
  }
  if (path.endsWith("/api/numista-audit")) {
    if (env.SOURCES !== "live" || !env.NUMISTA_KEY) return json({ error: "Needs the Numista key (live mode)." }, 400, env);
    if (url.searchParams.get("go") !== "1") return json({ note: "Uses about 200 Numista lookups once (of 2,000 a month). Add ?go=1 to run." }, 200, env);
    let r;
    try { r = await numistaAudit(env, kv, fetchImpl, now); }
    catch (e) { return json({ error: "Stopped partway: " + String((e && e.message) || e).slice(0, 200) }, 500, env); }
    const page = (body, refresh) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${refresh ? '<meta http-equiv="refresh" content="1">' : ""}
<body style="font:16px system-ui;padding:16px">${body}</body>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    if (r.more) return page(`Checking Numista's coin lists… keep this page open. ${esc(r.progress)}.`, true);
    const counts = await core.counts(kv, now);
    const text = audit.auditReport(r.st, { full: url.searchParams.get("short") !== "1" }) + `\n\n(${r.progress}; Numista lookups used this month: ${counts.numista.used}${r.stopped ? "; STOPPED EARLY: limit or Numista error, open the link again later" : ""})`;
    return page(`<p><b>Done.</b> Tap <b>Copy report</b>, then paste it in the chat.</p>
<button style="font-size:18px;padding:10px 16px" onclick="navigator.clipboard.writeText(document.getElementById('r').textContent).then(()=>this.textContent='Copied ✓')">Copy report</button>
<pre id="r" style="white-space:pre-wrap;font-size:12px">${esc(text)}</pre>`);
  }
  if (path.endsWith("/api/numista-designs")) {
    if (env.SOURCES !== "live" || !env.NUMISTA_KEY) return json({ error: "Needs the Numista key (live mode)." }, 400, env);
    if (url.searchParams.get("go") !== "1") return json({ note: "Uses about 10-20 Numista lookups once (of 2,000 a month). Add ?go=1 to run." }, 200, env);
    let r;
    try { r = await numistaDesigns(env, kv, fetchImpl, now); }
    catch (e) { return json({ error: "Stopped partway: " + String((e && e.message) || e).slice(0, 200) }, 500, env); }
    const page = (body, refresh) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${refresh ? '<meta http-equiv="refresh" content="1">' : ""}
<body style="font:16px system-ui;padding:16px">${body}</body>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    if (r.more) return page(`Searching Numista's design coins… keep this page open. ${Object.keys(r.lists).length} of ${Object.keys(DESIGN_NAMES).length} series done.`, true);
    const counts = await core.counts(kv, now);
    const text = designReport(r.lists) + `\n\n(Numista lookups used this month: ${counts.numista.used}${r.stopped ? "; STOPPED EARLY: limit or Numista error, open the link again later" : ""})`;
    return page(`<p><b>Done.</b> Tap <b>Copy report</b>, then paste it in the chat.</p>
<button style="font-size:18px;padding:10px 16px" onclick="navigator.clipboard.writeText(document.getElementById('r').textContent).then(()=>this.textContent='Copied ✓')">Copy report</button>
<pre id="r" style="white-space:pre-wrap;font-size:12px">${esc(text)}</pre>`);
  }
  if (path.endsWith("/api/numista-types")) {
    // 12-13 (James: "check that for sure, so we're not guessing"): what Numista itself says each look-alike type is.
    if (env.SOURCES !== "live" || !env.NUMISTA_KEY) return json({ error: "Needs the Numista key (live mode)." }, 400, env);
    const ids = String(url.searchParams.get("ids") || "").split(",").map((x) => x.trim()).filter((x) => /^\d{1,7}$/.test(x)).slice(0, 12);
    if (url.searchParams.get("go") !== "1" || !ids.length) return json({ note: `Uses ${ids.length * 2} Numista lookups. Add &go=1 to run.` }, 200, env);
    if (!(await core.room(kv, "numista", now, ids.length * 2))) return json({ error: "Monthly Numista limit reached." }, 429, env);
    const H = { headers: { "Numista-API-Key": env.NUMISTA_KEY } }, lines = [];
    let calls = 0;
    for (const id of ids) {
      let t = null, iss = null;
      try { const r1 = await fetchImpl(`https://api.numista.com/v3/types/${id}?lang=en`, H); calls++; t = r1.ok ? await r1.json() : null; } catch { /* shown as unknown */ }
      try { const r2 = await fetchImpl(`https://api.numista.com/v3/types/${id}/issues?lang=en`, H); calls++; iss = r2.ok ? await r2.json() : null; } catch { /* shown as unknown */ }
      const list = Array.isArray(iss) ? iss : [];
      const f = (x) => String(x == null ? "" : x).replace(/\s+/g, " ").trim();
      lines.push(`N# ${id}: ${f(t && t.title) || "(not found)"}`,
        `  metal: ${f(t && t.composition && t.composition.text) || "?"} · weight: ${f(t && t.weight) || "?"} g · years: ${f(t && t.min_year)}-${f(t && t.max_year)}${t && t.series ? " · series: " + f(t.series) : ""}`,
        `  issues: ${list.map((i) => `${f(i.gregorian_year)}${i.mint_letter ? "-" + f(i.mint_letter) : ""}${i.is_proof ? " PROOF" : ""}${i.comment ? " (" + f(i.comment).slice(0, 60) + ")" : ""}${i.mintage ? " mintage " + i.mintage : ""}`).join("; ") || "?"}`);
    }
    if (calls) await core.count(kv, "numista", now, calls);
    const text = lines.join("\n");
    return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px system-ui;padding:16px">
<p><b>Done.</b> Tap <b>Copy report</b>, then paste it in the chat.</p>
<button style="font-size:18px;padding:10px 16px" onclick="navigator.clipboard.writeText(document.getElementById('r').textContent).then(()=>this.textContent='Copied ✓')">Copy report</button>
<pre id="r" style="white-space:pre-wrap;font-size:12px">${esc(text)}</pre></body>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
  if (path.endsWith("/api/numista-cleanup")) {
    // James 12-13: Numista details (titles, years) may be kept 7 days; lists stored before that rule had no end date.
    // Uses no Numista lookups. Storage deletes count toward Cloudflare's 50 calls a request, so it works in batches.
    if (env.SOURCES !== "live") return json({ error: "Live mode only." }, 400, env);
    if (url.searchParams.get("go") !== "1") return json({ note: "Deletes the old Numista lists (no lookups used). Add ?go=1 to run." }, 200, env);
    let deleted = 0, more = false;
    const names = [...numista.OLD_KEYS];
    for (const p of numista.OLD_PREFIXES) { const r = await kv.list({ prefix: p, limit: 100 }); names.push(...r.keys.map((k) => k.name)); }
    for (const n of names) {
      if (deleted >= 35) { more = true; break; }
      if (numista.OLD_KEYS.includes(n) && (await kv.get(n)) == null) continue;
      await kv.delete(n); deleted++;
    }
    const page = (body, refresh) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${refresh ? '<meta http-equiv="refresh" content="1">' : ""}<body style="font:18px system-ui;padding:20px">${body}</body>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    return more ? page(`Deleting old Numista lists… keep this page open (${deleted} this round).`, true) : page(`<b>Done.</b> The old Numista lists are deleted (${deleted} this round). No lookups were used.`);
  }
  if (path.endsWith("/api/numista-candidates")) {
    if (env.SOURCES !== "live" || !env.NUMISTA_KEY) return json({ error: "Needs the Numista key (live mode)." }, 400, env);
    if (url.searchParams.get("go") !== "1") return json({ note: "Uses about one Numista lookup per series row. Add ?go=1 to run." }, 200, env);
    return json({ rows: await numistaCandidates(env, kv, fetchImpl, now) }, 200, env);
  }
  return json({ error: "Not found." }, 404, env);
}
