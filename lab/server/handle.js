/* Values lab server: one entry point for both ways of running it on Cloudflare
   (a Pages Function on the lab site, recommended, or a separate Worker). See lab/server/README.md.
   The app only ever talks to this server. Each price source is a plug-in in sources/; swapping a source
   (e.g. Greysheet if PCGS or Numista says no) means changing PLUGINS, not the app.

   Routes (all JSON):
     POST /api/check   body { coin, fresh }   -> { sample, checkedAt, pcgs, numista, counts }
     GET  /api/check?cert=..&grade=..&service=PCGS&typeId=..&year=..&mint=..   (same, for a test link)
     GET  /api/counts                          -> lookup counter for Options
     GET  /api/numista-candidates?go=1         -> live only: Numista's matches for each unfilled series row
   Nothing runs on its own: one check = one tap in the app. No retries. */
import * as core from "./core.js";
import * as pcgs from "./sources/pcgs.js";
import * as numista from "./sources/numista.js";
import { samplePcgs, sampleNumista } from "./sources/sample.js";
import { lockState } from "./lock.js";
import { NUMISTA_SERIES } from "./numista-series.js";

const PLUGINS = {
  live: { pcgs, numista },
  sample: { pcgs: samplePcgs, numista: sampleNumista },
};

const json = (body, status = 200, env = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...(env.LAB_ORIGIN ? { "Access-Control-Allow-Origin": env.LAB_ORIGIN, "Access-Control-Allow-Credentials": "true", Vary: "Origin" } : {}),
  },
});

// Sample runs keep their own counter so they never eat into the real one.
const prefixed = (kv, p) => ({ get: (k) => kv.get(p + k), put: (k, v, o) => kv.put(p + k, v, o) });
let fallbackKV = null;

// Only the fields a lookup needs; anything else the app sends is ignored.
const COIN_FIELDS = ["typeId", "year", "mint", "grade", "gradeMode", "service", "cert", "barcode", "variety", "knownVar", "color", "inSet", "pcgsNo"];
export const pickCoin = (c) => Object.fromEntries(COIN_FIELDS.filter((k) => c && c[k] != null && c[k] !== "").map((k) => [k, typeof c[k] === "string" ? c[k].slice(0, 60) : c[k]]));

async function runSource(role, plug, coin, ctx) {
  const pre = plug.precheck(coin, ctx.env);
  if (pre) return pre;
  const keepKey = plug.cacheKey ? plug.cacheKey(coin) : null;
  if (keepKey && !ctx.fresh) {
    const hit = await core.pcgsCached(ctx.kv, keepKey, ctx.now);
    if (hit) return { ...hit, reused: true };
  }
  if (!(await core.room(ctx.kv, role, ctx.now, plug.needs))) {
    return { status: "limit", msg: core.LIMITS[role].period === "month" ? core.MSG.limitMonth : core.MSG.limit };
  }
  const { requests = 0, ...r } = await plug.lookup(coin, ctx);
  await core.count(ctx.kv, role, ctx.now, requests);
  if (keepKey && r.status === "ok") await core.pcgsKeep(ctx.kv, keepKey, r);
  return r;
}

export async function check(rawCoin, { env, kv, fetch, now, fresh }) {
  const mode = env.SOURCES === "live" ? "live" : "sample";
  const plugs = PLUGINS[mode];
  const coin = pickCoin(rawCoin);
  const ctx = { env, kv: mode === "sample" ? prefixed(kv, "sample:") : kv, fetch, now, fresh: !!fresh };
  const out = { sample: mode === "sample", checkedAt: now, color: core.copperColor(coin) };
  for (const role of ["pcgs", "numista"]) {
    const plug = plugs[role];
    out[role] = plug.ready(env) ? await runSource(role, plug, coin, ctx) : { status: "unreachable", msg: core.MSG.unreachable(role === "pcgs" ? "PCGS" : "Numista") };
  }
  out.counts = await core.counts(ctx.kv, now);
  return out;
}

