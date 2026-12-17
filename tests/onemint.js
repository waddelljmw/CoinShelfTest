// 12-17: a new coin of a type/year with only one mint starts with that mint filled in (1993 silver half = W).
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({
    h93: onlyMintFor("commem-half-silver", 1993), h82: onlyMintFor("commem-half-silver", 1982), h90: onlyMintFor("commem-half-silver", 1990),
    spouse: onlyMintFor("first-spouse", 2010), morgan: onlyMintFor("morgan-dollar", 1881), wheat: onlyMintFor("lincoln-wheat", 1915),
  }));
  ok("1993 half = W, 1982 half = D, other year none", r.h93 === "W" && r.h82 === "D" && r.h90 === "");
  ok("First Spouse = W; multi-mint series stay blank", r.spouse === "W" && r.morgan === "" && r.wheat === "");
  await p.click("#fab"); await p.fill("#typeSearch", "bill of rights"); await p.waitForTimeout(200);
  await p.click("#typeList button[data-act=pickType] >> nth=0"); await p.waitForTimeout(200);
  await p.fill("[data-f=year]", "1993"); await p.waitForTimeout(300);
  ok("typing 1993 fills mint W in the form", await p.evaluate(() => draft.mint === "W" && document.querySelector("select[data-f=mint]").value === "W"));
  await p.fill("[data-f=year]", "1982"); await p.waitForTimeout(300);
  ok("changing the year to 1982 moves it to D", await p.evaluate(() => draft.mint === "D"));
  await p.fill("[data-f=year]", "1993"); await p.waitForTimeout(300);
  await p.selectOption("select[data-f=mint]", "S"); await p.waitForTimeout(200);
  await p.fill("[data-f=year]", "1982"); await p.waitForTimeout(300);
  ok("a mint the user picked is kept when the year changes", await p.evaluate(() => draft.mint === "S"));
  await p.selectOption("select[data-f=mint]", "-"); await p.waitForTimeout(200);
  await p.fill("[data-f=year]", "1993"); await p.waitForTimeout(300);
  ok("No mint mark picked on purpose stays blank", await p.evaluate(() => draft.mint === "" && draft.mintOk === true));
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
