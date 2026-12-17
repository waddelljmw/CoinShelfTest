// R13z-E (v0.170.1): search fixes, typed one letter at a time.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const add = (id, x) => put("c_" + id, { kind: "coin", id, status: "owned", createdAt: 1, typeId: "lincoln-wheat", typeName: "Lincoln Wheat Cent", family: "Lincoln cent", denom: "1C", year: "1947", mint: "S", grade: "VF-20", gradeMode: "raw", qty: 1, metal: "Copper", ...x });
    put("a_a1", { kind: "album", id: "a1", name: "Lincoln Cents 1909–1958", typeId: "lincoln-wheat", createdAt: 1 });
    add("s47", { albumId: "a1" }); add("s09", { year: "1909", albumId: "a1" }); add("note", { year: "1950", notes: "from a 1931 jar" });
    add("k76", { typeId: "kennedy-clad", typeName: "Kennedy Half Dollar", family: "Half dollar", denom: "50C", year: "1976", mint: "", metal: "Clad" });
    put("a_k", { kind: "album", id: "k", name: "Kennedy halves", typeId: "kennedy-clad", typeIds: ["kennedy-clad"], start: 1975, end: 1977, removed: [], createdAt: 2, slots: buildSlots("kennedy-clad", 1975, 1977) });
    render();
  });
  const own = (q) => p.evaluate((q) => ownedCoins().filter((c) => coinMatchesQ(c, q)).map((c) => c.id).sort().join(), q);
  for (const q of ["1909s", "1909-s", "1909 s"]) ok(`${q}: only the 1909-S, not the album's years`, (await own(q)) === "s09");
  ok("1958 no longer lists the album's coins", (await own("1958")) === "");
  ok("a year in a note still found", (await own("1931")) === "note");
  ok("album words still found", (await own("lincoln 1947")) === "s47");

  // Home search, with filters left on from before.
  await p.evaluate(() => { Object.assign(listState, { family: "Lincoln cent", metal: "Copper", cert: "cert", stage: "forsale", f: { fav: "1" } }); go("home"); });
  await p.waitForTimeout(200);
  await p.click("#homeSearch"); await p.keyboard.type("k"); await p.waitForTimeout(250);
  await p.keyboard.type("ennedy"); await p.waitForTimeout(600);
  ok("Home search clears leftover filters", (await p.evaluate(() => listState._shown.map((c) => c.id).join())) === "k76");

  const typeIn = async (sel, text, from, check) => {
    const bad = []; await p.fill(sel, ""); await p.waitForTimeout(450);
    for (let i = 0; i < text.length; i++) { await p.click(sel); await p.press(sel, "End"); await p.keyboard.type(text[i]); await p.waitForTimeout(450); if (i + 1 >= from && !(await check())) bad.push(text.slice(0, i + 1)); }
    return bad;
  };
  for (const text of ["1776-1976", "1776 1976", "1776 ~ 2026", "1776–1976-s", "1776-1976-"]) {
    const bad = await typeIn("#coinSearch", text, 4, () => p.evaluate(() => searchRows(listState.q).length > 0));
    ok(`${JSON.stringify(text)}: list stays while typing ${bad.join("|")}`, !bad.length);
  }
  await p.fill("#coinSearch", "197");
  ok("3 digits: says to type the full year", (await p.textContent("main")).includes("Type the full year to see every coin made."));
  ok("3 digits: no 'None of your coins match'", !(await p.textContent("main")).includes("None of your coins match"));

  await p.fill("#coinSearch", "1976"); await p.waitForTimeout(200);
  const n = () => p.$$eval("[data-act=lookupOpen]", (e) => e.length);
  const short = await n();
  await p.click("[data-act=lookupAll]"); await p.waitForTimeout(200);
  const long = await n();
  ok(`Show all: ${short} then ${long}, Eisenhower included`, long > short && (await p.textContent("main")).includes("Eisenhower"));
  await p.fill("#coinSearch", "1964"); await p.waitForTimeout(200);
  ok("a new search starts short again", !!(await p.$("[data-act=lookupAll]")));

  // What I need
  const need = (q) => p.evaluate((q) => allNeedRows().filter((r) => rowMatches(r, q)).map((r) => r.s.y + (r.s.m || "")).join(), q);
  const all76 = await need("1976");
  for (const q of ["1776", "1776-1976", "1776-", "bicentennial"]) ok(`What I need ${q}: ${await need(q)}`, all76 !== "" && (await need(q)) === all76);
  ok("What I need 1776-1976-s: S only", (await need("1776-1976-s")) === "1976S");

  // Add coin
  await p.evaluate(() => { go("home"); }); await p.waitForTimeout(200);
  await p.click("[data-act=add], .fab"); await p.waitForTimeout(300);
  if (!(await p.$("#typeSearch"))) await p.click("[data-act=what][data-v=us]");
  await p.fill("#typeSearch", "1976"); await p.waitForTimeout(200);
  const m = () => p.$$eval("#typeList [data-act=whatPick]", (e) => e.length);
  const a = await m(); await p.click("[data-act=whatAll]"); await p.waitForTimeout(200);
  ok(`Add coin Show all: ${a} then ${await m()}`, (await m()) > a && (await p.isVisible("#typeList")));
  ok("no page errors " + errors.join("|"), !errors.length);
  await b.close();
})();