// 12-13 (James): fill every series at once instead of on each first check. One search per unfilled series,
// U.S. types only, kept in storage (type numbers may be kept, Numista terms 8.2). Prices are never kept.
// Cloudflare's free plan allows 50 outside calls per request, and storage calls count toward that too.
// So all fill progress lives in ONE stored record ("nfill"), read once and written once per run, and each run
// does at most FILL_BATCH searches; the page reloads itself until every series is done.
export const FILL_BATCH = 20;
async function numistaFill(env, kv, fetchImpl, now) {
  const st = JSON.parse((await kv.get("nfill")) || "null") || { types: {}, none: {} };
  const out = { filled: [], none: [], skipped: 0, stopped: false, more: false };
  const left = Math.max(0, core.LIMITS.numista.stopAt - (await core.used(kv, "numista", now)));
  let searched = 0;
  for (const [typeId, r] of Object.entries(NUMISTA_SERIES)) {
    if (r.kind === "perDesign" || Array.isArray(r.numista) || st.types[typeId] || st.none[typeId]) { out.skipped++; continue; }
    if (searched >= FILL_BATCH) { out.more = true; break; }
    if (searched >= left) { out.stopped = true; break; }
    let res;
    try { res = await fetchImpl(`https://api.numista.com/v3/types?q=${encodeURIComponent(r.search)}&category=coin&count=50&lang=en`, { headers: { "Numista-API-Key": env.NUMISTA_KEY } }); }
    catch { out.stopped = true; break; }
    searched++;
    const list = res.ok ? numista.readSearch(await res.json().catch(() => null)) : [];
    if (list.length) { st.types[typeId] = list; out.filled.push(typeId); }
    else { if (res.ok) st.none[typeId] = 1; out.none.push(typeId); } // searched, nothing U.S.: not searched again
  }
  if (searched) { await kv.put("nfill", JSON.stringify(st)); await core.count(kv, "numista", now, searched); }
  return out;
}

async function numistaCandidates(env, kv, fetchImpl, now) {
  const rows = Object.entries(NUMISTA_SERIES).filter(([, r]) => r.kind !== "perDesign" && !r.numista);
  const out = [];
  for (const [typeId, r] of rows) {
    if (!(await core.room(kv, "numista", now, 1))) { out.push({ typeId, stopped: "limit" }); break; }
    let res;
    try { res = await fetchImpl(`https://api.numista.com/v3/types?q=${encodeURIComponent(r.search)}&category=coin&lang=en`, { headers: { "Numista-API-Key": env.NUMISTA_KEY } }); }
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
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: env.LAB_ORIGIN ? { "Access-Control-Allow-Origin": env.LAB_ORIGIN, "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, POST" } : {} });

  const lock = await lockState(request, env, fetchImpl, now);
  if (lock === "not-set-up") return json({ error: "The lock isn't set up yet, so nothing is answered." }, 503, env);
  if (lock === "refused") return json({ error: "Not signed in to the lab." }, 403, env);

  let kv = env.VL_KV;
  if (!kv) {
    if (env.SOURCES === "live") return json({ error: "The lookup counter isn't set up yet, so nothing is answered." }, 503, env);
    kv = fallbackKV || (fallbackKV = core.memoryKV()); // sample only; resets when Cloudflare restarts the server
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (path.endsWith("/api/counts")) {
    const mine = env.SOURCES === "live" ? kv : prefixed(kv, "sample:");
    return json({ sample: env.SOURCES !== "live", counts: await core.counts(mine, now) }, 200, env);
  }
  if (path.endsWith("/api/check")) {
    let coin, fresh = false;
    if (request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "Bad request." }, 400, env); }
      coin = body && body.coin; fresh = !!(body && body.fresh);
    } else {
      const q = Object.fromEntries(url.searchParams);
      coin = { gradeMode: q.cert ? "cert" : "raw", service: q.service || (q.cert ? "PCGS" : ""), ...q };
      fresh = q.fresh === "1";
    }
    if (!coin || typeof coin !== "object") return json({ error: "Bad request." }, 400, env);
    return json(await check(coin, { env, kv, fetch: fetchImpl, now, fresh }), 200, env);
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
  if (path.endsWith("/api/numista-candidates")) {
    if (env.SOURCES !== "live" || !env.NUMISTA_KEY) return json({ error: "Needs the Numista key (live mode)." }, 400, env);
    if (url.searchParams.get("go") !== "1") return json({ note: "Uses about one Numista lookup per series row. Add ?go=1 to run." }, 200, env);
    return json({ rows: await numistaCandidates(env, kv, fetchImpl, now) }, 200, env);
  }
  return json({ error: "Not found." }, 404, env);
}
