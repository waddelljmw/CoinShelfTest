// "Fill in" on a coin's Missing banner opens the folded section with the missing field and puts the cursor there (James 12-13).
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8000);
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  let bad = 0; const ok = (m, v) => { console.log((v ? "ok   " : "FAIL ") + m); if (!v) bad = 1; };
  await p.evaluate(() => {
    put("c_m", { ...blankCoin(), id: "m", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", status: "owned", year: 1878, mint: "CC", grade: "XF-45", source: "Coin shop" }, true);
  });
  await p.evaluate(() => go("coin-m")); await p.waitForTimeout(300);
  const btn = await p.$('.miss-banner [data-act="edit"]');
  ok("Missing banner says cost and its Fill in names the field", !!btn && (await btn.getAttribute("data-focus")) === "cost");
  await btn.click(); await p.waitForTimeout(300);
  const f = await p.evaluate(() => { const a = document.activeElement; let open = true; for (let x = a; x; x = x.parentElement) if (x.tagName === "DETAILS" && !x.open) open = false; return [a && a.dataset.f, open]; });
  ok("cursor is in Paid, and its section is open: " + f, f[0] === "paid" && f[1] === true);
  ok("plain Edit still opens the form without jumping", await p.evaluate(() => { closeSheet && closeSheet(); actions.edit({ dataset: { id: "m" } }); return !!document.querySelector('[data-f="paid"]'); }));
  ok("no page errors", !errors.length);
  await b.close(); process.exit(bad);
})();
