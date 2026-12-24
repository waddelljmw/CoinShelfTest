// Dec 24 fixes: "+" grades in a values file, splitting a total, two boxes typed close together, "no cost entered",
// Undo for an empty want list, an order with a coin sold in another tab, and spreadsheet text that round-trips.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
  const ev = (f, a) => p.evaluate(f, a), wait = (n = 200) => p.waitForTimeout(n);

  // values file: a "+" grade is skipped, never read as the plain grade
  for (const rows of [["MS-64", "100", "MS-64+", "150"], ["MS-64+", "150", "MS-64", "100"]]) {
    const r = await ev(([g1, v1, g2, v2]) => {
      ov = { rows: [["Morgan Dollar", "1881", "S", g1, v1], ["Morgan Dollar", "1881", "S", g2, v2]], map: { type: 0, year: 1, mint: 2, grade: 3, value: 4 } };
      const o = ovParse(); return { v: o.cells.map((c) => c.v), bad: o.bad.length };
    }, rows);
    ok("+ grade skipped (" + rows[0] + " first)", r.v.length === 1 && r.v[0] === 100 && r.bad === 1);
  }

  // split a total: no share goes below zero
  const each = await ev(() => {
    const f = (amt, n) => { const d = document.createElement("div"); d.id = "sheet"; const real = document.getElementById("sheet"); if (real) real.id = "sheetReal"; d.innerHTML = `<input id="pcAmt" value="${amt}"><input type="radio" name="pcMode" value="split" checked>`; document.body.appendChild(d); const e = pcEach(Array.from({ length: n }, () => ({ qty: 1 }))); d.remove(); if (real) real.id = "sheet"; return [e, Math.round((amt - e * n) * 100) / 100]; };
    return [f(10, 3), f(1, 150)];
  });
  ok("$10 over 3 is 3.33 each with a penny over", each[0][0] === 3.33 && each[0][1] === 0.01);
  ok("$1 over 150 never goes negative", each[1][0] >= 0 && each[1][1] >= 0);

  // two boxes typed within 0.7 s both save
  await ev(() => { document.body.insertAdjacentHTML("beforeend", '<input id="t1" data-setting="zzOne"><input id="t2" data-setting="zzTwo">'); ["t1", "t2"].forEach((id, i) => { const el = document.getElementById(id); el.value = "v" + i; el.dispatchEvent(new Event("input", { bubbles: true })); }); });
  await wait(900);
  ok("both boxes saved", await ev(() => settings().zzOne === "v0" && settings().zzTwo === "v1"));

  // profit with no cost entered says so
  await ev(() => {
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-30" };
    saveCoin({ ...base, id: "nc", paid: "", status: "sold", sold: { date: today(), amount: 100, fees: 10 } });
    go("coin-nc");
  });
  await wait();
  ok("coin page: no cost entered", /no cost entered/.test(await p.textContent("#view")));
  await ev(() => { saveSettings({ showSold: true, seller: { on: true } }); go("home"); }); await wait();
  ok("Sold results: counted", /1 with no cost entered/.test(await p.textContent("#view")));

  // empty want list: Undo brings it back
  await ev(() => { put("wl_zz", { kind: "wantlist", id: "zz", name: "ZZ list", scope: "any", createdAt: 1 }); actions.wlDelete({ dataset: { id: "zz" } }); });
  ok("list deleted", await ev(() => !getWantList("zz")));
  await p.click("#toast button"); await wait();
  ok("Undo brings the list back", await ev(() => !!getWantList("zz") && getWantList("zz").name === "ZZ list"));

  // order: a coin sold in another tab stops the whole order
  const st = await ev(() => {
    const base = { ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", grade: "VF-30", paid: "5" };
    saveCoin({ ...base, id: "o1" }); saveCoin({ ...base, id: "o2" });
    otherTabCoins.set("c_o2", { status: "sold", qty: 1 });
    document.body.insertAdjacentHTML("beforeend", '<form id="zzOrder" data-ids="o1,o2"><input name="p_o1" value="1"><input name="p_o2" value="2"></form>');
    doOrder(document.getElementById("zzOrder"));
    return [getCoin("o1").status, document.querySelector("#toast").textContent];
  });
  ok("order stopped with a message", st[0] === "owned" && /another tab/.test(st[1]));

  // spreadsheet: text that looks like a formula is guarded, and comes back exactly as typed
  const names = ["=SUM(A1)", "+gift", "-dash name", "@home", "'=quoted", "''-two", "'plain apostrophe", "a=b", '=x,"y"'];
  const rt = await ev((names) => {
    const coins = names.map((n, i) => ({ ...blankCoin(), id: "f" + i, typeName: n, family: "Other", year: 2000, label: n, labelEdited: true, notes: n, seller: n, source: n }));
    const csv = toCsv(coins), rows = parseCsv(csv), heads = rows[0];
    const col = (r, key) => r[heads.indexOf(SHEET_COLS.find((c) => c.key === key).head)];
    const back = rows.slice(1).map((r) => rowToCoin((k) => { const c = SHEET_COLS.find((x) => x.key === k), j = c ? heads.indexOf(c.head) : -1; return j < 0 ? "" : r[j]; }).coin);
    const raw = csv.split("\n").slice(1).join("\n");
    return { raw: /(^|,)"?[=+\-@]/m.test(raw), back: back.map((c) => [c.label, c.typeName, c.notes, c.seller, c.source]), neg: csvCell(-0.49) + "|" + csvCell("-5") };
  }, names);
  ok("no cell starts like a formula", !rt.raw);
  names.forEach((n, i) => ok("round trip " + n, rt.back[i].every((v) => v === n)));
  ok("plain numbers are untouched", rt.neg === "-0.49|-5");

  console.log("errors", errors);
  await b.close();
})();
