// Restore saves coins quietly: the screen redraws about once, not once per coin (2,000 coins took 82 seconds before).
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForFunction(() => store.mode === "local"); await p.waitForTimeout(300);
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const r = await p.evaluate(async () => {
    const docs = [];
    for (let i = 1; i <= 60; i++) { const c = blankCoin(); Object.assign(c, { id: "q" + i, typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", year: 1881, mint: "S", grade: "MS-63" }); c.label = autoLabel(c); docs.push({ id: "c_q" + i, data: c }); }
    const data = { kind: BACKUP_KIND, format: 1, dataVersion: DATA_VERSION, appVersion: APP_VERSION, made: today(), counts: { coins: 60 }, docs, photos: {} };
    let n = 0; const o = window.render; window.render = function () { n++; return o.apply(this, arguments); };
    await readRestoreFile(new File([JSON.stringify(data)], "b.json")); document.querySelector("[data-act=confirmOk]").click();
    await new Promise((res) => { const t = setInterval(() => { if (allCoins().length >= 60) { clearInterval(t); res(); } }, 20); });
    await new Promise((res) => setTimeout(res, 300));
    return { n, coins: allCoins().length };
  });
  ok("all 60 coins restored", r.coins === 60);
  ok("screen redrawn only a few times (" + r.n + ")", r.n <= 5);
  ok("no page errors", errors.length === 0);
  await b.close();
})();
