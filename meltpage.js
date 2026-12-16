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
    ${body}`;
}
