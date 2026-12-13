/* Sample plug-ins: made-up prices so the lab can be built and tried before the real keys are in.
   Every answer says "(sample)" and carries sample: true. Nothing here is a real price; never copy one into a coin.
   Special cert numbers try the error cases:
     00000000 -> PCGS couldn't find this coin     99999999 -> PCGS couldn't be reached
     88888888 -> found, but no price for this grade */
import { MSG, numistaBand, parseGrade, gradeKey } from "../core.js";
import * as pcgs from "./pcgs.js";
import * as numista from "./numista.js";
import { NUMISTA_SERIES } from "../numista-series.js";

// Made-up VF-20 figures per type (sample only).
const SAMPLE_VF = { "lincoln-wheat": 2, "indian-cent": 4, "buffalo-nickel": 3, "mercury-dime": 4, "washington-silver": 9, "walking-liberty-half": 22, "franklin-half": 18, "morgan-dollar": 45, "peace-dollar": 40, "barber-dime": 12, "barber-quarter": 30, "standing-liberty-quarter": 25, "saint-gaudens-20": 3000, "indian-5": 700 };
const factor = (n) => (n < 20 ? 0.6 : n < 40 ? 1 : n < 50 ? 1.4 : n < 60 ? 1.8 : n < 63 ? 2.4 : n < 65 ? 3.2 : 6);

export const samplePcgs = {
  precheck: pcgs.precheck,
  cacheKey: pcgs.cacheKey,
  needs: 1,
  ready: () => true,
  async lookup(coin, { now }) {
    const cert = String(coin.cert || coin.pcgsNo || "").trim();
    if (cert === "99999999") return { status: "unreachable", msg: MSG.unreachable("PCGS"), requests: 0 };
    if (cert === "00000000") return { ...pcgs.readReply(null, coin, now), requests: 1 };
    const p = parseGrade(coin.grade), vf = SAMPLE_VF[coin.typeId];
    const value = cert === "88888888" || !p || !vf ? 0 : Math.round(vf * factor(p.n));
    const d = { PCGSNo: "0000", CertNo: cert, Name: `${coin.year || ""}${coin.mint && coin.mint !== "P" ? "-" + coin.mint : ""} sample coin`.trim(), Year: Number(coin.year) || null, MintMark: coin.mint || "", Grade: gradeKey(coin.grade), Designation: "", PriceGuideValue: value };
    const r = pcgs.readReply(d, coin, now);
    return { ...r, ...(r.label ? { label: r.label + " (sample)" } : {}), requests: 1 };
  },
};

export const sampleNumista = {
  // Same free checks as live, except the series table: sample mode matches any type that isn't one-per-design.
  precheck(coin) {
    if (coin.variety || coin.knownVar) return { status: "nomatch", msg: MSG.nomatch }; // sample prices can't tell varieties
    const live = numista.precheck(coin);
    if (!live || live.msg !== MSG.nomatch || coin.variety || coin.knownVar || !numistaBand(coin.grade)) return live;
    const row = NUMISTA_SERIES[coin.typeId];
    return row && row.kind !== "perDesign" && SAMPLE_VF[coin.typeId] ? null : live;
  },
  cacheKey: null,
  needs: 2,
  ready: () => true,
  async lookup(coin) {
    const b = numistaBand(coin.grade);
    const lo = { g: 4, vg: 8, f: 12, vf: 20, xf: 40, au: 50, unc: 60 }[b.key]; // one price per band, like Numista
    const v = { value: Math.round(SAMPLE_VF[coin.typeId] * factor(lo) * 0.9), band: b.word };
    const r = numista.numistaAnswer(0, 0, v);
    return { ...r, label: r.label + " (sample)", link: "https://en.numista.com/", requests: 2 };
  },
};
