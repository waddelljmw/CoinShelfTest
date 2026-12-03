// Step F9: early coins' silver/gold/copper weight follows the year picked (ozByYear); mixed years stay blank; a typed weight is kept.
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  const yearOz = async (type, year) => {
    await p.evaluate((t) => { closeSheet(); openCoinForm(null); pickType(t); }, type); await p.waitForTimeout(100);
    await p.fill("#coinForm [data-f=year]", String(year)); await p.dispatchEvent("#coinForm [data-f=year]", "change"); await p.waitForTimeout(100);
    return p.evaluate(() => [String(draft.oz), (document.querySelector("#coinForm [data-f=oz]") || {}).value]);
  };
  let r = await yearOz("seated-half", 1860); ok("1860 Seated half: 0.35996 oz in draft and form (" + r + ")", r[0] === "0.35996" && r[1] === "0.35996");
  r = await yearOz("seated-half", 1880); ok("1880 Seated half: 0.36169 oz", r[0] === "0.36169");
  r = await yearOz("seated-half", 1853); ok("1853 (two standards): left blank", r[0] === "");
  r = await yearOz("half-cent", 1800); ok("1800 half cent: 0.1749 oz copper", r[0] === "0.1749");
  r = await yearOz("early-2-5", 1838); ok("1838 $2.50: .900 fine (Act of 1837)", String(r[0]) === "0.12094");
  r = await yearOz("early-2-5", 1834); ok("1834 $2.50 (two standards): blank", r[0] === "");
  // a typed weight is never replaced
  await p.evaluate(() => { draft.oz = "0.5"; }); await p.fill("#coinForm [data-f=year]", "1806"); await p.dispatchEvent("#coinForm [data-f=year]", "change"); await p.waitForTimeout(100);
  ok("typed weight kept when the year changes", await p.evaluate(() => String(draft.oz) === "0.5"));
  ok("fixed weights: two-cent and early $10", await p.evaluate(() => TYPE_BY_ID["two-cent"].oz === 0.18998 && TYPE_BY_ID["early-10"].oz === 0.51577));
  ok("saved coins untouched (no weight added on read)", await p.evaluate(() => { saveCoin({ ...blankCoin(), id: "old1", typeId: "seated-half", typeName: "Seated Liberty Half Dollar", year: 1860, metal: "Silver", oz: "" }); return getCoin("old1").oz === "" && meltEach(getCoin("old1")) == null; }));
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
