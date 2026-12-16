// UX cleanup: the two explainer paragraphs above My Coins sit behind one "About these counts" fold.
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "ok   " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 780 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const mk = (id, o) => put("c_" + id, { ...blankCoin(), id, typeName: "Test", year: "1990", value: "10", qty: 1, status: "owned", ...o });
    mk("m1", { metal: "Silver", oz: "0.77344" });
    mk("bar", { item: "bullion", bShape: "Bar", bWeight: "10", bPurity: "0.999", metal: "Silver", oz: "9.99", stack: "My Silver Stack" });
    location.hash = "#coins";
  });
  await p.waitForTimeout(500);
  ok("one folded note, closed by default", await p.evaluate(() => { const d = document.querySelectorAll("#view details.listnote"); return d.length === 1 && !d[0].open; }));
  ok("bars sentence is inside the fold", await p.evaluate(() => /bullion item is in/.test(document.querySelector("#view details.listnote").textContent)));
  ok("no loose note paragraphs above the list", await p.evaluate(() => ![...document.querySelectorAll("#view .small.muted")].some((e) => !e.closest("details") && /bullion item is in|items counted/.test(e.textContent))));
  ok("no page errors", errors.length === 0);
  await b.close();
})();
