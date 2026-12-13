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

// The Numista types whose issue lists the report needs (every type a date may be, up to 3).
export function neededTypes(st) {
  const need = new Set();
  for (const [sid, cat] of Object.entries(CATALOG_DATES)) {
    const list = listFor(st, sid);
    if (!Array.isArray(list)) continue;
    const years = new Set(cat.dates.map((d) => split(d).year));
    for (const y of years) { const ts = N.numistaTypesFor({ typeId: sid, year: y }, list); if (ts.length <= 3) ts.forEach((t) => need.add(t.id)); }
    for (const d of cat.dates) { // types set aside by the name steps, for dates the narrowed types have no issue for
      const coin = { typeId: sid, ...split(d) };
      const r = N.candidates(coin, N.numistaTypesFor(coin, list), byId(st), N.widerTypesFor(coin, list));
      if (r.extra) r.extra.forEach((t) => need.add(t.id));
    }
  }
  return [...need];
}
// Series with catalog years no stored type covers: the audit searches those once more by denomination + years.
export function uncoveredYears(st, sid) {
  const list = listFor(st, sid);
  if (!Array.isArray(list)) return [];
  return [...new Set(CATALOG_DATES[sid].dates.map((d) => split(d).year))].filter((y) => !N.numistaTypesFor({ typeId: sid, year: y }, list).length);
}

const short = (s, n = 40) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
export const byId = (st) => new Proxy({}, { get: (_, id) => (st.issues[id] ? unpack(st.issues[id]) : undefined) });
export function auditReport(st, { full = false } = {}) {
  const out = [], totals = { ok: 0, lowest: 0, split: 0, none: 0, notype: 0, types: 0, pending: 0 };
  const issues = byId(st);
  for (const [sid, cat] of Object.entries(CATALOG_DATES)) {
    const list = listFor(st, sid);
    if (!Array.isArray(list)) { out.push(`## ${sid}: not searched yet`); continue; }
    const c = { ok: 0, lowest: [], split: [], none: [], notype: [], types: [], notes: [], pending: 0 }, used = new Set();
    for (const d of cat.dates) {
      const coin = { typeId: sid, ...split(d) };
      const types = N.numistaTypesFor(coin, list);
      types.forEach((t) => used.add(t.id));
      const r = N.candidates(coin, types, issues, N.widerTypesFor(coin, list));
      (r.extra || []).forEach((t) => used.add(t.id));
      if (r.why === "notype") c.notype.push(d);
      else if (r.why === "types") c.types.push(`${d}: ${r.types.map((h) => `${h.id} ${short(h.title || "", 34)}`).join(" | ")}`);
      else if (r.why === "pending") c.pending++;
      else if (r.why === "noissue") c.none.push(d);
      else if (r.why === "split") c.split.push(`${d}: ${r.notes.map((x) => short(x)).join(" | ")}`);
      else if (r.note) c.lowest.push(`${d}${types.length > 1 ? " [" + types.length + " types]" : ""}: ${r.kinds.map((x) => short(x, 30)).join(" | ")}`);
      else c.ok++;
    }
    const vars = cat.vars.map((k) => {
      const [d, v] = k.split("|"); const coin = { typeId: sid, ...split(d), variety: v };
      const r = N.candidates(coin, N.numistaTypesFor(coin, list), issues, N.widerTypesFor(coin, list));
      if (r.why === "pending" || r.why === "notype" || r.why === "types") return null;
      return `${k} -> ${r.cands ? (r.note ? r.note : "issue: " + short(String(r.cands[0].issue.comment || "(no note)"))) : "no value"}`;
    }).filter(Boolean);
    totals.ok += c.ok; totals.lowest += c.lowest.length; totals.split += c.split.length; totals.none += c.none.length; totals.notype += c.notype.length; totals.types += c.types.length; totals.pending += c.pending;
    out.push(`## ${sid} [${cat.exact ? "exact dates" : "every year x mint, some never struck"}] N# ${[...used].join(",") || "-"}: ${cat.dates.length} dates, ok ${c.ok}${c.lowest.length ? ", LOWEST " + c.lowest.length : ""}${c.split.length ? ", SPLIT " + c.split.length : ""}${c.none.length ? ", NONE " + c.none.length : ""}${c.notype.length ? ", NOTYPE " + c.notype.length : ""}${c.types.length ? ", 4+TYPES " + c.types.length : ""}${c.pending ? ", pending " + c.pending : ""}`);
    if (full) out.push(...list.filter((t) => [...used].includes(t.id)).map((t) => `  TYPE ${t.id} ${t.from}-${t.to} ${t.title}`));
    const cap = (arr, n, tag) => [...arr.slice(0, n).map((x) => `  ${tag} ${x}`), ...(arr.length > n ? [`  (+${arr.length - n} more ${tag})`] : [])];
    out.push(...cap(c.types, 6, "4+TYPES"));
    if (c.notype.length) out.push("  NOTYPE " + c.notype.slice(0, 30).join(" ") + (c.notype.length > 30 ? ` (+${c.notype.length - 30})` : ""));
    out.push(...cap(c.split, 15, "SPLIT"));
    if (c.none.length) out.push("  NONE " + (cat.exact ? c.none : c.none.slice(0, 12)).join(" ") + (!cat.exact && c.none.length > 12 ? ` (+${c.none.length - 12})` : ""));
    out.push(...cap(c.lowest, full ? 40 : 12, "LOWEST"));
    if (vars.length) out.push(...vars.map((x) => "  VAR " + x));
  }
  return `Rules: plain issue (or Numista's "All kinds") first; otherwise the LOWEST of up to 4 kinds or 3 types (James 12-13); proofs, burnished and satin never used; marked varieties only by an issue naming them.
FB/FBL/Full Bands, SMS, Red/Red-Brown: Numista doesn't split them, so the plain price is shown with a note (usually lower).
NUMISTA AUDIT · ok ${totals.ok} · lowest-of ${totals.lowest} · split ${totals.split} · none ${totals.none} · no type ${totals.notype} · 4+ types ${totals.types}${totals.pending ? " · pending " + totals.pending : ""}\n` + out.join("\n");
}
