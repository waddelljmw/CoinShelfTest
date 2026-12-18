// Value over time keeps recording when no price list is loaded (the app ships none).
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => { window.SHIPPED_PRICE_BOOK = null; });
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  ok("no price list loaded", await p.evaluate(() => !Object.keys(PRICE_BOOK.series || {}).length));
  const add = (v) => p.evaluate((v) => { const id = "t" + Math.random().toString(36).slice(2, 8); saveCoin({ ...blankCoin(), id, typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", qty: 1, status: "owned", value: String(v) }); recordHistory(); const d = historyDays(); return d[Object.keys(d)[0]]; }, v);
  const a = await add(50), c = await add(70);
  ok("first coin recorded", a && a.n === 1);
  ok("second coin updates today's point (n 2), not stuck on day 1: " + JSON.stringify(c), c && c.n === 2 && c.v > a.v);
  console.log("errors", JSON.stringify(errors));
  await b.close();
})();
