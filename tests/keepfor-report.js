// Keeping for report section, report filter and Coins line (James 12-14, lab). Nothing about coins not held for anyone.
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => {
    saveSettings({ spot: { ...(settings().spot || {}), silver: 30 } });
    const mk = (o) => { const c = { ...blankCoin(), status: "owned", qty: 1, ...o }; put("c_" + c.id, c); return c.id; };
    mk({ typeId: "morgan", typeName: "Morgan Dollar", year: 1881, mint: "S", metal: "Silver", oz: 0.7734, grade: "MS-64", value: "185", keepFor: "Son" });
    mk({ typeId: "kennedy", typeName: "Kennedy Half", year: 1964, mint: "", metal: "Silver", oz: 0.3617, grade: "MS-63", value: "22", keepFor: "son " });
    mk({ typeId: "morgan", typeName: "Morgan Dollar", year: 1921, mint: "", metal: "Silver", oz: 0.7734, grade: "VF-20", value: "40", keepFor: "Daughter" });
    mk({ typeId: "morgan", typeName: "Morgan Dollar", year: 1922, mint: "", metal: "Silver", oz: 0.7734, grade: "VF-20", value: "35" });
    mk({ typeId: "morgan", typeName: "Morgan Dollar", year: 1900, mint: "", metal: "Silver", oz: 0.7734, grade: "VF-20", value: "50", keepFor: "Niece", status: "sold" });
  });
  const html = await ev(() => buildReport({ order: "type", f: { kind: "all", metal: "", biz: true, coming: true } }));
  const sec = (html.split("<h2>Keeping for</h2>")[1] || "").split("<h2>")[0];
  ok("report has a Keeping for section", !!sec);
  ok("Son and son count as one person: 2 coins, value $207.00", /Son · 2 coins · Value \$207\.00 · Melt/.test(sec));
  ok("each person's coins are listed under their name", /1921/.test(sec.split("Son ·")[0]) && /1881-S/.test(sec.split("Son ·")[1] || "") && /1964/.test(sec.split("Son ·")[1] || ""));
  ok("metal line: silver ounces and melt per person", /Silver 1\.135 oz · melt \$34\.05/.test(sec));
  ok("nothing about coins held for no one, no sold coins, no paid", !/1922|Not assigned|Niece|Paid/i.test(sec));
  await ev(() => openReportForm()); await p.waitForTimeout(200);
  ok("report form lists the people to pick", await p.locator("[data-repkf]").count() === 2);
  await p.check('[data-repkf="Daughter"]'); await p.waitForTimeout(100);
  ok("picking Daughter narrows the report to her coins", (await p.textContent("#repAllN")).trim() === "1");
  await p.click("[data-act=repKfAll]"); await p.waitForTimeout(100);
  ok("Tick everyone = all held coins (3)", (await p.textContent("#repAllN")).trim() === "3");
  const html2 = await ev(() => buildReport({ order: "type", f: repFilterNow() }));
  ok("filtered report says who it's for", /Keeping for Daughter, Son/.test(html2) && !/1922/.test(html2));
  await ev(() => { closeSheet(); listState.f = { ...(listState.f || {}), kf: "Son" }; go("coins"); }); await p.waitForTimeout(300);
  ok("Coins filtered by Son: line leads with the name", /Son · 2 of \d+ coins · Value \$207\.00/.test(await p.textContent("main")));
  ok("no page errors " + JSON.stringify(errors), !errors.length);
  await b.close();
})();
