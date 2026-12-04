// Step 53k: split mintage figures for shared years, and Key date / mintage lookups that use the coin's variety.
const { chromium } = require("./_compat");
const ok = (name, v) => console.log((v ? "PASS " : "FAIL ") + name);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(200);
  const r = await p.evaluate(() => {
    PRICE_BOOK.mintage = {};
    const mk = (typeId, year, mint, x) => ({ typeId, year, mint: mint || "", gradeMode: "raw", grade: "VF-20", ...x });
    const t = (...a) => { const m = mintageInfo(mk(...a)); return m ? m.text : null; };
    const key = (...a) => !!keyDateInfo(mk(...a)), semi = (...a) => isSemiKey(mk(...a));
    const vdb = mk("lincoln-wheat", 1909, "S", { variety: "VDB" });
    const rows = lookupRowsHtml("1909-S VDB");
    return {
      vdbS: t("lincoln-wheat", 1909, "S", { variety: "VDB" }), plainS: t("lincoln-wheat", 1909, "S"), typedVdb: t("lincoln-wheat", 1909, "S", { knownVar: "vdb" }),
      vdbP: t("lincoln-wheat", 1909, "", { variety: "VDB" }), hr: t("saint-gaudens-20", 1907, "", { knownVar: "High Relief" }), sg: t("saint-gaudens-20", 1907),
      vdbKey: key("lincoln-wheat", 1909, "S", { variety: "VDB" }), plainKey: key("lincoln-wheat", 1909, "S"), plainSemi: semi("lincoln-wheat", 1909, "S"),
      indianKey: key("indian-cent", 1909, "S"), slqKey: key("standing-liberty-quarter", 1916), peaceKey: key("peace-dollar", 1921), peaceSemi: semi("peace-dollar", 1921),
      proof: key("lincoln-wheat", 1909, "S", { variety: "VDB", grade: "PR-63" }),
      card: coinCardHtml(vdb, { lookup: true }), line: mintageLine(vdb), rows,
      // every split figure belongs to a real type, year and mint, and never doubles a figure in the main list
      bad: Object.entries(MINT_SPLIT).flatMap(([id, yrs]) => Object.entries(yrs).flatMap(([y, row]) => Object.keys(row).filter((k) => { const ty = TYPE_BY_ID[id], m = k.split("|")[0]; return !ty || +y < ty.start || +y > ty.end || !ty.mints.includes(m) || ((MINT_RECORDS[id] || {})[y] || {})[m] != null; }).map((k) => id + y + k))),
    };
  });
  ok("VDB figure", r.vdbS === "484,000" && r.vdbP === "27,995,000" && r.typedVdb === "484,000");
  ok("blank variety gets the plain figure", r.plainS === "1,825,000" && r.sg === "361,667");
  ok("High Relief typed", r.hr === "12,367");
  ok("1909-S VDB key, plain 1909-S semi-key", r.vdbKey && !r.plainKey && r.plainSemi);
  ok("1909-S Indian and 1916 Standing Liberty key", r.indianKey && r.slqKey);
  ok("1921 Peace semi-key, not key", !r.peaceKey && r.peaceSemi);
  ok("proofs never", !r.proof);
  ok("card and line name the source", /Key date/.test(r.card) && /published mint records/.test(r.card) && /484,000/.test(r.line) && /published mint records/.test(r.line));
  ok("search row: Key date and mintage", /Key date/.test(r.rows) && /484,000/.test(r.rows));
  ok("split list is clean" + (r.bad.length ? " " + r.bad.join(",") : ""), !r.bad.length);
  const spot = await p.evaluate(() => {
    const a = { id: "A53", title: "Cents", typeId: "lincoln-wheat", albumType: "custom", slots: [{ y: 1909, m: "S", v: "VDB" }] };
    put("a_A53", a); const al = getAlbum("A53"); if (!al) return "no album";
    const s = withSlotIds(al).slots[0];
    openSlotMenu({ dataset: { album: "A53", sid: s.id || "", y: "1909", m: "S", v: "VDB" } });
    return document.body.innerText;
  });
  ok("album spot: Key date and mintage", /Key date/i.test(spot) && /484,000/.test(spot));
  ok("no page errors", !errors.length);
  await b.close();
})();
