// Report 42 F1 (v0.130.1): never-made mint marks stay out of search and start unticked on spreadsheet import.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => ({
    cc: lookupMatches("1893 cc").map((x) => x.typeId),
    franklin: lookupMatches("1955-S franklin").length,
    bad: [["liberty-2-5", 1893, "CC"], ["franklin-half", 1955, "S"], ["indian-2-5", 1911, "S"]].filter((a) => !neverMade(...a)),
    real: [["franklin-half", 1953, "S"], ["franklin-half", 1955, ""], ["kennedy-40", 1968, "S"], ["jefferson-nickel", 1968, "S"], ["silver-eagle", 2010, "W"], ["morgan-dollar", 1893, "CC"], ["lincoln-wheat", 1943, "?"]].filter((a) => neverMade(...a)),
    listed: Object.entries(EXACT_SLOTS).flatMap(([id, l]) => l.flatMap(([y, ms]) => ms.split(" ").filter((m) => neverMade(id, y, m)).map((m) => id + y + m))),
  }));
  ok("1893 cc: Morgan offered, no $2.50 gold", r.cc.includes("morgan-dollar") && !r.cc.includes("liberty-2-5"));
  ok("1955-S Franklin not offered", r.franklin === 0);
  ok("never-made mints are caught", r.bad.length === 0);
  ok("real coins are not flagged", r.real.length === 0);
  ok("nothing on the app's own date list is flagged", r.listed.length === 0);
  await p.evaluate(() => { openImport(); loadImportText("Coin,Year,Mint\nFranklin Half,1955,S\nFranklin Half,1953,S", "f.csv"); });
  await p.waitForTimeout(200);
  const boxes = await p.evaluate(() => [...document.querySelectorAll("[data-impskip]")].map((e) => e.checked));
  ok("never-made row starts unticked, real row ticked", boxes[0] === false && boxes[1] === true);
  ok("the row says why", /was made with the S mint mark/.test(await p.evaluate(() => document.body.innerText)));
  await p.screenshot({ path: "/tmp/nevermade.png" });
  console.log("errors", errors);
  await b.close();
})();
