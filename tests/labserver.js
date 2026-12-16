// Values lab server (VL part 1): plug-ins, counter, 7-day PCGS reuse, messages, lock. Node only, no browser.
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const NOW = Date.UTC(2026, 11, 12, 15, 0, 0);
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

(async () => {
  const core = await import("../lab/server/core.js");
  const { handle, check, pickCoin } = await import("../lab/server/handle.js");
  const { NUMISTA_SERIES } = await import("../lab/server/numista-series.js");
  const { pickIssue, precheck } = await import("../lab/server/sources/numista.js");
  const { _resetKeys } = await import("../lab/server/lock.js");

  // ---- grades and Numista bands ----
  ok("bands: VF-30 is VF, F-15 is F, MS-64 is UNC", core.numistaBand("VF-30").word === "VF" && core.numistaBand("F-15").word === "F" && core.numistaBand("MS-64").word === "UNC");
  ok("bands: proofs and grades under G-4 get no band", !core.numistaBand("PR-65") && !core.numistaBand("AG-3") && !core.numistaBand("Junk") && !core.numistaBand(""));

  // ---- copper color default (James 12-11) ----
  const cc = core.copperColor;
  ok("copper: raw wheat cent defaults to Brown", JSON.stringify(cc({ typeId: "lincoln-wheat", year: 1955, grade: "MS-64" })) === '{"color":"BN","isDefault":true}');
  ok("copper: 1968+ proof cent defaults to Red, 1960 proof to Brown", cc({ typeId: "lincoln-memorial-copper", year: 1970, grade: "PR-65" }).color === "RD" && cc({ typeId: "lincoln-memorial-copper", year: 1960, grade: "PR-65" }).color === "BN");
  ok("copper: set cent 1968+ Red; saved color always wins; silver coin has none", cc({ typeId: "lincoln-memorial-copper", year: 1975, grade: "MS-65", inSet: true }).color === "RD" && cc({ typeId: "lincoln-wheat", year: 1955, color: "RB" }).isDefault === false && cc({ typeId: "morgan-dollar", year: 1881 }) === null);

  // ---- series table covers every app type ----
  global.window = global; const fs = require("fs");
  const types = new Function(fs.readFileSync(require("path").join(__dirname, "../catalog/data.js"), "utf8") + ";return COIN_TYPES;")();
  ok("Numista table: one row per app coin type", types.every((t) => NUMISTA_SERIES[t.id]) && Object.keys(NUMISTA_SERIES).length === types.length);
  ok("Numista table: rows hold only kind, face value, metal, search words and Numista numbers (no prices)", Object.values(NUMISTA_SERIES).every((r) => Object.keys(r).filter((k) => k !== "search2" && k !== "word").join() === "kind,face,metal,search,numista" && !Object.values(r).some((x) => typeof x === "number" && x > 100)));

  // ---- sample mode ----
  const kv = core.memoryKV();
  const env = { SOURCES: "sample", VL_KV: kv };
  const raw = { typeId: "morgan-dollar", year: 1881, mint: "S", grade: "VF-30", gradeMode: "raw" };
  let r = await check(raw, { env, kv, now: NOW });
  ok("sample raw coin with no PCGS number: asks for it", r.pcgs.status === "skip" && /no lookup was used/.test(r.pcgs.msg) && r.pcgs.edit === "pcgsNo");
  ok("sample raw coin: Numista band row, live only, credited, marked sample", r.numista.status === "ok" && r.numista.label === "VF · Numista (sample)" && r.numista.liveOnly && r.numista.credit === "Source: Numista" && r.sample === true);
  { // 12-14: who may Use; the practice demo always gets sample prices; PCGS limit 100 a day
    const live = { SOURCES: "live", VL_KV: kv };
    const d = await check(raw, { env: live, kv, now: NOW, demo: true });
    ok("demo on the live lab: sample prices, no real lookup, both rows usable", d.sample === true && d.useOk.pcgs && d.useOk.numista && /sample/.test(d.numista.label));
    const plain = await check(raw, { env, kv, now: NOW });
    ok("keyless lab on a real collection: nothing can be saved", !plain.useOk.pcgs && !plain.useOk.numista);
    const sim = await check(raw, { env: { ...env, SAMPLE_USE: "yes" }, kv, now: NOW });
    ok("sim copy: Use works on both rows, no sample tags", sim.useOk.pcgs && sim.useOk.numista && sim.sample === false);
    const off = await check(raw, { env: live, kv, now: NOW }), on = await check(raw, { env: { ...live, NUMISTA_SAVE: "yes" }, kv, now: NOW });
    ok("live: Numista Use OFF unless NUMISTA_SAVE=yes (paid plan); PCGS Use on; PCGS limit 100 a day", !off.useOk.numista && off.useOk.pcgs && on.useOk.numista && core.LIMITS.pcgs.limit === 100);
    const { samplePrice } = await import("../lab/server/sources/sample.js");
    const morgan = { typeId: "morgan-dollar", year: 1881, melt: 23.2, face: 1 }, ase = { typeId: "silver-eagle", year: 2017, melt: 30, face: 1 };
    ok("sample prices are rule-based: never under melt, rise with grade, key date higher, bullion near melt",
      samplePrice(morgan, 20) >= 23.2 && samplePrice(morgan, 63) > samplePrice(morgan, 40) && samplePrice({ ...morgan, key: true }, 20) > samplePrice(morgan, 20) * 3
      && samplePrice(ase, 69) < 45 && samplePrice(ase, 69) >= 30 && samplePrice({ typeId: "lincoln-wheat", year: 1944, face: 0.01, melt: 0.02 }, 12) < 1);
  }
  const slab = { ...raw, gradeMode: "cert", service: "PCGS", cert: "45123987", grade: "MS-63" };
  const a = await check(slab, { env, kv, now: NOW });
  const b = await check(slab, { env, kv, now: NOW + 3 * 86400000 });
  const c = await check(slab, { env, kv, now: NOW + 3 * 86400000, fresh: true });
  const d8 = await check(slab, { env, kv, now: NOW + 11 * 86400000 });
  ok("sample slab: PCGS value with its grade and (sample)", a.pcgs.status === "ok" && a.pcgs.value > 0 && a.pcgs.label === "MS63 · PCGS (sample)" && !a.pcgs.reused);
  ok("PCGS answer reused within 7 days with its date; Check again fetches fresh; 7 days after the fresh one fetches again", b.pcgs.reused === true && b.pcgs.fetchedAt === NOW && !c.pcgs.reused && !d8.pcgs.reused);
  ok("sample counter: a reused answer is not counted, a fresh one is", b.counts.pcgs.used === 0 && c.counts.pcgs.used === 1);
  ok("sample counts kept apart from real ones", [...kv._map.keys()].filter((k) => k.startsWith("count:")).length === 0 && [...kv._map.keys()].some((k) => k.startsWith("sample:count:")));
  r = await check({ ...slab, cert: "00000000" }, { env, kv, now: NOW });
  ok("cert not found: plain words + Edit", r.pcgs.status === "notfound" && /PCGS couldn't find this coin/.test(r.pcgs.msg) && r.pcgs.edit === "cert");
  const before = (await core.counts(core.memoryKV(), NOW)).pcgs.used;
  const kv2 = core.memoryKV(), env2 = { SOURCES: "sample", VL_KV: kv2 };
  r = await check({ ...slab, cert: "99999999" }, { env: env2, kv: kv2, now: NOW });
  const r2 = await check({ ...slab, cert: "12ab" }, { env: env2, kv: kv2, now: NOW });
  ok("unreachable and badly typed certs don't count", r.pcgs.msg === "PCGS couldn't be reached." && r2.pcgs.status === "notfound" && r2.pcgs.msg.startsWith("That cert number") && r2.counts.pcgs.used === before);
  r = await check({ ...slab, service: "NGC", cert: "6066357-002" }, { env, kv, now: NOW });
  ok("NGC slab with no PCGS number: asks for it", r.pcgs.status === "skip" && r.pcgs.edit === "pcgsNo");
  r = await check({ ...raw, pcgsNo: "12x" }, { env, kv, now: NOW });
  ok("PCGS number badly typed: plain words, no call", r.pcgs.status === "notfound" && /digits only/.test(r.pcgs.msg));
  r = await check({ ...raw, grade: "PR-65" }, { env, kv, now: NOW });
  ok("proof: no Numista band price", r.numista.status === "nomatch");
  r = await check({ ...raw, variety: "VAM-1" }, { env, kv, now: NOW });
  ok("variety coin: no exact match from Numista", r.numista.status === "nomatch" && r.numista.msg === "No exact match. Enter your own value or open the site.");
  r = await check({ ...raw, typeId: "state-quarter", year: 2000 }, { env, kv, now: NOW });
  ok("one-per-design series: no match", r.numista.status === "nomatch");
  ok("only lookup fields are passed on", JSON.stringify(Object.keys(pickCoin({ ...raw, paid: 900, notes: "x", photos: [1] })).sort()) === JSON.stringify(Object.keys(raw).sort()));

  // ---- live PCGS with a stand-in for PCGS's server ----
  const calls = [];
  const pcgsReply = { PCGSNo: "7172", CertNo: "45123987", Name: "1881-S $1", Year: 1881, MintMark: "S", Grade: "MS64", Designation: "", PriceGuideValue: 175, CoinFactsLink: "https://www.pcgs.com/coinfacts/coin/1881-s-1/7172", IsValidRequest: true };
  const live = (fetchImpl) => { const k = core.memoryKV(); return { k, env: { SOURCES: "live", VL_KV: k, PCGS_TOKEN: "t", NUMISTA_KEY: "n" }, fetchImpl }; };
  let L = live(async (url, o) => { calls.push([url, o.headers]); if (url.includes("pcgs")) return res(200, pcgsReply); throw new Error("net"); });
  r = await check(slab, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("live PCGS: cert lookup with bearer token, value, name and link shown", calls[0][0].endsWith("GetCoinFactsByCertNo/45123987?retrieveAllData=true") && calls[0][1].Authorization === "bearer t" && r.pcgs.value === 175 && r.pcgs.name === "1881-S $1" && r.pcgs.link.includes("coinfacts"));
  ok("live PCGS: slab grade MS64 vs coin MS-63 is pointed out", r.pcgs.gradeDiffers === true && r.pcgs.label === "MS64 · PCGS");
  ok("live PCGS: count 1 PCGS; Numista unreachable counts 0", r.counts.pcgs.used === 1 && r.counts.numista.used === 0);
  calls.length = 0;
  r = await check({ ...slab, service: "NGC", cert: "8326255-062", grade: "PF-66", pcgsNo: "84273" }, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("live PCGS by number: NGC coin asks GetCoinFactsByGrade with the coin's grade, no grade warning", calls[0][0].endsWith("GetCoinFactsByGrade?PCGSNo=84273&GradeNo=66&PlusGrade=false") && r.pcgs.status === "ok" && r.pcgs.byNumber && !r.pcgs.gradeDiffers);
  calls.length = 0;
  r = await check({ ...raw, grade: "MS-64+", pcgsNo: "7172" }, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("live PCGS by number: raw coin, plus grade passed on", calls[0][0].endsWith("PCGSNo=7172&GradeNo=64&PlusGrade=true") && r.pcgs.status === "ok");
  const pc = await import("../lab/server/sources/pcgs.js");
  ok("PCGS by number: kept answers are per number and grade", pc.cacheKey({ pcgsNo: "7172", grade: "MS-64" }) !== pc.cacheKey({ pcgsNo: "7172", grade: "MS-65" }));
  L = live(async () => res(404, {}));
  r = await check(slab, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("live PCGS 404: couldn't find this coin", r.pcgs.status === "notfound");
  L = live(async () => res(200, { ...pcgsReply, PriceGuideValue: 0 }));
  r = await check(slab, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("live PCGS no price: says so, nothing kept", r.pcgs.status === "nomatch" && ![...L.k._map.keys()].some((k) => k.startsWith("pcgs:")));
  L = live(async () => res(200, pcgsReply));
  await L.k.put(`count:pcgs:${core.periodOf("pcgs", NOW)}`, "95");
  r = await check(slab, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("PCGS stops before 100 a day (PCGS docs)", r.pcgs.status === "limit" && r.pcgs.msg === "Daily lookup limit reached. Try again tomorrow.");

  // ---- live Numista with a filled table row ----
  const keep = NUMISTA_SERIES["lincoln-wheat"].numista;
  NUMISTA_SERIES["lincoln-wheat"].numista = [{ id: 111, from: 1909, to: 1958 }];
  const issues = [{ id: 1, gregorian_year: 1909, mint_letter: "S" }, { id: 2, gregorian_year: 1909, mint_letter: "S", comment: "VDB" }, { id: 3, gregorian_year: 1909 }];
  const wheat = { typeId: "lincoln-wheat", year: 1909, mint: "S", grade: "VF-30", gradeMode: "raw" };
  ok("issue pick: N# 908's real 1909-S notes pick 'Without initials \"VDB\"' only", pickIssue([{ id: 1, gregorian_year: 1909, mint_letter: "S", comment: 'With initials "VDB"' }, { id: 2, gregorian_year: 1909, mint_letter: "S", comment: 'Without initials "VDB"' }, { id: 3, gregorian_year: 1909, mint_letter: "S", comment: 'Without initials "VDB"; repunched mintmark (S over horizontal S)' }], wheat).id === 2);
  ok("issue pick: 'Without VDB' counts as plain, 'VDB' doesn't", pickIssue([{ id: 8, gregorian_year: 1909, mint_letter: "S", comment: "Without VDB" }, { id: 9, gregorian_year: 1909, mint_letter: "S", comment: "VDB" }], wheat).id === 8);
  { // 12-13 variety review: famous varieties must never be priced as the plain coin, and a plain coin still finds its issue
    const I = (id, y, m, comment) => ({ id, gregorian_year: y, mint_letter: m, ...(comment ? { comment } : {}) });
    const C = (year, mint) => ({ typeId: "lincoln-wheat", year, mint });
    ok("variety: 1922 'No D' / 'Weak D' / 'Without mint mark' never count as a plain 1922", pickIssue([I(1, 1922, "D"), I(2, 1922, "", "No D"), I(3, 1922, "", "Weak D"), I(4, 1922, "", "Without mint mark")], C(1922, "")) === null && pickIssue([I(1, 1922, "D"), I(2, 1922, "", "No D")], C(1922, "D")).id === 1);
    ok("variety: 1937-D 3 legs, 1942/1, 1918/7-D, 1955 + 1972 doubled dies are left out", pickIssue([I(1, 1937, "D"), I(2, 1937, "D", "3 legs")], C(1937, "D")).id === 1 && pickIssue([I(1, 1942, ""), I(2, 1942, "", "1942/1 overdate")], C(1942, "")).id === 1 && pickIssue([I(1, 1918, "D"), I(2, 1918, "D", "8 over 7")], C(1918, "D")).id === 1 && pickIssue([I(1, 1955, ""), I(2, 1955, "", "Doubled die obverse")], C(1955, "")).id === 1 && pickIssue([I(2, 1972, "", "Doubled die obverse")], C(1972, "")) === null);
    ok("variety: 'No motto' / 'w/o VDB' still plain; 'Without \"D\"', 'Large date' / 'Small date' pair = no value", pickIssue([I(1, 1866, "S", "No motto"), I(2, 1866, "S", "With motto")], C(1866, "S")).id === 1 && pickIssue([I(1, 1909, "", "w/o VDB")], C(1909, "")).id === 1 && pickIssue([I(1, 1922, "", 'Without "D"')], C(1922, "")) === null && pickIssue([I(1, 1960, "", "Large date"), I(2, 1960, "", "Small date")], C(1960, "")) === null);
  }
  { // 12-13 James's 1878 Morgan: N# 1492 has 1st/2nd/3rd reverse, each also as Proof
    const m78 = ["1st reverse", "1st reverse, Proof", "2nd reverse", "2nd reverse, Proof", "3rd reverse", "3rd reverse, Proof"].map((comment, k) => ({ id: k + 1, gregorian_year: 1878, comment }));
    const M = (variety) => ({ typeId: "morgan-dollar", year: 1878, mint: "", ...(variety ? { variety } : {}) });
    const { pickIssues } = await import("../lab/server/sources/numista.js");
    const two = (v) => { const p = pickIssues(m78, M(v)); return p && p.list.map((i) => i.id).join() === "3,5" && /lower of 2 reverses/.test(p.note); };
    ok("1878 Morgan (James's rule): plain 1878 = 7TF, priced from 2nd + 3rd reverse (lower one), never a proof", two() && two("7TF") && two("7 Tail Feathers") && pickIssue([{ id: 9, gregorian_year: 1878, comment: "Proof" }], M()) === null);
    ok("1878 Morgan: 8 TF = 1st reverse, 7 TF Rev of 1878 = 2nd, Rev of 1879 = 3rd, short forms too", pickIssue(m78, M("8 Tail Feathers")).id === 1 && pickIssue(m78, M("8TF")).id === 1 && pickIssue(m78, M("7 Tail Feathers, Reverse of 1878")).id === 3 && pickIssue(m78, M("7TF Rev of 1879")).id === 5);
    ok("1878 Morgan: 7 over 8 (7/8TF) = no value; a CC with one plain issue uses it", pickIssue(m78, M("7/8TF")) === null && pickIssues(m78, M("7 Over 8 Tail Feathers")) === null && precheck({ ...M("8TF"), grade: "VF-20" }) === null
      && pickIssues([{ id: 20, gregorian_year: 1878, mint_letter: "CC" }], { ...M(), mint: "CC" }).list[0].id === 20 && !pickIssues([{ id: 20, gregorian_year: 1878, mint_letter: "CC" }], { ...M(), mint: "CC" }).note);
  }
  { // 12-14 James: mint mark unknown ("?") with a readable date = lowest of that year's mints; any unmatched mint = no value
    const { pickIssues } = await import("../lab/server/sources/numista.js");
    const W = { typeId: "washington-quarter-silver", year: 1944, mint: "?" };
    const iss = [{ id: 1, gregorian_year: 1944 }, { id: 2, gregorian_year: 1944, mint_letter: "D" }, { id: 3, gregorian_year: 1944, mint_letter: "S" }, { id: 4, gregorian_year: 1943, mint_letter: "D" }, { id: 5, gregorian_year: 1944, comment: "Proof" }];
    const p = pickIssues(iss, W);
    const bad = pickIssues([...iss.slice(0, 2), { id: 6, gregorian_year: 1944, mint_letter: "S", comment: "Weak S" }], W);
    ok("mint unknown: lowest of P, D, S issues of that year (no proof, no other year); a mint with no single match = no value",
      p && p.list.map((i) => i.id).sort().join() === "1,2,3" && p.mints.join() === "D,P,S" && /mint unknown, lowest of 3 mints/.test(p.note) && bad === null);
  }
  { // the lower of the two reverse prices, labeled
    const { lookup } = await import("../lab/server/sources/numista.js");
    const keep78 = NUMISTA_SERIES["morgan-dollar"].numista; NUMISTA_SERIES["morgan-dollar"].numista = [{ id: 1492, from: 1878, to: 1921 }];
    const iss = ["1st reverse", "2nd reverse", "3rd reverse", "2nd reverse, Proof"].map((comment, k) => ({ id: k + 1, gregorian_year: 1878, comment }));
    const f = async (url) => url.includes("/prices") ? res(200, { currency: "USD", prices: [{ grade: "vf", price: url.includes("issues/2/") ? 60 : url.includes("issues/3/") ? 48 : 90 }] }) : res(200, iss);
    const r78 = await lookup({ typeId: "morgan-dollar", year: 1878, grade: "VF-20" }, { env: { NUMISTA_KEY: "n" }, fetch: f });
    ok("1878 plain: lower of 2nd ($60) and 3rd ($48) reverse = $48, labeled", r78.value === 48 && r78.label === "VF · Numista (7TF, lower of 2 reverses)" && r78.requests === 3);
    NUMISTA_SERIES["morgan-dollar"].numista = keep78;
  }
  { // 12-13 audit rules
    const { pickIssues: P, narrowTypes: NT } = await import("../lab/server/sources/numista.js");
    const I = (id, y, m, comment) => ({ id, gregorian_year: y, mint_letter: m, ...(comment ? { comment } : {}) });
    const C = (typeId, year, mint, extra) => ({ typeId, year, mint, ...extra });
    const one = (iss, coin) => { const p = P(iss, coin); return p && p.list.length === 1 && !p.note ? p.list[0].id : null; };
    ok("audit rule: info notes count as plain ((fr) Date clé, Tin alloy, sets only, Roman numerals, BU)", one([I(1, 1945, "", "Tin alloy composition change")], C("lincoln-wheat", 1945, "")) === 1 && one([I(1, 1914, "D", "(fr) Date clé")], C("lincoln-wheat", 1914, "D")) === 1
      && one([I(1, 1981, "", "Non-circulating coin; only found in sets")], C("sba-dollar", 1981, "")) === 1 && one([I(1, 1987, "", "MCMLXXXVII")], C("gold-eagle-1", 1987, "")) === 1);
    ok("audit rule: 'No Mint Mark, Minted at West Point' = the W coin; burnished / satin never used", one([I(1, 2017, ""), I(2, 2017, "", "No Mint Mark, Minted at West Point"), I(3, 2017, "W", "Burnished Unc.")], C("silver-eagle", 2017, "W")) === 2
      && /lowest of 2/.test(P([I(1, 2017, ""), I(2, 2017, "", "No Mint Mark, Minted at West Point"), I(3, 2017, "W", "Burnished Unc.")], C("silver-eagle", 2017, "")).note)
      && one([I(1, 2017, ""), I(2, 2017, "", "No Mint Mark, Minted at West Point")], C("silver-eagle", 2017, "", { variety: "(W)" })) === 2 && P([I(3, 2005, "", "Satin Finish")], C("lincoln-memorial-zinc", 2005, "")) === null);
    ok("audit rule: Numista's 'All kinds' issue is used for an unmarked coin", one([I(1, 1795, "", "All kinds."), I(2, 1795, "", "Plain edge no pole"), I(3, 1795, "", "Lettered edge with pole.")], C("half-cent", 1795, "")) === 1);
    const lo = P([I(1, 1960, "", "Large date, high \"9\""), I(2, 1960, "", "Small date, low \"9\"")], C("lincoln-memorial-copper", 1960, ""));
    ok("audit rule: 1960 small/large date unmarked = lowest of 2 kinds; 5+ kinds = lowest of all (James 12-13 evening)", lo.list.length === 2 && /lowest of 2/.test(lo.note) && /lowest of 5/.test(P([1, 2, 3, 4, 5].map((k) => I(k, 1804, "", "kind " + k)), C("half-cent", 1804, "")).note));
    ok("audit rule: a marked variety takes only the issue naming it ('Double Die' = 'Doubled Die')", one([I(1, 1955, ""), I(2, 1955, "", "Double Die, included with 1955 mintage")], C("lincoln-wheat", 1955, "", { variety: "Double Die" })) === 2
      && one([I(1, 1969, "S"), I(2, 1969, "S", "Doubled Die Obverse")], C("lincoln-memorial-copper", 1969, "S", { variety: "Doubled Die Obverse" })) === 2 && P([I(1, 1922, "D")], C("lincoln-wheat", 1922, "D", { variety: "Weak D" })) === null);
    const t2 = [{ id: 53, from: 1965, to: 2026, title: "1 Dime \"Roosevelt Dime\"" }, { id: 8934, from: 1992, to: 2026, title: "1 Dime \"Roosevelt Dime\" (Silver Proof)" }];
    ok("audit rule: a clad coin skips the silver-titled type; a steel cent picks the steel type", NT(t2, "Roosevelt Dime", 0.1, "Clad").map((t) => t.id).join() === "53"
      && NT([{ id: 908, title: "1 Cent \"Lincoln - Wheat Ears Reverse\"" }, { id: 3173, title: "1 Cent \"Lincoln - Wheat Ears Reverse\" (Steel)" }], "Lincoln Wheat Cent", 0.01, "Steel").map((t) => t.id).join() === "3173");
  }
  { // 12-13 audit #2 rules
    const N2 = await import("../lab/server/sources/numista.js");
    const I = (id, y, m, comment) => ({ id, gregorian_year: y, mint_letter: m, ...(comment ? { comment } : {}) });
    const C = (typeId, year, mint, extra) => ({ typeId, year, mint, ...extra });
    const one = (iss, coin) => { const p = N2.pickIssues(iss, coin); return p && p.list.length === 1 && !p.note ? p.list[0].id : null; };
    ok("audit2: a date's only issue is the coin (Type A reverse, Mint Set only, high relief); a lone DDO / 'No D' never is", one([I(1, 1956, "", "Type A reverse")], C("washington-silver", 1956, "")) === 1 && one([I(1, 1970, "D", "Mint Set only")], C("kennedy-40", 1970, "D")) === 1
      && one([I(1, 1972, "", "Doubled Die Obverse")], C("lincoln-memorial-copper", 1972, "")) === null && one([I(1, 1922, "", "No D")], C("lincoln-wheat", 1922, "")) === null && one([I(1, 1914, "", "Overdate variety possibly exists (1914/3)")], C("buffalo-nickel", 1914, "")) === 1);
    ok("audit2: error issues (1943 struck in copper) never price the normal coin", one([I(1, 1943, "", "Struck with copper instead of steel; around 20 known")], C("lincoln-wheat", 1943, "")) === null);
    ok("audit2: bullion with no mint mark matches 'Minted at San Francisco'; '(S)' picks it", one([I(1, 1990, "", "No Mint Mark, Minted at San Francisco")], C("silver-eagle", 1990, "")) === 1 && one([I(1, 2011, "", "No Mint Mark, Minted at San Francisco"), I(2, 2011, "", "No Mint Mark, Minted at West Point")], C("silver-eagle", 2011, "", { variety: "(S)" })) === 1);
    ok("audit2: a marked variety matches a note naming all its words (Close AM, 80 over 79, Satin Finish)", one([I(1, 1992, "", 'Close "AM" in "AMERICA", mintage included'), I(2, 1992, "", 'Wide "AM" in "AMERICA"')], C("lincoln-memorial-zinc", 1992, "", { variety: "Close AM" })) === 1
      && one([I(1, 1880, "CC", "2nd reverse, overdate 80/79"), I(2, 1880, "CC", "3rd reverse, overdate 8/low 7")], C("morgan-dollar", 1880, "CC", { variety: "80 Over 79, Reverse of 1878" })) === 1
      && one([I(1, 2005, ""), I(2, 2005, "", "Satin Finish")], C("roosevelt-clad", 2005, "", { variety: "Satin Finish" })) === 2 && one([I(1, 2005, ""), I(2, 2005, "", "Satin Finish")], C("roosevelt-clad", 2005, "")) === 1);
    const tl = [{ id: 1108, from: 1860, to: 1864, title: '1 Cent "Indian Head Cent" (with shield)' }, { id: 61879, from: 1863, to: 1863, title: "Civil War Token - Indian Head (F-79/351)" }, { id: 42, from: 1959, to: 1982, title: '1 Cent "Lincoln Memorial Cent" (Bronze)' }, { id: 131030, from: 1974, to: 1974, title: '1 Cent "1974 Lincoln Memorial" (Pattern)' }];
    ok("audit2: tokens and patterns are never a coin type; 'Bronze' counts as copper", N2.numistaTypeFor({ typeId: "indian-cent", year: 1863 }, tl) === 1108 && N2.numistaTypeFor({ typeId: "lincoln-memorial-copper", year: 1974 }, tl) === 42);
    const q = [{ id: 55, from: 1965, to: 1998, title: '¼ Dollar "Washington Quarter"' }, { id: 77, from: 1976, to: 1976, title: '¼ Dollar "Washington Quarter" (Bicentennial)' }];
    const coin76 = { typeId: "washington-clad", year: 1976, mint: "D" };
    const r76 = N2.candidates(coin76, N2.numistaTypesFor(coin76, q), { 55: [I(1, 1975, "D")], 77: [I(9, 1976, "D")] }, N2.widerTypesFor(coin76, q));
    ok("audit2: 1976 quarter falls back to the Bicentennial type when the regular one has no 1976", r76.cands && r76.cands[0].typeId === 77);
  }
  { // 12-13 audit #3
    const N3 = await import("../lab/server/sources/numista.js");
    const I = (id, y, m, comment) => ({ id, gregorian_year: y, mint_letter: m, ...(comment ? { comment } : {}) });
    const T = [{ id: 51, from: 1916, to: 1945, title: '1 Dime "Mercury Dime"' }];
    const r42 = N3.candidates({ typeId: "mercury-dime", year: 1942, mint: "" }, T, { 51: [I(1, 1942, ""), I(2, 1942, "", "Overdate variety 42/41 (see comments)")] });
    ok("audit3: a rarity / overdate never joins a lowest-of set when an ordinary kind remains (1942 Mercury)", r42.cands.length === 1 && r42.cands[0].issue.id === 1 && !r42.note);
    const r66 = N3.candidates({ typeId: "x", year: 1866, mint: "" }, [{ id: 1 }, { id: 2 }], { 1: [I(5, 1866, "", "Not issued for circulation")], 2: [I(6, 1866, "", "(fr) sans devise")] });
    ok("audit3: 'Not issued for circulation' and 'only 2 known' are left out", r66.cands.length === 1 && r66.cands[0].issue.id === 6);
    ok("audit3: before 1840 a date's only listing as an overdate is the coin (1815 half 5/2); a lone 1918/7-D isn't", N3.pickIssue([I(1, 1815, "", "overdate 5/2")], { typeId: "capped-bust-half", year: 1815, mint: "" }) !== null && N3.pickIssue([I(1, 1918, "D", "overdate 8/7")], { typeId: "buffalo-nickel", year: 1918, mint: "D" }) === null);
    const ge = [{ id: 10493, from: 1986, to: 2023, title: '5 Dollars "American Gold Eagle" (Bullion Coinage)' }, { id: 92513, from: 1991, to: 1991, title: "5 Dollars (Mount Rushmore Golden Anniversary)" }];
    ok("audit3: a gold eagle never falls back to a $5 commemorative", N3.widerTypesFor({ typeId: "gold-eagle-tenth", year: 1991, mint: "W" }, ge).map((t) => t.id).join() === "10493");
  }
  { const L = [{ id: 1, year: "1909", gregorian_year: 1909, comment: 'With initials "VDB"' }, { id: 2, year: "1909", gregorian_year: 1909, comment: 'With initials "VDB"' }, { id: 3, year: "1909 S", gregorian_year: 1909, comment: 'With initials "VDB"' }, { id: 4, year: "1909 S", gregorian_year: 1909, comment: 'Without initials "VDB"' }, { id: 5, year: "1909 D", gregorian_year: 1909, comment: "x" }];
    ok("issue pick: mint only in the year label: S coin gets only S entries, blank/P never does", pickIssue(L, wheat).id === 4 && pickIssue(L, { ...wheat, mint: "" }) === null && pickIssue(L, { ...wheat, mint: "P" }) === null); }
  { const V = [{ id: 1, year: "1909", gregorian_year: 1909, comment: 'With initials "VDB"' }, { id: 2, year: "1909", gregorian_year: 1909, comment: 'With initials "VDB"; Double Die Obverse, mintage included with 1909 VDB' }, { id: 3, year: "1909", gregorian_year: 1909, comment: 'Without initials "VDB"' }];
    ok("issue pick: 1909 VDB coin picks the plain 'With initials' note, not the DDO or Without ones", pickIssue(V, { ...wheat, mint: "", variety: "VDB" }).id === 1 && pickIssue(V, { ...wheat, mint: "", variety: "VDB" }) !== null); }
  ok("issue pick: plain 1909-S never lands on 1909-S VDB; P has no letter", pickIssue(issues, wheat).id === 1 && pickIssue(issues, { ...wheat, mint: "" }).id === 3 && pickIssue([...issues, { id: 4, gregorian_year: 1909, mint_letter: "S" }], wheat) === null);
  const nUrls = [];
  const nFetch = (cur) => async (url, o) => { nUrls.push([url, o.headers]); if (url.includes("/prices")) return res(200, { currency: cur, prices: [{ grade: "f", price: 150 }, { grade: "vf", price: 180 }] }); if (url.includes("/issues")) return res(200, issues); throw new Error("net"); };
  L = live(nFetch("USD"));
  r = await check(wheat, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("live Numista: VF band price in USD, N# and credit, key in header", r.numista.value === 180 && r.numista.label === "VF · Numista" && r.numista.nId === 111 && nUrls[1][0].includes("types/111/issues/1/prices?currency=USD") && nUrls[0][1]["Numista-API-Key"] === "n");
  ok("live Numista: 2 requests counted, price never stored", r.counts.numista.used === 2 && [...L.k._map.keys()].every((k) => k.startsWith("count:")));
  L = live(nFetch("EUR"));
  r = await check(wheat, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("live Numista: non-USD answer refused", r.numista.status === "nomatch");
  L = live(nFetch("USD"));
  await L.k.put(`count:numista:${core.periodOf("numista", NOW)}`, "1989");
  r = await check(wheat, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("Numista stops before 2,000 a month", r.numista.status === "limit" && /Monthly/.test(r.numista.msg));
  NUMISTA_SERIES["lincoln-wheat"].numista = keep;
  // ---- 12-13: a series with no table fills itself on its first check (one search, U.S. only, kept) ----
  const morgan = { typeId: "morgan-dollar", year: 1878, mint: "CC", grade: "XF-45", gradeMode: "raw" };
  const sUrls = [];
  const search = { types: [{ id: 1492, title: "1 Dollar \"Morgan Dollar\"", issuer: { name: "United States" }, min_year: 1878, max_year: 1921 },
    { id: 9999, title: "1 Dollar Morgan (copy)", issuer: { name: "China" }, min_year: 1878, max_year: 1921 },
    { id: 287000, title: "1 Dollar Morgan Dollar (100th anniversary)", issuer: { name: "United States" }, min_year: 2021, max_year: 2021 }] };
  const mIssues = [{ id: 7, gregorian_year: 1878, mint_letter: "CC" }];
  const sFetch = (sr) => async (url) => { sUrls.push(url); if (url.includes("/prices")) return res(200, { currency: "USD", prices: [{ grade: "xf", price: 320 }] }); if (url.includes("/issues")) return res(200, mIssues); if (url.includes("types?q=")) return res(200, sr); throw new Error("net"); };
  L = live(sFetch(search));
  r = await check(morgan, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("self-fill: one search, picks the only U.S. type covering 1878, then the issue's XF price", r.numista.status === "ok" && r.numista.value === 320 && r.numista.nId === 1492 && sUrls[0].includes("types?q=Morgan") && r.counts.numista.used === 3);
  sUrls.length = 0;
  r = await check(morgan, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("self-fill: the type list is kept (no second search), prices still never stored", !sUrls.some((u) => u.includes("types?q=")) && r.numista.value === 320 && [...L.k._map.keys()].every((k) => k.startsWith("count:") || k.startsWith("ntype3:") || k.startsWith("nid1:")));
  L = live(sFetch({ types: [...search.types, { id: 1493, title: "1 Dollar \"Morgan Dollar\" (reverse of 1878)", issuer: { name: "United States" }, min_year: 1878, max_year: 1878 }] }));
  r = await check(morgan, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
  ok("self-fill: two U.S. types for the year = the lowest of the two, labeled (James 12-13)", r.numista.status === "ok" && /lowest of 2 kinds/.test(r.numista.label) && sUrls.some((u) => u.includes("types/1493/issues")));
  { // 12-13 James's real coins: commemoratives and other designs covering the same year are narrowed away
    const { narrowTypes, numistaTypeFor: nt } = await import("../lab/server/sources/numista.js");
    const fr = [{ id: 5, from: 1948, to: 1963, title: "½ Dollar Franklin Half Dollar" }, { id: 6, from: 1946, to: 1951, title: "½ Dollar Booker T. Washington Memorial" }];
    ok("narrow: 1951 Franklin skips the Booker T. Washington Memorial half", nt({ typeId: "franklin-half", year: 1951 }, fr) === 5);
    ok("narrow: Peace 1925 picks the Peace dollar over a Morgan; two real Peace types = none", nt({ typeId: "peace-dollar", year: 1921 }, [{ id: 1, from: 1878, to: 1921, title: "1 Dollar Morgan Dollar" }, { id: 2, from: 1921, to: 1935, title: "1 Dollar Peace Dollar" }]) === 2
      && nt({ typeId: "peace-dollar", year: 1925 }, [{ id: 2, from: 1921, to: 1935, title: "1 Dollar \"Peace Dollar\"" }, { id: 3, from: 1922, to: 1935, title: "1 Dollar \"Peace Dollar\" (low relief)" }]) === null);
    ok("narrow: Lincoln Memorial series keeps its own 'Memorial' title", narrowTypes([{ id: 9, from: 1959, to: 2008, title: "1 Cent Lincoln Memorial Cent" }], "Lincoln Memorial Cent").length === 1);
    const { titleFace } = await import("../lab/server/sources/numista.js");
    ok("face value: titles read right (1 Dollar, 10 Dollars, ½ Dollar, ¼ Dollar, 5 Cents, 1 Cent, 1 Dime, ½ Dime, 2½ Dollars)", [["1 Dollar \"Morgan Dollar\"", 1], ["10 Dollars \"1878 Half Eagle\" - Morgan Type", 10], ["½ Dollar \"Franklin\"", 0.5], ["¼ Dollar", 0.25], ["5 Cents \"Buffalo\"", 0.05], ["1 Cent", 0.01], ["1 Dime", 0.1], ["½ Dime", 0.05], ["2½ Dollars", 2.5], ["Trade Dollar", null]].every(([t, f]) => titleFace(t) === f));
    ok("face value: James's 1878 Morgan ($1) skips the $10 'Morgan Type' pattern", nt({ typeId: "morgan-dollar", year: 1878 }, [{ id: 1, from: 1878, to: 1921, title: "1 Dollar \"Morgan Dollar\"" }, { id: 2, from: 1878, to: 1878, title: "10 Dollars \"1878 Half Eagle\" - Morgan Type" }]) === 1);
    ok("face value: every series row carries its face value", Object.values(NUMISTA_SERIES).every((r) => r.face > 0));
    const urls = []; const yearOnly = async (url) => { urls.push(url); if (url.includes("/prices")) return res(200, { currency: "USD", prices: [{ grade: "xf", price: 320 }] }); if (url.includes("/issues")) return res(200, mIssues);
      if (url.includes("date=1878")) return res(200, search); return res(200, { types: [search.types[2]] }); };
    L = live(yearOnly);
    r = await check(morgan, { env: L.env, kv: L.k, fetch: L.fetchImpl, now: NOW });
    ok("year search: nothing kept covers 1878, one search for 1878 finds the Morgan, U.S. only", r.numista.value === 320 && urls.filter((u) => u.includes("types?q=")).length === 2 && urls.every((u) => !u.includes("types?q=") || u.includes("issuer=united-states")));
  }
  // fill-all route (12-13)
  L = live(sFetch(search));
  const lockEnv2 = { ...L.env, LAB_PASSCODE: "correct-horse-battery-9" };
  const ck = (await (await import("../lab/server/lock.js")).makePassCookie(lockEnv2, NOW)).split(";")[0];
  const fill = async () => (await handle(new Request("https://lab.example/api/numista-fill?go=1&json=1", { headers: { Cookie: ck } }), lockEnv2, { fetch: L.fetchImpl, now: NOW })).json();
  let fr = await fill(), runs = 1, searched = fr.filledNow + fr.noMatchNow.length;
  ok("fill-all: at most 20 searches per run (Cloudflare allows 50 calls)", searched === 20 && fr.more);
  while (fr.more && runs < 10) { fr = await fill(); runs++; searched += fr.filledNow + fr.noMatchNow.length; }
  ok("fill-all: finishes over a few runs, one search per series, counted, no prices kept", fr.done && fr.numistaUsedThisMonth === searched && [...L.k._map.keys()].every((k) => k.startsWith("count:") || k === "nfill3"));
  const html = await (await handle(new Request("https://lab.example/api/numista-fill?go=1", { headers: { Cookie: ck } }), lockEnv2, { fetch: L.fetchImpl, now: NOW })).text();
  { // storage calls count toward Cloudflare's 50-per-request limit: a run must use only a few
    L = live(sFetch(search)); let ops = 0; const k0 = L.k; const kc = { get: (a) => (ops++, k0.get(a)), put: (a, b, c) => (ops++, k0.put(a, b, c)), _map: k0._map };
    const e2 = { ...L.env, VL_KV: kc, LAB_PASSCODE: "correct-horse-battery-9" };
    await handle(new Request("https://lab.example/api/numista-fill?go=1&json=1", { headers: { Cookie: ck } }), e2, { fetch: L.fetchImpl, now: NOW });
    ok("fill-all: one run makes 20 searches + under 10 storage calls (" + ops + ")", ops < 10);
    L = live(sFetch(search));
  }
  const fr2 = await fill();
  ok("fill-all: a run after it's done looks nothing up again", fr2.filledNow === 0 && fr2.noMatchNow.length === 0 && fr2.numistaUsedThisMonth === searched && /"done":true/.test(html));

  { // 12-13 designations + the Numista audit
    const { designationNotes } = await import("../lab/server/sources/numista.js");
    ok("designations: FBL / SMS / RD get a 'plain price, usually lower' note; BN and plain coins none", /full-strike/.test(designationNotes({ fbl: true }).join()) && /Special Mint Set/.test(designationNotes({ sms: true }).join()) && /Red only/.test(designationNotes({ cuColor: "RD" }).join()) && !designationNotes({ cuColor: "BN" }).length && !designationNotes({}).length);
    { // James 12-13: a Full Bell Lines (or Red, or SMS) coin must still get a Numista price, never "skipped as a variety"
      const { lookup, precheck: pc } = await import("../lab/server/sources/numista.js");
      const keepF = NUMISTA_SERIES["franklin-half"].numista; NUMISTA_SERIES["franklin-half"].numista = [{ id: 5, from: 1948, to: 1963 }];
      const ff = async (url) => url.includes("/prices") ? res(200, { currency: "USD", prices: [{ grade: "unc", price: 25 }] }) : res(200, [{ id: 7, gregorian_year: 1951 }]);
      const fbl = { typeId: "franklin-half", year: 1951, mint: "", grade: "MS-64", fbl: true };
      const rF = await lookup(fbl, { env: { NUMISTA_KEY: "n" }, fetch: ff });
      ok("FBL Franklin: still priced (plain price) with the 'usually lower' note", pc(fbl) === null && rF.status === "ok" && rF.value === 25 && /full-strike/.test(rF.note));
      NUMISTA_SERIES["franklin-half"].numista = keepF;
    }
    const A = await import("../lab/server/audit.js");
    const ser = { types: [{ id: 1492, title: "1 Dollar \"Morgan Dollar\"", issuer: { name: "United States" }, min_year: 1878, max_year: 1921 }, { id: 2, title: "1 Dollar \"Peace Dollar\"", issuer: { name: "United States" }, min_year: 1921, max_year: 1935 }] };
    const morganIss = [{ gregorian_year: 1878, comment: "1st reverse" }, { gregorian_year: 1878, comment: "2nd reverse" }, { gregorian_year: 1878, comment: "3rd reverse" }, { gregorian_year: 1878, mint_letter: "CC" }, { gregorian_year: 1880, mint_letter: "O" }, { gregorian_year: 1880, mint_letter: "O", comment: "80 over 79" }, { gregorian_year: 1881 }, { gregorian_year: 1881 }];
    let calls = 0;
    const af = async (url) => { calls++; if (url.includes("types?q=")) return res(200, ser); if (url.includes("types/1492/issues")) return res(200, morganIss); return res(200, []); };
    L = live(af);
    const e3 = { ...L.env, LAB_PASSCODE: "correct-horse-battery-9" };
    const run = async () => (await handle(new Request("https://lab.example/api/numista-audit?go=1", { headers: { Cookie: ck } }), e3, { fetch: L.fetchImpl, now: NOW })).text();
    let page = await run(), runs = 1;
    while (/Checking Numista/.test(page) && runs < 20) { page = await run(); runs++; }
    ok("audit: runs in batches of 20 and finishes with a report", runs > 1 && /Copy report/.test(page) && /NUMISTA AUDIT/.test(page));
    const used = (await core.counts(L.k, NOW)).numista.used;
    ok("audit: every call counted, nothing priced, kept 7 days", used === calls && ![...L.k._map.keys()].some((k) => /price/.test(k)));
    const line = page.split("\n").filter((l) => /morgan-dollar|1880-O|1881|VAR 1878\|8 Tail/.test(l)).join("\n");
    ok("audit: Morgan line, 1881 two plain issues = LOWEST, 1880-O plain still ok, 1878 8TF variety mapped", /## morgan-dollar/.test(line) && /LOWEST 1881/.test(line) && !/SPLIT 1880-O|LOWEST 1880-O/.test(line) && /VAR 1878\|8 Tail Feathers -&gt; issue: 1st reverse/.test(line));
    const again = calls; page = await run();
    ok("audit: opening it again uses no lookups", calls === again && /Copy report/.test(page));
  }
  { // 12-13 kind picker: the lowest-of answer lists the kinds (with mintages); a picked kind prices only that one
    const { lookup } = await import("../lab/server/sources/numista.js");
    const keepL = NUMISTA_SERIES["lincoln-memorial-copper"].numista; NUMISTA_SERIES["lincoln-memorial-copper"].numista = [{ id: 42, from: 1959, to: 1982 }];
    const iss = [{ id: 11, gregorian_year: 1960, comment: 'Large date, high "9"', mintage: 586405000 }, { id: 12, gregorian_year: 1960, comment: 'Small date, low "9"', mintage: 2075000 }];
    const urls = []; const f = async (url) => { urls.push(url); return url.includes("/prices") ? res(200, { currency: "USD", prices: [{ grade: "vf", price: url.includes("issues/12/") ? 3 : 0.1 }] }) : res(200, iss); };
    const base = { typeId: "lincoln-memorial-copper", year: 1960, grade: "VF-20" };
    const r1 = await lookup(base, { env: { NUMISTA_KEY: "n" }, fetch: f });
    ok("kind picker: lowest-of answer lists both kinds with mintages", r1.kinds && r1.kinds.length === 2 && r1.kinds[0].mintage === 586405000 && r1.kindDate === "1960" && r1.value === 0.1);
    urls.length = 0;
    const r2 = await lookup({ ...base, nkind: 12 }, { env: { NUMISTA_KEY: "n" }, fetch: f });
    ok("kind picker: a picked kind prices only that kind (fewer lookups), says which", r2.value === 3 && r2.pickedKind === 'Small date, low "9"' && !/lowest/.test(r2.label) && urls.filter((u) => u.includes("/prices")).length === 1 && r2.kinds.length === 2);
    const r3 = await lookup({ ...base, nkind: 999 }, { env: { NUMISTA_KEY: "n" }, fetch: f });
    ok("kind picker: a stale pick falls back to the lowest", r3.value === 0.1 && /lowest of 2/.test(r3.label));
    NUMISTA_SERIES["lincoln-memorial-copper"].numista = keepL;
  }
  { // 12-13 chunk 1: design programs (each design is its own Numista type; the coin's design picks it)
    const N = await import("../lab/server/sources/numista.js");
    const list = [
      { id: 501, from: 1999, to: 1999, title: '¼ Dollar "Delaware State Quarter"' },
      { id: 502, from: 1999, to: 1999, title: '¼ Dollar "Pennsylvania State Quarter"' },
      { id: 503, from: 1999, to: 1999, title: '¼ Dollar "Delaware State Quarter" (Silver Proof)' },
      { id: 504, from: 2025, to: 2025, title: '¼ Dollar "Zitkala-Ša"' },
    ];
    const q = (year, variety, metal) => N.designTypesFor({ typeId: "state-quarter", year, variety, metal }, list);
    ok("designs: the design name picks its type; the silver proof type is set aside for a clad coin", q(1999, "Delaware").map((t) => t.id).join() === "501");
    ok("designs: no design, or a design not in the list, = no type", !q(1999, "").length && !q(1999, "Georgia").length);
    ok("designs: accents and dashes don't matter (Zitkala-Sa)", N.designTypesFor({ typeId: "women-quarter", year: 2025, variety: "Zitkala-Sa" }, list).map((t) => t.id).join() === "504");
    const pres = [{ id: 601, from: 2012, to: 2012, title: '1 Dollar "Grover Cleveland - 22nd President"' }, { id: 602, from: 2012, to: 2012, title: '1 Dollar "Grover Cleveland - 24th President"' }];
    ok("designs: Cleveland's first and second terms pick 22nd and 24th", N.designTypesFor({ typeId: "presidential-dollar", year: 2012, variety: "Grover Cleveland (first term)" }, pres).map((t) => t.id).join() === "601"
      && N.designTypesFor({ typeId: "presidential-dollar", year: 2012, variety: "Grover Cleveland (second term)" }, pres).map((t) => t.id).join() === "602");
    ok("designs: precheck asks for the design when none is picked", /Pick the coin's design/.test((N.precheck({ typeId: "state-quarter", year: 1999, grade: "VF-20" }) || {}).msg || "") && N.precheck({ typeId: "state-quarter", year: 1999, grade: "VF-20", variety: "Delaware" }) === null);
    const kv = core.memoryKV(), urls = [];
    const iss = [{ id: 71, gregorian_year: 1999, mint_letter: "D" }, { id: 72, gregorian_year: 1999 }, { id: 73, gregorian_year: 1999, mint_letter: "S", comment: "Proof" }];
    const f = async (url) => { urls.push(url); if (url.includes("types?")) return res(200, { count: 3, types: [...list.slice(0, 3)].map((t) => ({ id: t.id, title: t.title, min_year: t.from, max_year: t.to, issuer: { name: "United States" } })) });
      if (url.includes("/prices")) return res(200, { currency: "USD", prices: [{ grade: "vf", price: url.includes("issues/71/") ? 0.5 : 9 }] }); return res(200, iss); };
    const coin = { typeId: "state-quarter", year: 1999, mint: "D", grade: "VF-20", variety: "Delaware" };
    const r1 = await N.lookup(coin, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("designs: a 1999-D Delaware gets the plain 1999-D issue of its own type (design isn't read as a variety)", r1.status === "ok" && r1.value === 0.5 && /types\/501\/issues/.test(urls.join(" ")));
    urls.length = 0;
    await N.lookup(coin, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("designs: the series list is kept, so the next check doesn't search", !urls.some((u) => u.includes("types?")));
    urls.length = 0;
    const r3 = await N.lookup({ ...coin, variety: "Georgia" }, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    const firstTry = urls.filter((u) => u.includes("types?")), byName = firstTry.some((u) => /q=Georgia&/.test(u) && /date=1999/.test(u));
    urls.length = 0;
    await N.lookup({ ...coin, variety: "Georgia" }, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("designs: a design missing from the list is searched by name once, then never again", r3.status === "nomatch" && firstTry.length === 1 && byName && !urls.some((u) => u.includes("types?")));
    const H = await import("../lab/server/handle.js");
    const rep = H.designReport({ "state-quarter": list });
    ok("designs: the report counts matches and lists the misses", /state-quarter: 2 of 50 designs match one type/.test(rep) && /NONE 1999 New Jersey/.test(rep) && /not searched yet/.test(rep));
    // 12-13 design report fixes
    const wa = [645, 644, 646].map((id, i) => ({ id, from: 2007, to: 2007, title: `¼ Dollar "Washington Quarter" (${["Washington", "Montana", "Idaho"][i]})` }));
    ok("designs: 2007 Washington reads the bracket part only (every title says Washington Quarter)", N.designTypesFor({ typeId: "state-quarter", year: 2007, variety: "Washington" }, wa).map((t) => t.id).join() === "645");
    const parks = [{ id: 801, from: 2018, to: 2018, title: '¼ Dollar "Washington Quarter" (Apostle Islands National Lakeshore, Wisconsin)' },
      { id: 802, from: 2018, to: 2018, title: '¼ Dollar "Washington Quarter" (Apostle Islands National Lakeshore, Wisconsin) - Silver Proof' },
      { id: 803, from: 2018, to: 2018, title: '¼ Dollar "Washington Quarter" (Apostle Islands National Lakeshore - 5 oz Bullion)' }];
    ok("designs: the silver proof and 5 oz types are set aside for a clad parks quarter", N.designTypesFor({ typeId: "atb-quarter", year: 2018, variety: "Apostle Islands", metal: "Clad" }, parks).map((t) => t.id).join() === "801");
    ok("designs: the 5 oz series keeps only the 5 oz type", N.designTypesFor({ typeId: "atb-5oz", year: 2018, variety: "Apostle Islands" }, parks).map((t) => t.id).join() === "803");
    ok("designs: the Hawaiian okina doesn't matter (Edith Kanakaʻole)", N.designTypesFor({ typeId: "women-quarter", year: 2023, variety: "Edith Kanaka'ole" }, [{ id: 9, from: 2023, to: 2023, title: '¼ Dollar "Washington Quarter" (Edith Kanakaʻole)' }]).length === 1);
    // Look-alike types (same title): the one with a plain year + mint issue wins; both having one = no value.
    const twin = [{ id: 911, from: 2022, to: 2022, title: '¼ Dollar "Washington Quarter" (Maya Angelou)' }, { id: 912, from: 2022, to: 2022, title: '¼ Dollar "Washington Quarter" (Maya Angelou)' }];
    const tkv = core.memoryKV(); await tkv.put(N.STORE_DESIGN + "women-quarter", JSON.stringify(twin));
    const tf = (proofOnly) => async (url) => url.includes("/prices") ? res(200, { currency: "USD", prices: [{ grade: "xf", price: url.includes("types/911/") ? 1 : 2 }] })
      : url.includes("types/911/") ? res(200, [{ id: 1, gregorian_year: 2022, mint_letter: "D" }]) : res(200, proofOnly ? [{ id: 2, gregorian_year: 2022, mint_letter: "S", comment: "Proof" }] : [{ id: 2, gregorian_year: 2022, mint_letter: "D" }]);
    const mc = { typeId: "women-quarter", year: 2022, mint: "D", grade: "XF-40", variety: "Maya Angelou" };
    const t1 = await N.lookup(mc, { env: { NUMISTA_KEY: "n" }, fetch: tf(true), kv: tkv });
    const t2 = await N.lookup(mc, { env: { NUMISTA_KEY: "n" }, fetch: tf(false), kv: tkv });
    ok("designs: a look-alike proof-only type drops out; two look-alikes that both have the coin = no value", t1.status === "ok" && t1.value === 1 && t2.status === "nomatch" && /2 coin types/.test(t2.msg));
    // 2009 Lincoln cents: one Numista type, the design named in the issue notes.
    const lkv = core.memoryKV(); await lkv.put(N.STORE_DESIGN + "lincoln-bicentennial", JSON.stringify([{ id: 950, from: 2009, to: 2009, title: '1 Cent "Lincoln Bicentennial"' }]));
    await lkv.put(N.STORE_DESIGN + "lincoln-bicentennial" + N.DESIGN_TRIED, JSON.stringify(["formative years|2009"]));
    const lf = async (url) => url.includes("/prices") ? res(200, { currency: "USD", prices: [{ grade: "xf", price: url.includes("issues/22/") ? 0.3 : 5 }] })
      : res(200, [{ id: 21, gregorian_year: 2009, mint_letter: "D", comment: "Birth and Early Childhood" }, { id: 22, gregorian_year: 2009, mint_letter: "D", comment: "Formative Years" }]);
    const l1 = await N.lookup({ typeId: "lincoln-bicentennial", year: 2009, mint: "D", grade: "XF-40", variety: "Formative Years" }, { env: { NUMISTA_KEY: "n" }, fetch: lf, kv: lkv });
    ok("designs: one type for all four 2009 cents: the issue note naming the design is priced", l1.status === "ok" && l1.value === 0.3);
  }
  { // 12-13 type facts route: 2 lookups per type, readable report
    const H = await import("../lab/server/handle.js");
    const kv = core.memoryKV(), urls = [];
    const f = async (u) => { urls.push(u); return u.includes("/issues") ? res(200, [{ gregorian_year: 2022, mint_letter: "S", is_proof: true, comment: "Silver proof" }]) : res(200, { title: "¼ Dollar Maya Angelou", composition: { text: "Silver (.999)" }, weight: 6.343, min_year: 2022, max_year: 2022 }); };
    const out = await H.handle(new Request("https://lab.example/api/numista-types?ids=314278,315129&go=1", { headers: { Cookie: ck } }), { SOURCES: "live", NUMISTA_KEY: "n", PCGS_TOKEN: "t", VL_KV: kv, LAB_PASSCODE: "correct-horse-battery-9" }, { fetch: f, now: NOW });
    const txt = await out.text();
    ok("type facts: 2 types = 4 lookups, report shows metal and proof issues", urls.length === 4 && /Silver \(\.999\)/.test(txt) && /2022-S PROOF/.test(txt));
  }
  { // 12-13 chunk 2: commemoratives: Numista's designs for the year, the user picks one
    const N = await import("../lab/server/sources/numista.js");
    const T = (id, title, y = 1986) => ({ id, title, min_year: y, max_year: y, issuer: { name: "United States" } });
    const year = [T(1, '½ Dollar "Statue of Liberty Centennial"'), T(2, '½ Dollar "Kennedy Half Dollar"', 1964), T(3, '1 Dollar "Statue of Liberty Centennial"'), T(4, '5 Dollars "Statue of Liberty Centennial"'), T(5, '1 Dollar "American Silver Eagle"'), T(6, '½ Dollar "Another 1986 Design"')];
    year[1].max_year = 2026;
    const urls = [], kv = core.memoryKV();
    const f = async (u) => { urls.push(u); if (u.includes("types?")) return res(200, { count: year.length, types: year });
      if (u.includes("/prices")) return res(200, { currency: "USD", prices: [{ grade: "unc", price: 12 }] });
      return res(200, [{ id: 31, gregorian_year: 1986, mint_letter: "D" }, { id: 32, gregorian_year: 1986, mint_letter: "S", is_proof: true }]); };
    const half = { typeId: "commem-half-clad", year: 1986, mint: "D", grade: "MS-63" };
    ok("commems: precheck lets them through (the designs come back to pick from)", N.precheck(half) === null);
    const r1 = await N.lookup(half, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("commems: no pick = no value, Numista's half-dollar designs for the year listed (Kennedy and other face values left out)", r1.status === "nomatch" && r1.designs.map((d) => d.id).join() === "1,6" && r1.designs[0].name === "Statue of Liberty Centennial" && /2 designs for 1986/.test(r1.msg));
    urls.length = 0;
    const r2 = await N.lookup({ ...half, ndesign: 1 }, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("commems: a picked design prices its plain year + mint issue; the year's list is kept (no new search)", r2.status === "ok" && r2.value === 12 && r2.pickedDesign === "Statue of Liberty Centennial" && r2.designs.length === 2 && !urls.some((u) => u.includes("types?")));
    const r3 = await N.lookup({ ...half, variety: "Statue of Liberty" }, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("commems: the coin's own design text naming exactly one design picks it", r3.status === "ok" && r3.pickedDesign === "Statue of Liberty Centennial");
    const r4 = await N.lookup({ ...half, ndesign: 999 }, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("commems: a stale pick is ignored (back to the list)", r4.status === "nomatch" && r4.designs.length === 2);
    const d1 = await N.lookup({ typeId: "silver-commem-dollar", year: 1986, grade: "MS-63", mint: "S" }, { env: { NUMISTA_KEY: "n" }, fetch: f, kv: core.memoryKV() });
    ok("commems: dollars list the $1 design only (the Silver Eagle is never a commemorative)", d1.designs && d1.designs.map((d) => d.id).join() === "3");
    const g1 = await N.lookup({ typeId: "commem-gold-5", year: 1986, grade: "MS-63", mint: "W" }, { env: { NUMISTA_KEY: "n" }, fetch: f, kv: core.memoryKV() });
    ok("commems: $5 gold lists the $5 design, with one design still asking for the pick", g1.status === "nomatch" && g1.designs.map((d) => d.id).join() === "4" && /one 1986 design/.test(g1.msg));
    ok("commems: the design name comes from the bracket or the quotes", N.designLabel('¼ Dollar "Washington Quarter" (Hot Springs - 5 oz Bullion)') === "Hot Springs - 5 oz Bullion" && N.designLabel('½ Dollar "Oregon Trail Memorial"') === "Oregon Trail Memorial");
  }
  { // review 12-13: a broken lookup answers "couldn't be reached"; a reused PCGS answer follows a grade edit
    const k = core.memoryKV();
    const boom = async (u) => (u.includes("pcgs") ? res(200, { PCGSNo: "7172", CertNo: "45123987", Name: "1881-S $1", Grade: "MS63", PriceGuideValue: 175 }) : res(200, []));
    const env = { SOURCES: "live", VL_KV: k, PCGS_TOKEN: "t", NUMISTA_KEY: "n" };
    const coin = { typeId: "morgan-dollar", year: 1881, mint: "S", grade: "MS-63", gradeMode: "cert", service: "PCGS", cert: "45123987" };
    await k.put("nfill3", "{broken"); // a damaged stored record makes the Numista lookup throw
    const r1 = await check(coin, { env, kv: k, fetch: boom, now: NOW });
    ok("review: the check still answers when a source breaks (Numista 'couldn't be reached', PCGS fine)", r1.pcgs.status === "ok" && r1.numista.status === "unreachable");
    const r2 = await check({ ...coin, grade: "MS-64" }, { env, kv: k, fetch: async () => { throw new Error("net"); }, now: NOW + 1000 });
    ok("review: a reused PCGS answer re-reads the coin's grade (slab MS63, coin now MS-64)", r2.pcgs.reused && r2.pcgs.gradeDiffers === true && r1.pcgs.gradeDiffers === false);
  }
  { // James 12-13: Numista lists kept 7 days, matched type numbers kept forever; old lists deleted by a cleanup link
    const N = await import("../lab/server/sources/numista.js");
    const kv = core.memoryKV(), urls = [];
    const list = [{ id: 501, title: '¼ Dollar "Washington Quarter" (Delaware)', min_year: 1999, max_year: 1999, issuer: { name: "United States" } }];
    const f = async (u) => { urls.push(u); if (u.includes("types?")) return res(200, { count: 1, types: list });
      if (u.includes("/prices")) return res(200, { currency: "USD", prices: [{ grade: "vf", price: 0.5 }] }); return res(200, [{ id: 71, gregorian_year: 1999, mint_letter: "D" }]); };
    const coin = { typeId: "state-quarter", year: 1999, mint: "D", grade: "VF-20", variety: "Delaware" };
    await N.lookup(coin, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    const listKey = N.STORE_DESIGN + "state-quarter", idKey = [...kv._map.keys()].find((k) => k.startsWith(N.STORE_IDS));
    ok("7-day rule: the list is kept 7 days; the matched type number is kept with no end date (numbers only)", kv._ttl.get(listKey) === 7 * 86400 && idKey && !kv._ttl.has(idKey) && !/Delaware|Dollar/.test(kv._map.get(idKey)));
    kv._map.delete(listKey); urls.length = 0; // the week is over
    const r = await N.lookup(coin, { env: { NUMISTA_KEY: "n" }, fetch: f, kv });
    ok("7-day rule: after the list expires, the kept type number prices the coin with no new search", r.status === "ok" && r.value === 0.5 && !urls.some((u) => u.includes("types?")));
    const H = await import("../lab/server/handle.js");
    const L2 = live(f), e2 = { ...L2.env, LAB_PASSCODE: "correct-horse-battery-9" };
    for (const k of ["nfill2", "ntype2:morgan-dollar", "ndesign3:state-quarter", "npick1:commem-half-clad:1986", "nfill3", "nid1:x"]) await L2.k.put(k, "[]");
    const out = await (await H.handle(new Request("https://lab.example/api/numista-cleanup?go=1", { headers: { Cookie: ck } }), e2, { fetch: f, now: NOW })).text();
    ok("cleanup link deletes only the old lists (new lists and kept numbers stay), no lookups", /Done/.test(out) && [...L2.k._map.keys()].filter((k) => !k.startsWith("count:")).sort().join() === "nfill3,nid1:x");
  }
  // ---- routes and the lock ----
  const req = (u, h = {}, init = {}) => new Request("https://lab.example" + u, { headers: h, ...init });
  let out = await handle(req("/api/check?cert=45123987&grade=MS-63&typeId=morgan-dollar&year=1881&mint=S"), { SOURCES: "sample" });
  let body = await out.json();
  ok("test link: GET /api/check works in sample mode before the lock is set up", out.status === 200 && body.pcgs.status === "ok" && body.sample);
  out = await handle(req("/api/check", { "Content-Type": "application/json" }, { method: "POST", body: JSON.stringify({ coin: raw }) }), { SOURCES: "sample" });
  ok("POST /api/check works", out.status === 200 && (await out.json()).numista.status === "ok");
  ok("live mode with no lock: refuses everything", (await handle(req("/api/counts"), { SOURCES: "live", VL_KV: core.memoryKV(), PCGS_TOKEN: "t" })).status === 503);
  const lockEnv = { SOURCES: "live", VL_KV: core.memoryKV(), PCGS_TOKEN: "t", ACCESS_TEAM: "t.cloudflareaccess.com", ACCESS_AUD: "aud1" };
  ok("lock on, not signed in: 403", (await handle(req("/api/counts"), lockEnv)).status === 403);
  // A real RS256 token signed by a stand-in for Cloudflare Access.
  const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
  const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
  const sign = async (claims) => { const h = b64({ alg: "RS256", kid: "k1" }), p = b64(claims); const s = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(h + "." + p)); return h + "." + p + "." + Buffer.from(s).toString("base64url"); };
  const certs = async (u) => (u === "https://t.cloudflareaccess.com/cdn-cgi/access/certs" ? res(200, { keys: [jwk] }) : res(404, {}));
  _resetKeys();
  const good = await sign({ aud: ["aud1"], iss: "https://t.cloudflareaccess.com", exp: NOW / 1000 + 600 });
  out = await handle(req("/api/counts", { "Cf-Access-Jwt-Assertion": good }), lockEnv, { fetch: certs, now: NOW });
  ok("lock on, signed in: answers", out.status === 200);
  const wrongAud = await sign({ aud: ["other"], iss: "https://t.cloudflareaccess.com", exp: NOW / 1000 + 600 });
  const expired = await sign({ aud: ["aud1"], iss: "https://t.cloudflareaccess.com", exp: NOW / 1000 - 1 });
  const forged = good.slice(0, -4) + "AAAA";
  const st = async (t) => (await handle(req("/api/counts", { "Cf-Access-Jwt-Assertion": t }), lockEnv, { fetch: certs, now: NOW })).status;
  ok("lock: wrong app, expired or forged sign-in refused", (await st(wrongAud)) === 403 && (await st(expired)) === 403 && (await st(forged)) === 403);
  ok("live mode with no counter storage: refuses", (await handle(req("/api/counts", { "Cf-Access-Jwt-Assertion": good }), { ...lockEnv, VL_KV: undefined }, { fetch: certs, now: NOW })).status === 503);
  // ---- passcode lock (12-12) ----
  const LK = await import("../lab/server/lock.js");
  const passEnv = { SOURCES: "live", VL_KV: core.memoryKV(), PCGS_TOKEN: "t", LAB_PASSCODE: "correct-horse-battery-9" };
  ok("passcode: right one accepted, wrong or empty refused", await LK.passcodeRight("correct-horse-battery-9", passEnv) && !(await LK.passcodeRight("correct-horse-battery-8", passEnv)) && !(await LK.passcodeRight("", passEnv)));
  ok("passcode: shorter than 12 counts as not set up (live refuses)", !LK.passcodeSet({ LAB_PASSCODE: "short" }) && (await handle(req("/api/counts"), { ...passEnv, LAB_PASSCODE: "short" })).status === 503);
  const cookie = (await LK.makePassCookie(passEnv, NOW)).split(";")[0];
  ok("passcode cookie: HttpOnly, Secure, about a year", /HttpOnly; Secure; SameSite=Lax/.test(await LK.makePassCookie(passEnv, NOW)) && /Max-Age=34560000/.test(await LK.makePassCookie(passEnv, NOW)));
  ok("passcode: no cookie gets 403, good cookie answers", (await handle(req("/api/counts"), passEnv, { now: NOW })).status === 403 && (await handle(req("/api/counts", { Cookie: "x=1; " + cookie }), passEnv, { now: NOW })).status === 200);
  const forgedC = cookie.replace(/\.(\d+)\./, (m, d) => "." + (Number(d) + 1) + ".");
  ok("passcode: forged, expired or old-passcode cookie refused", (await handle(req("/api/counts", { Cookie: forgedC }), passEnv, { now: NOW })).status === 403
    && (await handle(req("/api/counts", { Cookie: cookie }), passEnv, { now: NOW + 401 * 86400000 })).status === 403
    && (await handle(req("/api/counts", { Cookie: cookie }), { ...passEnv, LAB_PASSCODE: "a-brand-new-passcode-1" }, { now: NOW })).status === 403);
  ok("candidates route: sample mode refuses (needs the real key)", (await handle(req("/api/numista-candidates?go=1"), { SOURCES: "sample" })).status === 400);
  ok("no keys or tokens in the server files", !/(PCGS_TOKEN|NUMISTA_KEY)\s*[=:]\s*["'][^"']{6,}/.test(["handle.js", "core.js", "lock.js", "site.js", "wrangler.toml", "sources/pcgs.js", "sources/numista.js"].map((f) => fs.readFileSync(require("path").join(__dirname, "../lab/server", f), "utf8")).join("\n")));
})().catch((e) => { console.log("FAIL crashed: " + e.message); console.log(e.stack); });
