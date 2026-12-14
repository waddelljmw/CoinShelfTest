/* Values lab server: the parts that don't depend on any price source (VL plan, "Behind the scenes").
   Plain JavaScript module, no build step. Runs on Cloudflare (Worker or Pages Function) and in node tests. */

// ---------- grades ----------
// The app stores exact grades ("VF-30", "MS-64", "PR-65"; see catalog/data.js GRADES).
export function parseGrade(g) {
  const m = /^(PO|FR|AG|G|VG|F|VF|XF|AU|MS|PR)-(\d{1,2})$/.exec(String(g || "").trim());
  if (!m) return null;
  const n = Number(m[2]);
  if (n < 1 || n > 70) return null;
  return { prefix: m[1], n, proof: m[1] === "PR" };
}

// Numista prices by band. The app reads the band only to pick Numista's price; the coin keeps its exact grade.
// Grades below G-4 (PO, FR, AG) and proofs have no Numista band: no value, never a guess.
const BANDS = [["g", "G", 4, 6], ["vg", "VG", 8, 10], ["f", "F", 12, 15], ["vf", "VF", 20, 35], ["xf", "XF", 40, 45], ["au", "AU", 50, 58], ["unc", "UNC", 60, 70]];
export function numistaBand(grade) {
  const p = parseGrade(grade);
  if (!p || p.proof) return null;
  const b = BANDS.find(([, , lo, hi]) => p.n >= lo && p.n <= hi);
  return b ? { key: b[0], word: b[1] } : null;
}

// "MS-64" and PCGS's "MS64" / "MS64+" compare equal apart from the plus.
export const gradeKey = (g) => String(g || "").toUpperCase().replace(/[^A-Z0-9+]/g, "");

// ---------- free checks before any call ----------
// PCGS cert numbers are digits only. We don't assume a length beyond a sane range.
// PCGS coin numbers are digits; CAC labels write "84273.69" (number.grade), so only the part before a dot counts.
export const pcgsNoLooksRight = (n) => /^\d{1,7}$/.test(String(n || "").trim());
// "AU-50" -> {n: 50, plus: false}; "MS-64+" -> {n: 64, plus: true}; no number -> null.
export const gradeNumber = (g) => { const m = String(g || "").match(/(\d{1,2})(\+?)/); const n = m ? +m[1] : 0; return n >= 1 && n <= 70 ? { n, plus: !!m[2] } : null; };
export const certLooksRight = (c) => /^\d{5,12}$/.test(String(c || "").trim());

// ---------- copper color (James 12-11) ----------
// Saved color wins. Otherwise Red only for proof cents (and set cents) from 1968 on; Brown for everything else,
// the lowest price, so it never overshoots. The app shows it as "Color: Brown (default)".
const COPPER_TYPES = new Set(["half-cent", "large-cent", "two-cent", "indian-cent", "flying-eagle-cent", "lincoln-wheat", "lincoln-memorial-copper", "lincoln-memorial-zinc", "lincoln-bicentennial", "lincoln-shield"]);
export function copperColor(coin) {
  if (!coin || !COPPER_TYPES.has(coin.typeId)) return null;
  if (["RD", "RB", "BN"].includes(coin.color)) return { color: coin.color, isDefault: false };
  const fromSet = !!coin.inSet;
  const proof = !!(parseGrade(coin.grade) || {}).proof;
  const red = (proof || fromSet) && Number(coin.year) >= 1968;
  return { color: red ? "RD" : "BN", isDefault: true };
}

// ---------- plain messages (VL plan, "When a lookup fails") ----------
export const MSG = {
  offline: "You're offline. Check again when connected.", // shown by the app itself; the server never sees this case
  unreachable: (src) => `${src} couldn't be reached.`,
  nomatch: "No exact match. Enter your own value or open the site.",
  pcgsNotFound: "PCGS couldn't find this coin. Check the PCGS number on the coin's details (on the slab label, or from PCGS CoinFacts).",
  limit: "Daily lookup limit reached. Try again tomorrow.",
  limitMonth: "Monthly lookup limit reached. Try again next month.",
  rawPcgs: "PCGS values are available for slabbed coins for now.",
  otherSlab: "PCGS values are available for PCGS slabbed coins for now.",
  badGrade: "Pick a grade first.",
  badCert: "That cert number doesn't look right. Check it on the slab label.",
  noPrice: "PCGS has no price for this grade.",
  needPcgsNo: "Skipped: no PCGS number on this coin, so no lookup was used.",
  badPcgsNo: "That PCGS number doesn't look right. It's digits only, like 84273.",
  pcgsNoNotFound: "PCGS doesn't know that number. Check it on PCGS's Number Lookup.",
  proofNumista: "Numista doesn't list proof prices here.",
};

// ---------- counter ----------
// Real limits: Numista 2,000 requests a month (free plan), PCGS 100 calls a day (PCGS API docs, checked by James 12-14).
// We stop a little before them. Every request that reached the source counts (even "not found"),
// because the source counts it too; a request that never got there doesn't.
export const LIMITS = {
  numista: { limit: 2000, stopAt: 1990, period: "month" },
  pcgs: { limit: 100, stopAt: 95, period: "day" },
};
export const periodOf = (src, now) => {
  const iso = new Date(now).toISOString();
  return LIMITS[src].period === "month" ? iso.slice(0, 7) : iso.slice(0, 10); // UTC
};
export async function used(kv, src, now) {
  return Number((await kv.get(`count:${src}:${periodOf(src, now)}`)) || 0);
}
// True when `need` more requests still fit under the stop line.
export async function room(kv, src, now, need) {
  return (await used(kv, src, now)) + need <= LIMITS[src].stopAt;
}
export async function count(kv, src, now, n = 1) {
  if (!n) return;
  const key = `count:${src}:${periodOf(src, now)}`;
  const v = Number((await kv.get(key)) || 0) + n;
  // Keep the count a little past its period, then let it expire. (One user: a plain read-then-write is fine.)
  await kv.put(key, String(v), { expirationTtl: LIMITS[src].period === "month" ? 40 * 86400 : 2 * 86400 });
}
export async function counts(kv, now) {
  const out = {};
  for (const src of Object.keys(LIMITS)) out[src] = { used: await used(kv, src, now), limit: LIMITS[src].limit, period: periodOf(src, now) };
  return out;
}

// ---------- PCGS reuse (James 12-11: 7 days in the lab, date shown; Check again fetches fresh) ----------
// Numista answers are never kept: its terms forbid storing prices (8.1) and caching to save requests (11).
export const PCGS_KEEP_DAYS = 7;
export async function pcgsCached(kv, key, now) {
  const raw = await kv.get(`pcgs:${key}`);
  if (!raw) return null;
  const hit = JSON.parse(raw);
  return now - hit.fetchedAt < PCGS_KEEP_DAYS * 86400000 ? hit : null;
}
export async function pcgsKeep(kv, key, result) {
  await kv.put(`pcgs:${key}`, JSON.stringify(result), { expirationTtl: PCGS_KEEP_DAYS * 86400 });
}

// A KV stand-in for tests and local runs (same get/put shape as Cloudflare KV).
export function memoryKV() {
  const m = new Map();
  const ttl = new Map();
  return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v, o) => { m.set(k, v); if (o && o.expirationTtl) ttl.set(k, o.expirationTtl); else ttl.delete(k); },
    delete: async (k) => { m.delete(k); ttl.delete(k); },
    list: async ({ prefix = "" } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
    _map: m, _ttl: ttl };
}
