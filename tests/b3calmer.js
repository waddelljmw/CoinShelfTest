// B3: Fix them is calmer. V15 fold, V7 buttons, C5 Undo kept on the last coin.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(250);
  await ev(async () => { await saveCoin({ ...blankCoin(), id: "b1", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", grade: "", paid: "10", source: "Coin Shop" }); });
  await ev(() => { Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; fixupOpen("b1"); }); await wait();
  ok("V15: card stays, rest folds under 'Edit everything else'", await ev(() => !!document.querySelector("#fixCard [data-f=grade]") && !!document.querySelector(".fix-more:not([open])") && !document.querySelector(".fix-more").contains(document.querySelector("#fixCard"))));
  ok("V7: Skip hidden while the button reads Next", await ev(() => document.querySelector("#fixSkip").hidden));
  ok("V7: 'Done for now' replaces Stop; Stop asking sits under More", await ev(() => /Done for now/.test(document.querySelector("#fixCard").textContent) && /^More/.test(document.querySelector(".fix-stop summary").textContent) && !/>Stop</.test(document.querySelector("#fixCard").innerHTML)));
  await p.selectOption("#fixBoxes [data-f=grade]", "XF-40"); await wait();
  ok("C5: last coin's pick keeps Saved + Undo with All caught up", await ev(() => { const t = document.querySelector("#toast"); return !t.hidden && /All caught up/.test(t.textContent) && /Saved/.test(t.textContent) && /Undo/.test(t.textContent); }));
  await ev(() => document.querySelector("#toast [data-act=toastAction], #toast button").click()); await wait();
  ok("C5: Undo puts the grade back", await ev(() => !getCoin("b1").grade));
  ok("no page errors", errors.length === 0);
  await b.close();
})();
