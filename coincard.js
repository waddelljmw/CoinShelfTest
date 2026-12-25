// Step 3b: the coin card's facts, written once and shown on empty album spots and on your owned coins' pages.
// Key date flag (a low mintage, worked out from the U.S. Mint list in catalog/mintages.js, not a hand-picked list),
// varieties to look for (KNOWN_VARIETIES), how many you own, and, for coins you don't have yet, metal and melt today.
const KEY_ABS = 1500000, KEY_SHARE = 0.1; // key date = at most 10% of the type's typical year and under 1.5 million
const _keyMedian = {};
function typeMedianMintage(typeId) {
  if (_keyMedian[typeId] != null) return _keyMedian[typeId];
  const rows = (typeof MINT_RECORDS !== "undefined" && MINT_RECORDS[typeId]) || {};
  const a = [];
  Object.keys(rows).forEach((y) => Object.keys(rows[y]).forEach((m) => a.push(rows[y][m])));
  a.sort((x, y) => x - y);
  return (_keyMedian[typeId] = a.length ? a[a.length >> 1] : 0);
}
// { n, limit } when this date and mint is a key date by the rule above, else null. Business strikes only, like the mintage list.
function keyDateInfo(c) {
  if (typeof MINT_RECORDS === "undefined" || !c || !c.typeId || !c.year || isProofGrade(c.grade) || c.sms) return null;
  const fig = mintFigure(c), med = typeMedianMintage(c.typeId);
  if (!fig || !med) return null;
  const n = fig.n;
  const limit = Math.min(Math.round(med * KEY_SHARE), KEY_ABS);
  return n <= limit ? { n, limit, split: fig.split } : null;
}
// F4 (S2r): a key date that only has its face value, with no value of his own, never reads as a bare "$0.01".
const faceKeyNote = (c) => itemOf(c) === "coin" && valueSource(c) === "face" && num(c.value) == null && !!keyDateInfo(c);
const faceKeyText = (c) => "Face " + money(bestEach(c)) + " \u00b7 Key date: likely worth more \u00b7 add your value";
// Step 33a: the hand-checked second tag. Never on proofs, and never beside Key date.
function isSemiKey(c) {
  if (!c || !c.typeId || !c.year || isProofGrade(c.grade) || c.sms || keyDateInfo(c)) return false;
  return (SEMI_KEYS[c.typeId] || []).includes(Number(c.year) + "|" + (normMint(c.mint) || "P"));
}
// Step 6b: quick-add for pocket change. No new grade and no new saved field: a coin with no grade and the existing noGrade flag reads as "Circulated (not graded)" when it came from pocket change, coin roll hunting or a bank roll.
const FACE_SOURCES = ["pocket change", "coin roll hunting", "bank roll"]; // you paid face, so Price paid fills with face
const isFaceSource = (c) => FACE_SOURCES.includes(String((c && c.source) || "").trim().toLowerCase());
// An everyday coin with no grade reads "Circulated (not graded)" everywhere, whatever its Where from (decided Dec 23); other no-grade coins keep "Not graded".
const noGradeWord = (c) => (isFaceSource(c) || (c && c.typeId && typeof quickCoinOk === "function" && quickCoinOk({ ...c, grade: "" })) ? "Circulated (not graded)" : "Not graded");
// Everyday types that can be quick-added, picked by type (not by metal): clad dimes, quarters and halves, Jefferson nickels from 1946, Lincoln cents from 1959.
const QUICK_TYPES = ["roosevelt-clad", "emerging-liberty-dime", "washington-clad", "state-quarter", "atb-quarter", "women-quarter", "semiq-quarter", "youth-sports-quarter", "kennedy-clad", "enduring-liberty-half",
  "jefferson-nickel", "jefferson-westward", "lincoln-memorial-copper", "lincoln-memorial-zinc", "lincoln-bicentennial", "lincoln-shield"];
