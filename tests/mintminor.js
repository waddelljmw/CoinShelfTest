// Step F9c: early minor coins from the U.S. Mint book (annual minor coinage table). Totals match the book's printed 1793-1873 totals.
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "PASS " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(200);
  const r = await p.evaluate(() => {
    PRICE_BOOK.mintage = {};
    const t = (o) => { const m = mintageInfo({ gradeMode: "raw", grade: "VF-20", mint: "", ...o }); return m ? m.text : null; };
    const sum = (id, a, z) => Object.keys(MINT_RECORDS[id]).filter((y) => y >= a && y <= z).reduce((s, y) => s + MINT_RECORDS[id][y].P, 0);
    return {
      two64: t({ typeId: "two-cent", year: 1864 }), three65: t({ typeId: "three-cent-nickel", year: 1865 }), sh80: t({ typeId: "shield-nickel", year: 1880 }),
      sh80key: !!keyDateInfo({ typeId: "shield-nickel", year: 1880, grade: "VF-20", gradeMode: "raw" }), sh83: t({ typeId: "shield-nickel", year: 1883 }), sh78: t({ typeId: "shield-nickel", year: 1878 }),
      ind59: t({ typeId: "indian-cent", year: 1859 }), ind64: t({ typeId: "indian-cent", year: 1864 }), ind70: t({ typeId: "indian-cent", year: 1870 }),
      fe58: t({ typeId: "flying-eagle-cent", year: 1858 }), fe57: t({ typeId: "flying-eagle-cent", year: 1857 }), lc57: t({ typeId: "large-cent", year: 1857 }),
      lc51: t({ typeId: "large-cent", year: 1851 }), hc51: t({ typeId: "half-cent", year: 1851 }), hc52: t({ typeId: "half-cent", year: 1852 }), proof: t({ typeId: "two-cent", year: 1864, grade: "PR-63" }),
      two: sum("two-cent", 1864, 1873), three: sum("three-cent-nickel", 1865, 1873),
    };
  });
  ok("1864 two-cent", r.two64 === "19,847,500"); ok("1865 three-cent nickel", r.three65 === "11,382,000"); ok("1880 shield", r.sh80 === "19,955"); ok("1880 shield is a key date", r.sh80key);
  ok("1883 shield left out", r.sh83 === null); ok("1878 shield (proofs only) left out", r.sh78 === null);
  ok("1859 and 1870 Indian cent", r.ind59 === "36,400,000" && r.ind70 === "5,275,000"); ok("1864 Indian cent left out", r.ind64 === null);
  ok("1858 Flying Eagle", r.fe58 === "24,600,000"); ok("1857 shared year left out", r.fe57 === null && r.lc57 === null);
  ok("1851 large and half cent", r.lc51 === "9,889,707" && r.hc51 === "147,672"); ok("1852 half cent left out", r.hc52 === null); ok("proof gets no number", r.proof === null);
  ok("book totals: two-cent 45,601,000, three-cent 28,928,000", r.two === 45601000 && r.three === 28928000);
  console.log("errors", errors); await b.close();
})();
