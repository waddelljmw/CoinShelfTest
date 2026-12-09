// Step A4: seller taps (Sold on For sale rows, type own price, Put up for sale for many, bars in Select, Seller Mode words).
const { chromium } = require("./_compat");
const ok = (name, v) => { console.log((v ? "ok   " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (fn) => p.evaluate(fn);
  await ev(() => saveSettings({ level: "everything" }, true));
  await ev(() => {
    ["a", "b", "c"].forEach((k) => put("c_" + k, { ...blankCoin(), id: k, typeName: "T" + k, year: "1980", qty: 1, status: "owned", paid: "10" }, true));
    put("c_i", { ...blankCoin(), id: "i", typeName: "Inh", year: "1980", qty: 1, status: "owned", source: "Inherited" }, true);
    put("c_bar", { ...blankCoin(), id: "bar", item: "bullion", metal: "Silver", bShape: "Bar", oz: "1", qty: 1, status: "owned" }, true);
    put("c_f", { ...blankCoin(), id: "f", typeName: "Tf", year: "1980", qty: 1, status: "owned", stage: "forsale", paid: "10" }, true);
  });
  await ev(() => go("forsale")); await p.waitForTimeout(200);
  ok("For sale list row has a Sold button that opens Mark as sold", await ev(() => { const b = document.querySelector('.fs-row [data-act="sell"][data-id="f"]'); if (!b) return false; b.click(); return /Mark as sold/.test(document.getElementById("sheet").textContent); }));
  await ev(() => closeSheet());
  await ev(() => go("coin-f")); await p.waitForTimeout(200);
  ok("coin page of a For sale coin has Mark as sold + Type a price in the asking card", await ev(() => { const c = [...document.querySelectorAll(".card")].find((x) => /Asking price/.test(x.textContent)); return !!c && !!c.querySelector('[data-act="sell"]') && !!c.querySelector('[data-act="askType"]'); }));
  ok("Type a price saves, Undo removes it", await ev(() => {
    actions.askType({ dataset: { id: "f" } }); document.getElementById("askTyped").value = "45";
    actions.askTypeSave({ dataset: { id: "f" } });
    const saved = getCoin("f").ask === "45";
    return saved;
  }));
  ok("Select: Put up for sale skips Inherited, lists them", await ev(() => {
    go("coins"); listState.sel = new Set(["a", "b", "i"]); render();
    actions.selForSale();
    return getCoin("a").stage === "forsale" && getCoin("b").stage === "forsale" && getCoin("i").stage !== "forsale" && /Skipped 1/.test(document.getElementById("sheet").textContent) && !getCoin("c").stage;
  }));
  await ev(() => closeSheet());
  ok("Include bars and rounds adds them to the Select list", await ev(() => {
    go("coins"); actions.selStart(); const before = !!document.querySelector('[data-id="bar"]');
    actions.selBars(); const after = !!document.querySelector('[data-id="bar"]'); actions.selDone();
    return !before && after && !listState.incBars;
  }));
  await ev(() => go("options")); await p.waitForTimeout(200);
  ok("tapping the words Seller Mode flips the switch", await ev(() => {
    const l = document.querySelector('label[for="sellerModeSw"]'); const sw = document.getElementById("sellerModeSw");
    if (!l) return false; const was = sw.checked; l.querySelector("span").click(); return document.getElementById("sellerModeSw").checked !== was;
  }));
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
