// Step 52p: a pocket album shows a short coin name in each filled pocket, and nothing runs off a narrow phone.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 740 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  ok("short names", await p.evaluate(() => pocketCoinName({ year: 1964, typeName: "Washington Quarter" }) === "Washington" && pocketCoinName({ year: 1921, typeName: "Morgan Dollar" }) === "Morgan"));
  await p.evaluate(async () => {
    await saveCoin({ ...blankCoin(), id: "pk", typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", boxId: "pb", boxTray: 1, boxRow: 1, boxSlot: 1 });
    await put("b_pb", { kind: "box", id: "pb", type: "pocket", name: "Pockets", rows: 3, perRow: 3, trays: 1, createdAt: 1 });
    go("box-pb");
  });
  await p.waitForTimeout(500);
  const t = await p.evaluate(() => (document.querySelector(".slot .pk-name") || {}).textContent || "");
  ok("name shows in the pocket (" + t + ")", t === "Morgan");
  ok("no sideways scroll", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  console.log("errors", errors);
  await b.close();
})();
