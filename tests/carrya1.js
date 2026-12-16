// A1 "Same as last": Where from, Paid with, Kept in and Business carry within one sitting, with one check per leak guard.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  const url = "file://" + require("path").resolve(__dirname, "../index.html");
  await p.goto(url); await p.waitForTimeout(300);
  const ok = (m, v) => console.log((v ? "ok   " : "FAIL ") + m);
  const wait = () => p.waitForTimeout(150);
  const text = () => p.textContent("#carryBox");
  const d = () => p.evaluate(() => ({ source: draft.source, pay: draft.payMethod, biz: !!draft.biz, box: draft.boxId || "", stack: draft.stack || "", acq: draft.acquired, paid: draft.paid, grade: draft.grade, year: draft.year, keepFor: draft.keepFor || "", album: draft.albumId || "" }));
  const close = async () => { await p.evaluate(() => closeSheet()); await wait(); };
  const open = async () => { await p.evaluate(() => openCoinForm(null)); await wait(); };
  // a carry as an Add coin save would leave it
  const seed = (extra) => p.evaluate((x) => {
    put("b_red", { kind: "box", id: "red", name: "Red box", type: "storage", spots: false, createdAt: 1 }, true);
    put("c_seed", { ...blankCoin(), id: "seed", typeName: "Seed", status: "owned" }, true);
    saveSettings({ seller: { on: true }, lastAdd: { at: Date.now(), coinId: "seed", source: "Coin Show", holder: "", pay: "Cash", biz: true, boxId: "red", stack: "", metal: "", date: "2026-11-03", prev: null, ...x } }, true);
  }, extra || {});

  // a real Add coin save, then the next form
  await p.evaluate(() => { put("b_red", { kind: "box", id: "red", name: "Red box", type: "storage", spots: false, createdAt: 1 }, true); saveSettings({ seller: { on: true } }, true); openCoinForm(null); });
  await wait();
  ok("first coin ever: nothing carried", !/Same as last/.test(await text()));
  await p.evaluate(() => { Object.assign(draft, { typeName: "Test token", year: "1990", source: "Coin Show", payMethod: "Cash", biz: "1", boxId: "red", acquired: "2026-11-03", paid: "5", _zeroOk: true, _worn: false }); return saveDraft(); });
  await p.waitForTimeout(400);
  await close(); await open();
  let t = await text(), s = await d();
  ok("chips for Where from, Paid with, Kept in, Business: " + t, ["Where from: Coin Show", "Paid with: Cash", "Kept in: Red box", "Business"].every((x) => t.includes("Same as last: " + x)));
  ok("never year, grade or price", !s.year && !s.grade && !s.paid);
  ok("date starts empty, with a button for the last date", s.acq === "" && /Same date as last coin \(Nov 3\)/.test(await p.textContent("#coinForm")));
  await p.waitForTimeout(500);
  await p.click("[data-act=sameDate]"); await wait();
  ok("tapping it fills the date", (await d()).acq === "2026-11-03");
  await p.click("[data-act=carryClear][data-k=pay]"); await wait();
  ok("one tap clears Paid with and it stays cleared", (await d()).pay === "" && !/Paid with/.test(await text()));
  await p.click("[data-act=carryClear][data-k=box]"); await wait();
  ok("one tap clears Kept in", (await d()).box === "");
  await p.click("[data-act=carryClear][data-k=biz]"); await wait();
  ok("one tap clears Business", !(await d()).biz);
  await close();

  // the sitting
  await seed({ at: Date.now() - 3 * 3600e3 }); await open(); s = await d();
  ok("over 2 hours old: nothing carries", !s.source && !s.pay && !s.box && !s.biz && !/Same as/.test(await p.textContent("#coinForm"))); await close();
  await p.evaluate(() => saveSettings({ lastAdd: null, lastSource: "Coin Show" }, true)); await open();
  ok("no time stamp: nothing carries", !(await d()).source); await close();
  await seed(); await p.evaluate(() => openCoinForm("seed")); await wait(); s = await d();
  ok("Edit gets nothing", !s.source && !s.pay && !s.box && !s.biz);
  const at = await p.evaluate(() => settings().lastAdd.at);
  await p.evaluate(() => { draft.source = "eBay"; draft.year = "1990"; draft._zeroOk = true; return saveDraft(); }); await p.waitForTimeout(300);
  ok("an Edit save does not set the carry", await p.evaluate((x) => settings().lastAdd.at === x && settings().lastAdd.source === "Coin Show", at)); await close();
  await seed(); await p.evaluate(() => actions.addAnother({ dataset: { id: "seed" } })); await wait(); s = await d();
  ok("Add another like this gets nothing extra", !s.source && !s.pay && !s.box && !s.biz);
  await p.evaluate(() => { draft.year = "1991"; draft._zeroOk = true; draft.typeName = "Seed"; draft.source = "eBay"; return saveDraft(); }); await p.waitForTimeout(300);
  ok("its save does not set the carry", await p.evaluate(() => settings().lastAdd.source === "Coin Show")); await close();

  // private coins
  for (const pick of ["Inherited", "Gift"]) {
    await seed(); await open();
    await p.evaluate((v) => { pickSource(draft, v); carrySourceTouched(draft); renderCoinForm(); }, pick); await wait(); s = await d();
    ok(pick + " drops carried Paid with and Business", !s.pay && !s.biz);
    ok(pick + ": nothing carried is moved to an earlier owner", await p.evaluate(() => !JSON.stringify(Object.entries(draft).filter(([k]) => /^_?p[A-Z]/.test(k) && k !== "payMethod")).match(/Cash|Coin Show/)));
    await close();
  }
  await seed(); await open();
  await p.evaluate(() => { document.querySelector("#coinForm details[data-sec]"); });
  await p.fill("#coinForm [data-f=keepFor]", "a family member"); await wait(); s = await d();
  ok("Keeping for drops carried Paid with and Business", !s.pay && !s.biz && !/Business|Paid with/.test(await text()));
  await p.fill("#coinForm [data-f=keepFor]", ""); await wait();
  ok("clearing Keeping for brings the chips back", (await d()).pay === "Cash"); await close();
  await seed(); await open();
  await p.selectOption("#coinForm [data-f=payMethod]", "Card"); await wait();
  await p.fill("#coinForm [data-f=keepFor]", "a family member"); await wait();
  ok("a Paid with you chose is never changed", (await d()).pay === "Card"); await close();
  await seed(); await p.evaluate(() => saveSettings({ seller: { on: false } }, true)); await open();
  ok("Seller Mode off: no Business carry", !(await d()).biz); await close();

  // receipts
  await seed(); await p.evaluate(() => { pd = { date: "2026-10-01", source: "", seller: "", payMethod: "", items: [], receiptPhotos: [] }; actions.purchaseNewCoin(); }); await wait(); s = await d();
  ok("receipt coin keeps the receipt's values only", !s.source && !s.pay && !s.box && !s.biz && s.acq === "2026-10-01");
  await p.evaluate(() => { pd = null; }); await close(); await close();

  // Kept in
  await seed(); await open();
  await p.evaluate(() => { put("a_al", { kind: "album", id: "al", brand: "Whitman", number: "1", name: "A", typeId: "morgan", start: 1878, end: 1880, slots: [], removed: [], createdAt: 1 }, true); draft.albumId = "al"; renderCoinForm(); }); await wait();
  ok("an album spot wins over a carried box", (await d()).box === ""); await close();
  await seed({ boxId: "gone" }); await open();
  ok("a deleted box is dropped", (await d()).box === "" && !/Kept in/.test(await text())); await close();
  for (const type of ["pocket", "yearset"]) {
    await seed({ boxId: type }); await p.evaluate((ty) => put("b_" + ty, { kind: "box", id: ty, name: ty, type: ty, createdAt: 2 }, true), type); await open();
    ok("never carries into a " + type + " spot", (await d()).box === ""); await close();
  }
  await p.evaluate(() => put("b_grid", { kind: "box", id: "grid", name: "Grid", type: "display", rows: 2, perRow: 2, createdAt: 3 }, true));
  await seed({ boxId: "grid" }); await open();
  await p.evaluate(() => { Object.assign(draft, { typeName: "Loose one", year: "1990", _zeroOk: true }); return saveDraft(); }); await p.waitForTimeout(300);
  ok("numbered box: saves loose, no spot taken", await p.evaluate(() => allCoins().some((c) => c.typeName === "Loose one" && c.boxId === "grid" && !c.boxRow))); await close();
  await p.evaluate(() => put("c_bar", { ...blankCoin(), id: "bar", item: "bullion", bShape: "Bar", metal: "Silver", stack: "Show stack", status: "owned" }, true));
  await seed({ stack: "Show stack", metal: "Silver", boxId: "" }); await open();
  ok("a stack does not carry onto an ordinary coin", (await d()).stack === "");
  await p.evaluate(() => actions.what({ dataset: { v: "bullion" } })); await wait();
  ok("switching to a bar re-checks: stack carries", (await d()).stack === "Show stack" && /Kept in: Show stack/.test(await text()));
  await p.evaluate(() => { draft.bShape = "Coin"; renderCoinForm(); }); await wait();
  ok("switching away drops it", (await d()).stack === ""); await close();
  await seed({ stack: "No such stack", metal: "Silver" }); await p.evaluate(() => actions.addBullion()); await wait();
  ok("a deleted stack is dropped", (await d()).stack === ""); await close();

  // Circulated
  const tick = async (on) => { await p.evaluate((v) => actions.circTick({ checked: v }), on); await wait(); };
  await seed(); await open(); await tick(true); s = await d();
  ok("Circulated turns a carried Coin Show into Pocket change", s.source === "Pocket change" && /Where from: Pocket change ✕/.test(await text()));
  await tick(false); s = await d();
  ok("unticking puts back what was there", s.source === "Coin Show" && s.pay === "Cash" && /Same as last: Where from: Coin Show/.test(await text())); await close();
  for (const src of ["Coin roll hunting", "Bank roll"]) {
    await seed({ source: src }); await open(); await tick(true);
    ok("Circulated leaves a carried " + src, (await d()).source === src); await close();
  }
  await seed(); await open(); await p.evaluate(() => actions.srcChip({ dataset: { v: "eBay" } })); await wait(); await tick(true);
  ok("a Where from you tapped never changes", (await d()).source === "eBay"); await close();

  await seed(); await open(); await tick(true);
  await p.evaluate(() => { Object.assign(draft, { typeName: "Circ", year: "1990", _zeroOk: true }); return saveDraft(); }); await p.waitForTimeout(300);
  ok("no working notes are saved on the coin", await p.evaluate(() => { const c = allCoins().find((x) => x.typeName === "Circ"); return !!c && !Object.keys(c).some((k) => k.startsWith("_")); })); await close();

  // several at once, taking back an add, restore, view-only file
  await seed(); await p.evaluate(() => { openCoinForm(null); Object.assign(draft, { typeName: "Many", year: "1990", source: "eBay", qty: 1, _zeroOk: true }); draft._many = 2; return saveDraft(); });
  await p.waitForTimeout(300);
  ok("several-at-once does not set the carry", await p.evaluate(() => settings().lastAdd.source === "Coin Show"));
  await p.reload(); await p.waitForTimeout(300);
  await seed(); await open();
  await p.evaluate(() => { Object.assign(draft, { typeName: "Oops", year: "1990", source: "eBay", _zeroOk: true }); return saveDraft(); }); await p.waitForTimeout(300);
  ok("a new add moves the carry", await p.evaluate(() => lastCarry().source === "eBay"));
  await p.evaluate(() => { const c = allCoins().find((x) => x.typeName === "Oops"); saveCoin({ ...c, status: "deleted" }); }); await wait();
  ok("taking that add back puts the carry back", await p.evaluate(() => lastCarry().source === "Coin Show"));
  ok("the view-only file leaves the carry out", await p.evaluate(() => !SNAP_SETTINGS.includes("lastAdd")));
  await p.goto(url + "?demo"); await p.waitForTimeout(800);
  ok("?demo starts with no carry from real data", await p.evaluate(() => !lastCarry()));
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
