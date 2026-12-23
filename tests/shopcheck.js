// Check value on a coin you don't own (search pop-up): owner/demo only, one lookup, nothing saved, no Use.
const { chromium } = require("./_compat");
const ok = (m, v, x) => console.log((v ? "ok   " : "FAIL ") + m + (!v && x !== undefined ? " " + JSON.stringify(x) : ""));
(async () => {
  const b = await chromium.launch();
  for (const owner of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    const errors = []; p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((o) => { if (o) localStorage.setItem("vc.owner", "1"); window.__bodies = [];
      window.fetch = async (u, init) => { if (String(u).includes("/api/check")) { window.__bodies.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ checkedAt: Date.now(), useOk: { numista: true }, numista: { status: "ok", value: 12.5, band: "VF", link: "https://en.numista.com/1" } }) }; } return { ok: false, status: 404, json: async () => null }; }; }, owner);
    await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
    await p.evaluate(() => { const t = COIN_TYPES.find((x) => /Morgan/.test(x.name)); const el = document.createElement("button"); el.dataset.t = t.id; el.dataset.y = "1881"; el.dataset.m = "S"; actions.lookupOpen(el); });
    await p.waitForTimeout(200);
    const has = await p.isVisible("#vcShop");
    if (!owner) { ok("not shown to everyone else", !has); await ctx.close(); continue; }
    ok("shown to the owner", has);
    ok("no Use button, nothing to save", await p.locator("#vcShop [data-act=vcUse]").count() === 0);
    await p.selectOption("#vcShopGrade", "VF-20");
    await p.click("#vcShop [data-act=vcCheck]"); await p.waitForTimeout(300);
    const txt = await p.textContent("#vcShop");
    ok("answer shown with price", /\$12\.50/.test(txt) && /VF/.test(txt), txt);
    ok("no Use, no My values, no rating words", !/My values|Good buy|Fair buy|Overpriced/i.test(txt) && await p.locator("#vcShop [data-act=vcUse]").count() === 0, txt);
    ok("no proof grades for a normal coin", !/PR-6/.test(txt));
    const body = await p.evaluate(() => window.__bodies[0]);
    ok("sent type, year, mint, grade only (no id)", body.coin.year === 1881 && body.coin.mint === "S" && body.coin.grade === "VF-20" && !("id" in body.coin), body);
    ok("no coin saved", await p.evaluate(() => ownedCoins().length === 0));
    // changing the grade drops the old answer
    await p.selectOption("#vcShopGrade", "XF-40"); await p.waitForTimeout(150);
    ok("grade change drops the old price", !/\$12\.50/.test(await p.textContent("#vcShop")));
    // not sure = lowest grade
    await p.selectOption("#vcShopGrade", ""); await p.click("#vcShop [data-act=vcCheck]"); await p.waitForTimeout(300);
    const b2 = await p.evaluate(() => window.__bodies[1]);
    ok("Not sure checks the lowest grade", b2.coin.grade === "G-4", b2);
    console.log("errors", JSON.stringify(errors)); await ctx.close();
  }
  await b.close();
})();
