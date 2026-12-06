// R13z-F (v0.170.2): coins dated two ways are named the way the coin reads. Shown only; saved data is unchanged.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const base = { kind: "coin", status: "owned", createdAt: 1, typeId: "kennedy-clad", typeName: "Kennedy Half Dollar", denom: "50C", year: "1976", mint: "S", qty: 1, grade: "", gradeMode: "raw" };
    const c = { ...base, id: "a", label: "1976-S Kennedy Half Dollar 50C" };
    put("c_a", c);
    return {
      shown: labelOf(c), saved: getCoin("a").label, plain: plainLabelOf(c),
      typed: labelOf({ ...c, label: "1976 Dad's half", labelEdited: true }),
      cent: labelOf({ ...base, typeId: "lincoln-memorial-copper", typeName: "Lincoln Memorial Cent", mint: "", label: "" }),
      look: lookupLabel({ typeId: "washington-clad", year: 1976, mint: "D" }),
      eagle: lookupLabel({ typeId: "silver-eagle", year: 2026, mint: "" }),
      want: wantLabel({ typeId: "ike-clad", typeName: "Eisenhower Dollar", denom: "$1", year: 1976, mint: "" }),
      ebay: decodeURIComponent(ebayUrl(c)),
      find: ["1976", "1976-s", "1976 s", "1776-1976", "1776-s"].every((q) => coinMatchesQ(c, q)),
    };
  });
  ok("shown as the coin reads: " + r.shown, r.shown === "1776–1976-S Kennedy Half Dollar 50C");
  ok("saved name unchanged", r.saved === "1976-S Kennedy Half Dollar 50C" && r.plain === r.saved);
  ok("a hand-typed name is left alone", r.typed === "1976 Dad's half");
  ok("1976 cent stays 1976: " + r.cent, r.cent.startsWith("1976 "));
  ok("search rows: " + r.look, r.look.startsWith("1776–1976-D "));
  ok("2026: " + r.eagle, r.eagle.startsWith("1776–2026 "));
  ok("want list: " + r.want, r.want.startsWith("1776–1976 "));
  ok("eBay search keeps the plain year", !r.ebay.includes("1776"));
  ok("every spelling still finds it", r.find);
  await p.evaluate(() => go("coin-a")); await p.waitForTimeout(300);
  ok("coin page title", (await p.textContent("main h1")).startsWith("1776–1976-S"));
  ok("no page errors " + errors.join("|"), !errors.length);
  await b.close();
})();
