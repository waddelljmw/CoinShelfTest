/* Numista plug-in (live). Shown live only: Numista's terms forbid storing its prices (8.1) or caching to save
   requests (11). Every answer carries "Source: Numista" and the N# (terms 4).
   API v3 (https://api.numista.com/v3, header "Numista-API-Key"): GET types/{id}/issues, then
   GET types/{id}/issues/{issue}/prices?currency=USD -> { currency, prices: [{ grade: "vf", price }] }.
   Reply shapes come from a public Numista client library; confirm on the first real lookup (checkpoint A). */
import { MSG, numistaBand, parseGrade } from "../core.js";
import { NUMISTA_SERIES } from "../numista-series.js";
import { DESIGN_NAMES } from "../catalog-dates.js";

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
// Materials named in a Numista title ("(Silver)", "(Steel)", "shell case brass") vs the coin's own metal.
const MATERIALS = ["steel", "silver", "clad", "copper", "zinc", "brass", "bronze", "platinum", "gold", "nickel"];
const metalWord = (m) => { const t = String(m || "").toLowerCase(); return t.startsWith("copper-nickel") ? "nickel" : MATERIALS.find((w) => t.includes(w)) || ""; };
export const faceIs = (title, face) => { const f = titleFace(title); return f != null && Math.abs(f - face) < 0.0005; };
// 12-13 audit #2: never a coin: tokens, patterns, trial strikes, restrikes and mules, private or fractional gold,
// the Goloid metric dollar, the 1878 "Morgan type" half eagle pattern, the palladium eagle. Dropped outright.
const NOT_A_COIN = /token|goloid|pattern|trial strike|restrike|mule|fractional gold|morgan type|palladium|counterstamp|hard times|civil war|bentonian|w\. scott|private/i;
// Types that pass the face value check and aren't NOT_A_COIN: the widest list a coin may be (before name steps).
export function plausibleTypes(hits, search, face) {
  return hits.filter((h) => (!(face > 0) || (() => { const f = titleFace(h.title); return f == null || Math.abs(f - face) < 0.0005; })())
    && (!NOT_A_COIN.test(h.title || "") || NOT_A_COIN.test(search || "")));
}
export function narrowTypes(hits, search, face, metal, word) {
  const words = seriesWords(search), commemSeries = COMMEM.test(search || "");
  const t = (h) => String(h.title || "").toLowerCase();
  hits = plausibleTypes(hits, search, face);
  // Each step only narrows: it keeps its subset only when that subset isn't empty (12-13 audit: the 2021 Morgan
  // is titled "100th anniversary", so a hard commemorative cut lost it).
  // "Bronze" is a copper cent; "copper plated zinc" is a zinc cent (12-13 audit: the 1974/1982 cents).
  const matText = (h) => t(h).replace(/copper[- ]plated zinc/g, "zinc").replace(/\bbronze\b/g, "copper");
  const mw = metalWord(metal), mats = (h) => MATERIALS.filter((w) => new RegExp("\\b" + w + "\\b").test(matText(h)));
  const first = word ? new RegExp(word, "i") : null;
  const steps = [
    (h) => commemSeries || !COMMEM.test(t(h)) || words.some((w) => COMMEM.test(w) && t(h).includes(w)),
    (h) => !mw || !mats(h).length || mats(h).includes(mw),
    // a coin of a telling metal (1943 steel cent, 40% silver Ike, zinc cent) prefers the type that names it
    (h) => !/^(steel|silver|zinc|brass|clad)$/.test(mw) || mats(h).includes(mw),
    (h) => (first ? first.test(t(h)) : !words.length || t(h).includes(words[0])),
    (h) => words.every((w) => t(h).includes(w)),
    (h) => /["(]/.test(h.title || ""), // a bare "1 Dollar" title loses to named ones (1853 gold dollar)
  ];
  let left = hits;
  for (const keep of steps) { const sub = left.filter(keep); if (sub.length) left = sub; }
  return left;
}
export const covering = (types, y) => types.filter((r) => y >= r.from && y <= r.to);
// All Numista types that may be this coin after narrowing (1 = that type; 2-3 = James's lowest-of rule; more = none).
export function numistaTypesFor(coin, list) {
  const row = NUMISTA_SERIES[coin.typeId];
  if (!row || row.kind === "perDesign") return [];
  const own = Array.isArray(row.numista);
  const types = own ? row.numista : list;
  if (!Array.isArray(types)) return [];
  const hits = covering(types, Number(coin.year));
  return own ? hits : narrowTypes(hits, row.search, row.face, coin.metal || row.metal, row.word);
}
// Every plausible type for the year, for when the narrowed ones have no issue at all (1976 bicentennial quarter,
// half and Ike are their own Numista types, which the name steps set aside).
export function widerTypesFor(coin, list) {
  const row = NUMISTA_SERIES[coin.typeId];
  if (!row || row.kind === "perDesign" || Array.isArray(row.numista) || !Array.isArray(list)) return [];
  // ...but still only titles that name the series (12-13 audit #3: a 1991-W gold eagle must not fall back to the
  // Mount Rushmore $5 commemorative).
  const words = seriesWords(row.search), name = row.word ? new RegExp(row.word, "i") : words.length ? new RegExp(words[0], "i") : null;
  return plausibleTypes(covering(list, Number(coin.year)), row.search, row.face).filter((t) => !name || name.test(t.title || ""));
}
export function numistaTypeFor(coin, list) {
  const left = numistaTypesFor(coin, list);
  return left.length === 1 ? left[0].id : null;
}
// Rows with no table yet fill themselves on the first check of that series: one Numista search, U.S. coins only,
// kept forever (storing type numbers is allowed, terms 8.2). Several types for one year still means no value.
// 12-13: the search must ask for U.S. coins only (issuer=united-states). Without it Numista sorts every country's
// matches by issuer and the 50 it sent back left out the 1878-1921 Morgan and the Peace dollar.
export const STORE_ALL = "nfill3", STORE_ONE = "ntype3:";
// James 12-13 ("let's play by the rules"): Numista's license lets us keep type NUMBERS forever but other catalog
// details (titles, years) only 7 days. So the search lists expire after 7 days (searched again on the next check that
// needs them), and the type numbers a coin matched are kept forever under STORE_IDS (numbers only).
export const LIST_TTL = 7 * 24 * 3600;
export const STORE_IDS = "nid1:";
const idsKey = (coin) => STORE_IDS + [coin.typeId, Number(coin.year), String(coin.metal || ""), String(coin.variety || coin.knownVar || "").toLowerCase().slice(0, 40)].join("|");
export const OLD_KEYS = ["nfill", "nfill2"], OLD_PREFIXES = ["ntype:", "ntype2:", "ndesign3:", "npick1:"]; // kept with titles before 12-13: deleted by /api/numista-cleanup
export const searchPath = (row, year, q, page) => `types?q=${encodeURIComponent(q || row.search)}&issuer=united-states&category=coin&count=100&lang=en${year ? "&date=" + encodeURIComponent(year) : ""}${page > 1 ? "&page=" + page : ""}`;
// 12-13 audit: some series' names aren't in Numista's titles ("Two-Cent Piece" is "2 Cents" there). The second try
// searches by the denomination word for the year(s), and the face value / metal / name steps pick the type.
export function unitQuery(typeId) {
  const row = NUMISTA_SERIES[typeId] || {}, f = row.face;
  const cleaned = String(row.search || "").replace(/\b(\d+\/\d+|\d+)\s*oz\b/gi, "").replace(/\s+/g, " ").trim();
  if (cleaned && cleaned !== row.search) return cleaned; // "American Gold Eagle 1/2 oz" -> "American Gold Eagle" (face picks the size)
  if (/^half-dime/.test(typeId)) return "Dime";
  return f <= 0.01 ? "Cent" : f < 0.1 || f === 0.2 ? "Cents" : f === 0.1 ? "Dime" : f <= 1 ? "Dollar" : "Dollars";
}
const canFill = (coin) => { const row = NUMISTA_SERIES[coin.typeId]; return !!row && row.kind !== "perDesign" && !Array.isArray(row.numista); };
// Design programs (12-13 chunk 1: state, D.C., parks, women and 2026 quarters; Presidential and Innovation dollars;
// Westward nickels; 2009 cents). Numista lists each design as its own coin type. The coin's design (its "variety",
// picked from the Mint's list on the coin form) picks the type whose title names every word of it; year, face
// value and metal must fit too. One type = that type; none or several = no value (never a guess).
export const isDesignSeries = (typeId) => { const r = NUMISTA_SERIES[typeId]; return !!(r && r.kind === "perDesign" && DESIGN_NAMES[typeId]); };
export const designNamesFor = (typeId, year) => ((DESIGN_NAMES[typeId] || {})[Number(year)]) || [];
const plainText = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['\u2018\u2019\u02bb\u02bc`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const DESIGN_STOP = /^(the|and|of|a|an|in|to|at|for|on|us|u|s|coin|coins)$/;
export const designWords = (name) => plainText(String(name || "").replace(/\([^)]*\)/g, " ")).split(" ").filter((w) => w && !DESIGN_STOP.test(w));
// "Grover Cleveland (first term)" and "(second term)" share 2012: the words in brackets narrow, with the term numbers.
const TERM = { first: ["first", "22nd", "1st"], second: ["second", "24th", "2nd"] };
const bracketWords = (name) => { const m = String(name || "").match(/\(([^)]*)\)/); return m ? plainText(m[1]).split(" ").flatMap((w) => TERM[w] || [w]).filter((w) => w && w !== "term") : []; };
const titleHas = (title, w) => (" " + plainText(title) + " ").includes(" " + w);
// 12-13 design report: Numista titles read 'Washington Quarter (Montana)', so the design is the part in brackets when
// there is one (every 2007 state title holds "Washington"); otherwise the whole title.
const designPart = (title) => { const t = String(title || ""), i = t.indexOf("("); return i >= 0 ? t.slice(i + 1) : t; };
const DESIGN_ALIAS = { "american bison": "Bison" }; // Westward Journey 2005: Numista says "Bison"
const OZ = /\b\d+\s*oz\b|ounce/i; // the 5 oz parks bullion coins are their own series (atb-5oz)
const designOf = (coin) => String(coin.variety || "").trim();
export function designTypesFor(coin, list, name = designOf(coin)) {
  const row = NUMISTA_SERIES[coin.typeId];
  const words = designWords(DESIGN_ALIAS[String(name).toLowerCase()] || name);
  if (!row || !words.length || !Array.isArray(list)) return [];
  const wantOz = OZ.test(row.search || "");
  let hits = plausibleTypes(covering(list, Number(coin.year)), row.search, row.face)
    .filter((h) => OZ.test(h.title || "") === wantOz && words.every((w) => titleHas(designPart(h.title), w)));
  if (hits.length > 1) hits = narrowTypes(hits, row.search, row.face, coin.metal || row.metal, null);
  const br = bracketWords(name);
  if (hits.length > 1 && br.length) { const sub = hits.filter((h) => br.some((w) => titleHas(h.title, w))); if (sub.length) hits = sub; }
  return hits;
}
// The series' types that may hold this design in their issue notes (Numista keeps the 2009 Lincoln cents as one type).
export function designHostTypes(coin, list) {
  const row = NUMISTA_SERIES[coin.typeId];
  if (!row || !Array.isArray(list)) return [];
  const wantOz = OZ.test(row.search || "");
  const hits = plausibleTypes(covering(list, Number(coin.year)), row.search, row.face).filter((h) => OZ.test(h.title || "") === wantOz);
  return hits.length > 1 ? narrowTypes(hits, row.search, row.face, coin.metal || row.metal, null) : hits;
}
// 12-13 chunk 2: commemoratives (classic and modern halves, dollars and gold), First Spouse gold and the 5 oz parks
// coins. The catalog has no design list for these, so the app lists Numista's designs for the coin's year (one search
// per series and year, kept) and the user picks one ("Which design?"; kept on the device like the kind pick).
// Only a design the user picked, or one his own design text names exactly, is priced. Never a guess.
export const isPickSeries = (typeId) => { const r = NUMISTA_SERIES[typeId]; return !!(r && r.kind === "perDesign" && !DESIGN_NAMES[typeId]); };
// Regular-issue coins share the year and face value with the commemoratives; they are never one of the designs.
const REGULAR = /kennedy|franklin|walking liberty|barber|seated liberty|capped bust|draped bust|flowing hair|liberty cap|morgan|peace dollar|eisenhower|susan b|anthony|sacagawea|native american|presidential|innovation|trade dollar|gobrecht|american (silver |gold |platinum |palladium )?eagle|silver eagle|gold eagle|liberty head|coronet|indian head|indian princess|saint[- ]gaudens|turban head|classic head|braided hair|lincoln cent|state quarter/i;
const PICK_Q = { 0.25: ["Washington Quarter", "Quarter"], 0.5: ["Dollar", "Half Dollar"], 1: ["Dollar"], 2.5: ["Dollars"], 5: ["Dollars"], 10: ["Dollars"] };
export const pickQueries = (row) => PICK_Q[row.face] || ["Dollar"];
export function pickTypesFor(coin, list) {
  const row = NUMISTA_SERIES[coin.typeId];
  if (!row || !Array.isArray(list)) return [];
  const wantOz = OZ.test(row.search || ""), spouse = /spouse/i.test(row.search || "");
  const mw = metalWord(coin.metal || row.metal);
  return plausibleTypes(covering(list, Number(coin.year)), row.search, row.face).filter((h) => {
    const t = String(h.title || "");
    if (OZ.test(t) !== wantOz) return false;
    if (!wantOz && REGULAR.test(t)) return false;
    if (!spouse && /spouse|first lady/i.test(t)) return false;
    const mats = MATERIALS.filter((w) => new RegExp("\\b" + w + "\\b").test(t.toLowerCase()));
    return !mw || !mats.length || mats.includes(mw);
  });
}
// '½ Dollar "Oregon Trail Memorial"' -> 'Oregon Trail Memorial'; '(...)' parts kept when there are no quotes.
export const designLabel = (title) => { const t = String(title || ""); const b = t.match(/\(([^)]+)\)?/), q = t.match(/"([^"]+)"/); return ((b && b[1]) || (q && q[1]) || t).trim(); };
export const STORE_PICK = "npick2:"; // + typeId + ":" + year
export const STORE_DESIGN = "ndesign4:"; // 12-13: full titles (the first lists, under ntype2:, were cut at 80 letters)
export const DESIGN_TRIED = ":tried"; // design|year pairs already searched by name, so a miss never spends again
export function readSearch(d) {
  return ((d && d.types) || []).filter((t) => /united states/i.test((t.issuer && t.issuer.name) || "") && Number(t.min_year) > 0)
    .map((t) => ({ id: t.id, from: Number(t.min_year), to: Number(t.max_year || t.min_year), title: String(t.title || "").slice(0, 160) })); // 12-13 design report: 80 cut off "- Silver Proof"
}

