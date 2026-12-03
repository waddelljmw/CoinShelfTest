// Step 49e: a buy date is not an inherit date. Crossing the Inherited line clears it (Put back / leave question / Undo); other changes keep it.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 760 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(300);
  await ev(async () => {
    await saveSettings({ inheritances: [{ id: "ih1", from: "Aunt", date: "", earlier: [], valueWhen: "" }], inhDefault: "ih1" });
    for (const id of ["k1", "k2"]) await saveCoin({ ...blankCoin(), id, typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", grade: "VF-20", paid: "30", source: "Coin Shop", acquired: "2024-03-05" });
  });
  const chip = (v) => p.click(`.src-chips [data-v="${v}"]`).then(wait);
  const date = () => ev(() => draft.acquired);
  await ev(() => openCoinForm("k1")); await wait();
  await chip("eBay"); ok("other Where from changes keep the date", (await date()) === "2024-03-05");
  await chip("Inherited");
  ok("into Inherited clears it", (await date()) === "");
  ok("note with the old date and Put back", /Old date cleared \(was 2024-03-05\)/.test(await p.textContent("#coinForm .acq-cut")));
  ok("box reads Date inherited", /Date inherited/.test(await p.textContent("#coinForm")));
  await chip("eBay"); ok("back out before saving brings the buy date back", (await date()) === "2024-03-05");
  await chip("Inherited"); await ev(() => document.querySelector("#coinForm .acq-cut [data-act=inhDateBack]").click()); await wait();
  ok("Put back", (await date()) === "2024-03-05" && !(await ev(() => document.querySelector(".acq-cut"))));
  await chip("eBay"); await chip("Inherited");
  await ev(() => saveDraft()); await wait();
  ok("saved without the old date, so it is asked", await ev(() => !getCoin("k1").acquired && !getCoin("k1")._acqCut && missingOf(getCoin("k1")).includes("inherit date")));
  // leaving a saved inherited coin
  await ev(async () => { closeSheet(); await saveCoin({ ...getCoin("k1"), acquired: "2019-06-01" }); openCoinForm("k1"); }); await wait();
  await chip("eBay"); ok("saved inherited: date stays until the question", (await date()) === "2019-06-01");
  await ev(() => saveDraft()); await wait();
  ok("leave question names the date", /date inherited \(2019-06-01\) is cleared/i.test(await p.textContent("body")));
  await p.click("[data-act=inhLeaveOk]"); await wait();
  ok("leaving clears the inherit date (52i: Put back as yours, ticked, brings the old buy date back)", await ev(() => getCoin("k1").source === "eBay" && getCoin("k1").acquired === "2024-03-05" && !getCoin("k1").prior));
  // Select > Mark inherited
  await ev(() => { closeSheet(); go("coins"); }); await wait();
  await ev(() => { listState.sel = new Set(["k2"]); render(); inhMarkSheet("ih1"); }); await wait();
  await p.click("[data-act=inhMarkGo]"); await wait();
  ok("Mark inherited clears the buy date", await ev(() => getCoin("k2").source === "Inherited" && !getCoin("k2").acquired));
  await ev(() => actions.fltUndo()); await wait();
  ok("one Undo puts it back", await ev(() => getCoin("k2").source === "Coin Shop" && getCoin("k2").acquired === "2024-03-05"));
  // Just the cost names the coin
  await ev(async () => { closeSheet(); await saveCoin({ ...getCoin("k2"), paid: "" }); Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; fixupOpen("k2"); }); await wait();
  await p.click("#fixCard .fix-stop summary"); await p.click("#fixCard [data-act=fixupNoCost]"); await wait();
  ok("message names the coin, with Undo", /1921-S .*won't ask the cost.*Undo/.test(await p.textContent("#toast")));
  // demo: one inherited coin with no date, and it is easy to reach
  await p.goto("file://" + path.resolve(__dirname, "../index.html") + "?demo=full"); await p.waitForTimeout(1500);
  const q = await ev(() => { Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; const l = fixupQueue(); return { at: l.findIndex((c) => isInherited(c) && needsOf(c).includes("inherit date")), n: l.length, label: l.filter(isInherited).map(labelOf) }; });
  console.log("demo queue", q);
  ok("Fix them opens on an inherited coin missing its date", q.at === 0);
  ok("no page errors", !errors.length); if (errors.length) console.log(errors);
  await b.close();
})();
