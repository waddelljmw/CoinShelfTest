// Step F9d: the other classic gold mintages from the U.S. Mint book. Each mint column here adds up to the book's printed total
// minus the years left out on purpose (two designs sharing one total, pre-1840) and the two $2.50 commemoratives.
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "PASS " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(200);
  const r = await p.evaluate(() => {
    PRICE_BOOK.mintage = {};
    const t = (typeId, year, mint) => { const m = mintageInfo({ typeId, year, mint: mint || "", gradeMode: "raw", grade: "VF-20" }); return m ? m.text : null; };
    const sum = (ids, m) => ids.reduce((s, id) => s + Object.values(MINT_RECORDS[id]).reduce((a, row) => a + (row[m] || 0), 0), 0);
    const ids = ["liberty-2-5", "indian-2-5", "liberty-5", "indian-5", "liberty-10", "indian-10", "liberty-20", "saint-gaudens-20"];
    const badMint = ids.filter((id) => { const mints = COIN_TYPES.find((x) => x.id === id).mints; return Object.values(MINT_RECORDS[id]).some((row) => Object.keys(row).some((m) => !mints.includes(m))); });
    return {
      e85: t("liberty-5", 1885), s85: t("liberty-5", 1885, "S"), cc70: t("liberty-20", 1870, "CC"), d11: t("indian-2-5", 1911, "D"),
      c26: t("indian-2-5", 1926), s33: t("saint-gaudens-20", 1933), e08: t("indian-10", 1908), p89: t("liberty-10", 1889),
      x08: t("indian-5", 1908), x07a: t("liberty-10", 1907), x07b: t("indian-10", 1907), x07c: t("saint-gaudens-20", 1907), x39: t("liberty-5", 1839), s15: t("indian-2-5", 1915, "S"),
      badMint,
      qS: sum(["liberty-2-5", "indian-2-5"], "S"), qD: sum(["liberty-2-5", "indian-2-5"], "D"), qC: sum(["liberty-2-5"], "C"),
      hC: sum(["liberty-5"], "C"), hCC: sum(["liberty-5"], "CC"), eCC: sum(["liberty-10"], "CC"), dCC: sum(["liberty-20"], "CC"),
      eO: sum(["liberty-10"], "O"), dS: sum(["liberty-20", "saint-gaudens-20"], "S"), eP: sum(["liberty-10", "indian-10"], "P"),
    };
  });
  ok("1885 $5 gold", r.e85 === "601,506"); ok("1885-S $5", r.s85 === "1,211,500"); ok("1870-CC $20", r.cc70 === "3,789"); ok("1911-D $2.50", r.d11 === "55,680");
  ok("1926 $2.50 without the commemorative", r.c26 === "446,000"); ok("1933 $20", r.s33 === "445,500"); ok("1908 $10", r.e08 === "374,986"); ok("1889 $10", r.p89 === "4,485");
  ok("shared-total years from the split list", r.x08 === "577,845" && r.x07a === "1,203,899" && r.x07b === "239,406" && r.x07c === "361,667");
  ok("1839 and 1915-S left out", r.x39 === null && r.s15 === null);
  ok("every mint is one the type has", r.badMint.length === 0);
  // book totals: S quarter eagles 754,519 less 10,017 commemorative (C31); Denver 1,081,680 (C25) + Dahlonega 197,850 less 13,674 from 1839 (C47)
  ok("$2.50 totals match the book", r.qS === 744502 && r.qD === 1265856 && r.qC === 217966 - 7908 - 18173);
  // Charlotte half eagles 881,027 less 1838-39 (C45); Carson City (C41)
  ok("C and CC totals match the book", r.hC === 881027 - 12913 - 23467 && r.hCC === 709617 && r.eCC === 299778 && r.dCC === 864178);
  // New Orleans eagles 2,361,089 (C37); S double eagles 88,134,526 less 1907's 2,165,800 (C31); P eagles 34,554,932 less pre-1840 and 1907 (C17)
  ok("eagle and double eagle totals match the book", r.eO === 2361089 && r.dS === 88134526 - 2165800 && r.eP > 0);
  ok("P eagles total", r.eP === 34554932 - 1443379 - 178040);
  console.log("errors", errors); await b.close();
})();
