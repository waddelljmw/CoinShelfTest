// Step 49d: Needs Attention card. (a) Inherited coins pick "Which inheritance" in the card, typed date as backup.
// (b) Buttons readable in dark and light mode; the album line wraps with the text. (c) Stop asking > Just the cost (new coin field noCost), Ask again, Undo, backup round trip.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map((x) => { x = +x / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
(async () => {
  const b = await chromium.launch();
  for (const scheme of ["light", "dark"]) {
    const p = await b.newPage({ viewport: { width: 360, height: 760 }, colorScheme: scheme });
    const errors = []; p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
    const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(250);
    await ev(async () => { await saveCoin({ ...blankCoin(), id: "k1", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", grade: "", paid: "", source: "Coin Shop" }); });
    await ev(() => { Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; fixupOpen("k1"); }); await wait();
    await p.click("#fixCard .fix-stop summary"); await wait();
    const worst = 0;
    const pairs = await ev(() => [...document.querySelectorAll("#fixCard .btn")].map((x) => { const s = getComputedStyle(x); return [s.color, s.backgroundColor, x.textContent]; }));
    const low = pairs.filter(([c, bg]) => contrast(c, bg) < 4.5);
    ok(scheme + ": every card button readable (contrast 4.5+)", worst === 0 && pairs.length >= 5 && !low.length);
    if (low.length) console.log(low);
    if (scheme === "dark") { await p.close(); continue; }

    // (c) Just the cost
    ok("Just the cost shows when cost is missing", await p.isVisible("#fixCard [data-act=fixupNoCost]"));
    await p.click("#fixCard [data-act=fixupNoCost]"); await wait();
    ok("cost no longer asked, grade still asked, same coin stays", await ev(() => { const c = getCoin("k1"); return c.noCost === true && !needsOf(c).includes("cost") && needsOf(c).includes("grade") && draft && draft.id === "k1"; }));
    ok("totals still count the gap", await ev(() => missingOf(getCoin("k1")).includes("cost")));
    await ev(() => { closeSheet(); fixup.on = false; go("coin-k1"); }); await wait();
    ok("coin page: Not asking about: cost", /Not asking about: cost/.test(await p.textContent("body")));
    await p.click("[data-act=askAgain]"); await wait();
    ok("Ask again brings the cost back", await ev(() => !getCoin("k1").noCost && needsOf(getCoin("k1")).includes("cost")));
    await ev(async () => { await saveCoin({ ...getCoin("k1"), noCost: true }); });
    await ev(async () => { const d = { ...getCoin("k1"), paid: "25" }; draft = d; await saveDraft(); });
    ok("typing a cost later drops the flag", await ev(() => getCoin("k1").paid === "25" && !getCoin("k1").noCost));

    // (a) inheritance picker in the card
    await ev(async () => { const s = settings(); await saveSettings({ inheritances: [{ id: "ih1", from: "Aunt", date: "2019", earlier: [], valueWhen: "" }], inhDefault: "ih1" }); await saveCoin({ ...blankCoin(), id: "h1", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", grade: "VF-20", source: "Inherited", inhId: "", acquired: "" }); });
    await ev(() => { closeSheet(); Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); fixupOpen("h1"); }); await wait();
    ok("inheritance picker sits in the card, before the typed date", await ev(() => { const bx = document.querySelector("#fixBoxes"), s = bx.querySelector("[data-f=inhId]"), d = bx.querySelector("[data-f=acquired]"); return !!s && !!d && (s.compareDocumentPosition(d) & 4) && document.querySelectorAll("#coinForm [data-f=inhId]").length === 1; }));
    await p.selectOption("#fixBoxes [data-f=inhId]", "ih1"); await wait();
    ok("picker still in the card after picking", await ev(() => !!document.querySelector("#fixBoxes [data-f=inhId]")));
    await p.click("#fixCard button[type=submit]"); await wait();
    ok("picked inheritance saved and the date need is gone", await ev(() => getCoin("h1").inhId === "ih1" && !needsOf(getCoin("h1")).length));
    ok("no Just the cost on inherited coins", await ev(() => !missingOf(getCoin("h1")).includes("cost")));
    // 4-box: backup and restore keep the flag; coin count and totals match before and after
    await ev(async () => { await saveCoin({ ...blankCoin(), id: "n1", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1922, mint: "", grade: "F-12", paid: "", source: "Coin Show", noCost: true }); });
    const snap = (pg) => pg.evaluate(() => JSON.stringify({ n: sum(countedCoins(), qtyOf), t: Math.round(sum(countedCoins(), (c) => (bestEach(c) || 0) * qtyOf(c)) * 100), nc: allCoins().filter((c) => c.noCost).length }));
    const before = await snap(p);
    require("fs").writeFileSync("/tmp/cc-49d-backup.json", JSON.stringify(await ev(async () => buildBackup())));
    const q = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); q.on("pageerror", (e) => errors.push(e.message));
    await q.goto("file://" + path.resolve(__dirname, "../index.html")); await q.waitForTimeout(400);
    await q.evaluate(() => openBackupSheet()); await q.waitForTimeout(100);
    await q.setInputFiles("#restoreFile", "/tmp/cc-49d-backup.json"); await q.waitForTimeout(300);
    if (await q.isVisible("[data-act=confirmOk]")) { await q.click("[data-act=confirmOk]"); await q.waitForTimeout(1000); }
    const after = await snap(q);
    ok("backup round trip: same count, totals, noCost kept", before === after && JSON.parse(after).nc === 1);
    ok("restored coin still not asked about cost", await q.evaluate(() => { const c = getCoin("n1"); return c && c.noCost && !needsOf(c).includes("cost"); }));
    console.log("errors", errors);
    await p.close();
  }
  await b.close();
})();
