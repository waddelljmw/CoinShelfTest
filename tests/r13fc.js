// R13f-c: cert twin, auto-save on the missing grade, receipts, one-yellow buttons, built-in price, grade import.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const base = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", oz: "0.77344", gradeMode: "raw", grade: "VF-20", qty: 1, year: 1881, mint: "S" };
(async () => {
  const b = await chromium.launch(); const errors = [];
  const url = "file://" + path.resolve(__dirname, "../index.html");
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url); await p.waitForTimeout(500);
  const sheet = () => p.textContent("#sheet");
  // R13-17
  await p.evaluate(async (base) => { await saveCoin({ ...base, id: "slab", gradeMode: "cert", service: "PCGS", grade: "MS-64", cert: "4412-77", createdAt: Date.now() }); openCoinForm(null); Object.assign(draft, { typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", gradeMode: "cert", service: "PCGS", grade: "MS-64", cert: "441277" }); renderCoinForm(); await saveDraft(); }, base);
  ok("same cert asks first and names the coin", /This cert is already on 1881-S.*MS-64/s.test(await p.textContent("body")) && await p.evaluate(() => allCoins().length === 1));
  await p.click("[data-act=certSave]"); await p.waitForTimeout(700);
  ok("Save anyway saves it", await p.evaluate(() => allCoins().length === 2 && !allCoins().some((c) => "_certOk" in c)));
  ok("search finds the cert number", await p.evaluate(() => coinMatchesQ(getCoin("slab"), "4412-77")));
  // R13-19 + R13-22
  await p.evaluate(() => { closeSheet(); purchaseFormOpen(); });
  await p.evaluate(() => { pd.seller = "Test Shop"; pd.total = "20"; });
  await p.click("[data-act=purchaseNewCoin]"); await p.waitForTimeout(200);
  ok("receipt coin opens as a US coin with Purchase details open", await p.evaluate(() => !!document.querySelector("#coinForm #typeSearch") && draft._what === "us" && draft._open.purchase === true));
  await p.evaluate(() => { window.KEEP_CHOOSER = true; }); await p.click("[data-act=whatAgain]");
  await p.waitForTimeout(300); const s1 = await sheet(); ok("you can still choose another kind", /Roll of coins/.test(s1)); if (!/Roll of coins/.test(s1)) console.log(s1.slice(0, 300));
  await p.evaluate(() => { actions.what({ dataset: { v: "set" } }); draft._forPurchase = true; });
  await p.evaluate(() => { closeSheet(); }); await p.waitForTimeout(300);
  await p.reload(); await p.waitForTimeout(800);
  ok("a half-filled receipt comes back after a restart", /New purchase/.test(await sheet()) && await p.evaluate(() => pd.seller === "Test Shop" && pd.total === "20"));
  await p.evaluate(() => { closeSheet(); }); await p.reload(); await p.waitForTimeout(800);
  ok("closing it on purpose forgets it", await p.evaluate(() => $("#sheet").hidden));
  // R13-23
  const imp = await p.evaluate(() => { const row = { year: "1881", typeName: "Morgan Dollar", grade: "PCGS MS-64+ Gold CAC" }; const c = rowToCoin((k) => row[k]).coin; return [c.gradeMode, c.service, c.grade, !!c.plus, c.cac]; });
  ok("import splits service, grade, plus and CAC " + JSON.stringify(imp), imp.join() === "cert,PCGS,MS-64,true,Gold");
  // R13-20
  for (const theme of ["light", "dark"]) {
    await p.emulateMedia({ colorScheme: theme });
    const r = await p.evaluate(() => { const d = document.createElement("div"); d.innerHTML = '<button class="btn block btn-addcoin">a</button><button class="btn btn-want">b</button><button class="chip on">c</button>'; document.body.appendChild(d); const out = [...d.children].map((x) => getComputedStyle(x).backgroundColor); const acc = document.createElement("i"); acc.style.color = "var(--accent)"; d.appendChild(acc); out.push(getComputedStyle(acc).color); d.remove(); return out; });
    ok(theme + ": Add coin is the yellow one; Want list and picked chips are not", r[0] === r[3] && r[1] !== r[3] && r[2] !== r[3]);
  }
  // R13-21
  await p.addInitScript(() => { window.NO_BUILTIN_SPOT = false; });
  await p.goto(url + "?fresh"); await p.waitForTimeout(800);
  ok("built-in dated price stands in", await p.evaluate(() => { const day = new Date(BUILTIN_SPOT.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); return spotPerOz("silver") > 0 && priceStatusLine().includes(`Silver and gold prices from ${day}, updates when online`); }));
  ok("your own price wins", await p.evaluate(() => { saveSettings({ spot: { ...settings().spot, silver: 30, gold: 3000 } }); return spotPerOz("silver") === 30 && !/from Dec/.test(priceStatusLine()); }));
  // R13-18: picking the only missing box saves, with Undo
  const r18 = "fx";
  await p.evaluate(async (base) => { await saveCoin({ ...base, id: "fx", grade: "", paid: "10", source: "Coin shop", acquired: "2026-01-02", value: "40", holder: "Flip", createdAt: Date.now() }); }, base);
  await p.evaluate((id) => { Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); fixupOpen(id); }, r18); await p.waitForTimeout(500);
  const card = await p.evaluate(() => ({ txt: $("#sheet").textContent, has: !!document.querySelector('[data-fix="grade"]'), boxes: (document.querySelector("#fixBoxes") || {}).textContent || "" }));
  if (card.has) {
    await p.selectOption('[data-fix="grade"]', "XF-40"); await p.waitForTimeout(900);
    ok("the grade pick saves and offers Undo", await p.evaluate((id) => getCoin(id).grade === "XF-40" && /Saved .* as XF-40/.test(document.body.textContent), r18));
    ok("a missing box isn't called optional", card.boxes.length > 0 && !/\(optional\)/.test(card.boxes));
    await p.click(".toast button"); await p.waitForTimeout(500);
    ok("Undo takes the grade back off", await p.evaluate((id) => !getCoin(id).grade, r18));
  } else ok("grade box shown on the card: " + card.txt.slice(0, 200), false);
  ok("no page errors " + errors.join(" | "), !errors.length);
  await b.close();
})();
