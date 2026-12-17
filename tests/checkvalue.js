// Values on the coin page: hidden for everyone but the owner (five taps + passcode), always there in ?demo (sample prices).
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  const calls = []; let whoami = { owner: false, off: false };
  const checkBody = { sample: true, checkedAt: Date.now(), useOk: { numista: true }, numista: { status: "ok", band: "VF", value: 52, link: "https://en.numista.com/1", note: "" } };
  const http = require("http"), fs = require("fs"), pth = require("path");
  const root = pth.resolve(__dirname, "..");
  const TYPES = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x"), path = u.pathname;
    if (path.startsWith("/api/")) {
      let body = ""; req.on("data", (d) => (body += d)); req.on("end", () => {
        calls.push(path + (body ? " " + body : ""));
        const j = (o, st = 200) => { res.writeHead(st, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
        if (path === "/api/whoami") return j(whoami);
        if (path === "/api/owner-signin") return JSON.parse(body).passcode === "right passcode ok" ? (whoami = { owner: true, off: false }, j({ owner: true })) : j({ error: "That passcode didn't match." }, 401);
        if (path === "/api/owner-signout") { whoami = { owner: false, off: false }; return j({ ok: true }); }
        if (path === "/api/counts") return j({ counts: { numista: { used: 10, limit: 2000 } } });
        if (path === "/api/check") return j(checkBody);
        return j({ error: "x" }, 404);
      });
      return;
    }
    const f = pth.join(root, path === "/" ? "index.html" : path);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[pth.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  const base = "http://localhost:" + srv.address().port + "/";
  await p.goto(base + "index.html?demo=full"); await p.waitForTimeout(2200);
  const id = await p.evaluate(() => { const c = [...store.docs.values()].find((d) => d && d.typeId === "morgan-dollar" && d.status === "owned") || [...store.docs.values()].find((d) => d && d.typeId && d.status === "owned"); return c.id; });
  const page = async () => { await p.evaluate((i) => { go("coin-" + i); }, id); await p.waitForTimeout(300); return p.evaluate(() => document.body.innerText); };
  let t = await page();
  console.log("demo shows Check value", /Check value/.test(t) ? "OK" : "FAIL");
  await p.click('[data-act="vcCheck"]'); await p.waitForTimeout(400);
  t = await p.evaluate(() => document.body.innerText);
  console.log("demo answer shows the Numista row, price and sample tag", /VF · Numista/.test(t) && /\$52/.test(t) && /Sample data/.test(t) && /\bUse\b/.test(t) ? "OK" : "FAIL " + t.slice(0, 200));
  const useH = await p.evaluate(() => document.querySelector('[data-act="vcUse"]').getBoundingClientRect().height);
  console.log("Use button is at least 44px tall", useH >= 44 ? "OK" : "FAIL " + useH);
  await p.click('[data-act="vcUse"]'); await p.waitForTimeout(400);
  const saved = await p.evaluate((i) => { const c = getCoin(i); return c.value + "|" + c.valueFrom; }, id);
  console.log("Use saves the value from Numista", saved === "52|s:numista" ? "OK" : "FAIL " + saved);
  console.log("demo never asked who the owner is for a lookup", calls.filter((c) => c.startsWith("/api/check")).every((c) => /"demo":true/.test(c)) ? "OK" : "FAIL " + calls.join());
  // sold coins keep the value they had: no Check value on them (James 12-16)
  await p.evaluate((i) => { const c = getCoin(i); c.status = "sold"; saveCoin(c); }, id);
  t = await page();
  console.log("sold coin: no Check value and no Use", !/Check (value|again)/.test(t) && !/\bUse\b.*Numista/.test(t) ? "OK" : "FAIL");
  await p.evaluate((i) => { const c = getCoin(i); c.status = "owned"; saveCoin(c); }, id);
  // everyone else: not the owner, not the demo
  await p.evaluate(() => { store.mode = "local"; localStorage.removeItem("vc.owner"); });
  await p.evaluate((i) => { const c = getCoin(i); c.value = ""; delete c.valueFrom; }, id);
  t = await page();
  console.log("visitor: no Check value and no sign-in words", !/Check value/.test(t) && !/Owner sign-in/.test(t) ? "OK" : "FAIL");
  console.log("visitor: hint plan has Enter a value, no Check value", /No published value yet/.test(t) && /Enter a value for this coin/.test(t) && /Add your own values file/.test(t) ? "OK" : "FAIL " + t.slice(0, 300));
  // five taps open the sign-in; a wrong passcode is refused, the right one turns Values on
  await p.evaluate(() => go("options")); await p.waitForTimeout(300);
  for (let i = 0; i < 5; i++) await p.click('[data-act="vcTap"]');
  await p.waitForTimeout(200);
  console.log("five taps open Owner sign-in", /Owner sign-in/.test(await p.evaluate(() => document.body.innerText)) ? "OK" : "FAIL");
  console.log("passcode starts hidden; eye shows it, then hides it again", await (async () => { const ty = () => p.evaluate(() => document.getElementById("vcPass").type); const r1 = await ty(); await p.click("#vcEye"); const r2 = await ty(); const lab = await p.evaluate(() => document.getElementById("vcEye").textContent); await p.click("#vcEye"); return r1 === "password" && r2 === "text" && lab === "Hide" && (await ty()) === "password" ? "OK" : "FAIL"; })());
  await p.fill("#vcPass", "wrong wrong wrong"); await p.click('[data-act="vcIn"]'); await p.waitForTimeout(300);
  console.log("wrong passcode is refused", /didn't match/.test(await p.evaluate(() => document.getElementById("vcMsg").textContent)) && (await p.evaluate(() => localStorage.getItem("vc.owner"))) === null ? "OK" : "FAIL");
  await p.fill("#vcPass", "right passcode ok"); await p.click('[data-act="vcIn"]'); await p.waitForTimeout(500);
  console.log("right passcode turns Values on, passcode not kept", (await p.evaluate(() => localStorage.getItem("vc.owner"))) === "1" && !(await p.evaluate(() => JSON.stringify(localStorage) + document.body.innerHTML)).includes("right passcode ok") ? "OK" : "FAIL");
  t = await page();
  console.log("owner: Check value is back on the coin page", /Check (value|again)/.test(t) ? "OK" : "FAIL " + t.slice(0, 600) + (await p.evaluate(() => [store.mode, localStorage.getItem("vc.owner")].join())));
  await p.evaluate(() => go("options")); await p.waitForTimeout(500);
  t = await p.evaluate(() => document.body.innerText);
  console.log("owner: Options says Values is on, with lookups left and Sign out", /Values is on for this device/.test(t) && /1990 of 2000/.test(t) && /Sign out/.test(t) ? "OK" : "FAIL " + t.slice(-300));
  // five taps again while signed in: asks first; Cancel keeps Values on, Yes signs out
  for (let i = 0; i < 5; i++) await p.click('[data-act="vcTap"]');
  await p.waitForTimeout(200);
  console.log("owner: five taps ask Sign out of owner mode", /Sign out of owner mode\?/.test(await p.evaluate(() => document.body.innerText)) && /Yes, sign out/.test(await p.evaluate(() => document.body.innerText)) ? "OK" : "FAIL");
  await p.click('#sheet [data-act="closeSheet"]:not(.x)'); await p.waitForTimeout(200);
  console.log("Cancel keeps Values on", (await p.evaluate(() => localStorage.getItem("vc.owner"))) === "1" ? "OK" : "FAIL");
  for (let i = 0; i < 5; i++) await p.click('[data-act="vcTap"]');
  await p.waitForTimeout(200);
  await p.click('[data-act="vcOutYes"]'); await p.waitForTimeout(400);
  console.log("Yes signs out, same as the Sign out line", (await p.evaluate(() => localStorage.getItem("vc.owner"))) === null && !(await p.$("#sheet:not([hidden]) [data-act=vcOutYes]")) ? "OK" : "FAIL");
  for (let i = 0; i < 5; i++) await p.click('[data-act="vcTap"]'); await p.waitForTimeout(200);
  console.log("signed out: five taps ask for the passcode again", /Owner sign-in/.test(await p.evaluate(() => document.body.innerText)) ? "OK" : "FAIL");
  await p.click('#sheet .x'); await p.waitForTimeout(200);
  await p.evaluate(() => { localStorage.setItem("vc.owner", "1"); go("options"); }); await p.waitForTimeout(400);
  await p.click('[data-act="vcOut"]'); await p.waitForTimeout(300);
  console.log("sign out turns it off", (await p.evaluate(() => localStorage.getItem("vc.owner"))) === null ? "OK" : "FAIL");
  // kill switch: even the demo hides Values
  await p.evaluate(() => { store.mode = "demo"; }); whoami = { owner: false, off: true };
  await p.evaluate(() => whoamiNow && 0).catch(() => {});
  console.log("errors", errors); await b.close(); srv.close();
})();
