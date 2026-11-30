// F8: 1909 and 1909-S VDB are their own search rows, and adding from a row keeps VDB.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const f = (q) => lookupMatches(q).filter((x) => x.typeId === "lincoln-wheat").map((x) => lookupLabel(x).split(" ").slice(0, x.v ? 2 : 1).join(" "));
    return { all: f("1909 wheat"), s: f("1909-s wheat"), svdb: f("1909 s vdb"), vdb: f("1909 vdb") };
  });
  ok("1909 lists plain and VDB, both mints", r.all.join() === "1909,1909 VDB,1909-S,1909-S VDB");
  ok("1909-S lists both", r.s.join() === "1909-S,1909-S VDB");
  ok("1909 s vdb shows only 1909-S VDB", r.svdb.join() === "1909-S VDB");
  ok("1909 vdb shows only the VDB coins", r.vdb.join() === "1909 VDB,1909-S VDB");
  await p.evaluate(() => { listState.q = "1909 s vdb"; go("coins"); }); await p.waitForTimeout(300);
  ok("row says 1909-S VDB", /1909-S VDB/.test(await p.evaluate(() => document.querySelector('[data-act="lookupOpen"]').innerText)));
  await p.click('[data-act="lookupOpen"]'); await p.waitForTimeout(300);
  await p.click('[data-act="lookupWant"]'); await p.waitForTimeout(300);
  ok("want keeps VDB", (await p.evaluate(() => wants().filter((w) => w.year === 1909 && w.mint === "S" && w.variety === "VDB").length)) === 1);
  await p.evaluate(() => lookupOpen(document.querySelector('[data-act="lookupOpen"]'))); await p.waitForTimeout(300);
  await p.click('[data-act="lookupAdd"]'); await p.waitForTimeout(400);
  const d = await p.evaluate(() => [draft.year, draft.mint, draft.variety]);
  ok("+ Add this coin opens with VDB picked", d.join("|") === "1909|S|VDB");
  await p.evaluate(() => { closeSheet(); openCoinForm(null); draft._what = "us"; fillFromMatch(draft, "lincoln-wheat", 1909, "S", ""); });
  ok("plain row stays plain", (await p.evaluate(() => draft.variety)) === "");
  ok("no page errors", errors.length === 0);
  await b.close();
})();
