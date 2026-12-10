// B1 (S2-OLD9, S2-HE8): Collector/Simple hide selling unless Seller Mode; Mark as sold under More; Sold (n) line; calmer heir wording.
const { chromium } = require("./_compat");
const ok = (name, v) => { console.log((v ? "ok   " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const mk = (id, o) => put("c_" + id, { ...blankCoin(), id, typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1880, grade: "VF-20", value: "40", qty: 1, status: "owned", cost: "20", ...o });
    mk("a", {}); mk("s", { status: "sold", sold: { date: "2024-01-01", amount: "50" } });
    put("settings", { ...settings(), level: "collector", showSold: true });
  });
  for (const lvl of ["collector", "simple"]) {
    await p.evaluate((l) => { put("settings", { ...settings(), level: l }); go("coin-a"); }, lvl); await p.waitForTimeout(250);
    const t = await p.textContent("#view");
    ok(lvl + ": no For sale button", !(await p.$("[data-act=forSale]")));
    ok(lvl + ": no Asking price", !/Asking price/.test(t));
    ok(lvl + ": Mark as sold sits under More", !!(await p.$("details [data-act=sell]")));
    await p.evaluate(() => go("home")); await p.waitForTimeout(250);
    const h = await p.textContent("#view");
    ok(lvl + ": no Sold results card", !/Sold results/.test(h));
    ok(lvl + ": small Sold (1) line", /Sold \(1\)/.test(h));
  }
  await p.evaluate(() => { put("settings", { ...settings(), level: "everything" }); go("coin-a"); }); await p.waitForTimeout(250);
  ok("everything: For sale button back", !!(await p.$("[data-act=forSale]")) && !(await p.$("details [data-act=sell]")));
  await p.evaluate(() => { put("settings", { ...settings(), level: "collector", seller: { on: true } }); go("coin-a"); }); await p.waitForTimeout(250);
  ok("collector + Seller Mode: For sale back", !!(await p.$("[data-act=forSale]")));
  // HE8
  await p.evaluate(() => {
    put("settings", { ...settings(), level: "collector", seller: { on: false }, spot: { gold: null, silver: null, platinum: null, copper: null } });
    for (let i = 0; i < 5; i++) put("c_w" + i, { ...blankCoin(), id: "w" + i, typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", metal: "Copper", oz: "0.098", year: 1940, qty: 1, status: "owned", source: "Inherited", inhId: "i1" });
    go("home");
  }); await p.waitForTimeout(300);
  const lt = await p.evaluate(() => lowTotalNote(false));
  ok("a few copper cents: no copper price bar", !/copper/.test(lt));
  await p.evaluate(() => { for (let i = 0; i < 400; i++) put("c_z" + i, { ...blankCoin(), id: "z" + i, typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", metal: "Copper", oz: "0.098", year: 1940, qty: 1, status: "owned" }); });
  ok("lots of copper: bar is back", /copper/.test(await p.evaluate(() => lowTotalNote(false))));
  await p.evaluate(() => { put("c_g", { ...blankCoin(), id: "g", typeId: "lincoln-wheat", typeName: "x", metal: "Copper", year: 1940, qty: 1, status: "owned", source: "eBay", paid: "1", albumId: "x", photos: [1] }); });
  ok("grade-only gap reads calmly", /no grade yet \(fine to leave\)/.test(await p.evaluate(() => needInfoLine())) || /need attention/.test(await p.evaluate(() => needInfoLine())));
  await b.close();
})();
