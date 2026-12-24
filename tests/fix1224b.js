// Dec 24 fixes waiting for James's OK: unknown price on break-up, cleared receipt tax/shipping, restore and saved-text checks.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
  const ev = (f, a) => p.evaluate(f, a), wait = (n = 300) => p.waitForTimeout(n);

  for (const paid of ["", "0"]) {
    const r = await ev((paid) => {
      saveCoin({ ...blankCoin(), id: "set" + paid, item: "set", setKind: "proof", typeName: "Proof set", family: "Sets", year: 1962, paid });
      openBreakUp("set" + paid); buGo();
      const made = allCoins().filter((c) => c.fromSet === "set" + paid);
      return { n: made.length, paid: [...new Set(made.map((c) => c.paid))] };
    }, paid);
    ok("break up, set price " + JSON.stringify(paid) + ": coins keep it", r.n > 1 && r.paid.length === 1 && r.paid[0] === paid);
    await p.click("#toast button"); await wait();
    ok("Undo restores the set", await ev((paid) => getCoin("set" + paid).status === "owned" && !allCoins().some((c) => c.fromSet === "set" + paid), paid));
  }

  const rc = await ev(() => {
    const coin = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, paid: "20", buyTax: "4", buyShip: "3", purchaseId: "P", acquired: "2026-01-05" };
    saveCoin({ ...coin, id: "r1" }); saveCoin({ ...coin, id: "r2" });
    put("pu_P", { kind: "purchase", id: "P", date: "2026-01-05", tax: "8", ship: "6", createdAt: 1 });
    pd = { id: "P", date: "2026-01-05", tax: "", ship: "", items: [{ id: "r1", price: "20" }, { id: "r2", price: "20" }], receiptPhotos: [] };
    const plan = purchasePlan(), changes = plan.map((x) => x.changes.join());
    purchaseCommit(plan, false);
    return { changes, after: [getCoin("r1"), getCoin("r2")].map((c) => [c.buyTax, c.buyShip, costOf(c)]) };
  });
  ok("cleared tax and shipping are listed as changes", rc.changes.every((c) => c === "buyTax,buyShip"));
  ok("and come off the coins", rc.after.every(([t, s, cost]) => !t && !s && cost === 20));

  await ev(() => {
    const bad = '"><img class=pwn>';
    saveCoin({ ...blankCoin(), id: "x", typeName: "Bar", item: "bullion", metal: bad, stack: "S", oz: "1", holder: bad, mint: bad, year: 1900 });
    put("a_x", { kind: "album", id: "x", brand: "Other", name: "A", typeId: "morgan-dollar", start: bad, end: bad, removed: [], slots: [], createdAt: 1 });
  });
  for (const v of ["stacks", "albums", "album-x", "coin-x"]) { await ev((v) => go(v), v); await wait(); ok("no injected markup on " + v, (await p.locator(".pwn").count()) === 0); }
  await ev(() => openCoinForm(getCoin("x"))); await wait();
  ok("no injected markup on the coin form", (await p.locator(".pwn").count()) === 0);
  await ev(() => closeSheet());

  const rs = await ev(async () => {
    const coin = { ...blankCoin(), id: "n1", typeName: "Token", photos: [{ url: "https://example.test/x.png" }] };
    const data = { kind: BACKUP_KIND, format: 1, dataVersion: DATA_VERSION, made: today(), photos: {}, docs: [{ id: "c_n1", data: { ...coin, kind: "coin" } }, { id: "~safety", data: { kind: "coin" } }, { id: "c_<img>", data: {} }, { id: "zz_1", data: {} }, { id: "settings", data: { kind: "settings" } }] };
    await readRestoreFile(new File([JSON.stringify(data)], "b.json"));
    return { ids: restorePending.docs.map((d) => d.id), photos: restorePending.docs[0].data.photos.length };
  });
  ok("restore skips odd record names but keeps unknown kinds", rs.ids.join() === "c_n1,zz_1,settings");
  ok("restore drops outside photo links", rs.photos === 0);

  const gate = await import("../gate/gate.js");
  const env = { TESTER_PASSCODE: "a long tester code 123" };
  const run = (u) => gate.gate(new Request("https://app.test" + u), env, Date.now());
  ok("odd icon paths need sign-in", (await run("/icons/a.png")) === null && (await run("/icons/%2e%2e%2fapp.js")) !== null);
  const { handle } = await import("../server/handle.js");
  ok("sign-out needs POST", (await handle(new Request("https://app.test/api/owner-signout"), {}, {})).status === 405);
  console.log("errors", errors);
  await b.close();
})().catch((e) => { console.log("FAIL crashed: " + e.stack); process.exit(1); });
