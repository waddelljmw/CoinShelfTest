// S2a (v0.171.1, DATA_VERSION 3, his OK 12-06): Fill spots copies the spot's variety; a Silver Clad spreadsheet row comes in
// as 40% silver; a picked Silver Clad is silver at any quantity; old coins convert on read (4-box boxes 2-4 checked here).
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const out = {};
    saveSettings({ spot: { ...(settings().spot || {}), silver: 30, gold: 2000 } }, true);
    // 1. Fill spots
    const ak = { kind: "album", id: "ak", name: "Kennedy", typeId: "kennedy-clad", typeIds: ["kennedy-clad"], slots: [] };
    const fk = fillCoin(ak, { id: "s76", y: 1976, m: "S", v: "Silver Clad" }, "MS-65", "", "", "", 1);
    out.fill76 = [fk.variety, fk.metal, fk.oz];
    const al = { kind: "album", id: "al", name: "Lincoln", typeId: "lincoln-wheat", typeIds: ["lincoln-wheat"], slots: [] };
    out.fillVdb = fillCoin(al, { id: "s09", y: 1909, m: "S", v: "VDB" }, "VF-20", "", "", "", 1).variety;
    out.fillPlain = fillCoin(al, { id: "s10", y: 1910, m: "S" }, "VF-20", "", "", "", 1).variety || "";
    // 2. Spreadsheet row
    const row = { typeName: "Kennedy Half Dollar", year: "1976", mint: "S", grade: "MS-63", variety: "Silver Clad" };
    const ic = rowToCoin((k) => row[k]).coin;
    out.row = [ic.variety, ic.metal];
    // 3. Any quantity
    const q = { kind: "coin", typeId: "kennedy-clad", year: 1976, mint: "S", qty: 3, metal: "Clad", oz: "", variety: "Silver Clad" }; bicentSync(q);
    out.qty = [q.metal, q.oz];
    const q2 = { kind: "coin", typeId: "kennedy-clad", year: 1976, mint: "S", qty: 3, metal: "Clad", oz: "", variety: "" }; bicentSync(q2);
    out.qtyPlain = q2.metal;
    // 4. Convert on read
    const base = { ...blankCoin(), kind: "coin", status: "owned", qty: 1, createdAt: 1 };
    put("a_al2", { kind: "album", id: "al2", name: "Lincoln 2", typeId: "lincoln-wheat", typeIds: ["lincoln-wheat"], layout: "dates", start: 1909, end: 1910,
      slots: [{ id: "v1", y: 1909, m: "S", v: "VDB" }, { id: "p1", y: 1909, m: "S" }, { id: "o1", y: 1910, m: "S", v: "VDB" }] }, true);
    put("c_k1", { ...base, id: "k1", typeId: "kennedy-clad", typeName: "Kennedy Half Dollar", year: 1976, mint: "S", metal: "Clad", oz: "", variety: "Silver Clad", grade: "MS-63" }, true);
    put("c_k2", { ...base, id: "k2", typeId: "kennedy-clad", typeName: "Kennedy Half Dollar", year: 1976, mint: "S", metal: "Silver", oz: "0.2", variety: "Silver Clad", grade: "MS-63" }, true); // weight he typed: kept
    put("c_k3", { ...base, id: "k3", typeId: "kennedy-clad", typeName: "Kennedy Half Dollar", year: 1976, mint: "D", metal: "Clad", oz: "", variety: "", grade: "MS-63" }, true);
    put("c_l1", { ...base, id: "l1", typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", year: 1909, mint: "S", albumId: "al2", slotId: "v1", grade: "VF-20" }, true);
    put("c_l2", { ...base, id: "l2", typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", year: 1909, mint: "S", albumId: "al2", slotId: "p1", grade: "VF-20" }, true);
    put("c_l3", { ...base, id: "l3", typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", year: 1910, mint: "S", albumId: "al2", slotId: "o1", grade: "VF-20", otherInSpot: true }, true);
    const before = { n: allCoins().length, melt: sum(ownedCoins(), (c) => meltEach(c) * (num(c.qty) || 1)) };
    out.changed = convertVarietyAll(true);
    out.again = convertVarietyAll(true);
    const g = (id) => getCoin(id);
    out.k1 = [g("k1").metal, g("k1").oz]; out.k2 = g("k2").oz; out.k3 = [g("k3").metal, g("k3").variety || ""];
    out.l1 = g("l1").variety; out.l2 = g("l2").variety || ""; out.l3 = g("l3").variety || "";
    out.after = { n: allCoins().length, melt: sum(ownedCoins(), (c) => meltEach(c) * (num(c.qty) || 1)) };
    out.before = before;
    out.k1melt = meltEach(g("k1"));
    out.ask = bicentAsk(g("k1"));
    out.dv = DATA_VERSION;
    return out;
  });
  ok("Fill spots on the 1976-S Silver Clad spot saves 40% silver " + JSON.stringify(r.fill76), r.fill76[0] === "Silver Clad" && r.fill76[1] === "Silver" && Number(r.fill76[2]) > 0.14);
  ok("Fill spots on a VDB spot keeps VDB; a plain spot stays plain", r.fillVdb === "VDB" && r.fillPlain === "");
  ok("spreadsheet row marked Silver Clad comes in as silver " + JSON.stringify(r.row), r.row[0] === "Silver Clad" && r.row[1] === "Silver");
  ok("picked Silver Clad is silver at quantity 3 " + JSON.stringify(r.qty), r.qty[0] === "Silver" && Number(r.qty[1]) > 0.14);
  ok("quantity 3 with nothing picked stays clad (no guess)", r.qtyPlain === "Clad");
  ok("convert: 2 coins changed, second run changes nothing", r.changed === 2 && r.again === 0);
  ok("convert: Silver Clad coin saved as clad is now silver, melt > 0", r.k1[0] === "Silver" && Number(r.k1[1]) > 0.14 && r.k1melt > 0 && !r.ask);
  ok("convert: a weight he typed is kept", String(r.k2) === "0.2");
  ok("convert: 1976-D clad untouched", r.k3[0] === "Clad" && r.k3[1] === "");
  ok("convert: coin pinned to the VDB spot takes VDB; plain spot and 'something else' coin untouched", r.l1 === "VDB" && r.l2 === "" && r.l3 === "");
  ok("4-box (4): coin count same, melt only goes up by the silver coin", r.after.n === r.before.n && r.after.melt > r.before.melt);
  ok("4-box (2): data version is 3", r.dv === 3);
  // 4-box (1): backup and restore keep the converted coins
  const bk = await p.evaluate(async () => JSON.parse(JSON.stringify(await buildBackup())));
  ok("backup has dataVersion 3 and the converted coin", !!bk && bk.dataVersion === 3 && bk.docs.some((d) => d.id === "c_k1" && d.data.metal === "Silver"));
  ok("no page errors " + errors.join(" | "), errors.length === 0);
  await b.close();
})();
