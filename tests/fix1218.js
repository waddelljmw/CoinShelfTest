// 12-18 sim fixes: Undo on Mark as sold, Circulated coins, wording, Dealer case menu line, Business-sale question, small display fixes.
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 1 });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  await p.evaluate(() => saveSettings({ level: "simple", seller: { on: true } }, true));
  // 1. Mark as sold has Undo and puts the coin back exactly
  const r1 = await p.evaluate(async () => {
    saveCoin({ ...blankCoin(), id: "u1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", paid: "30", qty: 1 });
    openSell("u1"); await new Promise((r) => setTimeout(r, 100));
    const f = document.querySelector("#sheet form"); (f.querySelector("[name=amount]") || {}).value = "50";
    f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await new Promise((r) => setTimeout(r, 200));
    const sold = getCoin("u1").status, label = document.querySelector("#toast button") && document.querySelector("#toast").textContent;
    const btn = document.querySelector("#toast button[data-act=toastAction]"); btn && btn.click(); await new Promise((r) => setTimeout(r, 100));
    return { sold, label, after: getCoin("u1").status, soldGone: !getCoin("u1").sold };
  });
  ok("Mark as sold shows Undo", r1.sold === "sold" && /Marked as sold/.test(r1.label || "") && /Undo/.test(r1.label || ""));
  ok("Undo puts the coin back in the collection", r1.after === "owned" && r1.soldGone);
  // 2. "Described as: Circulated" counts like Can't grade (lowest grade)
  ok("Described as Circulated (no grade) counts as lowest-grade, like Can't grade", await p.evaluate(() => { const c = { ...blankCoin(), typeId: "lincoln-wheat", year: 1955, mint: "", described: "Circulated" }; return vcIsCirc(c) && vcIsCirc({ ...c, described: "", noGrade: true }) && !vcIsCirc({ ...c, described: "AU" }) && !vcIsCirc({ ...c, grade: "VF-20" }); }));
  // 3. missing inherit date alone does not say "totals may be off"
  const r3 = await p.evaluate(() => {
    allCoins().forEach((c) => remove("c_" + c.id));
    saveCoin({ ...blankCoin(), id: "i1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", source: "Inherited", value: "40", status: "owned" });
    return needInfoLine();
  });
  ok("only an inherit date missing: no 'totals may be off'", /missing the date inherited/.test(r3) && !/totals may be off/.test(r3));
  const r3b = await p.evaluate(() => { saveCoin({ ...blankCoin(), id: "g1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", status: "owned" }); return needInfoLine(); });
  ok("a missing grade still says totals may be off", /totals may be off/.test(r3b));
  // 4. Dealer case menu line
  await p.evaluate(() => syncShowsMenu());
  ok("Menu has a Dealer case line with Seller Mode on", await p.evaluate(() => { const e = document.getElementById("menuDealer"); return !!e && !e.hidden && e.textContent.trim() === "Dealer case"; }));
  await p.evaluate(() => actions.openDealerCase()); await p.waitForTimeout(200);
  ok("no case yet: opens New box with Kind = Dealer case", await p.evaluate(() => /New box/.test(document.querySelector("#sheet").textContent) && document.querySelector("#sheet [name=type]").value === "dealer"));
  await p.evaluate(() => closeSheet());
  await p.evaluate(() => { put("b_d1", { kind: "box", id: "d1", name: "Show case", type: "dealer", forSale: true, rows: 1, perRow: 4, look: "black", spots: true, createdAt: 1 }); });
  await p.evaluate(() => actions.openDealerCase()); await p.waitForTimeout(150);
  ok("one case: opens it", await p.evaluate(() => /box-d1/.test(location.hash) || /Show case/.test(document.body.innerText)));
  // 5. Personal coin in a dealer case asks at Mark as sold
  const r5 = await p.evaluate(async () => {
    saveCoin({ ...blankCoin(), id: "p1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", boxId: "d1", status: "owned" });
    actions.sell({ dataset: { id: "p1" } }); await new Promise((r) => setTimeout(r, 150));
    const asked = /Record this as a Business sale/.test(document.querySelector("#sheet").textContent);
    document.querySelector("[data-act=dealerSaleBiz]").click(); await new Promise((r) => setTimeout(r, 200));
    return { asked, biz: !!getCoin("p1").biz, sell: !!document.querySelector("#sheet form") };
  });
  ok("asks 'Business sale?' for a Personal coin in a dealer case", r5.asked);
  ok("Business sale marks it Business and opens the sell form", r5.biz && r5.sell);
  await p.evaluate(() => closeSheet());
  const r5b = await p.evaluate(async () => {
    saveCoin({ ...blankCoin(), id: "p2", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", boxId: "d1", status: "owned" });
    actions.sell({ dataset: { id: "p2" } }); await new Promise((r) => setTimeout(r, 150));
    document.querySelector("[data-act=dealerSalePersonal]").click(); await new Promise((r) => setTimeout(r, 200));
    return { biz: !!getCoin("p2").biz, sell: !!document.querySelector("#sheet form") };
  });
  ok("Keep as Personal leaves it Personal and opens the sell form", !r5b.biz && r5b.sell);
  await p.evaluate(() => closeSheet());
  const r5c = await p.evaluate(async () => { saveCoin({ ...blankCoin(), id: "p3", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", status: "owned" }); actions.sell({ dataset: { id: "p3" } }); await new Promise((r) => setTimeout(r, 150)); return /Business sale/.test(document.querySelector("#sheet").textContent) && !document.querySelector("#sheet form"); });
  ok("a Personal coin not in a dealer case is not asked", !r5c);
  await p.evaluate(() => closeSheet());
  // 6. Insurance Report in the Simple menu
  await p.evaluate(() => { saveSettings({ level: "simple" }, true); syncShowsMenu(); });
  ok("Insurance Report is in the Simple menu", await p.evaluate(() => !document.querySelector("#menu [data-act=openReport]").hidden));
  // 7. small display fixes
  ok("50 States quarter shows its state in the name", await p.evaluate(() => labelOf({ ...blankCoin(), typeId: "state-quarter", typeName: "50 States Quarter", year: 1999, mint: "D", variety: "Delaware", label: "1999-D 50 States Quarter 25C" }) === "1999-D Delaware 50 States Quarter 25C"));
  ok("a 1955 wheat cent form drops the 1943/1922 note", await p.evaluate(() => { const t = TYPE_BY_ID["lincoln-wheat"]; return typeNoteFor(t, 1955) === "" && /1943/.test(typeNoteFor(t, 1943)) && !/1922/.test(typeNoteFor(t, 1943)) && typeNoteFor(t, "") === t.note; }));
  await p.evaluate(() => { allCoins().forEach((c) => remove("c_" + c.id)); closeSheet(); }); await p.click("#fab"); await p.waitForTimeout(200);
  await p.fill("#typeSearch", "1964 franklin"); await p.waitForTimeout(300);
  const fl = await p.evaluate(() => document.querySelector("#typeList").innerText);
  ok("'1964 franklin' says the year is the problem", /Franklin Half Dollar was only made 1948.1963, so 1964 doesn't fit/.test(fl) && !/didn't recognize/.test(fl));
  await p.fill("#typeSearch", "1955 franklin"); await p.waitForTimeout(300);
  ok("'1955 franklin' still works normally", !/doesn't fit/.test(await p.evaluate(() => document.querySelector("#typeList").innerText)));
  // valueGrade: Use remembers the grade; changing the grade through the edit form keeps the old one and shows the warning; backup keeps it
  const vg = await p.evaluate(async () => {
    allCoins().forEach((c) => remove("c_" + c.id)); saveSettings({ valueSources: [{ id: "numista", name: "Numista" }] }, true);
    saveCoin({ ...blankCoin(), id: "vg1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", status: "owned", value: "55", valueFrom: "s:numista", valueGrade: "VF-20" });
    const same = vcGradeChanged(getCoin("vg1"));
    openCoinForm("vg1"); await new Promise((r) => setTimeout(r, 300));
    draft.grade = "XF-40"; saveDraft(); await new Promise((r) => setTimeout(r, 300));
    const c = getCoin("vg1");
    go("coin-vg1"); await new Promise((r) => setTimeout(r, 400));
    const html = document.body.innerText;
    saveCoin({ ...blankCoin(), id: "vg2", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "XF-40", status: "owned", value: "55", valueFrom: "s:numista" });
    return { same, grade: c.grade, kept: c.valueGrade, warns: /Grade changed from VF-20/.test(html), oldNever: vcGradeChanged(getCoin("vg2")) };
  });
  ok("same grade: no warning", vg.same === false);
  ok("edit keeps valueGrade and the coin page warns", vg.grade === "XF-40" && vg.kept === "VF-20" && vg.warns);
  ok("older coins (no valueGrade) never warn", vg.oldNever === false);
  const bk = await p.evaluate(async () => {
    const tot = () => allCoins().filter((c) => c.status === "owned").reduce((s, c) => s + (bestEach(c) || 0) * qtyOf(c), 0);
    const before = tot(), n = allCoins().length; const c = getCoin("vg1"); const { valueGrade, ...old } = c; put("c_vg1", old); const without = tot(); put("c_vg1", c);
    const b = await buildBackup(() => {}); const d = b.docs.find((x) => x.id === "c_vg1");
    return { same: Math.abs(before - without) < 0.005, kept: d && d.data.valueGrade === "VF-20", counts: b.counts.coins === allCoins().filter((x) => x.status !== "deleted").length && n > 0 };
  });
  ok("4-box: totals the same with or without valueGrade", bk.same);
  ok("4-box: a backup keeps valueGrade and the coin count matches", bk.kept && bk.counts);
  ok("demo says saving works in the real app (reports)", await p.evaluate(() => { const m = store.mode; store.mode = "demo"; const d = downloadsApi; downloadsApi = null; let said = ""; const tt = toast; toast = (x) => { said = x; }; return saveRepFile("x.csv", "a").then(() => { toast = tt; downloadsApi = d; store.mode = m; return said === "Saving files isn't available in the demo. It works in the real app."; }); }));
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