export function precheck(coin) {
  if (!parseGrade(coin.grade)) return { status: "skip", msg: MSG.badGrade };
  if (parseGrade(coin.grade).proof) return none({ msg: MSG.proofNumista });
  if (!numistaBand(coin.grade)) return none();
  // Marked varieties (1909-S VDB, 1955 DDO) get a value only from an issue whose note names exactly that variety.
  if (isPickSeries(coin.typeId)) return null; // the year's designs come back to pick from
  if (isDesignSeries(coin.typeId)) {
    if (!designOf(coin)) return none({ msg: designNamesFor(coin.typeId, coin.year).length ? "Pick the coin's design in Edit (Which design?) to get Numista's value." : MSG.nomatch });
    return null;
  }
  if (!numistaTypesFor(coin).length && !canFill(coin)) return none();
  return null;
}

export const cacheKey = null; // never kept
export const needs = 24; // up to 3 issue lists + one price per kind (lowest-of rule), plus up to two searches the first time a series or year is checked

// Pick the issue: same year, same mint (no letter = Philadelphia), and no variety note.
// A plain 1909-S must not land on the 1909-S VDB issue, so issues whose comment names a variety are left out.
// A comment that only says a design detail is ABSENT ("without VDB", "no motto") counts as plain (12-13: 1909-S).
// 12-13 variety review: a bare "No ..." is NOT plain on its own ("No D" on a 1922 cent is the costly variety),
// only "no motto" / "no initials" / "no VDB". A note about a missing or extra mint mark is always a variety
// (1922 "No D", "Without mint mark", "Weak D"), as are overdates, doubled dies, legs, dates and errors, which
// never start with "without".
const PLAIN_NOTE = /^\s*(without|w\/o|plain|regular|normal|common\b|no\s+(motto|initials\s+"?vdb|"?vdb))/i;
const MINT_NOTE = /mint\s*-?\s*mark|mintmark|\b(D|S|O|CC|W|P)\b|\/\d/;
// 12-13 audit: note parts that only inform (rarity in French, "Tin alloy composition change", "mintage included
// with", Roman-numeral dates, "only found in sets", "minted at West Point") say nothing about which coin it is.
const INFO_PART = /^\s*(\(fr\)|tin alloy|composition change|modified|unauthentic|r-\d|see comment|m[mcdxlvi]{2,}\s*$|non-circulating|(only )?(found )?in sets|sets only|revers normal|mintage includ|included with|minted at|pattern\s*$|bu\s*$|two varieties exist|mint set only|in (mint|anniversary) sets? only|.*sets only)/i;
// "Overdate variety possibly exists", "DDO Variation Available", "mint mark sizes - see comments": the issue itself
// is the ordinary coin; the note only says other kinds exist.
const INFO_ANY = /(variety|variation|varieties)( possibly)? (exists?|available)|see comments?\b|see co…|^with mint ?mark\b.*anniversary/i;
const MINTED_AT = { "west point": "W", "san francisco": "S", philadelphia: "P", denver: "D" };
const mintedAt = (c) => { const m = String(c || "").match(/minted at (west point|san francisco|philadelphia|denver)/i); return m ? MINTED_AT[m[1].toLowerCase()] : null; };
// Finishes that aren't the normal coin, left out like proofs (12-13 audit: Silver/Gold Eagle burnished issues).
const OTHER_FINISH = /burnished|satin finish|matte finish|reverse proof|enhanced|specimen/i;
const VARIETY_WORDS = /doubled?\s*die|\bdd[or]\b|overdate|\bover\b|\/\d|repunch|\brpm\b|legs|legged|missing|\bweak\b|\bstrong\b|\bvam\b/i;
const RARE_KIND = /\b(\d+|two|three|four|five|six|few)\s+(examples\s+)?known\b|not issued for circulation|\bunique\b|overdate|\d\s*\/\s*\d|\bover\b|repunch|doubled?\s*die|\bdd[or]\b|\berror\b/i;
// Error coins are never the normal coin either (1943 "struck with copper instead of steel", "comet" die breaks).
const ERROR_NOTE = /struck (with|on)|instead of|\berrors?\b|off[- ]?metal|\bmule\b/i;
const partsOf = (c) => String(c || "").split(/[;,]|\band\b/).map((p) => p.trim()).filter(Boolean);
const cleanParts = (c) => { const ps = partsOf(c); const minted = /minted at/i.test(c); return ps.filter((p) => !INFO_PART.test(p) && !INFO_ANY.test(p) && !(minted && /^no mint ?mark$/i.test(p))); };
// Every part of the note must say "without ..."; 'Without initials "VDB"; repunched mintmark' is a variety.
export const isPlain = (i) => cleanParts(i.comment).every((p) => PLAIN_NOTE.test(p) && !MINT_NOTE.test(p));
const isAllKinds = (i) => /^\s*all kinds/i.test(String(i.comment || ""));
// A coin with no mint mark (bullion eagles) matches Numista's no-letter issues, whatever mint struck them; one saved
// with the striking mint (mint "W", or the Red Book's "(W)" choice) matches the "Minted at West Point" issue.
const bracketMint = (coin) => { const m = varietyOf(coin).match(/^\((P|D|S|W)\)/i); return m ? m[1].toUpperCase() : null; };
// 12-15: Numista may mark the mint only in the year label ("1909 S", "1909-D"), leaving mint_letter empty. A bare
// year is Philadelphia, so a blank/P coin must never match the lettered entries (1909 VDB found two "With initials").
export const labelLetter = (i) => { const m = String(i.mint_letter || "").trim() || (String(i.year_label ?? i.label ?? i.year ?? "").match(/^\s*\d{4}\s*[-\s]\s*([A-Za-z]{1,2})\b/) || [])[1]; return String(m || "").toUpperCase(); };
export const sameDate = (i, coin) => {
  if (Number(i.gregorian_year ?? parseInt(i.year, 10)) !== Number(coin.year)) return false;
  const want = String(coin.mint || "P").toUpperCase(), letter = labelLetter(i);
  if (letter) return letter === want || (letter === "P" && want === "");
  const at = mintedAt(i.comment), br = bracketMint(coin);
  if (br) return at === br;
  return want === "P" || want === "" || at === want;
};
// Proof issues are never a match for a coin that isn't a proof (proof coins don't reach Numista at all in v1).
export const isProofIssue = (i) => /\bproofs?\b/i.test(String(i.comment || "")) || i.is_proof === true || OTHER_FINISH.test(String(i.comment || ""));
// A finish or error issue is still the coin when the coin's own variety names it ("Satin Finish", "Burnished").
const usableFor = (coin) => (i) => {
  const c = String(i.comment || "");
  if (/\bproofs?\b/i.test(c) || i.is_proof === true) return false;
  const v = normVariety(varietyOf(coin));
  const named = (re) => { const m = c.match(re); return m && v.includes(normVariety(m[0]).split(" ")[0]); };
  if (OTHER_FINISH.test(c) && !named(OTHER_FINISH)) return false;
  if (ERROR_NOTE.test(c) && !v) return false;
  return true;
};
// 12-13: varieties whose Numista issue note is a fixed name. Checked against the issuer catalog / the silver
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
  .replace(/\bdouble die\b/g, "doubled die").replace(/\bddo\b/g, "doubled die obverse").replace(/\bddr\b/g, "doubled die reverse")
  .replace(/\bmint ?mark\b/g, "mintmark").replace(/\b(\d)-?legged\b/g, "$1 legs").replace(/\bthree legs\b/g, "3 legs").replace(/\boverdate\b/g, " ")
  .replace(/(\d)\s*\/\s*(\d)/g, "$1 over $2").replace(/([a-z])\s*\/\s*([a-z])\b/g, "$1 over $2").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
