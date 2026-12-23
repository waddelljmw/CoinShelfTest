// R13z-B (v0.168.0): search variety rows and named designs.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const rows = (q) => searchRows(q).filter((x) => !x.pf);
    ensureDefaultList();
    const w = newWant({ listId: DEFAULT_LIST_ID, typeId: "state-quarter", year: 2004, mint: "", variety: "Texas", maxPrice: 3 });
    saveWant({ ...w, priority: true });
    saveWant(newWant({ listId: DEFAULT_LIST_ID, typeId: "state-quarter", year: 2004, mint: "", variety: "Florida" }));
    return {
      morgan: rows("1878 morgan").filter((x) => !x.mint).map((x) => x.v), add: lookupMatches("1878 morgan").filter((x) => !x.mint).length,
      quarter: rows("2004 quarter"), texas: rows("2004 texas quarter"), vdb: rows("1909 vdb").map((x) => x.v),
      line: lookupWantLine({ typeId: "state-quarter", year: 2004, mint: "", many: true, variety: "" }, undefined),
      six: new Set(rows("1913").map((x) => x.typeId + x.mint)).size,
    };
  });
  ok("1878 Morgan: a row per variety", r.morgan.length === 3 && r.morgan.includes("7 Tail Feathers"));
  ok("Add coin screen rows unchanged", r.add === 1);
  ok("2004 quarter: one row per mint", r.quarter.length === 2 && r.quarter.every((x) => x.many));
  ok("typing a design shows just it", r.texas.length === 2 && r.texas.every((x) => x.v === "Texas"));
  ok("VDB search unchanged", r.vdb.length >= 1 && r.vdb.every((v) => v === "VDB"));
  ok("every design named, price and Priority beside it", /Texas \(most I(?:'|&#39;)d pay \$3(\.00)?, Priority\)/.test(r.line) && r.line.includes("Florida") && !r.line.includes("more"));
  ok("6-row limit counts dates and mints", r.six <= 6);
  await p.evaluate(() => { listState.q = "2004 quarter"; go("coins"); }); await p.waitForTimeout(300);
  await p.click("[data-act=lookupOpen] >> nth=0");
  await p.selectOption("#lookupDesign", "Iowa"); await p.click("[data-act=lookupWant]"); await p.waitForTimeout(200);
  ok("design drop-down adds that design", await p.evaluate(() => wants().some((w) => w.variety === "Iowa")));
  await p.click("[data-act=lookupOpen] >> nth=0"); await p.click("[data-act=lookupAdd]"); await p.waitForTimeout(200);
  ok("Add this coin leaves the design for him", await p.evaluate(() => !draft.variety));
  const w = await p.evaluate(() => {
    const add = (id, variety) => put("c_" + id, { kind: "coin", id, status: "owned", createdAt: 1, typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", year: "1878", mint: "", grade: "VF-20", gradeMode: "raw", qty: 1, variety });
    add("a", ""); add("b", "8 Tail Feathers"); add("c", "7 Over 8 Tail Feathers"); add("d", "7 Over 8 Tail Feathers");
    const d = document.createElement("div");
    d.innerHTML = coinCardHtml({ typeId: "morgan-dollar", year: 1878, mint: "", variety: "7 Tail Feathers", grade: "VF-20" }, { lookup: true, info: true });
    return { text: d.textContent, one: d.querySelectorAll(".own-kind[data-go]").length, many: d.querySelectorAll("[data-act=ownKind]").length, tips: d.querySelectorAll("[data-w=tailfeathers]").length, label: lookupLabel({ typeId: "morgan-dollar", year: 1878, mint: "", unset: true }) };
  });
  ok("one line per kind owned", !w.text.includes("You own an 1878 Morgan Dollar") && w.text.includes("You own an 1878 8 Tail Feathers Morgan Dollar") && w.text.includes("You own 2: 1878 7 Over 8 Tail Feathers Morgan Dollar") && !w.text.includes("Not this kind"));
  ok("one coin opens it, two list them", w.one === 1 && w.many === 1);
  ok("no tail feather tip", w.tips === 0);
  ok("no 'Variety not set' label", w.label === "1878 Morgan Dollar $1");
  const u = await p.evaluate(() => {
    const m = { typeId: "morgan-dollar", year: 1878, mint: "" };
    const owned = (v) => ownedForLookup({ ...m, v }).map((c) => c.id).sort().join();
    put("c_e", { ...getCoin("a"), id: "e", variety: "7 Tail Feathers" });
    put("c_f", { ...getCoin("a"), id: "f", albumId: "x", spotVariety: "8 Tail Feathers" });
    const rows = searchRows("1878 morgan").filter((r) => !r.mint);
    return { plain: owned("7 Tail Feathers"), eight: owned("8 Tail Feathers"), rows: rows.map((r) => lookupLabel(r)) };
  });
  ok("blank and 7 tail feathers are the plain 1878", u.plain === "a,e");
  ok("a blank coin in an 8 spot counts as 8", u.eight === "b,f");
  ok("plain row first, no 7 tail feathers name, no extra row", u.rows.length === 3 && u.rows[0] === "1878 Morgan Dollar $1");
  await p.evaluate(() => { closeSheet(); remove("c_e"); remove("c_f"); listState.q = "1878 morgan"; go("coins"); }); await p.waitForTimeout(300);
  await p.click("[data-act=lookupOpen] >> nth=0"); await p.click("[data-act=lookupUpgrade]"); await p.waitForTimeout(200);
  ok("one loose coin is marked for upgrade", await p.evaluate(() => getCoin("a").upgrade === true));
  await p.click("[data-act=lookupOpen] >> nth=0"); await p.waitForTimeout(200);
  ok("then it says already marked", (await p.$("[data-act=lookupUpgrade]")) === null && /Already marked for upgrade/.test(await p.textContent("body")));
  await p.evaluate(() => { closeSheet(); saveCoin({ ...getCoin("a"), upgrade: false }); saveCoin({ ...getCoin("a"), id: "g", inherited: true, source: "Inherited" }); remove("c_a"); });
  await p.click("[data-act=lookupOpen] >> nth=0"); await p.waitForTimeout(200);
  ok("no upgrade button for an inherited coin", (await p.$("[data-act=lookupUpgrade]")) === null);
  ok("no page errors", errors.length === 0);
  await b.close();
})();
