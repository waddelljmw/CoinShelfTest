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
  // no PCGS in the server or the function
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = [...walk(path.join(__dirname, "../server")), ...walk(path.join(__dirname, "../functions")), path.join(__dirname, "../checkvalue.js")].filter((f) => fs.existsSync(f) && /\.js$/.test(f));
  const hits = files.filter((f) => /pcgs/i.test(fs.readFileSync(f, "utf8")));
  ok("no PCGS in the server, the function or the Values screen" + (hits.length ? " (" + hits.map((f) => path.basename(f)).join(", ") + ")" : ""), hits.length === 0);
})().catch((e) => { console.log("FAIL crashed: " + e.stack); process.exit(1); });
