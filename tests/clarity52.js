// Step 52: Start here, help topic, menu lines, demo banner, Filter buttons pinned, Fill spots rows and Where from, Skip guide.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 740 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(300);
  const text = (s) => ev((s) => (document.querySelector(s) || {}).textContent || "", s);
  const inView = (s) => ev((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }, s);
  await ev(() => go("home")); await wait();
  const w = await text(".welcome");
  ok("welcome says Start here and the values line", w.includes("Start here") && w.includes("Values start at melt") && w.includes("Load your own values"));

  await ev(() => actions.guideStart()); await wait();
  await ev(() => actions.guideSkip()); await ev(() => actions.guideSkip()); await wait();
  ok("Skip guide closes the empty Add coin box", await ev(() => document.querySelector("#sheet").hidden));
  await ev(() => actions.guideStart()); await wait();
  await ev(() => { draft.year = 1921; actions.guideSkip(); actions.guideSkip(); }); await wait();
  ok("typed something: the box stays", await ev(() => !document.querySelector("#sheet").hidden));
  await ev(() => closeSheet()); await wait();

  await p.click("#menuBtn");
  ok("no For sale line when nothing is for sale", await ev(() => document.querySelector("#menuForsale").hidden));
  await p.click("#menu [data-act=openHelp]"); await wait();
  ok("menu Help opens the Help section", (await text("#view")).includes("How coins, albums and storage fit together") && await ev(() => document.querySelector("#menu").hidden));

  await ev(async () => { await saveCoin({ ...blankCoin(), id: "s", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", stage: "forsale" }); go("home"); }); await wait();
  await p.click("#menuBtn");
  ok("For sale line shows when something is for sale", await ev(() => !document.querySelector("#menuForsale").hidden));
  await p.click("#menuForsale"); await wait();
  ok("it opens the For sale list", await ev(() => location.hash === "#forsale"));

  await ev(() => go("coins")); await wait();
  await ev(() => openFilterPanel()); await wait();
  ok("Show results is on screen without scrolling", await inView("#sheet [data-act=fltApply]"));
  await ev(() => closeSheet()); await wait();

  await ev(async () => { const a = { kind: "album", id: "x", name: "Quarters", typeId: "washington-clad", start: 1976, end: 1978, removed: [], createdAt: 1 }; a.slots = buildSlots("washington-clad", 1976, 1978); await put("a_x", a); openFillAlbum("x"); }); await wait();
  ok("Grade and price fit on a narrow phone", await inView("#fillRows .fill-grade") && await inView("#fillRows .fill-paid"));
  await p.selectOption("#fillSourceSel", "Coin Show");
  ok("dropdown sets Where from", (await p.inputValue("#fillSource")) === "Coin Show" && await ev(() => document.querySelector("#fillSource").hidden));
  await p.selectOption("#fillSourceSel", "__other");
  await p.fill("#fillSource", "Flea market find");
  await p.click("[data-act=fillMode][data-v=total]"); await wait();
  ok("own words survive a redraw", (await p.inputValue("#fillSource")) === "Flea market find" && (await p.inputValue("#fillSourceSel")) === "__other");

  await p.goto("file://" + path.resolve(__dirname, "../index.html") + "?demo"); await wait();
  ok("demo banner wording", (await text("#banner")).includes("PRACTICE DEMO: these aren't your real coins, and nothing you add is saved."));
  ok("no page errors", !errors.length); if (errors.length) console.log(errors);
  await b.close();
})();
