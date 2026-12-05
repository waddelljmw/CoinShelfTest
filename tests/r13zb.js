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
  ok("every design named, price and Priority beside it", /Texas \(pay up to \$3(\.00)?, Priority\)/.test(r.line) && r.line.includes("Florida") && !r.line.includes("more"));
  ok("6-row limit counts dates and mints", r.six <= 6);
  await p.evaluate(() => { listState.q = "2004 quarter"; go("coins"); }); await p.waitForTimeout(300);
  await p.click("[data-act=lookupOpen] >> nth=0");
  await p.selectOption("#lookupDesign", "Iowa"); await p.click("[data-act=lookupWant]"); await p.waitForTimeout(200);
  ok("design drop-down adds that design", await p.evaluate(() => wants().some((w) => w.variety === "Iowa")));
  await p.click("[data-act=lookupOpen] >> nth=0"); await p.click("[data-act=lookupAdd]"); await p.waitForTimeout(200);
  ok("Add this coin leaves the design for him", await p.evaluate(() => !draft.variety));
  ok("no page errors", errors.length === 0);
  await b.close();
})();
