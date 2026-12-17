// Step SH: Sale history on the coin page, the sold coin's show (R4-60), and the sell form's date hints. Display only.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => {
  const u = q.url.split("?")[0];
  fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); });
}).listen(20018);
const SHOTS = process.env.SHOTS;
(async () => {
  const b = await chromium.launch();
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:20018/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 }); await p.waitForTimeout(300);
  const wait = () => p.waitForTimeout(200);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => {
    saveSettings({ seller: { on: true } });
    put("sh_s1", { kind: "show", id: "s1", name: "Sample Coin Show", start: "2020-01-10", end: "2020-01-11", costs: [], createdAt: 1 }, true);
    put("c_x", { ...blankCoin(), id: "x", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1921, status: "sold", grade: "VF-20", sold: { at: 1, date: "2020-02-01", amount: 40, whereType: "eBay", where: "eBay", fees: 5 } }, true);
    go("coin-x");
  });
  await wait();
  ok("never refunded: no Sale history", !/Sale history/.test(await p.innerText("#view")));
  await ev(() => returnToStock({ dataset: { id: "x" } }, true)); await wait();
  const day = await ev(() => today());
  await ev(() => go("coin-x")); await wait();
  let t = await p.innerText("#view");
  ok("after a refund: Sold, then Refunded with today's date", /Sale history[\s\S]*Sold 2020-02-01 · eBay · \$40[\s\S]*Refunded /.test(t) && t.includes("Refunded " + day) && /still paid \$5/.test(t));
  await ev(() => actions.sell({ dataset: { id: "x" } })); await wait();
  await p.selectOption("#showId", "s1"); await wait();
  const hint = await p.innerText("#dateHint");
  ok("show hint: " + hint.replace(/\n/g, " | "), /Show's date filled in/.test(hint) && /before the refund on/.test(hint));
  await p.fill("#sellForm [name=date]", day); await wait();
  ok("typing your own date clears both lines", (await p.innerText("#dateHint")).trim() === "");
  await p.fill("#sellForm [name=date]", "2020-01-10");
  await p.fill("#sellForm [name=amount]", "55");
  await p.click("#sellForm button[type=submit]"); await p.waitForTimeout(400);
  ok("the warning never blocks saving", await ev(() => getCoin("x").status === "sold" && getCoin("x").sold.date === "2020-01-10"));
  await ev(() => go("coin-x")); await wait();
  t = await p.innerText("#view");
  ok("history lists Sold, Refunded, Sold again (now) with the show", /Sold 2020-02-01[\s\S]*Refunded[\s\S]*Sold again 2020-01-10 · (Coin show: )?Sample Coin Show · \$55\.00 ← now/.test(t));
  ok("sold card shows its show", /Show\s*Sample Coin Show/.test(t));
  if (SHOTS) { await p.locator(".sale-history").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, "sh.png") }); }
  ok("no page errors", !errors.length);
  console.log("errors", errors);
  await b.close(); srv.close(); process.exit(0);
})();
