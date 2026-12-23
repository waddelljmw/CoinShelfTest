// Coin math: melt, Red Book values, cost, labels, links (split from app.js; plain script, shares the page's global names)
/* ---------- coin math ---------- */
// R13-21: the built-in price stands in only while there is none of your own.
const builtinSpot = (key) => (typeof BUILTIN_SPOT !== "undefined" && BUILTIN_SPOT && num(settings().spot[key]) == null ? num(BUILTIN_SPOT[key]) : null);
const spotShown = (key) => num(settings().spot[key]) ?? builtinSpot(key);
function builtinWords() {
  const used = ["silver", "gold"].filter((k) => builtinSpot(k) != null);
  if (!used.length) return "";
  const when = new Date(BUILTIN_SPOT.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (used.length > 1 ? "Silver and gold prices" : used[0] === "silver" ? "Silver price" : "Gold price") + " from " + when + ", updates when online";
}
function spotPerOz(metalKey) {
  const s = spotShown(metalKey);
  if (s == null) return null;
  return metalKey === "copper" ? s * LB_PER_TROY_OZ : s;
}
const meltKey = (c) => MELT_OF_METAL[c.metal] || null;
// What an entry is: a single coin (also every older entry), a proof/mint set, or a roll of coins.
const itemOf = (c) => (c.item === "set" || c.item === "roll" || c.item === "bullion" ? c.item : "coin");
const rollCountOf = (c) => Math.max(1, Math.round(num(c.rollCount) || 1));
// Metal in one entry: a roll holds rollCount coins of c.oz each.
// R12-4: an early coin saved without a weight takes its year's weight when we have it (worked out on screen; nothing saved changes).
function yearOz(c) {
  const t = itemOf(c) !== "bullion" && TYPE_BY_ID[c.typeId], y = num(c.year);
  const hit = t && t.ozByYear && c.metal === t.metal && y ? t.ozByYear.find((r) => y >= r[0] && y <= r[1]) : null;
  return hit ? hit[2] : 0;
}
const ozEach = (c) => (num(c.oz) || yearOz(c)) * (itemOf(c) === "roll" ? rollCountOf(c) : 1);
// R12-4: a gold or silver catalog coin with no weight has an unknown melt. It never counts at face value.
const needsWeight = (c) => itemOf(c) === "coin" && !!TYPE_BY_ID[c.typeId] && (c.metal === "Gold" || c.metal === "Silver") && !ozEach(c);
const eachWord = (c) => (itemOf(c) === "roll" ? " per roll" : itemOf(c) === "set" ? " per set" : " each");
function rollFace(c) { const t = TYPE_BY_ID[c.typeId]; return t && t.face ? Math.round(t.face * rollCountOf(c) * 100) / 100 : null; }
function meltEach(c) {
  const m = meltKey(c);
  const oz = ozEach(c);
  if (!m || !oz) return null;
  const p = spotPerOz(m);
  return p == null ? null : oz * p;
}
// Metals that owned coins need a price for but have none yet (so melt and totals come out low).
function metalsMissingPrice() {
  const keys = new Set();
  ownedCoins().forEach((c) => { const k = meltKey(c); if (k && ozEach(c) && spotPerOz(k) == null) keys.add(k); });
  return SPOT_METALS.filter((m) => keys.has(m.key));
}
// "silver" or "silver and gold" for the warning texts.
const metalWords = (list) => list.map((m) => m.label.toLowerCase()).join(" and ");
const isJunk = (c) => c.gradeMode === "raw" && c.grade === "Junk";
/* ---------- Red Book values ---------- */
// Full-strike tick: Franklin halves say Full Bell Lines (FBL), Mercury dimes say Full Bands (FB).
const fbTag = (typeId) => (typeId === "mercury-dime" ? "FB" : "FBL");
const hasSms = (c) => { const r = bookFactRows(c.typeId, "sms"); return !!(r && c.year && r.includes(String(c.year))); }; // from the date lists (catalog/bookfacts.js), not the prices
const gradeRank = (g) => GRADES.indexOf(g);
const isProofGrade = (g) => /^PR-/.test(g || "");
function bookTable(c) {
  const s = PRICE_BOOK.series[c.typeId];
  if (!s) return null;
  if (isProofGrade(c.grade)) return s.proof ? { t: s.proof, kind: "proof" } : null;
  if (c.sms && s.sms) return { t: s.sms, kind: "sms" };
  if (c.fbl && s.fbl) return { t: s.fbl, kind: "fbl" };
  return s.circ ? { t: s.circ, kind: "circ" } : null;
}
// Which strike's date list applies to this coin: the same choice as bookTable, but from the date lists, so it works without prices.
function factTable(c) {
  const s = BOOK_FACTS[c.typeId];
  if (!s) return null;
  if (isProofGrade(c.grade)) return s.proof ? { rows: s.proof, kind: "proof" } : null;
  if (c.sms && s.sms) return { rows: s.sms, kind: "sms" };
  if (c.fbl && s.fbl) return { rows: s.fbl, kind: "fbl" };
  return s.circ ? { rows: s.circ, kind: "circ" } : null;
}
function bookBase(c, kind) {
  return String(c.year) + (kind === "proof" || kind === "sms" || !valueMint(c.mint) ? "" : "-" + valueMint(c.mint));
}
function bookKey(c, kind) {
  return bookBase(c, kind) + (c.variety ? "|" + c.variety : "");
}
// Silver Eagles carry no mint mark, so the Red Book gives the mint in brackets: the plain date is the ordinary coin and "(P)", "(S)", "(W)" are choices ("2016|(S)").
// A coin saved with a mint letter (or none) finds its row: its own bracket choice, then the plain date. Prices stay in the private price file.
function bookRowKey(c, kind, rows) {
  const k = bookKey(c, kind), m = valueMint(c.mint);
  if (c.typeId !== "silver-eagle" || kind !== "circ" || !m || rows[k]) return k;
  const y = String(c.year), v = c.variety ? "|" + c.variety : "";
  return [v ? "" : y + "|(" + m + ")", y + v].find((x) => x && rows[x]) || k;
}
// Varieties the book lists for this date and strike ("" = the regular coin).
function bookVarieties(c) {
  const t = TYPE_BY_ID[c.typeId];
  const own = (t && t.varieties && c.year && t.varieties[c.year + "|" + normMint(c.mint)]) || (c.year && typeof designNames === "function" ? designNames(c.typeId, c.year) : []); // design varieties we know (e.g. 2009 cents); A3b: the Mint's design names for years without album spots
  const bt = factTable(c);
  if (!bt || !c.year) return own;
  const base = bookBase(c, bt.kind);
  const book = bt.rows.filter((k) => k === base || k.startsWith(base + "|")).map((k) => k.split("|")[1] || "");
  return [...new Set([...book, ...own])];
}
// Some types change metal by year (1943 steel cents). Sets the draft's metal to match.
function applyYearMetal(d) {
  bicentSync(d);
  const t = TYPE_BY_ID[d.typeId];
  if (t && t.ozByYear) applyYearOz(d, t);
  if (!t || !t.metalByYear) return;
  const mb = t.metalByYear[num(d.year)];
  if (mb) { d.metal = mb[0]; d.oz = mb[1] || ""; }
  else if (d.metal !== t.metal && Object.values(t.metalByYear).some((v) => v[0] === d.metal)) { d.metal = t.metal; d.oz = t.oz || ""; } // back to the usual metal
}
// R13-9: 1976-S Bicentennial quarters and halves. The book lists the 40% silver ones as the variety "Silver Clad" under the clad type,
// so the variety decides the metal (the coin keeps its type and its book value). Every non-proof 1976-S is silver: a NEW coin gets
// "Silver Clad" filled in (_bicAuto, taken back if it turns out to be a proof). Saved coins only change when he answers "Silver?".
const BICENT_OZ = { "washington-clad": 0.07395, "kennedy-clad": 0.14792 }; // 40% silver: 5.75 g and 11.5 g coins, 40% of it silver
const SILVER_CLAD = "Silver Clad", CN_CLAD = "Copper-Nickel Clad";
const isBicentAny = (c) => !!c && itemOf(c) === "coin" && BICENT_OZ[c.typeId] != null && num(c.year) === 1976 && normMint(c.mint) === "S"; // S2a: any quantity
const isBicentS = (c) => !!c && itemOf(c) === "coin" && BICENT_OZ[c.typeId] != null && num(c.year) === 1976 && normMint(c.mint) === "S" && (num(c.qty) || 1) <= 1;
function bicentSync(d) {
  const t = d && TYPE_BY_ID[d.typeId], oz = t && BICENT_OZ[t.id];
  if (oz == null) return;
  const ours = d.metal === "Silver" && num(d.oz) === oz; // silver that this code set (a weight he typed himself is left alone)
  if (!isBicentS(d) && isBicentAny(d) && d.variety === SILVER_CLAD && !d._bicAuto) { // S2a: a picked Silver Clad is 40% silver at any quantity (only the automatic guess is single-coin)
    if (d.metal !== "Silver" || num(d.oz) == null || num(d.oz) === 0) { d.metal = "Silver"; d.oz = oz; }
    return;
  }
  if (!isBicentS(d)) {
    if (d._bicAuto) { if (d.variety === SILVER_CLAD) d.variety = ""; delete d._bicAuto; }
    if (ours) { d.metal = t.metal; d.oz = t.oz || ""; }
    return;
  }
  const proof = d._proof === true || isProofGrade(d.grade);
  if (d._isNew && !proof && !d.variety) { d.variety = SILVER_CLAD; d._bicAuto = true; }
  if (proof && d._bicAuto) { d.variety = ""; delete d._bicAuto; } // proofs came both ways: he picks
  if (d.variety === SILVER_CLAD) { if (d.metal !== "Silver" || num(d.oz) == null || num(d.oz) === 0) { d.metal = "Silver"; d.oz = oz; } }
  else if (ours) { d.metal = t.metal; d.oz = t.oz || ""; }
}
// Needs Attention: a saved 1976-S that may be the silver one (not yet Silver, and not marked clad).
const bicentAsk = (c) => isBicentS(c) && c.metal !== "Silver" && c.variety !== CN_CLAD;
// Step F9: early coins whose weight changed over the years carry ozByYear [[from, to, oz], ...]. The year picks the fine weight;
// a year in no range (a year with two standards, or one not checked) leaves it blank. A weight he typed himself is never replaced.
function applyYearOz(d, t) {
  if (d.metal !== t.metal) return;
  const known = [t.oz || "", ...t.ozByYear.map((r) => r[2])].map(String);
  if (d.oz !== "" && d.oz != null && !known.includes(String(d.oz))) return;
  const y = num(d.year), hit = y ? t.ozByYear.find((r) => y >= r[0] && y <= r[1]) : null;
  d.oz = hit ? hit[2] : t.oz || "";
}
// View-only file (Step 11.2): it holds no price table. Each coin carries the value and mintage worked out when the file was made;
// the stamp only counts while the coin still has the same date, mint, variety and grade.
const snapSig = (c) => [c.typeId, c.year, c.mint, c.variety, c.gradeMode, c.grade, c.fbl ? 1 : 0, c.sms ? 1 : 0].map((x) => x == null ? "" : x).join("|");
const snapStamp = (c) => (c && c.snapBook && c.snapBook.sig === snapSig(c) ? c.snapBook : null);
// Returns {price, grade, kind} for the highest listed grade at or below the coin's grade.
function bookLookup(c) {
  if (store.mode === "snapshot") { const st = snapStamp(c); return st ? st.book || null : null; }
  if (!c.year || !c.grade || c.grade === "Other" || c.grade === "Junk") return null;
  const bt = bookTable(c);
  if (!bt) return null;
  const r = bookLookupIn(c, bt);
  // Full Bell Lines with no FBL price for this date or grade (or a grade below the FBL table): use the regular Red Book price.
  if (bt.kind === "fbl" && (!r || r.none || r.below)) {
    const s = PRICE_BOOK.series[c.typeId];
    const r2 = s && s.circ ? bookLookupIn(c, { t: s.circ, kind: "circ" }) : null;
    if (r2 && r2.price != null) return r2;
  }
  return r;
}
function bookLookupIn(c, bt) {
  const r = gradeRank(c.grade);
  const priceIn = (row) => { let best = null; bt.t.grades.forEach((g, i) => { if (gradeRank(g) <= r && row[i] != null) best = { price: row[i], grade: g, kind: bt.kind, tag: fbTag(c.typeId) }; }); return best; };
  const row = bt.t.rows[bookRowKey(c, bt.kind, bt.t.rows)];
  if (!row) {
    // No variety chosen, but the book only lists this date by variety (e.g. 1878 Morgan):
    // use the cheapest variety as a conservative estimate and say so.
    if (!c.variety) {
      const base = bookBase(c, bt.kind);
      const opts = Object.keys(bt.t.rows).filter((k) => k.startsWith(base + "|")).map((k) => priceIn(bt.t.rows[k])).filter(Boolean);
      if (opts.length) { const low = opts.reduce((x, y) => (y.price < x.price ? y : x)); return { ...low, asked: c.grade, guess: true }; }
      if (Object.keys(bt.t.rows).some((k) => k.startsWith(base + "|"))) return { below: true, lowest: bt.t.grades[0], kind: bt.kind };
    }
    return { none: true, kind: bt.kind };
  }
  const best = priceIn(row);
  if (best) return { ...best, asked: c.grade };
  // A proof graded under the book's lowest column (PR-63): show that lowest listed price as "at least".
  if (bt.kind === "proof") { const i = bt.t.grades.findIndex((g, k) => row[k] != null); if (i >= 0) return { price: row[i], grade: bt.t.grades[i], kind: "proof", asked: c.grade, atLeast: true, lowest: bt.t.grades[0] }; }
  return { below: true, lowest: bt.t.grades[0], kind: bt.kind };
}
// Mintage from the same Red Book rows. "*" means the variety is counted in the date's total.
function mintageInfo(c) {
  if (store.mode === "snapshot") { const st = snapStamp(c); return st ? st.mint || null : null; }
  return bookMintage(c) || recordMintage(c); // a loaded price file wins; the U.S. Mint list fills in behind it
}
// The app's own figure for this date and mint: { n, split } or null. split = from MINT_SPLIT (53k), where the variety
// can matter: VDB or High Relief, picked on the coin or typed in the Known variety box.
function mintFigure(c) {
  const y = Number(c.year), m = normMint(c.mint) || "P";
  const row = (MINT_RECORDS[c.typeId] || {})[y];
  if (row && row[m] != null) return { n: row[m], split: false };
  const sp = typeof MINT_SPLIT !== "undefined" && (MINT_SPLIT[c.typeId] || {})[y];
  if (!sp) return null;
  const words = (c.variety || "") + " " + (c.knownVar || "");
  const v = /\bvdb\b/i.test(words) ? "VDB" : /\bhigh relief\b/i.test(words) && !/ultra/i.test(words) ? "High Relief" : "";
  const n = v && sp[m + "|" + v] != null ? sp[m + "|" + v] : sp[m];
  return n == null ? null : { n, split: true };
}
// Step 3a: pieces struck that calendar year, from the U.S. Mint's own records (catalog/mintages.js). Business strikes only;
// proof coins, sets and years the list leaves out give nothing. Philadelphia counts include any proofs struck that year.
function recordMintage(c) {
  if (typeof MINT_RECORDS === "undefined" || !c || !c.typeId || !c.year || isProofGrade(c.grade) || c.sms) return null;
  const m = normMint(c.mint) || "P", fig = mintFigure(c);
  if (!fig) return null;
  const n = fig.n;
  if (fig.split) return { text: n.toLocaleString("en-US"), shared: false, proof: false, sms: false, note: SPLIT_SOURCE + ", struck for circulation" };
  const y = Number(c.year), dated = typeof MINT_DATED !== "undefined" && MINT_DATED[y];
  const how = dated ? dated + (y === 1964 && m === "P" ? (MINT_SF_1964[c.typeId] ? ", includes proofs and San Francisco coins (no mint mark)" : ", includes proofs") : "")
    : "struck that year" + (m === "P" ? ", includes any proofs" : "");
  return { text: n.toLocaleString("en-US"), shared: !!c.variety || bookVarieties(c).some(Boolean), proof: false, sms: false, note: MINT_SOURCE + ", " + how };
}
function bookMintage(c) {
  const bt = bookTable(c);
  const all = PRICE_BOOK.mintage && PRICE_BOOK.mintage[c.typeId];
  if (!bt || !all || !c.year) return null;
  const tab = all[bt.kind] || (bt.kind === "fbl" ? all.circ : null);
  if (!tab) return null;
  const key = bookRowKey(c, bt.kind, tab);
  let v = tab[key];
  let shared = false;
  if (v === "*" || v == null) {
    // Only a date total may stand in: the plain-date row, or the one figure the other rows are counted in ("*").
    // Another variety's own figure never does; then the Mint list's date total is used (recordMintage).
    const base = key.split("|")[0];
    const sibs = Object.keys(tab).filter((k) => k === base || k.startsWith(base + "|"));
    const nums = sibs.filter((k) => tab[k] !== "*");
    const total = nums.includes(base) ? base : nums.length === 1 && sibs.length > 1 ? nums[0] : null;
    if (!total) return null;
    shared = true;
    v = tab[total];
  }
  const txt = typeof v === "number" ? v.toLocaleString("en-US") : String(v);
  return { text: txt, shared, proof: bt.kind === "proof", sms: bt.kind === "sms" };
}
// The figure as shown in short places (search rows, pop-ups).
const mintageWords = (m) => m.text + (m.proof ? " proofs" : m.sms ? " SMS sets" : "") + (m.shared ? " (all varieties)" : "");
function mintageLine(c) {
  const m = mintageInfo(c);
  if (!m) return "";
  return `<div class="small muted" style="margin:-4px 0 10px">Mintage ${esc(m.text)}${m.proof ? " proofs" : m.sms ? " SMS sets" : ""}${m.shared ? " (all varieties of this date)" : ""}${m.note ? " · " + esc(m.note) : ""}</div>`;
}
// Plain note for the coin page when the Red Book gives no value (instead of quietly showing face value).
function noBookNote(c) {
  if (itemOf(c) !== "coin" || isJunk(c) || hasProblems(c) || num(c.value) != null) return "";
  const hasList = !!(PRICE_BOOK && Object.keys(PRICE_BOOK.series || {}).length);
  if (!c.grade || c.grade === "Other") {
    if (c.noGrade) return ""; // S2-FT4: Circulated (not graded) has no grade to add
    return hasList ? "Add a grade to get a " + bookName() + " value." : "No price list loaded yet, so this coin has no " + bookName() + " value. Load one on the Coin Value page.";
  }
  const b = bookLookup(c);
  if (b && b.price != null) return "";
  if (!hasList) return "No price list loaded yet, so this coin has no " + bookName() + " value. Load one on the Coin Value page."; // not a checked answer
  return "No " + bookName() + " value for this date and grade.";
}
const bookPrice = (c) => { const b = bookLookup(c); return b && b.price != null ? b.price : null; };
function bookText(b) {
  if (!b) return "";
  const edName = settings().bookEdition || PRICE_BOOK.edition; const ed = edName ? " " + edName : "";
  if (b.none) return bookName() + ed + " has no listing for this date" + (b.kind === "proof" ? " and variety." : ".");
  if (b.below) return bookName() + ed + " prices start at " + b.lowest + ". Below that it's worth about melt.";
  if (b.atLeast) return bookName() + ed + " starts at " + b.grade.replace(/^PR/, "PF") + ": at least " + money(b.price) + " for a proof (yours is " + b.asked.replace(/^PR/, "PF") + ")";
  return bookName() + ed + ": " + money(b.price) + " (" + b.grade.replace(/^PR/, "PF") + (b.kind === "fbl" ? " " + (b.tag || "FBL") : b.kind === "sms" ? " SMS" : "") + ")" + (b.asked && b.asked !== b.grade ? ", the closest listed price below " + b.asked.replace(/^PR/, "PF") : "")
    + (b.guess ? ". No variety picked, so this is the lowest-priced variety for this date. Pick the variety for an exact value" : "");
}

// Red Book prices are for coins without problems, so a "Details" coin uses your value, else melt.
const meltPicked = (c) => c.valueFrom === "melt" && num(c.value) == null && meltEach(c) != null; // step 44b: Value from › Melt
function valueEach(c) {
  if (meltPicked(c)) return meltEach(c);
  if (itemOf(c) === "bullion") return num(c.value) ?? meltEach(c);
  if (itemOf(c) === "roll") return num(c.value) ?? (Math.max(rollFace(c) || 0, meltEach(c) || 0) || null);
  if (itemOf(c) === "set") return num(c.value);
  if (isJunk(c)) return meltEach(c);
  return num(c.value) ?? (hasProblems(c) ? null : bookPrice(c));
}
function valueSource(c) {
  if (meltPicked(c)) return "melt";
  if (itemOf(c) === "bullion") return num(c.value) != null ? "entered" : meltEach(c) != null ? "melt" : null;
  if (itemOf(c) === "roll") return num(c.value) != null ? "entered" : (meltEach(c) || 0) > (rollFace(c) || 0) ? "melt" : rollFace(c) ? "face" : null;
  if (itemOf(c) === "set") return num(c.value) != null ? "entered" : meltEach(c) != null ? "melt" : null;
  if (isJunk(c)) return "melt";
  if (num(c.value) != null) return "entered";
  if (!hasProblems(c) && bookPrice(c) != null) return "book";
  const m = meltEach(c), f = faceFloor(c);
  return m != null && !(f != null && m < f) ? "melt" : f != null ? "face" : null; // same rule as bestEach: melt under face shows as face
}
// Best available value: entered value, else melt.
// Last resort for a single coin with no value, no Red Book price and no melt: its face value (catalog coins only).
const faceEach = (c) => { const t = itemOf(c) === "coin" && TYPE_BY_ID[c.typeId]; return t && t.face ? t.face : null; };
// Same number everywhere (Home, coin page, reports). A catalog coin worth only melt never shows under its face value.
const faceFloor = (c) => (needsWeight(c) ? null : faceEach(c));
const rawBestEach = (c) => {
  const v = valueEach(c) ?? meltEach(c) ?? faceFloor(c);
  const f = faceFloor(c);
  return f != null && v != null && num(c.value) == null && v < f && valueSource(c) !== "book" ? f : v;
};
// Step 47c: melt floor. A coin he still has never counts below its melt (typed value, price list or face value).
// Nothing is saved; with no spot price there is no floor. Sold, gone and deleted coins keep their own numbers.
const meltWins = (c) => {
  if (!c || c.status === "sold" || c.status === "gone" || c.status === "deleted") return false;
  const m = meltEach(c), raw = rawBestEach(c);
  return m != null && raw != null && m > raw + 0.005;
};
const bestEach = (c) => (meltWins(c) ? meltEach(c) : rawBestEach(c));
// The words for what melt beat, on the coin page: "your value", "your value (eBay sold)", the price list's name, or "face value".
const rawValueWord = (c) => { const s = valueSource(c); return s === "book" ? "the " + bookName() + " value" : s === "face" ? "face value" : valueFromText(c.valueFrom) ? "your value from " + valueFromText(c.valueFrom) : "your value"; };
const qtyOf = (c) => Math.max(1, num(c.qty) || 1);
// Holder: saved choice, or for older coins (saved before holders existed) worked out from the album / certified fields.
const holderOf = (c) => (c.albumId ? normHolder(c.holder) : normHolder(c.holder) === "Album" ? "" : normHolder(c.holder)) || (c.albumId ? "Album" : c.gradeMode === "cert" ? "Slab" : ""); // "Album" only while the coin is in one
const holderText = (c) => { const h = holderOf(c); return h === "Other" ? (c.packaging || "").trim() || "Other" : h; };
// The name of where an item is kept (album, box or stack), for search and lists.
const keptName = (c) => [c.albumId && getAlbum(c.albumId) ? albumTitle(getAlbum(c.albumId)) : "", c.boxId && typeof getBox === "function" && getBox(c.boxId) ? getBox(c.boxId).name : "", stackOf(c)].filter(Boolean).join(" ");
const cacOf = (c) => (c.gradeMode === "cert" && (c.cac === "Green" || c.cac === "Gold") ? c.cac : "");
const cacBadge = (c) => (cacOf(c) ? `<span class="cac ${cacOf(c).toLowerCase()}" title="CAC ${cacOf(c)} sticker">CAC${cacOf(c) === "Gold" ? " Gold" : ""}</span>` : "");
// Groups: set on a coin, or worked out (Inherited from the source, otherwise My collection).
const groupOf = (c) => String(c.group || "").trim() || (isInherited(c) ? "Inherited" : "My collection");
function groupsPresent() {
  const g = [...new Set(ownedCoins().map(groupOf))];
  return g.sort((a, b) => (a === "My collection" ? -1 : b === "My collection" ? 1 : a === "Inherited" ? -1 : b === "Inherited" ? 1 : a.localeCompare(b)));
}
const hiddenGroups = () => settings().hiddenGroups || [];
// Stacks (Step 2.7): bars, rounds and other silver items, plus junk silver coins you put in one. Pure ounces = weight × purity.
const BULLION_SHAPES = ["Bar", "Round", "Coin", "Note", "Junk", "Other"];
// Step 48: bullion can be silver, gold or platinum. A gold note is always gold; junk silver is always silver.
const BULLION_METALS = ["Silver", "Gold", "Platinum"];
const bullionMetal = (c) => (c.bShape === "Note" ? "Gold" : c.bShape === "Junk" ? "Silver" : BULLION_METALS.includes(c.metal) ? c.metal : "Silver");
const shapeName = (s, metal) => (s === "Other" || s === "Shape" ? "Other " + String(metal || "Silver").toLowerCase() + " item" : s === "Junk" ? "Junk silver" : s === "Note" ? "Gold note" : s === "Coin" ? "Bullion coin" : s || "Bar");
// Gold notes (thin gold sheets sealed in plastic): the number printed on the note is thousandths of a troy ounce of gold (5 = 1/200 oz).
const GOLD_NOTE_DENOMS = ["1/4", "1/2", "1", "2", "5", "10", "25", "50", "100"];
const GOLD_NOTE_PURITY = "0.9999";
const GOLD_NOTE_STATES = ["Arizona", "Florida", "Idaho", "Nevada", "New Hampshire", "Oklahoma", "South Dakota", "Utah", "Wyoming"];
const noteUnits = (c) => { const m = String(c.nDenom || "").match(/^(\d+)\/(\d+)$/); return m ? +m[1] / +m[2] : num(c.nDenom) || 0; };
const noteOz = (c) => noteUnits(c) / 1000;
const noteFraction = (c) => (noteUnits(c) ? "1/" + Math.round(1000 / noteUnits(c)) + " oz" : "");
// Junk silver by face value: pure silver (troy oz) per $1 of face value. 90%: dime 0.07234 oz, so $1 = 0.7234 (Numismatic News). 40% Kennedy half 0.14792 oz, so $1 = 0.29584. 35% war nickel 0.05626 oz, so $1 = 1.1252 (Greysheet, dealer specs).
const JUNK_KINDS = [["90", "90% silver (dimes, quarters, halves to 1964)", 0.7234], ["40", "40% silver (Kennedy halves 1965-1970)", 0.29584], ["35", "35% silver (war nickels 1942-1945)", 1.1252]];
const junkKindOf = (c) => JUNK_KINDS.find((k) => k[0] === String(c.jKind)) || JUNK_KINDS[0];
const junkOz = (c) => { const f = num(c.jFace); return f && f > 0 ? Math.round(f * junkKindOf(c)[2] * 100000) / 100000 : 0; };
const BULLION_HOLDERS = ["Loose", "Capsule", "Tube", "Mint box", "Bag", "Other"];
// Step 30: holders that fit each bullion shape (a bar never sits in a tube or a 2x2 flip).
const BULLION_HOLDERS_BY = { Bar: ["Loose", "Assay card", "Sealed pouch", "Capsule", "Mint box", "Bag", "Other"], Round: ["Loose", "Assay card", "Sealed pouch", "Capsule", "2x2 cardboard flip", "Plastic flip", "Tube", "Mint box", "Bag", "Other"], Coin: ["Loose", "Assay card", "Sealed pouch", "Capsule", "2x2 cardboard flip", "Plastic flip", "Tube", "Mint box", "Bag", "Other"], Note: ["Loose", "Sleeve", "Other"], Junk: ["Loose", "Bag", "Tube", "Other"], Other: ["Loose", "Assay card", "Capsule", "Tube", "Mint box", "Bag", "Other"] };
const bullionHolders = (d) => BULLION_HOLDERS_BY[d.bShape === "Shape" ? "Other" : d.bShape || "Bar"] || BULLION_HOLDERS;
const bullionOz = (c) => { const w = num(c.bWeight), p = num(c.bPurity); return w && p ? Math.round(w * p * 100000) / 100000 : 0; };
const stackOf = (c) => { const s = String(c.stack || "").trim(); return itemOf(c) === "bullion" ? s || defaultStack(c.metal) : s; };
const stacksPresent = () => [...new Set(ownedCoins().map(stackOf).filter(Boolean))].sort((a, b) => a.localeCompare(b));
const stackNames = () => [...new Set(["My Silver Stack", ...allCoins().map(stackOf).filter(Boolean)])];
const defaultStack = (metal) => "My " + (metal || "Silver") + " Stack";
// A bar, round, roll or junk-silver stack coin exists (the My Stacks menu item shows only then; the page address still works).
const hasStackItem = () => ownedCoins().some((c) => itemOf(c) === "bullion" || itemOf(c) === "roll" || !!stackOf(c));
const hiddenStacks = () => settings().hiddenStacks || [];
// A stacked item counts only when its group chip AND its stack chip are on.
const isCounted = (c) => !c.biz && !hiddenGroups().includes(groupOf(c)) && !hiddenStacks().includes(stackOf(c)); // in the Home totals
const countedCoins = () => ownedCoins().filter(isCounted);
const isInherited = (c) => (c.source || "").trim().toLowerCase() === "inherited";
// Step 24 (137): a coin you are keeping for someone (a family member). Locked against selling like Inherited, but it stays in your totals.
const keepForOf = (c) => String((c && c.keepFor) || "").trim();
const isKeptFor = (c) => !!keepForOf(c);
const noSell = (c) => isInherited(c) || isKeptFor(c);
const pastKeepFor = () => [...new Set(allCoins().map(keepForOf).filter(Boolean))].sort();
// Step 24 (97): what the flip or seller says. Display only: never sets the grade or the value.
const DESCRIBED_WORDS = ["Circulated", "AU", "UNC", "BU"];
// Inheritances (made in Options): { id, from, date, earlier: [{ who, when }], valueWhen }. A coin points to one with inhId; the first is the default (settings.inhDefault).
const inheritances = () => (Array.isArray(settings().inheritances) ? settings().inheritances : []);
const inheritanceOf = (c) => (c.inhId ? inheritances().find((x) => x.id === c.inhId) || null : null);
const inhLabel = (i) => (i ? [i.from, i.date].filter(Boolean).join(", ") : "");
const inhDefaultId = () => { const l = inheritances(), d = settings().inhDefault; return l.some((x) => x.id === d) ? d : l.length ? l[0].id : ""; };
const inhValueOf = (c) => { const i = inheritanceOf(c); return num(c.inhValue) ?? (i ? num(i.valueWhen) : null); }; // value when inherited, each: the coin's own, else its inheritance's
/* ---------- Step 52i: inherited coin rules (reviews/48) ----------
   An inherited coin has no price paid of its own. A buy price, store, receipt and Purchases link it carried move into
   c.prior ("Earlier owner's purchase"): { paid, date, where, seller, payMethod, receiptNo, receiptPhotos, purchaseId,
   boughtShowId, buyTax, buyShip, buyFees, notes, moved }. prior is shown on the coin page only, never counted in cost,
   gains, tax, Purchases totals or Home totals. moved: true when it came from this coin's own buy info (unmarking offers it back). */
const PRIOR_KEYS = ["paid", "buyTax", "buyShip", "buyFees", "seller", "payMethod", "receiptNo", "receiptPhotos", "purchaseId", "boughtShowId"];
const blankVal = (v) => v == null || String(v).trim() === "" || (Array.isArray(v) && !v.length);
const priorOf = (c) => (c && c.prior && typeof c.prior === "object" ? c.prior : null);
const hasPrior = (c) => { const p = priorOf(c); return !!p && Object.keys(p).some((k) => k !== "moved" && !blankVal(p[k])); };
const hasBuyInfo = (c) => PRIOR_KEYS.some((k) => !blankVal(c[k]));
const ALSO_WORDS = { paid: "paid", buyTax: "tax", buyShip: "shipping", buyFees: "fees", seller: "seller", payMethod: "paid with", receiptNo: "receipt number", purchaseId: "another receipt", boughtShowId: "another show" };
const alsoWord = (k, v) => (k === "purchaseId" || k === "boughtShowId" ? ALSO_WORDS[k] : ALSO_WORDS[k] + " " + (["paid", "buyTax", "buyShip", "buyFees"].includes(k) && num(v) != null ? moneyOpen(num(v)) : String(v).trim()));
// Moves c's buy info into c.prior (mutates c). was = the coin before it became inherited ({source, acquired}) or null. Returns true if anything moved.
function moveBuyToPrior(c, was, moved) {
  const p = { ...(priorOf(c) || {}) }; let n = 0;
  const also = [];
  PRIOR_KEYS.forEach((k) => {
    if (!blankVal(c[k])) {
      if (blankVal(p[k])) p[k] = c[k];
      else if (Array.isArray(p[k]) && Array.isArray(c[k])) p[k] = [...p[k], ...c[k].filter((x) => !p[k].some((y) => JSON.stringify(y) === JSON.stringify(x)))]; // receipt photos: keep both
      else if (String(p[k]).trim() !== String(c[k]).trim()) also.push(alsoWord(k, c[k])); // R13-26: a second, different value is kept in the notes, not dropped
      n++;
    }
    delete c[k];
  });
  if (also.length) { const line = "Also entered: " + also.join(", ") + " (" + today() + ")"; if (!String(p.notes || "").includes(line)) p.notes = [p.notes, line].filter((x) => !blankVal(x)).join("\n"); }
  const where = was && String(was.source || "").trim();
  if (where && !/^inherited$/i.test(where)) { if (blankVal(p.where)) p.where = where; if (p.where === where) n++; } // equal = the form already showed it (52j)
  const date = was && String(was.acquired || "").trim();
  if (date) { if (blankVal(p.date)) p.date = date; if (p.date === date) n++; }
  if (!n) return false;
  if (moved) p.moved = true;
  c.prior = p; return true;
}
// Leaving Inherited: put the earlier-owner purchase back as this coin's own (R4). Mutates c.
function priorBack(c) {
  const p = priorOf(c); if (!p) return;
  PRIOR_KEYS.forEach((k) => { if (!blankVal(p[k]) && blankVal(c[k])) c[k] = p[k]; });
  if (!blankVal(p.date) && blankVal(c.acquired)) c.acquired = p.date;
  if (!blankVal(p.where) && (blankVal(c.source) || /^inherited$/i.test(String(c.source).trim()))) c.source = p.where;
  delete c.prior;
}
// Run on every coin save (app.js put): an inherited coin can never keep a price of its own (R6: Fill spots, Set all, import, restore).
let priorMovedId = ""; // the last coin whose buy info moved (the save toast says so)
function priorGuard(old, c) {
  if (!c || c.kind !== "coin" || !isInherited(c)) return;
  const fresh = !!old && old.kind === "coin" && !isInherited(old); // it is becoming inherited in this save
  if (!fresh && !hasBuyInfo(c)) return;
  const moved = !!old || stampOff; // only a brand-new coin typed as Inherited keeps moved off (the price he typed was the earlier owner's)
  if (moveBuyToPrior(c, fresh ? old : null, moved)) priorMovedId = c.id;
}
// Convert on read (DATA_VERSION 2): inherited coins saved before 52i that still carry a price or seller.
function convertPriorAll(canSave) {
  allCoins().forEach((c) => {
    if (!isInherited(c) || !hasBuyInfo(c)) return;
    const n = JSON.parse(JSON.stringify(c)); moveBuyToPrior(n, null, true);
    if (canSave) put("c_" + n.id, n, true); else store.docs.set("c_" + n.id, n);
  });
}
// Convert on read (DATA_VERSION 3, S2a, his OK 12-06): (1) a coin put in an album's variety spot (Fill spots never copied
// the spot's variety) with no variety of its own takes the spot's variety, as "+ Add coin" from a spot already does;
// "something else is in this spot" coins are left alone. (2) A 1976-S half or quarter with Silver Clad picked but saved
// as clad becomes 40% silver (a weight he typed himself is kept). Does nothing once converted. Returns how many changed.
function convertVarietyAll(canSave) {
  let n = 0;
  const save = (x) => { n++; if (canSave) put("c_" + x.id, x, true); else store.docs.set("c_" + x.id, x); };
  const silver = (x) => { if (x.variety === SILVER_CLAD && isBicentAny(x) && (x.metal !== "Silver" || num(x.oz) == null || num(x.oz) === 0)) { x.metal = "Silver"; x.oz = BICENT_OZ[x.typeId]; return true; } return false; };
  const done = new Set();
  if (typeof albumStats === "function") albums().forEach((a) => {
    let st; try { st = albumStats(a); } catch (e) { return; }
    st.slots.forEach((s) => {
      if (!s.v || !s.id || s.blank || s.set) return;
      const c = st.filled.get(slotKey(s));
      if (!c || itemOf(c) !== "coin" || c.otherInSpot || c.slotId !== s.id || String(c.variety || "").trim() || done.has(c.id)) return;
      const x = JSON.parse(JSON.stringify(c)); x.variety = s.v; delete x.spotVariety; silver(x); done.add(x.id); save(x);
    });
  });
  allCoins().forEach((c) => { if (done.has(c.id) || c.status === "deleted") return; const x = JSON.parse(JSON.stringify(c)); if (silver(x)) save(x); });
  return n;
}
// The date you inherited it (R1): typed on the coin wins, else the inheritance's date. Never copied into the coin.
const inhDateOf = (c) => String((c && c.acquired) || "").trim() || (isInherited(c) && inheritanceOf(c) ? String(inheritanceOf(c).date || "").trim() : "");
// Sort key for any typed date: a full date sorts as itself, free text by its first 4-digit year ("Spring 1974" = 1974).
const dateSortKey = (v) => { const s = String(v || "").trim(); if (/^\d{4}-\d\d/.test(s)) return s; const m = /(1[5-9]\d\d|20\d\d)/.exec(s); return m ? m[1] : ""; };
const gotDateOf = (c) => (isInherited(c) ? inhDateOf(c) : String(c.acquired || "").trim());
// What an owned coin still needs: a grade (coins only) and what you paid, or for inherited coins the date you inherited it (an inheritance with a date, or "Acquired").
function missingOf(c) {
  if (!c || c.status !== "owned") return [];
  const m = [];
  if (itemOf(c) === "coin" && !c.grade && !c.noGrade) m.push("grade");
  if (needsWeight(c) && num(c.value) == null && bookPrice(c) == null) m.push("weight");
  if (typeof zeroCoin === "function" && zeroCoin(c)) m.push("value"); // lab: a custom coin with no metal weight and no value of its own counts $0
  if (isInherited(c)) { if (!inhDateOf(c)) m.push("inherit date"); }
  else if (costOf(c) == null && !["gift", "pocket change", "coin roll hunting", "bank roll"].includes((c.source || "").trim().toLowerCase())) m.push("cost"); // free coins (Gift, Pocket change) cost $0, US or foreign alike
  return m;
}
const ZERO_NOTE = "No value yet. Add the metal and weight for a melt value, or enter a value yourself.";
const zeroNoteOf = (c) => (typeof zeroCoin === "function" && zeroCoin(c) ? `<div class="small muted" style="margin:0 0 8px">${ZERO_NOTE}</div>` : "");
// Blank mint on a US coin from a year that also had D/S mints: could be Philadelphia or just never picked. Picking "P" once clears it. Coins in an album spot are skipped (the spot sets the mint).
// Step 4c: "No mint mark" picked on purpose (mintOk) or "Can't tell" also clears it. Old coins aren't changed.
function mintOpen(c) {
  if (itemOf(c) !== "coin" || c.albumId || isProofGrade(c.grade) || !c.year) return false;
  const slots = EXACT_SLOTS[c.typeId], hit = slots && slots.find((s) => s[0] === +c.year);
  return !!hit && hit[1].split(" ").some((m) => m !== "P");
}
const checkMint = (c) => !c.mint && !c.mintOk && mintOpen(c);
// Step 49c (idea 171): which things Needs Attention asks about (Options). Only the ticks you changed are saved, in settings.needAsk.
// Year, weight and date inherited are always asked. Turning one off only stops the asking; totals notes still count the gap.
const NEED_KINDS = [["grade", "Grade", true], ["cost", "Cost", true], ["where from", "Where from", true], ["check mint", "Check mint", true], ["photo", "Photo", false], ["where kept", "Where kept", false], ["cert number", "Cert number (slabs)", false]];
function asksFor(k) {
  const row = NEED_KINDS.find((x) => x[0] === k), own = (settings().needAsk || {})[k];
  return !row ? true : typeof own === "boolean" ? own : row[2];
}
// Everything the fix-up run looks for: what totals need (missingOf) plus where from and a mint to check.
// A single coin with no year and no "Unreadable / too worn" or "Never had a date" tick. Groups (qty over 1) can hold mixed years, so they're skipped, same as when saving.
const noYear = (c) => itemOf(c) === "coin" && num(c.year) == null && !c.noDate && (num(c.qty) || 1) <= 1;
function needsOf(c) {
  if (!c || c.status !== "owned" || c.noNag) return []; // step 47: "Don't ask again" stops this coin nagging (totals still say they're estimates)
  const m = missingOf(c).filter(asksFor).filter((k) => !(k === "cost" && c.noCost)); // step 49d: "Just the cost" stops asking (the gap still counts in totals)
  if (asksFor("where from") && !String(c.source || "").trim()) m.push("where from");
  if (asksFor("check mint") && checkMint(c)) m.push("check mint");
  if (asksFor("photo") && !(c.photos || []).length) m.push("photo");
  if (asksFor("where kept") && !c.albumId && !c.boxId && !stackOf(c)) m.push("where kept");
  if (asksFor("cert number") && itemOf(c) === "coin" && c.gradeMode === "cert" && !String(c.cert || "").trim()) m.push("cert number");
  if (bicentAsk(c)) m.push("silver?"); // R13-9: clad or 40% silver
  if (noYear(c)) m.push("year"); // a single coin with no year and no "Unreadable" tick (R-note 11-20: can't tell where it goes in an album)
  return m;
}
// What Stop asking turned off for this coin (step 49d): the grade ("Just the grade") and/or the cost ("Just the cost").
const notAskedOf = (c) => [c.noGrade && !c.grade && itemOf(c) === "coin" && !isFaceSource(c) ? "grade" : "", c.noCost && costOf(c) == null && !isInherited(c) ? "cost" : ""].filter(Boolean);
// Plain wording for what a coin still needs: "Missing: grade, cost. Check the mint mark."
function needsText(c) {
  const m = needsOf(c), mint = m.includes("check mint"), ag = m.includes("silver?"), rest = m.filter((x) => x !== "check mint" && x !== "silver?");
  return [rest.length ? "Missing: " + rest.join(", ") : "", mint ? "Check the mint mark" : "", ag ? "Pick clad or 40% silver" : ""].filter(Boolean).join(". ");
}
const needInfoCoins = () => countedCoins().filter((c) => needsOf(c).length); // only coins counted in the Home total
const estimateGap = (c) => missingOf(c).some((k) => k !== "inherit date"); // a missing inherit date never changes a value, so it alone doesn't make totals an estimate
const valueGapCoins = () => countedCoins().filter(estimateGap); // the ones that make totals estimates

// Where the Home total comes from (the box that opens when you tap the big Collection value plaque).
// Same coins, same quantities and same numbers as the total itself, so the rows always add up to it.
function totalSources() {
  const by = {};
  countedCoins().forEach((c) => {
    const key = meltWins(c) ? "melt" : valueSource(c) || "none", r = by[key] || (by[key] = { n: 0, amt: 0 });
    r.n += qtyOf(c); r.amt += (bestEach(c) || 0) * qtyOf(c);
  });
  const names = { entered: "Your own values", book: bookName(), melt: "Melt value", face: "Face value", none: "No value yet" };
  return ["entered", "book", "melt", "face", "none"].filter((k) => by[k]).map((k) => ({ key: k, name: names[k], n: by[k].n, amt: by[k].amt }));
}
// Lists only the gaps that exist in these coins ("a grade, a cost or a value").
function needNote(cs) {
  const miss = new Set((cs || valueGapCoins()).flatMap((c) => missingOf(c)));
  const w = [["grade", "a grade"], ["cost", "a cost"], ["value", "a value"], ["weight", "a weight"]].filter((x) => miss.has(x[0])).map((x) => x[1]);
  return "Some coins are missing " + (w.length > 1 ? w.slice(0, -1).join(", ") + " or " + w[w.length - 1] : w[0] || "some details") + ", so totals are estimates.";
}
// A missing cost or inherit date never changes a coin's value, so they alone don't make totals "off" (the other gaps do).
const gapsAffectTotals = () => valueGapCoins().some((c) => missingOf(c).some((k) => k !== "inherit date" && k !== "cost"));
const onlyInheritDate = (cs) => cs.length > 0 && cs.every((c) => needsOf(c).every((k) => k === "inherit date" || k === "inherit"));
// The amber line under the Home totals; opens My Coins filtered to coins that need info.
function needInfoLine() {
  const n = needInfoCoins().length;
  const gradeOnly = n > 0 && needInfoCoins().every((c) => needsOf(c).every((k) => k === "grade")); // S2-HE8: wording only, the count is the same
  if (!n && valueGapCoins().length) return `<p class="small muted" id="gapNote">${needNote()}</p>`; // asking is off in Options, the gap is still real
  return n ? `<button class="need-line" data-act="needFix"><span>${gradeOnly ? `${n} coin${n > 1 ? "s have" : " has"} no grade yet (fine to leave)` : onlyInheritDate(needInfoCoins()) && !gapsAffectTotals() ? `${n} coin${n > 1 ? "s are" : " is"} missing the date inherited` : `${n} need${n > 1 ? "" : "s"} attention${gapsAffectTotals() ? ", totals may be off" : ""}`}</span><span class="need-chip">Fix them \u203A</span></button>` : "";
}
const sum = (arr, f) => arr.reduce((t, x) => t + (f(x) || 0), 0);

/* --- Status, purchase, errors and problems (Step 2.2) --- */
// Saved status: owned | sold | gone | deleted. An owned coin can also be on the way or for sale (its "stage"),
// so everything that counts owned coins (totals, albums, reports) keeps working. Older coins have no stage: In collection.
const STATUS_TEXT = { owned: "In collection", coming: "On the way", forsale: "For sale", sold: "Sold", gone: "Gone" };
const stageOf = (c) => (c.status !== "owned" ? "" : c.stage === "coming" ? "coming" : c.stage === "forsale" && !noSell(c) ? "forsale" : "");
const statusKey = (c) => (c.status === "owned" ? stageOf(c) || "owned" : c.status);
const goneCoins = () => allCoins().filter((c) => c.status === "gone");
const listOf = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x) : []);
const hasProblems = (c) => listOf(c.problems).length > 0;
// Tax, shipping and fees are for the whole entry (not each coin).
const BUY_EXTRAS = ["buyTax", "buyShip", "buyFees"];
// Total cost: paid each × quantity, plus tax, shipping and fees. Unknown until a price paid is entered.
function costOf(c) {
  const p = num(c.paid);
  return p == null ? null : Math.round((p * qtyOf(c) + sum(BUY_EXTRAS, (k) => num(c[k]))) * 100) / 100;
}
// Splitting an entry (selling part of it): share tax, shipping and fees by quantity so nothing is counted twice.
function splitExtras(c, n) {
  const q = qtyOf(c), keep = {}, part = {};
  BUY_EXTRAS.forEach((k) => {
    const v = num(c[k]);
    if (v == null) return;
    const p = Math.round((v * n / q) * 100) / 100;
    part[k] = String(p); keep[k] = String(Math.round((v - p) * 100) / 100);
  });
  return { keep, part };
}
const joinExtras = (a, b) => Object.fromEntries(BUY_EXTRAS.filter((k) => num(a[k]) != null || num(b[k]) != null).map((k) => [k, String(Math.round(((num(a[k]) || 0) + (num(b[k]) || 0)) * 100) / 100)]));
// Known die varieties for this coin's type, date, mint (and design, e.g. the state on a 50 States quarter).
function knownVarieties(c) {
  const y = num(c.year);
  return (KNOWN_VARIETIES[c.typeId] || []).filter(([yy, m, , des]) => yy === y && (m == null || normMint(m) === normMint(c.mint)) && (!des || des === c.variety)).map((e) => e[2]);
}
// Every photo a record points to: coin photos and receipt photos.
const photoRefsOf = (d) => [...((d && d.photos) || []), ...((d && d.receiptPhotos) || []), ...((d && d.prior && d.prior.receiptPhotos) || [])]; // 52i: an earlier owner's receipt too
// Package tracking. The carrier is picked, or worked out from how the number looks.
const CARRIERS = ["USPS", "UPS", "FedEx", "DHL"];
function carrierOf(c) {
  if (CARRIERS.includes(c.trackCarrier)) return c.trackCarrier;
  const n = String(c.trackNo || "").replace(/\s/g, "").toUpperCase();
  if (/^1Z[0-9A-Z]{16}$/.test(n)) return "UPS";
  if (/^(9\d{19,21}|[A-Z]{2}\d{9}US)$/.test(n)) return "USPS";
  if (/^(\d{12}|\d{15})$/.test(n)) return "FedEx";
  return "";
}
function trackUrl(c) {
  const n = String(c.trackNo || "").replace(/\s/g, "");
  if (!n) return "";
  const e = encodeURIComponent(n);
  return { USPS: "https://tools.usps.com/go/TrackConfirmAction?tLabels=" + e, UPS: "https://www.ups.com/track?tracknum=" + e,
    FedEx: "https://www.fedex.com/fedextrack/?trknbr=" + e, DHL: "https://www.dhl.com/us-en/home/tracking/tracking-express.html?submit=1&tracking-id=" + e }[carrierOf(c)]
    || "https://www.google.com/search?q=" + encodeURIComponent("track package " + n); // unknown carrier: a search finds it
}
const pastSellers = () => [...new Set(allCoins().map((c) => (c.seller || "").trim()).filter(Boolean))].sort();

