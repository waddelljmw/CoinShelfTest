const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const r = await p.evaluate(() => {
    const ids = ["draped-bust-dime", "draped-bust-quarter", "early-half", "early-dollar", "early-2-5", "gold-3", "early-5", "early-10"];
    const codes = Object.values(ID_CODES).concat(Object.values(ID_CODES_OTHER));
    const found = (q) => typeMatches(q).rest.map((t) => t.id);
    return {
      coded: ids.every((i) => TYPE_BY_ID[i] && ID_CODES[i]) && new Set(codes).size === codes.length,
      // every listed year is accepted, every other year inside the dates is refused
      years: ids.every((i) => { const t = TYPE_BY_ID[i], have = EXACT_SLOTS[i].map((x) => x[0]);
        for (let y = t.start; y <= t.end; y++) if (have.includes(y) !== !yearProblem(i, y, "coin")) return false; return true; }),
      mints: ids.every((i) => EXACT_SLOTS[i].every(([, ms]) => ms.split(" ").every((m) => TYPE_BY_ID[i].mints.includes(m)))),
      never: !!neverMade("gold-3", 1878, "S") && !neverMade("gold-3", 1856, "S") && !!neverMade("early-5", 1820, "D") && !neverMade("early-2-5", 1839, "O"),
      s3: found("$3"), d: found("dollar"),
      w: lookupMatches("1878 $3").map((x) => x.typeId), w2: lookupMatches("1799 dollar").map((x) => x.typeId),
    };
  });
  ok("8 early types with unique ID codes", r.coded);
  ok("never-struck years are refused", r.years);
  ok("date list mints belong to the type", r.mints);
  ok("never-made mints caught", r.never);
  ok("$3 and early dollar found by search", r.s3.includes("gold-3"));
  ok("1878 $3 and 1799 dollar offered", r.w.includes("gold-3") && r.w2.includes("early-dollar"));
  ok("no page errors", errors.length === 0);
  if (!r.w.includes("gold-3") || !r.w2.includes("early-dollar")) console.log(JSON.stringify(r));
  await b.close();
})();
