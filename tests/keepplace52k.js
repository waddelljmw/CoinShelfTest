// Step 52k: picking something in the coin form redraws it without jumping; opening it starts at the top.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 640 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(250);
  const top = (s) => ev((s) => Math.round(document.querySelector(s).getBoundingClientRect().top), s);
  const y = () => ev(() => document.querySelector("#sheet .sheet").scrollTop);
  const open = () => ev(() => { document.querySelectorAll("#coinForm details").forEach((d) => { d.open = true; }); });
  const stays = async (name, sel, act) => {
    await ev((s) => document.querySelector(s).scrollIntoView({ block: "center" }), sel); await wait();
    const before = await top(sel); await act(sel); await wait();
    const after = await top(sel);
    ok(name + " (" + before + " -> " + after + ")", Math.abs(after - before) <= 3);
  };
  await ev(() => { openCoinForm(null); pickType("morgan-dollar"); }); await wait(); await open();
  ok("opening the form starts at the top", (await y()) === 0);
  await stays("Add coin: Kept in > New album", "#coinForm [data-kept]", (s) => p.selectOption(s, "__new"));
  await open();
  await stays("Add coin: Brand Dansco", "#coinForm [data-na=brand]", (s) => p.selectOption(s, "Dansco"));
  await stays("Add coin: Certified", "#coinForm [data-act=gmode][data-v=cert]", (s) => p.click(s));
  // "+ Add storage…" and back lands on Kept in
  await p.selectOption("#coinForm [data-kept]", "b:__add"); await wait();
  await ev(() => actions.boxBack()); await wait();
  ok("back from Add storage lands on Kept in", await ev(() => { const r = document.querySelector("#coinForm [data-kept]").getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }));
  // Edit coin
  await ev(async () => { closeSheet(); if (!document.querySelector("#sheet").hidden) closeSheet(); await saveCoin({ ...blankCoin(), id: "e1", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921 }); openCoinForm("e1"); }); await wait();
  ok("Edit coin opens at the top", (await y()) === 0);
  await open();
  await stays("Edit coin: Certified", "#coinForm [data-act=gmode][data-v=cert]", (s) => p.click(s));
  // Needs Attention card
  await ev(() => { closeSheet(); if (!document.querySelector("#sheet").hidden) closeSheet(); go("home"); }); await wait();
  await ev(() => actions.needFix({ dataset: {} })); await wait();
  if (await ev(() => !document.querySelector("#sheet").hidden && !!document.querySelector("#coinForm [data-act=srcChip]"))) await stays("Fix them card: Where from chip", "#coinForm [data-act=srcChip]", (s) => p.click("#coinForm [data-act=srcChip] >> nth=0"));
  await ev(() => { closeSheet(); if (!document.querySelector("#sheet").hidden) closeSheet(); });
  await p.click("#menuBtn"); await p.click("#menu [data-act=openFeedback]"); await wait();
  ok("menu Send feedback asks Problem or Idea", await ev(() => document.querySelectorAll("#sheet [data-act=reportProblem], #sheet [data-act=suggestIdea]").length === 2 && document.querySelector("#menu").hidden));
  await ev(() => { window.__u = ""; window.openMail = (u) => { window.__u = u; }; });
  await p.click("#sheet [data-act=reportProblem]");
  ok("A problem opens the email to the feedback address", await ev(() => window.__u.startsWith("mailto:coinappfeedback@gmail.com?subject=Problem")));
  console.log("errors", errors);
  await b.close();
})();
