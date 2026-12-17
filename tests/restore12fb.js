// R12f-b (report 45 #2): Restore "Keep newer" doesn't bring back coins or albums deleted for good after the backup.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => { const u = q.url.split("?")[0]; fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); }); }).listen(20012);
(async () => {
  const b = await chromium.launch();
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:20012/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 }); await p.waitForTimeout(300);
  const wait = (ms = 250) => p.waitForTimeout(ms);
  const sleep = "await new Promise((r) => setTimeout(r, 30));";
  await p.evaluate(async () => {
    const t = TYPE_BY_ID["morgan-dollar"];
    const mk = (id, year) => ({ ...blankCoin(), id, typeId: t.id, typeName: t.name, family: t.family, denom: t.denom, metal: t.metal, year, grade: "VF-20", createdAt: 1, status: "owned" });
    for (const [id, y] of [["a", 1881], ["b", 1882], ["c", 1883], ["d", 1884]]) await saveCoin(mk(id, y));
    await put("a_al1", { kind: "album", id: "al1", name: "Test album", createdAt: 1 }, true);
  });
  const before = await p.evaluate(() => ({ n: allCoins().length, total: allCoins().reduce((s, c) => s + (c.year || 0), 0) }));
  const bk = JSON.parse(await p.evaluate(async () => JSON.stringify(await buildBackup())));
  await p.evaluate(async () => { await new Promise((r) => setTimeout(r, 30)); await remove("c_b", true); await remove("c_c", true); await remove("a_al1", true); });
  const list = await p.evaluate(() => Object.keys(deletedKeys()).sort().join(","));
  ok("deleting for good is remembered", list === "a_al1,c_b,c_c");
  // re-adding the same coin takes it off the list
  await p.evaluate(async () => { await new Promise((r) => setTimeout(r, 30)); const t = TYPE_BY_ID["morgan-dollar"]; await saveCoin({ ...blankCoin(), id: "c", typeId: t.id, typeName: t.name, family: t.family, denom: t.denom, metal: t.metal, year: 1883, grade: "XF-40", createdAt: 1, status: "owned" }); });
  ok("saving the coin again takes it off the list", await p.evaluate(() => !("c_c" in deletedKeys())));
  ok("the list isn't counted as a coin change", await p.evaluate(() => !(settings().changedIds || []).includes("deletions")));
  fs.writeFileSync("/tmp/cc-12fb.json", JSON.stringify(bk));
  await p.evaluate(() => go("options")); await wait(100);
  await p.click("#view [data-act=openBackup]"); await wait(150);
  await p.setInputFiles("#restoreFile", "/tmp/cc-12fb.json"); await wait(300);
  const sheet = await p.textContent("#sheet");
  ok("restore says deleted items stay deleted with Keep", /2 you deleted for good after this backup stay deleted with Keep/.test(sheet));
  ok("Use the backup's copy says deleted items come back", /deleted for good comes back/.test(sheet));
  await p.click("#sheet [data-act=confirmOk]"); await wait(1200);
  const k = await p.evaluate(() => ({ b: !!getCoin("b"), c: getCoin("c") && getCoin("c").grade, al: !!store.docs.get("a_al1"), a: !!getCoin("a"), toast: (document.querySelector(".toast") || {}).textContent || "" }));
  ok("Keep newer: coin deleted for good stays deleted", !k.b);
  ok("Keep newer: album deleted for good stays deleted", !k.al);
  ok("Keep newer: re-added coin keeps its newer copy", k.c === "XF-40");
  ok("Keep newer: other coins untouched", k.a);
  ok("toast says how many stayed deleted", /2 items you deleted for good stayed deleted/.test(k.toast));
  // the list rides along in the next backup and merges on another phone
  const bk2 = await p.evaluate(async () => (await buildBackup()).docs.some((d) => d.id === "deletions"));
  ok("the deletions list is in new backups", bk2);
  ok("the deletions list stays out of view-only files", await p.evaluate(async () => !(await snapshotDocs({ values: true })).some((d) => d.id === "deletions")));
  // Undo the restore: nothing is added to the list
  await p.evaluate(async () => { const n = Object.keys(deletedKeys()).length; await undoRestore(); window.__n = n; });
  ok("Undo restore doesn't add to the list", await p.evaluate(() => Object.keys(deletedKeys()).length === window.__n));
  // Use the backup's copy: they come back, and leave the list
  await p.evaluate(() => go("options")); await wait(100);
  await p.click("#view [data-act=openBackup]"); await wait(150);
  await p.setInputFiles("#restoreFile", "/tmp/cc-12fb.json"); await wait(300);
  await p.click("#sheet [data-act=restoreReplace]"); await wait(1200);
  const r = await p.evaluate(() => ({ b: !!getCoin("b"), al: !!store.docs.get("a_al1"), list: Object.keys(deletedKeys()).length }));
  ok("Use the backup's copy: deleted items come back and leave the list", r.b && r.al && r.list === 0);
  // old backup without changedAt / without a list
  const after = await p.evaluate(() => ({ n: allCoins().length, total: allCoins().reduce((s, c) => s + (c.year || 0), 0) }));
  ok("coin count and totals match the backup after Use the backup's copy", after.n === before.n && after.total === before.total);
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close(); srv.close();
})();
