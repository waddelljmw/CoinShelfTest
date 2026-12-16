// UX cleanup: album page, Select coins + Quick grade share a row; Add / Fill / Edit share the next; slim Owned/Missing tiles.
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "ok   " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 780 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const a = { kind: "album", id: "A1", brand: "Whitman", number: "1", name: "", typeId: "morgan-dollar", typeIds: ["morgan-dollar"], start: 1878, end: 1880, removed: [], createdAt: 1 };
    a.slots = buildSlots(a.typeId, 1878, 1880); put("a_A1", a);
    saveCoin({ ...blankCoin(), id: "c1", metal: "Silver", oz: 0.7734, typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1879, mint: "", grade: "", noGrade: false, albumId: "A1", holder: "Album" });
    go("album-A1");
  });
  await p.waitForTimeout(400);
  const info = await p.evaluate(() => {
    const top = document.querySelector(".album-top"), act = document.querySelector(".album-actions");
    return { topBtns: top ? [...top.querySelectorAll("button")].map((x) => x.textContent.trim()) : null, actBtns: act ? [...act.querySelectorAll("button")].map((x) => x.textContent.trim()) : null, stats: document.querySelectorAll(".album-stats .stat").length };
  });
  console.log(JSON.stringify(info));
  ok("Select coins and Quick grade share one row", !!info.topBtns && info.topBtns.length === 2 && /Select/.test(info.topBtns[0]) && /Quick grade/.test(info.topBtns[1]));
  ok("four stat tiles still there", info.stats === 4);
  ok("Add / Fill / Edit on one row", !!info.actBtns && /Add spot/.test(info.actBtns[0]) && info.actBtns.some((t) => /Edit spots/.test(t)));
  ok("no page errors", errors.length === 0);
  await b.close();
})();
