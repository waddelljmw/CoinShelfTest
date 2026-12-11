// F2 (S2r): remember where coins go. Same album button, Add another carry rules, Paid with / Holder rules, Kept in on Simple.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8000);
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  let bad = 0; const ok = (m, v) => { console.log((v ? "ok   " : "FAIL ") + m); if (!v) bad = 1; };
  const wait = () => p.waitForTimeout(150);
  const open = async () => { await p.evaluate(() => { try { closeSheet(); } catch (e) {} openCoinForm(null); }); await wait(); };
  const form = () => p.textContent("#coinForm");
  await p.evaluate(() => {
    put("b_red", { kind: "box", id: "red", name: "Red box", type: "storage", spots: false, createdAt: 1 }, true);
    const a = { kind: "album", id: "wq", brand: "Whitman", number: "", name: "Quarters", typeId: "washington-silver", start: 1932, end: 1964, removed: [], createdAt: 1 };
    a.slots = buildSlots("washington-silver", 1932, 1964); put("a_wq", a);
    put("c_seed", { ...blankCoin(), id: "seed", typeName: "Seed", status: "owned" }, true);
  });
  const seed = (x) => p.evaluate((x) => saveSettings({ lastAdd: { at: Date.now(), coinId: "seed", source: "Coin Show", holder: "", pay: "Cash", biz: false, boxId: "", stack: "", metal: "", date: "", albumId: "", item: "coin", prev: null, ...x } }, true), x || {});
  // a. Same album button
  await seed({ albumId: "wq" }); await open();
  ok("button 'Same album' shows", /Same album: /.test(await form()));
  ok("album is NOT pre-filled (rule 1)", await p.evaluate(() => !draft.albumId));
  await p.click("#sameAlbum"); await wait();
  ok("one tap sets Kept in to the album", await p.evaluate(() => draft.albumId === "wq"));
  ok("button gone after the tap", !(await p.$("#sameAlbum")));
  await seed({ albumId: "" }); await open(); ok("no button when the last coin was in no album", !(await p.$("#sameAlbum")));
  await seed({ albumId: "wq", at: Date.now() - 3 * 3600e3 }); await open(); ok("no button after 2 hours", !(await p.$("#sameAlbum")));
  // real save remembers the album
  await open();
  await p.evaluate(() => { openCoinForm(null); Object.assign(draft, { typeId: "washington-silver", typeName: "Washington Quarter", family: "Washington", denom: "25c", metal: "Silver", year: "1950", mint: "D", albumId: "wq", grade: "VF-20" }); return saveDraft(); });
  await p.waitForTimeout(500);
  ok("saving into an album remembers it", await p.evaluate(() => settings().lastAdd && settings().lastAdd.albumId === "wq"));
  // b. Add another
  await p.evaluate(() => { put("c_src", { ...blankCoin(), id: "src", typeId: "kennedy-clad", typeName: "Kennedy", year: 1971, grade: "VF-20", notes: "private note", cert: "123", boxId: "red", holder: "Flip", status: "owned" }, true); actions.addAnother({ dataset: { id: "src" } }); }); await wait();
  ok("Add another keeps the box", await p.evaluate(() => draft.boxId === "red"));
  ok("Add another never copies notes or cert", await p.evaluate(() => !draft.notes && !draft.cert));
  ok("Add another keeps a holder that fits", await p.evaluate(() => draft.holder === "Flip"));
  await p.evaluate(() => { put("c_slab", { ...blankCoin(), id: "slab", typeId: "kennedy-clad", typeName: "Kennedy", year: 1971, gradeMode: "cert", grade: "MS-65", holder: "Slab", boxId: "red", status: "owned" }, true); actions.addAnother({ dataset: { id: "slab" } }); }); await wait();
  ok("Add another from a slabbed coin does not copy the holder", await p.evaluate(() => !draft.holder));
  // c. box never crosses item kinds
  await seed({ boxId: "red", item: "bullion" }); await open();
  ok("box from a bullion add does not carry onto a coin", await p.evaluate(() => !draft.boxId));
  await seed({ boxId: "red", item: "coin" }); await open();
  ok("box from a coin add carries onto a coin", await p.evaluate(() => draft.boxId === "red"));
  // d. Paid with only for the same Where from, never a face source
  await seed({ pay: "Cash", source: "Coin Show" }); await open();
  ok("Paid with carries with the same Where from", await p.evaluate(() => draft.payMethod === "Cash"));
  await p.evaluate(() => { draft.source = "eBay"; draft._sourceKind = "eBay"; renderCoinForm(); }); await wait();
  ok("changing Where from takes the carried Paid with back", await p.evaluate(() => !draft.payMethod));
  await seed({ pay: "Cash", source: "Pocket change" }); await open();
  ok("Paid with never carries onto Pocket change", await p.evaluate(() => !draft.payMethod));
  // e. Simple form
  await p.evaluate(() => saveSettings({ level: "simple" }, true)); await open();
  ok("Simple Add coin shows Kept in", !!(await p.$("#simpleKept select[data-kept]")));
  await p.evaluate(() => saveSettings({ level: "everything" }, true)); await open();
  ok("Everything mode has no extra Kept in row", !(await p.$("#simpleKept")));
  ok("no page errors: " + errors.join("|"), errors.length === 0);
  await b.close(); process.exit(bad);
})().catch((e) => { console.log("ERR " + e.message.split("\n")[0]); process.exit(1); });
