// Dec 25 review, item 13: changing the note on an upgrade want keeps it an upgrade want.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(500);
  const id = await p.evaluate(async () => {
    await saveCoin({ kind: "coin", id: "c1", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1881, mint: "S", qty: 1, grade: "VF-20" });
    saveWant({ ...newWant({ typeId: "morgan-dollar", year: 1881, mint: "S", listId: DEFAULT_LIST_ID }), id: "older", notes: "Upgrade", upgrade: undefined }); // saved before this change
    const w = newWant({ typeId: "morgan-dollar", year: 1880, mint: "S", notes: "Upgrade", listId: DEFAULT_LIST_ID }); saveWant(w); return w.id;
  });
  const edit = (wid) => p.evaluate(async (wid) => { openWantForm(wid); const f = document.querySelector("#wantForm"); f.elements.notes.value = "ask Sam"; f.querySelector("[type=submit]").click(); await new Promise((r) => setTimeout(r, 200)); const w = getWant(wid); return [w.notes, isUpgradeWant(w)]; }, wid);
  const a = await edit(id), old = await edit("older");
  ok("note changes, still an upgrade " + a, a[0] === "ask Sam" && a[1] === true);
  ok("same for a want saved earlier " + old, old[0] === "ask Sam" && old[1] === true);
  const back = await p.evaluate(async () => {
    const count = () => [allCoins().length, wants().length];
    const before = count(), bk = await buildBackup(), text = JSON.stringify(bk);
    return { before, kept: (text.match(/"upgrade":true/g) || []).length, text };
  });
  require("fs").writeFileSync("/tmp/cc-up.json", back.text);
  const q = await (await b.newContext()).newPage(); q.on("pageerror", (e) => errors.push(e.message));
  await q.goto("file://" + path.resolve(__dirname, "../index.html")); await q.waitForTimeout(500);
  await q.evaluate(() => openBackupSheet()); await q.waitForTimeout(100);
  await q.setInputFiles("#restoreFile", "/tmp/cc-up.json"); await q.waitForTimeout(400);
  if (await q.isVisible("[data-act=confirmOk]")) { await q.click("[data-act=confirmOk]"); await q.waitForTimeout(1000); }
  const restored = await q.evaluate(() => [allCoins().length, wants().filter(isUpgradeWant).length]);
  ok("restore on an empty copy: same coin, both upgrade wants " + restored, restored[0] === 1 && restored[1] === 2);
  ok("backup keeps the mark " + back.kept, back.kept >= 2);
  ok("counts unchanged " + back.before, back.before[0] === 1 && back.before[1] === 2);
  ok("no page errors " + errors.join("; "), !errors.length);
  await b.close();
})();
