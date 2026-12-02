// Step 59: modern and classic commemoratives + more bullion sizes (catalog only).
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  await p.evaluate(() => saveSettings({ spot: { silver: 30, gold: 2000, platinum: 1000, copper: null } }, true));
  await p.click("#fab"); await p.fill("#typeSearch", "bill of rights"); await p.waitForTimeout(200);
  const list = await p.$$eval("#typeList button[data-act=pickType]", (bs) => bs.map((x) => x.dataset.id || x.dataset.v || x.textContent));
  ok("'bill of rights' finds the silver commemorative half (" + list.length + ")", list.length >= 1 && /commem-half-silver|Commemorative Half Dollar \(silver\)/.test(list.join("|")));
  const r = await p.evaluate(() => {
    const t = (id) => TYPE_BY_ID[id];
    const types = ["commem-half-silver", "commem-half-clad", "commem-gold-5", "commem-gold-10", "classic-commem-half", "isabella-quarter", "lafayette-dollar", "classic-commem-gold-1", "classic-commem-2-5", "platinum-eagle-half", "platinum-eagle-quarter", "platinum-eagle-tenth", "gold-buffalo-half", "gold-buffalo-quarter", "gold-buffalo-tenth", "first-spouse", "atb-5oz", "uhr-double-eagle"];
    return {
      all: types.every((id) => t(id) && ID_CODES[id]), codes: new Set(Object.values(ID_CODES)).size === Object.values(ID_CODES).length,
      half93: t("commem-half-silver").start <= 1993 && t("commem-half-silver").mints.includes("S") && t("commem-half-silver").proofMints.includes("S"),
      melt: Math.round(meltEach({ typeId: "commem-half-silver", metal: "Silver", oz: String(t("commem-half-silver").oz), qty: 1 }) * 100) / 100,
      clad: t("commem-half-clad").melt === null, fives: t("commem-gold-5").oz === 0.24187,
    };
  });
  ok("all 18 new types have an ID code; codes unique", r.all && r.codes);
  ok("1993 proof S fits the silver half", r.half93);
  ok("silver half melt follows silver (0.36169 oz x $30 = " + r.melt + ")", Math.abs(r.melt - 10.85) < 0.02);
  ok("clad half has no melt; $5 gold weight", r.clad && r.fives);
  await p.click("#typeList button[data-act=pickType] >> nth=0"); await p.waitForTimeout(200);
  ok("picking it fills metal and silver weight", await p.evaluate(() => draft.typeId === "commem-half-silver" && draft.metal === "Silver" && Math.abs(+draft.oz - 0.36169) < 1e-6));
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
