// Check for updates: a button in Options, an automatic check on open, and plain words when the check can't be done (tester code lost).
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "ok   " : "FAIL ") + n);
(async () => {
  const http = require("http"), fs = require("fs"), pth = require("path"), root = pth.resolve(__dirname, "..");
  const TYPES = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
  let swMode = "ok";
  const srv = http.createServer((req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    if (path === "/sw.js" && swMode === "401") { res.writeHead(401, { "Content-Type": "text/plain" }); return res.end("Sign in first"); }
    if (path === "/sw.js" && swMode === "500") { res.writeHead(500); return res.end("oops"); }
    const f = pth.join(root, path === "/" ? "index.html" : path);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    let body = fs.readFileSync(f);
    if (path === "/sw.js" && swMode === "newer") body = Buffer.from(String(body).replace(/const CACHE = "[^"]+"/, 'const CACHE = "coin-cabinet-9.9.9"'));
    res.writeHead(200, { "Content-Type": TYPES[pth.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" }); res.end(body);
  });
  await new Promise((r) => srv.listen(0, r));
  const base = "http://localhost:" + srv.address().port + "/";
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base + "index.html"); await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }); await p.waitForTimeout(800);
  const toastText = async () => p.evaluate(() => { const t = document.getElementById("toast"); return t && !t.hidden ? t.textContent : ""; });
  await p.evaluate(() => go("options")); await p.waitForTimeout(300);
  ok("Options has a Check for updates button next to the version", /Check for updates/.test(await p.evaluate(() => document.body.innerText)) && /version 0\./.test(await p.evaluate(() => document.querySelector(".app-version").textContent)));
  await p.click('[data-act="checkUpdate"]'); await p.waitForTimeout(1500);
  ok("up to date says so", /You're up to date/.test(await toastText()));
  swMode = "401"; await p.click('[data-act="checkUpdate"]'); await p.waitForTimeout(800);
  const t401 = await toastText();
  ok("lost tester code says so in plain words, with a Sign in button", /needs the tester code again/.test(t401) && /Sign in/.test(t401));
  swMode = "500"; await p.click('[data-act="checkUpdate"]'); await p.waitForTimeout(800);
  ok("a server problem says so", /didn't answer properly/.test(await toastText()));
  swMode = "newer"; await p.click('[data-act="checkUpdate"]'); await p.waitForFunction(() => !!document.getElementById("updateBar"), null, { timeout: 15000 }).catch(() => {});
  ok("a newer version shows the Update now bar", !!(await p.$("#updateBar")) && /Update now/.test(await p.textContent("#updateBar")));
  // opening the app checks by itself, and says something only when the tester code is missing
  swMode = "401"; await p.reload(); await p.waitForTimeout(2500);
  ok("on open: a lost tester code is told, without tapping anything", /needs the tester code again/.test(await toastText()));
  swMode = "ok"; await p.reload(); await p.waitForTimeout(2000);
  ok("on open: nothing said when all is well", (await toastText()) === "");
  ok("no page errors", errors.length === 0);
  await b.close(); srv.close();
})();
