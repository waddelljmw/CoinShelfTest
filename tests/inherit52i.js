// Step 52i (reviews/48): inherited coin rules. Inherit date from the inheritance (R1); buy info moves to
// Earlier owner's purchase with Undo (R2, R12); unmarking offers it back (R4); Business removal said (R5);
// Fill spots / import can't keep a price (R6); tax, sort, CSV (R7); view-only file (R8); batch counts (R9);
// Purchases keep the coin (R11); old coins convert on read (DATA_VERSION 2).
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "ok   " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    put("settings", { ...settings(), inheritances: [{ id: "i1", from: "Grandpa", date: "Spring 1968", earlier: [], valueWhen: "" }, { id: "i2", from: "Aunt", date: "2019", earlier: [] }], inhDefault: "i1" });
    const mk = (id, o) => put("c_" + id, { ...blankCoin(), kind: "coin", id, typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1880, grade: "VF-20", value: "40", qty: 1, status: "owned", ...o });
    put("pu_p1", { kind: "purchase", id: "p1", date: "2025-01-02", seller: "Shop", source: "Coin Shop" });
    mk("a", { source: "Coin Shop", paid: "35", seller: "Shop", acquired: "2025-01-02", purchaseId: "p1", buyTax: "2", biz: true });
    mk("b", { source: "Coin Shop", paid: "35", seller: "Shop", acquired: "2025-01-02" }); // twin of a (his wrong-coin case)
    mk("c", { source: "Inherited", inhId: "i1" });
    mk("d", { source: "eBay", paid: "10", acquired: "2024-05-05" });
    mk("e", { source: "Inherited", inhId: "i2" });
  });
  const coin = (id) => p.evaluate((i) => getCoin(i), id);

  // R1: date from the inheritance, never copied in
  ok("R1 inherit date shown from inheritance", await p.evaluate(() => inhDateOf(getCoin("c")) === "Spring 1968" && !getCoin("c").acquired));
  ok("R1 free-text date sorts by its year", await p.evaluate(() => dateSortKey("Spring 1968") === "1968" && dateSortKey("2019-05-14") === "2019-05-14"));
  ok("R1 nothing missing when the inheritance has a date", await p.evaluate(() => !missingOf(getCoin("c")).includes("inherit date")));
  await p.evaluate(() => go("coin-c")); await p.waitForTimeout(200);
  ok("R1 coin page shows the date", /Date inherited\s*Spring 1968/.test(await p.textContent("#view")));

  // R2 + R5: Edit a bought Business coin to Inherited
  await p.evaluate(() => { openCoinForm("a"); pickSource(draft, "Inherited"); draft.inhId = "i1"; renderCoinForm(); });
  await p.waitForTimeout(150);
  ok("R3 form hides own price for inherited", !(await p.$("#sheet [data-f=paid]")) && !!(await p.$("#sheet .prior-box")));
  ok("R2 form says buy info will move", /moves to Earlier owner's purchase/.test(await p.textContent("#sheet")));
  await p.evaluate(() => saveDraft()); await p.waitForTimeout(400);
  let a = await coin("a");
  ok("R2 price, tax, store moved into prior", a.source === "Inherited" && a.paid === undefined && a.buyTax === undefined && a.prior && a.prior.paid === "35" && a.prior.buyTax === "2" && a.prior.seller === "Shop" && a.prior.where === "Coin Shop" && a.prior.date === "2025-01-02" && a.prior.moved === true);
  ok("R2 cost is gone (never your cost)", await p.evaluate(() => costOf(getCoin("a")) == null));
  ok("R5 Business removal said", /moved to Personal/.test(await p.textContent("#toast")) && !a.biz);
  ok("R11 purchase link moved", a.prior.purchaseId === "p1" && !a.purchaseId);
  ok("R11 purchase page lists it as now inherited and counts it", await p.evaluate(() => purchaseInhCoins(getPurchase("p1")).length === 1 && /now inherited/.test(viewPurchase({ id: "p1" })) && /\$35\.00/.test(viewPurchase({ id: "p1" }))));
  ok("R2 coin page shows Earlier owner's purchase", await p.evaluate(() => /Earlier owner's purchase/.test(coinInhHtml(getCoin("a")))));
  // R12: Undo right away
  await p.click("#toast button"); await p.waitForTimeout(400);
  a = await coin("a");
  ok("R12 Undo puts it all back", a.source === "Coin Shop" && a.paid === "35" && a.purchaseId === "p1" && a.biz === true && !a.prior);
  ok("R12 twin untouched", (await coin("b")).paid === "35" && !(await coin("b")).prior);

  // R4: mark again, then unmark with "put back"
  await p.evaluate(() => { openCoinForm("a"); pickSource(draft, "Inherited"); draft.inhId = "i1"; saveDraft(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { openCoinForm("a"); applySourceKind(draft, "Coin Shop"); renderCoinForm(); saveDraft(); }); await p.waitForTimeout(300);
  ok("R4 leave question offers it back, ticked", await p.evaluate(() => { const x = document.querySelector("#inhPriorBack"); return !!x && x.checked; }));
  await p.click("#sheetTop [data-act=inhLeaveOk]"); await p.waitForTimeout(400);
  a = await coin("a");
  ok("R4 unmark restores buy info", a.source === "Coin Shop" && a.paid === "35" && a.seller === "Shop" && a.purchaseId === "p1" && a.acquired === "2025-01-02" && !a.prior);

  // R3: typed earlier-owner box on an already-inherited coin
  await p.evaluate(() => { openCoinForm("c"); renderCoinForm(); draft._pPaid = "3"; draft._pDate = "1962"; draft._pWhere = "Bank"; saveDraft(); }); await p.waitForTimeout(400);
  let c = await coin("c");
  ok("R3 typed earlier-owner info saved", c.prior && c.prior.paid === "3" && c.prior.date === "1962" && c.prior.where === "Bank" && !c.prior.moved && !c.paid);
  ok("R3 not your cost", await p.evaluate(() => costOf(getCoin("c")) == null));

  // R6: a price saved straight onto an inherited coin (Fill spots, Set all, import, restore) moves
  await p.evaluate(() => put("c_e", { ...getCoin("e"), paid: "9" }));
  ok("R6 a price on an inherited coin moves to prior", (await coin("e")).paid === undefined && (await coin("e")).prior.paid === "9");
  await p.evaluate(() => put("c_new1", { ...blankCoin(), kind: "coin", id: "new1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, qty: 1, status: "owned", source: "Inherited", inhId: "i1", paid: "20" }));
  ok("R6 new coin typed as inherited: price is the earlier owner's, not offered back", (await coin("new1")).prior.paid === "20" && !(await coin("new1")).prior.moved);

  // R7: tax uses value when inherited only
  ok("R7 tax: no value when inherited = blank cost", await p.evaluate(() => taxCost(getCoin("a")) != null && taxCost({ ...getCoin("c"), status: "sold" }) == null));
  ok("R7 tax date = inheritance date, whole", await p.evaluate(() => taxBought(getCoin("c")) === "Spring 1968"));
  // R7: CSV round trip
  const csv = await p.evaluate(() => toCsv([getCoin("c")]));
  ok("R7 CSV writes Date inherited and Earlier owner columns", /Date inherited/.test(csv) && /Earlier owner paid/.test(csv) && /Spring 1968/.test(csv) && /Bank/.test(csv));
  const back = await p.evaluate((t) => { const rows = parseCsv(t); const head = rows[0]; const r = rows[1]; const map = {}; head.forEach((h, i) => { const col = SHEET_COLS.find((x) => !x.exportOnly && x.names.includes(h.toLowerCase().replace(/[^a-z0-9]/g, ""))); if (col) map[col.key] = i; }); return { acq: map.acquired == null ? "" : r[map.acquired], hasPrior: map.priorPaid != null }; }, csv);
  ok("R7 CSV keeps the inheritance date out of Date acquired", !back.acq && back.hasPrior);

  // R8: view-only file
  ok("R8 view-only file leaves prior out (even with prices on)", await p.evaluate(async () => { const docs = await snapshotDocs({ paid: true, source: true, notes: true, values: true }); const c = docs.find((x) => x.id === "c_c"); return !!c && !c.data.prior && !JSON.stringify(docs).includes("Bank"); }));

  // R9: batch counts
  await p.evaluate(() => { listState._shown = allCoins(); listState.sel = new Set(["b", "d", "e", "c"]); inhMarkSheet("i1"); }); await p.waitForTimeout(150);
  const t9 = await p.textContent("#sheet");
  ok("R9 batch says what will happen", /2 will move their buy info/.test(t9) && /1 move from another inheritance/.test(t9) && /1 already in this one/.test(t9));
  await p.click("[data-act=inhMarkGo]"); await p.waitForTimeout(400);
  ok("R9 batch moved buy info", (await coin("b")).prior.paid === "35" && (await coin("d")).prior.where === "eBay" && (await coin("e")).inhId === "i1" && (await coin("e")).prior.paid === "9");
  await p.evaluate(() => actions.fltUndo()); await p.waitForTimeout(400);
  ok("R9 one Undo puts the batch back, buy info included", (await coin("b")).paid === "35" && !(await coin("b")).prior && (await coin("d")).acquired === "2024-05-05" && (await coin("e")).inhId === "i2");

  // Convert on read: an old inherited coin with a price
  // 4-box (4): coin count and totals the same before and after the conversion
  const home = async () => { await p.evaluate(() => { go("home"); render(); }); await p.waitForTimeout(250); return p.evaluate(() => { const o = countedCoins(); return JSON.stringify([sum(o, qtyOf), sum(o, (c) => (bestEach(c) || 0) * qtyOf(c)), sum(o.filter((c) => !isInherited(c)), (c) => costOf(c) || 0), (document.querySelector(".totals, #view .card") || {}).textContent]); }); };
  await p.evaluate(() => store.docs.set("c_old", { ...blankCoin(), kind: "coin", id: "old", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1882, qty: 1, status: "owned", value: "50", source: "Inherited", inhId: "i1", paid: "12", seller: "Dad's shop" }));
  const h1 = await home();
  await p.evaluate(() => convertPriorAll(false));
  const h2 = await home();
  ok("4-box: count and totals unchanged by the conversion", h1 === h2);
  const old = await coin("old");
  ok("convert on read moves old price, marked moved", old.paid === undefined && old.prior.paid === "12" && old.prior.seller === "Dad's shop" && old.prior.moved === true);
  ok("data version is 2", await p.evaluate(() => DATA_VERSION === 2));
  ok("photos in prior are kept", await p.evaluate(() => photoRefsOf({ prior: { receiptPhotos: [{ lid: "x" }] } }).length === 1));

  ok("no page errors", !errors.length); if (errors.length) console.log(errors);
  await b.close();
})();
