// Dec 25 review, items 7, 10 and 14.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  for (const [q, label] of [["silver bar", "Add a bar"], ["proof set", "Add a set"], ["roll of quarters", "Add a roll"], ["junk silver", "Add junk silver"], ["canadian penny", "Add a foreign coin"]]) {
    await p.evaluate(() => openCoinForm(null)); await p.fill("#typeSearch", q); await p.waitForTimeout(400);
    const t = await p.textContent("#typeList");
    ok(q + " offers " + label, t.includes(label));
    if (t.includes(label)) { await p.click("#typeList [data-act=what]"); await p.waitForTimeout(300); ok("  the button opens that form", await p.isVisible("#coinForm")); }
    await p.evaluate(() => closeSheet());
  }
  await p.evaluate(() => openCoinForm(null)); await p.fill("#typeSearch", "medal of honor"); await p.waitForTimeout(400);
  ok("medal of honor is not called foreign", !/isn't a US coin/.test(await p.textContent("#typeList")));
  const left = await p.evaluate(() => { pickType("morgan-dollar"); actions.what({ dataset: { v: "roll" } }); const r = [draft.typeName, draft.oz]; closeSheet(); return r; });
  ok("switching to a roll drops the picked coin's name and weight " + left, !left[0] && !left[1]);
  const tip = await p.evaluate(() => {
    const d = document.createElement("div"); d.id = "installTip"; d.className = "update-bar install-tip"; document.body.appendChild(d);
    const shown = () => getComputedStyle(d).display !== "none", a = shown(); openCoinForm(null); const open = shown(); closeSheet(); const after = shown(); d.remove();
    return [a, open, after];
  });
  ok("install bar hides while a form is open " + tip, tip[0] && !tip[1] && tip[2]);
  const list = await p.evaluate(async () => {
    saveSettings({ spot: { ...settings().spot, silver: 30, copper: 4.2 } });
    const base = { kind: "coin", status: "owned", qty: 1, grade: "VF-20" };
    await saveCoin({ ...base, id: "m", typeId: "morgan-dollar", typeName: "Morgan Dollar", metal: "Silver", oz: "0.77344", year: 1881, value: "60" });
    await saveCoin({ ...base, id: "n", typeId: "buffalo-nickel", typeName: "Buffalo Nickel", family: "Buffalo nickel", denom: "5C", metal: "Copper-nickel", year: 1936 });
    go("value"); await new Promise((r) => setTimeout(r, 300));
    const h = [...document.querySelectorAll("#view h2")].find((x) => /premium over melt/.test(x.textContent));
    return h ? h.nextElementSibling.textContent : "";
  });
  ok("over-melt list keeps the Morgan and leaves out the face-value nickel: " + list, /Morgan/.test(list) && !/Buffalo/.test(list));
  ok("no page errors " + errors.join("; "), !errors.length);
  await b.close();
})();
