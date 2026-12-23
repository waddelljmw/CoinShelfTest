// R13-27: one want line under search results.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  await p.evaluate(async () => {
    put("a_al", { kind: "album", id: "al", brand: "Whitman", number: "", name: "Morgan album", typeId: "morgan-dollar", typeIds: ["morgan-dollar"], layout: "dates", start: 1878, end: 1885, removed: [], slots: buildSlots("morgan-dollar", 1878, 1885), createdAt: 1 });
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", grade: "AU-50" };
    await saveCoin({ ...base, id: "up", year: 1881, mint: "S", albumId: "al" });
    await saveCoin({ ...base, id: "inh", year: 1882, mint: "S", source: "Inherited" });
    saveWant(newWant({ typeId: "morgan-dollar", year: 1881, mint: "S", albumId: "al", grade: "AU-53", maxPrice: 40, notes: "Upgrade" }));
    saveWant(newWant({ typeId: "morgan-dollar", year: 1883, mint: "CC", albumId: "al", maxPrice: 40 }));
    saveWant(newWant({ typeId: "morgan-dollar", year: 1884, mint: "CC" }));
    saveWant(newWant({ typeId: "morgan-dollar", year: 1882, mint: "S" }));
  });
  const search = async (q) => { await p.evaluate((q) => { listState.q = q; go("coins"); render(); }, q); await p.waitForTimeout(250); return p.$$eval(".want-line", (x) => x.map((e) => e.textContent)); };
  const a = await search("1883 CC Morgan");
  ok("want line under a looked-up coin " + JSON.stringify(a), a.length === 1 && a[0] === "★ Need · Morgan album · most I'd pay $40.00");
  const bare = await search("1884 CC Morgan");
  ok("a bare list want gets its own line " + JSON.stringify(bare), bare.length === 2 && bare[0] === "★ Need · Morgan album" && bare[1] === "★ On your want list");
  const u = await search("1881 S Morgan");
  ok("upgrade line under your coin " + JSON.stringify(u), u.length === 2 && u.every((x) => x === "★ Upgrade wanted · Morgan album · above AU-50 · most I'd pay $40.00")); // top box and under the coin
  const own = await p.evaluate(() => [coinWantLine(getCoin("inh")), coinWantLine(getCoin("up")) !== ""]);
  ok("inherited coins never show it", own[0] === "" && own[1]);
  await p.evaluate(() => { listState.q = ""; render(); }); await p.waitForTimeout(150);
  ok("no line without a search", (await p.$$(".want-line")).length === 0);
  await search("1883 CC Morgan"); await p.screenshot({ path: "/tmp/r13w.png" });
  ok("no page errors " + errors.join(" | "), !errors.length);
  await b.close();
})();
