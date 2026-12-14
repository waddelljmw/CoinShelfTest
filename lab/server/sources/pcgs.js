/* PCGS plug-in (live). Owner only: PCGS's API terms allow his own research and sales, not other users.
   PCGS slabs by cert number; any other coin (NGC, CAC, raw) by the PCGS number he types once + the coin's grade (12-13).
   API: https://api.pcgs.com/publicapi (swagger checked 12-12): GET coindetail/GetCoinFactsByCertNo/{certNo},
   header "Authorization: bearer <token>". Reply fields used: PCGSNo, CertNo, Name, Year, MintMark, Grade,
   Designation, PriceGuideValue, CoinFactsLink, IsValidRequest, ServerMessage. */
import { MSG, certLooksRight, gradeKey, pcgsNoLooksRight, gradeNumber } from "../core.js";

const BASE = "https://api.pcgs.com/publicapi/coindetail/";

// Which way to ask PCGS: a PCGS slab by its cert, otherwise the coin's PCGS number + its grade (12-13: covers NGC,
// CAC and raw coins once he types the PCGS number once).
const byCert = (coin) => coin.gradeMode === "cert" && String(coin.service || "") === "PCGS" && !!coin.cert;
const byNumber = (coin) => !byCert(coin) && !!String(coin.pcgsNo || "").trim();

// Free checks, no call. Returns a finished answer, or null to go ahead.
export function precheck(coin, env) {
  const service = String(coin.service || "");
  if (byCert(coin)) return certLooksRight(coin.cert) ? null : { status: "notfound", msg: MSG.badCert, edit: "cert" };
  if (byNumber(coin)) {
    if (!pcgsNoLooksRight(coin.pcgsNo)) return { status: "notfound", msg: MSG.badPcgsNo, edit: "pcgsNo" };
    if (!gradeNumber(coin.grade)) return { status: "skip", msg: MSG.badGrade };
    return null;
  }
  if (service === "NGC" && env.NGC_BARCODE_OK === "yes" && coin.barcode) return null; // after the NGC test passes
  return { status: "skip", msg: MSG.needPcgsNo, edit: "pcgsNo" };
}

export const cacheKey = (coin) => (byCert(coin) ? "cert:" + String(coin.cert).trim()
  : byNumber(coin) ? "no:" + String(coin.pcgsNo).trim() + ":" + gradeNumber(coin.grade).n + (gradeNumber(coin.grade).plus ? "+" : "")
  : "ngc:" + coin.barcode);
export const needs = 1; // requests per check

// Turn PCGS's reply into our answer. Shared with the sample plug-in and the tests.
export function readReply(d, coin, now) {
  const edit = byCert(coin) ? "cert" : "pcgsNo";
  if (!d || d.IsValidRequest === false || !d.PCGSNo) return { status: "notfound", msg: byCert(coin) ? MSG.pcgsNotFound : MSG.pcgsNoNotFound, edit };
  const value = Number(d.PriceGuideValue);
  const grade = String(d.Grade || "");
  const base = {
    grade, designation: d.Designation || "", name: d.Name || "", pcgsNo: String(d.PCGSNo), cert: String(d.CertNo || coin.cert || ""),
    year: d.Year || null, mint: d.MintMark || "",
    link: d.CoinFactsLink || (coin.cert ? "https://www.pcgs.com/cert/" + encodeURIComponent(coin.cert) : "https://www.pcgs.com/coinfacts"),
    // The slab's grade is the one priced. If the coin in the app says another grade, the app points it out.
    byNumber: byNumber(coin),
    gradeDiffers: byCert(coin) && !!(coin.grade && grade && gradeKey(coin.grade).replace("+", "") !== gradeKey(grade).replace("+", "")),
    ngc: coin.service === "NGC",
    fetchedAt: now,
  };
  if (!(value > 0)) return { status: "nomatch", msg: MSG.noPrice, ...base };
  return { status: "ok", value, label: `${grade}${base.designation ? " " + base.designation : ""} · PCGS`, ...base };
}

export async function lookup(coin, { env, fetch, now }) {
  const g = gradeNumber(coin.grade);
  const url = byNumber(coin)
    ? `${BASE}GetCoinFactsByGrade?PCGSNo=${encodeURIComponent(String(coin.pcgsNo).trim())}&GradeNo=${g.n}&PlusGrade=${g.plus}`
    : coin.service === "NGC"
    ? `${BASE}GetCoinFactsByBarcode?barcode=${encodeURIComponent(coin.barcode)}&gradingService=NGC`
    : `${BASE}GetCoinFactsByCertNo/${encodeURIComponent(String(coin.cert).trim())}?retrieveAllData=true`;
  let res;
  try { res = await fetch(url, { headers: { Authorization: "bearer " + env.PCGS_TOKEN, Accept: "application/json" } }); }
  catch { return { status: "unreachable", msg: MSG.unreachable("PCGS"), requests: 0 }; }
  if (res.status === 404) return { ...readReply(null, coin, now), requests: 1 };
  if (!res.ok) return { status: "unreachable", msg: MSG.unreachable("PCGS"), requests: 1 };
  let d;
  try { d = await res.json(); } catch { return { status: "unreachable", msg: MSG.unreachable("PCGS"), requests: 1 }; }
  return { ...readReply(d, coin, now), requests: 1 };
}

// Review 12-13: a reused answer (kept 7 days) is re-read against the coin as it is now, so "the slab says another
// grade" follows a grade edit made after the first check.
export const onReuse = (hit, coin) => ({ ...hit, gradeDiffers: byCert(coin) && !!(coin.grade && hit.grade && gradeKey(coin.grade).replace("+", "") !== gradeKey(hit.grade).replace("+", "")) });
export const ready = (env) => !!env.PCGS_TOKEN;