// Kennedy halves made only for collectors (not intended for circulation): 1970-D, 1987-P, 1987-D and 2002 to 2020 (from 2021 they circulate again). Worked out when read, never saved.
function nifcOf(c) {
  if (!c || !["kennedy-40", "kennedy-clad"].includes(c.typeId) || !c.year || isProofGrade(c.grade) || c.sms) return false;
  const y = Number(c.year), m = normMint(c.mint) || "P";
  if (y === 1970) return m === "D";
  if (y === 1987) return m === "P" || m === "D";
  return y >= 2002 && y <= 2020 && (m === "P" || m === "D");
}
// Can this album spot be quick-added as Circulated? Never silver, 40% silver, proofs, mint sets, variety spots or key dates (the NIFC halves you find in rolls stay allowed).
function quickOkFor(id, y, mint, variety) {
  y = Number(y); const m = normMint(mint) || "P";
  if (!QUICK_TYPES.includes(id) || !y) return false;
  if (id === "jefferson-nickel" && y < 1946) return false;
  if (m === "W") return false;
  if (m === "S" && !((id === "jefferson-nickel" && y <= 1955) || (id === "lincoln-memorial-copper" && y <= 1974))) return false; // other S mints are proofs
  if (!nifcOf({ typeId: id, year: y, mint }) && keyDateInfo({ typeId: id, year: y, mint, variety })) return false;
  return true;
}
function quickAddOk(a, s) {
  if (!s || s.set || s.pf || s.v || !s.y) return false;
  if (typeof proofOnlySpot === "function" && proofOnlySpot(a, s)) return false;
  return quickOkFor(slotType(a, s), s.y, s.m);
}
// A plain design pick (a state, a park, a person on the back) is not a valuable variety. Valuable ones (doubled die, No P...) come from the book list or the Known variety box.
function designVariety(d) {
  const t = TYPE_BY_ID[d.typeId], list = (t && t.varieties && d.year && t.varieties[d.year + "|" + normMint(d.mint)]) || [];
  return !!d.variety && list.includes(d.variety);
}
// The Add/Edit coin form: can this coin be marked Circulated? Everyday types only, not proof, no valuable variety (a plain design pick is fine).
const quickCoinOk = (d) => itemOf(d) === "coin" && !isProofGrade(d.grade) && !d.sms && !d.knownVar && (!d.variety || designVariety(d)) && quickOkFor(d.typeId, d.year, d.mint, d.variety);
// The owned coins of this date and mint (all varieties, all albums).
function ownedOfDate(c) {
  if (!c || !c.typeId || !c.year) return [];
  return ownedCoins().filter((o) => itemOf(o) === "coin" && o.typeId === c.typeId && String(o.year) === String(c.year) && (normMint(o.mint) || "P") === (normMint(c.mint) || "P"));
}
// 162: the same kind as c: same strike (proof or not, when c has a grade), same metal (when both say), same variety.
function sameKind(o, c) {
  if (c.hereId && o.id === c.hereId) return true; // the coin sitting in the spot you are looking at
  if (c.grade && isProofGrade(o.grade) !== isProofGrade(c.grade)) return false;
  if (c.metal && o.metal && o.metal !== c.metal) return false;
  return kindName(c, coinKind(o)) === kindName(c, coinKind(c)) || (!!c.variety && o.knownVar === c.variety); // a looked-up known variety (1955 Doubled Die Obverse)
}
const ownedSame = (c) => ownedOfDate(c).filter((o) => sameKind(o, c));
const ownedOther = (c) => ownedOfDate(c).filter((o) => !sameKind(o, c));
function ownCountOf(c) { return ownedSame(c).reduce((s, o) => s + qtyOf(o), 0); }
// "You own 2: F-12, G-4" / "2× F-12" / "no grade" (a blank grade); one entry per coin, repeats grouped. Other kinds: ", also 1 Doubled Die".
function ownGradesText(c) {
  const g = {}, order = [];
  ownedSame(c).forEach((o) => { const k = gradeWord(o.grade) || "no grade"; if (!(k in g)) { g[k] = 0; order.push(k); } g[k] += qtyOf(o); });
  const n = order.reduce((s, k) => s + g[k], 0);
  const oth = {};
  ownedOther(c).forEach((o) => { const k = kindName(c, coinKind(o)) || (c.grade && isProofGrade(o.grade) !== isProofGrade(c.grade) ? (isProofGrade(o.grade) ? "Proof" : "non-proof") : c.metal && o.metal && o.metal !== c.metal ? o.metal : "with no variety"); oth[k] = (oth[k] || 0) + qtyOf(o); });
  const also = Object.keys(oth).map((k) => `${oth[k]} ${k}`).join(", ");
  return (n ? `You own ${n}: ${order.map((k) => (g[k] > 1 ? `${g[k]}× ${k}` : k)).join(", ")}` : "") + (also ? (n ? ", also " : "Not this kind, but you own ") + also : "");
}
// R13z-B: in a search pop-up, one line for each other kind of this date you own, named like a coin page ("an 1878 8 Tail Feathers Morgan Dollar").
let ownCardCoin = null, ownKinds = [];
function otherKinds(c) {
  const by = new Map();
  ownedOther(c).forEach((o) => {
    const proof = !!c.grade && isProofGrade(o.grade) !== isProofGrade(c.grade) && isProofGrade(o.grade);
    const metal = c.metal && o.metal && o.metal !== c.metal ? o.metal : "";
    const variety = kindName(c, coinKind(o)), k = [variety, proof, metal].join("|");
    if (!by.has(k)) by.set(k, { variety, proof, metal, coins: [] });
    by.get(k).coins.push(o);
  });
  return [...by.values()];
}
function otherKindsHtml(c) {
  const t = TYPE_BY_ID[c.typeId];
  const vdb = (((t || {}).varieties || {})[c.year + "|" + normMint(c.mint)] || []).includes("VDB");
  const others = otherKinds(c);
  ownKinds = others;
  return others.map((k, i) => {
    const date = c.year + (c.mint ? "-" + c.mint : "");
    const name = dualName(c.typeId, c.year, [date, k.variety, t ? shortName(t) : "", k.proof ? "Proof" : "", k.metal ? "(" + k.metal + ")" : ""].filter(Boolean).join(" "));
    const n = k.coins.reduce((s, o) => s + qtyOf(o), 0);
    const words = n > 1 ? `You own ${n}: ${name}` : `You own ${/^18/.test(date) ? "an" : "a"} ${name}`;
    const tip = !k.variety && !k.proof && !k.metal && vdb ? "vdbmark" : "";
    const to = k.coins.length === 1 ? `data-go="coin-${esc(k.coins[0].id)}"` : `data-act="ownKind" data-k="${i}"`;
    return `<div class="rowline" style="padding:6px 0"><button class="link-btn own-kind" style="text-align:left;font-weight:600" ${to}>${esc(words)} ›</button>${tip ? wi("vdbmark", true) : ""}</div>`;
  }).join("");
}
const ownRow = (o) => `<div class="rowline" style="padding:4px 0"><button class="link-btn" style="text-align:left" data-go="coin-${esc(o.id)}">${esc(gradeText(o))}${o.variety && !gradeText(o).includes(o.variety) ? " · " + esc(o.variety) : ""}${qtyOf(o) > 1 ? " ×" + qtyOf(o) : ""}: ${esc(ownedWhere(o))} ›</button></div>`;
// Tap one of those lines when you own more than one of that kind: just those coins.
function ownKind(el) {
  const k = ownKinds[+el.dataset.k];
  if (k) openSheet(`<div class="sheet-head"><h2>You own</h2><button class="x" data-act="closeSheet" aria-label="Close">\u2715</button></div>${k.coins.map(ownRow).join("")}`);
}
// Tap the "You own" line: every coin of this date and mint and where each is kept.
function ownWhere() {
  const c = ownCardCoin; if (!c) return;
  const list = ownedOfDate(c);
  openSheet(`<div class="sheet-head"><h2>You own</h2><button class="x" data-act="closeSheet" aria-label="Close">\u2715</button></div>
    ${list.map(ownRow).join("") || `<div class="muted">Nothing.</div>`}`);
}
// R4-27: the coin card opens in a pop-up (outside the page draw), so it checks "hide values" itself.
const hvMoney = (n) => (settings().hideValues && n != null ? HIDDEN_TEXT : money(n));
// c = the coin (or pretend coin for an empty spot). opts.spot: an empty spot (adds metal, melt and price-list value);
// opts.skipId: the coin page's own id; opts.inAlbum: the spot's coin is already in this album.
function coinCardHtml(c, opts) {
  opts = opts || {};
  const t = TYPE_BY_ID[c.typeId];
  const lines = [];
  const key = keyDateInfo(c);
  if (key) lines.push(`<div>${KEY_CHIP}${opts.info ? keyInfoBtn() : ""} only ${key.n.toLocaleString("en-US")} struck, ${Math.round(key.n / typeMedianMintage(c.typeId) * 100)}% of a typical ${esc(t ? shortName(t) : "year")} year <span class="muted">(low mintage${key.split ? ", " + SPLIT_SOURCE : ""})</span></div>`);
  if (isSemiKey(c)) lines.push(`<div>${SEMI_CHIP}${opts.info ? semiInfoBtn() : ""} <span class="muted">(collectors look for this date)</span></div>`);
  if (nifcOf(c)) lines.push(`<div>${NIFC_CHIP} not intended for circulation <span class="muted">(the U.S. Mint sold these only to collectors)</span></div>`);
  if ((opts.spot || opts.lookup) && t && t.oz) {
    const melt = meltEach({ metal: t.metal, oz: t.oz });
    lines.push(`<div>${esc(t.metal)}: ${Math.round(t.oz * 1000) / 1000} oz${melt != null ? ` · melt today ${hvMoney(melt)}` : ""}</div>`);
  }
  if ((opts.spot || opts.lookup) && typeof PRICE_BOOK !== "undefined" && PRICE_BOOK.series && PRICE_BOOK.series[c.typeId]) {
    const r = bookLookup({ ...c, grade: c.grade || "VF-20" });
    if (r && r.price != null) lines.push(`<div>${esc(bookName())} ${esc(r.grade)}: ${hvMoney(r.price)}</div>`);
  }
  const vs = knownVarieties(c);
  if (vs.length) lines.push(`<div>Varieties to look for: ${esc(vs.join(", "))}</div>`);
  const own = ownCountOf(c), ownAny = ownedOfDate(c).length;
  ownCardCoin = c;
  const ownTxt = () => `<button class="link-btn" style="text-align:left;font-weight:600" data-act="ownWhere">${esc(ownGradesText(c))} ›</button>${ownedSame(c).some((o) => needsOf(o).length) ? ` <span class="chip" style="padding:2px 8px;font-size:12px">Needs info</span>` : ""}`;
  if (opts.lookup) {
    const others = otherKindsHtml(c);
    lines.push(`<div>${own ? "" : "<b>You don't own this one yet</b>"}</div>${others}`);
  }
  else if (opts.spot) lines.push(`<div><b>${opts.inAlbum ? "This spot is filled" : own ? "Not in this album yet" : "Empty spot in your album"}</b>${ownAny ? " · " + ownTxt() : ""}</div>`);
  else if (ownAny > 1 || (ownAny && !own)) lines.push(`<div>${ownTxt()}</div>`);
  return lines.length ? `<div class="card small" style="margin:0 0 10px">${lines.join("")}</div>` : "";
}

