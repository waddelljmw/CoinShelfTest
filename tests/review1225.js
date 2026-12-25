// Dec 25 review, bugs 1, 3, 4, 5 and 6.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const pics = (n) => Array.from({ length: n }, (_, i) => ({ name: "p" + i + ".png", mimeType: "image/png", buffer: PNG }));
const coin = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", oz: "0.77344", gradeMode: "raw", grade: "VF-20", year: 1881, mint: "S", qty: 1 };
(async () => {
  const b = await chromium.launch(), errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  // 1. Photos: Save right away waits for them, and they never land on the next coin
  const slow = () => p.evaluate(() => { if (!window._shrink) { window._shrink = shrinkImage; shrinkImage = async (f) => { await new Promise((r) => setTimeout(r, 250)); return window._shrink(f); }; } });
  await slow();
  await p.evaluate(async (c) => { await saveCoin({ ...c, id: "a" }); await saveCoin({ ...c, id: "b" }); openCoinForm("a"); }, coin);
  await p.setInputFiles("#photoInput", pics(3));
  await p.click("#coinSave");
  ok("Save says it is adding photos", (await p.textContent("#coinSave")) === "Adding photos…");
  await p.waitForFunction(() => !draft || !(photoJobs.get(draft) || {}).n, null, { timeout: 15000 }); await p.waitForTimeout(600);
  ok("all 3 photos are saved", (await p.evaluate(() => (getCoin("a").photos || []).length)) === 3);
  await p.evaluate(() => openCoinForm("a"));
  await p.setInputFiles("#photoInput", pics(3));
  const job = await p.evaluate(() => { window._job = photoJobs.get(draft); closeSheet(); openCoinForm("b"); });
  await p.waitForFunction(() => !window._job.n, null, { timeout: 15000 });
  await p.click("#coinSave"); await p.waitForTimeout(400);
  ok("another coin gets none of them", (await p.evaluate(() => (getCoin("b").photos || []).length)) === 0);
  // 3. A rejected box in a folded section says why; lot prices with 4 decimals can be changed
  await p.evaluate(async (c) => { await saveCoin({ ...c, id: "lot", qty: 3, paid: "3.3333" }); openCoinForm("lot"); }, coin);
  await p.fill("#coinForm [data-f=paid]", "5");
  await p.click("#coinSave"); await p.waitForTimeout(400);
  ok("price changed after a lot price saves", (await p.evaluate(() => getCoin("lot").paid)) === "5");
  await p.evaluate(() => openCoinForm("lot"));
  await p.fill("#coinForm [data-f=qty]", "2.5");
  await p.evaluate(() => document.querySelectorAll("#coinForm details").forEach((d) => { d.open = false; }));
  await p.evaluate(() => document.querySelector("#coinSave").click()); await p.waitForTimeout(200);
  ok("a bad quantity is explained", /Quantity.*whole number/.test(await p.textContent("#toast")));
  ok("and its section is opened", await p.isVisible("#coinForm [data-f=qty]"));
  await p.evaluate(() => closeSheet());
  // 4. "Got it" on a want: metal follows the year
  const steel = await p.evaluate(() => { const w = newWant({ typeId: "lincoln-wheat", year: 1943, mint: "D", listId: DEFAULT_LIST_ID }); saveWant(w); gotWant(w.id); const r = { metal: draft.metal }; closeSheet(); return r; });
  ok("1943 cent from a want is steel, not copper (" + steel.metal + ")", steel.metal !== "Copper");
  // 5. Future dates
  await p.evaluate(() => openCoinForm("b"));
  await p.fill("#coinForm [data-f=acquired]", "2062-01-01");
  await p.evaluate(() => document.querySelector("#coinSave").click()); await p.waitForTimeout(200);
  ok("a future date acquired is refused", /future/.test(await p.textContent("#toast")) && !(await p.evaluate(() => getCoin("b").acquired === "2062-01-01")));
  await p.evaluate(() => { closeSheet(); actions.sell({ dataset: { id: "b" } }); });
  await p.fill("#sellForm [name=date]", "2062-01-01");
  await p.evaluate(() => document.querySelector("#sellForm [type=submit]").click()); await p.waitForTimeout(200);
  ok("a future sale date is refused", (await p.evaluate(() => getCoin("b").status)) === "owned");
  await p.evaluate(() => closeSheet());
  // 6. "Bought it" then Cancel leaves no want behind
  const left = await p.evaluate(async () => {
    const a = { kind: "album", id: "al", brand: "Whitman", number: "1", name: "Morgans", typeId: "morgan-dollar", start: 1878, end: 1881, removed: [], createdAt: 1 };
    a.slots = buildSlots("morgan-dollar", 1878, 1881); put("a_al", a);
    const before = wants().length;
    go("whatineed");
    const r = allNeedRows().find((x) => !x.want);
    actions.winBought({ dataset: { k: r.key } });
    const filled = draft.typeId; closeSheet();
    return { added: wants().length - before, filled };
  });
  ok("Bought it fills the form and Cancel adds no want", left.added === 0 && left.filled === "morgan-dollar");
  ok("no page errors " + errors.join("; "), !errors.length);
  await b.close();
})();
// 2. Coins still being made accept the new year (clock set to January 2027)
(async () => {
  const b = await chromium.launch(), c = await b.newContext(); const p = await c.newPage();
  await p.clock.setFixedTime(new Date("2027-01-20T12:00:00"));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({
    ok: ["silver-eagle", "jefferson-nickel", "sacagawea-dollar", "roosevelt-clad", "kennedy-clad", "morgan-modern"].filter((t) => yearProblem(t, 2027, "coin")),
    gone: ["semiq-quarter", "women-quarter", "emerging-liberty-dime"].filter((t) => !yearProblem(t, 2027, "coin")),
    dime26: yearProblem("roosevelt-clad", 2026), next: yearProblem("silver-eagle", 2028, "coin"),
  }));
  ok("2027 accepted for series still made " + r.ok, !r.ok.length);
  ok("ended series still refuse 2027 " + r.gone, !r.gone.length);
  ok("2026 Roosevelt still points to Emerging Liberty", /Emerging Liberty/.test(r.dime26));
  ok("2028 is still refused", !!r.next);
  await b.close();
})();
// The 2027 Youth Sports quarters (designs, P and D per usmint.gov)
(async () => {
  const b = await chromium.launch(), c = await b.newContext(); const p = await c.newPage();
  await p.clock.setFixedTime(new Date("2027-01-20T12:00:00"));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({
    p: designNames("youth-sports-quarter", 2027).length, d: (TYPE_BY_ID["youth-sports-quarter"].varieties["2027|D"] || []).length,
    year: yearProblem("youth-sports-quarter", 2027, "coin"), spots: buildSlots("youth-sports-quarter", 2027, 2027).length,
    hint: yearProblem("women-quarter", 2027, "coin"), found: lookupMatches("2027 quarter").map((x) => (x.t || x).id || x.typeId),
  }));
  ok("5 designs, 10 album spots (" + r.spots + ")", r.p === 5 && r.d === 5 && !r.year && r.spots === 10);
  ok("an older quarter points to it", /Youth Sports/.test(r.hint));
  console.log(JSON.stringify(r.found).slice(0, 200));
  await b.close();
})();
