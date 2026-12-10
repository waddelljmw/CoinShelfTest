// B2 PR 2 (held look-changes; Backup stays where it was, his call 12-10): menu "more" fade, My Coins coins first at big text, For sale rows wrap.
const { chromium } = require("./_compat");
const ok = (name, v) => { console.log((v ? "ok   " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 740 } });
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    put("c_a", { ...blankCoin(), id: "a", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1880, grade: "VF-20", value: "40", qty: 1, status: "owned", stage: "forsale", ask: "55", cost: "20" });
    go("coins");
  }); await p.waitForTimeout(300);
  ok("Backup stays right above Options", await p.evaluate(() => { const k = [...document.querySelectorAll("#menu > button")].map((x) => x.id || x.dataset.go || x.dataset.act); return k.indexOf("menuBackup") === k.indexOf("options") - 1; }));
  ok("Help stays near the bottom", await p.evaluate(() => { const k = [...document.querySelectorAll("#menu > button")].map((x) => x.dataset.act); return k.indexOf("openHelp") >= k.length - 4; }));
  await p.evaluate(() => { put("settings", { ...settings(), textSize: "xl" }); applyTextSize(); }); await p.click("#menuBtn"); await p.waitForTimeout(200);
  ok("big text: '▾ more' shows when items are below the edge", await p.evaluate(() => !document.querySelector("#menuMore").hidden));
  await p.evaluate(() => { const m = document.querySelector("#menu"); m.scrollTop = m.scrollHeight; m.dispatchEvent(new Event("scroll")); });
  ok("at the bottom '▾ more' hides", await p.evaluate(() => document.querySelector("#menuMore").hidden));
  await p.evaluate(() => { closeMenu(); go("home"); go("coins"); }); await p.waitForTimeout(300);
  ok("big text: types folded under Types (n)", await p.evaluate(() => !!document.querySelector("details.fam-types > summary") && /Types \(\d+\)/.test(document.querySelector("details.fam-types > summary").textContent)));
  ok("big text: first coin starts on the first screen", await p.evaluate(() => { const r = document.querySelector(".coin-row"); return !!r && r.getBoundingClientRect().top < innerHeight; }));
  await p.evaluate(() => { put("settings", { ...settings(), textSize: "normal" }); applyTextSize(); go("home"); go("coins"); }); await p.waitForTimeout(300);
  ok("Normal text: no fold", !(await p.$("details.fam-types")));
  await b.close();
})();
