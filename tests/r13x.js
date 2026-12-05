// R13x: search says Need / Upgrade wanted, the same as What I need.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  await p.evaluate(async () => {
    const al = (id, name, typeId, start, end, extra) => put("a_" + id, { kind: "album", id, brand: "Whitman", number: "", name, typeId, typeIds: [typeId], layout: "dates", start, end, removed: [], slots: buildSlots(typeId, start, end), createdAt: 1, ...extra });
    al("w", "Wheat album", "lincoln-wheat", 1909, 1915);
    al("m", "Morgan one", "morgan-dollar", 1878, 1885, { aimFor: "AU-50" });
    al("n", "Morgan two", "morgan-dollar", 1878, 1885);
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", grade: "VF-20" };
    await saveCoin({ ...base, id: "tick", year: 1881, mint: "S", albumId: "n", upgrade: true });
    await saveCoin({ ...base, id: "low", year: 1879, mint: "S", albumId: "m" });
    await saveCoin({ ...base, id: "inh", year: 1880, mint: "S", albumId: "m", source: "Inherited", upgrade: true });
    for (const w of wants()) remove("w_" + w.id); // ticked with no saved want
  });
  const search = async (q) => { await p.evaluate((q) => { listState.q = q; go("coins"); render(); }, q); await p.waitForTimeout(200); return p.$$eval(".want-line", (x) => x.map((e) => e.textContent)); };
  const t = await search("1881 S Morgan");
  ok("ticked coin with no want says Upgrade, plus Need for the other album " + JSON.stringify(t), t.some((x) => /^★ Upgrade wanted · .*Morgan two$/.test(x)));
  const low = await search("1879 S Morgan");
  ok("coin below the aim says Upgrade " + JSON.stringify(low), low.some((x) => /^★ Upgrade wanted · .*Morgan one · AU-50 or better/.test(x)));
  const two = await search("1883 CC Morgan");
  ok("empty in two albums: one Need line each " + JSON.stringify(two), two.length === 2 && two.every((x) => /^★ Need · /.test(x)));
  const inh = await p.evaluate(() => coinWantLine(getCoin("inh")));
  ok("inherited coin never", inh === "");
  // Every dated gap and upgrade on What I need in the wheat album gets a line when its date is searched.
  const rows = await p.evaluate(() => albumNeedRows(getAlbum("w")).map((r) => [r.s.y, r.s.m && r.s.m !== "P" ? r.s.m : "", r.s.v || ""].join(" ").trim()));
  const missed = [];
  for (const r of rows) if (!(await search(r + " wheat")).some((x) => x.startsWith("★ Need"))) missed.push(r);
  ok("all " + rows.length + " wheat gaps get a Need line; missed " + JSON.stringify(missed), rows.length > 5 && !missed.length);
  ok("no page errors " + errors.join(" | "), !errors.length);
  await b.close();
})();
