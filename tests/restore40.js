// Step 40: Restore safely. Last-changed stamp, Keep newer / Use backup, safety copy + Undo, data survives a reload (app update), iPhone tip.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => { const u = q.url.split("?")[0]; fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); }); }).listen(20013);
(async () => {
  const b = await chromium.launch();
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  const open = async () => { await p.goto("http://localhost:20013/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 }); await p.waitForTimeout(300); };
  await open();
  const wait = (ms = 250) => p.waitForTimeout(ms);
  // 1) stamp
  const s1 = await p.evaluate(async () => {
    const t = TYPE_BY_ID["morgan-dollar"];
    const mk = (id, year, grade) => ({ ...blankCoin(), id, typeId: t.id, typeName: t.name, family: t.family, denom: t.denom, metal: t.metal, year, grade, createdAt: 1, status: "owned" });
    await saveCoin(mk("a", 1881, "VF-20")); await saveCoin(mk("old", 1882, "F-12"));
    // an item from before this update: no change date
    const o = { ...getCoin("old") }; delete o.changedAt; store.docs.set("c_old", o); await localPut("c_old", o);
    await new Promise((r) => setTimeout(r, 30));
    const t1 = getCoin("a").changedAt; const before = settings().changedCoins;
    await saveCoin({ ...getCoin("a") }); await new Promise((r) => setTimeout(r, 30));
    return { stamped: typeof t1 === "number" && t1 > 0, same: getCoin("a").changedAt === t1, notCounted: settings().changedCoins === before, noStampOnSettings: settings().changedAt === undefined };
  });
  ok("a saved coin gets a last-changed time", s1.stamped);
  ok("saving with no change keeps the time and isn't counted as a change", s1.same && s1.notCounted);
  ok("settings get no change time", s1.noStampOnSettings);
  // 2) backup, then change things on the phone
  const bk = await p.evaluate(async () => JSON.stringify(await buildBackup()));
  await p.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 20));
    await saveCoin({ ...getCoin("a"), grade: "XF-40" });            // newer here
    const t = TYPE_BY_ID["morgan-dollar"];
    await saveCoin({ ...blankCoin(), id: "b", typeId: t.id, typeName: t.name, family: t.family, denom: t.denom, metal: t.metal, year: 1883, createdAt: 2, status: "owned" }); // only here
    await saveCoin({ ...getCoin("old"), status: "deleted", deletedAt: Date.now() }); // deleted after the backup
  });
  const bkObj = JSON.parse(bk);
  // a coin only in the backup, and the backup's copy of "a" made older
  const tt = bkObj.docs.find((d) => d.id === "c_a").data;
  bkObj.docs.push({ id: "c_z", data: { ...tt, id: "z", year: 1884, cid: undefined, changedAt: 5 } });
  fs.writeFileSync("/tmp/cc-r40.json", JSON.stringify(bkObj));
  await p.evaluate(() => go("options")); await wait(100);
  await p.click("#view [data-act=openBackup]"); await wait(150);
  await p.setInputFiles("#restoreFile", "/tmp/cc-r40.json"); await wait(300);
  const sheet = await p.textContent("#sheet");
  ok("restore offers Keep my newer coins (top) and Use the backup's copy", /Keep my newer coins and add the rest[\s\S]*Use the backup's copy/.test(sheet));
  ok("restore says what will be added and what is newer", /1 item only in the backup will be added/.test(sheet));
  ok("a normal backup shows no clock warning", !/later than this phone's clock/.test(sheet));
  await p.click("#sheet [data-act=confirmOk]"); await p.waitForFunction(() => !!getCoin("z"), null, { timeout: 10000 }).catch(() => {}); await wait(400);
  const k = await p.evaluate(() => ({ a: getCoin("a").grade, b: !!getCoin("b"), z: !!getCoin("z"), old: getCoin("old").status }));
  ok("Keep newer: my newer edit stays", k.a === "XF-40");
  ok("Keep newer: a coin added since the backup stays", k.b);
  ok("Keep newer: a coin only in the backup is added", k.z);
  ok("Keep newer: a coin deleted since the backup stays deleted", k.old === "deleted");
  // 3) Undo restore
  ok("safety copy saved", await p.evaluate(() => !!restoreSafety && restoreSafety.docs.some((d) => d.id === "c_a")));
  await p.evaluate(() => go("options")); await wait(100);
  await p.click("#view [data-act=openBackup]"); await wait(150);
  ok("Backup shows Undo last restore", /Undo last restore/.test(await p.textContent("#sheet")));
  await p.click("#sheet [data-act=undoRestore]"); await wait(150);
  await p.click("#sheet [data-act=confirmOk]"); await wait(600);
  const u = await p.evaluate(() => ({ z: !!getCoin("z"), a: getCoin("a").grade, b: !!getCoin("b"), safety: !!restoreSafety }));
  ok("Undo restore: the added coin is gone, everything else as before", !u.z && u.a === "XF-40" && u.b && !u.safety);
  // 4) Use the backup's copy
  await p.evaluate(() => go("options")); await wait(100);
  await p.click("#view [data-act=openBackup]"); await wait(150);
  await p.setInputFiles("#restoreFile", "/tmp/cc-r40.json"); await wait(300);
  await p.click("#sheet [data-act=restoreReplace]"); await wait(800);
  const r = await p.evaluate(() => ({ a: getCoin("a").grade, b: !!getCoin("b"), z: !!getCoin("z") }));
  ok("Use the backup's copy: backup's version wins, coins only on the phone stay", r.a === "VF-20" && r.b && r.z);
  // 5) app update / reload keeps everything; safety copy stays apart from the records
  const n = await p.evaluate(() => allCoins().length);
  await open();
  const after = await p.evaluate(() => ({ n: allCoins().length, safety: !!restoreSafety, leak: store.docs.has("~safety") }));
  ok("after reload (an app update): every coin is still there", after.n === n && n >= 4);
  ok("safety copy survives a reload and isn't a coin record", after.safety && !after.leak);
  const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8"), code = ["app.js", "local.js", "pwa.js", "backup.js"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
  ok("an update never deletes saved data (no deleteDatabase / storage clear in the app)", !/deleteDatabase|localStorage\.clear|indexedDB\.delete/.test(sw + code));
  // clock check: a backup with times in the future warns before choosing
  const fut = JSON.parse(bk); fut.docs.find((d) => d.id === "c_a").data.changedAt = Date.now() + 3 * 86400000;
  fs.writeFileSync("/tmp/cc-r40f.json", JSON.stringify(fut));
  await p.evaluate(() => go("options")); await wait(100);
  await p.click("#view [data-act=openBackup]"); await wait(150);
  await p.setInputFiles("#restoreFile", "/tmp/cc-r40f.json"); await wait(300);
  ok("a backup with times later than the phone's clock warns", /later than this phone's clock/.test(await p.textContent("#sheet")));
  await p.click("#sheet [data-act=closeSheet] >> nth=0"); await wait(100);
  // 4-box (4): restoring a backup of this same phone (Keep newer) changes no coin and no total
  const same = await p.evaluate(async () => {
    const snap = () => JSON.stringify(allCoins().map((c) => [c.id, c.status, c.grade, c.changedAt]).sort()) + "|" + ownedCoins().length;
    const before = snap(); restorePending = await buildBackup(); await doRestore("keep"); await new Promise((r) => setTimeout(r, 300));
    return before === snap();
  });
  ok("restoring the phone's own backup (Keep newer) leaves every coin and the count the same", same);
  // 6) iPhone tip
  const ictx = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
  await ictx.route("**/api.gold-api.com/**", (x) => x.abort());
  const q = await ictx.newPage(); q.on("pageerror", (e) => errors.push(e.message));
  await q.goto("http://localhost:20013/"); await q.waitForFunction(() => store.mode === "local", null, { timeout: 15000 });
  ok("iPhone with no coins: no tip yet", !(await q.$(".ios-hint")));
  await q.evaluate(async () => { const t = TYPE_BY_ID["morgan-dollar"]; await saveCoin({ ...blankCoin(), id: "i", typeId: t.id, typeName: t.name, family: t.family, denom: t.denom, metal: t.metal, year: 1881, createdAt: 1, status: "owned" }); go("home"); });
  await q.waitForTimeout(200);
  ok("iPhone in Safari with coins: Add to Home Screen tip shows", /Add to Home Screen/.test(await q.textContent("#view")));
  await q.click(".ios-hint [data-act=iosHintDone]"); await q.waitForTimeout(150);
  ok("Remind me later hides the tip", !(await q.$(".ios-hint")));
  await q.evaluate(() => { saveSettings({ iosHintUntil: "2000-01-01" }); go("home"); }); await q.waitForTimeout(150);
  ok("the tip comes back once the 30 days are over", !!(await q.$(".ios-hint")));
  ok("no page errors", errors.length === 0);
  await b.close(); srv.close();
})();
