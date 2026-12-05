// Step 52j: earlier-owner box fills when Inherited is picked; "Make it mine again"; Next vs Save + next in Needs Attention.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(300);
  const make = (o) => ev(async (o) => { await saveCoin({ ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", grade: "VF-20", paid: "35.50", seller: "Shop", source: "Coin Shop", acquired: "2025-01-02", ...o }); }, o);
  const val = (f) => ev((f) => (document.querySelector(`#sheet [data-f=${f}]`) || {}).value, f);

  await make({ id: "a" });
  await ev(() => { openCoinForm("a"); draft._srcMore = true; renderCoinForm(); });
  await p.click("#sheet [data-act=srcChip][data-v=Inherited]"); await wait();
  ok("box filled before Save", await val("_pPaid") === "35.50" && await val("_pWhere") === "Coin Shop" && await val("_pDate") === "2025-01-02" && await val("_pSeller") === "Shop");
  await p.click("#sheet [data-act=srcChip][data-v='Coin Shop']"); await wait();
  ok("switching back empties what was filled", await ev(() => !draft._pPaid && !draft._pWhere));
  await p.click("#sheet [data-act=srcChip][data-v=Inherited]"); await wait();
  await ev(() => saveDraft()); await wait();
  let a = await ev(() => getCoin("a"));
  ok("saved: moved, offered back", a.prior.moved === true && num2(a.prior.paid) === 35.5 && a.prior.where === "Coin Shop" && !a.paid);
  function num2(v) { return Number(v); }

  await make({ id: "w", paid: "", seller: "" });
  await ev(() => { openCoinForm("w"); pickSource(draft, "Inherited"); renderCoinForm(); saveDraft(); }); await wait();
  ok("only old source and date: still counts as moved", await ev(() => getCoin("w").prior.moved === true));

  await ev(() => { closeSheet(); go("coin-a"); }); await wait();
  await p.click("#view [data-act=inhMine]"); await wait();
  a = await ev(() => getCoin("a"));
  ok("one tap: mine again", a.source === "Coin Shop" && Number(a.paid) === 35.5 && a.seller === "Shop" && a.acquired === "2025-01-02" && !a.prior && !a.inhId);
  await p.click("#toast button"); await wait();
  a = await ev(() => getCoin("a"));
  ok("Undo: inherited again with the box", a.source === "Inherited" && !a.paid && a.prior && a.prior.moved === true && a.prior.where === "Coin Shop" && !a.acquired);

  await make({ id: "n", source: "Inherited", paid: "", seller: "", acquired: "1968", prior: { paid: "3" } });
  await ev(() => go("coin-n")); await wait();
  ok("no button when the info was never his", !(await p.$("#view [data-act=inhMine]")));

  // Needs Attention
  await ev(() => ["a", "w", "n"].forEach((id) => remove("c_" + id)));
  await make({ id: "g1", grade: "", paid: "" });
  await make({ id: "g2", grade: "", paid: "" });
  const words = () => ev(() => [...new Set([...document.querySelectorAll("#coinForm button[type=submit]")].map((x) => x.textContent))].join("|"));
  await ev(() => { closeSheet(); Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; fixupNext(); }); await wait();
  const first = await ev(() => draft.id);
  ok("unchanged: every button says Next", await words() === "Next \u2192");
  await p.fill("#fixBoxes [data-f=paid]", "4"); await wait();
  ok("typed: Save + next", await words() === "Save + next");
  await p.fill("#fixBoxes [data-f=paid]", ""); await wait();
  ok("cleared again: Next", await words() === "Next \u2192");
  const was = await ev((id) => JSON.stringify(getCoin(id)), first);
  await p.click("#fixCard button[type=submit]"); await wait();
  ok("Next moves on and saves nothing", await ev(({ id, was }) => draft.id !== id && JSON.stringify(getCoin(id)) === was, { id: first, was }));
  const second = await ev(() => draft.id);
  await p.fill("#fixBoxes [data-f=paid]", "4"); await p.click("#fixCard button[type=submit]"); await wait();
  ok("Save + next saves", await ev((id) => getCoin(id).paid === "4", second));

  ok("no page errors", !errors.length); if (errors.length) console.log(errors);
  await b.close();
})();
