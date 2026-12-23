// Step 4.2: the Home page drawn as a real shelf. Two styles (Options → Shelf style): Bookcase and Safe.
// Every drawing is plain HTML/CSS (no pictures), so it's fast and works offline. Tapping a thing opens its page.
"use strict";

const SHELF_STYLES = [["bookcase", "Bookcase"], ["safe", "Safe"]];
const shelfStyle = () => (settings().shelfStyle === "safe" ? "safe" : "bookcase");
// The Safe style is dark all over the app; the Bookcase follows the phone's day/night setting (only the page around it changes).
function applyShelfStyle() { document.body.classList.toggle("safe", shelfStyle() === "safe"); }

// Step 4.4: which shelves show, in what order, and which are pinned. Saved in settings as `shelfLayout`: { order, hidden, hiddenItems, pins }.
// Anything missing or unknown falls back to the default, so shelves added later just appear.
const SHELF_DEFS = [["albums", "Albums"], ["stacks", "Stacks and coins"], ["storage", "Storage boxes"], ["display", "Display boxes"], ["sets", "Sets"], ["dealer", "Dealer cases"]];
const SHELF_KEYS = SHELF_DEFS.map((d) => d[0]);
// The Dealer cases shelf only exists while Seller Mode is on.
const shelfKeys = () => SHELF_KEYS.filter((k) => k !== "dealer" || (typeof sellerOn === "function" && sellerOn()));
function shelfLayout() {
  const SHELF_KEYS = shelfKeys(); // (shadows the full list for this function)
  const L = settings().shelfLayout || {}, obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const order = (Array.isArray(L.order) ? L.order : []).filter((k, i, a) => SHELF_KEYS.includes(k) && a.indexOf(k) === i);
  SHELF_KEYS.forEach((k) => { if (!order.includes(k)) order.push(k); });
  const pins = {};
  Object.entries(obj(L.pins)).forEach(([k, v]) => { if (SHELF_KEYS.includes(k) && (v === "top" || v === "lock")) pins[k] = v; });
  const hidden = {};
  Object.entries(obj(L.hidden)).forEach(([k, v]) => { if (SHELF_KEYS.includes(k) && v) hidden[k] = true; });
  return { order, pins, hidden, hiddenItems: { ...obj(L.hiddenItems) } };
}
// Pinned-to-top shelves come first (keeping their order); the rest follow in order. A locked shelf keeps its spot because moving skips over it.
function shelfOrder() { const L = shelfLayout(); return L.order.filter((k) => L.pins[k] === "top").concat(L.order.filter((k) => L.pins[k] !== "top")); }
const itemShown = (id) => !shelfLayout().hiddenItems[id];
const hiddenItemCount = () => Object.values(shelfLayout().hiddenItems).filter(Boolean).length;
function saveLayout(patch) { saveSettings({ shelfLayout: { ...shelfLayout(), ...patch } }); }
// Move a shelf up (-1) or down (+1) among the shelves that are not locked.
function moveShelf(key, d) {
  const L = shelfLayout(), o = L.order.slice(), i = o.indexOf(key);
  if (i < 0 || L.pins[key] === "lock") return;
  let j = i + d;
  while (j >= 0 && j < o.length && L.pins[o[j]] === "lock") j += d;
  if (j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j], o[i]];
  saveLayout({ order: o });
}

