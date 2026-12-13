/* Numista audit (12-13, James: "check every coin type against how Numista divides it, without me testing each").
   Step 1 (handle.js /api/numista-audit?go=1): one search per series + one issue list per Numista type, kept 7 days
   (catalog details only, never prices; Numista terms allow caching catalog data). Step 2 (here, no lookups): run every
   date and variety the app knows through the same matching rules as Check value and write a plain-text report. */
import { NUMISTA_SERIES } from "./numista-series.js";
import { CATALOG_DATES } from "./catalog-dates.js";
import * as N from "./sources/numista.js";

const split = (d) => { const [y, m] = String(d).split("-"); return { year: Number(y), mint: m || "" }; };
const listFor = (st, sid) => (Array.isArray(NUMISTA_SERIES[sid].numista) ? NUMISTA_SERIES[sid].numista : st.types[sid]);
export const unpack = (rows) => (rows || []).map(([y, m, c, p]) => ({ gregorian_year: y, mint_letter: m, comment: c, ...(p ? { is_proof: true } : {}) }));
export const pack = (body) => ((Array.isArray(body) ? body : (body && (body.issues || body.items)) || []))
  .map((i) => [Number(i.gregorian_year ?? i.year), String(i.mint_letter || ""), String(i.comment || "").slice(0, 70), i.is_proof ? 1 : 0]);

// The Numista types whose issue lists the report needs (one per date that has exactly one type).
export function neededTypes(st) {
  const need = new Set();
  for (const [sid, cat] of Object.entries(CATALOG_DATES)) {
    const list = listFor(st, sid);
    if (!Array.isArray(list)) continue;
    const years = new Set(cat.dates.map((d) => split(d).year));
    for (const y of years) { const id = N.numistaTypeFor({ typeId: sid, year: y }, list); if (id) need.add(id); }
  }
  return [...need];
}

const short = (s, n = 40) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
export function auditReport(st) {
  const out = [], totals = { ok: 0, lower: 0, split: 0, none: 0, notype: 0, types: 0, pending: 0 };
  for (const [sid, cat] of Object.entries(CATALOG_DATES)) {
    const list = listFor(st, sid);
    if (!Array.isArray(list)) { out.push(`## ${sid}: not searched yet`); continue; }
    const c = { ok: 0, lower: 0, split: [], none: [], notype: [], types: [], notes: [], pending: 0 }, used = new Set();
    for (const d of cat.dates) {
      const coin = { typeId: sid, ...split(d) };
      const id = N.numistaTypeFor(coin, list);
      if (!id) {
        const hits = N.narrowTypes(N.covering(list, coin.year), NUMISTA_SERIES[sid].search, NUMISTA_SERIES[sid].face);
        if (hits.length) c.types.push(`${d}: ${hits.map((h) => `${h.id} ${short(h.title || "", 30)}`).join(" | ")}`); else c.notype.push(d);
        continue;
      }
      used.add(id);
      if (!st.issues[id]) { c.pending++; continue; }
      const iss = unpack(st.issues[id]);
      const pick = N.pickIssues(iss, coin);
      const dated = iss.filter((i) => N.sameDate(i, coin));
      const notPlain = [...new Set(dated.filter((i) => !N.isProofIssue(i) && !N.isPlain(i)).map((i) => i.comment))];
      if (pick) { pick.note ? c.lower++ : c.ok++; if (notPlain.length) c.notes.push(`${d}: ${notPlain.map((x) => short(x)).join(" | ")}`); continue; }
      const circ = dated.filter((i) => !N.isProofIssue(i));
      if (!circ.length) c.none.push(d + (dated.length ? " (proof only)" : ""));
      else c.split.push(`${d}: ${circ.map((i) => short(i.comment || "(no note)")).join(" | ")}`);
    }
    const vars = cat.vars.map((k) => {
      const [d, v] = k.split("|"); const coin = { typeId: sid, ...split(d), variety: v };
      const id = N.numistaTypeFor(coin, list); if (!id || !st.issues[id]) return null;
      const pick = N.pickIssues(unpack(st.issues[id]), coin);
      return `${k} -> ${pick ? (pick.note ? "lower of 2" : "issue: " + short(pick.list[0].comment || "(no note)")) : "no value"}`;
    }).filter(Boolean);
    totals.ok += c.ok; totals.lower += c.lower; totals.split += c.split.length; totals.none += c.none.length; totals.notype += c.notype.length; totals.types += c.types.length; totals.pending += c.pending;
    out.push(`## ${sid} [${cat.exact ? "exact dates" : "every year x mint, some never struck"}] N# ${[...used].join(",") || "-"}: ${cat.dates.length} dates, ok ${c.ok}${c.lower ? ", lower-of " + c.lower : ""}${c.split.length ? ", SPLIT " + c.split.length : ""}${c.none.length ? ", NONE " + c.none.length : ""}${c.notype.length ? ", NOTYPE " + c.notype.length : ""}${c.types.length ? ", 2+TYPES " + c.types.length : ""}${c.pending ? ", pending " + c.pending : ""}`);
    if (c.types.length) out.push(...c.types.slice(0, 8).map((x) => "  2+TYPES " + x), ...(c.types.length > 8 ? [`  (+${c.types.length - 8} more)`] : []));
    if (c.notype.length) out.push("  NOTYPE " + c.notype.slice(0, 30).join(" ") + (c.notype.length > 30 ? ` (+${c.notype.length - 30})` : ""));
    if (c.split.length) out.push(...c.split.slice(0, 25).map((x) => "  SPLIT " + x), ...(c.split.length > 25 ? [`  (+${c.split.length - 25} more)`] : []));
    if (c.none.length) out.push("  NONE " + (cat.exact ? c.none : c.none.slice(0, 15)).join(" ") + (!cat.exact && c.none.length > 15 ? ` (+${c.none.length - 15})` : ""));
    if (c.notes.length) out.push(...c.notes.slice(0, 25).map((x) => "  NOTES " + x), ...(c.notes.length > 25 ? [`  (+${c.notes.length - 25} more)`] : []));
    if (vars.length) out.push(...vars.map((x) => "  VAR " + x));
  }
  return `Rules: plain issue only; 2+ types or 2+ plain issues = no value; proofs never used; varieties only by rule (1878 7TF = lower of 2 reverses).\nFB/FBL/Full Bands, SMS, Red/Red-Brown: Numista doesn't split them, so the plain price is shown with a note (usually lower).\nNUMISTA AUDIT · ok ${totals.ok} · lower-of ${totals.lower} · split ${totals.split} · none ${totals.none} · no type ${totals.notype} · 2+ types ${totals.types}${totals.pending ? " · pending " + totals.pending : ""}\n` + out.join("\n");
}
