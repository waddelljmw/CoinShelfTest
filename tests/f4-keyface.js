// F4 (S2r): a key date valued only at face says so on the coin page and in the insurance report.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8000);
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  let bad = 0; const ok = (m, v) => { console.log((v ? "ok   " : "FAIL ") + m); if (!v) bad = 1; };
  await p.evaluate(() => {
    const base = { ...blankCoin(), typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", denom: "1C", status: "owned", grade: "G-4" };
    put("c_key", { ...base, id: "key", year: 1909, mint: "S", variety: "VDB" }, true);
    put("c_typed", { ...base, id: "typed", year: 1909, mint: "S", variety: "VDB", value: "300" }, true);
    put("c_plain", { ...base, id: "plain", year: 1950, mint: "D" }, true);
  });
  const src = await p.evaluate(() => ["key", "typed", "plain"].map((i) => valueSource(getCoin(i)) + "/" + !!faceKeyNote(getCoin(i))));
  ok("key date, no value: face source with the note: " + src, src[0] === "face/true");
  ok("typed value hides the note", src[1] === "entered/false");
  ok("an ordinary date at face has no note", src[2].endsWith("/false"));
  await p.evaluate(() => go("coin-key")); await p.waitForTimeout(300);
  const t = await p.innerText("main");
  ok("coin page: Face $0.01 · Key date: likely worth more · add your value", /Face \$0\.01 · Key date: likely worth more · add your value/.test(t));
  await p.evaluate(() => go("coin-typed")); await p.waitForTimeout(300);
  ok("typed value: no key-date face line", !/likely worth more/.test(await p.innerText("main")));
  const row = await p.evaluate(() => { const c = getCoin("key"); return { each: bestEach(c) }; });
  ok("totals math unchanged (still face)", row.each === 0.01);
  const html = await p.evaluate(async () => { const r = await buildReport({ f: { kind: "all", metal: "", biz: true, coming: true }, photos: false }); return typeof r === "string" ? r : JSON.stringify(r); });
  ok("insurance report shows the line in Value basis", /Face value[^<]*Key date: likely worth more/.test(html));
  ok("no page errors: " + errors.join("|"), errors.length === 0);
  await b.close(); process.exit(bad);
})().catch((e) => { console.log("ERR " + e.message.split("\n")[0]); process.exit(1); });
