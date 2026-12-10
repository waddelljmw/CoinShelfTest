// Step A3a: design-name lists, also-called words and slab words (data only).
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  const r = await p.evaluate(() => {
    const lists = Object.entries(DESIGN_LISTS), bad = [];
    lists.forEach(([id, d]) => {
      const t = TYPE_BY_ID[id];
      if (!/usmint\.gov/.test(d.source || "")) bad.push(id + ": no U.S. Mint source");
      if (!t) bad.push(id + ": no coin type");
      Object.entries(d.years || {}).forEach(([y, names]) => {
        if (!names.length || names.some((n) => typeof n !== "string" || !n.trim())) bad.push(id + " " + y + ": empty name");
        if (new Set(names).size !== names.length) bad.push(id + " " + y + ": repeated name");
        if (t && (+y < t.start || +y > t.end)) bad.push(id + " " + y + ": outside the type's dates");
      });
      if (!Object.keys(d.years || {}).length) bad.push(id + ": no years");
    });
    const allWords = JSON.stringify(DESIGN_LISTS) + JSON.stringify(ALSO_CALLED) + JSON.stringify(SLAB_WORDS);
    return {
      bad,
      // the multi-design years the step names
      named: [["state-quarter", 2004, 5], ["atb-quarter", 2010, 5], ["women-quarter", 2022, 5], ["semiq-quarter", 2026, 5], ["lincoln-bicentennial", 2009, 4],
        ["jefferson-westward", 2004, 2], ["jefferson-westward", 2005, 2], ["presidential-dollar", 2007, 4], ["presidential-dollar", 2016, 3], ["innovation-dollar", 2026, 4],
        ["dc-territories-quarter", 2009, 6]].every(([id, y, n]) => designNames(id, y).length === n),
      dc: TYPE_BY_ID["dc-territories-quarter"].varieties["2009|"].length === 6 && TYPE_BY_ID["dc-territories-quarter"].varieties["2009|D"].length === 6 && !TYPE_BY_ID["dc-territories-quarter"].varieties["2009|S"] && showsP("dc-territories-quarter", 2009) && ID_CODES["dc-territories-quarter"] === "DC",
      texas: designNames("state-quarter", 2004).includes("Texas") && designNames("atb-quarter", 2010).includes("Yellowstone"),
      // album spots still come from the lists, unchanged
      spots: JSON.stringify(TYPE_BY_ID["state-quarter"].varieties["2004|D"]) === JSON.stringify(designNames("state-quarter", 2004))
        && TYPE_BY_ID["atb-quarter"].varieties["2019|W"].length === 5 && TYPE_BY_ID["lincoln-bicentennial"].varieties["2009|S"].length === 4
        && !TYPE_BY_ID["presidential-dollar"].varieties && !TYPE_BY_ID["jefferson-westward"].varieties,
      also: Object.keys(ALSO_CALLED).every((id) => TYPE_BY_ID[id]) && Object.values(ALSO_CALLED).every((w) => w === w.toLowerCase())
        && /\bkenedy\b/.test(ALSO_CALLED["kennedy-clad"]) && /\bmorgen\b/.test(ALSO_CALLED["morgan-dollar"]) && /\bmerc\b/.test(ALSO_CALLED["mercury-dime"]),
      slab: Object.values(SLAB_WORDS).every((s) => s.types.every((id) => TYPE_BY_ID[id])) && SLAB_WORDS.FB && SLAB_WORDS.VAM,
      noBrands: !/red book|pcgs|ngc|greysheet|whitman/i.test(allWords),
    };
  });
  ok("every list has a U.S. Mint source, a coin type and real names", !r.bad.length);
  if (r.bad.length) console.log(r.bad.join("\n"));
  ok("every multi-design year the step names has its names", r.named);
  ok("Texas 2004 and Yellowstone 2010 listed", r.texas);
  ok("D.C. quarter: six spots per P and D, no S spots, P shown, ID code DC", r.dc);
  ok("album spots still match the lists; new lists add no spots", r.spots);
  ok("also-called words point at real types", r.also);
  ok("slab words point at real types", r.slab);
  ok("no publisher or brand names in the lists", r.noBrands);
  ok("no page errors", errors.length === 0);
  await b.close();
})();
