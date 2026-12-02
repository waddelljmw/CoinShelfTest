// Step F9b: Gold Dollar and $3 gold mintages from the U.S. Mint book. Each mint's column adds up to the book's printed total for that table.
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "PASS " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(200);
  const r = await p.evaluate(() => {
    PRICE_BOOK.mintage = {};
    const t = (o) => { const m = mintageInfo({ gradeMode: "raw", grade: "VF-20", ...o }); return m ? m.text : null; };
    const sum = (id, m) => Object.values(MINT_RECORDS[id]).reduce((a, row) => a + (row[m] || 0), 0);
    return {
      d3: t({ typeId: "gold-3", year: 1880, mint: "" }), o54: t({ typeId: "gold-3", year: 1854, mint: "O" }), s55: t({ typeId: "gold-3", year: 1855, mint: "S" }),
      d54: t({ typeId: "gold-3", year: 1854, mint: "D" }), s70: t({ typeId: "gold-3", year: 1870, mint: "S" }),
      g53: t({ typeId: "gold-dollar", year: 1853, mint: "" }), c49: t({ typeId: "gold-dollar", year: 1849, mint: "C" }), o49: t({ typeId: "gold-dollar", year: 1849, mint: "O" }),
      c54: t({ typeId: "gold-dollar", year: 1854, mint: "C" }), proof: t({ typeId: "gold-3", year: 1880, mint: "", grade: "PR-63" }),
      line: mintageLine({ typeId: "gold-3", year: 1880, mint: "", gradeMode: "raw", grade: "VF-20" }),
      p3: sum("gold-3", "P"), d3t: sum("gold-3", "D"), o3: sum("gold-3", "O"), s3: sum("gold-3", "S"),
      pD: sum("gold-dollar", "P"), cD: sum("gold-dollar", "C"), dD: sum("gold-dollar", "D"), oD: sum("gold-dollar", "O"), sD: sum("gold-dollar", "S"),
    };
  });
  ok("1880 $3 gold", r.d3 === "1,036"); ok("1854-O $3", r.o54 === "24,000"); ok("1854-D $3", r.d54 === "1,120"); ok("1855-S $3", r.s55 === "6,600");
  ok("1870-S $3 left out", r.s70 === null); ok("1853 gold dollar", r.g53 === "4,076,051"); ok("1849-C gold dollar", r.c49 === "11,634"); ok("1849-O gold dollar", r.o49 === "215,000");
  ok("1854-C gold dollar left out", r.c54 === null); ok("proof gets no number", r.proof === null);
  ok("line says where from", /from U\.S\. Mint records, struck that year, includes any proofs/.test(r.line));
  // book totals: Philadelphia $3 452,572 (C17); Dahlonega 1,120 (C47); New Orleans 24,000 (C37); San Francisco 62,100 (C31)
  ok("$3 totals match the book", r.p3 === 452572 && r.d3t === 1120 && r.o3 === 24000 && r.s3 === 62100);
  // gold dollar: Philadelphia 1849-1889 = book column 18,573,821 minus 1902-05, 1916, 1917, 1922 commemoratives (350,383); Charlotte 109,138 minus the 4 left out;
  // Dahlonega 72,529; New Orleans 1,004,000; San Francisco 115,266 minus 25,034 (1915 Panama-Pacific)
  ok("gold dollar totals match the book", r.pD === 18223438 && r.cD === 109134 && r.dD === 72529 && r.oD === 1004000 && r.sD === 90232);
  console.log("errors", errors); await b.close();
})();
