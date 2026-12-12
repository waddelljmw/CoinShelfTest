/* PCGS plug-in (live). Owner only: PCGS's API terms allow his own research and sales, not other users.
   v1: slabbed coins only, found by cert number. Raw coins wait for PCGS's number list (James 12-11).
   API: https://api.pcgs.com/publicapi (swagger checked 12-12): GET coindetail/GetCoinFactsByCertNo/{certNo},
   header "Authorization: bearer <token>". Reply fields used: PCGSNo, CertNo, Name, Year, MintMark, Grade,
   Designation, PriceGuideValue, CoinFactsLink, IsValidRequest, ServerMessage. */
import { MSG, certLooksRight, gradeKey } from "../core.js";

const BASE = "https://api.pcgs.com/publicapi/coindetail/";

// Free checks, no call. Returns a finished answer, or null to go ahead.
export function precheck(coin, env) {
  const service = String(coin.service || "");
  if (coin.gradeMode !== "cert" || !coin.cert) return { status: "skip", msg: MSG.rawPcgs };
  if (service === "NGC" && env.NGC_BARCODE_OK === "yes" && coin.barcode) return null; // after the NGC test passes
  if (service !== "PCGS") return { status: "skip", msg: MSG.otherSlab };
  if (!certLooksRight(coin.cert)) return { status: "notfound", msg: MSG.badCert, edit: "cert" };
  return null;
}

export const cacheKey = (coin) => (coin.service === "NGC" ? "ngc:" + coin.barcode : "cert:" + String(coin.cert).trim());
export const needs = 1; // requests per check

// Turn PCGS's reply into our answer. Shared with the sample plug-in and the tests.
export function readReply(d, coin, now) {
  if (!d || d.IsValidRequest === false || !d.PCGSNo) return { status: "notfound", msg: MSG.pcgsNotFound, edit: "cert" };
  const value = Number(d.PriceGuideValue);
  const grade = String(d.Grade || "");
  const base = {
    grade, designation: d.Designation || "", name: d.Name || "", pcgsNo: String(d.PCGSNo), cert: String(d.CertNo || coin.cert || ""),
    year: d.Year || null, mint: d.MintMark || "",
    link: d.CoinFactsLink || (coin.cert ? "https://www.pcgs.com/cert/" + encodeURIComponent(coin.cert) : "https://www.pcgs.com/coinfacts"),
    // The slab's grade is the one priced. If the coin in the app says another grade, the app points it out.
    gradeDiffers: !!(coin.grade && grade && gradeKey(coin.grade).replace("+", "") !== gradeKey(grade).replace("+", "")),
    ngc: coin.service === "NGC",
    fetchedAt: now,
  };
  if (!(value > 0)) return { status: "nomatch", msg: MSG.noPrice, ...base };
  return { status: "ok", value, label: `${grade}${base.designation ? " " + base.designation : ""} · PCGS`, ...base };
}

export async function lookup(coin, { env, fetch, now }) {
  const url = coin.service === "NGC"
    ? `${BASE}GetCoinFactsByBarcode?barcode=${encodeURIComponent(coin.barcode)}&gradingService=NGC`
    : `${BASE}GetCoinFactsByCertNo/${encodeURIComponent(String(coin.cert).trim())}?retrieveAllData=true`;
  let res;
  try { res = await fetch(url, { headers: { Authorization: "bearer " + env.PCGS_TOKEN, Accept: "application/json" } }); }
  catch { return { status: "unreachable", msg: MSG.unreachable("PCGS"), requests: 0 }; }
  if (res.status === 404) return { status: "notfound", msg: MSG.pcgsNotFound, edit: "cert", requests: 1 };
  if (!res.ok) return { status: "unreachable", msg: MSG.unreachable("PCGS"), requests: 1 };
  let d;
  try { d = await res.json(); } catch { return { status: "unreachable", msg: MSG.unreachable("PCGS"), requests: 1 }; }
  return { ...readReply(d, coin, now), requests: 1 };
}

export const ready = (env) => !!env.PCGS_TOKEN;