// Short words for a spine: the album's title, plus its years when the title doesn't already have them.
function spineText(a) {
  const t = albumTitle(a);
  const yrs = a.start ? a.start + "–" + (a.end || "") : "";
  return yrs && !/\d{4}/.test(t) ? t + " " + yrs : t;
}
// Spine color follows the album's brand: Whitman blue, Littleton green, Dansco dark brown, H.E. Harris beige. "Other" uses the color picked for it (red if none).
const LIGHT_COLORS = ["clear", "white", "yellow"];
function brandSpine(a) {
  const cls = { Whitman: "s1", Littleton: "s3", Dansco: "sd", "H.E. Harris": "sbg" }[a.brand];
  if (cls) return { cls, style: "" };
  const k = BOX_COLORS.some((x) => x[0] === a.color) && a.color !== "clear" ? a.color : "red", hex = colorHex(k, "red");
  return { cls: "so", style: `style="background:linear-gradient(90deg,${hex},${hex} 50%,${hex});box-shadow:inset 0 0 0 99px rgba(0,0,0,.08);color:${LIGHT_COLORS.includes(k) ? "#2a2218" : "#e8d29a"}"` };
}
// Albums fill shelves of 9 spines, with as many shelves as needed. Past one shelf, a short last shelf is filled out with plain books.
const SPINES_PER_SHELF = 9, GROUPS_PER_SHELF = 5;
function shelfAlbums() {
  const units = albumUnits();
  if (!units.length && !pocketAlbums().length) return [`<button class="sh-ghost" data-go="albums">No albums yet<br>Tap to add one</button>`];
  const all = [];
  units.forEach((u, i) => u.items.forEach((a) => { if (itemShown(a.id)) all.push([a, i]); }));
  pocketAlbums().forEach((b) => { if (itemShown(b.id)) all.push([b, -1]); });
  const spines = all.map(([a, i]) => {
    if (a.type === "pocket") return pocketSpine(a);
    const st = albumStats(a);
    const done = st.total && st.owned === st.total;
    const h = st.total > 120 ? "tall" : st.total < 40 ? "short" : "";
    const bc = brandSpine(a);
    return `<button class="sh-spine ${bc.cls} ${h}" ${bc.style} data-go="album-${esc(a.id)}" aria-label="${esc(albumTitle(a))}, ${st.owned} of ${st.total}${done ? ", complete" : ""}">
      <span>${esc(spineText(a))}</span>${done ? `<i class="sh-ok" aria-hidden="true">✓</i>` : ""}</button>`;
  });
  // Plain, unlabeled books: only decoration, so they can't be tapped.
  if (spines.length > SPINES_PER_SHELF) for (let i = 0; spines.length % SPINES_PER_SHELF; i++) spines.push(`<i class="sh-spine filler ${["sd", "s1", "s3"][i % 3]} ${["", "short", "tall"][i % 3]}" aria-hidden="true"></i>`);
  const rows = [];
  for (let i = 0; i < spines.length; i += SPINES_PER_SHELF) rows.push(spines.slice(i, i + SPINES_PER_SHELF).join(""));
  return rows;
}
// One shelf of groups: if there are too many, the last spot becomes "+N more" opening `go`.
function limitGroups(groups, go, label) {
  if (groups.length <= GROUPS_PER_SHELF) return groups;
  const n = groups.length - (GROUPS_PER_SHELF - 1);
  return groups.slice(0, GROUPS_PER_SHELF - 1).concat(`<button class="sh-group more" data-go="${go}" aria-label="${n} more, open ${label}"><span class="sh-box more">+${n}<br>more</span><span class="sh-cap">${label}</span></button>`);
}
// A coin's color on the stack: silver, gold, copper, or nickel/clad.
const discCls = (c) => ({ silver: "ag", gold: "au", copper: "cu" }[meltKey(c)] || "ni");
// Up to `max` discs, mixed in proportion to what's in the group.
function discs(cs, max) {
  const n = sum(cs, qtyOf);
  if (!n) return "";
  const by = {};
  cs.forEach((c) => { const k = discCls(c); by[k] = (by[k] || 0) + qtyOf(c); });
  const show = Math.min(max, n);
  let out = "";
  Object.keys(by).sort((a, b) => by[b] - by[a]).forEach((k) => { out += `<i class="sh-coin ${k}"></i>`.repeat(Math.max(1, Math.round((by[k] / n) * show))); });
  return out;
}
// Roll wrapper colors follow the standard bank colors: cents red, nickels blue, dimes green, quarters orange, halves sand/brown, dollars gray.
// Morgan and Peace silver dollar rolls are drawn as worn beige paper.
function rollColor(c) {
  const t = TYPE_BY_ID[c.typeId] || {};
  if (["morgan-dollar", "peace-dollar"].includes(c.typeId)) return "beige";
  return { "1C": "red", "5C": "blue", "10C": "green", "25C": "orange", "50C": "sand", "$1": "gray" }[t.denom || c.denom] || "";
}
const bizInStack = (name) => { const n = sum(ownedCoins().filter((c) => c.biz && stackOf(c) === name), qtyOf); return n ? `<br>+ ${n} Business` : ""; };
function shelfStacks(owned) {
  const groups = stacksPresent().map((name) => {
    const cs = owned.filter((c) => stackOf(c) === name);
    const oz = sum(cs, (c) => ozEach(c) * qtyOf(c));
    const bars = cs.filter((c) => itemOf(c) === "bullion" && (c.bShape || "Bar") === "Bar").sort((a, b) => (num(b.bWeight) || 0) - (num(a.bWeight) || 0)).slice(0, 6);
    const other = cs.filter((c) => !bars.includes(c));
    const pile = bars.map((c) => `<i class="sh-bar ${num(c.bWeight) >= 10 ? "b" : num(c.bWeight) < 1 ? "s" : ""}"></i>`).join("") + discs(other, 5);
    return `<button class="sh-group" data-go="stacks"><span class="sh-pile">${pile}</span><span class="sh-cap">${esc(name)}<br>${oz.toFixed(oz < 10 ? 2 : 1)} oz${bizInStack(name)}</span></button>`;
  });
  const coins = owned.filter((c) => itemOf(c) === "coin" && !stackOf(c));
  groups.push(`<button class="sh-group" data-go="coins"><span class="sh-pile">${discs(coins, 9) || `<i class="sh-coin empty"></i>`}</span><span class="sh-cap">My Coins</span></button>`);
  const rolls = owned.filter((c) => itemOf(c) === "roll");
  if (rolls.length) {
    const tubes = rolls.slice(0, 3).map((c, i) => `<i class="sh-roll ${rollColor(c) ? "rc-" + rollColor(c) : discCls(c)}" style="height:${[64, 56, 70][i]}px"></i>`).join("");
    groups.push(`<button class="sh-group" data-act="seeItems" data-v="roll"><span class="sh-rolls">${tubes}</span><span class="sh-cap">Rolls<br>${sum(rolls, qtyOf)}</span></button>`);
  }
  return limitGroups(groups, "stacks", "Stacks").join("");
}
// One box drawn on the shelf, by its look: black, cardboard, plastic (any color, or clear with coins showing). Display boxes are a glass case.
function boxDrawing(b) {
  const st = boxStats(b), name = esc(b.name || "Box");
  const cap = (b.type === "dealer" ? "Dealer" : b.type === "display" ? "Display" : "Storage") + " · " + boxCountText(b);
  let art;
  const tint = () => { const k = shownColor(b); return { k, hex: colorHex(k, "black"), ink: LIGHT_COLORS.includes(k) ? "#222" : "#fff" }; };
  const coins3 = `<span class="sh-incoins"><i></i><i></i><i></i></span>`;
  if (b.type === "dealer") { // a glass-top show case with green felt
    art = `<span class="sh-case dealer"><span class="sh-case-coins">${["ag", "ag", "au", "cu", "ni"].map((k) => `<i class="sh-coin ${k}"></i>`).join("")}</span><b>${name}</b></span>`;
  } else if (b.type === "display" && b.look === "wood") { // a wooden display box is a solid wood case
    art = `<span class="sh-case solid"><span class="sh-case-coins">${["ag", "cu", "ni", "ag", "au"].map((k) => `<i class="sh-coin ${k}"></i>`).join("")}</span><b>${name}</b></span>`;
  } else if (b.type === "display") {
    const coins = ["ag", "cu", "ni", "ag", "au"].slice(0, 5).map((k) => `<i class="sh-coin ${k}"></i>`).join("");
    art = `<span class="sh-case"><span class="sh-case-coins">${coins}</span><b>${name}</b></span>`;
  } else if (b.look === "metal") { // painted steel: the chosen color under a shine, with rivets and a latch
    const t = tint();
    art = `<span class="sh-box metal" style="background-color:${t.hex};color:${t.ink}"><i class="sh-latch"></i><b>${name}</b></span>`;
  } else if (b.look === "bag") { // zip-top bag: colored zip strip, see-through body, white label, soft bottom with coins
    const k = shownColor(b), zip = k === "clear" ? "#4d86c6" : colorHex(k, "clear");
    art = `<span class="sh-bag"><i class="sh-zip" style="background:${zip}"></i><b>${name}</b>${coins3}</span>`;
  } else if (b.look === "tube") {
    art = `<span class="sh-tube"><i class="sh-tcap"></i><span class="sh-tbody"></span><b>${name}</b></span>`;
  } else if (b.look === "envelope") { // a paper envelope with its flap
    art = `<span class="sh-env"><i class="sh-flap"></i><b>${name}</b></span>`;
  } else if (b.look === "other") { // a lidded keepsake case
    art = `<span class="sh-other"><i class="sh-lid"></i><b>${name}</b></span>`;
  } else if (b.look === "plastic") {
    const clear = b.color === "clear", hex = colorHex(b.color, "clear");
    art = `<span class="sh-box plastic ${clear ? "clear" : ""}" ${clear ? "" : `style="background:${hex};color:${LIGHT_COLORS.includes(b.color) ? "#222" : "#eee"}"`}>${clear ? coins3 : ""}<b>${name}</b></span>`;
  } else art = `<span class="sh-box ${b.look === "cardboard" ? "cardboard" : b.look === "wood" ? "wooden" : ""}"><b>${name}</b></span>`;
  return `<button class="sh-group" data-go="box-${esc(b.id)}">${art}<span class="sh-cap">${cap}</span></button>`;
}
// Box shelves hold 4 across and add shelves as needed, so nothing spills past the cabinet.
const BOXES_PER_SHELF = 4;
function inRows(items) {
  const rows = [];
  for (let i = 0; i < items.length; i += BOXES_PER_SHELF) rows.push(items.slice(i, i + BOXES_PER_SHELF).join(""));
  return rows;
}
// Year set holders are drawn on the Sets shelf, not with the storage boxes.
const shelfStorageBoxes = () => storageBoxes().filter((b) => b.type !== "yearset");
function shelfBoxes() {
  if (!shelfStorageBoxes().length) return [`<button class="sh-ghost" data-go="boxes">No storage boxes yet<br>Tap to add a box</button>`];
  return inRows(shelfStorageBoxes().filter((b) => itemShown(b.id)).map(boxDrawing));
}
function shelfDisplay() { return inRows(displayBoxes().filter((b) => itemShown(b.id)).map(boxDrawing)); }
function shelfDealer() { return inRows(dealerBoxes().filter((b) => itemShown(b.id)).map(boxDrawing)); }
// Sets get their own shelf (only drawn when you own one): one stack per kind of set, then any year set holders.
const SET_STACKS = [["mint", "Mint"], ["proof", "Proof"], ["silver-proof", "Silver proof"], ["sms", "Special Mint"], ["other", "Other"]];
const setStackOf = (c) => (SET_STACKS.some(([k]) => k === c.setKind) ? c.setKind : "other");
function shelfSets(owned) {
  const sets = owned.filter((c) => itemOf(c) === "set");
  const stacks = SET_STACKS.map(([k, label]) => {
    const cs = sets.filter((c) => setStackOf(c) === k);
    if (!cs.length) return "";
    const n = sum(cs, qtyOf);
    return `<button class="sh-group" data-act="seeSets" data-v="${k}" aria-label="${label} sets, ${n}"><span class="sh-sets ${k}">${"<i></i>".repeat(Math.min(3, n))}</span><span class="sh-cap">${label}<br>${n}</span></button>`;
  }).filter(Boolean);
  const holders = storageBoxes().filter((b) => b.type === "yearset" && itemShown(b.id)).map((b) =>
    `<button class="sh-group" data-go="box-${esc(b.id)}"><span class="sh-yearset"><b>${esc(b.setYear || b.name)}</b><span><i></i><i></i><i></i><i></i><i></i></span></span><span class="sh-cap">${esc(b.name)}<br>${boxCountText(b)}</span></button>`);
  return inRows(stacks.concat(holders));
}
// S2-WN8: with Business stock, Home says Collection and Business stock on two lines; Total only when both have value.
function bizTotalsLines(t) {
  if (typeof sellerOn !== "function" || !sellerOn() || typeof bizCoins !== "function") return "";
  const b = bizCoins();
  if (!b.length) return "";
  const biz = sum(b, (c) => (bestEach(c) || 0) * qtyOf(c));
  return `<div class="small" style="margin:4px 2px"><div>Collection ${money(t.total, "$0.00")}</div><div>Business stock ${money(biz, "$0.00")}</div>${t.total > 0 && biz > 0 ? `<div><b>Total ${money(r2(t.total) + r2(biz), "$0.00")}</b></div>` : ""}</div>`;
}
// Totals lines on the left, the amber Fix them block on the right (it wraps below when the text is large or the phone is narrow).
function bizNeedRow(t) {
  const b = bizTotalsLines(t); if (!b) return "";
  const n = needInfoLine();
  return n.includes("need-line") ? `<div class="sh-twin">${b}${n}</div>` : b + n;
}
// The small box under the big total: where the number comes from. Tap the total again, or anywhere else, to close it.
let totalBoxOpen = false;
function totalBoxHtml(t) {
  const rows = totalSources().map((r) => `<div class="tb-r"><span>${esc(r.name)} · ${r.n} item${r.n === 1 ? "" : "s"}</span><b>${money(r.amt, "$0.00")}</b></div>`).join("");
  return `<div class="tbox" role="region" aria-label="Where the total comes from"><p class="tb-h">Where the total comes from</p>${rows}<div class="tb-r tb-t"><span>Total</span><b>${money(t.total, "$0.00")}</b></div><button class="link-btn" data-go="value">Open Coin Value ›</button></div>`;
}
// The totals plaques and metal prices on the top shelf.
function shelfTop(t) {
  const s = settings();
  const shown = SPOT_METALS.filter((m) => !s.hideSpot[m.key] && spotShown(m.key) != null);
  const anyShown = SPOT_METALS.some((m) => !s.hideSpot[m.key]);
  const spot = shown.length
    ? shown.map((m) => `<span><b>${m.label}</b><i>${moneyOpen(spotShown(m.key))}</i></span>`).join("")
    : anyShown ? `<span>Tap to enter metal prices</span>` : "";
  return `<div class="sh-plaques">
      <button class="sh-pl big" data-act="totalBox" aria-expanded="${totalBoxOpen}"><span class="k">Collection value${valueGapCoins().length ? " estimate*" : ""}</span><span class="v">${money(t.total, "$0.00")}</span></button>${totalBoxOpen ? totalBoxHtml(t) : ""}
      <button class="sh-pl" data-go="value"><span class="k">Melt value</span><span class="v">${money(t.melt, "$0.00")}</span></button>
      <button class="sh-pl" data-go="coins"><span class="k">Items counted</span><span class="v">${t.count}</span></button>
    </div>${bizNeedRow(t)}${spot ? `<button class="sh-spot" data-go="options" data-open="spot-prices">${spot}</button>` : ""}${priceStatusLine()}${lowTotalNote()}${bizTotalsLines(t) ? "" : needInfoLine()}${typeof backupLine === "function" ? backupLine() : ""}`;
}
function shelfHtml(owned, t) {
  const safe = shelfStyle() === "safe", L = shelfLayout();
  const row = (label, inner, cls) => `<div class="sh-lab">${label}</div><div class="sh-shelf ${cls || ""}">${inner}</div><div class="sh-board"></div>`;
  const boxRows = (label, list) => list.map((r, i) => row(i ? "" : label, r, "boxes")).join("");
  const draw = {
    albums: () => shelfAlbums().map((r, i) => row(i ? "" : "Albums", r, "albums")).join(""),
    stacks: () => row("Stacks and coins", shelfStacks(owned), "spread"),
    storage: () => boxRows("Storage boxes", shelfBoxes()),
    display: () => boxRows("Display boxes", shelfDisplay()),
    dealer: () => (sellerOn() ? boxRows("Dealer cases", shelfDealer()) : ""),
    sets: () => boxRows("Sets", shelfSets(owned)),
  };
  const rows = shelfOrder().filter((k) => !L.hidden[k]).map((k) => draw[k]()).join("");
  return `${safe ? `<div class="sh-door"><i class="sh-dial"></i>Coin vault · open<i class="sh-handle"></i></div>` : ""}
  <div class="sh-cab ${safe ? "safe" : "wood"}">${safe ? `<div class="sh-bolts l">${"<i></i>".repeat(6)}</div><div class="sh-bolts r">${"<i></i>".repeat(6)}</div>` : ""}
    ${row("Top shelf · totals", shelfTop(t), "top")}
    ${rows}
  </div>`;
}
// Options → Home shelf: on/off, up/down arrows and a pin choice for each shelf, plus a note when single albums or boxes are hidden.
function shelfOptionsHtml() {
  const L = shelfLayout(), name = Object.fromEntries(SHELF_DEFS);
  const n = hiddenItemCount();
  const rows = L.order.filter((k) => k !== "dealer" || sellerOn()).map((k, i, vis) => {
    const pin = L.pins[k] || "", lock = pin === "lock";
    const chip = (v, txt) => `<button class="chip ${pin === v ? "on" : ""}" data-act="shelfPin" data-k="${k}" data-v="${v}" aria-pressed="${pin === v}">${txt}</button>`;
    return `<div class="shelf-opt"><label class="switch"><span>${name[k]}</span><input type="checkbox" data-act="shelfShow" data-k="${k}" ${L.hidden[k] ? "" : "checked"}></label>
      <div class="chips">${chip("", "No pin")}${chip("top", "Pin to top")}${chip("lock", "Lock in place")}
        <button class="chip" data-act="shelfMove" data-k="${k}" data-d="-1" ${lock || i === 0 ? "disabled" : ""} aria-label="Move ${name[k]} up">▲</button>
        <button class="chip" data-act="shelfMove" data-k="${k}" data-d="1" ${lock || i === vis.length - 1 ? "disabled" : ""} aria-label="Move ${name[k]} down">▼</button></div></div>`;
  }).join("");
  return `<div class="small muted" style="margin-bottom:6px">Totals always stay first. Hidden shelves still count in your totals.</div>${rows}
    ${n ? `<div class="hint">${n} album${n === 1 ? "" : "s"} or box${n === 1 ? "" : "es"} hidden from the shelf. <button class="link-btn" data-act="shelfShowAll">Show all</button></div>` : ""}`;
}
// The "Show on Home shelf" switch on an album page or box page.
const shelfItemSwitch = (id) => `<label class="switch"><span>Show on Home shelf</span><input type="checkbox" data-act="shelfItem" data-id="${esc(id)}" ${itemShown(id) ? "checked" : ""}></label>`;
