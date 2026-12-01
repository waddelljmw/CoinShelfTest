// Step 46: 'gold' search leaves out the golden-coloured dollars; Needs info chip on the You-own line (idea 144).
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const words = (id) => nickWords(id, 2000).toLowerCase() + " " + nickWords("presidential-dollar", 2008).toLowerCase();
    put("c_n1", { kind: "coin", id: "n1", status: "owned", typeId: "lincoln-wheat", year: 1914, mint: "D", grade: "F-12", price: 5, source: "Gift", qty: 1, createdAt: 1 });
    put("c_n2", { kind: "coin", id: "n2", status: "owned", typeId: "lincoln-wheat", year: 1914, mint: "D", qty: 1, createdAt: 2 });
    put("c_n3", { kind: "coin", id: "n3", status: "owned", typeId: "lincoln-wheat", year: 1925, mint: "P", grade: "F-12", price: 1, source: "Gift", qty: 1, createdAt: 3 });
    const c = (y) => ({ gradeMode: "raw", grade: "VF-20", typeId: "lincoln-wheat", year: y, mint: y === 1914 ? "D" : "P" });
    return { gold: words("sacagawea-dollar").includes("gold"), sac: nickWords("sacagawea-dollar", 2000).toLowerCase().includes("sac"),
      chip: coinCardHtml(c(1914), { spot: true }).includes("Needs info"), noChip: coinCardHtml(c(1925), { spot: true }).includes("Needs info") };
  });
  ok("no golden word on Sacagawea or Presidential dollars", !r.gold);
  ok("Sacagawea still found by 'sac'", r.sac);
  ok("Needs info chip shows when an owned coin of that date lacks info", r.chip);
  ok("no chip when the owned coin is complete", !r.noChip);
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
