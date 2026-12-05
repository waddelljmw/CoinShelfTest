// R13u: want upgrades for all the picked album coins at once.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  await p.evaluate(async () => {
    put("a_al", { kind: "album", id: "al", brand: "Whitman", number: "", name: "Morgan album", typeId: "morgan-dollar", typeIds: ["morgan-dollar"], layout: "dates", start: 1878, end: 1885, removed: [], slots: buildSlots("morgan-dollar", 1878, 1885), createdAt: 1 });
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", albumId: "al" };
    await saveCoin({ ...base, id: "u1", year: 1879, mint: "S", grade: "VF-20" });
    await saveCoin({ ...base, id: "u2", year: 1880, mint: "S", grade: "AU-50" });
    await saveCoin({ ...base, id: "u3", year: 1881, mint: "S", grade: "MS-65" });
    await saveCoin({ ...base, id: "u4", year: 1882, mint: "S", grade: "VF-20", source: "Inherited" });
    go("album-al");
  });
  await p.waitForTimeout(300);
  await p.click("[data-act=selStart]"); await p.click("[data-act=selAll]"); await p.waitForTimeout(200);
  await p.click("[data-act=upOpen]"); await p.waitForTimeout(200);
  const t = await p.textContent("#sheet");
  ok("sheet counts the ones it can add, and says why not", /Add 3 upgrade wants/.test(t) && /inherited/.test(t));
  await p.selectOption("#upTarget", "AU-50");
  ok("one grade for all leaves out coins already that good", /Add 1 upgrade want(?!s)/.test(await p.textContent("#sheet")) && /already AU-50 or better/.test(await p.textContent("#sheet")));
  await p.selectOption("#upTarget", ""); await p.fill("#upMax", "40");
  await p.screenshot({ path: "/tmp/r13u-sheet.png" });
  await p.click("[data-act=upGo]"); await p.waitForTimeout(300);
  const r = await p.evaluate(() => ({ w: wants().map((w) => [w.year, w.grade, String(w.maxPrice), w.notes, w.albumId].join("|")).sort(), up: ["u1", "u2", "u3", "u4"].map((id) => !!getCoin(id).upgrade), n: allCoins().length }));
  ok("three upgrade wants, next grade up, tied to the album " + JSON.stringify(r.w), r.w.length === 3 && r.w[0] === "1879|" + await p.evaluate(() => upgradeGrade(getCoin("u1"))) + "|40|Upgrade|al");
  ok("coins marked, inherited left alone", r.up.join() === "true,true,true,false" && r.n === 4);
  ok("spots say upgrade wanted", /upgrade wanted/.test(await p.textContent("#view")));
  await p.screenshot({ path: "/tmp/r13u-album.png" });
  await p.click(".toast button"); await p.waitForTimeout(300);
  ok("Undo takes them all back", await p.evaluate(() => !wants().length && !["u1", "u2", "u3"].some((id) => getCoin(id).upgrade)));
  ok("no page errors " + errors.join(" | "), !errors.length);
  await b.close();
})();