// Every word of the variety must be in the note (numbers may be the end of a longer one: "2 over 1" in "1942 over 41").
const MORGAN_REV = (v) => v.replace(/\breverse of 1878\b/, "2nd reverse").replace(/\breverse of 1879\b/, "3rd reverse");
export function noteNames(note, variety, typeId) {
  let v = normVariety(String(variety).replace(/^\((P|D|S|W)\)\s*,?\s*/i, "")), n = normVariety(cleanParts(note).join(" "));
  if (typeId === "morgan-dollar") v = MORGAN_REV(v);
  if (!v) return false;
  const nt = n.split(" ");
  return v.split(" ").every((w) => nt.includes(w) || (/^\d+$/.test(w) && nt.some((x) => /^\d+$/.test(x) && x.endsWith(w))));
}
const varietyOf = (coin) => String(coin.variety || coin.knownVar || "").trim();
function varietyRule(coin) {
  const t = VARIETY_ISSUES[coin.typeId];
  return (t && t[`${Number(coin.year)}|${normVariety(varietyOf(coin))}`]) || null;
}
const issuesOf = (issues) => (Array.isArray(issues) ? issues : (issues && (issues.issues || issues.items)) || []);
// James's choice (12-13 card): when Numista splits a date into kinds and the coin has none marked, show the
// LOWEST of them, labeled. 12-13 evening (James): no 4-kind limit; every kind is listed in the picker. MAX_KINDS
// only guards Cloudflare's 50-calls-per-check limit (one price lookup per kind); no U.S. date in the audit has more.
export const MAX_KINDS = 16;
// The issue(s) to price: { list: [one issue] }, or { list: [2-4 issues], note } for the lowest-of rule, or null.
// James 12-14: a coin whose mint mark can't be read ("Can't tell", saved as "?") with a readable date is priced at
// the LOWEST of that year's mints (never Philadelphia by default). Each mint is matched by the normal rules; if any
// mint can't be matched, there is no value (leaving it out could overshoot).
export const MINT_UNKNOWN = "?";
const issueMint = (i) => labelLetter(i) || mintedAt(i.comment) || "P";
function pickMintUnknown(issues, coin) {
  const dated = issuesOf(issues).filter((i) => Number(i.gregorian_year ?? i.year) === Number(coin.year) && usableFor(coin)(i));
  const mints = [...new Set(dated.map(issueMint))].sort();
  if (!mints.length) return null;
  const list = [];
  for (const m of mints) {
    const p = pickIssues(issues, { ...coin, mint: m === "P" ? "" : m });
    if (!p) return null;
    list.push(...p.list.filter((i) => !list.includes(i)));
  }
  return { list, mints, note: `mint unknown, lowest of ${mints.length === 1 ? "1 mint" : mints.length + " mints"}`, mintUnknown: true };
}
export function pickIssues(issues, coin) {
  if (coin.mint === MINT_UNKNOWN) return pickMintUnknown(issues, coin);
  const rule = varietyRule(coin), v = varietyOf(coin);
  const dated = issuesOf(issues).filter((i) => sameDate(i, coin) && usableFor(coin)(i));
  if (rule) {
    if (rule.plainFirst) { const plain = dated.filter(isPlain); if (plain.length === 1) return { list: plain }; }
    const hits = rule.want.map((re) => dated.filter((i) => re.test(String(i.comment || ""))));
    if (hits.some((h) => h.length > 1)) return null;
    const list = hits.flat();
    if (!list.length) return null;
    return rule.want.length === 1 ? { list } : { list, note: list.length > 1 ? rule.note : undefined };
  }
  const vRest = v.replace(/^\((P|D|S|W)\)\s*,?\s*/i, "");
  if (vRest) { // a marked variety: only an issue whose note names every word of it ("Close AM" = 'Close "AM" in "AMERICA"')
    let hits = dated.filter((i) => noteNames(i.comment, vRest, coin.typeId));
    // 12-15 (1909 VDB): when several notes name the word, the coin's own kind is the one that says nothing more or
    // less: "Without initials VDB" is the opposite, and "VDB; Double Die Obverse" is a costlier variety of it.
    if (hits.length > 1) hits = hits.filter((i) => cleanParts(i.comment).every((p) => !/^\s*(without|w\/o|no)\b/i.test(p) && (!VARIETY_WORDS.test(p) || noteNames(p, vRest, coin.typeId) && normVariety(vRest).split(" ").some((w) => VARIETY_WORDS.test(w)))));
    return hits.length === 1 ? { list: hits } : null;
  }
  if (!dated.length) return null;
  // The only issue of that date and mint is the coin ("Type A reverse", "high relief", "Mint Set only"), unless its
  // note names a costlier variety (a lone "Doubled Die Obverse" or "No D" listing must never price a plain coin).
  if (dated.length === 1 && cleanParts(dated[0].comment).every((p) => !VARIETY_WORDS.test(p) && !MINT_NOTE.test(p))) return { list: dated };
  // Before 1840 the Mint reused dies, so a date whose ONLY listing is an overdate (1815 half "5/2", 1811 dime
  // "11/09", 1802 quarter eagle "all overdate 2/1") is that overdate for every coin of the date.
  if (dated.length === 1 && Number(coin.year) < 1840 && /^\s*(all\s+)?overdate\b/i.test(String(dated[0].comment || ""))) return { list: dated };
  const all = dated.filter(isAllKinds);
  if (all.length === 1) return { list: all };
  const plain = dated.filter(isPlain);
  if (plain.length === 1) return { list: plain };
  const kinds = dated.filter((i) => !isAllKinds(i));
  if (kinds.length < 2 || kinds.length > MAX_KINDS) return null;
  return { list: kinds, note: `lowest of ${kinds.length} kinds` };
}
export function pickIssue(issues, coin) {
  const p = pickIssues(issues, coin);
  return p && p.list.length === 1 ? p.list[0] : null;
}

