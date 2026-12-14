// PCGS API End User Agreement (James 12-14): the credit line shows on Home and the coin list when a coin's value came
// from PCGS, and on top of CSV exports with PCGS values; an exported file still imports. Nothing shows otherwise.
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  const ev = (f) => p.evaluate(f);
  await ev(() => { const c = { ...blankCoin(), status: "owned", qty: 1, typeId: "morgan", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "MS-64", value: "185" }; put("c_" + c.id, c); window._id = c.id; go("home"); });
  await p.waitForTimeout(200);
  ok("no PCGS value: no credit on Home", !/Collectors Universe/.test(await p.textContent("main")));
  await ev(() => { put("c_" + _id, { ...getCoin(_id), valueFrom: "s:pcgs" }); go("home"); }); await p.waitForTimeout(200);
  ok("Home shows the credit with a PCGS link", /Collectors Universe, Inc\. and its divisions PCGS and PSA/.test(await p.textContent("main")) && await p.locator('main .pcgs-credit a[href="https://www.pcgs.com/"]').count() === 1);
  await ev(() => go("coins")); await p.waitForTimeout(200);
  ok("coin list shows it too, at least 10pt", await p.locator("main .pcgs-credit").count() === 1 && await ev(() => parseFloat(getComputedStyle(document.querySelector("main .pcgs-credit")).fontSize) >= 13.33));
  const csv = await ev(() => { const coins = allCoins().filter((c) => c.status !== "deleted"); return (hasPcgsValue(coins) ? csvCell(PCGS_CREDIT_TEXT + " pcgs.com") + "\n" : "") + toCsv(coins); });
  ok("CSV export starts with the credit line", /^"?The Data is obtained from/.test(csv));
  ok("that CSV still reads back: heading row first, coin row kept", await p.evaluate((t) => { const r = parseCsv(t); return r[0].includes("Year") && r.length === 2; }, csv));
  ok("no page errors " + JSON.stringify(errors), !errors.length);
  await b.close();
})();
