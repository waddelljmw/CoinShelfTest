// R13z-D (v0.170.0): "See them" on Home's two count lines lists exactly the coins counted.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const add = (id, x) => put("c_" + id, { kind: "coin", id, status: "owned", createdAt: 1, typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", year: "1921", mint: "", grade: "", gradeMode: "raw", qty: 1, metal: "Silver", oz: 0.77344, ...x });
    put("settings", { ...settings(), spot: { ...(settings().spot || {}), silver: 30 }, silver: 30 });
    add("low", { value: 2 }); add("low2", { value: 3, year: "1922" }); add("high", { value: 500 });
    add("none", { year: "1893" }); add("hidden", { value: 1, biz: true });
    add("bar", { item: "bullion", typeId: "", typeName: "Silver bar", denom: "", year: "", value: 1, oz: 10 });
    render();
  });
  await p.waitForTimeout(200);
  // The test price list may value some dates, so read the counts off the screen.
  const shown = async (re) => { const m = (await p.textContent("main")).match(re); return m ? +m[1] : 0; };
  const rows = () => p.evaluate(() => listState._shown.length);
  const dirty = () => p.evaluate(() => Object.assign(listState, { q: "zzz", family: "Lincoln cent", metal: "Copper", cert: "cert", stage: "forsale", status: "sold", f: { fav: "1" } }));
  for (const [key, re, chip] of [["melt", /Melt is used for (\d+) coin/, "Melt is higher"], ["novalue", /(\d+) coins? without a value/, "No value set"]]) {
    await p.evaluate(() => go("home")); await p.waitForTimeout(200);
    const n = await shown(re);
    await dirty();
    await p.click(`[data-act=seeList][data-v=${key}]`); await p.waitForTimeout(300);
    ok(`${chip}: ${n} counted, ${await rows()} listed`, n > 0 && (await rows()) === n);
    ok(`${chip}: chip shown`, (await p.textContent("main")).includes(chip + " ✕"));
    await p.click(".list [data-go^=coin-] >> nth=0"); await p.waitForTimeout(200);
    await p.goBack(); await p.waitForTimeout(300);
    ok(`${chip}: Back from a coin keeps the list`, (await rows()) === n);
    await p.click("[data-act=fltDrop][data-k=see]"); await p.waitForTimeout(200);
    ok(`${chip}: ✕ removes the filter`, !(await p.evaluate(() => listState.f.see)));
  }
  await p.evaluate(() => go("home")); await p.waitForTimeout(200);
  const n = await shown(/Melt is used for (\d+) coin/);
  await p.evaluate(() => openSheet(`<div>${lowTotalNote(true)}</div>`));
  await p.click("#sheet [data-act=seeList]"); await p.waitForTimeout(300);
  ok("from the report pop-up: pop-up closes, same count", (await p.$eval("#sheet", (e) => e.hidden)) && (await rows()) === n);
  ok("no page errors " + errors.join("|"), !errors.length);
  await b.close();
})();
