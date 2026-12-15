const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html?demo")); await p.waitForTimeout(500);
  const r = await p.evaluate(() => JSON.stringify([
    zeroCoin({ typeName: "Baptism coin", status: "owned" }),
    zeroCoin({ typeName: "Baptism coin", status: "owned", value: "20" }),
    zeroCoin({ typeName: "Baptism coin", status: "owned", metal: "Silver", oz: "0.5" }),
    zeroCoin({ typeId: Object.keys(TYPE_BY_ID)[0], status: "owned" }),
  ]));
  console.log(r, r === "[true,false,false,false]" ? "OK" : "FAIL");
  const ui = await p.evaluate(async () => {
    draft = { id: "zz1", _isNew: true, typeName: "Baptism coin", status: "owned", qty: 1, year: 2001 };
    const asked = zeroAsk(draft); const t = $("#sheet").innerText;
    return JSON.stringify([asked, /counts at \$0/.test(t), /Add details/.test(t), !!draft]);
  });
  console.log(ui, ui === "[true,true,true,true]" ? "OK" : "FAIL");
  const nt = await p.evaluate(() => { const c = { id: "q", typeName: "Baptism coin", status: "owned", qty: 1, year: 2001, grade: "x" }; return needsText(c) + "|" + needsOf(c).includes("weight") + "|" + needsText({ ...c, value: "5" }); });
  console.log(nt, /^No metal details, so this counts at \$0.*\|true\|/.test(nt) && !/\|true\|No metal/.test(nt) ? "OK" : "FAIL");
  console.log("errors", errors); await b.close();
})();
