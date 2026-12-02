// Step 47c: price guard (big jumps), and the Home note about melt being used.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const fresh = new Date().toISOString(), old = new Date(Date.now() - 40 * 864e5).toISOString();
    saveSettings({ spot: { silver: 30, gold: 2000, platinum: null, copper: null }, spotUpdated: fresh }, true);
    const a = { small: spotOdd("silver", 31), big: spotOdd("silver", 3), bigUp: spotOdd("silver", 300), first: spotOdd("platinum", 5000), edge: spotOdd("silver", 42) };
    saveSettings({ spotUpdated: old }, true);
    const b2 = { staleBig: spotOdd("silver", 3) };
    saveSettings({ spotUpdated: null }, true);
    return { ...a, ...b2, noStamp: spotOdd("silver", 3) };
  });
  ok("small move accepted", r.small == null);
  ok("big drop flagged (returns saved price)", r.big === 30);
  ok("big rise flagged", r.bigUp === 30);
  ok("no saved price: accepted", r.first == null);
  ok("exactly +40% accepted", r.edge == null);
  ok("saved price over 30 days old: never blocked", r.staleBig == null);
  ok("no stamp: never blocked", r.noStamp == null);
  // typed price in the box: a big jump waits, a small one saves
  await p.evaluate(() => { saveSettings({ spot: { silver: 30, gold: 2000, platinum: null, copper: null }, spotUpdated: new Date().toISOString() }, true); go("options"); });
  await p.waitForTimeout(200);
  await p.evaluate(() => { const h = document.querySelector("[data-act=hideSpot]"); });
  await p.evaluate(() => { saveSettings({ optOpen: { "spot-prices": true } }, true); render(); });
  await p.waitForTimeout(200);
  await p.fill("[data-spot=silver]", "3"); await p.waitForTimeout(900);
  ok("jump typed: not saved yet", await p.evaluate(() => settings().spot.silver) === 30);
  await p.dispatchEvent("[data-spot=silver]", "change"); await p.waitForTimeout(300);
  ok("Are you sure sheet opens", /Are you sure/.test(await p.textContent("#sheet")));
  await p.click("[data-act=closeSheet] >> nth=-1"); await p.waitForTimeout(200);
  ok("Cancel: price still 30 and box restored", await p.evaluate(() => settings().spot.silver) === 30 && (await p.inputValue("[data-spot=silver]")) === "30");
  await p.fill("[data-spot=silver]", "3"); await p.waitForTimeout(900);
  await p.fill("[data-spot=silver]", "32"); await p.waitForTimeout(900);
  ok("typing 3 then 32 saves 32 with no question", await p.evaluate(() => settings().spot.silver) === 32);
  await p.fill("[data-spot=silver]", "300"); await p.waitForTimeout(900);
  await p.dispatchEvent("[data-spot=silver]", "change"); await p.waitForTimeout(300);
  await p.click("[data-act=confirmOk]"); await p.waitForTimeout(300);
  ok("OK saves the big jump", await p.evaluate(() => settings().spot.silver) === 300);
  // real typing with a pause on the way (half-typed numbers must not trigger the question)
  await p.evaluate(() => { saveSettings({ spot: { silver: 30, gold: 2700, platinum: null, copper: null }, spotUpdated: new Date().toISOString() }, true); render(); });
  await p.click("[data-spot=gold]", { clickCount: 3 }); await p.keyboard.type("26", { delay: 20 }); await p.waitForTimeout(1000); await p.keyboard.type("80.5", { delay: 20 }); await p.waitForTimeout(900);
  ok("typing 2680.5 over 2700 with a pause: saved, no question", await p.evaluate(() => settings().spot.gold) === 2680.5 && await p.evaluate(() => document.getElementById("sheet").hidden));
  // live fetch: an odd price is ignored, a normal one is taken
  await p.route("https://api.gold-api.com/**", (rt) => { const u = rt.request().url(); rt.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ price: /XAG/.test(u) ? 3 : /XAU/.test(u) ? 2100 : 1000 }) }); });
  await p.evaluate(() => { saveSettings({ spot: { silver: 30, gold: 2000, platinum: 1000, copper: 4 }, spotUpdated: new Date().toISOString() }, true); store.mode = "local"; });
  const f = await p.evaluate(async () => { await fetchSpotPrices(false); const s = settings().spot; return { ag: s.silver, au: s.gold }; });
  ok("fetch: odd silver (3) ignored, normal gold (2100) taken", f.ag === 30 && f.au === 2100);
  await p.evaluate(() => { store.mode = "memory"; });
  // Home note
  await p.evaluate(() => {
    saveSettings({ spot: { silver: 30, gold: 2000, platinum: null, copper: null }, spotUpdated: new Date().toISOString() }, true);
    const base = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", oz: "0.77344", gradeMode: "raw", qty: 1, year: "1881", mint: "S", grade: "VF-20" };
    put("c_lo", { ...base, id: "lo", value: "15" }); go("home");
  });
  await p.waitForTimeout(300);
  ok("Home says melt is used for 1 coin", /Melt is used for 1 coin /.test(await p.textContent("main")));
  await p.evaluate(() => put("c_lo", { ...getCoin("lo"), value: "60" })); await p.evaluate(() => go("home")); await p.waitForTimeout(200);
  ok("note gone when no coin is floored", !/Melt is used for/.test(await p.textContent("main")));
  console.log("errors", errors); ok("no page errors", !errors.length); await b.close();
})();
