// R13f-b: 1976-S silver follows the book's "Silver Clad" variety (R13-9); an inherited coin keeps a second price in its notes (R13-26).
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "ok   " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);

  // bicentSync on drafts
  const r = await p.evaluate(() => {
    const t = TYPE_BY_ID["washington-clad"];
    const mk = (o) => ({ typeId: t.id, metal: t.metal, oz: "", year: 1976, mint: "S", qty: 1, ...o });
    const a = mk({ _isNew: true }); bicentSync(a);
    const pf = mk({ _isNew: true, _proof: true }); bicentSync(pf);
    const back = mk({ _isNew: true }); bicentSync(back); back.grade = "PR-65"; bicentSync(back);
    const old = mk({}); bicentSync(old);
    const d = mk({ _isNew: true }); bicentSync(d); d.mint = "D"; bicentSync(d);
    const half = { typeId: "kennedy-clad", metal: "Clad", oz: "", year: 1976, mint: "S", qty: 1, variety: "Silver Clad" }; bicentSync(half);
    const pfAg = mk({ grade: "PR-67", variety: "Silver Clad" }); bicentSync(pfAg);
    return { a, pf, back, old, d, half, pfAg };
  });
  ok("new 1976-S quarter: Silver Clad, silver, 0.07395 oz", r.a.variety === "Silver Clad" && r.a.metal === "Silver" && r.a.oz === 0.07395);
  ok("new 1976-S proof: no variety picked for him, stays clad", !r.pf.variety && r.pf.metal === "Clad");
  ok("turns out a proof: the filled-in variety is taken back", !r.back.variety && r.back.metal === "Clad");
  ok("saved coin: never changed by itself", !r.old.variety && r.old.metal === "Clad");
  ok("mint changed to D: back to clad", !r.d.variety && r.d.metal === "Clad" && r.d.oz === "");
  ok("1976-S half with Silver Clad: 0.14792 oz silver", r.half.metal === "Silver" && r.half.oz === 0.14792);
  ok("silver proof picked: silver", r.pfAg.metal === "Silver");

  // Needs Attention asks on saved coins, and the answer clears it
  await p.evaluate(() => {
    const mk = (id, o) => put("c_" + id, { ...blankCoin(), kind: "coin", id, typeId: "washington-clad", typeName: "Washington Quarter", metal: "Clad", oz: "", year: 1976, mint: "S", grade: "MS-63", source: "Gift", qty: 1, status: "owned", ...o });
    mk("q1", {}); mk("q2", { grade: "PR-65", variety: "Copper-Nickel Clad" }); mk("q3", { variety: "Silver Clad", metal: "Silver", oz: 0.07395 });
    mk("q4", { year: 1977, mint: "D" }); mk("q5", { item: "roll" });
  });
  const need = await p.evaluate(() => ["q1", "q2", "q3", "q4", "q5"].map((id) => needsOf(getCoin(id)).includes("silver?")));
  ok("asks only the unanswered 1976-S coin", JSON.stringify(need) === JSON.stringify([true, false, false, false, false]));
  ok("plain words on the coin", /Pick clad or 40% silver/.test(await p.evaluate(() => needsText(getCoin("q1")))));
  await p.evaluate(() => saveSettings({ spot: { ...(settings().spot || {}), silver: 30 } }, true));
  const melt0 = await p.evaluate(() => meltEach(getCoin("q1")));
  await p.evaluate(() => { const c = { ...getCoin("q1"), variety: "Silver Clad" }; applyYearMetal(c); return saveCoin(c); });
  const q1 = await p.evaluate(() => getCoin("q1"));
  ok("answer Silver: saved as silver with its weight", q1.metal === "Silver" && q1.oz === 0.07395 && !(await p.evaluate(() => needsOf(getCoin("q1")).includes("silver?"))));
  ok("melt counts once silver", !melt0 && Math.abs((await p.evaluate(() => meltEach(getCoin("q1")))) - 0.07395 * 30) < 0.01);

  // R13-26: a second, different price on an inherited coin goes to the earlier owner's notes
  await p.evaluate(() => {
    put("c_i1", { ...blankCoin(), kind: "coin", id: "i1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1880, grade: "VF-20", qty: 1, status: "owned", source: "Inherited", prior: { paid: "15", date: "1970" } });
  });
  await p.evaluate(() => saveCoin({ ...getCoin("i1"), paid: "20" }));
  const i1 = await p.evaluate(() => getCoin("i1"));
  ok("first price kept", i1.prior.paid === "15" && !i1.paid);
  ok("second price kept in notes", /Also entered: paid \$20\.00/.test(i1.prior.notes || ""));
  await p.evaluate(() => saveCoin({ ...getCoin("i1"), paid: "20" }));
  ok("same again: no repeat line", ((await p.evaluate(() => getCoin("i1").prior.notes)).match(/Also entered/g) || []).length === 1);
  await p.evaluate(() => saveCoin({ ...getCoin("i1"), paid: "15" }));
  ok("same as the first price: nothing added", ((await p.evaluate(() => getCoin("i1").prior.notes)).match(/Also entered/g) || []).length === 1);

  ok("no page errors", !errors.length); if (errors.length) console.log(errors);
  await b.close();
})();
