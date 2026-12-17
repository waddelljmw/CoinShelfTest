// Step A3b: Search and Year box type like people do (S2-FT1, HE1, FT2, V13, AF9, C9, OLD3, OLD8, WN5).
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => {
  const u = q.url.split("?")[0];
  fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); });
}).listen(20019);
(async () => {
  const b = await chromium.launch();
  const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:20019/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 });
  const L = (q, s) => p.evaluate(([q, s]) => lookupMatches(q, s).map((x) => [x.typeId, x.year, x.mint, x.v || ""].join("|")), [q, !!s]);
  const coin = (o) => p.evaluate((o) => saveCoin({ ...blankCoin(), grade: "VF-20", photos: [], ...o }), o);
  // names find the coin (FT2, V13)
  ok("'texas' finds the 2004 Texas quarter", (await L("texas", true)).some((x) => x.startsWith("state-quarter|2004|") && x.endsWith("Texas")));
  ok("'texas quarter' and 'yellowstone' find their coin", (await L("texas quarter", true)).length >= 1 && (await L("yellowstone", true)).some((x) => x.startsWith("atb-quarter|2010")));
  ok("'peace' without a year still means no design search", (await L("peace", true)).length === 0);
  ok("2004 + texas in Add coin picks the Texas design", (await L("2004 texas")).every((x) => x.endsWith("|Texas")) && (await L("2004 texas")).length >= 2);
  ok("2004 quarter alone still lists dates without a design", (await L("2004 quarter", true)).every((x) => x.endsWith("|")));
  // misspellings (C9)
  ok("'1964 kenedy' and '1881 morgen' find coins", (await L("1964 kenedy")).length >= 1 && (await L("1881 morgen", true)).length >= 1);
  ok("one letter off gives Did you mean", await p.evaluate(() => { const m = didYouMean("1964 kennnedy"); return m && m.to === "kennedy" && m.q === "1964 kennedy" && !didYouMean("1964 kennedy"); }));
  // slab words (OLD3)
  ok("'1878 8tf morgan' finds the 8 Tail Feathers only", (await L("1878 8tf morgan")).join() === "morgan-dollar|1878||8 Tail Feathers");
  ok("'1878 8 tail feathers morgan' finds it too", (await L("1878 8 tail feathers morgan")).join() === "morgan-dollar|1878||8 Tail Feathers");
  ok("'1881 vam morgan' and '1945 fb mercury' still list the coin", (await L("1881 vam morgan")).length >= 1 && (await L("1945 fb mercury")).length >= 1);
  // Add coin box: unknown word, rows still show
  await p.click("#fab"); await p.fill("#typeSearch", "1878 zzq morgan"); await p.waitForTimeout(200);
  ok("unknown word: rows show with 'We didn't recognize'", /We didn't recognize "zzq"/.test(await p.innerText("#typeList")) && (await p.$$("#typeList button[data-act=whatPick]")).length >= 1);
  await p.fill("#typeSearch", "2004 texas"); await p.waitForTimeout(200);
  await p.click("#typeList button[data-act=whatPick] >> nth=0"); await p.waitForTimeout(300);
  ok("pick fills the Texas design", await p.evaluate(() => draft.variety === "Texas" && draft.typeId === "state-quarter"));
  ok("'Which design?' buttons show, Texas is on", await p.evaluate(() => /Which design\?/.test(document.querySelector("#varietyBox").innerText) && document.querySelector("#varietyBox .chip.on").innerText === "Texas" && document.querySelectorAll("#varietyBox .chip").length === 6));
  await p.click("#varietyBox .chip >> text=Iowa"); await p.waitForTimeout(200);
  ok("tapping a design button sets it", await p.evaluate(() => draft.variety === "Iowa"));
  await p.click(".sheet-head [data-act=closeSheet]").catch(() => {});
  // Year-first, then a design name (S2-FT2 exact story)
  await p.click("#fab"); await p.fill("[data-f=year]", "2004"); await p.fill("#typeSearch", "texas"); await p.waitForTimeout(200);
  ok("Year 2004 then 'texas' lists the Texas quarter (no 'Check the year')", !/Check the year/.test(await p.innerText("#typeList")) && (await p.$$("#typeList button[data-act=whatPick]")).length >= 1);
  await p.click(".sheet-head [data-act=closeSheet]").catch(() => {});
  // Year box (FT1, HE1)
  await p.click("#fab"); await p.waitForTimeout(100);
  const y = "[data-f=year]";
  ok("Year box is a text box with the number keypad", (await p.getAttribute(y, "type")) === "text" && (await p.getAttribute(y, "inputmode")) === "numeric");
  await p.fill(y, "1776-1976"); await p.waitForTimeout(100);
  ok("1776-1976 keeps 1976", await p.evaluate(() => String(draft.year) === "1976"));
  await p.fill(y, "1776 ~ 2026");
  ok("1776 ~ 2026 reads as 2026", await p.evaluate(() => String(draft.year) === "2026"));
  await p.fill(y, "1776—1976"); ok("long dash reads too", await p.evaluate(() => String(draft.year) === "1976"));
  await p.fill(y, "1776 1976"); ok("a space reads too", await p.evaluate(() => String(draft.year) === "1976"));
  await p.fill(y, "1776-19");
  ok("half typed: nothing saved yet", await p.evaluate(() => draft.year === ""));
  await p.fill(y, "1776");
  ok("bare 1776 shows two buttons", (await p.$$("#yearPick button")).length === 2 && /1776–1976/.test(await p.innerText("#yearPick")) && /1776–2026/.test(await p.innerText("#yearPick")));
  await p.click("#yearPick button >> nth=1"); await p.waitForTimeout(200);
  ok("button sets 2026 and the box shows 1776–2026", await p.evaluate(() => String(draft.year) === "2026" && document.querySelector("[data-f=year]").value === "1776–2026"));
  await p.fill(y, "1921"); ok("a plain year still works", await p.evaluate(() => String(draft.year) === "1921"));
  await p.click(".sheet-head [data-act=closeSheet]").catch(() => {});
  // saved year stays a number
  await coin({ id: "k76", typeId: "kennedy-clad", typeName: "Kennedy Half Dollar", family: "Kennedy half", denom: "50c", year: 1976 });
  await p.evaluate(() => openCoinForm("k76")); await p.waitForSelector("#coinForm");
  ok("a saved 1976 Kennedy shows 1776–1976 in the Year box", await p.evaluate(() => document.querySelector("[data-f=year]").value === "1776–1976"));
  await p.click("#coinForm button[type=submit]"); await p.waitForTimeout(300);
  ok("saving keeps the year as the number 1976", await p.evaluate(() => getCoin("k76").year === 1976));
  // want form (OLD8)
  await p.evaluate(() => openWantForm()); await p.waitForTimeout(200);
  await p.fill("#wantForm .tsel-q", "1893-S Morgan"); await p.waitForTimeout(200);
  ok("want box shows the exact coin", /1893-S Morgan/.test(await p.innerText("#wantForm .ta-list")));
  await p.click("#wantForm [data-act=tselPickRow] >> nth=0"); await p.waitForTimeout(150);
  ok("want form fills type, year and mint", await p.evaluate(() => { const f = document.querySelector("#wantForm").elements; return f.typeId.value === "morgan-dollar" && f.year.value === "1893" && f.mint.value === "S"; }));
  await p.fill("#wantForm .tsel-q", "morgan"); await p.waitForTimeout(150);
  ok("a plain type name still lists types", (await p.$$("#wantForm [data-act=tselPick]")).length >= 1);
  await p.evaluate(() => closeSheet());
  // lot number (WN5)
  await coin({ id: "lot7", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", year: 1921, cid: "7" });
  await coin({ id: "y77", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", year: 1887, cid: "12" });
  await coin({ id: "z7", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", year: 1897, cid: "99" });
  await p.evaluate(() => { listState.q = "#7"; go("coins"); }); await p.waitForTimeout(300);
  ok("'#7' finds the coin with ID 7 first, with an ID tag", await p.evaluate(() => { const rows = [...document.querySelectorAll(".list .coin-row")]; return rows.length >= 2 && rows[0].dataset.go === "coin-lot7" && /matches this coin's ID/.test(document.querySelector(".list").innerText); }));
  await p.evaluate(() => { listState.q = "7"; render(); }); await p.waitForTimeout(200);
  ok("'7' puts it first too and keeps the year matches below", await p.evaluate(() => { const rows = [...document.querySelectorAll(".list .coin-row")]; return rows[0].dataset.go === "coin-lot7" && rows.length >= 2; }));
  // 8TF in My Coins
  await coin({ id: "tf8", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", year: 1878, variety: "8 Tail Feathers" });
  await p.evaluate(() => { listState.q = "8tf"; render(); }); await p.waitForTimeout(200);
  ok("My Coins finds 8TF", await p.evaluate(() => coinMatchesQ(getCoin("tf8"), "8tf") && document.querySelectorAll(".list .coin-row").length >= 1));
  // Did you mean on the Coins page
  await p.evaluate(() => { listState.q = "1964 kennnedy"; render(); }); await p.waitForTimeout(200);
  ok("Coins page offers 'Did you mean Kennedy?'", /Did you mean\s+Kennedy\?/.test(await p.innerText("body")));
  await p.click("[data-act=didYouMean]"); await p.waitForTimeout(300);
  ok("tapping it fixes the search", await p.evaluate(() => listState.q === "1964 kennedy"));
  ok("no page errors", errors.length === 0);
  if (errors.length) console.log(errors.join("\n"));
  await b.close(); srv.close();
})();
