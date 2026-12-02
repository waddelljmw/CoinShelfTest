// F10: switching coins to Pocket change / Coin roll hunting / Bank roll fills a blank Price paid with face value, never a typed one.
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const m = (id, o) => put("c_" + id, { ...blankCoin(), id, typeId: "roosevelt-clad", typeName: "Roosevelt Dime (clad)", year: 1999, mint: "D", grade: "", status: "owned", qty: 1, ...o }, true);
    m("a1", { paid: "" }); m("a2", { paid: "0.25" }); m("a3", { paid: "" , typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1880, grade: "VF-20" }); m("a4", { paid: "", source: "Inherited" });
  });
  const coin = (id) => p.evaluate((id) => { const c = getCoin(id); return { paid: c.paid, src: c.source }; }, id);
  const run = async (ids, src, extra) => {
    await p.evaluate(() => { listState.family = null; listState.status = "owned"; go("coins"); }); await p.waitForTimeout(150);
    await p.click("[data-act=selStart]"); for (const id of ids) await p.click(`[data-act=selToggle][data-id=${id}]`);
    await p.click("[data-act=saOpen]"); await p.click("[data-act=saPick][data-k=purchase]"); await p.selectOption("#pcSrc", src);
    if (extra) await extra(); await p.click("[data-act=pcGo]"); await p.waitForTimeout(300);
  };
  await run(["a1", "a2", "a3"], "Coin roll hunting");
  ok("blank price gets face value (0.1)", (await coin("a1")).paid === "0.1" && (await coin("a1")).src === "Coin roll hunting");
  ok("typed price kept", (await coin("a2")).paid === "0.25");
  ok("catalog coin with face (Morgan $1) also fills", (await coin("a3")).paid === "1");
  await p.evaluate(() => { const c = getCoin("a1"); c.paid = ""; put("c_a1", c, true); });
  await run(["a1"], "Coin roll hunting", async () => { await p.fill("#pcAmt", "0.5"); });
  ok("typing a price in the sheet wins over face", (await coin("a1")).paid === "0.5");
  await p.evaluate(() => { const c = getCoin("a1"); c.paid = ""; put("c_a1", c, true); });
  await run(["a1"], "eBay");
  ok("a non-face source leaves a blank price blank", (await coin("a1")).paid === "");
  ok("no page errors", !errors.length); console.log(errors); await b.close();
})();