// The year+mint issues Numista has, with their notes, for the "why" message.
export function issueNotes(issues, coin) {
  return issuesOf(issues).filter((i) => sameDate(i, coin) && usableFor(coin)(i)).map((i) => String(i.comment || "").trim() || "no note");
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

// The issue(s) to price for this coin, across the Numista types that may be it (pure: no lookups).
// issuesById: { typeId: issues }. Returns { cands: [{ typeId, issue }], note } or { why, ... } with no cands.
export function candidates(coin, types, issuesById, wider) {
  const r = candidatesIn(coin, types, issuesById);
  if (r.why !== "noissue" || !wider) return r;
  const more = wider.filter((w) => !types.some((t) => t.id === w.id));
  if (!more.length || more.length > 3) return r;
  const r2 = candidatesIn(coin, more, issuesById);
  return r2.why === "pending" || r2.cands ? { ...r2, extra: more } : r;
}
function candidatesIn(coin, types, issuesById) {
  if (!types.length) return { why: "notype" };
  if (types.length > 3) return { why: "types", types };
  const cands = [], notes = [];
  let pending = false, rule = null, mints = null;
  for (const t of types) {
    const iss = issuesById[t.id];
    if (!iss) { pending = true; continue; }
    const p = pickIssues(iss, coin);
    if (p) { cands.push(...p.list.map((issue) => ({ typeId: t.id, issue }))); if (p.note && (/7TF/.test(p.note) || p.mintUnknown)) rule = p.note; if (p.mints) mints = p.mints; }
    else notes.push(...issueNotes(iss, coin).map((n) => (types.length > 1 ? `N# ${t.id}: ` : "") + n));
  }
  if (pending) return { why: "pending" };
  if (!cands.length) return { why: notes.length ? "split" : "noissue", notes };
  // 12-13 audit #3: in a lowest-of set, rarities and die varieties ("only 2 known", "Not issued for circulation",
  // overdates, repunched or doubled dies) are left out whenever an ordinary kind remains, so they can never be
  // the price by accident.
  if (cands.length > 1) { const plainer = cands.filter((k) => !RARE_KIND.test(String(k.issue.comment || ""))); if (plainer.length) cands.splice(0, cands.length, ...plainer); }
  if (cands.length > MAX_KINDS) return { why: "split", notes: cands.map((c) => String(c.issue.comment || "no note")) };
  if (mints) return { cands, note: rule, mints, kinds: [] }; // mint unknown: always labeled, even when one mint struck it
  return { cands, note: cands.length < 2 ? undefined : rule || `lowest of ${cands.length} kinds`, kinds: cands.map((c) => String(c.issue.comment || "").trim() || "no note") };
}

// A failed save to storage must never lose an answer already fetched (the lookup is spent either way).
const keep = async (kv, key, value, opts) => { try { await kv.put(key, value, opts); } catch { /* asked again next time */ } };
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
  const row = NUMISTA_SERIES[coin.typeId], y = Number(coin.year);
  let types = numistaTypesFor(coin), list = null;
  let issueCoin = coin;
  let oneType = false;
  let picking = null;
  if (isPickSeries(coin.typeId)) {
    const key = STORE_PICK + coin.typeId + ":" + y;
    list = kv ? JSON.parse((await kv.get(key)) || "null") : null;
    if (!list) { // once per series and year: the denomination word for that year, U.S. only (a second word if the first finds none)
      list = [];
      for (const q of pickQueries(row)) {
        for (let page = 1; page <= 2; page++) {
          const sr = await get(searchPath(row, y, q, page));
          if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
          list.push(...readSearch(sr.body).filter((t) => !list.some((x) => x.id === t.id)));
          if (!(sr.body && Number(sr.body.count) > page * 100)) break;
        }
        if (pickTypesFor(coin, list).length) break;
      }
      if (kv) await keep(kv, key, JSON.stringify(list), { expirationTtl: LIST_TTL });
    }
    const designs = pickTypesFor(coin, list);
    if (!designs.length) return none({ requests, msg: `Numista's list has no ${y} coin of this kind here. Enter your own value or open the site.` });
    const designList = designs.map((h) => ({ id: h.id, name: designLabel(h.title) }));
    let chosen = designs.find((h) => String(h.id) === String(coin.ndesign || ""));
    const words = designWords(designOf(coin));
    if (!chosen && words.length) { const m = designs.filter((h) => words.every((w) => titleHas(h.title, w))); if (m.length === 1) chosen = m[0]; }
    if (!chosen) {
      return none({ requests, designs: designList, designYear: y,
        msg: designs.length === 1 ? `Numista lists one ${y} design here: ${designList[0].name}. Pick it below if it's yours.` : `Numista lists ${designs.length} designs for ${y}. Pick yours below to get its value.` });
    }
    types = [chosen];
    issueCoin = { ...coin, variety: "" };
    picking = { designs: designList, designYear: y, pickedDesign: designLabel(chosen.title) };
  }
  if (isDesignSeries(coin.typeId)) {
    const key = STORE_DESIGN + coin.typeId, name = designOf(coin);
    list = kv ? JSON.parse((await kv.get(key)) || "null") : null;
    const memo = !list && kv ? JSON.parse((await kv.get(idsKey(coin))) || "null") : null;
    let changed = false;
    if (memo) { types = memo.ids.map((id) => ({ id, title: "" })); if (memo.plain) { issueCoin = { ...coin, variety: "" }; oneType = true; } }
    else {
    if (!list) { // the series' types, once: up to 3 pages of 100 (the parks quarters and their proofs pass 100)
      list = [];
      for (let page = 1; page <= 3; page++) {
        const sr = await get(searchPath(row, null, null, page));
        if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
        list.push(...readSearch(sr.body).filter((t) => !list.some((x) => x.id === t.id)));
        if (!(sr.body && Number(sr.body.count) > page * 100)) break;
      }
      changed = true;
    }
    if (!designTypesFor(coin, list).length) { // not in the series list: one search by the design's own name for that year, once
      const tried = kv ? JSON.parse((await kv.get(key + DESIGN_TRIED)) || "[]") : [];
      const mark = name.toLowerCase() + "|" + y;
      if (!tried.includes(mark)) {
        const sr = await get(searchPath(row, y, String(DESIGN_ALIAS[name.toLowerCase()] || name).replace(/\([^)]*\)/g, " ").trim()));
        if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
        const more = readSearch(sr.body).filter((t) => !list.some((x) => x.id === t.id) && faceIs(t.title, row.face));
        if (more.length) { list = [...list, ...more]; changed = true; }
        if (kv) await keep(kv, key + DESIGN_TRIED, JSON.stringify([...tried, mark].slice(-500)));
      }
    }
    if (kv && changed && list.length) await keep(kv, key, JSON.stringify(list), { expirationTtl: LIST_TTL });
    types = designTypesFor(coin, list);
    if (types.length) {
      // Two or three types with the design's name (the circulating coin and a silver proof one, titled alike): the
      // issues decide, since a proof-only type has no plain year + mint issue. Two that both have it = no value.
      // CONFIRMED 12-13 from Numista's own type facts (James's paste): each look-alike is the .999/.900 silver proof
      // (2-S Proof issue only) or the 5 oz bullion type; the clad type holds every P, D, W and S circulation issue.
      issueCoin = { ...coin, variety: "" };
      oneType = true;
    } else {
      // No title names the design: a type of the series for that year whose issue NOTES name it (2009 Lincoln cents).
      types = designHostTypes(coin, list);
      if (!types.length) return none({ requests, msg: `Numista's list has no ${y} ${name} coin here. Enter your own value or open the site.` });
    }
    }
    if (types.length > 3) return none({ requests, msg: `Numista lists ${types.length} coin types for the ${y} ${name} design (${types.slice(0, 3).map((h) => h.title).join("; ")}), so it can't tell which. Enter your own value or open the site.` });
  }
  if (!types.length && canFill(coin) && !isDesignSeries(coin.typeId)) {
    const key = STORE_ONE + coin.typeId;
    const all = kv ? JSON.parse((await kv.get(STORE_ALL)) || "null") : null; // filled all at once (/api/numista-fill or audit)
    list = (all && all.types && all.types[coin.typeId]) || (kv ? JSON.parse((await kv.get(key)) || "null") : null);
    const memo = !list && kv ? JSON.parse((await kv.get(idsKey(coin))) || "null") : null;
    let changed = false;
    if (memo) types = memo.ids.map((id) => ({ id, title: "" }));
    else {
    if (!list) {
      const sr = await get(searchPath(row));
      if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
      list = readSearch(sr.body); changed = true;
    }
    if (!numistaTypesFor(coin, list).length) { // nothing kept fits this year: one search by denomination for that year
      const sr = await get(searchPath(row, y, (Array.isArray(row.search2) ? row.search2[0] : row.search2) || unitQuery(coin.typeId)));
      if (sr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
      const more = readSearch(sr.body).filter((t) => !list.some((x) => x.id === t.id) && faceIs(t.title, row.face));
      if (more.length) { list = [...list, ...more]; changed = true; }
    }
    if (kv && changed && list.length) await keep(kv, key, JSON.stringify(list), { expirationTtl: LIST_TTL });
    types = numistaTypesFor(coin, list);
    }
  }
  const d = coin.mint === MINT_UNKNOWN ? `${coin.year} (mint unknown)` : `${coin.year}${coin.mint && coin.mint !== "P" ? "-" + coin.mint : ""}`;
  if (!types.length) return none({ requests, msg: `Numista's list has no coin type for ${y} here. Enter your own value or open the site.` });
  if (types.length > 3) return none({ requests, msg: `Numista lists ${types.length} coin types for ${y} (${types.slice(0, 3).map((h) => h.title).join("; ")}), so it can't tell which. Enter your own value or open the site.` });
  const issuesById = {};
  const fetchIssues = async (ts) => {
    for (const t of ts) {
      if (issuesById[t.id]) continue;
      const iss = await get(`types/${t.id}/issues?lang=en`);
      if (iss.fail) return false;
      issuesById[t.id] = iss.body || [];
    }
    return true;
  };
  if (!(await fetchIssues(types))) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
  const wider = isDesignSeries(coin.typeId) ? [] : widerTypesFor(coin, list);
  let c = candidates(issueCoin, types, issuesById, wider);
  if (c.why === "pending" && c.extra) { // the narrowed types had no issue: try the ones set aside (1976 bicentennial)
    if (!(await fetchIssues(c.extra))) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
    c = candidates(issueCoin, types, issuesById, wider);
  }
  const first = types[0].id;
  const link = (id) => `https://en.numista.com/catalogue/pieces${id}.html`;
  if (oneType && c.cands && new Set(c.cands.map((k) => k.typeId)).size > 1) {
    return none({ nId: first, link: link(first), requests, msg: `Numista lists ${new Set(c.cands.map((k) => k.typeId)).size} coin types for the ${y} ${designOf(coin)} design that both have a ${d} coin, so it can't tell which. Enter your own value or open the site.` });
  }
  if (!c.cands) {
    return none({ nId: first, link: link(first), requests, ...(picking || {}),
      msg: c.notes && c.notes.length ? `Numista lists ${c.notes.length} ${d} kinds (${c.notes.slice(0, 4).join(" | ")}), so no single match. Enter your own value or open the site.`
        : `Numista has no ${d} issue for this coin. Enter your own value or open the site.` });
  }
  // The type numbers this coin matched are kept forever (numbers only, allowed): when the 7-day list is gone, the
  // next check goes straight to them without a search.
  if (kv && list && !isPickSeries(coin.typeId) && (canFill(coin) || isDesignSeries(coin.typeId))) {
    await keep(kv, idsKey(coin), JSON.stringify({ ids: [...new Set(c.cands.map((k) => k.typeId))], plain: issueCoin !== coin }));
  }
  // 12-13 kind picker (James OK'd): a kind the user picked earlier (Numista issue id, kept on his device) prices
  // only that kind. If it isn't one of today's kinds any more, the lowest-of rule applies as before.
  const picked = c.note && coin.nkind ? c.cands.filter((k) => String(k.issue.id) === String(coin.nkind)) : [];
  // When the kinds come from two coin types (2021 Silver Eagle old and new reverse), each name says which type.
  const manyTypes = new Set(c.cands.map((k) => k.typeId)).size > 1;
  const typeName = (id) => { const t = types.concat(c.extra || []).find((x) => x.id === id); const m = String((t && t.title) || "").match(/\(([^)]+)\)\s*$/) || String((t && t.title) || "").match(/"([^"]+)"/); return m ? m[1] : "N# " + id; };
  const kindList = c.note && !/7TF/.test(c.note) && !c.mints ? c.cands.map((k) => ({ id: k.issue.id, note: (String(k.issue.comment || "").trim() || "No note") + (manyTypes ? " · " + typeName(k.typeId) : ""), mintage: Number(k.issue.mintage) > 0 ? Number(k.issue.mintage) : null })) : null;
  if (picked.length === 1) c = { ...c, cands: picked, note: undefined, pickedNote: kindList.find((k) => String(k.id) === String(coin.nkind)).note };
  let best = null;
  for (const k of c.cands) { // one issue, or James's lowest-of rule; a kind with no price is left out
    const pr = await get(`types/${k.typeId}/issues/${k.issue.id}/prices?currency=USD&lang=en`);
    if (pr.fail) return { status: "unreachable", msg: MSG.unreachable("Numista"), requests };
    const v = pr.body && readPrices(pr.body, coin);
    if (v && (!best || v.value < best.v.value)) best = { k, v };
  }
  if (!best) return none({ nId: first, link: link(first), requests, ...(picking || {}) });
  const out = answer(best.k.typeId, best.k.issue.id, best.v);
  const notes = [];
  if (c.note) {
    out.label = `${best.v.band} · Numista (${c.note})`;
    notes.push(c.mints ? `Mint mark unknown: the lowest of Numista's ${coin.year} prices for ${c.mints.map((m) => m === "P" ? "no mint mark" : m).join(", ")}. Set the mint in Edit if you can read it, to get its own price.`
      : /7TF/.test(c.note) ? "7TF: the lower of Numista's Reverse of 1878 and Reverse of 1879 prices. Mark the coin's reverse in Edit to get its own price."
      : `This price is the lowest of ${c.cands.length} kinds Numista lists for ${d} (${c.kinds.join("; ")}). Pick your kind to get its own price.`);
  }
  notes.push(...designationNotes(coin));
  if (notes.length) out.note = notes.join(" ");
  if (kindList) { out.kinds = kindList; out.kindDate = d; }
  if (c.pickedNote) out.pickedKind = c.pickedNote;
  if (picking) Object.assign(out, picking);
  return { ...out, requests };
}

export const ready = (env) => !!env.NUMISTA_KEY;
export { answer as numistaAnswer };
