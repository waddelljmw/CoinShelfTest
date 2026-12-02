// Step 47c: melt floor. A coin he still has never counts below its melt. Nothing is saved; sold coins keep their numbers.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  await p.evaluate(() => {
    saveSettings({ spot: { silver: 30, gold: 2000, platinum: null, copper: null } }, true);
    const base = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", oz: "0.77344", gradeMode: "raw", qty: 1, year: "1881", mint: "S", grade: "VF-20" };
    put("c_lo", { ...base, id: "lo", value: "15", valueFrom: "ebay" });            // melt 23.20 > 15
    put("c_hi", { ...base, id: "hi", value: "60" });                                 // above melt
    put("c_det", { ...base, id: "det", value: "5", problems: ["Cleaned"] });         // details coin
    put("c_two", { ...base, id: "two", value: "10", qty: 2 });                       // qty 2
    put("c_sold", { ...base, id: "sold", value: "5", status: "sold", sold: { amount: "8", date: "2026-11-01" } });
    put("c_face", { kind: "coin", status: "owned", id: "face", typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", metal: "Copper", oz: "", gradeMode: "raw", qty: 1, year: "1950", grade: "VF-20" });
  });
  const before = await p.evaluate(() => JSON.stringify([...store.docs.entries()].filter(([k]) => k.startsWith("c_"))));
  const r = await p.evaluate(() => { const m = meltEach(getCoin("lo")); const g = (id) => Math.round(bestEach(getCoin(id)) * 100) / 100; return { m: Math.round(m * 100) / 100, lo: g("lo"), hi: g("hi"), det: g("det"), two: g("two"), sold: bestEach(getCoin("sold")), src: valueSource(getCoin("lo")), face: bestEach(getCoin("face")) }; });
  ok("typed value under melt counts at melt (" + r.lo + " = " + r.m + ")", r.lo === r.m);
  ok("value above melt unchanged", r.hi === 60);
  ok("details coin floored too", r.det === r.m);
  ok("qty 2: each floored, total is melt x 2", r.two === r.m && await p.evaluate(() => Math.abs(bestEach(getCoin("two")) * qtyOf(getCoin("two")) - 2 * meltEach(getCoin("two"))) < 0.01));
  ok("sold coin not floored", r.sold === 5);
  ok("valueSource still says entered", r.src === "entered");
  ok("no melt (copper coin, no spot): face value as before", r.face === 0.01);
  await p.evaluate(() => go("coin-lo")); await p.waitForTimeout(200);
  const main = await p.textContent("main");
  ok("coin page says Melt is higher", /Melt is higher than your value from eBay sold \(\$15\.00\), so melt is used\./.test(main) && /Value each \(melt\)/.test(main));
  await p.evaluate(() => go("coin-hi")); await p.waitForTimeout(200);
  ok("no note when the value is higher", !/Melt is higher/.test(await p.textContent("main")));
  ok("Home total = history total", await p.evaluate(() => { const t = currentTotals().v; return Math.abs(t - Math.round(sum(ownedCoins().filter((c) => !c.biz), (c) => bestEach(c) * qtyOf(c)) * 100) / 100) < 0.01; }));
  ok("CSV export keeps the typed value", await p.evaluate(() => { const row = coinToRow(getCoin("lo")); return String(row.value) === "15" && row.valueFrom !== "Melt"; }));
  ok("lot split ignores the floor (saved sale amounts unchanged)", await p.evaluate(() => { const a = rawBestEach(getCoin("lo")), b = rawBestEach(getCoin("hi")); const parts = shareMoney(100, [a, b]); return Math.abs(parts[0] - 20) < 0.02; }));
  // no spot price: no floor
  await p.evaluate(() => saveSettings({ spot: { silver: null, gold: null, platinum: null, copper: null } }, true));
  ok("no silver price: back to the typed value", await p.evaluate(() => bestEach(getCoin("lo")) === 15));
  const after = await p.evaluate(() => JSON.stringify([...store.docs.entries()].filter(([k]) => k.startsWith("c_"))));
  ok("no coin record written", before === after);
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