// Step 47 (ideas 40, 131): copper color and cameo, shown right after the grade ("MS-65 RD", "PR-69 DCAM").
// Optional fields: a coin without them simply shows nothing, so older coins need no conversion.
const COPPER_COLOR_TYPES = ["half-cent", "large-cent", "two-cent", "indian-cent", "lincoln-wheat", "lincoln-memorial-copper", "lincoln-memorial-zinc", "lincoln-bicentennial", "lincoln-shield"];
const COPPER_COLORS = [["RD", "Red"], ["RB", "Red-Brown"], ["BN", "Brown"]];
const hasCopperColor = (c) => itemOf(c) === "coin" && COPPER_COLOR_TYPES.includes(c.typeId) && c.metal !== "Steel"; // 1943 steel cents have no copper color
// Two cameo levels on proofs. NGC calls the top one Ultra Cameo, others Deep Cameo: same thing, different name.
const cameoWord = (c) => !c.cameo || !isProofGrade(c.grade) ? "" : c.cameo === "deep" ? (c.gradeMode === "cert" && c.service === "NGC" ? "UCAM" : "DCAM") : "CAM";
const gradeTags = (c) => [hasCopperColor(c) && c.cuColor ? c.cuColor : "", cameoWord(c)].filter(Boolean).join(" ");
function gradeText(c) {
  if (itemOf(c) === "bullion" && c.bShape === "Junk") return "Junk silver " + junkKindOf(c)[0] + "%" + (num(c.jFace) ? " · " + "$" + num(c.jFace) + " face" : "");
  if (itemOf(c) === "bullion" && c.bShape === "Note") return ["Gold note", noteFraction(c), c.nState, c.year].filter(Boolean).join(" · ");
  if (itemOf(c) === "bullion") return [shapeName(c.bShape, c.metal), barWeightText(c), num(c.bPurity) ? String(num(c.bPurity)).replace(/^0/, "") : ""].filter(Boolean).join(" · ");
  if (itemOf(c) === "set") return holderText(c) || "Set";
  if (itemOf(c) === "roll") return ["Roll of " + rollCountOf(c), c.rollCond, c.bankWrap ? "bank wrap" : ""].filter(Boolean).join(" · ");
  const g0 = c.grade === "Other" ? c.customGrade || "Other" : gradeWord(c.grade) || (c.noGrade ? noGradeWord(c) : ""), tags = c.grade ? gradeTags(c) : "";
  const g = g0 && c.gradeMode !== "cert" && tags ? g0 + " " + tags : g0;
  const extra = (c.sms && !isProofGrade(c.grade) && hasSms(c) ? " SMS" : "") + (c.fbl && !isProofGrade(c.grade) && bookFactRows(c.typeId, "fbl") ? " " + fbTag(c.typeId) : "")
    + (nifcOf(c) ? " · NIFC" : "") + (c.ogp ? " · OGP" : "") + (c.toned ? " · Toned" : "") + (hasProblems(c) ? " Details" : "") + (c.variety ? " · " + c.variety : "") + (c.knownVar ? " · " + c.knownVar : "");
  if (c.gradeMode === "cert") return [c.service === "Other" ? c.customService || "Other" : c.service, (g && c.plus && c.grade !== "Other" ? g + "+" : g) + (g && tags ? " " + tags : "")].filter(Boolean).join(" ") + extra;
  return (g ? (c.noGrade && !c.grade ? g : "Raw " + g) : "Raw") + extra;
}
function autoLabel(c) {
  const date = dateText(c);
  if (itemOf(c) === "bullion" && c.bShape === "Note") return [c.year, c.nState, c.nDenom, "Gold note"].filter(Boolean).join(" ");
  if (itemOf(c) === "bullion" && c.bShape === "Coin") return [c.year, barWeightText(c), (c.bMaker || "").trim(), c.metal || "Silver", "coin"].filter(Boolean).join(" ");
  if (itemOf(c) === "bullion") return [barWeightText(c), (c.bMaker || "").trim(), ...(c.bShape === "Other" || c.bShape === "Shape" ? [(c.metal || "Silver") + " item"] : [c.metal || "Silver", c.bShape === "Coin" ? "coin" : c.bShape || "Bar"])].filter(Boolean).join(" ");
  if (itemOf(c) === "set") return [c.year, c.typeName].filter(Boolean).join(" ");
  if (itemOf(c) === "roll") return [date, (TYPE_BY_ID[c.typeId] || {}).name || c.typeName, "roll (" + rollCountOf(c) + ")"].filter(Boolean).join(" ");
  return [date, c.typeName, c.denom].filter(Boolean).join(" ");
}
// plainLabelOf is the name as saved (spreadsheet export, eBay search, sorting). labelOf is what the screen shows.
const plainLabelOf = (c) => c.label || autoLabel(c) || "Unnamed coin";
const datedName = (c, name) => (itemOf(c) === "coin" || itemOf(c) === "roll" ? dualName(c.typeId, c.year, name) : name);
// S2-C8: a 1909 VDB says VDB in the shown name and the eBay search (display only; the saved label is unchanged).
const withVdb = (c, name) => (itemOf(c) === "coin" && /\bvdb\b/i.test((c.variety || "") + " " + (c.knownVar || "")) && !/\bvdb\b/i.test(name) ? String(name).replace(/^(\S+)(\s|$)/, "$1 VDB$2") : name);
// 12-18: a 50 States quarter shows its state in the name ("1999-D Delaware 50 States Quarter 25C"); display only, the saved label is unchanged.
const withState = (c, name) => (c.typeId === "state-quarter" && c.variety && !String(name).toLowerCase().includes(String(c.variety).toLowerCase()) ? String(name).replace(/^(\S+)(\s|$)/, "$1 " + c.variety + "$2") : name);
const labelOf = (c) => (c.labelEdited ? plainLabelOf(c) : withState(c, withVdb(c, datedName(c, plainLabelOf(c)))));
const familyOf = (c) => c.family || c.typeName || "Other";
const famLabel = (f) => FAMILY_LABELS[f] || f; // words only; filters keep the saved key
// A U.S. bullion coin kept in My Coins (not put in a stack), not Business stock: My Stacks adds its ounces apart.
const isUsBullionCoin = (c) => itemOf(c) === "coin" && BULLION_COIN_TYPES.includes(c.typeId) && !stackOf(c) && !c.biz;

