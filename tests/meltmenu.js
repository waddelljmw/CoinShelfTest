// The Melt Table is a menu item under Coin Value and opens the melt page.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  const ok = (n, c) => console.log((c ? "ok   " : "FAIL ") + n);
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.click("#menuBtn");
  const items = await p.$$eval("#menu button", (x) => x.filter((e) => !e.hidden).map((e) => e.textContent.trim()));
  const i = items.indexOf("Coin Value");
  ok("Melt Table sits under Coin Value", items[i + 1] === "Insurance Report" && items[i + 2] === "Melt Table");
  await p.click('#menu [data-go=melt]'); await p.waitForTimeout(300);
  ok("opens the melt page", /melt/i.test(await p.textContent("main")));
  const txt = async () => await p.textContent("main");
  ok("opens on Silver", /90% silver/.test(await txt()) && !/Saint-Gaudens/.test(await txt()));
  await p.click('[data-act=meltMetal][data-v=gold]'); await p.waitForTimeout(200);
  ok("gold view lists classic gold", /Saint-Gaudens \$20 Gold/.test(await txt()) && /90% gold/.test(await txt()) && /Double eagles/.test(await txt()));
  ok("gold view lists bullion", /Modern bullion/.test(await txt()) && /1 oz gold/.test(await txt()));
  ok("early gold left off", !/Early \$5/.test(await txt()));
  ok("asks for gold price when none", /Set the gold price first/.test(await txt()));
  await p.evaluate(() => { saveSettings({ spot: { ...(settings().spot || {}), gold: 4000 } }); }); await p.click('[data-act=meltMetal][data-v=gold]').catch(() => {}); await p.evaluate(() => render()); await p.waitForTimeout(200);
  ok("saint-gaudens melt = 0.9675 oz x price", /\$3,870\.00/.test(await txt()));
  await p.click('[data-act=meltMetal][data-v=silver]'); await p.waitForTimeout(200);
  ok("back to silver", /90% silver/.test(await txt()));
  ok("no page errors", errors.length === 0);
  console.log("errors", errors);
  await b.close();
})();
