// Lab-only check (no server): loads the app from file, adds the lab's checkvalue.js, stubs the server. Run from the repo root: node lab/tests/shopcheck-lab.js
const { chromium } = require("playwright");
const ok = (m, v, x) => console.log((v ? "ok   " : "FAIL ") + m + (!v && x !== undefined ? " " + JSON.stringify(x) : ""));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => { window.__bodies = []; window.fetch = async (u, init) => { if (String(u).includes("/api/check")) { window.__bodies.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ checkedAt: Date.now(), useOk: { numista: true }, numista: { status: "ok", value: 12.5, band: "VF", link: "https://en.numista.com/1" } }) }; } return { ok: false, status: 404, json: async () => null }; }; });
  await p.goto("file://" + require("path").resolve(__dirname, "../../index.html")); await p.waitForTimeout(400);
  await p.addScriptTag({ path: require("path").resolve(__dirname, "../app/checkvalue.js") }); await p.waitForTimeout(200);
  await p.evaluate(() => { const t = COIN_TYPES.find((x) => /Morgan/.test(x.name)); const el = document.createElement("button"); el.dataset.t = t.id; el.dataset.y = "1881"; el.dataset.m = "S"; actions.lookupOpen(el); });
  await p.waitForTimeout(200);
  ok("shown", await p.isVisible("#vcShop"));
  await p.selectOption("#vcShopGrade", "VF-20"); await p.click("#vcShop [data-act=labCheck]"); await p.waitForTimeout(300);
  const txt = await p.textContent("#vcShop");
  ok("price shown", /\$12\.50/.test(txt), txt);
  ok("no Use", await p.locator("#vcShop [data-act=labUse]").count() === 0);
  ok("no proof grades", !/PR-6/.test(txt));
  const body = await p.evaluate(() => window.__bodies[0]);
  ok("year, mint, grade sent; no id", body.coin.year === 1881 && body.coin.mint === "S" && body.coin.grade === "VF-20" && !("id" in body.coin), body);
  ok("no coin saved", await p.evaluate(() => ownedCoins().length === 0));
  await p.selectOption("#vcShopGrade", ""); await p.click("#vcShop [data-act=labCheck]"); await p.waitForTimeout(300);
  ok("Not sure = G-4", (await p.evaluate(() => window.__bodies[1])).coin.grade === "G-4");
  console.log("errors", JSON.stringify(errors)); await b.close();
})();
