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
export function numistaTypeFor(coin, list) {
  const row = NUMISTA_SERIES[coin.typeId];
  if (!row || row.kind === "perDesign") return null;
  const types = Array.isArray(row.numista) ? row.numista : list;
  if (!Array.isArray(types)) return null;
  const y = Number(coin.year);
  const hits = types.filter((r) => y >= r.from && y <= r.to);
  return hits.length === 1 ? hits[0].id : null;
}
// Rows with no table yet fill themselves on the first check of that series: one Numista search, U.S. coins only,
// kept forever (storing type numbers is allowed, terms 8.2). Several types for one year still means no value.
const canFill = (coin) => { const row = NUMISTA_SERIES[coin.typeId]; return !!row && row.kind !== "perDesign" && !Array.isArray(row.numista); };
export function readSearch(d) {
  return ((d && d.types) || []).filter((t) => /united states/i.test((t.issuer && t.issuer.name) || "") && Number(t.min_year) > 0)
    .map((t) => ({ id: t.id, from: Number(t.min_year), to: Number(t.max_year || t.min_year), title: String(t.title || "").slice(0, 80) }));
}

export function precheck(coin) {
  if (!parseGrade(coin.grade)) return { status: "skip", msg: MSG.badGrade };
  if (parseGrade(coin.grade).proof) return none({ msg: MSG.proofNumista });
  if (!numistaBand(coin.grade)) return none();
  // Known varieties (1909-S VDB, 1955 DDO) need an exact variety match; v1 has none for Numista.
  if (coin.variety || coin.knownVar) return none();
  if (!numistaTypeFor(coin) && !canFill(coin)) return none();
  return null;
}

export const cacheKey = null; // never kept
export const needs = 3; // issues + prices, plus one search the first time a series is checked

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
const isPlain = (i) => { const t = String(i.comment || "").trim(); return !t || t.split(/[;,]|\band\b/).every((p) => PLAIN_NOTE.test(p) && !MINT_NOTE.test(p)); };
const sameDate = (i, coin) => Number(i.gregorian_year ?? i.year) === Number(coin.year)
  && String(i.mint_letter || "P").toUpperCase() === String(coin.mint || "P").toUpperCase();
const issuesOf = (issues) => (Array.isArray(issues) ? issues : (issues && (issues.issues || issues.items)) || []);
export function pickIssue(issues, coin) {
  const hits = issuesOf(issues).filter((i) => sameDate(i, coin) && isPlain(i));
  return hits.length === 1 ? hits[0] : null;
}

// The year+mint issues Numista has, with their notes, for the "why" message.
export function issueNotes(issues, coin) {
  return issuesOf(issues).filter((i) => sameDate(i, coin)).map((i) => String(i.comment || "").trim() || "no note");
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
    const key = "ntype:" + coin.typeId;
    const all = kv ? JSON.parse((await kv.get("nfill")) || "null") : null; // filled all at once (/api/numista-fill)
    let list = (all && all.types && all.types[coin.typeId]) || (kv ? JSON.parse((await kv.get(key)) || "null") : null);
    if (!list) {
      const row = NUMISTA_SERIES[coin.typeId];
      const sr = await get(`types?q=${encodeURIComponent(row.search)}&category=coin&count=50&lang=en`);
      if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
      list = readSearch(sr.body);
      if (kv && list.length) await kv.put(key, JSON.stringify(list));
    }
    id = numistaTypeFor(coin, list);
    if (!id) { // say why, in plain words (lab, 12-13: James's 1909-S cent)
      const y = Number(coin.year), hits = (list || []).filter((r) => y >= r.from && y <= r.to);
      return none({ requests, msg: hits.length ? `Numista lists ${hits.length} coin types for ${y} (${hits.slice(0, 3).map((h) => h.title).join("; ")}), so it can't tell which. Enter your own value or open the site.` : `Numista's list has no coin type for ${y} here. Enter your own value or open the site.` });
    }
  }
  if (!id) return none({ requests });
  const iss = await get(`types/${id}/issues?lang=en`);
  if (iss.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
  const issue = iss.body && pickIssue(iss.body, coin);
  if (!issue) {
    const notes = issueNotes(iss.body, coin), d = `${coin.year}${coin.mint && coin.mint !== "P" ? "-" + coin.mint : ""}`;
    return none({ nId: id, link: `https://en.numista.com/catalogue/pieces${id}.html`, requests,
      msg: notes.length ? `Numista lists ${notes.length} ${d} issues on N# ${id} (${notes.slice(0, 4).join("; ")}), so no single plain match. Enter your own value or open the site.`
        : `Numista's coin type N# ${id} has no ${d} issue. Enter your own value or open the site.` });
  }
  const pr = await get(`types/${id}/issues/${issue.id}/prices?currency=USD&lang=en`);
  if (pr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
  const v = pr.body && readPrices(pr.body, coin);
  if (!v) return none({ nId: id, link: `https://en.numista.com/catalogue/pieces${id}.html`, requests });
  return { ...answer(id, issue.id, v), requests };
}

export const ready = (env) => !!env.NUMISTA_KEY;
export { answer as numistaAnswer };
