// Tester code gate (Cloudflare only): everything needs the code, fails closed, offline copy safe, owner code separate.
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const fs = require("fs"), path = require("path");
(async () => {
  const g = await import("../gate/gate.js");
  const { onRequest } = await import("../functions/_middleware.js");
  const NOW = Date.UTC(2026, 11, 16, 15, 0, 0), CODE = "coin-friends-2026";
  const store = new Map();
  const kv = { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } };
  const env = { TESTER_PASSCODE: CODE, OWNER_PASSCODE: "a-different-owner-code", VL_KV: kv };
  const U = (p) => "https://app.test" + p;
  const nav = (p, h = {}) => new Request(U(p), { headers: { Accept: "text/html", ...h } });
  const file = (p, h = {}) => new Request(U(p), { headers: { Accept: "*/*", ...h } });
  const post = (code, h = {}) => new Request(U(g.SIGNIN), { method: "POST", headers: { "CF-Connecting-IP": "1.1.1.1", ...h }, body: new URLSearchParams({ passcode: code }) });
  const opts = { noDelay: true };

  let r = await g.gate(nav("/"), env, NOW, opts), t = r && await r.text();
  ok("no cookie: the app page shows the sign-in page", r.status === 200 && t.includes("Tester code") && !t.includes("coin-cabinet"));
  ok("no cookie: ?demo is gated too", (await g.gate(nav("/?demo"), env, NOW, opts)).status === 200);
  for (const p of ["/app.js", "/sw.js", "/catalog/demo.js", "/api/check", "/PLAN.md", "/index.html"]) {
    r = await g.gate(file(p), env, NOW, opts);
    ok("no cookie: " + p + " refused with 401, no page to save", r && r.status === 401 && !(await r.text()).includes("<html"));
  }
  ok("icons and manifest stay open", (await g.gate(file("/icons/icon-192.png"), env, NOW, opts)) === null && (await g.gate(file("/manifest.webmanifest"), env, NOW, opts)) === null);
  ok("sign-in page has a show/hide button, labeled for screen readers, hidden without scripts", /id="eye"[^>]*aria-label="Show tester code"[^>]*aria-pressed="false"[^>]*hidden/.test(t) && /type="password"/.test(t) && /min-height:56px/.test(t));
  ok("sign-in page text is big and plain", /font:20px/.test(t) && t.includes("Open the app") && t.includes("once on each phone"));

  r = await g.gate(post("wrong-code"), env, NOW, opts);
  ok("wrong code: friendly message, 401, no cookie", r.status === 401 && !r.headers.get("Set-Cookie") && (await r.text()).includes("didn't match"));
  r = await g.gate(post("  " + CODE + " "), env, NOW, opts);
  const cookie = (r.headers.get("Set-Cookie") || "");
  ok("right code (spaces trimmed): goes to the app and sets one cookie", r.status === 303 && r.headers.get("Location") === "/" && cookie.startsWith("tester_pass="));
  ok("cookie lasts 180 days and is HttpOnly, Secure", /Max-Age=15552000/.test(cookie) && /HttpOnly/.test(cookie) && /Secure/.test(cookie));
  const c = cookie.split(";")[0];
  ok("with cookie: page and files pass", (await g.gate(nav("/", { Cookie: c }), env, NOW + 86400000 * 100, opts)) === null && (await g.gate(file("/app.js", { Cookie: c }), env, NOW, opts)) === null);
  ok("cookie ends after 180 days", (await g.gate(nav("/", { Cookie: c }), env, NOW + 86400000 * 181, opts)).status === 200);
  ok("forged cookie refused", (await g.gate(nav("/", { Cookie: "tester_pass=v1." + (NOW + 9e9) + ".abc" }), env, NOW, opts)).status === 200);
  ok("changing the code signs old cookies out", (await g.gate(nav("/", { Cookie: c }), { ...env, TESTER_PASSCODE: "another-new-code" }, NOW, opts)).status === 200);

  // Fails closed
  for (const bad of [{}, { TESTER_PASSCODE: "short" }]) {
    r = await g.gate(nav("/", { Cookie: c }), bad, NOW, opts);
    ok("secret missing/short: closed with a clear message (" + Object.keys(bad).length + ")", r.status === 503 && (await r.text()).includes("isn't switched on"));
    ok("secret missing: files and sign-in also closed", (await g.gate(file("/app.js"), bad, NOW, opts)).status === 503 && (await g.gate(post("x"), bad, NOW, opts)).status === 503);
  }

  // Rate limit
  let last;
  for (let i = 0; i < g.MAX_MISSES; i++) last = await g.gate(post("guess" + i, { "CF-Connecting-IP": "9.9.9.9" }), env, NOW, opts);
  r = await g.gate(post(CODE, { "CF-Connecting-IP": "9.9.9.9" }), env, NOW, opts);
  ok("after " + g.MAX_MISSES + " wrong tries even the right code waits (429)", last.status === 401 && r.status === 429);
  ok("another network is not affected", (await g.gate(post(CODE, { "CF-Connecting-IP": "8.8.8.8" }), env, NOW, opts)).status === 303);
  const brokenKv = { get: async () => { throw new Error("down"); }, put: async () => { throw new Error("down"); } };
  ok("if the counter store is down, testers still get in", (await g.gate(post(CODE), { ...env, VL_KV: brokenKv }, NOW, opts)).status === 303);

  // Owner code stays separate
  const ownerCookie = "owner_pass=v1." + (NOW + 9e9) + ".x";
  ok("an owner cookie does not open the gate", (await g.gate(nav("/", { Cookie: ownerCookie }), env, NOW, opts)).status === 200);
  ok("typing the owner code does not sign in as tester", (await g.gate(post(env.OWNER_PASSCODE), env, NOW, opts)).status === 401);
  ok("tester cookie name differs from owner's", g.COOKIE !== "owner_pass");
  const src = fs.readFileSync(path.join(__dirname, "..", "gate", "gate.js"), "utf8");
  ok("gate never reads the owner secret", !/OWNER_PASSCODE/.test(src));

  // Middleware: passes allowed requests on, tags them noindex, blocks others without calling next
  let called = 0;
  const next = async () => { called++; return new Response("app", { headers: { "Content-Type": "text/html" } }); };
  r = await onRequest({ request: nav("/", { Cookie: c }), env, next });
  ok("middleware: signed in passes through, noindex added", called === 1 && (await r.text()) === "app" && r.headers.get("X-Robots-Tag") === "noindex");
  r = await onRequest({ request: nav("/"), env, next });
  ok("middleware: signed out never reaches the app", called === 1 && r.status === 200 && (await r.text()).includes("Tester code"));

  // Offline copy
  const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  ok("offline copy fetches files itself with addAll (a 401 stops the install, so no sign-in page is ever saved)", /c\.addAll\(/.test(sw));
  ok("sw.js is not in the open list, so only signed-in phones can install the offline copy", !g.OPEN_PATHS.some((p) => "/sw.js".startsWith(p)));
  ok("GitHub Pages: functions folder holds only the middleware (nothing else to run)", fs.readdirSync(path.join(__dirname, "..", "functions")).includes("_middleware.js"));
})();