// Step 4a: look up any coin by typing it in the Coins search box ("1916-D dime", "1909 vdb", "1921 morgan").
// Needs a 4-digit year; the rest are words that match coin types (names, nicknames) and an optional mint mark.
// Returns up to 6 { typeId, year, mint } (mint "" = Philadelphia). Nothing is saved.
// F8: a date with a VDB variety gives two rows, plain (v "") and VDB (v "VDB"); typing vdb keeps only the VDB one.
function lookupParse(q) {
  const words = String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  let year = null, mint = null;
  const rest = [];
  words.forEach((w) => {
    const m = w.match(/^(\d{4})-?(p|d|s|o|cc|w)?$/);
    if (m && year == null) { year = +m[1]; if (m[2]) mint = m[2].toUpperCase(); }
    else if (year != null && mint == null && /^(p|d|s|o|cc|w)$/.test(w)) mint = w.toUpperCase();
    else rest.push(w);
  });
  return { year, mint, rest };
}
// R13z-B: the varieties or designs the app knows for one date and mint (album holes included). [] when there is only one kind.
function designsFor(typeId, year, mint) {
  const k = year + "|" + normMint(mint), out = new Set(((TYPE_BY_ID[typeId] || {}).varieties || {})[k] || []);
  Object.values(typeof ALBUM_DB !== "undefined" ? ALBUM_DB : {}).forEach((a) => (((a.spotVarieties || {})[typeId] || {})[k] || []).forEach((v) => out.add(v)));
  designNames(typeId, year).forEach((v) => out.add(v)); // A3b: the Mint's design names for the year
  return out.has("VDB") ? [] : [...out].filter(Boolean); // VDB keeps its own two rows (F8)
}
// R13z-B (his rule 12-05): a regular 1878 Philadelphia Morgan with nothing picked is the ordinary 7 tail feathers coin, called just
// "1878 Morgan Dollar" outside albums and lists. Read only: nothing saved changes.
const PLAIN_1878 = "7 Tail Feathers";
const plain1878 = (typeId, year, mint) => typeId === "morgan-dollar" && +year === 1878 && !normMint(mint);
// A coin's variety for matching: what was picked, else the album variety spot it sits in.
const coinKind = (o) => o.variety || (o.albumId && o.spotVariety) || "";
const kindName = (f, v) => (plain1878(f.typeId, f.year, f.mint) && v === PLAIN_1878 ? "" : v || "");
// forSearch (the Coins search only, not Add coin): words may name a design, and the 6-row limit counts dates and mints, not variety rows.
// "64 kennedy" means 1964. Only before a coin's own name, so "90 silver", "50 cent" and "50 states" stay as typed.
const COIN_NAME_SKIP = ["silver", "gold", "cent", "cents", "dollar", "half", "quarter", "dime", "nickel", "state", "states", "coin", "early", "american"];
const isCoinName = (w) => !COIN_NAME_SKIP.includes(w) && COIN_TYPES.some((t) => (t.name + " " + t.family).toLowerCase().split(/[^a-z']+/).includes(w));
const fullYear = (q) => String(q || "").trim().replace(/^([3-9]\d)(\s+)([a-z']+)/i, (m, yy, gap, w) => (isCoinName(w.toLowerCase()) ? "19" + yy + gap + w : m));
// "1943 copper penny": answer about the 1943 cent (nearly all are steel), not about a later copper cent.
const is1943Copper = (q) => /\b1943\b/.test(q) && /\b(copper|bronze)\b/i.test(q) && /\b(penny|pennies|cent|cents)\b/i.test(q);
// "1955 double die" and "1922 plain" mean those Lincoln cents. Rewritten here, not nicknames, so your own coins don't match them by date alone.
// The third part is the row that comes first, so the variety is never dropped without a word: mint and known variety.
const CENT_PHRASES = [["1955", /\b(double[d]? die|ddo)\b/i, "", "Doubled Die Obverse"], ["1922", /\b(plain|no d)\b/i, "D", "No D"]];
const centHit = (q) => CENT_PHRASES.find(([y, re]) => new RegExp("\\b" + y + "\\b").test(q) && re.test(q) && !/\b(nickel|dime|quarter|half|dollar)\b/i.test(q));
const COPPER_1943_NOTE = "Nearly all 1943 cents are steel. A copper one is very rare, so have it checked before counting on it.";
function lookupMatches(q, forSearch, every) {
  const hit = centHit(fullYear(q));
  if (hit) return [{ typeId: "lincoln-wheat", year: +hit[0], mint: hit[2], v: hit[3] }, ...lookupYear(hit[0] + " wheat", forSearch, null, every)];
  q = fullYear(q);
  if (is1943Copper(q)) q = q.replace(/\b(copper|bronze)\b/gi, "").replace(/\s+/g, " ").trim();
  const d = readDualDate(q);
  // R13z-C: a dual date lists only the coins that read that way; "1776" alone does both years, each with its own limit.
  if (d.years.length) return d.years.flatMap((y) => lookupYear(d.q.replace(String(d.years[0]), String(y)), forSearch, DUAL_DATE[y], every));
  if (lookupParse(d.q).year == null) { const dm = designMatches(d.q, null, forSearch, every); if (dm.length) return dm; }
  return lookupYear(d.q, forSearch, null, every);
}
// Step A3b (S2-FT2): a design name with no year ("texas", "texas quarter", "yellowstone") finds that coin. Only when no coin type
// matches the words by itself ("peace" stays the Peace dollar). onlyYear: the Year box was filled first.
const typeHayOf = (t) => (t.name + " " + t.family + " " + t.denom + " " + nickWords(t.id)).toLowerCase();
function designMatches(q, onlyYear, forSearch, every) {
  const all = String(q || "").trim().toLowerCase().split(/\s+/), words = all.filter((w) => /^[a-z'.]{2,}$/.test(w));
  if (!words.length || words.length !== all.length || COIN_TYPES.some((t) => words.every((w) => typeHayOf(t).includes(w)))) return [];
  const hits = [];
  Object.keys(DESIGN_LISTS).forEach((id) => {
    const t = TYPE_BY_ID[id];
    if (!t) return;
    Object.keys(DESIGN_LISTS[id].years).forEach((y) => {
      if (onlyYear != null && +y !== +onlyYear) return;
      if (designNames(id, y).some((n) => words.every((w) => designHas(n, w) || typeHayOf(t).includes(w)) && words.some((w) => designHas(n, w)))) hits.push({ id, y: +y });
    });
  });
  hits.sort((a, b) => a.y - b.y);
  return hits.slice(0, 8).flatMap((h) => lookupYear(h.y + " " + words.join(" "), forSearch, [h.id], every));
}
// Every variety or design name the app has for a type and year, any mint (the book list and the Mint's design names).
function varietiesAnyMint(t, year) {
  const hit = (EXACT_SLOTS[t.id] || []).find((x) => x[0] === +year), out = new Set(designNames(t.id, year));
  (hit ? hit[1].split(" ") : [""]).forEach((m) => { const mm = m === "P" ? "" : m; bookVarieties({ typeId: t.id, year: String(year), mint: mm }).concat(designsFor(t.id, year, mm)).forEach((v) => v && out.add(v)); });
  return [...out];
}
// Step A3b (S2-C9): a word that fits nothing but is one letter off a coin word gives "Did you mean Kennedy?".
const oneOff = (a, b) => {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
};
function didYouMean(q) {
  const words = String(q || "").trim().toLowerCase().split(/\s+/);
  const vocab = new Set();
  COIN_TYPES.forEach((t) => (t.name + " " + t.family).toLowerCase().split(/[^a-z']+/).forEach((w) => { if (w.length >= 4) vocab.add(w); }));
  for (const w of words) {
    if (!/^[a-z]{4,}$/.test(w) || COIN_TYPES.some((t) => typeHayOf(t).includes(w))) continue;
    const fix = [...vocab].find((v) => oneOff(w, v));
    if (fix) return { from: w, to: fix, q: words.map((x) => (x === w ? fix : x)).join(" ") };
  }
  return null;
}
const didYouMeanHtml = (q, add) => { const m = q && q.trim() ? didYouMean(q) : null; return m ? `<div class="small" style="margin:4px 2px 10px">Did you mean <button type="button" class="link-btn" data-act="didYouMean" data-q="${esc(m.q)}"${add ? ' data-add="1"' : ""}><b>${esc(m.to.replace(/^./, (c) => c.toUpperCase()))}</b></button>?</div>` : ""; };
function lookupYear(q, forSearch, only, every) {
  const { year, mint, rest } = lookupParse(q);
  if (year == null || year < 1700 || year > thisYear()) return [];
  const wantsVdb = rest.includes("vdb");
  const out = [];
  let pairs = 0;
  const full = () => !every && (forSearch ? pairs : out.length) >= 6; // every: "Show all" was tapped
  COIN_TYPES.forEach((t) => {
    if (full() || !typeMadeIn(t, year) || (only && !only.includes(t.id))) return;
    const hay = (t.name + " " + t.family + " " + t.denom + " " + nickWords(t.id, year)).toLowerCase();
    const vhay = varietiesAnyMint(t, year).flatMap((v) => [initialsOf(v), ...v.toLowerCase().split(/[^a-z0-9]+/)]); // short form and each word of a variety name
    const other = rest.filter((w) => !hay.includes(w) && !vhay.includes(w));
    const viaVar = rest.filter((w) => !hay.includes(w) && vhay.includes(w)); // words only a variety name explains ("8tf")
    if (other.length && !forSearch) return;
    const hit = (EXACT_SLOTS[t.id] || []).find((x) => x[0] === year);
    const mints = mint ? [mint] : hit ? hit[1].split(" ") : [""];
    mints.forEach((m) => {
      if (mintWarning(t.id, year, m === "P" ? "" : m) || neverMade(t.id, year, m)) return;
      const r = { typeId: t.id, year, mint: m === "P" ? "" : m };
      const split = ((t.varieties || {})[year + "|" + r.mint] || []).includes("VDB");
      if (!forSearch) {
        // A3b: typed words that name exactly one variety or design of this date and mint ("8tf", "texas") pre-pick it.
        const here = split ? [] : bookVarieties({ typeId: t.id, year: String(year), mint: r.mint }).concat(designsFor(t.id, year, r.mint)).filter(Boolean);
        if (viaVar.length && !here.some((d) => viaVar.every((w) => designHas(d, w) || d.toLowerCase().split(/[^a-z0-9]+/).includes(w)))) return; // this mint has no such variety
        const nm = rest.filter((w) => !t.name.toLowerCase().includes(w) && here.some((d) => designHas(d, w)));
        let one = nm.length ? [...new Set(here.filter((d) => nm.every((w) => designHas(d, w))))] : [];
        if (one.length > 1) one = one.filter((d) => d.toLowerCase() === nm.join(" ")); // typed in full: that name only
        (split ? (wantsVdb ? ["VDB"] : ["", "VDB"]) : [one.length === 1 ? one[0] : null]).forEach((v) => { if (every || out.length < 6) out.push(v == null ? r : { ...r, v }); });
        return;
      }
      if (!every && pairs >= 6) return;
      const all = designsFor(t.id, year, r.mint);
      // A typed design word narrows to the designs it names; a word naming the type itself ("morgan") never does.
      const named = rest.filter((w) => other.includes(w) || (w.length > 2 && !t.name.toLowerCase().includes(w) && all.some((d) => designHas(d, w))));
      const hits = named.length ? all.filter((d) => named.every((w) => designHas(d, w))) : all;
      if (other.length && !hits.length) return;
      pairs++;
      if (split) (wantsVdb ? ["VDB"] : ["", "VDB"]).forEach((v) => out.push({ ...r, v }));
      else if (hits.length && (hits.length < 4 && all.length > 1)) {
        const first = plain1878(t.id, year, r.mint) ? [...hits].sort((a, b) => (b === PLAIN_1878) - (a === PLAIN_1878)) : hits;
        first.forEach((v) => out.push({ ...r, v }));
        // Only when you own one whose variety was never picked.
        if (!named.length && !plain1878(t.id, year, r.mint) && ownedForLookup({ ...r, unset: true }).length) out.push({ ...r, unset: true });
      } else out.push(all.length > 3 ? { ...r, many: true } : r);
    });
  });
  return out;
}
// R13y: a proof spot or proof want whose date and mint has no row of its own (a proof-only date) gets one, marked Proof.
function lookupProofExtras(q, rows) {
  const d = readDualDate(q), { year, mint, rest } = lookupParse(d.q);
  if (year == null || typeof needRowsNow !== "function" || store.mode === "snapshot") return [];
  const words = rest.filter((w) => w !== "proof");
  const asked = (typeId, y) => (d.years.length ? d.years.includes(+y) && isDualDate(typeId, y) : +y === year);
  const spots = needRowsNow().filter((r) => r.s.pf && !r.s.set && (r.kind === "need" || !isInherited(r.coin))).map((r) => ({ typeId: slotType(r.a, r.s), year: r.s.y, mint: r.s.m, v: r.s.v }));
  const listed = wants().filter((w) => w.pf && !isUpgradeWant(w)).map((w) => ({ typeId: w.typeId, year: w.year, mint: w.mint, v: w.variety }));
  const ticked = ownedCoins().filter((c) => c.upgrade && !isInherited(c) && itemOf(c) === "coin" && isProofGrade(c.grade)).map((c) => ({ typeId: c.typeId, year: c.year, mint: c.mint, v: c.variety }));
  const out = [];
  spots.concat(listed, ticked).forEach((x) => {
    const t = TYPE_BY_ID[x.typeId], m = normMint(x.mint);
    const y = +x.year;
    if (!t || !asked(x.typeId, y) || (mint && normMint(mint) !== m)) return;
    const hay = (t.name + " " + t.family + " " + t.denom + " " + nickWords(t.id, y) + " " + (x.v || "")).toLowerCase();
    if (!words.every((w) => hay.includes(w))) return;
    if (rows.concat(out).some((r) => r.typeId === x.typeId && normMint(r.mint) === m)) return;
    out.push({ typeId: x.typeId, year: y, mint: m, pf: true });
  });
  return out.slice(0, 3);
}
const searchRows = (q, every) => { const rows = lookupMatches(q, true, every); return rows.concat(lookupProofExtras(q, rows)); };
// 121: the coins you own for a looked-up date and mint (a blank mint means Philadelphia).
// Does this variety belong to a looked-up row? v undefined = the row doesn't split. open: an album hole or want with no variety takes any.
function sameVariety(f, v, variety, open) {
  if (f.unset) return !variety;
  if (v === undefined) return true;
  if (v === "" || v === "VDB") return (variety === "VDB") === (v === "VDB");
  if (open && !variety) return true;
  return kindName(f, variety || (v === PLAIN_1878 && plain1878(f.typeId, f.year, f.mint) ? PLAIN_1878 : "")) === kindName(f, v);
}
const ownedForLookup = (r) => ownedCoins().filter((c) => c.typeId === r.typeId && num(c.year) === +r.year && normMint(c.mint) === normMint(r.mint) && sameVariety(r, r.v, coinKind(c) || (r.v && c.knownVar === r.v ? r.v : "")) && (!r.pf || isProofGrade(c.grade)));
const ownedWhere = (c) => keptText(c) || "not in an album or box";
const ownedLine = (list) => `You own ${sum(list, qtyOf)}`;
const lookupLabel = (r) => { const t = TYPE_BY_ID[r.typeId]; return dualName(r.typeId, r.year, `${r.year}${r.mint && r.v !== "No D" ? "-" + r.mint : ""}${kindName(r, r.v) ? " " + r.v : ""} ${t ? shortName(t) : ""} ${t ? t.denom : ""} ${r.pf ? "Proof" : ""}`.replace(/\s+/g, " ").trim()); };
// The small ⓘ beside a Key date tag; its words open only when tapped (WORDS.keydate in welcome.js).
const keyInfoBtn = () => wi("keydate", true);
const semiInfoBtn = () => wi("semikey", true);
const SEMI_CHIP = `<span class="chip" style="background:var(--warn,#f5d27a);color:#222;padding:1px 8px;border-radius:10px;font-weight:600">Semi-key</span>`;
const NIFC_CHIP = `<span class="chip" style="background:var(--warn,#f5d27a);color:#222;padding:1px 8px;border-radius:10px;font-weight:600">NIFC</span>`;
const KEY_CHIP = `<span class="chip" style="background:var(--warn,#f5d27a);color:#222;padding:1px 8px;border-radius:10px;font-weight:600">Key date</span>`;
// Rows under the Coins search box: one per date and mint you typed, Key date tag first, then name and mintage.
// R13z-E: three digits of a year typed so far.
const partialYear = (q) => /(^|\s)(1[789]\d|20\d)$/.test(String(q || "").trim()) && !readDualDate(q).years.length;
let lookupAllQ = ""; // the search "Show all" was tapped for; a different search starts short again
function lookupRowsHtml(q) {
  if (partialYear(q)) return `<div class="small muted" style="margin:0 2px 10px">Type the full year to see every coin made.</div>`;
  const all = searchRows(q, true), open = lookupAllQ === String(q).trim().toLowerCase();
  const rs = open ? all : searchRows(q);
  if (!rs.length) return "";
  return `<div class="card small" style="margin:0 0 10px"><div style="margin-bottom:4px"><b>All US coins</b> <span class="muted">(coins in the app, owned or not)</span></div>${rs.map((r) => {
    const f = { typeId: r.typeId, year: r.year, mint: r.mint, unset: r.unset, many: r.many, variety: r.v || "", gradeMode: "raw", grade: r.pf ? "PR-65" : "VF-20" }, mt = r.pf ? null : mintageInfo(f);
    return `<div class="coin-block tap" data-act="blockTap"><div class="rowline" style="padding:4px 0">${keyDateInfo(f) ? KEY_CHIP + keyInfoBtn() + " " : isSemiKey(f) ? SEMI_CHIP + semiInfoBtn() + " " : ""}<button class="link-btn" style="text-align:left" data-act="lookupOpen" data-t="${esc(r.typeId)}" data-y="${r.year}" data-m="${esc(r.mint)}"${r.v == null ? "" : ` data-v="${esc(r.v)}"`}${r.pf ? ' data-pf="1"' : ""}${r.unset ? ' data-u="1"' : ""}${r.many ? ' data-many="1"' : ""}>${esc(lookupLabel(r))}<span class="row-facts">${mt ? " · " + esc(mintageWords(mt)) : ""}${ownedForLookup(r).length ? " · " + esc(ownedLine(ownedForLookup(r))) : ""}</span> ›</button></div>${typeof lookupWantLine === "function" ? lookupWantLine(f, r.v, r.pf) : ""}</div>`;
  }).join("")}<div class="muted" style="margin-top:6px">Tap one for mintage, key dates, and + Add.</div>${all.length > rs.length ? `<button class="btn block" data-act="lookupAll" style="margin-top:8px">Show all ${all.length}</button>` : ""}</div>`;
}
const lookupFake = (el) => { const t = TYPE_BY_ID[el.dataset.t]; return { typeId: t.id, typeName: shortName(t), denom: t.denom, year: +el.dataset.y, mint: el.dataset.m || "", v: el.dataset.v, variety: el.dataset.v || "", pf: !!el.dataset.pf, unset: !!el.dataset.u, many: !!el.dataset.many, gradeMode: "raw", grade: el.dataset.pf ? "PR-65" : "VF-20" }; };
function lookupOpen(el) {
  if (!TYPE_BY_ID[el.dataset.t]) return;
  const fake = lookupFake(el), mt = fake.pf ? null : mintageInfo(fake);
  const picks = fake.many ? designsFor(fake.typeId, fake.year, fake.mint) : [];
  const wanted = !fake.many && !!findWant(fake.typeId, fake.year, fake.mint, fake.variety, DEFAULT_LIST_ID, fake.pf);
  const stars = lookupWantLine(fake, fake.v, fake.pf), pfAttr = fake.pf ? ' data-pf="1"' : "";
  openSheet(`<div class="sheet-head"><h2>${esc(lookupLabel(fake))}</h2><button class="x" data-act="closeSheet" aria-label="Close">\u2715</button></div>
    <div class="small muted" style="margin:-4px 0 12px">${mt ? "Mintage " + esc(mintageWords(mt)) + (mt.note ? " · " + esc(mt.note) : "") : "No mintage in the app for this one"}</div>
    ${stars ? `<div class="sheet-wants">${stars}</div>` : ""}
    ${(() => { const mine = ownedForLookup(fake); return mine.length ? `<div class="card" style="margin:0 0 10px"><b>${esc(ownedLine(mine))}</b>${mine.slice(0, 6).map((c) => `<div class="rowline" style="padding:4px 0"><button class="link-btn" style="text-align:left" data-go="coin-${esc(c.id)}">${esc(gradeText(c))}${qtyOf(c) > 1 ? " ×" + qtyOf(c) : ""}: ${esc(ownedWhere(c))} ›</button></div>`).join("")}${mine.length > 6 ? `<div class="small muted">and ${mine.length - 6} more</div>` : ""}</div>` : ""; })()}
    ${coinCardHtml(fake, { lookup: true, info: true })}
    ${typeof vcShopHtml === "function" ? vcShopHtml(fake) : ""}
    <button class="btn block primary" style="margin-bottom:8px" data-act="lookupAdd" data-t="${esc(fake.typeId)}" data-y="${fake.year}" data-m="${esc(fake.mint)}"${fake.v == null ? "" : ` data-v="${esc(fake.v)}"`}>+ Add this coin</button>
    ${upgradeButtonHtml(ownedForLookup(fake))}
    ${picks.length ? `<label class="small" for="lookupDesign">Design for your want list</label><select id="lookupDesign" style="width:100%;margin:2px 0 8px"><option value="">Any design</option>${picks.map((d) => `<option>${esc(d)}</option>`).join("")}</select>` : ""}
    ${wanted ? "" : `<button class="btn block btn-want" data-act="lookupWant"${fake.many ? ' data-many="1"' : ""} data-t="${esc(fake.typeId)}" data-y="${fake.year}" data-m="${esc(fake.mint)}"${fake.v == null ? "" : ` data-v="${esc(fake.v)}"`}${pfAttr}>\u2605 Add to want list</button>`}
    <div class="btn-row"><a class="btn" style="text-align:center;text-decoration:none;color:inherit" href="${esc(ebayUrl(fake))}" target="_blank" rel="noopener">Search eBay sold \u2197</a></div>`);
}
// R13z-B: "Want an upgrade" right in the search pop-up, for coins you own of this row (never inherited ones).
let upgradeIds = [];
const upgradeSpot = (c) => {
  const a = c.albumId && getAlbum(c.albumId);
  if (!a) return null;
  const st = albumStats(a), s = st.slots.find((x) => { const h = st.filled.get(slotKey(x)); return h && h.id === c.id; });
  return s ? { a, s } : null;
};
const upgradeMarked = (c) => { const at = upgradeSpot(c); return !!c.upgrade || !!(at && spotWants(at.a, at.s).some(isUpgradeWant)); };
function upgradeButtonHtml(mine) {
  const list = store.mode === "snapshot" ? [] : mine.filter((c) => itemOf(c) === "coin" && !isInherited(c));
  upgradeIds = list.map((c) => c.id);
  if (!list.length) return "";
  if (list.every(upgradeMarked)) return `<div class="small muted" style="margin:0 0 8px;text-align:center">★ Already marked for upgrade</div>`;
  return `<button class="btn block btn-want" style="margin-bottom:8px" data-act="lookupUpgrade">★ Want an upgrade</button>`;
}
function lookupUpgrade() {
  const list = upgradeIds.map(getCoin).filter(Boolean);
  if (list.length === 1) return upgradeOne(list[0]);
  openSheet(`<div class="sheet-head"><h2>Upgrade which one?</h2><button class="x" data-act="closeSheet" aria-label="Close">\u2715</button></div>
    ${list.map((c) => `<div class="rowline" style="padding:6px 0">${upgradeMarked(c) ? `<span class="muted">${esc(gradeText(c))}: ${esc(ownedWhere(c))} (already marked)</span>` : `<button class="link-btn" style="text-align:left" data-act="upgradePick" data-id="${esc(c.id)}">${esc(gradeText(c))}: ${esc(ownedWhere(c))} ›</button>`}</div>`).join("")}`);
}
// In an album with a next grade up: the usual target picker. Otherwise just the mark, with Undo.
function upgradeOne(c) {
  const at = upgradeSpot(c), up = upgradeGrade(c);
  if (at && up) return openSlotWantPicker({ album: at.a.id, y: at.s.set ? "" : at.s.y, m: at.s.m || "", v: at.s.v || "", typeId: slotType(at.a, at.s), pf: !!at.s.pf, upgrade: up, coinId: c.id });
  saveCoin({ ...c, upgrade: true });
  closeSheet();
  toast("Marked for upgrade.", { label: "Undo", fn: () => saveCoin({ ...getCoin(c.id), upgrade: false }) });
}
// 166c: Add coin with the looked-up type, year and mint filled in.
function lookupAdd(el) {
  if (!TYPE_BY_ID[el.dataset.t]) return;
  openCoinForm(null);
  draft._what = "us";
  const plain = !el.dataset.pf && el.dataset.v === PLAIN_1878 && plain1878(el.dataset.t, el.dataset.y, el.dataset.m);
  fillFromMatch(draft, el.dataset.t, +el.dataset.y, el.dataset.m || "", plain ? undefined : el.dataset.v);
}
function lookupWant(el) {
  if (!TYPE_BY_ID[el.dataset.t]) return;
  ensureDefaultList();
  const f = lookupFake(el);
  if (f.many && $("#lookupDesign")) f.variety = $("#lookupDesign").value;
  if (!findWant(f.typeId, f.year, f.mint, f.variety, DEFAULT_LIST_ID, f.pf)) saveWant(newWant({ typeId: f.typeId, year: f.year, mint: f.mint, variety: f.variety, pf: f.pf, listId: DEFAULT_LIST_ID }));
  closeSheet();
  toast("Added to " + ((getWantList(DEFAULT_LIST_ID) || {}).name || "your want list") + ".");
}
// A search result and its star lines are one tap target: a tap beside the row opens what the row opens.
function blockTap(el) { const row = el.querySelector(".coin-row, [data-act=lookupOpen]"); if (row) row.click(); }
Object.assign(actions, { blockTap, lookupOpen, lookupWant, lookupAdd, ownWhere, ownKind, lookupUpgrade, upgradePick: (el) => { const c = getCoin(el.dataset.id); if (c) upgradeOne(c); } });
