// Makes lab/server/catalog-dates.js from the app's own catalog (dates, mints, Red Book variety names). No prices.
// Run: node lab/tools/make-catalog-dates.js   (re-run when catalog/data.js, bookfacts.js or varieties.js change)
const fs = require("fs"), vm = require("vm"), path = require("path");
const root = path.join(__dirname, "..", "..");
const ctx = { window: {}, console }; vm.createContext(ctx);
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
vm.runInContext(read("catalog/data.js") + ";" + read("catalog/bookfacts.js") + ";" + read("catalog/varieties.js")
  + ";this.T=COIN_TYPES;this.E=EXACT_SLOTS;this.B=BOOK_FACTS;this.K=KNOWN_VARIETIES;this.D=DESIGN_LISTS;", ctx);
const { NUMISTA_SERIES } = { NUMISTA_SERIES: null };
const series = read("lab/server/numista-series.js");
const ids = [...series.matchAll(/^\s*"([^"]+)": \{ kind: "(\w+)"/gm)].filter((m) => m[2] !== "perDesign").map((m) => m[1]);
const out = {};
for (const id of ids) {
  const t = ctx.T.find((x) => x.id === id);
  if (!t) continue;
  const dates = new Set();
  const norm = (m) => (!m || m === "P" ? "" : m);
  let exact = false;
  const book = ctx.B[id] && ctx.B[id].circ;
  if (book) { exact = true; for (const k of book) { const d = k.split("|")[0]; const [y, m] = d.split("-"); dates.add(y + (m ? "-" + m : "")); } }
  else if (ctx.E[id]) { exact = true; for (const [y, ms] of ctx.E[id]) for (const m of String(ms).split(/\s+/).filter(Boolean)) dates.add(y + (norm(m) ? "-" + norm(m) : "")); }
  else for (let y = t.start; y <= t.end; y++) for (const m of t.mints || ["P"]) dates.add(y + (norm(m) ? "-" + norm(m) : ""));
  const vars = [];
  if (book) for (const k of book) if (k.includes("|")) vars.push(k);
  for (const [y, m, name] of ctx.K[id] || []) vars.push(`${y}${m ? "-" + m : ""}|${name}`);
  out[id] = { exact, dates: [...dates], vars };
}
// Design programs (12-13 chunk 1): the Mint's design names per year, for Numista series where each design is its own type.
const designIds = [...series.matchAll(/^\s*"([^"]+)": \{ kind: "perDesign"/gm)].map((m) => m[1]);
const designs = {};
for (const id of designIds) if (ctx.D[id] && ctx.D[id].years) designs[id] = ctx.D[id].years;
const body = `/* Made by lab/tools/make-catalog-dates.js from the app's catalog: the dates (year-mint, no letter = P) and
   variety names the app knows, per Numista-matched series. Used only by the Numista audit. No prices. */
export const CATALOG_DATES = ${JSON.stringify(out)};
// The Mint's design names by year (catalog DESIGN_LISTS) for the design programs, so a coin's design picks its Numista type.
export const DESIGN_NAMES = ${JSON.stringify(designs)};
`;
fs.writeFileSync(path.join(root, "lab/server/catalog-dates.js"), body);
console.log(Object.keys(out).length, "series,", Object.values(out).reduce((a, s) => a + s.dates.length, 0), "dates,", Object.values(out).reduce((a, s) => a + s.vars.length, 0), "varieties, exact:", Object.values(out).filter((s) => s.exact).length, "| design series:", Object.keys(designs).join(" "));
