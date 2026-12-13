/* Numista plug-in (live). Shown live only: Numista's terms forbid storing its prices (8.1) or caching to save
   requests (11). Every answer carries "Source: Numista" and the N# (terms 4).
   API v3 (https://api.numista.com/v3, header "Numista-API-Key"): GET types/{id}/issues, then
   GET types/{id}/issues/{issue}/prices?currency=USD -> { currency, prices: [{ grade: "vf", price }] }.
   Reply shapes come from a public Numista client library; confirm on the first real lookup (checkpoint A). */
import { MSG, numistaBand, parseGrade } from "../core.js";
import { NUMISTA_SERIES } from "../numista-series.js";

const BASE = "https://api.numista.com/v3/";
const none = (extra) => ({ status: "nomatch", msg: MSG.nomatch, ...extra });

// Which Numista type covers this coin? Exactly one, or none. Never a guess.
// `list` is the row's own table, or (12-13) the U.S. types Numista's search found for the row, kept in storage.
// 12-13 (James's real coins): a search also finds commemoratives and other designs that cover the same year
// (a 1951 "Franklin Half Dollar" search also found the Booker T. Washington Memorial half). So among the types
// covering the year: drop commemoratives unless the series is one, then keep the ones whose title names the
// series (its first special word, then all of them). Each step only narrows; exactly one left = that type.
const GENERIC = /^(cent|cents|nickel|nickels|dime|dimes|quarter|quarters|half|dollar|dollars|piece|gold|silver|platinum|oz|american|and|the|of|\$?[\d.]+|\d+\/\d+)$/;
const COMMEM = /commemorat|memorial|anniversary|centennial|centenary|exposition|olympic|privy|pattern/i;
export const seriesWords = (search) => String(search || "").toLowerCase().split(/[\s\-\/]+/).filter((w) => w && !GENERIC.test(w));
// 12-13 (James: "it should have known it was a $1"): the face value in a Numista title ("1 Dollar", "10 Dollars",
// "½ Dollar", "5 Cents", "1 Dime", "2½ Dollars") must equal the coin's own face value from the app's catalog.
// A title whose face value can't be read is kept (other steps still narrow it); one that reads differently is dropped.
const FRAC = { "½": 0.5, "¼": 0.25, "¾": 0.75 };
const UNIT = { cent: 0.01, cents: 0.01, dime: 0.1, dimes: 0.1, dollar: 1, dollars: 1, eagle: 10, eagles: 10 };
export function titleFace(title) {
  const m = String(title || "").trim().match(/^(\d+(?:[.,]\d+)?)?\s*([½¼¾])?\s*(cents?|dimes?|dollars?|eagles?)\b/i);
  if (!m || (!m[1] && !m[2])) return null;
  const n = (m[1] ? Number(m[1].replace(",", ".")) : 0) + (m[2] ? FRAC[m[2]] : 0);
  return Math.round(n * UNIT[m[3].toLowerCase()] * 1000) / 1000;
}
export function narrowTypes(hits, search, face) {
  const words = seriesWords(search), commemSeries = COMMEM.test(search || "");
  const t = (h) => String(h.title || "").toLowerCase();
  if (face > 0) hits = hits.filter((h) => { const f = titleFace(h.title); return f == null || Math.abs(f - face) < 0.0005; });
  let left = commemSeries ? hits : hits.filter((h) => !COMMEM.test(t(h)) || words.some((w) => COMMEM.test(w) && t(h).includes(w)));
  for (const keep of [(h) => !words.length || t(h).includes(words[0]), (h) => words.every((w) => t(h).includes(w))]) {
    const sub = left.filter(keep);
    if (sub.length) left = sub;
  }
  return left;
}
export const covering = (types, y) => types.filter((r) => y >= r.from && y <= r.to);
export function numistaTypeFor(coin, list) {
  const row = NUMISTA_SERIES[coin.typeId];
  if (!row || row.kind === "perDesign") return null;
  const own = Array.isArray(row.numista);
  const types = own ? row.numista : list;
  if (!Array.isArray(types)) return null;
  const hits = covering(types, Number(coin.year));
  const left = own ? hits : narrowTypes(hits, row.search, row.face);
  return left.length === 1 ? left[0].id : null;
}
// Rows with no table yet fill themselves on the first check of that series: one Numista search, U.S. coins only,
// kept forever (storing type numbers is allowed, terms 8.2). Several types for one year still means no value.
// 12-13: the search must ask for U.S. coins only (issuer=united-states). Without it Numista sorts every country's
// matches by issuer and the 50 it sent back left out the 1878-1921 Morgan and the Peace dollar.
export const STORE_ALL = "nfill2", STORE_ONE = "ntype2:";
export const searchPath = (row, year) => `types?q=${encodeURIComponent(row.search)}&issuer=united-states&category=coin&count=100&lang=en${year ? "&date=" + Number(year) : ""}`;
const canFill = (coin) => { const row = NUMISTA_SERIES[coin.typeId]; return !!row && row.kind !== "perDesign" && !Array.isArray(row.numista); };
export function readSearch(d) {
  return ((d && d.types) || []).filter((t) => /united states/i.test((t.issuer && t.issuer.name) || "") && Number(t.min_year) > 0)
    .map((t) => ({ id: t.id, from: Number(t.min_year), to: Number(t.max_year || t.min_year), title: String(t.title || "").slice(0, 80) }));
}

