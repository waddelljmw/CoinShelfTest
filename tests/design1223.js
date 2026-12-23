// Design standard (DESIGN.md): Reports leads with the profit and folds Schedule C; the insurance report puts "By coin type" before the long list.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  let bad = 0; const ok = (n, c) => { if (!c) { bad++; console.log("FAIL " + n); } else console.log("ok " + n); };
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html") + "?demo=full"); await p.waitForTimeout(2500);
  await p.evaluate(() => go("reports")); await p.waitForTimeout(300);
  ok("profit headline is first card", await p.evaluate(() => /^Profit after show costs/.test(document.querySelector("#view .card").textContent)));
  ok("headline matches the Summary row", await p.evaluate(() => { const h = document.querySelector(".hero-num").textContent.replace(/[−\-\s]/g, ""); const rows = [...document.querySelectorAll("#view .rowline")].filter((r) => /^Profit after show costs/.test(r.textContent)); return rows.length === 1 && rows[0].textContent.replace(/[−\-\s]/g, "").endsWith(h); }));
  ok("Schedule C starts folded", await p.evaluate(() => { const d = document.querySelector("details.fold-card"); return !!d && !d.open && /Schedule C/.test(d.textContent); }));
  ok("By platform stays before Schedule C", await p.evaluate(() => { const t = document.querySelector("#view").textContent; return t.indexOf("By platform") < t.indexOf("Schedule C"); }));
  const html = await p.evaluate(async () => buildReport({ photos: false, paid: true, kept: true, order: "type", name: "T" }));
  ok("By coin type comes before Itemized list", html.indexOf("<h2>By coin type") > 0 && html.indexOf("<h2>By coin type") < html.indexOf("<h2>Itemized list"));
  ok("Paid each heading is short", html.includes("Paid each†") && !html.includes("with tax, shipping, fees)</th>"));
  ok("coin column has a width", html.includes('<td class="coin">') && html.includes(".coin { min-width"));
  ok("no page errors", errors.length === 0);
  await b.close(); process.exit(bad ? 1 : 0);
})();
