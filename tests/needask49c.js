// Step 49c PR 2 (idea 171): Needs Attention ticks in Options. A new setting only: coins are not changed, counts and totals stay,
// the gap note stays, and the ticks survive backup and restore.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  const url = "file://" + path.resolve(__dirname, "../index.html");
  await p.goto(url); await p.waitForTimeout(300);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(250);
  await ev(async () => {
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", source: "Coin Shop" };
    await saveCoin({ ...base, id: "a", grade: "", paid: "30" });
    await saveCoin({ ...base, id: "c", grade: "MS-63", paid: "40", gradeMode: "cert", service: "PCGS", cert: "" });
  });
  const measure = (pg) => pg.evaluate(() => { const o = countedCoins(); return JSON.stringify({ n: allCoins().filter((c) => c.status !== "deleted").length, q: sum(o, qtyOf), t: Math.round(sum(o, (c) => (bestEach(c) || 0) * qtyOf(c)) * 1e4), coins: allCoins().map((c) => JSON.stringify(c)).sort() }); });
  const before = await measure(p);
  ok("defaults: grade and cert asked (cert on since 12-14, James), photo not", await ev(() => String(needsOf(getCoin("a"))) === "grade" && String(needsOf(getCoin("c"))) === "cert number"));
  await ev(() => go("options")); await wait();
  await ev(() => { const h = [...document.querySelectorAll("[data-act=optSec]")].find((x) => x.dataset.v === "needs-attention"); if (h.getAttribute("aria-expanded") !== "true") h.click(); }); await wait();
  ok("seven ticks, four on", await ev(() => { const x = [...document.querySelectorAll("[data-act=needAsk]")]; return x.length === 7 && x.filter((i) => i.checked).length === 5; }));
  await p.click("[data-act=needAsk][data-v=grade]"); await wait();
  await p.click("[data-act=needAsk][data-v='cert number']"); await wait();
  ok("cert can be turned off", await ev(() => !needsOf(getCoin("c")).includes("cert number")));
  await p.click("[data-act=needAsk][data-v='cert number']"); await wait();
  await p.click("[data-act=needAsk][data-v=photo]"); await wait();
  ok("grade off, photo and cert on", await ev(() => String(needsOf(getCoin("a"))) === "photo" && String(needsOf(getCoin("c"))) === "photo,cert number"));
  await p.click("[data-act=needAsk][data-v=photo]"); await wait();
  ok("the gap still counts for totals", await ev(() => valueGapCoins().some((c) => c.id === "a")));
  ok("coins, count and totals unchanged", await measure(p) === before);
  await ev(() => { Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; fixupOpen("c"); }); await wait();
  ok("cert number box in the card, once", await ev(() => !!document.querySelector("#fixBoxes [data-f=cert]") && document.querySelectorAll("#coinForm [data-f=cert]").length === 1));
  await p.fill("#fixBoxes [data-f=cert]", "12345678"); await p.click("#fixCard button[type=submit]"); await wait();
  ok("cert saved from the card", await ev(() => getCoin("c").cert === "12345678" && !needsOf(getCoin("c")).length));
  await ev(() => { actions.fixupStop(); go("home"); }); await wait();
  ok("Home keeps saying totals are estimates", !!(await p.$("#gapNote")) && /totals are estimates/.test(await p.textContent("#gapNote")));
  await ev(() => saveSettings({ needAsk: { ...settings().needAsk, "where kept": true, photo: true } }));
  await ev(() => { Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; fixupOpen("a"); }); await wait();
  ok("photo and where kept boxes", await ev(() => !!document.querySelector("#fixBoxes #photoInput") && !!document.querySelector("#fixBoxes [data-kept]")));
  await ev(() => actions.fixupStop());
  // Backup and restore into a fresh copy keeps the ticks, the coin count and the totals.
  const mid = await measure(p), bk = await ev(async () => buildBackup());
  require("fs").writeFileSync("/tmp/cc-49c-backup.json", JSON.stringify(bk));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const q = await ctx.newPage(); q.on("pageerror", (e) => errors.push(e.message));
  await q.goto(url); await q.waitForTimeout(400);
  await q.evaluate(() => openBackupSheet()); await q.waitForTimeout(100);
  await q.setInputFiles("#restoreFile", "/tmp/cc-49c-backup.json"); await q.waitForTimeout(300);
  await q.evaluate(() => { const x = document.querySelector("[data-act=confirmOk]"); if (x) x.click(); }); await q.waitForTimeout(800);
  const after = await q.evaluate(() => ({ ask: settings().needAsk, dv: settings().dataVersion }));
  ok("restore keeps the ticks", !!after.ask && after.ask.grade === false && after.ask["cert number"] === true);
  const a = JSON.parse(await measure(q)), m = JSON.parse(mid);
  ok("restore keeps coin count and totals", a.n === m.n && a.q === m.q && a.t === m.t);
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
