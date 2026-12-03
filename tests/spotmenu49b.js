// Step 49b: one album spot menu, "You own a better one", one Select mode for spots, dealer-case coins in Fill spots.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => {
  const u = q.url.split("?")[0];
  fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); });
}).listen(8949);
const SHOTS = process.env.SHOTS;
(async () => {
  const b = await chromium.launch();
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:8949/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 }); await p.waitForTimeout(300);
  const wait = () => p.waitForTimeout(200);
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async (n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + ".png") }); };
  const vis = (s) => p.locator(s).first().isVisible();
  await ev(() => {
    const a = { kind: "album", id: "M", brand: "Dansco", number: "7178", name: "Morgans", typeId: "morgan-dollar", start: 1878, end: 1884, removed: [], createdAt: 1 };
    a.slots = buildSlots("morgan-dollar", 1878, 1884); put("a_M", a, true);
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", status: "owned", qty: 1 };
    const c = (id, o) => put("c_" + id, { ...base, id, ...o }, true);
    const sid = (y, m) => withSlotIds(getAlbum("M")).slots.find((s) => s.y === y && s.m === m).id;
    c("in80", { year: 1880, mint: "S", grade: "AU-50", albumId: "M", slotId: sid(1880, "S"), holder: "Album" });
    c("best", { year: 1880, mint: "S", grade: "MS-63" });
    c("junk", { year: 1881, mint: "S", grade: "Junk" });
    c("in81", { year: 1881, mint: "S", grade: "VF-20", albumId: "M", slotId: sid(1881, "S") });
    c("prob", { year: 1881, mint: "S", grade: "MS-64", problems: ["Cleaned"] });
    c("in82", { year: 1882, mint: "S", grade: "VF-20", albumId: "M", slotId: sid(1882, "S"), origAlbum: true });
    c("big82", { year: 1882, mint: "S", grade: "MS-65" });
    put("b_case", { kind: "box", id: "case", type: "dealer", name: "Show case", rows: 0, perRow: 0, forSale: true, createdAt: 1 }, true);
    c("cased", { year: 1879, mint: "S", grade: "XF-40" });
    saveCoin({ ...getCoin("cased"), boxId: "case" });
    go("album-M");
  });
  await wait();
  const tap = async (label) => { await p.locator(".album-grid .slot", { hasText: label }).first().click(); await wait(); };

  // 1. empty spot, nothing to offer
  await tap("1883-O");
  ok("empty spot: + Add coin and Want list show", await vis("#sheet [data-act=slotHave]") && /Want list/.test(await p.innerText("#sheet")));
  ok("empty spot: Something else and eBay are folded under More", !(await vis("#sheet [data-act=slotElse]")) && !(await vis("#sheet a:has-text('eBay sold')")));
  await p.click("#sheet details.spot-more > summary"); await wait();
  ok("More opens Something else and eBay sold", await vis("#sheet [data-act=slotElse]") && await vis("#sheet a:has-text('eBay sold')"));
  await ev(() => closeSheet());

  // 2. filled spot + better coin
  await tap("1880-S");
  ok("filled spot: View coin, Edit, Take out visible", await vis("#sheet [data-go='coin-in80']") && await vis("#sheet [data-act=edit]") && await vis("#sheet [data-act=slotTakeOut]"));
  ok("filled spot: Move/Something else/eBay folded", !(await vis("#sheet [data-act=slotElse]")) && !(await vis("#sheet a:has-text('eBay sold')")));
  ok("better line names the loose MS-63", /You own a better one: MS-63 \(loose\)/.test(await p.innerText("#sheet")));
  await shot("49b-filled");
  await p.click("#sheet [data-act=betterSwap]"); await wait();
  ok("Swap in asks where the old one goes", /Where should that one go/.test(await p.innerText("#sheet")) && !(await ev(() => getCoin("best").albumId)));
  await p.click("#sheet [data-act=swapGo][data-to=loose]"); await wait();
  ok("swap puts the better coin in that spot", await ev(() => getCoin("best").albumId === "M" && !!getCoin("best").slotId && !getCoin("in80").albumId));
  await p.click("#toast button"); await wait();
  ok("Undo puts both back", await ev(() => !getCoin("best").albumId && getCoin("in80").albumId === "M"));
  await tap("1881-S");
  ok("Cull and Details coins never count as better", !/better one/.test(await p.innerText("#sheet")));
  await ev(() => closeSheet());
  await tap("1882-S");
  ok("original coin: no offer without Upgrade original coins too", !/better one/.test(await p.innerText("#sheet")));
  await ev(() => { closeSheet(); put("a_M", { ...getAlbum("M"), aimOriginals: true }); }); await wait();
  await tap("1882-S");
  ok("original coin: offered with that setting on", /better one: MS-65/.test(await p.innerText("#sheet")));
  await ev(() => closeSheet());

  // 3. saving a new better coin: a quiet line, no pop-up, nothing moves
  await ev(() => { openCoinForm(null); pickType("morgan-dollar"); Object.assign(draft, { year: 1881, mint: "S", grade: "MS-62", gradeMode: "raw" }); saveDraft(); });
  await p.waitForTimeout(500);
  ok("toast says it is better, with Swap in", /Better than the one in .*1881-S/.test(await p.innerText("#toast")) && /Swap in/.test(await p.innerText("#toast")));
  ok("no pop-up, and the spot still holds the old coin", await ev(() => document.querySelector("#sheet").hidden && getCoin("in81").albumId === "M"));
  await ev(() => go("album-M")); await wait();

  // 4. long-press empty spots, Add coins (N)
  const hold = async (label) => { const el = p.locator(".album-grid .slot", { hasText: label }).first(); await el.evaluate((x) => x.scrollIntoView({ block: "center" })); const bx = await el.boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up(); await wait(); };
  await hold("1879-S");
  ok("long-press on an empty spot starts Select with it ticked", await ev(() => !!listState.sel && listState.sel.spots.size === 1) && /Add coins \(1\)/.test(await p.innerText("#view")));
  await tap("1883-O"); await tap("1884-O");
  ok("three ticked: Add coins (3)", /Add coins \(3\)/.test(await p.innerText("#view")));
  await shot("49b-select");
  await p.click("[data-act=spotAddSel]"); await wait();
  const rows = await ev(() => $$("#fillRows .fill-row").filter((r) => r.querySelector(".fill-on").checked).map((r) => r.querySelector(".fill-name b").textContent));
  ok("Fill spots opens with those three ticked: " + rows.join(","), rows.join(",") === "1879-S,1883-O,1884-O");
  ok("dealer-case coin is offered, not ticked by itself", /Use my coin from Show case .*stops being For sale/.test(await p.innerText("#sheet")) && await ev(() => !$("#sheet .fill-use").checked));
  await shot("49b-fill");
  await p.check("#sheet .fill-use");
  await p.click("[data-act=fillGo]"); await p.click("[data-act=fillGo]"); await p.waitForTimeout(400);
  ok("case coin placed: out of the case, not For sale", await ev(() => { const c = getCoin("cased"); return c.albumId === "M" && !c.boxId && !c.caseFrom && c.stage !== "forsale"; }));
  ok("toast says so and Select has ended", /no longer For sale/.test(await p.innerText("#toast")) && await ev(() => !listState.sel));
  await p.click("#toast button"); await wait();
  ok("Undo puts it back in the case, For sale", await ev(() => { const c = getCoin("cased"); return !c.albumId && c.boxId === "case" && c.stage === "forsale" && !!c.caseFrom; }));

  // 5. + Add coin lists coins you have; mixed selection keeps the usual actions
  await tap("1879-S");
  await p.click("#sheet [data-act=slotAdd]"); await wait();
  ok("+ Add coin: New coin on top, then the coin you have", /New coin[\s\S]*Show case/.test(await p.innerText("#sheet")));
  await p.click("#sheet [data-act=slotUse]"); await wait();
  ok("picked from the case: no longer For sale, toast says so", await ev(() => getCoin("cased").stage !== "forsale" && !getCoin("cased").boxId) && /no longer For sale/.test(await p.innerText("#toast")));
  await hold("1880-S"); await tap("1883-O");
  ok("mixed ticks: Add coins (1) and Take out of album both there", /Add coins \(1\)/.test(await p.innerText("#view")) && await p.locator("[data-act=toOpen]:not([disabled])").count() === 1 && /2 selected/.test(await p.innerText("#view")));

  // 6. an inherited old coin is never offered a for-sale case
  await ev(() => { listState.sel = null; saveCoin({ ...getCoin("in81"), source: "Inherited" }); const al = getAlbum("M"); openSwapSheet(getCoin("big82"), { slot: albumStats(al).slots[0], old: getCoin("in81"), album: al }); }); await wait();
  ok("inherited old coin: no for-sale case and no For sale button", !/Show case/.test(await p.innerText("#sheet")) && !(await vis("#sheet [data-to=forsale]")));

  // 7. an album with no coins: only Clear and Add coins
  await ev(() => { const a = { kind: "album", id: "E", brand: "Dansco", number: "7178", name: "Empty", typeId: "peace-dollar", start: 1921, end: 1923, removed: [], createdAt: 2 }; a.slots = buildSlots("peace-dollar", 1921, 1923); put("a_E", a, true); listState.sel = null; closeSheet(); go("album-E"); }); await wait();
  await hold("1922-D");
  await p.click("[data-act=selNone]"); await wait();
  ok("empty album: Clear leaves no coin actions", await p.locator("#view [data-act=selAll], #view [data-act=saOpen]").count() === 0 && /0 selected/.test(await p.innerText("#view")));

  ok("no page errors", !errors.length);
  console.log("errors", errors);
  await b.close(); srv.close(); process.exit(0);
})();
