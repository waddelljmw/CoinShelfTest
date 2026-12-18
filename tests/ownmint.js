// Own-values loader: per-year mint check, 1895 Morgan, odd Year cells, single-mint fill-in. Made-up numbers only.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => { window.SHIPPED_PRICE_BOOK = null; });
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  const parse = (rows) => p.evaluate((rows) => { loadOvText("Coin type,Year,Mint,Grade,Value\n" + rows.join("\n"), "t.csv"); const r = ovParse(); return { cells: r.cells.map((c) => c.id + "|" + c.key + "|" + c.g), bad: r.bad.map((x) => x.why), notes: r.notes }; }, rows);
  let r = await parse(["Wheat Cent,1922 S,,MS-63,5", "Morgan Dollar,1886 CC,,MS-63,5", "Peace Dollar,1921 D,,MS-63,5", "Morgan Dollar,1881 S,,MS-63,50"]);
  ok("wrong-year mints are skipped (1922 S wheat, 1886 CC Morgan, 1921 D Peace)", r.bad.length === 3 && r.cells.length === 1 && /1881-S/.test(r.cells[0]));
  r = await parse(["Morgan Dollar,1895,,MS-63,5", "Morgan Dollar,1895 P,,MS-63,5", "Morgan Dollar,1895 O,,MS-63,5", "Morgan Dollar,1895,S,MS-63,5", "Morgan Dollar,1895,,PR-63,5"]);
  ok("1895 Morgan: plain/P business strikes skipped, O, S and proof load", r.bad.length === 2 && r.cells.length === 3 && /Philadelphia made proofs only/.test(r.bad[0]));
  r = await parse(["Morgan Dollar,1881 (S),,MS-63,5", "Morgan Dollar,1881/S,,MS-63,5", "Morgan Dollar,1881 San Francisco,,MS-63,5", "Morgan Dollar,1881S,,MS-63,5", "Morgan Dollar,1881-S,,MS-63,6", "Morgan Dollar,1881,S,MS-63,7"]);
  ok("odd Year cells are reported, normal forms still load", r.bad.length === 3 && /Mint column/.test(r.bad[0]) && r.cells.length === 1);
  r = await parse(["Wheat Cent,1922,,MS-63,5", "Peace Dollar,1921,,MS-63,5", "Morgan Dollar,1881,,MS-63,5"]);
  ok("single-mint dates fill the mint in (1922 wheat = D); Peace 1921 stays plain; 1881 Morgan stays plain", r.cells.some((c) => /wheat.*\|1922-D\|/.test(c)) && r.cells.some((c) => /peace.*\|1921\|/.test(c)) && r.cells.some((c) => /morgan-dollar\|1881\|/.test(c)) && r.notes.length === 1 && /only mint for 1922/.test(r.notes[0]));
  await p.evaluate(() => { loadOvText("Coin type,Year,Grade,Value\nWheat Cent,1922,MS-63,5", "t.csv"); });
  const sheet = await p.textContent(".sheet");
  ok("preview says a mint was filled in and lists it", /1 mint mark filled in/.test(sheet) && /Filled-in mints/.test(sheet));
  await p.evaluate(() => { closeSheet && closeSheet(); go("value"); }); await p.waitForTimeout(250);
  ok("Load screen shows the Needs columns line", /Needs columns: Coin type, Year, Grade and Value/.test(await p.textContent("body")));
  console.log("errors", JSON.stringify(errors));
  await b.close();
})();
