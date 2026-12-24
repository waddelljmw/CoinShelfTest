// Values server (real app): owner sign-in, demo with sample prices only, kill switch, no PCGS, no saving Numista prices.
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const NOW = Date.UTC(2026, 11, 16, 15, 0, 0);
(async () => {
  const { handle, check } = await import("../server/handle.js");
  const core = await import("../server/core.js");
  const fs = require("fs"), path = require("path");
  const kv = core.memoryKV();
  const noFetch = async () => { throw new Error("a real lookup went out"); };
  const PASS = "correct horse battery";
  const base = { SOURCES: "live", NUMISTA_KEY: "k", OWNER_PASSCODE: PASS, VL_KV: kv };
  const req = (p, o = {}) => new Request("https://app.test" + p, o);
  const post = (p, body, cookie) => req(p, { method: "POST", headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  const deps = { fetch: noFetch, now: NOW, noDelay: true };
  const coin = { typeId: "morgan-dollar", year: 1881, mint: "S", grade: "VF-30", gradeMode: "raw", melt: 20, face: 1 };

  let r = await (await handle(req("/api/whoami"), base, deps)).json();
  ok("visitor: whoami says not owner", r.owner === false && r.off === false);
  let res = await handle(post("/api/check", { coin }), base, deps);
  ok("visitor: a real check is refused", res.status === 403);
  ok("visitor: other routes are refused", (await handle(req("/api/numista-fill?go=1"), base, deps)).status === 403 && (await handle(req("/api/counts"), base, deps)).status === 403);
  res = await handle(post("/api/check", { coin, demo: true }), base, deps);
  let body = await res.json();
  ok("demo: anyone gets sample prices, no real lookup, Use allowed", res.status === 200 && body.sample === true && body.useOk.numista === true && body.numista.status === "ok" && /sample/.test(body.numista.label));
  ok("no PCGS anywhere in an answer", !/pcgs/i.test(JSON.stringify(body)));

  res = await handle(post("/api/owner-signin", { passcode: "wrong wrong wrong" }), base, deps);
  ok("sign-in: wrong passcode is refused, no cookie", res.status === 401 && !res.headers.get("Set-Cookie"));
  ok("sign-in: no passcode set up is refused", (await handle(post("/api/owner-signin", { passcode: PASS }), { ...base, OWNER_PASSCODE: undefined }, deps)).status === 401);
  ok("sign-in: a short passcode counts as not set up", (await handle(post("/api/owner-signin", { passcode: "short" }), { ...base, OWNER_PASSCODE: "short" }, deps)).status === 401);
  res = await handle(post("/api/owner-signin", { passcode: PASS }), base, deps);
  const cookie = (res.headers.get("Set-Cookie") || "").split(";")[0];
  ok("sign-in: right passcode sets a signed cookie", res.status === 200 && /^owner_pass=v1\./.test(cookie) && /HttpOnly/.test(res.headers.get("Set-Cookie")) && !JSON.stringify(await res.json()).includes(PASS));
  r = await (await handle(req("/api/whoami", { headers: { Cookie: cookie } }), base, deps)).json();
  ok("owner: whoami says owner", r.owner === true);
  ok("owner: a forged cookie is not accepted", (await (await handle(req("/api/whoami", { headers: { Cookie: "owner_pass=v1." + (NOW + 1e9) + ".abc" } }), base, deps)).json()).owner === false);
  ok("owner: an old cookie is not accepted", (await (await handle(req("/api/whoami", { headers: { Cookie: cookie } }), base, { ...deps, now: NOW + 401 * 86400000 })).json()).owner === false);
  ok("owner: changing the passcode signs the device out", (await (await handle(req("/api/whoami", { headers: { Cookie: cookie } }), { ...base, OWNER_PASSCODE: "another long passcode" }, deps)).json()).owner === false);
  res = await handle(post("/api/check", { coin }, cookie), { ...base, SOURCES: "sample" }, deps);
  body = await res.json();
  ok("owner: real check answers (sample source here), Numista only", res.status === 200 && body.numista && !("pcgs" in body));
  { // live without the paid-plan switch: Numista prices can't be saved
    const bad = async () => ({ ok: false, status: 500, json: async () => null });
    const live = await check(coin, { env: base, kv: core.memoryKV(), fetch: bad, now: NOW });
    ok("live: Use stays off for real Numista prices", live.useOk.numista === false && live.sample === false);
    const paid = await check(coin, { env: { ...base, NUMISTA_SAVE: "yes" }, kv: core.memoryKV(), fetch: bad, now: NOW });
    ok("live: Use turns on only with the paid-plan switch", paid.useOk.numista === true);
  }
  // kill switch
  const offEnv = { ...base, VALUES: "off" };
  r = await (await handle(req("/api/whoami", { headers: { Cookie: cookie } }), offEnv, deps)).json();
  ok("kill switch: owner is off, whoami says off", r.owner === false && r.off === true);
  ok("kill switch: checks and demo are refused, sign-in is refused", (await handle(post("/api/check", { coin }, cookie), offEnv, deps)).status === 403 && (await handle(post("/api/check", { coin, demo: true }), offEnv, deps)).status === 403 && (await handle(post("/api/owner-signin", { passcode: PASS }), offEnv, deps)).status === 403);
  res = await handle(req("/api/owner-signout", { method: "POST" }), base, deps);
  ok("sign-out clears the cookie", /Max-Age=0/.test(res.headers.get("Set-Cookie")));
  // Demo never touches the real counter or storage (James 12-16: the demo must never block his own checks)
  {
    const kv2 = core.memoryKV(), env2 = { ...base, VL_KV: kv2 };
    for (let i = 0; i < 3; i++) await handle(post("/api/check", { coin, demo: true }), env2, deps);
    ok("demo: no storage writes at all", kv2._map.size === 0);
    await kv2.put("count:numista:" + core.periodOf("numista", NOW), String(core.LIMITS.numista.stopAt)); // real counter full
    body = await (await handle(post("/api/check", { coin, demo: true }), env2, deps)).json();
    ok("demo: still answers when the real monthly limit is used up", body.numista.status === "ok");
    body = await (await handle(post("/api/check", { coin }, cookie), env2, deps)).json();
    ok("owner: the real check does stop at the limit", body.numista.status === "limit");
  }
  // Wrong-passcode limit: 8 wrong tries per network address, then wait 15 minutes
  {
    const kv4 = core.memoryKV(), env4 = { ...base, VL_KV: kv4 };
    const ip = (a) => ({ "Content-Type": "application/json", "CF-Connecting-IP": a });
    const tryPass = (a, pass) => handle(req("/api/owner-signin", { method: "POST", headers: ip(a), body: JSON.stringify({ passcode: pass }) }), env4, deps);
    let last;
    for (let i = 0; i < 8; i++) last = await tryPass("1.1.1.1", "wrong wrong wrong");
    ok("limit: eight wrong tries are still ordinary wrong tries", last.status === 401);
    res = await tryPass("1.1.1.1", "wrong wrong wrong");
    body = await res.json();
    ok("limit: the ninth is refused with plain words", res.status === 429 && /Too many wrong tries\. Please wait 15 minutes/.test(body.error));
    res = await tryPass("1.1.1.1", PASS);
    ok("limit: even the right passcode waits during the window", res.status === 429 && !res.headers.get("Set-Cookie"));
    ok("limit: another address is not affected", (await tryPass("2.2.2.2", PASS)).status === 200);
    ok("limit: the wait is 15 minutes", [...kv4._ttl.entries()].some(([k, v]) => /^owner:miss:/.test(k) && v === 900));
    ok("limit: right passcode first time never counts a miss", !kv4._map.has("owner:miss:2.2.2.2"));
    const down = { get: async () => { throw new Error("down"); }, put: async () => { throw new Error("down"); } };
    ok("limit: storage down never locks the owner out", (await handle(req("/api/owner-signin", { method: "POST", headers: ip("3.3.3.3"), body: JSON.stringify({ passcode: PASS }) }), { ...base, VL_KV: down }, deps)).status === 200);
  }
  // A link alone never starts a batch job or a check (James 12-16): a tap on our own page comes first
  {
    const kv5 = core.memoryKV(), env5 = { ...base, VL_KV: kv5 };
    const fetchSeen = []; const d5 = { ...deps, fetch: async (u) => { fetchSeen.push(String(u)); throw new Error("no network in tests"); } };
    const get = (p, c) => handle(req(p, { headers: c ? { Cookie: c } : {} }), env5, d5);
    res = await get("/api/numista-audit?go=1", cookie);
    let txt = await res.text();
    ok("batch link: signed-in owner only gets a Start page", res.status === 200 && /Start/.test(txt) && /method="post"/.test(txt) && fetchSeen.length === 0 && kv5._map.size === 0);
    res = await handle(req("/api/run-start", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie }, body: "next=" + encodeURIComponent("/api/numista-audit?go=1") }), env5, d5);
    const run = (res.headers.get("Set-Cookie") || "").split(";")[0];
    ok("Start tap: redirects on with a short Strict cookie", res.status === 303 && res.headers.get("Location") === "/api/numista-audit?go=1" && /^owner_run=v1\./.test(run) && /SameSite=Strict/.test(res.headers.get("Set-Cookie")) && /Max-Age=900/.test(res.headers.get("Set-Cookie")));
    res = await get("/api/numista-audit?go=1", cookie + "; " + run);
    ok("with the Start cookie the batch job runs (no Start page)", !/method="post"/.test(await res.text()) && fetchSeen.length > 0);
    ok("Start cookie runs out", (await handle(req("/api/numista-audit?go=1", { headers: { Cookie: cookie + "; " + run } }), env5, { ...d5, now: NOW + 16 * 60000 })).status === 200 && /method="post"/.test(await (await handle(req("/api/numista-audit?go=1", { headers: { Cookie: cookie + "; " + run } }), env5, { ...d5, now: NOW + 16 * 60000 })).text()));
    ok("Start cookie alone (no owner cookie) is refused", (await get("/api/numista-audit?go=1", run)).status === 403);
    ok("Start tap with a visitor is refused", (await handle(req("/api/run-start", { method: "POST", body: "next=%2Fapi%2Fnumista-audit%3Fgo%3D1" }), env5, d5)).status === 403);
    res = await handle(req("/api/run-start", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie }, body: "next=" + encodeURIComponent("https://evil.test/") }), env5, d5);
    ok("Start tap: only our own batch paths are allowed on", res.status === 400);
    const seenBefore = fetchSeen.length;
    res = await get("/api/check?typeId=morgan-dollar&year=1881&mint=S&grade=VF-30", cookie);
    ok("a link can no longer start a single check", res.status === 405 && fetchSeen.length === seenBefore);
  }
  // Dec 24: storage that refuses writes never loses an answer, and a batch fill stops instead of repeating
  {
    const broken = { ...core.memoryKV(), put: async () => { throw new Error("storage full"); } };
    const item = { ok: true, status: 200, json: async () => ({ count: 1, types: [{ id: 1, title: "1 Dollar \"Morgan Dollar\"", issuer: { code: "united-states" }, min_year: 1878, max_year: 1921 }] }) };
    const out = await check(coin, { env: base, kv: broken, fetch: async (u) => (/search|types\?/.test(u) ? item : { ok: true, status: 200, json: async () => [] }), now: NOW });
    ok("storage down: the answer still comes back", out.numista.status !== "unreachable");
  }
  // no PCGS in the server or the function
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = [...walk(path.join(__dirname, "../server")), ...walk(path.join(__dirname, "../functions")), path.join(__dirname, "../checkvalue.js")].filter((f) => fs.existsSync(f) && /\.js$/.test(f));
  const hits = files.filter((f) => /pcgs/i.test(fs.readFileSync(f, "utf8")));
  ok("no PCGS in the server, the function or the Values screen" + (hits.length ? " (" + hits.map((f) => path.basename(f)).join(", ") + ")" : ""), hits.length === 0);
})().catch((e) => { console.log("FAIL crashed: " + e.stack); process.exit(1); });
