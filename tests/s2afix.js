// S2a fixes (v0.171.0, owner's OK 12-06): Fix them runs over Home (no leftover filter), Share switched off,
// box delete names what's inside, demo inherited coins use the inheritance date.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
const url = "file://" + path.resolve(__dirname, "../index.html");
const http = require("http"), fs = require("fs"), root = path.resolve(__dirname, "..");
const srv = http.createServer((q, r) => { const u = q.url.split("?")[0]; fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } if (u.endsWith(".js")) r.setHeader("Content-Type", "text/javascript"); r.end(d); }); }).listen(20016);
(async () => {
  const b = await chromium.launch();
  const errors = [];
  // 1. Share is off in the real app (tests normally turn it on)
  const c1 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c1.addInitScript(() => { window.SHARE_ON = false; });
  const p1 = await c1.newPage(); p1.on("pageerror", (e) => errors.push(e.message));
  await p1.goto(url); await p1.waitForTimeout(300);
  await p1.evaluate(() => go("options")); await p1.waitForTimeout(200);
  const opt = await p1.evaluate(() => document.querySelector("#view").innerHTML);
  ok("Share the app, Share a snapshot and the Hide switch are gone", !/data-act="shareApp"|data-act="openSnapshot"|Hide the Share buttons|Share this app/.test(opt));
  await c1.close();

  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url); await p.waitForTimeout(300);
  // 2. Fix them runs over Home and leaves no filter behind
  await p.evaluate(() => {
    put("c_n1", { ...blankCoin(), kind: "coin", id: "n1", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1880, status: "owned", qty: 1 });
    listState.f = {}; go("home");
  });
  await p.waitForTimeout(200);
  await p.evaluate(() => actions.needFix({ dataset: {} })); await p.waitForTimeout(250);
  const during = await p.evaluate(() => ({ route: currentRoute().view, open: !document.querySelector("#sheet").hidden, inc: !!(listState.f && listState.f.inc) }));
  ok("Fix them opens over Home with no list filter", during.route === "home" && during.open && !during.inc);
  await p.evaluate(() => actions.fixupStop()); await p.waitForTimeout(200);
  await p.evaluate(() => go("coins")); await p.waitForTimeout(200);
  const after = await p.evaluate(() => ({ chip: /Needs Attention/.test(document.querySelector("#view").textContent), rows: document.querySelectorAll("main .coin-row").length }));
  ok("My Coins afterwards shows everything, no Needs Attention chip", !after.chip && after.rows >= 1);
  // 3. Box delete names albums kept inside instead of "This box is empty"
  await p.evaluate(() => {
    put("b_s1", { kind: "box", id: "s1", name: "Safe", type: "storage" });
    put("b_pk", { kind: "box", id: "pk", name: "Pocket A", type: "pocket", keptBox: "s1" });
    put("a_t1", { kind: "album", id: "t1", name: "Test album", typeId: "morgan-dollar", typeIds: ["morgan-dollar"], layout: "dates", start: 1878, end: 1880, slots: [], keptBox: "s1" });
    go("box-s1");
  });
  await p.waitForTimeout(200);
  await p.evaluate(() => { const el = document.createElement("button"); el.dataset.id = "s1"; actions.boxDelete ? actions.boxDelete(el) : null; });
  await p.waitForTimeout(200);
  const msg = await p.evaluate(() => document.querySelector("#sheet").textContent);
  ok("box delete says what stays: " + msg.replace(/\s+/g, " ").slice(0, 160), !/This box is empty/.test(msg) && /1 album and 1 pocket album inside/.test(msg) && /stay in your collection/.test(msg));
  // 4. Demo: inherited album coins show the inheritance's date, not a made-up one
  const pd = await b.newPage({ viewport: { width: 390, height: 844 } }); pd.on("pageerror", (e) => errors.push(e.message));
  await pd.goto("http://localhost:20016/?demo=full"); await pd.waitForFunction(() => typeof allCoins === "function" && allCoins().some((c) => c.inhId === "demoinh1"), null, { timeout: 8000 }).catch(() => {});
  const d = await pd.evaluate(() => { const cs = allCoins().filter((c) => c.inhId === "demoinh1"); if (!cs.length) return { n: 0 }; const inh = inheritanceOf(cs[0]); return { n: cs.length, same: cs.every((c) => inhDateOf(c) === String(inh.date || "").trim() && !c.acquired) }; });
  ok("demo inherited coins use the inheritance date (" + d.n + ")", d.n > 0 && d.same);
  ok("no page errors " + errors.join(" | "), errors.length === 0);
  await b.close(); srv.close();
})();
