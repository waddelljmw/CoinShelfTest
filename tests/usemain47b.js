// Step 47b: "Use as main value" on a compare line makes it the coin's Value; the old typed value moves to compare; Undo puts it back.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const PAGE = "file://" + path.resolve(__dirname, "../index.html");
const totals = (p) => p.evaluate(() => Math.round(sum(countedCoins(), (c) => (bestEach(c) || 0) * qtyOf(c)) * 100) / 100);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(PAGE); await p.waitForTimeout(500);
  await p.evaluate(() => {
    saveSettings({ spot: { silver: 30, gold: 2000, platinum: null, copper: null } }, true);
    const base = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", metal: "Silver", oz: "0.77344", gradeMode: "raw", qty: 1 };
    put("c_u1", { ...base, id: "u1", year: "1881", mint: "S", grade: "MS-63", value: "100", valueFrom: "ebay", compare: [{ from: "pcgs", value: "140" }] });
    put("c_u2", { ...base, id: "u2", year: "1921", mint: "", grade: "VF-20", qty: 2, compare: [{ from: "pcgs", value: "45" }] });
  });
  const t0 = await totals(p);
  await p.evaluate(() => go("coin-u1")); await p.waitForTimeout(200);
  ok("button shows on the compare line", await p.isVisible("[data-act=cmpUse]"));
  await p.click("[data-act=cmpUse]"); await p.waitForTimeout(200);
  const u1 = await p.evaluate(() => getCoin("u1"));
  ok("compare value is now the main value", u1.value === "140" && u1.valueFrom === "pcgs");
  ok("old typed value kept as a compare line", Array.isArray(u1.compare) && u1.compare.length === 1 && u1.compare[0].from === "ebay" && u1.compare[0].value === "100");
  const t1 = await totals(p);
  ok("total changes by the difference (" + t0 + " -> " + t1 + ")", Math.abs(t1 - t0 - 40) < 0.01);
  ok("coin page shows the new value", /\$140/.test(await p.textContent("main")));
  await p.click(".toast button"); await p.waitForTimeout(200);
  ok("Undo puts the coin back", await p.evaluate(() => { const c = getCoin("u1"); return c.value === "100" && c.valueFrom === "ebay" && c.compare.length === 1 && c.compare[0].from === "pcgs"; }));
  ok("total back after Undo", Math.abs((await totals(p)) - t0) < 0.01);
  // a coin with no typed value: compare list empties, nothing moves
  await p.evaluate(() => go("coin-u2")); await p.waitForTimeout(200);
  await p.click("[data-act=cmpUse]"); await p.waitForTimeout(200);
  ok("no typed value: compare used, list emptied", await p.evaluate(() => { const c = getCoin("u2"); return c.value === "45" && c.valueFrom === "pcgs" && !c.compare; }));
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
