const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
// R13z-C: Bicentennial and 1776 dates (labels, new Kennedy albums, every way of typing the date).
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const key = (q) => searchRows(q).map((x) => [x.typeId, x.year, x.mint, x.v || "", x.pf ? 1 : 0].join("/")).join(",");
    const bad = [];
    for (const y of [1976, 2026]) for (const sep of ["-", "–", "—", "~", "/", " ", " - ", " ~ ", " / "]) {
      const t = "1776" + sep + y;
      for (const [typed, plain] of [[t, "" + y], [t + "-S", y + "-s"], [t + " s", y + " s"], [t + " S", y + " S"], [t + "-d", y + "-d"], [t + "–S", y + "-s"], [t + " half", y + " half"], ["half " + t, "half " + y]]) {
        const rows = searchRows(typed), types = DUAL_DATE[y];
        const want = readDualDate(plain), got = readDualDate(typed);
        if (got.years.join() !== "" + y) bad.push("year " + typed);
        if (lookupParse(got.q).mint !== lookupParse(plain.toLowerCase()).mint || lookupParse(got.q).rest.join() !== lookupParse(plain.toLowerCase()).rest.join()) bad.push("parse " + typed + " => " + got.q);
        if (!rows.every((x) => x.year === y && types.includes(x.typeId))) bad.push("rows " + typed);
      }
    }
    const ikes = (q) => searchRows(q).filter((x) => x.typeId.startsWith("ike") && !x.pf);
    const alone = searchRows("1776").map((x) => x.year);
    const plain = ["2026 dime", "1976 half", "1976", "2026", "1976-s", "1909 vdb"].filter((q) => readDualDate(q).q !== q || readDualDate(q).years.length);
    const coin = (typeId, year, mint) => ({ kind: "coin", id: "x", typeId, typeName: TYPE_BY_ID[typeId].name, denom: TYPE_BY_ID[typeId].denom, year: "" + year, mint, status: "owned", qty: 1 });
    const mk = (types, s, e) => buildAlbumSlots(types, "date", s, e);
    const slots = mk(["kennedy-clad"], 1975, 1977), sS = slots.find((s) => s.y === 1976 && s.m === "S");
    const alb = (id) => ({ typeIds: [id] });
    return {
      bad,
      ik: [ikes("1776-1976 dollar").length, ikes("1776-1976-S ike").length, ikes("ike 1776-1976").length, ikes("1776-1976 eisenhower").length, ikes("1776-1976 $1").length],
      nick: ["1776-1976 jfk", "1776-1976 kennedy", "1776-1976 half"].map((q) => searchRows(q).some((x) => x.typeId === "kennedy-clad")),
      alone: [alone.includes(1976), alone.includes(2026), alone.every((y) => y === 1976 || y === 2026)],
      bi: searchRows("bicentennial").length > 0 && searchRows("bicentennial").every((x) => x.year === 1976),
      plain,
      list: [coinMatchesQ(coin("kennedy-clad", 1976, "D"), "1776-1976"), coinMatchesQ(coin("kennedy-clad", 1976, "D"), "1776-1976-D"), !coinMatchesQ(coin("kennedy-clad", 1976, "D"), "1776-1976-S"), !coinMatchesQ(coin("lincoln-memorial-copper", 1976, ""), "1776-1976"), coinMatchesQ(coin("kennedy-clad", 1976, ""), "1776"), coinMatchesQ(coin("jefferson-nickel", 2026, ""), "1776"), coinMatchesQ(coin("jefferson-nickel", 2026, ""), "1776 ~ 2026 nickel"), !coinMatchesQ(coin("kennedy-clad", 1977, ""), "1776-1976"), coinMatchesQ(coin("ike-clad", 1976, ""), "bicentennial")],
      spot: !!sS && sS.v === "Silver Clad",
      label: slotLabel(sS), old: slotLabel({ y: 1976, m: "D" }, alb("washington-clad")), n26: slotLabel({ y: 2026, m: "", t: "jefferson-nickel" }), no: [slotLabel({ y: 1976, m: "", t: "jefferson-nickel" }), slotLabel({ y: 2026, m: "", t: "sacagawea-dollar" })],
      keep: slots.every((s) => typeof s.y === "number"),
    };
  });
  ok("every way of typing the dual date reads as that year " + r.bad.slice(0, 5).join("; "), !r.bad.length);
  ok("Ike rows always show: " + r.ik, r.ik.every((n) => n > 0) && r.ik[0] === 3);
  ok("jfk / kennedy / half still work", r.nick.every(Boolean));
  ok("'1776' alone shows both years", r.alone.every(Boolean));
  ok("'bicentennial' alone is 1976", r.bi);
  ok("plain years untouched", !r.plain.length);
  ok("coin list matches " + r.list, r.list.every(Boolean));
  ok("new Kennedy albums get a 1976-S Silver Clad spot", r.spot);
  ok("spot labels " + [r.label, r.old, r.n26, r.no], r.label === "1776–1976-S" && r.old === "1776–1976-D" && r.n26 === "1776–2026" && r.no.join() === "1976,2026");
  ok("saved years stay numbers", r.keep);
  await p.click("#fab"); await p.fill("#typeSearch", "bicentennial"); await p.waitForTimeout(150);
  ok("Add coin: 'bicentennial' still lists coin types", (await p.$$("#typeList [data-act=pickType]")).length > 0);
  await p.fill("#typeSearch", "1776-1976 half"); await p.waitForTimeout(150);
  ok("Add coin: a dual date lists the exact coins", (await p.$$("#typeList [data-act=whatPick]")).length > 0);
  ok("no page errors " + errors.join("|"), !errors.length);
  await b.close();
})();
