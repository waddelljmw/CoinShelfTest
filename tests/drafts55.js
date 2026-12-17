// Step 55 (idea 62): typing on Add/Edit coin forms survives a closed app. Never in coin records or backups, never from ?demo.
// Idea 111: delete buttons are small.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => {
  const u = q.url.split("?")[0];
  fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } if (u.endsWith(".js")) r.setHeader("content-type", "text/javascript"); r.end(d); });
}).listen(20004);
const SHOTS = process.env.SHOTS;
(async () => {
  const b = await chromium.launch();
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  let p;
  const open = async (q) => { p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message)); await p.goto("http://localhost:20004/" + (q || "")); await p.waitForFunction((m) => store.mode === m, q ? "demo" : "local", { timeout: 20000 }); await p.waitForTimeout(500); };
  const reopen = async (q) => { await p.close({ runBeforeUnload: false }); await open(q); }; // a new tab = the app was closed (sessionStorage is gone)
  const ev = (f, a) => p.evaluate(f, a);
  const kept = () => ev(() => localStorage.getItem("coinDraftKept"));
  await open();
  await ev(() => put("c_x", { ...blankCoin(), id: "x", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1921, grade: "VF-20", notes: "old" }));
  await p.waitForTimeout(300);

  // Add form
  await p.click("#fab"); await p.fill("#typeSearch", "morgan"); await p.click("#typeList button[data-act=pickType] >> nth=0");
  await p.fill("[data-f=year]", "1881"); await p.waitForTimeout(150);
  ok("typing on Add is kept", /1881/.test((await kept()) || ""));
  await reopen();
  ok("closed and reopened: the new coin comes back", await ev(() => !!document.querySelector("#coinForm") && draft._isNew && String(draft.year) === "1881"));
  ok("it is not a saved coin", await ev(() => ownedCoins().length === 1));
  await ev(() => dismissSheet()); await p.waitForTimeout(300); // tap outside / Back
  ok("closing it still asks first", /Discard/.test(await p.innerText("body")));
  await p.click("[data-act=discardYes]"); await p.waitForTimeout(200);
  ok("Discard forgets it", (await kept()) === null);

  // Edit form
  await ev(() => openCoinForm("x")); await p.waitForTimeout(200);
  ok("opening Edit without typing keeps nothing", (await kept()) === null);
  await p.fill("#coinForm [data-f=year]", "1922"); await p.waitForTimeout(150);
  await reopen();
  ok("closed and reopened: the edit comes back", await ev(() => !!document.querySelector("#coinForm") && !draft._isNew && String(draft.year) === "1922"));
  ok("the saved coin is untouched", await ev(() => getCoin("x").year === 1921));
  ok("a backup holds no draft", await ev(() => ![...store.docs.keys()].some((k) => /draft/i.test(k))));

  // The coin changed meanwhile: old typing is dropped, never laid over the newer coin
  await ev(() => put("c_x", { ...getCoin("x"), notes: "newer" })); await p.waitForTimeout(300);
  await reopen();
  ok("coin changed since: nothing comes back", await ev(() => !document.querySelector("#coinForm") && getCoin("x").notes === "newer") && (await kept()) === null);

  // The coin changes while the form is still open, then the app closes: still dropped
  await ev(() => openCoinForm("x")); await p.fill("#coinForm [data-f=year]", "1904"); await p.waitForTimeout(150);
  await ev(() => put("c_x", { ...getCoin("x"), notes: "newest" })); await p.waitForTimeout(300);
  await reopen();
  ok("changed while the form was open: old typing never comes back", await ev(() => !document.querySelector("#coinForm") && getCoin("x").notes === "newest"));

  // A second window brings the typing back; the first saves; the second must not write over it
  await ev(() => openCoinForm("x")); await p.fill("#coinForm [data-f=year]", "1904"); await p.waitForTimeout(150);
  const first = p;
  await open();
  ok("second window picks up the typing", await ev(() => !!draft && String(draft.year) === "1904"));
  await first.evaluate(() => { draft.notes = "first window wins"; saveDraft(); }); await first.waitForTimeout(400);
  await ev(() => saveDraft()); await p.waitForTimeout(400);
  ok("second window refuses to save over it", /changed in another window/.test(await p.innerText("#toast")) && await first.evaluate(() => idb("docs", "readonly", (st) => st.get("c_x")).then((c) => c.notes === "first window wins")));
  await ev(() => closeSheet()); await first.close();
  await reopen();
  ok("a brought-back edit still saves normally", await (async () => { await ev(() => openCoinForm("x")); await p.fill("#coinForm [data-f=year]", "1903"); await p.waitForTimeout(150); await reopen(); await ev(() => saveDraft()); await p.waitForTimeout(400); return ev(() => String(getCoin("x").year) === "1903" && !localStorage.getItem("coinDraftKept")); })());

  // A photo on a kept form isn't swept away
  await ev(() => { localStorage.setItem("coinDraftKept", JSON.stringify({ at: Date.now(), d: { ...blankCoin(), _isNew: true, photos: [{ lid: "pkeepme" }] }, base: "" })); });
  ok("kept form's photo counts as in use", await ev(() => photoIdsInUse().has("pkeepme")));

  // ?demo never reads or removes the real draft
  const real = await kept();
  await reopen("?demo");
  ok("demo does not open the real draft", await ev(() => !document.querySelector("#coinForm")));
  await ev(() => { openCoinForm(null); closeSheet(); });
  ok("demo leaves the real draft alone", (await kept()) === real);

  // Delete buttons
  await reopen();
  await ev(() => { closeSheet(); go("coin-x"); }); await p.waitForTimeout(300);
  const del = await p.locator("[data-act=delete]").boundingBox(), edit = await p.locator(".btn-row [data-act=edit]").boundingBox();
  ok("delete is smaller than Edit and still 44px tall: " + Math.round(del.width) + "x" + Math.round(del.height), del.width < edit.width + 1 && del.height >= 44 && del.width < 120);
  if (SHOTS) { await p.locator("[data-act=delete]").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, "55.png") }); }
  ok("no page errors", !errors.length);
  console.log("errors", errors);
  await b.close(); srv.close(); process.exit(0);
})();
