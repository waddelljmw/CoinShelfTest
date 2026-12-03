// Step 48: bars beyond silver (gold/platinum bars, bullion coins) and gold notes (count + gold weight, melt from gold).
// Also the 4-box check, boxes 1 and 4: an old silver bar re-saves unchanged, and backup → restore keeps count and totals.
const { chromium } = require("./_compat");
const path = require("path"), fs = require("fs");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const PAGE = "file://" + path.resolve(__dirname, "../index.html");
const near = (a, b) => Math.abs(a - b) < 0.005;

const measure = (p) => p.evaluate(() => {
  const owned = countedCoins(), r4 = (x) => Math.round(x * 1e4) / 1e4;
  return JSON.stringify({ n: sum(owned, qtyOf), total: r4(sum(owned, (c) => (bestEach(c) || 0) * qtyOf(c))), melt: r4(sum(owned, (c) => (meltEach(c) || 0) * qtyOf(c))), cost: r4(sum(owned, (c) => costOf(c) || 0)) });
});

(async () => {
  const b = await chromium.launch();
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => { window.KEEP_CHOOSER = true; });
  await p.goto(PAGE); await p.waitForTimeout(400);
  await p.evaluate(() => saveSettings({ spot: { gold: 2700, silver: 32, platinum: 1000, copper: 4.2 } }));

  // An old-style silver bar saved before step 48 (no metal choice existed).
  await p.evaluate(() => { const c = { ...blankCoin(), id: "old1", item: "bullion", bShape: "Bar", bWeight: "10", bUnit: "oz", bPurity: "0.999", bMaker: "Old maker", bSerial: "A1", qty: 1, paid: "300", metal: "Silver", family: "Bullion", typeName: "Bullion", stack: "My Silver Stack", oz: "9.99", status: "owned" }; saveCoin(c); });
  const oldBefore = await p.evaluate(() => { const c = allCoins().find((x) => x.id === "old1"); return c ? JSON.stringify([c.metal, c.stack, c.oz, c.bWeight, c.bPurity, meltEach(c)]) : ""; });

  const open = async () => { await p.evaluate(() => go("home")); await p.click("#fab"); await p.click("[data-act=what][data-v=bullion]"); };
  const save = async () => { await p.click("#coinForm button[type=submit]"); await p.waitForTimeout(300); };
  const last = () => p.evaluate(() => { const cs = allCoins(); return JSON.parse(JSON.stringify(cs[cs.length - 1])); });

  // Form words: no brand names in the Maker placeholder; metal choice present.
  await open();
  ok("no brand name in the Maker hint", !(await p.innerHTML("#coinForm")).includes("Engelhard"));
  ok("metal choice on a bar", await p.isVisible("select[data-f=metal]"));

  // 1/10 oz gold bullion coin, 22 karat.
  await p.selectOption("[data-f=bShape]", "Coin");
  await p.selectOption("select[data-f=metal]", "Gold");
  await p.fill("[data-f=_bAmt]", "0.1"); await p.press("[data-f=_bAmt]", "Tab");
  await p.fill("[data-f=bPurity]", "0.9167"); await p.press("[data-f=bPurity]", "Tab");
  const coinForm = await p.textContent("#coinForm");
  ok("bullion coin points U.S. Eagles to US coin, shows the rule", /add them with US coin/i.test(coinForm) && /Collected for the coin itself/.test(coinForm));
  ok("bullion holders: sealed pouch on bars, rounds, coins; holder starts blank", await p.evaluate(() => ["Bar", "Round", "Coin"].every((x) => bullionHolders({ bShape: x }).includes("Sealed pouch")) && !draft.holder));
  ok("bullion coin offers a 2x2 flip", (await p.innerHTML("select[data-f=holder]").catch(() => "")).includes("2x2 cardboard flip") || await p.evaluate(() => bullionHolders({ bShape: "Coin" }).includes("2x2 cardboard flip")));
  await p.fill("[data-f=year]", "1984"); await p.fill("[data-f=bMaker]", "Canada");
  ok("hint speaks of gold", /Pure gold/.test(await p.textContent("#bullionHint")));
  await save();
  let c = await last();
  ok("gold coin saved as gold", c.metal === "Gold" && c.bShape === "Coin");
  ok("gold coin goes in My Gold Stack", c.stack === "My Gold Stack");
  ok("gold coin melt uses gold price", await p.evaluate((id) => Math.abs(meltEach(allCoins().find((x) => x.id === id)) - 0.1 * 0.9167 * 2700) < 0.01, c.id));
  ok("gold coin ID code BC", /^BC/.test(c.cid || ""));
  ok("bullion coin keeps year and country", c.year === "1984" && c.bMaker === "Canada");
  ok("bullion coin label", await p.evaluate((id) => autoLabel(allCoins().find((x) => x.id === id)), c.id) === "1984 0.1 oz Canada Gold coin");

  // Gold note: number 5, Utah, 2022, serial.
  await open();
  await p.selectOption("[data-f=bShape]", "Note");
  ok("note: metal locked to Gold, no weight box", !(await p.isVisible("select[data-f=metal]")) && !(await p.isVisible("[data-f=_bAmt]")) && /Gold/.test(await p.textContent("#coinForm")));
  await save();
  ok("note without its number is stopped", await p.isVisible("#coinForm"));
  await p.selectOption("[data-f=nDenom]", "5");
  ok("note hint shows 1/200 oz", /1\/200 oz/.test(await p.textContent("#bullionHint")));
  await p.fill("[data-f=nState]", "Utah"); await p.fill("[data-f=year]", "2022"); await p.fill("[data-f=bSerial]", "AF94600");
  await p.fill("[data-f=qty]", "3").catch(() => {});
  await save();
  c = await last();
  ok("note saved: gold, 0.005 oz, Utah 2022", c.bShape === "Note" && c.metal === "Gold" && c.bWeight === "0.005" && c.nState === "Utah" && c.year === "2022" && c.bSerial === "AF94600");
  ok("note goes in My Gold Stack", c.stack === "My Gold Stack");
  ok("note melt = printed 1/200 oz × gold", await p.evaluate((id) => Math.abs(meltEach(allCoins().find((x) => x.id === id)) - 0.005 * 2700) < 0.001, c.id));
  ok("note label", await p.evaluate((id) => autoLabel(allCoins().find((x) => x.id === id)), c.id) === "2022 Utah 5 Gold note");
  ok("note ID code GN", /^GN/.test(c.cid || ""));
  const noteId = c.id;

  // Re-saving the note keeps year and state.
  await p.evaluate((i) => openCoinForm(i), noteId); await p.waitForSelector("#coinForm"); await save();
  c = await p.evaluate((i) => JSON.parse(JSON.stringify(allCoins().find((x) => x.id === i))), noteId);
  ok("note re-saves unchanged", c.year === "2022" && c.nState === "Utah" && c.nDenom === "5" && c.bWeight === "0.005");

  // 1 oz platinum bar.
  await open();
  await p.selectOption("select[data-f=metal]", "Platinum");
  await p.fill("[data-f=_bAmt]", "1"); await p.press("[data-f=_bAmt]", "Tab"); await p.fill("[data-f=bPurity]", "0.9995");
  await save();
  c = await last();
  ok("platinum bar in My Platinum Stack, melt from platinum", c.metal === "Platinum" && c.stack === "My Platinum Stack" && await p.evaluate((id) => Math.abs(meltEach(allCoins().find((x) => x.id === id)) - 999.5) < 0.01, c.id));

  // Old silver bar: re-save through the form, nothing changes.
  await p.evaluate(() => openCoinForm("old1")); await p.waitForSelector("#coinForm"); await save();
  const oldAfter = await p.evaluate(() => { const c = allCoins().find((x) => x.id === "old1"); return JSON.stringify([c.metal, c.stack, c.oz, c.bWeight, c.bPurity, meltEach(c)]); });
  ok("old silver bar re-saves unchanged", oldBefore && oldAfter === oldBefore);

  // Stacks page: one stack per metal, gold ounces say gold.
  await p.evaluate(() => go("stacks")); await p.waitForTimeout(200);
  const st = await p.textContent("#app, main, body");
  ok("stacks page shows gold and platinum stacks", /My Gold Stack/.test(st) && /My Platinum Stack/.test(st) && /oz pure gold/.test(st));

  // Chooser and foreign-coin hint.
  await p.evaluate(() => go("home")); await p.click("#fab");
  ok("US coin button mentions Eagles and Buffalos", /plus U\.S\. Eagles and Buffalos/.test(await p.textContent("[data-act=what][data-v=us]")));
  await p.click("[data-act=what][data-v=other]"); await p.selectOption("[data-f=family]", "Foreign coin");
  ok("foreign coin shows the bullion rule", /Bullion coin, so it goes in a stack/.test(await p.textContent("#coinForm")));
  await p.evaluate(() => closeSheet());
  // Spreadsheet round trip for a gold note and a gold coin.
  const csv = await p.evaluate((id) => {
    const n = allCoins().find((x) => x.id === id), row = coinToRow(n), back = rowToCoin((k) => row[k]).coin;
    return [row.item, row.nDenom, row.nState, back.bShape, back.metal, back.nDenom, back.nState, back.bWeight, back.year].join("|");
  }, noteId);
  ok("note spreadsheet round trip", csv === "Gold note|5|Utah|Note|Gold|5|Utah|0.005|2022");

  // Box 1 + 4: backup, restore into a second scratch copy, same count and totals.
  const before = await measure(p);
  const bk = await p.evaluate(async () => buildBackup());
  fs.writeFileSync("/tmp/cc-48-backup.json", JSON.stringify(bk));
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
  const q = await ctx2.newPage(); q.on("pageerror", (e) => errors.push(e.message));
  await q.goto(PAGE); await q.waitForTimeout(400);
  await q.evaluate(() => saveSettings({ spot: { gold: 2700, silver: 32, platinum: 1000, copper: 4.2 } }));
  await q.evaluate(() => openBackupSheet()); await q.waitForTimeout(100);
  await q.setInputFiles("#restoreFile", "/tmp/cc-48-backup.json"); await q.waitForTimeout(300);
  if (await q.isVisible("[data-act=confirmOk]")) { await q.click("[data-act=confirmOk]"); await q.waitForTimeout(1000); }
  ok("count and totals match after backup and restore", (await measure(q)) === before);
  ok("data version unchanged (no conversion needed)", await q.evaluate(() => DATA_VERSION === 2));

  ok("no page errors", !errors.length);
  if (errors.length) console.log(errors.join("\n"));
  await b.close();
})();
