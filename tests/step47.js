// Step 47: saved-data bundle — copper color (RD/RB/BN), cameo on proofs, OGP, Toned, main photo, Don't ask again.
// All are optional fields: a coin without them means "not set", so old coins and old backups need no conversion.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const base = { kind: "coin", status: "owned", qty: 1, gradeMode: "raw" };
    const cu = { ...base, id: "a", typeId: "lincoln-wheat", year: 1955, grade: "MS-65", cuColor: "RD" };
    const steel = { ...cu, id: "b", year: 1943, metal: "Steel" };
    const pf = { ...base, id: "c", typeId: "lincoln-memorial-copper", year: 1964, grade: "PR-69", cameo: "deep" };
    const ngc = { ...pf, id: "d", gradeMode: "cert", service: "NGC", cuColor: "RD", cameo: "deep" };
    const pcgs = { ...ngc, id: "e", service: "PCGS", cameo: "cam" };
    const ms = { ...cu, id: "f", cameo: "deep" }; // cameo only on proofs
    const mo = { ...base, id: "g", typeId: "morgan-dollar", year: 1881, mint: "S", grade: "MS-63", ogp: true, toned: true, cuColor: "RD" }; // no copper color on silver
    return { cu: gradeText(cu), steel: gradeText(steel), pf: gradeText(pf), ngc: gradeText(ngc), pcgs: gradeText(pcgs), ms: gradeText(ms), mo: gradeText(mo),
      cuOk: hasCopperColor(cu), steelOk: hasCopperColor(steel) };
  });
  ok("copper color after the grade: Raw MS-65 RD", r.cu === "Raw MS-65 RD");
  ok("1943 steel cent has no copper color", !r.steelOk && r.steel === "Raw MS-65");
  ok("raw proof cameo: Raw PR-69 DCAM", r.pf === "Raw PR-69 DCAM");
  ok("NGC top cameo reads UCAM, color first", r.ngc === "NGC PR-69 RD UCAM");
  ok("PCGS cameo: PCGS PR-69 RD CAM", r.pcgs === "PCGS PR-69 RD CAM");
  ok("no cameo on a Mint State grade", r.ms === "Raw MS-65 RD");
  ok("OGP and Toned show; no copper color on silver", r.mo === "Raw MS-63 · OGP · Toned");

  // Form: fields appear only where they fit, and save cleanly.
  await p.evaluate(() => {
    put("c_m1", { kind: "coin", id: "m1", status: "owned", qty: 1, gradeMode: "raw", typeId: "lincoln-memorial-copper", typeName: "Lincoln Memorial Cent", family: "Lincoln cent", denom: "1C",
      year: 1964, grade: "PR-67", price: 2, paid: "2", source: "Gift", photos: [{ url: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }, { url: "data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACw=" }], createdAt: 1 });
    openCoinForm("m1");
  });
  await p.waitForSelector("#coinForm");
  ok("copper color and cameo choices show on a proof cent", await p.isVisible("[data-f=cuColor]") && await p.isVisible("[data-f=cameo]"));
  await p.selectOption("[data-f=cuColor]", "RD"); await p.waitForTimeout(100);
  await p.selectOption("[data-f=cameo]", "deep"); await p.waitForTimeout(100);
  await p.evaluate(() => { const o = document.querySelector("[data-fcheck=ogp]"); o.click(); });
  const firstBefore = await p.evaluate(() => draft.photos[1].url);
  await p.evaluate(() => document.querySelector("[data-act=mainPhoto]").click()); await p.waitForTimeout(100);
  ok("Use as main moves that photo first", await p.evaluate((u) => draft.photos[0].url === u, firstBefore));
  await p.evaluate(() => document.querySelector("#coinForm button[type=submit]").click()); await p.waitForTimeout(400);
  const saved = await p.evaluate(() => getCoin("m1"));
  ok("saved: cuColor RD, cameo deep, ogp, main photo first", saved.cuColor === "RD" && saved.cameo === "deep" && saved.ogp === true && saved.photos[0].url === firstBefore && saved.photos.length === 2);
  ok("unticked marks aren't stored", !("toned" in saved) && !("noNag" in saved));

  // Changing the grade away from a proof drops the cameo on save.
  await p.evaluate(() => openCoinForm("m1")); await p.waitForSelector("#coinForm");
  await p.evaluate(() => { draft.grade = "MS-64"; }); await p.evaluate(() => document.querySelector("#coinForm button[type=submit]").click()); await p.waitForTimeout(400);
  ok("cameo dropped when the grade is no longer a proof", !("cameo" in (await p.evaluate(() => getCoin("m1")))));

  // Don't ask again.
  await p.evaluate(() => { put("c_n1", { kind: "coin", id: "n1", status: "owned", qty: 1, typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", family: "Lincoln cent", denom: "1C", year: 1914, mint: "D", createdAt: 2 }); });
  const before = await p.evaluate(() => needInfoCoins().some((c) => c.id === "n1"));
  await p.evaluate(() => { closeSheet(); actions.fixupStart(); for (let i = 0; i < 5 && draft && draft.id !== "n1"; i++) actions.fixupSkip(); });
  await p.waitForTimeout(200);
  await p.click("#fixCard .fix-stop summary");
  ok("Don't ask again button shows in the Needs attention run", (await p.evaluate(() => draft.id)) === "n1" && await p.isVisible("[data-act=fixupNoNag]"));
  await p.evaluate(() => actions.fixupNoNag()); await p.waitForTimeout(300);
  ok("coin leaves Needs attention", before && !(await p.evaluate(() => needInfoCoins().some((c) => c.id === "n1"))) && (await p.evaluate(() => getCoin("n1").noNag)) === true);
  ok("totals still count it as an estimate", await p.evaluate(() => valueGapCoins().some((c) => c.id === "n1")));
  await p.evaluate(() => { fixup.on = false; closeSheet(); actions.askAgain({ dataset: { id: "n1" } }); });
  ok("Ask again brings it back", await p.evaluate(() => !getCoin("n1").noNag && needInfoCoins().some((c) => c.id === "n1")));

  // 4-box: the new marks survive a backup and restore into a fresh scratch copy; totals unchanged.
  const tot = () => p.evaluate(() => JSON.stringify([countedCoins().length, sum(countedCoins(), (c) => (bestEach(c) || 0) * qtyOf(c))]));
  await p.evaluate(() => { const c = getCoin("m1"); saveCoin({ ...c, toned: true, noNag: true }); });
  const t0 = await tot(), bk = await p.evaluate(async () => buildBackup());
  require("fs").writeFileSync("/tmp/cc-step47.json", JSON.stringify(bk));
  const q = await b.newPage({ viewport: { width: 390, height: 844 } }); await q.goto("file://" + path.resolve(__dirname, "../index.html") + "?x=2"); await q.waitForTimeout(300);
  await q.evaluate(() => { allCoins().forEach((c) => store.docs.delete("c_" + c.id)); });
  await q.evaluate(() => openBackupSheet()); await q.waitForTimeout(100); await q.setInputFiles("#restoreFile", "/tmp/cc-step47.json"); await q.waitForTimeout(300);
  if (await q.isVisible("[data-act=confirmOk]")) { await q.click("[data-act=confirmOk]"); await q.waitForTimeout(800); }
  const m = await q.evaluate(() => getCoin("m1"));
  ok("backup + restore keeps the new marks", m && m.cuColor === "RD" && m.ogp === true && m.toned === true && m.noNag === true);
  ok("totals match after restore", (await q.evaluate(() => JSON.stringify([countedCoins().length, sum(countedCoins(), (c) => (bestEach(c) || 0) * qtyOf(c))]))) === t0);
  ok("data version unchanged (no conversion needed)", await p.evaluate(() => DATA_VERSION === 2));

  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
