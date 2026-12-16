/* Step 18 (idea 113): the Melt table. A page of common silver coins with today's melt at the silver price from Home / Options.
   Nothing is saved. Only coins whose silver weight the app already knows (the catalog's standard 90%, 40% and 35% weights) are listed; others are left off. */
const MELT_GROUPS = [
  ["Dimes", ["barber-dime", "mercury-dime", "roosevelt-silver"]],
  ["Quarters", ["barber-quarter", "standing-liberty-quarter", "washington-silver"]],
  ["Half dollars", ["barber-half", "walking-liberty-half", "franklin-half", "kennedy-90", "kennedy-40"]],
  ["Dollars", ["morgan-dollar", "peace-dollar", "ike-40"]],
  ["Nickels", ["jefferson-war-nickel"]],
];
// Gold view (same idea): only types with one fixed gold weight. Early gold whose weight changes by year is left off.
const MELT_GOLD_GROUPS = [
  ["Gold dollars", ["gold-dollar", "gold-3"]],
  ["Quarter eagles ($2.50)", ["liberty-2-5", "indian-2-5"]],
  ["Half eagles ($5)", ["liberty-5", "indian-5"]],
  ["Eagles ($10)", ["liberty-10", "indian-10"]],
  ["Double eagles ($20)", ["liberty-20", "saint-gaudens-20"]],
  ["Modern bullion", ["gold-eagle-1", "gold-eagle-half", "gold-eagle-quarter", "gold-eagle-tenth", "gold-buffalo", "gold-buffalo-half", "gold-buffalo-quarter", "gold-buffalo-tenth"]],
];
// Gold from other mints and bars (not catalog types, so a small table here). "oz" = pure gold ounces, or "g" + "fine" = grams × fineness. Sources are listed in the PR.
const OZ_G = 31.1034768; // grams in a troy ounce
const meltOz = (r) => (r.oz != null ? r.oz : (r.g * r.fine) / OZ_G);
const gB = (g) => ({ name: g + " gram gold bar", g, fine: 0.9999, d: "assumes .9999 fine" });
const GOLD_WORLD_TOP = [
  ["Canadian Gold Maple Leaf", [["1/20 oz", 0.05], ["1/10 oz", 0.1], ["1/4 oz", 0.25], ["1/2 oz", 0.5], ["1 oz", 1]].map(([n, oz]) => ({ name: "Maple Leaf " + n, oz, d: "99.99% gold" }))],
  ["South African Krugerrand", [["1/10 oz", 0.1, "3.393 g"], ["1/4 oz", 0.25, "8.483 g"], ["1/2 oz", 0.5, "16.965 g"], ["1 oz", 1, "33.931 g"]].map(([n, oz, w]) => ({ name: "Krugerrand " + n, oz, d: "pure gold, 22-carat coin weighs " + w }))],
  ["Austrian Gold Philharmonic", [["1/10 oz", 0.1], ["1/4 oz", 0.25], ["1/2 oz", 0.5], ["1 oz", 1]].map(([n, oz]) => ({ name: "Philharmonic " + n, oz, d: "99.99% gold" }))],
  ["British Gold Britannia", [["1/10 oz", 0.1], ["1/4 oz", 0.25], ["1/2 oz", 0.5], ["1 oz", 1]].map(([n, oz]) => ({ name: "Britannia " + n, oz, d: "99.99% gold" }))],
  ["Gold bars", [1, 5, 10, 20, 50, 100].map(gB).concat([{ name: "1 oz gold bar", oz: 1, d: "1 oz fine gold" }])],
];
const GOLD_WORLD_MORE = [
  ["British Sovereign", [{ name: "Sovereign", oz: 0.2354, d: "22-carat, 7.322 g pure gold" }, { name: "Half Sovereign", oz: 0.1177, d: "half a Sovereign" }]],
  ["Mexican Centenario", [["50 peso", 37.5], ["20 peso", 15], ["10 peso", 7.5], ["5 peso", 3.75], ["2½ peso", 1.875], ["2 peso", 1.5]].map(([n, g]) => ({ name: "Centenario " + n, g, fine: 1, d: g + " g pure gold (.900 coin)" }))],
  ["Chinese Gold Panda", [1, 3, 8, 15, 30].map((g) => ({ name: g + " gram Gold Panda", g, fine: 0.999, d: ".999 fine" }))],
  ["Australian Gold Kangaroo", [["1/10 oz", 0.1], ["1/4 oz", 0.25], ["1/2 oz", 0.5], ["1 oz", 1]].map(([n, oz]) => ({ name: "Kangaroo " + n, oz, d: "99.99% gold" }))],
  ["Large bars", [{ name: "10 oz gold bar", oz: 10, d: "10 oz fine gold" }, { name: "1 kilo gold bar", g: 1000, fine: 0.9999, d: "assumes .9999 fine" }]],
  ["20 franc coins (French, Swiss)", [{ name: "20 francs gold", oz: 0.1866, d: ".900 fine, 5.805 g pure gold" }]],
];
let meltCalc = { g: "", p: "0.9999" };
const ozTxt = (o) => (+o.toFixed(4)).toString();
function meltCalcOut() {
  const spot = spotPerOz("gold"), g = parseFloat(meltCalc.g), p = parseFloat(meltCalc.p);
  if (!(g > 0)) return `<span class="muted">Type the grams to see the melt value.</span>`;
  if (!(p > 0 && p <= 1)) return `<span class="muted">Purity should be a number from 0 to 1, like 0.9999 or 0.9.</span>`;
  const oz = (g * p) / OZ_G;
  if (spot == null) return `${ozTxt(oz)} oz pure gold. <span class="muted">Set the gold price in Options to see the value.</span>`;
  return `<div style="font-size:1.5em;font-weight:700">${money(oz * spot, "$0.00")}</div><div class="small muted">melt value · ${ozTxt(oz)} oz pure gold × ${money(spot, "$0.00")}</div>`;
}
function meltWorldGroups(list, gold) {
  const spot = spotPerOz("gold");
  return list.map(([label, rows]) => `<h2>${esc(label)}</h2><div class="card">${rows.map((r) => { const oz = meltOz(r); return `<div class="rowline"><span>${esc(r.name)}<div class="small muted">${ozTxt(oz)} oz gold · ${esc(r.d)}</div></span><span class="num">${spot == null ? `<span class="muted small">no price</span>` : money(oz * spot, "$0.00")}</span></div>`; }).join("")}</div>`).join("");
}
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id !== "meltGrams" && el.id !== "meltPurity") return;
  meltCalc[el.id === "meltGrams" ? "g" : "p"] = el.value;
  const o = document.getElementById("meltCalcOut"); if (o) o.innerHTML = meltCalcOut();
});
let meltMetal = "silver"; // which view is open; resets to silver when the app reloads
// The silver share, read from the catalog weight (so it can never disagree with it): the app's 90%, 40% and 35% weights.
function meltPercent(t) {
  if (t.melt === "gold") return t.family === "American Gold Eagle" ? "" : "90%"; // bullion coins show their gold ounces instead
  if ([AG.dime, AG.quarter, AG.half, AG.dollar].includes(t.oz)) return "90%";
  if ([AG.half40, AG.ike40].includes(t.oz)) return "40%";
  if (t.oz === AG.warNickel) return "35%";
  return "";
}
function meltRows(metal) {
  const gold = metal === "gold";
  return (gold ? MELT_GOLD_GROUPS : MELT_GROUPS).map(([label, ids]) => ({
    label,
    rows: ids.map((id) => TYPE_BY_ID[id]).filter((t) => t && t.melt === (gold ? "gold" : "silver") && t.oz > 0 && (gold || meltPercent(t))),
  })).filter((g) => g.rows.length);
}
function viewMelt() {
  const gold = meltMetal === "gold", m = gold ? "gold" : "silver";
  const spot = spotPerOz(m);
  const groups = meltRows(m);
  const yrs = (t) => (t.start === t.end ? "" + t.start : t.start + "–" + t.end);
  const body = groups.map((g) => `<h2>${esc(g.label)}</h2><div class="card">${g.rows.map((t) => `<div class="rowline"><span>${esc(t.name)}<div class="small muted">${esc(yrs(t))} · ${gold && !meltPercent(t) ? t.oz + " oz gold" : meltPercent(t) + " " + m + " · " + t.oz.toFixed(4) + " oz"}</div></span><span class="num">${spot == null ? `<span class="muted small">no price</span>` : money(t.oz * spot, "$0.00")}</span></div>`).join("")}</div>`).join("");
  return `<button class="link-btn" data-go="home">← My Cabinet</button>
    <h1>Melt table</h1>
    <div class="chips" role="group" aria-label="Metal">${["silver", "gold"].map((k) => `<button class="chip ${k === m ? "on" : ""}" data-act="meltMetal" data-v="${k}" aria-pressed="${k === m}">${k === "gold" ? "Gold" : "Silver"}</button>`).join("")}</div>
    <div class="card small">${spot == null
      ? `Set the ${m} price first: <button class="link-btn" data-go="options">Options › Spot prices</button>.`
      : `Melt for one coin at ${m} <b>${money(spot, "$0.00")}</b> per ounce (the price on Home). Change it in <button class="link-btn" data-go="options">Options</button>.`}
      <div class="muted" style="margin-top:4px">Melt = pure ${m} ounces × the price. It is what the metal is worth, not what a collector pays. Only coins whose ${m} weight the app knows are listed.</div></div>
    ${gold ? `<div class="small muted" style="text-transform:uppercase;letter-spacing:.05em;margin-top:14px"><b>American gold</b></div>` : ""}
    ${body}
    ${gold ? `<div class="small muted" style="text-transform:uppercase;letter-spacing:.05em;margin-top:18px"><b>Popular world gold</b></div><h2>Gram calculator</h2><div class="card"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="f"><span>Grams</span><input id="meltGrams" type="text" inputmode="decimal" value="${esc(meltCalc.g)}" placeholder="e.g. 7.5" autocomplete="off"></label><label class="f"><span>Purity</span><input id="meltPurity" type="text" inputmode="decimal" value="${esc(meltCalc.p)}" autocomplete="off"></label></div><div id="meltCalcOut" style="margin-top:6px">${meltCalcOut()}</div><div class="small muted" style="margin-top:4px">Purity: 0.9999 is 99.99% fine gold, 0.9 is 90%, 0.585 is 14-carat.</div></div>` : ""}
    ${gold ? meltWorldGroups(GOLD_WORLD_TOP) + `<details class="card" style="margin-top:12px"><summary><b>More world coins and bars</b></summary><div class="small muted" style="margin-top:6px">Sovereigns, Centenarios, Pandas, Kangaroos, 10 oz and kilo bars and 20 franc coins.</div>${meltWorldGroups(GOLD_WORLD_MORE)}</details>` : ""}`;
}
