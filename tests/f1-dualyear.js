// F1 (S2r): 1776-1976 typed with the keyboard saves; leaving the Year box keeps the real year; the list narrows.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => {
  const u = q.url.split("?")[0];
  fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); });
}).listen(20006);
(async () => { try {
  const b = await chromium.launch();
  const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:20006/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 });
  const y = "#coinForm [data-f=year], [data-f=year]";
  const cases = [["washington-quarter", "Washington", "1976"], ["kennedy-clad", "Kennedy", "1976"], ["eisenhower-dollar", "Eisenhower", "1976"]];
  for (const order of ["year-first", "type-first"]) for (const [id, word, yr] of cases) {
    const before = await p.evaluate(() => allCoins().length);
    await p.click("#fab"); await p.waitForSelector("#typeSearch");
    const pickType = async () => { await p.fill("#typeSearch", word); await p.waitForTimeout(250); await p.click("#typeList button[data-id=" + id + "] >> nth=0").catch(async () => p.click("#typeList button >> nth=0")); await p.waitForTimeout(300); };
    if (order === "type-first") await pickType();
    await p.click("[data-f=year]"); await p.fill("[data-f=year]", ""); await p.type("[data-f=year]", "1776-1976");
    if (order === "year-first") { await p.waitForTimeout(150); await pickType(); }
    await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(200);
    ok(order + " " + word + ": year stays 1976 after leaving the box", await p.evaluate(() => String(draft.year) === "1976"));
    await p.click("#coinForm button[type=submit]").catch(() => p.click("button[type=submit]")); await p.waitForTimeout(400);
    const saved = await p.evaluate((n) => { const a = allCoins(); return a.length === n + 1 ? { year: a[a.length - 1].year } : null; }, before);
    ok(order + " " + word + ": saved with year " + yr, saved && Number(saved.year) === 1976);
    await p.evaluate(() => { try { closeSheet(); } catch (e) {} });
  }
  // list narrows on a dual date
  await p.click("#fab"); await p.waitForSelector("#typeSearch");
  await p.click("[data-f=year]"); await p.type("[data-f=year]", "1776-1976"); await p.waitForTimeout(150);
  await p.fill("#typeSearch", "dollar"); await p.waitForTimeout(250);
  const names = await p.evaluate(() => [...document.querySelectorAll("#typeList button")].map((x) => x.innerText));
  ok("list narrows to 1976 coins (Eisenhower, no Morgan)", names.some((n) => /Eisenhower/.test(n)) && !names.some((n) => /Morgan/.test(n)));
  ok("no page errors", errors.length === 0);
  await b.close(); srv.close(); } catch (e) { console.log("ERR " + e.message.split("\n")[0]); process.exit(1); }
})();
