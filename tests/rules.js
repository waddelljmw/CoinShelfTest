// His 5 never-break rules, checked on every PR (R12f-a).
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const base = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", oz: "0.77344", gradeMode: "raw", grade: "VF-20", qty: 1, year: 1881, mint: "S" };
(async () => {
  const b = await chromium.launch(); const errors = [];
  const url = "file://" + path.resolve(__dirname, "../index.html");
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url); await p.waitForTimeout(500);
  // 1. Never put a coin in an album automatically
  const r1 = await p.evaluate(async (base) => {
    const a = { kind: "album", id: "al", brand: "Whitman", number: "1", name: "Morgans", typeId: "morgan-dollar", start: 1878, end: 1881, removed: [], createdAt: 1 };
    a.slots = buildSlots("morgan-dollar", 1878, 1881); put("a_al", a);
    await saveCoin({ ...base, id: "loose" });
    go("album-al"); go("home"); go("coin-loose"); render();
    return !getCoin("loose").albumId && !getCoin("loose").slotId;
  }, base);
  ok("rule 1: a matching coin is not put in an album by itself", r1);
  // 2. Inherited and Keeping-for coins are hard to sell by accident
  await p.evaluate(async (base) => { await saveCoin({ ...base, id: "inh", source: "Inherited" }); await saveCoin({ ...base, id: "kept", keepFor: "Sample Person" }); }, base);
  await p.evaluate(() => go("coin-inh")); await p.waitForTimeout(300);
  const noButtons = await p.evaluate(() => !!document.querySelector("#view [data-act=sellLater]") && !document.querySelector("#view [data-act=forSale], #view [data-act=sell]"));
  await p.evaluate(() => go("coin-kept")); await p.waitForTimeout(300);
  const r2 = await p.evaluate((a) => { actions.sell({ dataset: { id: "kept" } }); return { inh: a, kept: /keeping for/i.test(document.querySelector("#sheet").textContent) }; }, noButtons);
  ok("rule 2: inherited coin shows no For sale or Mark as sold button", r2.inh);
  ok("rule 2: Keeping-for coin asks before the sale form", r2.kept);
  await p.evaluate(() => closeSheet());
  const r2b = await p.evaluate(() => { putForSale("kept", true); putForSale("inh", true); return !getCoin("kept").stage && !getCoin("inh").stage; });
  ok("rule 2: neither can be put For sale", r2b);
  // 4. The view-only file keeps private details out
  const r4 = await p.evaluate(async (base) => {
    await saveCoin({ ...base, id: "priv", paid: "123.45", seller: "SellerZed", source: "Pawn shop", notes: "NoteZed", keepFor: "KeepZed", ask: 999, cert: "CertZed", refunds: [{ date: "2026-01-02", amount: 77, buyer: "BuyerZed" }] });
    const off = JSON.stringify(await snapshotDocs({}));
    return ["123.45", "SellerZed", "Pawn shop", "NoteZed", "KeepZed", "CertZed", "BuyerZed"].filter((x) => off.includes(x));
  }, base);
  ok("rule 4: view-only file leaks nothing private " + JSON.stringify(r4), !r4.length);
  // 5. Prices he typed are never overwritten by the app
  await p.evaluate(async (base) => { await saveCoin({ ...base, id: "typed", paid: "50" }); await saveCoin({ ...base, id: "blank" }); go("coins"); }, base);
  await p.waitForTimeout(300);
  const r5 = await p.evaluate(() => {
    const d = { ...getCoin("typed"), source: "" }; applySourceKind(d, "Pocket change");
    listState.sel = new Set(["typed", "blank"]); actions.pcOpen();
    document.querySelector("#pcAmt").value = "9"; actions.pcGo();
    return { edit: d.paid, typed: getCoin("typed").paid, blank: getCoin("blank").paid };
  });
  ok("rule 5: changing where a coin came from keeps the typed price", r5.edit === "50");
  ok("rule 5: Set purchase info keeps the typed price and fills the blank one " + JSON.stringify(r5), r5.typed === "50" && r5.blank === "9");
  // R13-2: a typed asking price: no yellow suggestion, and a tapped one can be undone
  await p.evaluate(async (base) => { await saveCoin({ ...base, id: "forsale", paid: "50", stage: "forsale", ask: "95" }); go("coin-forsale"); }, base);
  await p.waitForTimeout(300);
  const yellow = await p.evaluate(() => document.querySelectorAll('#view [data-act="askUse"].primary').length);
  await p.click('#view [data-act="askUse"]'); await p.waitForTimeout(200);
  const changed = await p.evaluate(() => getCoin("forsale").ask);
  await p.click("text=Undo"); await p.waitForTimeout(200);
  const back = await p.evaluate(() => getCoin("forsale").ask);
  ok("rule 5: typed asking price has no yellow suggestion and Undo brings it back " + JSON.stringify([yellow, changed, back]), yellow === 0 && changed !== "95" && back === "95");
  // R13-7: "Coin values" off also leaves out values he typed
  const r4b = await p.evaluate(async (base) => {
    await saveCoin({ ...base, id: "val", value: "777", valueFrom: "dealer", compare: [{ from: "dealer", value: "888" }] });
    const pick = async (inc) => { const d = (await snapshotDocs(inc)).find((x) => x.id === "c_val").data; return [d.value, d.valueFrom, d.compare].filter(Boolean).length; };
    return [await pick({}), await pick({ values: true })];
  }, base);
  ok("rule 4: values off leaves typed values out, on keeps them " + JSON.stringify(r4b), r4b[0] === 0 && r4b[1] >= 1);
  // 3. ?demo never touches real data
  const q = await b.newPage({ viewport: { width: 390, height: 844 } }); q.on("pageerror", (e) => errors.push(e.message));
  await q.goto(url + "?demo"); await q.waitForTimeout(800);
  const mode = await q.evaluate(() => store.mode);
  const writes = await q.evaluate(async () => { let n = 0; const real = window.localPut; window.localPut = (...a) => { n++; return real(...a); }; await put("c_zz", { kind: "coin", id: "zz", status: "owned" }); window.localPut = real; return n; });
  ok("rule 3: ?demo writes nothing to the phone (mode " + mode + ")", mode !== "local" && writes === 0);
  console.log("errors", errors); await b.close();
})();
