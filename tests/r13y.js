// R13y: search tells the whole story: Upgrade wanted, Need and want-list lines, proofs, type set spots.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 700 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  await p.evaluate(async () => {
    const al = (id, name, typeId, extra, proofs) => put("a_" + id, { kind: "album", id, brand: "Whitman", number: "", name, typeId, typeIds: [typeId], layout: "dates", start: 1878, end: 1885, removed: [], slots: buildSlots(typeId, 1878, 1885), createdAt: 1, ...extra });
    al("a", "Morgan one", "morgan-dollar", { aimFor: "AU-50" });
    al("b", "Morgan two", "morgan-dollar");
    al("c", "Morgan three", "morgan-dollar");
    al("d", "Morgan four", "morgan-dollar");
    put("a_pf", { kind: "album", id: "pf", brand: "Whitman", number: "", name: "Kennedy proofs", typeId: "kennedy-clad", typeIds: ["kennedy-clad"], layout: "dates", start: 1990, end: 1992, removed: [], slots: buildAlbumSlots(["kennedy-clad"], "dates", 1990, 1992, "s"), createdAt: 1 });
    const set = (id, name, types) => put("a_" + id, { kind: "album", id, brand: "Other", number: "", name, typeIds: types, typeId: types[0], layout: "set", removed: [], slots: buildAlbumSlots(types, "set"), createdAt: 1 });
    set("s1", "Silver set", ["walking-liberty-half", "morgan-dollar", "mercury-dime", "peace-dollar", "franklin-half"].filter((t) => TYPE_BY_ID[t]));
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", grade: "VF-20" };
    await saveCoin({ ...base, id: "inA", year: 1881, mint: "S", albumId: "a" });
    await saveCoin({ ...base, id: "loose", year: 1881, mint: "S", upgrade: true });
    await saveCoin({ ...base, id: "inh", year: 1881, mint: "S", source: "Inherited", upgrade: true });
    for (const w of wants()) remove("w_" + w.id);
    saveWant({ ...newWant({ typeId: "morgan-dollar", year: 1881, mint: "S", albumId: "c", grade: "MS-63", maxPrice: 90 }), priority: true });
    saveWant(newWant({ typeId: "morgan-dollar", year: 1881, mint: "S", maxPrice: 55, grade: "MS-60" }));
    saveWant(newWant({ typeId: "morgan-dollar", year: 1881, mint: "S", listId: "other" }));
  });
  const search = async (q) => { await p.evaluate((q) => { listState.q = q; go("coins"); render(); window.scrollTo(0, 0); }, q); await p.waitForTimeout(250); };
  const top = () => p.$$eval("#view .coin-block:has(.rowline) .want-line", (x) => x.map((e) => e.textContent));
  await search("1881 S Morgan");
  const t = await top();
  const up = t.filter((x) => x.startsWith("★ Upgrade wanted")), need = t.filter((x) => x.startsWith("★ Need")), list = t.filter((x) => x.startsWith("★ On your want list"));
  ok("upgrade: album below aim and the loose ticked coin " + JSON.stringify(up), up.length === 2 && up.some((x) => /Morgan one · AU-50 or better$/.test(x)) && up.some((x) => /loose coin/.test(x)));
  ok("need: starred first, two lines then +1 more " + JSON.stringify(need), need.length === 2 && /^★ Need · Priority · .*Morgan three · MS-63 or better · most I'd pay \$90\.00$/.test(need[0]) && / · \+1 more$/.test(need[1]));
  ok("need lines borrow nothing from the want list " + JSON.stringify(need), !need.some((x) => /\$55|MS-60/.test(x)));
  ok("one want list line, the priced one " + JSON.stringify(list), list.length === 1 && list[0] === "★ On your want list · MS-60 or better · most I'd pay $55.00 · +1 more");
  const box = await p.evaluate(() => { const w = [...document.querySelectorAll("#view .coin-block:has(.rowline) .want-line")]; return w[w.length - 1].getBoundingClientRect().bottom - w[0].getBoundingClientRect().top; }); // the reasons' own height (the catalog rows now sit under the owned list, so where they start on the page varies)
  ok("all three reasons stay compact, " + Math.round(box) + "px tall", box < 300);
  await p.screenshot({ path: "/tmp/r13y.png" });
  const under = await p.evaluate(() => ["inA", "loose", "inh"].map((id) => [...new DOMParser().parseFromString(coinWantLine(getCoin(id)), "text/html").querySelectorAll(".want-line")].map((e) => e.textContent)));
  ok("under coins: only their own, inherited nothing " + JSON.stringify(under), under[0][0].startsWith("★ Upgrade wanted") && under[0].length === 1 && under[1].length === 1 && under[1][0] === "★ Upgrade wanted" && !under[2].length);
  await p.click('#view [data-act="lookupOpen"]'); await p.waitForTimeout(250);
  const pop = await p.$$eval(".sheet .want-line", (x) => x.map((e) => e.textContent));
  ok("pop-up shows the same lines " + JSON.stringify(pop), pop.join("/") === t.join("/") && !/Already on your want list/.test(await p.textContent(".sheet")));
  await p.screenshot({ path: "/tmp/r13y-pop.png" });
  await p.evaluate(() => closeSheet());
  // proof-only year with no business row
  await search("1990 S kennedy");
  const pf = await p.$$eval("#view .coin-block:has(.rowline)", (x) => x.map((e) => e.textContent));
  ok("proof-only spot gets a row marked Proof " + JSON.stringify(pf), pf.some((x) => /1990-S .*Proof.*★ Need · Proof · .*Kennedy proofs/.test(x)));
  await p.click('#view [data-act="lookupOpen"][data-pf]'); await p.waitForTimeout(250);
  ok("proof pop-up says Need · Proof", /★ Need · Proof/.test(await p.textContent(".sheet")));
  await p.click(".sheet [data-act=lookupWant]"); await p.waitForTimeout(200);
  ok("want added from it is a proof want", await p.evaluate(() => wants().some((w) => w.year === 1990 && w.pf)));
  // type set section
  const sets = async (q) => { await search(q); return p.$$eval(".type-set-needs .want-line", (x) => x.map((e) => e.textContent)); };
  const m = await sets("morgan");
  ok("type set line " + JSON.stringify(m), m.length === 1 && /^★ Type set needs a Morgan Dollar \(any year\) · .*Silver set ›$/.test(m[0]));
  ok("year it was made is fine", (await sets("1881 morgan")).length === 1 && (await sets("1881 S morgan")).length === 1);
  ok("year it was not made, or an extra word: nothing", (await sets("1960 morgan")).length === 0 && (await sets("morgan zebra")).length === 0);
  const many = await sets("1921");
  ok("max three then +N more " + JSON.stringify(many), many.length === 4 && /^\+\d+ more$/.test(many[3]));
  ok("no year lists no empty dated spots", await p.evaluate(() => !/★ Need ·/.test(document.querySelector("#view").textContent)));
  await p.evaluate(async () => { await saveCoin({ ...blankCoin(), id: "ms", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", year: 1890, albumId: "s1" }); });
  ok("filled type set spot says nothing", (await sets("morgan")).length === 0);
  await p.evaluate(async () => { await saveCoin({ ...getCoin("loose"), albumId: "", upgrade: true, year: 1895 }); });
  ok("no page errors " + errors.join(" | "), !errors.length);
  await b.close();
})();
