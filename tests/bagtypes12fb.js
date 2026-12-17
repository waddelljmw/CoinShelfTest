// R12f-b (his idea 12-02): Type of bag list; Lockable only for bank deposit bag and other bag; old bags read as before.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => { const u = q.url.split("?")[0]; fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); }); }).listen(20001);
(async () => {
  const b = await chromium.launch();
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const errors = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route("**/api.gold-api.com/**", (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:20001/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 }); await p.waitForTimeout(300);
  const hidden = (sel) => p.evaluate((s) => document.querySelector(s).hidden, sel);
  await p.evaluate(() => { go("boxes"); actions.boxNew(); });
  ok("Type of bag hidden for a storage box", await hidden("#bagTypeRow"));
  await p.fill("#boxForm [name=name]", "Bag 1");
  await p.selectOption("#boxForm [name=type]", "bag");
  ok("Kind Bag shows Type of bag", !(await hidden("#bagTypeRow")));
  ok("a bag with no type hides Lockable", await hidden("#lockRow"));
  await p.selectOption("#boxForm [name=bagType]", "zipper");
  ok("Zipper pouch hides Lockable", await hidden("#lockRow"));
  await p.selectOption("#boxForm [name=bagType]", "bank");
  ok("Bank deposit bag shows Lockable", !(await hidden("#lockRow")));
  await p.check("#boxForm [name=locked]");
  await p.click("#boxForm button[type=submit]"); await p.waitForTimeout(300);
  const s = await p.evaluate(() => { const x = allBoxes().find((y) => y.name === "Bag 1"); return { t: x.bagType, l: x.locked, text: boxLookText(x) }; });
  ok("bank bag saves type and lock: " + s.text, s.t === "bank" && s.l === true && /^Bank deposit bag/.test(s.text) && /Lockable/.test(s.text));
  // switching it to a pouch clears the lock
  await p.evaluate(() => { const x = allBoxes().find((y) => y.name === "Bag 1"); actions.boxEdit({ dataset: { id: x.id } }); });
  await p.waitForTimeout(150);
  const formOpen = await p.evaluate(() => !!document.querySelector("#boxForm [name=bagType]"));
  if (formOpen) {
    await p.selectOption("#boxForm [name=bagType]", "drawstring");
    ok("changing to Drawstring pouch hides and clears Lockable", await p.evaluate(() => document.querySelector("#lockRow").hidden && !document.querySelector("#boxForm [name=locked]").checked));
    await p.click("#boxForm button[type=submit]"); await p.waitForTimeout(300);
    ok("saved without the lock", await p.evaluate(() => { const x = allBoxes().find((y) => y.name === "Bag 1"); return x.bagType === "drawstring" && !x.locked; }));
  } else ok("edit form opens", false);
  // an old bag (no type) that was marked Lockable keeps it
  const old = await p.evaluate(() => { const x = normBox({ kind: "box", id: "ob", name: "Old", type: "storage", look: "bag", locked: true, createdAt: 2, rows: 1, perRow: 1 }); return { text: boxLookText(x), shown: lockShown("bag", x.bagType, x.locked) }; });
  ok("old Lockable bag still reads Bag · Lockable and can be unticked", /^Bag/.test(old.text) && /Lockable/.test(old.text) && old.shown);
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close(); srv.close();
})();
