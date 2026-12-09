// C1b: values and labels (S2 fixes).
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "ok   " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const c = { ...blankCoin(), id: "x", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: "1921", status: "owned", noGrade: true };
    const o = {};
    o.noNag = noBookNote(c); // circulated (not graded): no grade nag
    o.noList = noBookNote({ ...c, noGrade: false, grade: "" }); // no price list: say so first
    const v = { ...blankCoin(), id: "v", typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", denom: "1C", year: "1909", mint: "S", variety: "VDB", status: "owned" };
    o.vdb = labelOf(v); o.vdbEbay = decodeURIComponent(ebayUrl(v));
    o.dayText = dayText("2026-12-06") + "|" + dayText("2026-12-06", true);
    const al = { id: "a", slots: buildAlbumSlots(["lincoln-memorial-copper", "lincoln-memorial-zinc"], "years", 1982, 1982, false) };
    o.dups = al.slots.map((s) => slotLabel(s, al)).join(",");
    const w = { id: "w", slots: buildAlbumSlots(["jefferson-war-nickel"], "years", 1942, 1943, false) };
    o.war = w.slots.map((s) => slotLabel(s, w)).join(",");
    o.j42 = buildAlbumSlots(["jefferson-nickel"], "years", 1942, 1942, false).map((s) => s.y + "-" + s.m).join(",");
    o.key = spotIsKey({ y: 1932, m: "D", t: "washington-silver" }, { id: "a" });
    return o;
  });
  ok("no grade nag for circulated coins", r.noNag === "");
  ok("ungraded coin still gets a note", r.noList.length > 0);
  ok("1909-S VDB name and eBay words", /1909-S VDB/.test(r.vdb) && /VDB/.test(r.vdbEbay));
  ok("short dates", r.dayText === "Dec 6|Dec 6, 2026");
  ok("1982 copper/zinc labels", /1982 · copper/.test(r.dups) && /1982 · zinc/.test(r.dups));
  ok("war nickel spots say P and silver", /1942-P · silver/.test(r.war) && /1942-S · silver/.test(r.war));
  ok("no regular 1942-S spot", !/S/.test(r.j42));
  ok("1932-D is a key date spot", r.key === true);
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
