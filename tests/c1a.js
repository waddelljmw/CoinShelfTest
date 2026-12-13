// C1a: totals you can trust (S2-ST1, ST3, ST4, ST5, ST6, ST8, ST10, PS7).
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "ok   " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    saveSettings({ spot: { gold: 2000, silver: 30, platinum: null, copper: null } });
    const mk = (id, o) => put("c_" + id, { ...blankCoin(), id, year: "2020", qty: 1, status: "owned", ...o });
    mk("ase", { typeId: "silver-eagle", typeName: "American Silver Eagle", family: "American Silver Eagle", metal: "Silver", oz: "1", qty: 10, paid: "30", boxId: "bx1" });
    mk("buf", { typeId: "gold-buffalo", typeName: "American Gold Buffalo 1 oz", family: "American Gold Eagle", metal: "Gold", oz: "1", paid: "1900", boxId: "bx1" });
    mk("bar", { item: "bullion", bShape: "Bar", bWeight: "10", bPurity: "0.999", metal: "Silver", oz: "9.99", typeName: "Bullion", family: "Bullion", paid: "250", boxId: "bx1" });
    mk("cent", { typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", family: "Lincoln cent", metal: "Copper", value: "1", boxId: "bx1" });
    put("b_bx1", { kind: "box", id: "bx1", name: "Home safe", type: "storage", rows: 0, perRow: 0 }, true);
  });
  // ST1 + ST3 + ST4: My Stacks
  await p.evaluate(() => go("stacks")); await p.waitForTimeout(200);
  const st = await p.textContent("main");
  ok("ST1 bullion coins card with eagle ounces", /U\.S\. bullion coins \(in My Coins\)/.test(st) && /10 silver coins/.test(st) && /10\.000 oz/.test(st));
  ok("ST1 silver in stacks + coins", /Silver in stacks \+ bullion coins: 19\.990 oz/.test(st));
  ok("ST1 gold coin listed", /1 gold coin/.test(st) && /Gold in stacks \+ bullion coins: 1\.000 oz/.test(st));
  ok("ST4 weight x purity note", /Bars and rounds count weight × purity/.test(st));
  ok("ST3 stack gain line", /Now \+\$49\.70 vs what you paid/.test(st)); // 9.99 x 30 = 299.70 - 250
  // ST3 on the coin page
  await p.evaluate(() => go("coin-buf")); await p.waitForTimeout(200);
  const cp = await p.textContent("main");
  ok("ST3 coin page: paid vs value in the Purchase card, not under Melt (12-13)", /Paid \$[\d,.]+ · Value \$[\d,.]+ \(\+\$100\.00\)/.test(cp) && !/vs what you paid/.test(cp));
  await p.evaluate(() => saveSettings({ showPaid: false })); await p.waitForTimeout(200);
  const cp2 = await p.textContent("main");
  ok("Show what I paid off: no paid amount or gain on the coin page", !/Paid \$/.test(cp2) && !/\+\$100\.00/.test(cp2));
  await p.evaluate(() => saveSettings({ showPaid: true }));
  // ST10: chip words, saved key unchanged
  await p.evaluate(() => go("coins")); await p.waitForTimeout(200);
  ok("ST10 chip reads Gold Eagle and Buffalo", await p.evaluate(() => [...document.querySelectorAll("[data-act=fam]")].some((x) => /Gold Eagle and Buffalo · 1/.test(x.textContent) && x.dataset.v === "American Gold Eagle")));
  // ST8: box totals
  await p.evaluate(() => go("box-bx1")); await p.waitForTimeout(200);
  const bx = await p.textContent(".box-totals");
  ok("ST8 loose coins counted by quantity", /11 loose coins · 10 oz silver/.test(bx));
  ok("ST8 gold line", /1 gold coin · 1 oz gold/.test(bx));
  ok("ST8 bar line", /1 bar or round · 9\.99 oz silver/.test(bx));
  ok("ST8 box total", /Box total 19\.99 oz silver · 1 oz gold · \$2,600\.70/.test(bx));
  // PS7: Options shows the price in use, with its date
  await p.evaluate(() => { saveSettings({ spot: { gold: null, silver: null, platinum: null, copper: null } }); go("options"); }); await p.waitForTimeout(200);
  const inUse = await p.evaluate(() => (document.querySelector(".spot-in-use") || {}).textContent || "");
  ok("PS7 built-in price shown with date", typeof BUILTIN_SPOT === "undefined" || !BUILTIN_SPOT ? inUse === "" : /Silver \$[\d,.]+ \(built-in, \w+ \d+\)/.test(inUse));
  // ST5: Online dealer and Other
  ok("ST5 Online dealer in sources", await p.evaluate(() => sourceOptions().includes("Online dealer") && PURCHASE_SOURCES().includes("Online dealer")));
  await p.evaluate(() => { purchaseFormOpen(null); }); await p.waitForTimeout(200);
  ok("ST5 purchase list has Other", await p.evaluate(() => [...document.querySelectorAll("[data-pf=source] option")].some((o) => o.textContent === "Other")));
  await p.evaluate(() => closeSheet());
  // ST6: shipping shared per coin counting quantity; a coin's own shipping kept
  await p.evaluate(() => {
    const mk = (id, o) => put("c_" + id, { ...blankCoin(), id, typeName: "Round", year: "2020", status: "owned", metal: "Silver", oz: "1", ...o });
    mk("r20", { qty: 20, paid: "32" }); mk("ge", { qty: 1, paid: "2000" }); mk("eb", { qty: 1, paid: "50", buyShip: "4.5" });
    purchaseFormOpen(null); Object.assign(pd, { date: "2026-12-01", ship: "25.5", items: [{ id: "r20", price: "32" }, { id: "ge", price: "2000" }, { id: "eb", price: "50" }] });
    purchaseCommit(purchasePlan(), false);
  });
  const sh = await p.evaluate(() => ["r20", "ge", "eb"].map((id) => getCoin(id).buyShip));
  ok("ST6 per item: 20 rounds = 20 of 21 shares", sh[0] === "20" && sh[1] === "1");
  ok("ST6 typed shipping kept", sh[2] === "4.5");
  // re-saving never moves costs
  await p.evaluate(() => { const pid = getCoin("r20").purchaseId; purchaseFormOpen(getPurchase(pid)); purchaseCommit(purchasePlan(), false); });
  ok("ST6 re-save leaves costs", (await p.evaluate(() => ["r20", "ge", "eb"].map((id) => getCoin(id).buyShip))).join() === "20,1,4.5");
  // an old per-line receipt: button re-shares, Undo puts it back
  await p.evaluate(() => {
    const mk = (id, o) => put("c_" + id, { ...blankCoin(), id, typeName: "Round", year: "2020", status: "owned", metal: "Silver", oz: "1", purchaseId: "old1", ...o });
    put("pu_old1", { kind: "purchase", id: "old1", createdAt: 1, date: "2025-01-01", ship: "30" }, true);
    mk("o1", { qty: 20, paid: "32", buyShip: "10" }); mk("o2", { qty: 1, paid: "2000", buyShip: "10" }); mk("o3", { qty: 1, paid: "50", buyShip: "10" });
    go("purchase-old1");
  }); await p.waitForTimeout(200);
  ok("ST6 old receipt offers Share shipping per item", !!(await p.$("[data-act=purchaseShareShip]")));
  await p.click("[data-act=purchaseShareShip]"); await p.waitForTimeout(200);
  ok("ST6 shared per item", (await p.evaluate(() => ["o1", "o2", "o3"].map((id) => getCoin(id).buyShip))).join() === "27.27,1.36,1.37");
  ok("ST6 button gone after", !(await p.$("[data-act=purchaseShareShip]")));
  await p.click(".toast button"); await p.waitForTimeout(200);
  ok("ST6 Undo puts it back", (await p.evaluate(() => ["o1", "o2", "o3"].map((id) => getCoin(id).buyShip))).join() === "10,10,10");
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
