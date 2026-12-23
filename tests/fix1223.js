// 12-23 sim fixes: report note, dealer case toast, Home warning, For sale list, show wording, total cent, My values.
const { chromium } = require("./_compat");
const ok = (n, c, x) => console.log((c ? "PASS " : "FAIL ") + n + (!c && x !== undefined ? " " + JSON.stringify(x) : ""));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("vc.owner", "1");
    window.fetch = async (u) => String(u).includes("/api/check") ? { ok: true, status: 200, json: async () => ({ checkedAt: Date.now(), useOk: { numista: true }, numista: { status: "ok", value: 52, band: "VF", link: "https://en.numista.com/1" } }) } : { ok: false, status: 404, json: async () => null }; });
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  await p.evaluate(() => { saveSettings({ level: "everything", seller: { on: true } }, true);
    window.mk = (o) => saveCoin({ ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-20", qty: 1, status: "owned", source: "eBay", ...o }); });
  // 1. only an inherit date missing: no estimate wording anywhere
  const r1 = await p.evaluate(() => { mk({ id: "i1", source: "Inherited", value: "40" }); go("home"); return { gaps: valueGapCoins().length, est: estimateGap(getCoin("i1")), home: document.body.innerText }; });
  ok("inherit date alone is not an estimate", r1.gaps === 0 && !r1.est, r1.gaps);
  ok("the note never names the inherit date", await p.evaluate(() => { mk({ id: "i2", source: "Inherited", grade: "" }); const n = needNote([getCoin("i1"), getCoin("i2")]); remove("c_i2"); return /a grade, so/.test(n) && !/inherited/.test(n); }));
  // 3. a missing cost alone doesn't say totals may be off; a missing grade does
  ok("missing cost: no totals warning", await p.evaluate(() => { mk({ id: "k1" }); const l = needInfoLine(); return /need attention/.test(l) && !/totals may be off/.test(l); }));
  ok("missing grade: warning stays", await p.evaluate(() => { mk({ id: "k2", grade: "", paid: "5" }); const l = needInfoLine(); remove("c_k2"); return /totals may be off/.test(l); }));
  // 2. dealer case with and without numbered spots
  const put1 = (spots) => p.evaluate(async (s) => {
    put("b_d1", { kind: "box", id: "d1", name: "Case A", type: "dealer", forSale: true, rows: s ? 1 : "", perRow: s ? 4 : "", spots: s, createdAt: 1 });
    mk({ id: "m1", paid: "30" }); go("box-d1"); await new Promise((r) => setTimeout(r, 200));
    const btn = document.querySelector("#view [data-act=boxAdd]"); btn.click(); await new Promise((r) => setTimeout(r, 200));
    const sel = document.querySelector('#sheet [data-flt="boxHave"]'); sel.value = "m1"; document.querySelector("#sheet [data-act=boxHave]").click(); await new Promise((r) => setTimeout(r, 200));
    const t = document.querySelector("#toast").textContent; return { t, box: getCoin("m1").boxId };
  }, spots);
  const a = await put1(false); ok("no numbered spots: plain message", /Put in Case A\./.test(a.t) && a.box === "d1", a);
  const c = await put1(true); ok("numbered spots: row and slot", /Put in Case A, row 1, slot 1\./.test(c.t) && c.box === "d1", c);
  // 4. sold from the For sale list: stay there; from a coin page: back to where you were
  const sell = (from) => p.evaluate(async (h) => { mk({ id: "s1", stage: "forsale", paid: "30", ask: "50" }); go(h); await new Promise((r) => setTimeout(r, 200)); openSell("s1"); await new Promise((r) => setTimeout(r, 100));
    const f = document.querySelector("#sheet form"); f.querySelector("[name=amount]").value = "50"; f.requestSubmit(); await new Promise((r) => setTimeout(r, 300)); return { h: location.hash, st: getCoin("s1").status }; }, from);
  const f1 = await sell("forsale"); ok("sold from For sale stays on For sale", f1.h === "#forsale" && f1.st === "sold", f1);
  const f2 = await sell("coin-s1"); ok("sold from the coin page leaves the coin page", f2.h !== "#coin-s1" && f2.st === "sold", f2);
  // 6. Collection + Business stock add up to the cent
  ok("Total equals the two lines shown", await p.evaluate(() => { mk({ id: "z1", biz: true, value: "101.184" }); const h = bizTotalsLines({ total: 9674.756 }); return /9,674\.76/.test(h) && /101\.18</.test(h) && /9,775\.94/.test(h); }));
  // 7. a typed value is listed under My values; a Numista one is not
  await p.evaluate(() => { mk({ id: "v1", value: "40" }); go("coin-v1"); }); await p.waitForTimeout(250);
  await p.click("#view [data-act=vcCheck]"); await p.waitForTimeout(300);
  const mine = await p.textContent("#view .vc-mine");
  ok("typed value listed under My values", /VF-20 · Mine/.test(mine) && /\$40\.00/.test(mine), mine);
  await p.click("#view [data-act=vcUse]"); await p.waitForTimeout(300);
  const after = await p.textContent("#view .vc-mine");
  ok("a Numista value is not called mine", !/Mine/.test(after), after);
  console.log("errors", JSON.stringify(errors)); await b.close();
})();