export function precheck(coin) {
  if (!parseGrade(coin.grade)) return { status: "skip", msg: MSG.badGrade };
  if (parseGrade(coin.grade).proof) return none({ msg: MSG.proofNumista });
  if (!numistaBand(coin.grade)) return none();
  // Known varieties (1909-S VDB, 1955 DDO) need an exact variety match: only the ones in VARIETY_ISSUES have one.
  if (coin.knownVar || (coin.variety && !varietyRule(coin))) return none();
  if (!numistaTypeFor(coin) && !canFill(coin)) return none();
  return null;
}

export const cacheKey = null; // never kept
export const needs = 5; // issues + prices (two for a 7TF 1878), plus up to two searches the first time a series or year is checked

// Pick the issue: same year, same mint (no letter = Philadelphia), and no variety note.
// A plain 1909-S must not land on the 1909-S VDB issue, so issues whose comment names a variety are left out.
// A comment that only says a design detail is ABSENT ("without VDB", "no motto") counts as plain (12-13: 1909-S).
// 12-13 variety review: a bare "No ..." is NOT plain on its own ("No D" on a 1922 cent is the costly variety),
// only "no motto" / "no initials" / "no VDB". A note about a missing or extra mint mark is always a variety
// (1922 "No D", "Without mint mark", "Weak D"), as are overdates, doubled dies, legs, dates and errors, which
// never start with "without". Two issues still left = no value, never a guess.
const PLAIN_NOTE = /^\s*(without|w\/o|plain|regular|normal|common\b|no\s+(motto|initials|"?vdb))/i;
const MINT_NOTE = /mint\s*-?\s*mark|mintmark|\b(D|S|O|CC|W|P)\b|\/\d/;
// Every part of the note must say "without ..."; 'Without initials "VDB"; repunched mintmark' is a variety.
export const isPlain = (i) => { const t = String(i.comment || "").trim(); return !t || t.split(/[;,]|\band\b/).every((p) => PLAIN_NOTE.test(p) && !MINT_NOTE.test(p)); };
export const sameDate = (i, coin) => Number(i.gregorian_year ?? i.year) === Number(coin.year)
  && String(i.mint_letter || "P").toUpperCase() === String(coin.mint || "P").toUpperCase();
// Proof issues are never a match for a coin that isn't a proof (proof coins don't reach Numista at all in v1).
export const isProofIssue = (i) => /\bproofs?\b/i.test(String(i.comment || "")) || i.is_proof === true;
// 12-13: varieties whose Numista issue note is a fixed name. Checked against PCGS CoinFacts / the PCGS silver
// dollar encyclopedia: 1878 has three reverses: 1st = 8 Tail Feathers, 2nd = 7 Tail Feathers Reverse of 1878
// (parallel top arrow feather), 3rd = 7 Tail Feathers Reverse of 1879 (slanted arrow). 7 over 8 has no Numista
// issue of its own, so it gets no value.
// James's rule (12-13): a plain 1878 (any mint) IS 7 Tail Feathers; users say 8TF or 7/8TF when it's one of those.
// A 7TF coin with no "Reverse of ..." gets the LOWER of the 2nd and 3rd reverse prices (his conservative rule,
// like band prices), labeled so. Only when an exact plain issue is missing for that mint.
const R = (n) => new RegExp(`^\\s*${n} reverse\\s*$`, "i");
export const VARIETY_ISSUES = {
  "morgan-dollar": {
    "1878|8 tail feathers": { want: [R("1st")] },
    "1878|7 tail feathers reverse of 1878": { want: [R("2nd")] },
    "1878|7 tail feathers reverse of 1879": { want: [R("3rd")] },
    "1878|7 tail feathers": { want: [R("2nd"), R("3rd")], plainFirst: true, note: "7TF, lower of 2 reverses" },
    "1878|": { want: [R("2nd"), R("3rd")], plainFirst: true, note: "7TF, lower of 2 reverses" },
  },
};
// "8TF", "8 TF", "8 tail feathers", "7TF Rev of 1878", "7 Tail Feathers, Reverse of 1878" all read the same.
export const normVariety = (v) => String(v || "").toLowerCase().replace(/(\d)\s*tf\b/g, "$1 tail feathers").replace(/\brev\b\.?/g, "reverse")
  .replace(/(\d)\s*\/\s*(\d)/g, "$1 over $2").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
function varietyRule(coin) {
  const t = VARIETY_ISSUES[coin.typeId];
  return (t && t[`${Number(coin.year)}|${normVariety(coin.variety)}`]) || null;
}
const issuesOf = (issues) => (Array.isArray(issues) ? issues : (issues && (issues.issues || issues.items)) || []);
// The issue(s) to price: { list: [one issue], note? }, or for James's 7TF rule { list: [2nd, 3rd], note }, or null.
export function pickIssues(issues, coin) {
  const rule = varietyRule(coin);
  if (coin.variety && !rule) return null;
  const dated = issuesOf(issues).filter((i) => sameDate(i, coin) && !isProofIssue(i));
  if (!rule || rule.plainFirst) {
    const plain = dated.filter(isPlain);
    if (plain.length === 1) return { list: plain };
    if (!rule) return null;
  }
  const hits = rule.want.map((re) => dated.filter((i) => re.test(String(i.comment || ""))));
  if (hits.some((h) => h.length > 1)) return null;
  const list = hits.flat();
  if (!list.length) return null;
  if (rule.want.length === 1) return { list };
  return { list, note: list.length > 1 ? rule.note : undefined };
}
export function pickIssue(issues, coin) {
  const p = pickIssues(issues, coin);
  return p && p.list.length === 1 ? p.list[0] : null;
}

// The year+mint issues Numista has, with their notes, for the "why" message.
export function issueNotes(issues, coin) {
  return issuesOf(issues).filter((i) => sameDate(i, coin) && !isProofIssue(i)).map((i) => String(i.comment || "").trim() || "no note");
}

export function readPrices(d, coin) {
  const band = numistaBand(coin.grade);
  if (!d || d.currency !== "USD") return null; // v1 is US dollars only; any other answer is refused
  const p = (d.prices || []).find((x) => String(x.grade).toLowerCase() === band.key);
  return p && Number(p.price) > 0 ? { value: Number(p.price), band: band.word } : null;
}

const answer = (typeId, issueId, v) => ({
  status: "ok", value: v.value, band: v.band, label: `${v.band} · Numista`,
  nId: typeId, issueId, link: `https://en.numista.com/catalogue/pieces${typeId}.html`,
  credit: "Source: Numista", liveOnly: true,
});

// 12-13 (James: "will that include full bell lines?"): Numista prices the plain coin only. Strike and color
// designations (FB / FBL / Full Bands, Special Mint Set, Red or Red-Brown copper) are not split there, so the
// coin gets the plain coin's Numista price, which is usually LOWER (conservative), and the row says so.
export function designationNotes(coin) {
  const n = [];
  if (coin.fbl) n.push("Numista doesn't price full-strike coins (FB, FBL, Full Bands): this is the plain coin's price, usually lower.");
  if (coin.sms) n.push("Numista doesn't price Special Mint Set coins separately: this is the regular coin's price.");
  if (/^(RD|RB)$/i.test(String(coin.cuColor || ""))) n.push(`Numista doesn't price copper color: this price isn't for ${String(coin.cuColor).toUpperCase() === "RD" ? "Red" : "Red-Brown"} only, usually lower.`);
  return n;
}

export async function lookup(coin, { env, fetch, kv }) {
  const headers = { "Numista-API-Key": env.NUMISTA_KEY, Accept: "application/json" };
  let requests = 0;
  const get = async (path) => {
    let res;
    try { res = await fetch(BASE + path, { headers }); } catch { return { fail: true }; }
    requests++;
    if (!res.ok) return { fail: res.status !== 404, missing: res.status === 404 };
    try { return { body: await res.json() }; } catch { return { fail: true }; }
  };
  let id = numistaTypeFor(coin);
  if (!id && canFill(coin)) {
    const row = NUMISTA_SERIES[coin.typeId], key = STORE_ONE + coin.typeId, y = Number(coin.year);
    const all = kv ? JSON.parse((await kv.get(STORE_ALL)) || "null") : null; // filled all at once (/api/numista-fill)
    let list = (all && all.types && all.types[coin.typeId]) || (kv ? JSON.parse((await kv.get(key)) || "null") : null);
    let changed = false;
    if (!list) {
      const sr = await get(searchPath(row));
      if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
      list = readSearch(sr.body); changed = true;
    }
    if (!covering(list, y).length) { // nothing kept covers this year: one search for that year only, added to the list
      const sr = await get(searchPath(row, y));
      if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
      const more = readSearch(sr.body).filter((t) => !list.some((x) => x.id === t.id));
      if (more.length) { list = [...list, ...more]; changed = true; }
    }
    if (kv && changed && list.length) await kv.put(key, JSON.stringify(list));
    id = numistaTypeFor(coin, list);
    if (!id) { // say why, in plain words (lab, 12-13: James's 1909-S cent)
      const hits = narrowTypes(covering(list || [], y), row.search, row.face);
      return none({ requests, msg: hits.length ? `Numista lists ${hits.length} coin types for ${y} (${hits.slice(0, 3).map((h) => h.title).join("; ")}), so it can't tell which. Enter your own value or open the site.` : `Numista's list has no coin type for ${y} here. Enter your own value or open the site.` });
    }
  }
  if (!id) return none({ requests });
  const iss = await get(`types/${id}/issues?lang=en`);
  if (iss.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
  const pick = iss.body && pickIssues(iss.body, coin);
  if (!pick) {
    const notes = issueNotes(iss.body, coin), d = `${coin.year}${coin.mint && coin.mint !== "P" ? "-" + coin.mint : ""}`;
    return none({ nId: id, link: `https://en.numista.com/catalogue/pieces${id}.html`, requests,
      msg: notes.length ? `Numista lists ${notes.length} ${d} issues on N# ${id} (${notes.slice(0, 4).join("; ")}), so no single plain match. Enter your own value or open the site.`
        : `Numista's coin type N# ${id} has no ${d} issue. Enter your own value or open the site.` });
  }
  let best = null;
  for (const issue of pick.list) { // one issue, or James's 7TF rule: the lower of the two; a price missing on either = no value
    const pr = await get(`types/${id}/issues/${issue.id}/prices?currency=USD&lang=en`);
    if (pr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
    const v = pr.body && readPrices(pr.body, coin);
    if (!v) return none({ nId: id, link: `https://en.numista.com/catalogue/pieces${id}.html`, requests });
    if (!best || v.value < best.v.value) best = { issue, v };
  }
  const out = answer(id, best.issue.id, best.v);
  const notes = [];
  if (pick.note) { out.label = `${best.v.band} · Numista (${pick.note})`; notes.push("7TF: the lower of Numista's Reverse of 1878 and Reverse of 1879 prices. Mark the coin's reverse in Edit to get its own price."); }
  notes.push(...designationNotes(coin));
  if (notes.length) out.note = notes.join(" ");

  return { ...out, requests };
}

export const ready = (env) => !!env.NUMISTA_KEY;
export { answer as numistaAnswer };
