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
// 12-13 sims: every other coin gets a made-up figure from its face value, so a sim sees what a real lookup would
// show for ordinary coins (live Numista covers them). Still sample only, never a real price.
const sampleVf = (typeId) => SAMPLE_VF[typeId] || (NUMISTA_SERIES[typeId] ? Math.max(0.15, Math.round((NUMISTA_SERIES[typeId].face || 0.1) * 150) / 100) : 0);
const SAMPLE_KINDS = { "lincoln-memorial-copper|1960": ["Large date", "Small date"], "lincoln-memorial-copper|1982": ["Large date", "Small date"], "lincoln-memorial-zinc|1982": ["Large date", "Small date"], "jefferson-nickel|1939": ["Reverse of 1938", "Reverse of 1940"] };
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
    const p = parseGrade(coin.grade), vf = sampleVf(coin.typeId);
    const value = cert === "88888888" || !p || !vf ? 0 : Math.round(vf * factor(p.n));
    const d = { PCGSNo: "0000", CertNo: cert, Name: `${coin.year || ""}${coin.mint && coin.mint !== "P" ? "-" + coin.mint : ""} ${coin.typeName || "coin"}`.trim(), Year: Number(coin.year) || null, MintMark: coin.mint || "", Grade: gradeKey(coin.grade), Designation: "", PriceGuideValue: value };
    const r = pcgs.readReply(d, coin, now);
    return { ...r, ...(r.label ? { label: r.label + " (sample)" } : {}), requests: 1 };
  },
};

export const sampleNumista = {
  // Same free checks as live. Sample mode prices any Numista series; real varieties still say "no exact match"
  // (sample prices can't tell varieties), but a design program's design (state quarter etc.) is priced like live.
  precheck(coin) {
    const live = numista.precheck(coin);
    if (live) return live;
    if ((coin.variety && !numista.isDesignSeries(coin.typeId)) || coin.knownVar) return { status: "nomatch", msg: MSG.nomatch };
    return null;
  },
  cacheKey: null,
  needs: 2,
  ready: () => true,
  async lookup(coin) {
    const b = numistaBand(coin.grade);
    if (!b || !sampleVf(coin.typeId)) return { status: "nomatch", msg: MSG.nomatch, requests: 0 };
    let picking = null;
    if (numista.isPickSeries(coin.typeId)) { // commemoratives: two made-up designs to pick from, like live
      const y = Number(coin.year), designs = [{ id: 1, name: `Design A (${y})` }, { id: 2, name: `Design B (${y})` }];
      const chosen = designs.find((d) => String(d.id) === String(coin.ndesign || ""));
      if (!chosen) return { status: "nomatch", msg: `Numista lists 2 designs for ${y}. Pick yours below to get its value. (sample)`, designs, designYear: y, requests: 1 };
      picking = { designs, designYear: y, pickedDesign: chosen.name };
    }
    const lo = { g: 4, vg: 8, f: 12, vf: 20, xf: 40, au: 50, unc: 60 }[b.key]; // one price per band, like Numista
    // Sim reviews: a few split dates answer "lowest of 2 kinds" with the kind picker, like live.
    const split = SAMPLE_KINDS[coin.typeId + "|" + Number(coin.year)];
    if (split && !picking) {
      const base = Math.round(sampleVf(coin.typeId) * factor(lo) * 0.9 * 100) / 100;
      const kinds = split.map((note, i) => ({ id: i + 1, note, mintage: null })), pick = kinds.find((k) => String(k.id) === String(coin.nkind || ""));
      const value = pick ? Math.round(base * (pick.id === 1 ? 1 : 5) * 100) / 100 : base;
      const r = numista.numistaAnswer(0, 0, { value, band: b.word });
      return { ...r, label: r.label + " (sample)", link: "https://en.numista.com/", kinds, kindDate: String(coin.year), requests: 2 + (pick ? 1 : 2),
        ...(pick ? { pickedKind: pick.note } : { note: `This price is the lowest of 2 kinds Numista lists for ${coin.year} (${split.join("; ")}). Pick your kind to get its own price. (sample)` }) };
    }
    const v = { value: Math.round(sampleVf(coin.typeId) * factor(lo) * 0.9 * 100) / 100, band: b.word };
    const r = numista.numistaAnswer(0, 0, v);
    if (coin.mint === numista.MINT_UNKNOWN) return { ...r, label: r.label + " (mint unknown, lowest of 3 mints) (sample)", note: `Mint mark unknown: the lowest of Numista's ${coin.year} prices for no mint mark, D, S. Set the mint in Edit if you can read it, to get its own price. (sample)`, link: "https://en.numista.com/", requests: 5 };
    return { ...r, ...(picking || {}), label: r.label + " (sample)", link: "https://en.numista.com/", requests: 2 };
  },
};
