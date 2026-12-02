// Step 47d: a star on each coin-page photo makes it the main photo (Undo puts it back); a hint line under the Needs Attention buttons.
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (f) => p.evaluate(f);
  const px = (c) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="${c}"/></svg>`);
  await p.evaluate((ph) => saveCoin({ ...blankCoin(), id: "p1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "MS-63", photos: ph.map((u) => ({ url: u })) }), [px("red"), px("blue"), px("green")]);
  await ev(() => go("coin-p1")); await p.waitForTimeout(200);
  ok("first photo shows a filled star, others a button", (await p.$$(".ph-star.on")).length === 1 && (await p.$$("button.ph-star")).length === 2);
  const before = await ev(() => getCoin("p1").photos.map((x) => x.url));
  await p.click("button.ph-star[data-i='2']"); await p.waitForTimeout(200);
  const after = await ev(() => getCoin("p1").photos.map((x) => x.url));
  ok("tapped photo becomes the main photo, others keep their order", after[0] === before[2] && after[1] === before[0] && after[2] === before[1]);
  ok("star tap target is 44px", await ev(() => { const r = document.querySelector("button.ph-star").getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }));
  await p.click(".toast button"); await p.waitForTimeout(200);
  ok("Undo puts the order back", JSON.stringify(await ev(() => getCoin("p1").photos.map((x) => x.url))) === JSON.stringify(before));
  await ev(() => saveCoin({ ...getCoin("p1"), photos: getCoin("p1").photos.slice(0, 1) })); await ev(() => go("coin-p1")); await p.waitForTimeout(150);
  ok("one photo: no star", !(await p.$(".ph-star")));
  // Needs Attention hint
  await ev(() => { saveCoin({ ...blankCoin(), id: "n1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "" }); actions.fixupStart(); }); await p.waitForTimeout(300);
  ok("hint under Skip / Don't ask again", /Skip = ask later\. Don't ask again = never; Ask again on the coin's page undoes it\./.test(await p.textContent("#sheet")));
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
