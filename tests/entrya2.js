// A2 "Faster entry fixes": one check per finding, with real taps where the tap is the bug.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  const url = "file://" + require("path").resolve(__dirname, "../index.html");
  await p.goto(url); await p.waitForTimeout(300);
  const ok = (m, v) => console.log((v ? "ok   " : "FAIL ") + m);
  const wait = (n) => p.waitForTimeout(n || 500);
  const close = async () => { await p.evaluate(() => { if (!document.querySelector("#sheet").hidden) closeSheet(); }); await wait(300); };
  const coins = () => p.evaluate(() => allCoins().filter((c) => c.status !== "deleted").map((c) => ({ ...c })));
  const toastText = () => p.evaluate(() => { const t = document.querySelector("#toast"); return t.hidden ? "" : t.textContent; });
  const newUs = async (q) => {
    await close(); await p.evaluate(() => openCoinForm(null)); await wait(300);
    const w = p.locator(".what-btn[data-v=us]"); if (await w.count()) await w.click(); await p.fill("#typeSearch", q); await wait(300);
  };

  // PS2: type How many, one tap adds them all
  await newUs("1964 roosevelt");
  await p.locator("#typeList button").first().click(); await wait(300);
  await p.evaluate(() => { draft._open = { ...draft._open, purchase: true }; renderCoinForm(); });
  await p.fill("#coinForm [data-f=paid]", "2.20");
  await p.locator("#coinForm [data-f=_many]").fill("");
  await p.locator("#coinForm [data-f=_many]").pressSequentially("20");
  ok("button says Add 20 coins while typing", (await p.textContent("#coinSave")) === "Add 20 coins");
  ok("cost line covers the group", /\$44(\.00)? for 20 coins \(\$2\.20 each\)/.test(await p.textContent("#costHint")));
  await p.click("#coinSave", { delay: 80 }); await wait();
  ok("one tap saved all 20", (await coins()).length === 20);

  // ST2: from a receipt they land on it
  for (const mode of ["each", "total"]) {
    await close(); await p.evaluate(() => { actions.purchaseNew ? actions.purchaseNew({ dataset: {} }) : openPurchase(); }); await wait(300);
    await p.click("[data-act=purchaseNewCoin]"); await wait(300);
    const us = p.locator(".what-btn[data-v=us]"); if (await us.count()) await us.click();
    await p.fill("#typeSearch", "2023 silver eagle"); await wait(300); await p.locator("#typeList button").first().click(); await wait(300);
    await p.fill("#coinForm [data-f=_many]", "3"); await wait(500);
    await p.evaluate((m) => { Object.assign(draft, { paid: m === "total" ? "90" : "30", _payMode: m }); renderCoinForm(); }, mode);
    await p.click("#coinSave"); await wait();
    const items = await p.evaluate(() => (pd ? pd.items.map((x) => x.price) : []));
    ok("receipt holds 3 coins at 30 each (" + mode + "): " + items, items.join() === "30,30,30" && !!(await p.$("#purchaseForm")));
  }
  await p.click("#toast button"); await wait();
  ok("Undo takes them off the receipt", (await p.evaluate(() => pd.items.length)) === 0);
  await p.evaluate(() => { pd = null; }); await close();

  // OLD4
  await newUs("1943-P nickel");
  ok("match reads 1943-P", /1943-P/.test(await p.locator("#typeList button").first().textContent()));
  await p.locator("#typeList button").first().click(); await wait(300);
  ok("mint stays P", (await p.evaluate(() => draft.mint)) === "P");
  await newUs("1960-P nickel");
  await p.locator("#typeList button").first().click(); await wait(300);
  ok("1960: no mint mark, and says so", (await p.evaluate(() => draft.mint)) === "" && /No P on this coin/.test(await toastText()));

  // FT7
  const asked = (extra) => p.evaluate((x) => {
    closeSheet(); saveSettings({ priceAsked: {} }, true);
    const mode = store.mode; if (["memory", "demo", "snapshot"].includes(mode)) store.mode = "local";
    askMetalPrice({ ...blankCoin(), typeId: "lincoln-memorial-copper", typeName: "Lincoln", denom: "1C", year: 1974, metal: "Copper", oz: 0.1, ...x });
    store.mode = mode; const r = !document.querySelector("#sheet").hidden; return r;
  }, extra);
  ok("copper never pops up a price question (lab 12-13: a cent's copper is pennies; the totals line asks at $1+)", !(await asked({ grade: "MS-63" })));
  ok("a silver coin still asks", await asked({ typeId: "washington-silver", typeName: "Washington Quarter", denom: "25C", year: 1950, metal: "Silver", oz: 0.18084, grade: "VF-20" }));
  ok("Circulated copper cent does not", !(await asked({ noGrade: true, source: "Pocket change" })));
  await close();

  // ST9
  await p.evaluate(() => { put("c_bar", { ...blankCoin(), id: "bar", item: "bullion", family: "Bullion", typeName: "Bullion", bShape: "Bar", bWeight: "10", bPurity: "0.999", bUnit: "oz", bMaker: "Acme", bSerial: "X1", metal: "Silver", stack: "My Silver Stack", paid: "300", purchaseId: "p1", receiptNo: "77" }); go("coin-bar"); });
  await wait(); await p.click("[data-act=addAnother]"); await wait(300);
  const dr = await p.evaluate(() => ({ ...draft }));
  ok("bar copied with maker and stack, no serial or receipt", dr.item === "bullion" && dr.bMaker === "Acme" && dr.stack === "My Silver Stack" && dr.bWeight === "10" && !dr.bSerial && !dr.purchaseId && !dr.receiptNo);
  const n0 = (await coins()).length; await p.click("#coinSave"); await wait();
  ok("one tap adds the second bar", (await coins()).length === n0 + 1);

  // HE9
  await close();
  const head = await p.evaluate(() => { saveSettings({ inheritances: [{ id: "t", from: "Test", date: "2020" }] }, true); const d = { ...blankCoin(), source: "Inherited", inhId: "t" }; draft = d; const h = inhPurchaseFields(d); draft = null; return h; });
  ok("one inheritance date question", head.includes("Different date for this coin (optional)"));

  // PS10
  await close(); await p.evaluate(() => go("boxes")); await wait(); await p.click("[data-act=boxNew]"); await wait(300);
  await p.fill("#boxForm [name=name]", "Safe"); await p.click("#boxForm [type=submit]"); await wait();
  const bx = await p.evaluate(() => [...store.docs.values()].find((d) => d.kind === "box" && d.name === "Safe"));
  ok("plain box saved without spots, and says so", !!bx && bx.spots === false && /without numbered spots/.test(await toastText()));

  // HE7
  await close();
  await p.evaluate(() => { put("a_al", { kind: "album", id: "al", brand: "Other", number: "A2 test", name: "A2 test", typeId: "lincoln-wheat", start: 1940, end: 1942, removed: [], slots: buildSlots("lincoln-wheat", 1940, 1942), createdAt: 1 }); go("album-al"); });
  await wait();
  const tick3 = async () => { await p.click("[data-act=fillSpots]"); await wait(300); for (let i = 0; i < 3; i++) await p.locator("#fillRows .fill-on").nth(i).check(); };
  await tick3();
  ok("button reads Save 3 coins", (await p.textContent("[data-act=fillGo]")) === "Save 3 coins");
  const before = (await coins()).length;
  await p.click("[data-act=fillLeave].x"); await wait(300);
  ok("✕ with ticks asks", /Save 3 ticked coins\?/.test(await p.textContent("#sheetTop")));
  await p.click("#sheetTop [data-act=discardYes]"); await wait();
  ok("Don't save: nothing added", (await coins()).length === before && (await p.evaluate(() => document.querySelector("#sheet").hidden)));
  await tick3(); await p.goBack(); await wait();
  ok("phone Back with ticks asks too", /Save 3 ticked coins\?/.test(await p.textContent("#sheetTop")));
  await p.click("[data-act=fillAskSave]"); await wait(800);
  ok("Save from the question adds 3", (await coins()).length === before + 3);
  await p.click("#toast button"); await wait();
  ok("Undo removes them", (await coins()).length === before);
  await tick3(); await p.click("[data-act=fillGo]"); await wait();
  ok("one tap on Save 3 coins", (await coins()).length === before + 3);

  // C10
  const id = (await coins()).find((c) => c.albumId === "al").id;
  await p.evaluate((i) => go("coin-" + i), id); await wait();
  const was = await p.evaluate((i) => JSON.stringify(getCoin(i)), id);
  await p.click("[data-act=edit]"); await wait(300);
  await p.evaluate(() => { draft.paid = "12"; draft.notes = "changed"; });
  await p.click("#coinSave"); await wait();
  ok("edit saved with Undo", /Saved\.Undo/.test(await toastText()));
  await p.click("#toast button"); await wait();
  const now = await p.evaluate((i) => JSON.stringify(getCoin(i)), id); const A = JSON.parse(was), B = JSON.parse(now); const diff = Object.keys({ ...A, ...B }).filter((k) => k !== "changedAt" && JSON.stringify(A[k]) !== JSON.stringify(B[k])); ok("Undo puts the coin back " + diff.map((k) => k + ":" + JSON.stringify(A[k]) + ">" + JSON.stringify(B[k])).join(" "), !diff.length);

  ok("no page errors " + errors.join("; "), !errors.length);
  await b.close();
})();