function ebayUrl(c) {
  let q;
  if (c.gradeMode === "cert") {
    const date = dateText(c);
    q = withVdb(c, [date, c.typeName, gradeText(c)].filter(Boolean).join(" "));
  } else {
    q = withVdb(c, plainLabelOf(c)) + (c.fbl && !isProofGrade(c.grade) ? " " + fbTag(c.typeId) : "") + (isProofGrade(c.grade) ? " proof" : "");
  }
  q = q.replace(" (mint?)", "");
  return "https://www.ebay.com/sch/i.html?_nkw=" + encodeURIComponent(q) + "&LH_Sold=1&LH_Complete=1";
}

// Link to the grading service's own cert lookup (PCGS and NGC). NGC also needs the number part of the grade.
function certUrl(c) {
  const cert = String(c.cert || "").replace(/\s/g, "");
  if (c.gradeMode !== "cert" || !cert) return "";
  if (c.service === "PCGS") return "https://www.pcgs.com/cert/" + encodeURIComponent(cert);
  if (c.service === "NGC") {
    const g = (String(c.grade === "Other" ? c.customGrade : c.grade).match(/\d+/) || [""])[0];
    return "https://www.ngccoin.com/certlookup/" + encodeURIComponent(cert) + "/" + (g ? g + "/" : "");
  }
  return "";
}
function thumbHtml(c) {
  const p = (c.photos || [])[0];
  if (p) return `<img class="thumb" src="${esc(photoSrc(p))}" alt="" loading="lazy">`;
  return `<span class="thumb" aria-hidden="true">${esc((c.typeName || c.label || "?").trim().charAt(0).toUpperCase())}</span>`;
}
const photoSrc = (p) => (p.lid ? (typeof localPhotoUrls !== "undefined" && localPhotoUrls.get(p.lid)) || "" : p.id ? "/_blob/" + p.id : p.url || "");

