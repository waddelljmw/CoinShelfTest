// R13f-a: sell-together blanks, restore on a full phone, first backup reminder, iPhone first-coin screen, re-add words.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const base = { kind: "coin", status: "owned", typeId: "morgan-dollar", typeName: "Morgan Dollar", family: "Morgan dollar", denom: "$1", metal: "Silver", oz: "0.77344", gradeMode: "raw", grade: "VF-20", qty: 1, year: 1881, mint: "S" };
(async () => {
  const b = await chromium.launch(); const errors = [];
  const url = "file://" + path.resolve(__dirname, "../index.html");
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url); await p.waitForTimeout(500);
  // R13-15
  const r15 = await p.evaluate(async (base) => {
    for (let i = 0; i < 9; i++) await saveCoin({ ...base, id: "n" + i, createdAt: Date.now() });
    const nine = !!backupReminder();
    await saveCoin({ ...base, id: "n9", createdAt: Date.now() });
    return [nine, /haven't saved a backup/.test(backupReminder())];
  }, base);
  ok("never backed up: quiet at 9 coins, reminds at 10 " + JSON.stringify(r15), !r15[0] && r15[1]);
  // R13-6
  await p.evaluate(() => openOrder([getCoin("n0"), getCoin("n1")]));
  await p.fill("#orderForm [name=p_n0]", "40"); await p.click("#orderForm [type=submit]"); await p.waitForTimeout(200);
  ok("a blank price stops Mark all sold", await p.evaluate(() => getCoin("n0").status === "owned" && /Type a price for each coin/.test(document.body.textContent)));
  await p.fill("#orderForm [name=p_n1]", "0"); await p.click("#orderForm [type=submit]"); await p.waitForTimeout(300);
  ok("a typed 0 is fine", await p.evaluate(() => getCoin("n0").status === "sold" && getCoin("n1").status === "sold"));
  // R13-24
  await p.evaluate(async (base) => { await saveCoin({ ...base, id: "spot", albumId: "a1", slotId: "s1" }); openCoinForm("spot"); }, base);
  ok("re-add says it leaves the album spot", /Re-add it.*put it back in its album spot/.test(await p.textContent("#sheet")));
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(200);
  // R13-5
  const r5 = await p.evaluate(async () => {
    const data = { kind: BACKUP_KIND, docs: [{ id: "c_big", data: { kind: "coin", id: "big", status: "owned", changedAt: 1 } }], photos: {}, sizeMB: 3 };
    const real = localDb.transaction.bind(localDb);
    let fail = false;
    const realPut = window.idb;
    window.idb = (s, m, fn) => (fail && s === "docs" && m === "readwrite" ? Promise.reject(Object.assign(new Error("full"), { name: "QuotaExceededError" })) : realPut(s, m, fn));
    const realCopy = window.saveSafetyCopy;
    window.saveSafetyCopy = async () => { await realCopy(); fail = true; };
    restorePending = data;
    await doRestore("keep");
    window.idb = realPut; window.saveSafetyCopy = realCopy;
    await new Promise((r) => setTimeout(r, 1500)); return document.body.textContent;
  });
  ok("full phone: restore says it didn't finish, with the size", /Restore didn't finish\. This backup needs about 3 MB/.test(r5) && !/Restored 1 coins/.test(r5));
  // R13-8
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });
  const q = await ctx.newPage(); q.on("pageerror", (e) => errors.push(e.message));
  await q.goto(url); await q.waitForTimeout(600);
  await q.click("#fab"); await q.waitForTimeout(300);
  ok("iPhone, no coins: the Home Screen screen comes first", /Before your first coin/.test(await q.textContent("#sheet")) && !(await q.$("#coinForm")));
  await q.click("[data-act=iosSkipFirst]"); await q.waitForTimeout(500);
  ok("Skip goes on to the coin form", await q.evaluate(() => !document.querySelector("#sheet").hidden && !!draft));
  const d = await b.newPage({ viewport: { width: 390, height: 844 } }); await d.goto(url + "?demo"); await d.waitForTimeout(600);
  ok("never in ?demo", await d.evaluate(() => iosFirstGate(() => {}) === false));
  console.log("errors", errors); await b.close();
})();
