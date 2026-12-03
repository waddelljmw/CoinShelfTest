// R12 fixes part A.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const base = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", oz: "0.77344", gradeMode: "raw", grade: "VF-20", qty: 1, year: 1881, mint: "S" };
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  const imp = await p.evaluate(async (base) => {
    for (const id of ["i1", "i2", "i3"]) await saveCoin({ ...base, id, importBatch: "b1" });
    const sig = {}; ["i1", "i2", "i3"].forEach((id) => { sig[id] = importSig(getCoin(id)); });
    const li = { batch: "b1", count: 3, ids: ["i1", "i2", "i3"], sig };
    await put("c_i1", { ...getCoin("i1"), stage: "forsale" }); // a change that does not go through saveCoin
    await put("c_i2", { ...getCoin("i2"), cid: "ZZ-9" }); // ID number only
    return importLeft(li).map((c) => c.id);
  }, base);
  ok("remove last import keeps a changed coin, ignores an ID-only change " + imp, imp.join() === "i2,i3");
  const early = await p.evaluate((base) => {
    const c = { ...base, id: "e", typeId: "early-2-5", metal: "Gold", oz: "", year: 1838, grade: "", noGrade: true };
    const u = { ...c, year: 1834 };
    return { ok: ozEach(c), unknown: bestEach(u), need: missingOf(u).includes("weight") };
  }, base);
  ok("1838 gold takes its weight", early.ok === 0.12094);
  ok("1834 gold: melt unknown, not face, needs attention", early.unknown == null && early.need);
  const edit = await p.evaluate((base) => { const d = { ...base, typeId: "washington-clad", metal: "Clad", paid: "", year: 1976 }; applySourceKind(d, "Pocket change"); return d.paid; }, base);
  ok("editing to Pocket change fills face value", String(edit) === "0.25" || Number(edit) === 0.25);
  const title = await p.evaluate(() => albumTitle({ brand: "Whitman", typeId: "morgan-dollar" }));
  ok("blank album name shows the coin type: " + title, title !== "Whitman" && title.startsWith("Whitman "));
  // stale price offer
  await p.route("https://api.gold-api.com/**", (rt) => rt.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ price: /XAG/.test(rt.request().url()) ? 60 : 2000 }) }));
  await p.evaluate(async () => { saveSettings({ spot: { silver: 30, gold: 2000, platinum: 2000, copper: 2000 }, spotUpdated: new Date().toISOString() }, true); store.mode = "local"; await fetchSpotPrices(false); store.mode = "memory"; go("home"); });
  await p.waitForTimeout(300);
  ok("Home asks about the far-off silver price", /Silver looks wrong: \$30\.00 vs live \$60\.00/.test(await p.textContent("main")));
  await p.click("[data-act=spotUseLive]"); await p.waitForTimeout(200);
  ok("Use live saves it and stamps silver", await p.evaluate(() => settings().spot.silver === 60 && !!settings().spotAt.silver));
  // envelope
  await p.evaluate(() => { go("boxes"); actions.boxNew(); });
  await p.fill("#boxForm [name=name]", "Env 1"); await p.check("#boxForm [name=locked]");
  await p.selectOption("#boxForm [name=type]", "envelope");
  ok("Envelope: Lockable cleared and hidden", await p.evaluate(() => !document.querySelector("#boxForm [name=locked]").checked && document.querySelector("#lockRow").hidden));
  await p.click("#boxForm button[type=submit]"); await p.waitForTimeout(300);
  ok("Envelope saves", await p.evaluate(() => allBoxes().some((x) => x.name === "Env 1" && x.look === "envelope" && !x.locked)));
  await p.evaluate(() => go("home")); await p.waitForTimeout(300);
  ok("Envelope draws on Home", await p.evaluate(() => !!document.querySelector(".sh-env")));
  // fill spots
  await p.evaluate(() => { const a = { kind: "album", id: "w", brand: "Whitman", number: "2", name: "W", typeId: "washington-clad", start: 1976, end: 1978, removed: [], createdAt: 1 }; a.slots = buildSlots("washington-clad", 1976, 1978); put("a_w", a); go("album-w"); actions.fillSpots({ dataset: { id: "w" } }); });
  await p.selectOption("#fillSourceSel", "Pocket change"); await p.check("#fillRows .fill-on >> nth=0"); await p.waitForTimeout(100);
  ok("Fill spots: ticking a row picks Circulated", await p.evaluate(() => document.querySelector("#fillRows .fill-grade").value === "__circ"));
  console.log("errors", errors); await b.close();
})();
