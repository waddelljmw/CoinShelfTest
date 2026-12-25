// Dec 25 review, items 8, 9, 11 and 12.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const ids = (q) => lookupMatches(q).map((x) => x.typeId + " " + x.year);
    return { golden: typeMatches("golden dollar").rest.map((t) => t.id), gw: typeMatches("george washington dollar").rest.map((t) => t.id), dd: ids("1955 double die"), plain: ids("1922 plain"), k: ids("64 kennedy"), cu: ids("1943 copper penny"), half: ids("50 cent") };
  });
  ok("golden dollar " + r.golden.length, r.golden.some((x) => /sacagawea|presidential/.test(x)));
  ok("george washington dollar finds the dollar " + r.gw, r.gw.some((x) => x === "presidential-dollar"));
  ok("1955 double die " + r.dd, r.dd.some((x) => x === "lincoln-wheat 1955"));
  ok("1922 plain " + r.plain, r.plain.some((x) => x === "lincoln-wheat 1922"));
  ok("64 kennedy " + r.k, r.k.some((x) => x === "kennedy-90 1964"));
  ok("1943 copper penny answers about the 1943 cent " + r.cu, r.cu.length && r.cu.every((x) => x === "lincoln-wheat 1943"));
  ok("50 cent is not read as 1950", !r.half.some((x) => / 1950/.test(x)));
  await p.evaluate(() => openCoinForm(null)); await p.fill("#typeSearch", "1943 copper penny"); await p.waitForTimeout(500);
  ok("and says most are steel", /steel/i.test(await p.textContent("#typeList")));
  await p.evaluate(() => closeSheet());
  await p.evaluate(() => openCoinForm(null)); await p.fill("#typeSearch", "64 kennedy"); await p.waitForTimeout(500);
  ok("64 kennedy works in Add coin", /1964/.test(await p.textContent("#typeList")) && !/No match/i.test(await p.textContent("#typeList")));
  await p.evaluate(() => closeSheet());
  ok("90 silver is not read as 1990", await p.evaluate(() => !lookupMatches("90 silver").some((x) => x.year === 1990)));
  await p.evaluate(() => { meltMetal = "silver"; go("melt"); }); await p.waitForTimeout(300);
  ok("Silver Eagle is in the Melt Table", /American Silver Eagle/.test(await p.textContent("#view")));
  const w = await p.evaluate(async () => {
    saveWant(newWant({ typeId: "morgan-dollar", year: 1881, mint: "S", listId: DEFAULT_LIST_ID }));
    askWantRemove({ typeId: "morgan-dollar", year: 1881, mint: "S", grade: "VF-20" });
    const before = wants().length;
    document.querySelector("#sheet [data-act=confirmOk]").click(); await new Promise((r) => setTimeout(r, 200));
    const gone = wants().length;
    document.querySelector("#toast button").click(); await new Promise((r) => setTimeout(r, 200));
    return [before, gone, wants().length];
  });
  ok("Remove from list has Undo " + w, w[0] === 1 && w[1] === 0 && w[2] === 1);
  ok("no page errors " + errors.join("; "), !errors.length);
  await b.close();
})();
