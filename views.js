// Navigation and pages: Home, Stacks, Value, Coins, coin page (split from app.js; plain script, shares the page's global names)
/* ---------- navigation ---------- */
const VIEWS = ["home", "value", "albums", "wants", "coins", "forsale", "melt", "stacks", "boxes", "purchases", "shows", "reports", "guide", "options"];
function currentRoute() {
  const h = location.hash.replace(/^#/, "");
  if (VIEWS.includes(h)) return { view: h };
  if (h.startsWith("coin-")) return { view: "coin", id: h.slice(5) };
  if (h.startsWith("album-")) return { view: "album", id: h.slice(6) };
  if (h.startsWith("box-")) return { view: "box", id: h.slice(4) };
  if (h.startsWith("show-")) return { view: "show", id: h.slice(5) };
  if (h.startsWith("purchase-")) return { view: "purchase", id: h.slice(9) };
  return { view: "home" };
}
function go(hash) {
  closeMenu();
  if (!$("#sheet").hidden) closeSheet(); // leaving the page closes any open pop-up
  if (location.hash === "#" + hash) render(); else { listState.sel = null; scrollSpots[location.hash.slice(1) || "home"] = window.scrollY; byLink = true; location.hash = hash; } // leaving a page ends Select
  window.scrollTo(0, 0);
}
// Back keeps your spot: remember how far each page was scrolled; the phone's Back button (not a link) puts you there again.
const scrollSpots = {}; let byLink = false;
// Remember the page you were on before opening a coin, so its back button returns there.
let coinBackTo = null;
window.addEventListener("hashchange", (e) => {
  const oldHash = (String(e.oldURL || "").split("#")[1] || "home");
  const nowCoin = location.hash.startsWith("#coin-");
  if (nowCoin && !oldHash.startsWith("coin-")) coinBackTo = oldHash;
  if (!nowCoin) coinBackTo = null;
  listState.sel = null; // Back leaves the page, so Select ends (same as go())
  { const h = location.hash.slice(1); if (listState.f && h !== "coins" && !h.startsWith("coin-")) { delete listState.f.inc; delete listState.f.see; } } // Needs info filter ends when you leave My Coins
  if (!byLink) scrollSpots[oldHash] = window.scrollY;
  const viaLink = byLink; byLink = false;
  render();
  window.scrollTo(0, viaLink ? 0 : (scrollSpots[location.hash.slice(1) || "home"] || 0));
});
// Where "done" actions (delete, sell) should land: the page you opened the coin from.
const coinBackTarget = () => coinBackTo || "coins";
function coinBackLink() {
  const h = coinBackTo || "coins";
  let name = { home: "Home", value: "Coin Value", albums: "My Albums", wants: "What I need", coins: "My Coins", stacks: "My Stacks", boxes: "Storage", guide: "Visual grading guide", options: "Options" }[h];
  if (!name && h.startsWith("box-")) { const b = getBox(h.slice(4)); name = b ? b.name : "Boxes"; }
  if (!name && h.startsWith("album-")) { const a = getAlbum(h.slice(6)); name = a ? albumTitle(a) : "My Albums"; }
  if (!name && h.startsWith("purchase-") && typeof getPurchase === "function") { const p = getPurchase(h.slice(9)); name = p ? purchaseName(p) : "Purchases"; }
  if (!name && h === "purchases") name = "Purchases";
  return `<button class="link-btn" data-go="${esc(name ? h : "coins")}">← ${esc(name || "My Coins")}</button>`;
}
// Phone Back with the menu open closes the menu (CloseWatcher: Android Chrome; other phones are unchanged).
let menuWatcher = null;
function watchMenu() {
  if (menuWatcher) { menuWatcher.destroy(); menuWatcher = null; }
  if ($("#menu").hidden || !window.CloseWatcher) return;
  menuWatcher = new CloseWatcher();
  menuWatcher.onclose = () => { menuWatcher = null; closeMenu(); };
}
function closeMenu() { if (menuWatcher) { menuWatcher.destroy(); menuWatcher = null; } $("#menu").hidden = true; $("#menuBtn").setAttribute("aria-expanded", "false"); }

/* ---------- rendering ---------- */
function render() {
  const r = currentRoute();
  if (typeof wordsReset === "function") wordsReset(); // the ⓘ help shows once per word per page
  const main = $("#view");
  if (store.mode === "loading") { main.innerHTML = `<div class="empty">Opening your collection…</div>`; return; }
  if (typeof ensureIds === "function") ensureIds(); // Step 7.0: every coin gets its ID
  const menuKey = r.view === "coin" ? "coins" : r.view === "album" ? "albums" : r.view === "box" ? "boxes" : r.view === "show" ? "shows" : r.view === "purchase" ? "purchases" : r.view;
  $("#menuBackup").hidden = store.mode === "snapshot";
  $("#menuForsale").hidden = !ownedCoins().some((c) => stageOf(c) === "forsale");
  $$("#menu button").forEach((b) => b.classList.toggle("on", b.dataset.go === menuKey));
  if (typeof applyShelfStyle === "function") applyShelfStyle();
  if (typeof applyTextSize === "function") applyTextSize();
  if (typeof syncShowsMenu === "function") syncShowsMenu();
  const fn = { home: viewHome, value: viewValue, albums: viewAlbums, album: viewAlbum, wants: viewWants, coins: viewCoins, forsale: typeof viewForSale === "function" ? viewForSale : viewCoins, stacks: viewStacks, boxes: viewBoxes, box: viewBox, shows: typeof viewShows === "function" ? viewShows : viewHome, show: typeof viewShow === "function" ? viewShow : viewHome, purchases: typeof viewPurchases === "function" ? viewPurchases : viewHome, purchase: typeof viewPurchase === "function" ? viewPurchase : viewHome, reports: typeof viewReports === "function" ? viewReports : viewHome, coin: viewCoin, guide: viewGuide, options: viewOptions, melt: typeof viewMelt === "function" ? viewMelt : viewHome }[r.view];
  // Keep the search box focus when the list re-renders.
  const active = document.activeElement;
  const keepSearch = active && active.id === "coinSearch" ? active.selectionStart : null;
  HIDE_NOW = !!settings().hideValues && !["options", "guide", "reports"].includes(r.view); // R4-27: every page that shows amounts, melt included
  try { main.innerHTML = fn(r); } finally { HIDE_NOW = false; }
  if (keepSearch != null) { const s = $("#coinSearch"); if (s) { s.focus(); s.setSelectionRange(keepSearch, keepSearch); } }
  else if (typeof winFocus !== "undefined" && winFocus) { const s = $("#winQ"); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } winFocus = false; }
  else if (focusCoinSearch) { const s = $("#coinSearch"); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); focusCoinSearch = false; } }
}

// Small tags for the new statuses and Upgrade wanted.
function statusTags(c) {
  const k = statusKey(c);
  return (k === "coming" || k === "forsale" || k === "gone" ? `<span class="sold-tag st-${k}">${STATUS_TEXT[k]}</span>` : "")
    + (c.upgrade && c.status === "owned" ? `<span class="sold-tag st-up" title="Upgrade wanted">Upgrade</span>` : "");
}
// A coin still missing something (see missingOf in values.js). Bars, rolls and sets need cost only; inherited coins need the date inherited.
const isIncomplete = (c) => needsOf(c).length > 0;
function coinRow(c, opts = {}) {
  const v = bestEach(c);
  const m = meltEach(c);
  const q = qtyOf(c);
  return `<button class="coin-row" data-go="coin-${esc(c.id)}"><span class="star row-star" role="button" tabindex="-1" data-act="favToggle" data-id="${esc(c.id)}" aria-pressed="${!!c.fav}" aria-label="${c.fav ? "Remove from favorites" : "Add to favorites"}">${c.fav ? "★" : "☆"}</span>
    ${isIncomplete(c) ? `<span class="inc-mark" title="${needsText(c)}" aria-label="${needsText(c)}"></span>` : ""}${thumbHtml(c)}
    <span class="coin-main">
      <span class="coin-label">${esc(labelOf(c))}</span>
      <span class="coin-sub">${q > 1 ? `<span class="qty">×${q}</span> ` : ""}${c.status === "sold" && c.sold && c.sold.date ? "Sold " + esc(c.sold.date) + " · " : ""}${esc(gradeText(c))}${cacBadge(c)}${c.metal ? " · " + esc(c.metal) : ""}${isInherited(c) && c.status !== "sold" ? `<span class="dns" title="Inherited: do not sell">Do not sell</span>` : ""}${isKeptFor(c) ? `<span class="dns" title="Keeping for ${esc(keepForOf(c))}">\u{1F512} ${esc(keepForOf(c))}</span>` : ""}${c.status === "sold" ? `<span class="sold-tag">Sold</span>` : ""}${statusTags(c)}${opts.miss && isIncomplete(c) ? `<span class="miss-tag">${needsText(c)}</span>` : ""}${opts.miss && c.status === "owned" && whereText2(c) ? `<span class="small muted where-line" style="display:block">\u{1F4CD} ${esc(whereText2(c))}</span>` : ""}${typeof sellerOn === "function" && sellerOn() && c.biz ? `<span class="sold-tag st-biz">Business</span>` : ""}</span>
    </span>
    <span class="coin-val">${c.status === "sold" ? money(num(c.sold && c.sold.amount)) : money(v == null ? null : v * q)}${m != null && c.status !== "sold" ? `<div class="melt">melt ${money(m * q)}</div>` : ""}</span>
  </button>`;
}

const leftOut = () => [...hiddenGroups().filter((g) => groupsPresent().includes(g)), ...hiddenStacks().filter((n) => stacksPresent().includes(n))];
const eyeButton = () => { const on = !!settings().hideValues; return `<div class="eye-row"><button class="chip eye ${on ? "on" : ""}" data-act="hideValues" aria-pressed="${on}" aria-label="${on ? "Show values" : "Hide values"}">${on ? "👁 Show values" : "🙈 Hide values"}</button></div>`; };
// A Home section with a heading you tap to fold shut or open. Each one is remembered.
// B1 / S2-OLD9: Simple and Collector keep selling out of sight unless Seller Mode is on (a coin already marked For sale still shows it).
const hideSelling = () => levelKey() !== "everything" && !(typeof sellerOn === "function" && sellerOn());
const hideSellFor = (c) => hideSelling() && stageOf(c) !== "forsale";
function homeSection(key, title, inner) {
  const open = !(settings().homeClosed || {})[key];
  return `<h2 class="fold"><button class="fold-btn" data-act="homeSec" data-v="${key}" aria-expanded="${open}"><span>${title}</span><i aria-hidden="true">${open ? "▾" : "▸"}</i></button></h2>${open ? inner : ""}`;
}
// Home search: type anything and you land on the Coins page with it already searched (lookup rows show there).
const homeSearchBox = () => `<div class="toolbar" style="margin:0 0 10px"><input type="search" id="homeSearch" autocomplete="off" placeholder="Search my coins and all US coins" aria-label="Search my coins and all US coins"></div>`;
let focusCoinSearch = false; // set by the Home search box: the Coins page search takes over typing
function viewHome() {
  const s = settings();
  const everything = ownedCoins().filter((c) => !c.biz);
  const owned = countedCoins(); // groups switched off are left out of the totals
  const count = sum(owned, qtyOf);
  const total = sum(owned, (c) => (bestEach(c) || 0) * qtyOf(c));
  const melt = sum(owned, (c) => (meltEach(c) || 0) * qtyOf(c));
  const costCoins = owned.filter((c) => !isInherited(c) && costOf(c) != null);
  // Gain needs both a cost and a value. A coin only counted at melt for lack of a value is left out (melt picked on purpose, junk and bullion do have a value).
  const hasValue = (c) => valueSource(c) === "entered" || valueSource(c) === "book" || ((isJunk(c) || itemOf(c) === "bullion" || c.valueFrom === "melt") && meltEach(c) != null);
  const gainCoins = costCoins.filter(hasValue);
  const paid = sum(costCoins, costOf); // price paid plus tax, shipping and fees
  const gainPaid = sum(gainCoins, costOf);
  const gainVal = sum(gainCoins, (c) => (bestEach(c) || 0) * qtyOf(c));
  const gain = gainCoins.length ? gainVal - gainPaid : null;
  const gainOf = `Gain on ${sum(gainCoins, qtyOf)} of ${count} coins`;
  const noValue = owned.filter(SEE_LISTS.novalue[1]).length;
  const setsNoValue = sum(owned.filter((c) => itemOf(c) === "set" && bestEach(c) == null), qtyOf); // S2-OLD10
  const fromBook = owned.filter((c) => valueSource(c) === "book").length;

  // Chips first (what counts in the totals), then the shelf, then cost and gain.
  const chips = [
    ...(groupsPresent().length > 1 ? groupsPresent().map((g) => { const on = !hiddenGroups().includes(g); return `<button class="chip ${on ? "on" : ""}" data-act="toggleGroup" data-v="${esc(g)}" aria-pressed="${on}">${esc(g)} · ${sum(everything.filter((c) => groupOf(c) === g), qtyOf)}</button>`; }) : []),
    ...stacksPresent().map((n) => { const on = !hiddenStacks().includes(n); return `<button class="chip ${on ? "on" : ""}" data-act="toggleStack" data-v="${esc(n)}" aria-pressed="${on}">${esc(n)} · ${sum(everything.filter((c) => stackOf(c) === n), qtyOf)}</button>`; }),
  ];
  let html = `${typeof backupReminder === "function" ? backupReminder() : ""}${typeof iosKeepHint === "function" ? iosKeepHint() : ""}${(store.mode === "local" || store.mode === "demo") && !allCoins().some((c) => c.status !== "deleted") ? `${welcomeCard()}` : ""}<h1 class="sr-only">Home</h1>
  ${homeSearchBox()}${levelAtLeast("collector") && albums().length ? `<button class="btn block" style="margin:-2px 0 10px" data-go="wants">What I need</button>` : ""}${eyeButton()}
  ${chips.length ? `<div class="chips home-chips" aria-label="Count in the totals">${chips.join("")}</div>` : ""}
  ${typeof shelfHtml === "function" ? shelfHtml(owned, { total, melt, count }) : ""}
  ${fromBook || leftOut().length || noValue || setsNoValue ? `<div class="small muted home-notes">${[
    fromBook ? `${fromBook} coin${fromBook > 1 ? "s" : ""} valued from the ${esc(bookName())}.` : "",
    leftOut().length ? `Leaving out: ${leftOut().map(esc).join(", ")}.` : "",
    noValue ? `${noValue} coin${noValue > 1 ? "s" : ""} without a value ${noValue > 1 ? "are" : "is"} counted at melt. ${seeLink("novalue")}` : "",
    setsNoValue ? `${setsNoValue} set${setsNoValue > 1 ? "s" : ""} without a value ${setsNoValue > 1 ? "aren't" : "isn't"} counted. Open ${setsNoValue > 1 ? "one" : "it"} and type a value.` : ""].filter(Boolean).join(" ")}</div>` : ""}
  ${owned.length && owned.every(isInherited) ? "" : `<div class="stats">
    <div class="stat"><div class="k">Cost</div><div class="v">${money(paid, "$0.00")}</div><div class="small muted">Paid, with tax, shipping and fees</div></div>
    <div class="stat"><div class="k">${gainOf}</div><div class="v ${signCls(gain)}">${gain == null ? "—" : money(gain)}</div><div class="small muted">${gain == null ? "Needs cost + a value you type or a price list (melt isn't counted)" : pct(gainPaid ? gain / gainPaid : null) + " · needs cost + value · inherited not counted"}</div></div>
  </div>`}${typeof bizPlaqueHtml === "function" ? bizPlaqueHtml() : ""}`;
  if (s.showHistory !== false && levelAtLeast("collector") && typeof historyCard === "function") html += historyCard();

  // Melt Value by Metal, only for metals in the collection
  const metalRows = SPOT_METALS.map((m) => {
    const cs = owned.filter((c) => meltKey(c) === m.key && num(c.oz));
    if (!cs.length) return "";
    const oz = sum(cs, (c) => ozEach(c) * qtyOf(c));
    const mv = sum(cs, (c) => (meltEach(c) || 0) * qtyOf(c));
    return `<div class="rowline"><span>${m.label}<div class="small muted">${sum(cs, qtyOf)} coin${sum(cs, qtyOf) === 1 ? "" : "s"} · ${oz.toFixed(m.key === "copper" ? 2 : 3)} oz</div></span><span class="num">${spotPerOz(m.key) == null ? `<span class="muted small">no spot price</span>` : money(mv)}</span></div>`;
  }).join("");
  if (metalRows && s.showMeltSec !== false) html += homeSection("melt", "Melt value by metal", `<div class="card">${metalRows}<div class="rowline"><button class="link-btn" data-go="melt">Melt Table for common silver coins ›</button></div></div>`);

  if (s.showSold && !hideSelling()) html += soldCard();

  const recent = everything.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  if (s.showAdded !== false) html += homeSection("added", "Recently added", recent.length ? `<div class="list">${recent.map((c) => coinRow(c)).join("")}</div>` : ownedCoins().some((c) => c.biz) ? `<div class="card empty">Everything you own is Business stock. <button class="link-btn" data-act="bizList">See Business stock</button></div>` : `<div class="card empty">No coins yet. Tap <b>+</b> to add your first coin.</div>`);

  const sold = soldCoins().slice().sort((a, b) => {
    const da = (a.sold && a.sold.date) || "", db = (b.sold && b.sold.date) || "";
    return da !== db ? (da < db ? 1 : -1) : ((b.sold && b.sold.at) || 0) - ((a.sold && a.sold.at) || 0);
  }).slice(0, 5);
  if (typeof forSaleHomeHtml === "function") html += forSaleHomeHtml();
  // Only shown once at least one coin has been sold.
  if (sold.length && hideSelling()) {
    html += `<div class="small muted" style="margin:8px 0"><button class="link-btn" data-act="seeSold">Sold (${soldCoins().length})</button></div>`; // B1: one small line instead of the sold section
  } else if (sold.length && s.showSoldList !== false) {
    html += homeSection("sold", "Recently sold", `<div class="list">${sold.map((c) => coinRow(c)).join("")}</div>` + (soldCoins().length > 5 ? `<div style="margin-top:8px"><button class="link-btn" data-act="seeSold">See all sold coins</button></div>` : ""));
  }
  html += `<p class="small muted home-copy">${esc(LEGAL_SHORT)}</p>`; // James 12-17: one quiet line, no box or button
  return html;
}

// Step 37 (135): average paid per pure ounce, one figure per metal. Only items with a price paid (and a weight) are used;
// inherited items are left out, and the caller passes no Business stock. Cost includes tax, shipping and fees.
function costPerOzText(items) {
  const own = items.filter((c) => !isInherited(c) && meltKey(c));
  const metals = SPOT_METALS.filter((m) => own.some((c) => meltKey(c) === m.key));
  return metals.map((m) => {
    const all = own.filter((c) => meltKey(c) === m.key);
    const used = all.filter((c) => costOf(c) > 0 && ozEach(c) > 0);
    const oz = sum(used, (c) => ozEach(c) * qtyOf(c));
    const name = metals.length > 1 ? m.label.toLowerCase() + " " : "";
    return `${name}avg cost ${oz ? money(sum(used, costOf) / oz) + " per oz" : "per oz —"} (on ${sum(used, qtyOf)} of ${sum(all, qtyOf)})`;
  }).join(" · ");
}

// Pure ounces in a stack; split by metal when a stack mixes silver, gold or platinum (ounces of different metals don't add up).
function stackOzText(cs, oz) {
  const ms = [...new Set(cs.map((c) => c.metal || "Silver"))];
  if (ms.length < 2) return oz.toFixed(3) + " oz pure" + (ms[0] && ms[0] !== "Silver" ? " " + ms[0].toLowerCase() : "");
  return ms.map((m) => sum(cs.filter((c) => (c.metal || "Silver") === m), (c) => ozEach(c) * qtyOf(c)).toFixed(3) + " oz " + m.toLowerCase()).join(" · ");
}
function viewStacks() {
  const names = stacksPresent();
  const head = `<h1>My Stacks</h1><div class="small muted" style="margin-bottom:10px">Bars, rounds, gold notes and junk silver, kept apart from your coins. Each stack counts in your Home totals (switch one off with its chip on Home).</div>`;
  const add = `<button class="btn block primary" data-act="addBullion" style="margin-top:10px">+ Add a bar, round, gold note or other bullion</button>`;
  const usb = ownedCoins().filter(isUsBullionCoin);
  if (!names.length && !usb.length) return head + `<div class="card empty">No stacks yet. Add a bar or round, or put a junk silver coin in a stack from its Holder section.</div>` + add;
  const stacked = [];
  return head + (names.length ? "" : `<div class="card empty">No stacks yet. Add a bar or round, or put a junk silver coin in a stack from its Holder section.</div>`) + names.map((n) => {
    const all = ownedCoins().filter((c) => stackOf(c) === n), cs = all.filter((c) => !c.biz), bz = all.filter((c) => c.biz); // Business items are listed apart and not added in
    const oz = sum(cs, (c) => ozEach(c) * qtyOf(c));
    const melt = cs.some((c) => meltEach(c) == null) ? null : sum(cs, (c) => meltEach(c) * qtyOf(c));
    const val = sum(cs, (c) => (bestEach(c) || 0) * qtyOf(c));
    const avg = costPerOzText(cs), gain = gainText(cs);
    if (!hiddenStacks().includes(n)) stacked.push(...cs);
    return `<details class="card"><summary><b>${esc(n)}</b>${hiddenStacks().includes(n) ? ` <span class="muted small">· left out of Home totals</span>` : ""}
      <div class="small muted">${sum(cs, qtyOf)} item${sum(cs, qtyOf) === 1 ? "" : "s"} · ${esc(stackOzText(cs, oz))} · melt ${money(melt)} · value ${money(val)}${bz.length ? ` · + ${sum(bz, qtyOf)} Business, counted apart` : ""}</div>${avg ? `<div class="small muted stack-avg">${avg}</div>` : ""}${gain}${cs.some((c) => itemOf(c) === "bullion") ? `<div class="small muted">Bars and rounds count weight × purity (10 oz .999 = 9.99 oz).</div>` : ""}</summary>
      <div class="list" style="margin-top:8px">${cs.map((c) => coinRow(c)).join("")}</div>${bz.length ? `<div class="small muted" style="margin:10px 2px 4px"><b>Business stock</b> (not in the totals above)</div><div class="list">${bz.map((c) => coinRow(c)).join("")}</div>` : ""}</details>`;
  }).join("") + usBullionCard(usb, stacked) + add;
}
// S2-ST1: U.S. bullion coins stay in My Coins; their ounces are shown here per metal, then stacks + coins together.
function usBullionCard(usb, stacked) {
  if (!usb.length) return "";
  const metals = SPOT_METALS.filter((m) => usb.some((c) => meltKey(c) === m.key));
  const lines = metals.map((m) => {
    const cs = usb.filter((c) => meltKey(c) === m.key), all = [...stacked.filter((c) => meltKey(c) === m.key), ...cs];
    const oz = (list) => sum(list, (c) => ozEach(c) * qtyOf(c)).toFixed(3);
    const names = [...new Set(cs.map((c) => c.typeName || familyOf(c)))];
    const avg = costPerOzText(all).replace(/^\w+ avg cost/, "avg cost");
    return `<div class="rowline"><span>${sum(cs, qtyOf)} ${m.label.toLowerCase()} coin${sum(cs, qtyOf) === 1 ? "" : "s"}<div class="small muted">${esc(names.join(", "))}</div></span><span class="num">${oz(cs)} oz</span></div>
      <div class="small" style="margin:2px 0 8px"><b>${m.label} in stacks + bullion coins: ${oz(all)} oz</b>${avg ? ` · ${avg}` : ""}</div>`;
  }).join("");
  return `<div class="card"><b>+ U.S. bullion coins (in My Coins)</b><div class="small muted" style="margin-bottom:6px">Eagles, Buffaloes and 5 oz quarters stay in My Coins; their ounces are added here.</div>${lines}</div>`;
}
// S2-ST3: today's value against what was paid, on items with a price paid (inherited ones left out).
function gainText(items) {
  const used = items.filter((c) => !isInherited(c) && costOf(c) > 0 && bestEach(c) != null);
  if (!used.length) return "";
  const d = sum(used, (c) => bestEach(c) * qtyOf(c)) - sum(used, costOf);
  const part = used.length < items.length ? ` (on ${sum(used, qtyOf)} of ${sum(items, qtyOf)})` : "";
  return `<div class="small ${signCls(d)}">Now ${d < 0 ? "−" : "+"}${money(Math.abs(d))} vs what you paid${part}</div>`;
}

function soldCard() {
  const sold = soldCoins().filter((c) => !isInherited(c));
  const revenue = sum(sold, (c) => num(c.sold && c.sold.amount));
  const moneyIn = sum(sold, saleMoneyIn); // sold for + shipping charged
  const profit = sum(sold, saleProfit) - sum(refundRecs(), refundCost); // refunds: the fees and shipping you paid still count
  const margin = moneyIn ? profit / moneyIn : null;
  // S2-HE5: inherited sales have no price paid, so no profit is claimed. With a "value when inherited" the sale shows against it (red if lower); without one, a plain sold line.
  const inh = soldCoins().filter(isInherited);
  const inhWith = inh.filter((c) => inhValueOf(c) != null);
  const inhLine = !inh.length ? "" : (() => {
    const n = sum(inh, qtyOf), got = sum(inh, saleMoneyIn);
    const base = n + " inherited coin" + (n === 1 ? "" : "s") + " sold for " + money(got, "$0.00");
    if (!inhWith.length) return `<div class="small muted" style="margin:6px 0 0">${base}</div>`;
    const diff = sum(inhWith, saleMoneyIn) - sum(inhWith, (c) => inhValueOf(c) * qtyOf(c));
    return `<div class="small muted" style="margin:6px 0 0">Inherited: ${base} · <span class="${signCls(diff)}">${diff < 0 ? "−" : "+"}${money(Math.abs(diff), "$0.00")}</span> vs value when inherited${inhWith.length < inh.length ? " (" + inhWith.length + " of " + inh.length + " have one)" : ""}</div>`;
  })();
  return homeSection("soldres", "Sold results", !sold.length && inh.length ? `<div class="card">${inhLine.replace('margin:6px 0 0', 'margin:0')}</div>` : `<div class="stats">
    <div class="stat" data-act="seeSold" role="button" tabindex="0" style="cursor:pointer"><div class="k">Sold</div><div class="v">${sum(sold, qtyOf)}</div><div class="small muted">${money(revenue, "$0.00")} in sales · tap to see</div></div>
    <div class="stat"><div class="k">Margin</div><div class="v ${signCls(margin)}">${pct(margin)}</div><div class="small muted">${money(profit, "$0.00")} profit${sellerOn() ? " before show costs" : ""}${noCostNote(sold)}</div></div>
  </div><div class="small muted" style="margin:6px 0 4px">After what you paid, fees, shipping and insurance${sellerOn() ? ", <b>before show costs</b>" : ""}. Personal and Business sales together, all years. Inherited coins aren't counted in these two.</div>${inhLine}`);
}

function viewValue() {
  const owned = ownedCoins().filter((c) => !c.biz); // Business stock is shown apart, at the bottom
  const bizN = ownedCoins().filter((c) => c.biz);
  const bizCard = bizN.length ? `<div class="card"><div class="rowline"><b>Business stock</b><span class="muted small">kept apart, not in the lists above</span></div><div class="small muted">${sum(bizN, qtyOf)} item${sum(bizN, qtyOf) === 1 ? "" : "s"} · value ${money(sum(bizN, (c) => (bestEach(c) || 0) * qtyOf(c)), "$0.00")}</div><button class="link-btn" data-act="bizList">See Business stock</button></div>` : "";
  if (!owned.length) return `<h1>Coin Value</h1><div class="card empty">Add coins to see what they're worth.</div>` + bizCard + redBookHtml();
  const byFam = {};
  owned.forEach((c) => {
    const f = c.typeId === "emerging-liberty-dime" ? "Emerging Liberty Dime (2026)" : familyOf(c); // S2-HE11: the one-year design has its own group (display only)
    byFam[f] = byFam[f] || { n: 0, v: 0, m: 0, any: false, sets: 0 };
    if (itemOf(c) === "set") byFam[f].sets += qtyOf(c);
    if (bestEach(c) != null) byFam[f].any = true;
    byFam[f].n += qtyOf(c);
    byFam[f].v += (bestEach(c) || 0) * qtyOf(c);
    byFam[f].m += (meltEach(c) || 0) * qtyOf(c);
  });
  const fams = Object.entries(byFam).sort((a, b) => b[1].v - a[1].v);
  const top = owned.slice().sort((a, b) => (bestEach(b) || 0) * qtyOf(b) - (bestEach(a) || 0) * qtyOf(a)).slice(0, 10);
  const premium = owned.filter((c) => bestEach(c) != null && meltEach(c) && !["face", "melt"].includes(valueSource(c))).map((c) => ({ c, p: bestEach(c) / meltEach(c) - 1 })).sort((a, b) => b.p - a.p).slice(0, 5).filter((x, i, a) => a[0].p > 0.0005); // S2-HE11: hidden while nothing is above melt
  return `<h1>Coin Value</h1>
    <h2>By coin type</h2>
    <div class="card">${fams.map(([f, x]) => `<div class="rowline"><span>${esc(famLabel(f))}<div class="small muted">${x.sets === x.n ? x.n + " set" + (x.n > 1 ? "s" : "") : x.n + " coin" + (x.n > 1 ? "s" : "")}${x.m ? " · melt " + money(x.m) : ""}</div></span><span class="num">${x.any ? money(x.v) : x.sets === x.n ? "No value yet" : "—"}</span></div>`).join("")}</div>
    <h2>Most valuable</h2>
    <div class="list">${top.map((c) => coinRow(c)).join("")}</div>
    ${premium.length ? `<h2>Highest premium over melt</h2><div class="card">${premium.map(({ c, p }) => `<div class="rowline"><button class="link-btn" data-go="coin-${esc(c.id)}">${esc(labelOf(c))}</button><span class="num ${signCls(p)}">${pct(p)}</span></div>`).join("")}</div>` : ""}
    <p class="small muted">Values are the ones you enter, then ${esc(bookName())} values, then melt. ${typeof vcOn === "function" && vcOn() ? "Tap <b>Check value</b> on a coin to look up a published price, or use " : "Use "}<b>Check eBay sold</b> on any coin to see recent real sale prices.</p>
    ${bizCard}${redBookHtml()}`;
}

/* --- Your Coins --- */
/* --- Search that understands you (R4-33): every word must match; a lone letter is a mint mark --- */
// "DDO" / "DDR" are the short forms collectors type for a doubled die.
const doubledShort = (text) => (/doubled die obverse/i.test(text) ? "ddo " : "") + (/doubled die reverse/i.test(text) ? "ddr" : "");
const mintWord = (q) => q.split(/\s+/).find((w) => /^(cc|p|d|s|o|w)$/.test(w)) || "";
// R13z-E: the years in an album's name ("1909-1958") are not the coin's year, so a search skips them.
function keptNoAlbumYears(c) {
  const kept = keptName(c), a = c.albumId && getAlbum(c.albumId);
  if (!a) return kept;
  const title = albumTitle(a);
  return kept.replace(title, () => title.replace(/(1[789]|20)\d\d/g, ""));
}
const idNorm = (s) => String(s || "").toLowerCase().replace(/[#\s]/g, "");
const idMatchesQ = (c, q) => !!c.cid && idNorm(q) !== "" && idNorm(c.cid) === idNorm(q);
function coinMatchesQ(c, q) {
  // R13z-E: "1909s", "1909-s" and "1909 s" are the same search.
  q = (q || "").trim().toLowerCase().replace(/(^|\s)((?:1[789]|20)\d\d)-?(cc|p|d|s|o|w)(?=\s|$)/g, "$1$2 $3").replace(/(^|\s)#\s*(?=\S)/g, "$1"); // A3b (S2-WN5): "#7" is "7"
  if (!q) return true;
  const d = readDualDate(q); // R13z-C: "bicentennial" alone keeps matching by word, as before
  if (d.years.length && !d.word) {
    if (!d.years.includes(num(c.year)) || (itemOf(c) === "coin" && TYPE_BY_ID[c.typeId] && !isDualDate(c.typeId, c.year))) return false;
    q = d.q.replace(/(^|\s)(1976|2026)(?:-?(cc|p|d|s|o|w))?(?=\s|$)/, (m, gap, y, mint) => gap + (mint || ""));
    if (mintWord(q) && mintWord(q) !== (normMint(c.mint) || "p").toLowerCase()) return false;
    q = q.split(/\s+/).filter((w) => w && !/^(cc|p|d|s|o|w)$/.test(w)).join(" ");
    if (!q) return true;
  }
  const inh = inheritanceOf(c), mint = (normMint(c.mint) || "p").toLowerCase();
  const hay = [c.variety, c.knownVar, doubledShort(c.variety + " " + c.knownVar), initialsOf(c.variety || ""), initialsOf(c.knownVar || ""), c.cid, (c.oldCids || []).join(" "), labelOf(c), gradeText(c), c.notes, c.source, c.seller, c.caseName, holderText(c), c.gradeMode === "cert" ? c.cert : "", keptNoAlbumYears(c), nickWords(c.typeId, c.year), c.metal, c.year, inh ? inhLabel(inh) : ""].map((x) => x || "").join(" ").toLowerCase();
  return q.split(/\s+/).every((w) => (w.length === 1 && /[a-z]/.test(w) ? w === mint : hay.includes(w)));
}

const listState = { family: null, metal: "", cert: "", status: "owned", stage: "", q: "", sort: "year", dir: "asc", f: {}, sel: null }; // f = the extra filters from the Filter panel (filters.js); sel = items ticked in Select mode
// "Show" choices inside In collection: only the ones that have coins.
function stageChoices() {
  const o = ownedCoins();
  return [["coming", "On the way"], ["forsale", "For sale"], ["upgrade", "Upgrade wanted"]].filter(([k]) => o.some((c) => (k === "upgrade" ? c.upgrade : stageOf(c) === k)));
}
// R13z-D: Home's two count lines and the lists behind their "See them" links share one rule each, so the numbers always match.
const SEE_LISTS = {
  melt: ["Melt is higher", (c) => meltWins(c)],
  novalue: ["No value set", (c) => valueSource(c) === "melt" && !isJunk(c) && itemOf(c) !== "bullion" && c.valueFrom !== "melt"],
};
const seeOn = () => (listState.status === "owned" && SEE_LISTS[(listState.f || {}).see]) || null;
const seeLink = (k, style) => `<button class="link-btn" data-act="seeList" data-v="${k}"${style ? ` style="${style}"` : ""}>See them \u203a</button>`;
function viewCoins() {
  if (listState.status === "gone" && !goneCoins().length) listState.status = "owned";
  const base = listState.status === "sold" ? soldCoins() : listState.status === "gone" ? goneCoins() : ownedCoins().filter((c) => itemOf(c) !== "bullion" || (listState.sel && listState.incBars) || (seeOn() && isCounted(c) && seeOn()[1](c))); // (plus any bars a See them list counts) bars live on the Stacks page; coins stay here even when stacked
  const stackedN = ownedCoins().filter((c) => itemOf(c) === "bullion").length;
  const stages = listState.status === "owned" ? stageChoices() : [];
  if (listState.stage && !stages.some(([k]) => k === listState.stage)) listState.stage = "";
  const famCounts = {};
  base.forEach((c) => { famCounts[familyOf(c)] = (famCounts[familyOf(c)] || 0) + qtyOf(c); });
  const fams = [...new Set([...COMMON_FAMILIES, ...Object.keys(famCounts)])];
  const famRow = () => `    <div class="chips">
      <button class="chip ${!listState.family ? "on" : ""}" data-act="fam" data-v="">All</button>
      ${(() => { const famChip = (f) => `<button class="chip ${listState.family === f ? "on" : ""} ${famCounts[f] ? "" : "zero"}" data-act="fam" data-v="${esc(f)}">${esc(famLabel(f))}${famCounts[f] ? " · " + famCounts[f] : ""}</button>`; const own = fams.filter((f) => famCounts[f] || listState.family === f), empty = fams.filter((f) => !own.includes(f)); return own.map(famChip).join("") + (empty.length ? `<details class="fam-more"><summary class="chip">More types (${empty.length}) \u25BE</summary><div class="chips">${empty.map(famChip).join("")}</div></details>` : ""); })()}
    </div>
`;
  let list = base.filter((c) =>
    (!listState.family || familyOf(c) === listState.family) &&
    (!listState.metal || c.metal === listState.metal) &&
    (!listState.cert || c.gradeMode === listState.cert) &&
    (!listState.stage || (listState.stage === "upgrade" ? c.upgrade : stageOf(c) === listState.stage)) &&
    (typeof extraFilter !== "function" || extraFilter(c)) &&
    (!seeOn() || (isCounted(c) && seeOn()[1](c))) &&
    coinMatchesQ(c, listState.q));
  const key = {
    year: (c) => num(c.year) ?? 99999,
    value: (c) => (bestEach(c) || 0) * qtyOf(c),
    melt: (c) => (meltEach(c) || 0) * qtyOf(c),
    acquired: (c) => dateSortKey(gotDateOf(c)), // step 52i: inherited coins sort by their inherit date; "Spring 1974" sorts as 1974
    type: (c) => familyOf(c) + " " + String(c.year || "").padStart(5, "0") + (c.mint || ""),
  }[listState.sort];
  list.sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * (listState.dir === "asc" ? 1 : -1); });
  // A3b (S2-WN5): a search that is exactly a coin's ID ("7", "#7", "lw-12") puts that coin first; the others stay below it.
  const idHit = listState.q.trim() ? list.find((c) => idMatchesQ(c, listState.q)) : null;
  if (idHit) list = [idHit, ...list.filter((c) => c !== idHit)];
  return `<h1>${listState.q.trim() ? "Search" : "My Coins"}</h1>
    <div class="seg" style="margin-bottom:10px">
      <button data-act="status" data-v="owned" class="${listState.status === "owned" ? "on" : ""}">In collection (${sum(ownedCoins().filter((c) => itemOf(c) !== "bullion"), qtyOf)})</button>
      <button data-act="status" data-v="sold" class="${listState.status === "sold" ? "on" : ""}">Sold (${sum(soldCoins(), qtyOf)})</button>
      ${goneCoins().length ? `<button data-act="status" data-v="gone" class="${listState.status === "gone" ? "on" : ""}">Gone (${sum(goneCoins(), qtyOf)})</button>` : ""}
    </div>
    ${(() => { // one folded note (the \u24D8 line) instead of two paragraphs above the list; in Select mode the bars line stays open because it carries the Include button
      const itemsNote = listState.status === "owned" && sum(countedCoins(), qtyOf) !== sum(ownedCoins().filter((c) => itemOf(c) !== "bullion"), qtyOf) ? `<p style="margin:0 0 6px">Home shows ${sum(countedCoins(), qtyOf)} "items counted" because it adds your silver bars and rounds, and leaves out business stock and hidden shelves.</p>` : "";
      const barsNote = stackedN && listState.status === "owned" ? `<p style="margin:0 0 6px">${stackedN} bar${stackedN > 1 ? "s, rounds or other bullion items are" : ", round or other bullion item is"} in <button class="link-btn" data-go="stacks">My Stacks</button>.</p>` : "";
      const barsOpen = listState.sel && barsNote ? `<div class="small muted" style="margin:-4px 0 8px">${stackedN} bar${stackedN > 1 ? "s, rounds or other bullion items are" : ", round or other bullion item is"} in <button class="link-btn" data-go="stacks">My Stacks</button>. <button class="link-btn" data-act="selBars">${listState.incBars ? "Leave them out" : "Include bars and rounds"}</button></div>` : "";
      const folded = itemsNote + (listState.sel ? "" : barsNote);
      return (folded ? `<details class="listnote small muted"><summary>\u24D8 About these counts</summary>${folded}</details>` : "") + barsOpen;
    })()}
    ${(() => { const nb = listState.status === "owned" && listState.f && listState.f.biz === "business" ? ownedCoins().filter((c) => c.biz && itemOf(c) === "bullion").length : 0; return nb ? `<div class="small" style="margin:-4px 0 8px"><button class="link-btn" data-go="stacks">+ ${nb} bar${nb > 1 ? "s" : ""}, round${nb > 1 ? "s" : ""} or junk lot${nb > 1 ? "s" : ""} in My Stacks \u203A</button></div>` : ""; })()}

    ${stages.length ? `<label class="f" style="margin:-4px 0 8px"><span>Show</span><select data-list="stage"><option value="">All in collection</option>${stages.map(([k, l]) => `<option value="${k}" ${listState.stage === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}
${(() => { const big = ["large", "xl"].includes(document.documentElement.dataset.text); if (!big) return famRow(); const picked = listState.family ? `: ${esc(famLabel(listState.family))}` : ""; const fold = `<details class="fam-types"><summary>Types (${fams.length})${picked} \u25BE</summary>${famRow()}</details>`; return picked ? `<div class="fam-types-row">${fold}<button class="link-btn" data-act="fam" data-v="">\u2715 All types</button></div>` : fold; })()}
    <div class="toolbar search-row">
      <input type="search" id="coinSearch" autocomplete="off" placeholder="Search your coins" value="${esc(listState.q)}" data-list="q">
      ${typeof coinsButtons === "function" ? coinsButtons() : ""}
    </div>
    ${listState.q.trim() && typeof typeSetHtml === "function" ? typeSetHtml(listState.q) : ""}${listState.q.trim() && searchRows(listState.q).length ? `<h2 style="font-size:15px;margin:10px 2px 4px">In my collection</h2>` : ""}
    ${!list.length && typeof didYouMeanHtml === "function" ? didYouMeanHtml(listState.q) : ""}
    ${typeof coinsControls === "function" ? coinsControls(base, list) : `${seeOn() ? `<div class="chips" style="margin-bottom:6px"><button class="chip on" data-act="seeClear">${esc(seeOn()[0])} \u2715</button></div>` : ""}${listState.q.trim() || seeOn() ? searchLine(list) : ""}`}
    ${listState.f && listState.f.inc && list.length && listState.status === "owned" ? `<button class="btn primary" style="width:100%;margin:6px 0" data-act="fixupStart">Fix the next coin \u203A (${list.length} left)</button>` : ""}
    <div class="toolbar">
      <select data-list="sort" aria-label="Sort by">${[["year", "Year"], ["value", "Value"], ["melt", "Melt value"], ["acquired", "Date acquired"], ["type", "Coin type"]].map(([k, l]) => `<option value="${k}" ${listState.sort === k ? "selected" : ""}>Sort: ${l}</option>`).join("")}</select>
      <button class="btn" data-act="dir" style="flex:0 0 auto">${listState.dir === "asc" ? "↑ Low to high" : "↓ High to low"}</button>
    </div>
    ${list.length ? `<div class="list">${list.map((c) => (c === idHit ? `<div class="small muted" style="margin:2px 2px -2px"><span class="chip" style="padding:1px 8px">ID</span> matches this coin's ID</div>` : "") + (listState.sel && typeof selRow === "function" ? selRow(c) : listState.q.trim() && typeof coinWantLine === "function" ? `<div class="coin-block tap" data-act="blockTap">${coinRow(c, { miss: true })}${coinWantLine(c)}</div>` : coinRow(c, { miss: true }))).join("")}</div>${typeof selFootHtml === "function" ? selFootHtml() : ""}` : typeof partialYear === "function" && partialYear(listState.q) ? "" : `<div class="card empty">${listState.q.trim() ? "None of your coins match." : base.length ? "No coins match these filters." : listState.status === "sold" ? "No sold coins yet." : "No coins yet. Tap <b>+</b> to add one."}</div>`}${typeof missingSpotsHtml === "function" ? missingSpotsHtml() : ""}${typeof lookupRowsHtml === "function" ? lookupRowsHtml(listState.q) : ""}`;
}

// One small line under the search box: count, value and melt of the coins found.
function searchLine(list) {
  const n = sum(list, qtyOf);
  const melt = sum(list, (c) => (meltEach(c) || 0) * qtyOf(c));
  const sold = listState.status === "sold";
  const value = sold ? sum(list, (c) => num(c.sold && c.sold.amount)) : sum(list, (c) => (bestEach(c) || 0) * qtyOf(c));
  return `<div class="small muted" style="margin:-4px 2px 10px">${n} coin${n === 1 ? "" : "s"} · ${sold ? "Sold for" : "Value"} ${money(value, "$0.00")} · Melt ${money(melt, "$0.00")}</div>`;
}

/* --- Date limits --- */
// Owned coins: no later than this year, and inside the years the coin type was made.
// Wants: up to WANT_YEARS_AHEAD years past this year (for coins you know are coming).
const WANT_YEARS_AHEAD = 5;
const thisYear = () => new Date().getFullYear();
// A type still being made in the catalog (its end year is the catalog's last year) runs to today.
// Coins still being made (series reaching the catalog's last year, and the dime and half that come back in 2027) accept the current year.
// New designs and album spots are still added by hand after checking the Mint (see PLAN.md "Yearly new-coin check").
const stillMade = (t) => !t.oneYear && (t.goesOn || t.end >= 2026);
const typeLastYear = (t) => (stillMade(t) ? Math.max(t.end, thisYear()) : t.end);
// Returns a short message if the year isn't allowed, or "" if it is. kind: "coin" | "want" | "album".
function yearProblem(typeId, year, kind) {
  const y = num(year);
  if (y == null || year === "") return "";
  const t = TYPE_BY_ID[typeId];
  const cap = kind === "want" ? thisYear() + WANT_YEARS_AHEAD : thisYear();
  if (y > cap) return kind === "want" ? "Wants can be at most " + cap + "." : "That year hasn't happened yet. The latest is " + cap + ".";
  if (y < 1) return "Enter a real year.";
  const last = t && (kind === "want" && stillMade(t) ? cap : Math.min(typeLastYear(t), cap)); // wants for a series still running may look ahead
  if (t && t.skipYears && t.skipYears.includes(y)) {
    const alt = COIN_TYPES.find((o) => o.id !== t.id && o.family === t.family && y >= o.start && y <= Math.min(typeLastYear(o), cap) && !(o.skipYears && o.skipYears.includes(y)));
    return t.name + " wasn't made in " + y + "." + (alt ? " For " + y + ", pick " + alt.name + "." : "");
  }
  if (t && (y < t.start || y > last)) {
    // Another type of the same coin covers this year (e.g. 2021 Morgan, 2009 cent): point to it.
    const alt = COIN_TYPES.find((o) => o.id !== t.id && o.family === t.family && y >= o.start && y <= Math.min(typeLastYear(o), cap));
    return t.name + " was made " + t.start + "–" + last + "." + (alt ? " For " + y + ", pick " + alt.name + "." : "");
  }
  return "";
}
// The years an album of this type can cover.
const albumYearRange = (typeId) => { const t = TYPE_BY_ID[typeId]; return t ? [t.start, typeLastYear(t)] : [1, thisYear()]; };

/* --- Coin detail --- */
// Coin page cards. Rows with nothing in them are left out.
// Several coins sharing one case (e.g. three 1943 steel cents): each is its own coin, linked by the case name.
const caseMates = (c) => (c.caseName ? ownedCoins().filter((o) => o.id !== c.id && (o.caseName || "").trim().toLowerCase() === c.caseName.trim().toLowerCase()) : []);
function caseCard(c) {
  if (!c.caseName || c.status !== "owned") return "";
  const mates = caseMates(c);
  return `<div class="card"><div class="muted small">In case</div><b>${esc(c.caseName)}</b> <span class="muted small">· ${mates.length + 1} coins</span>
    ${mates.length ? `<div class="list" style="margin-top:8px">${mates.map((o) => coinRow(o)).join("")}</div>` : ""}
    <button class="btn block" style="margin-top:8px" data-act="addToCase" data-id="${esc(c.id)}">Add another coin to this case</button></div>`;
}
// "Paid $40.00 · Value $86.00 (+$46.00)" at the top of the Purchase card (moved from under Melt, James 12-13: it read as a gain over melt).
function paidVsValue(c) {
  if (c.status !== "owned" || isInherited(c)) return "";
  const cost = costOf(c), v = bestEach(c);
  if (!(cost > 0) || v == null) return "";
  const val = v * qtyOf(c), d = val - cost;
  return `<div class="small" style="margin:4px 0 6px">Paid ${money(cost)} · Value ${money(val)} <span class="${signCls(d)}">(${d < 0 ? "−" : "+"}${money(Math.abs(d))})</span></div>`;
}
function purchaseCard(c, row) {
  const m = (k) => (num(c[k]) == null ? null : money(num(c[k])));
  const cost = costOf(c);
  const extras = BUY_EXTRAS.some((k) => num(c[k]) != null);
  const showPaid = settings().showPaid !== false; // Options › Coin pages › Show what I paid on coin pages (James 12-13)
  const body = [showPaid ? paidVsValue(c) : "", typeof coinReceiptRow === "function" ? coinReceiptRow(c, row) : "", row("Where", esc(c.source)), row("Seller", esc(c.seller)), row("Date", esc(dayText(c.acquired, true))),
    ...(showPaid ? [row(qtyOf(c) > 1 ? "Paid each" : "Paid", m("paid")), row("Tax", m("buyTax")), row("Shipping", m("buyShip")), row("Fees", m("buyFees")),
    extras || qtyOf(c) > 1 ? row("Total cost", cost == null ? null : "<b>" + money(cost) + "</b>") : ""] : []),
    row("Paid with", esc(c.payMethod)), row("Receipt number", esc(c.receiptNo))].join("");
  const rec = (c.receiptPhotos || []).length ? `<div class="detail-photos">${(c.receiptPhotos || []).map((p) => `<img src="${esc(photoSrc(p))}" alt="Receipt photo">`).join("")}</div>` : "";
  return body.replace(/\s/g, "") || rec ? `<div class="card"><b>Purchase</b>${body}${rec}</div>` : "";
}
function errorsCard(c, row) {
  const errs = listOf(c.mintErrors), probs = listOf(c.problems);
  if (!c.knownVar && !errs.length && !probs.length && !c.errorNote) return "";
  return `<div class="card"><b>Errors and problems</b>${row("Known variety", esc(c.knownVar))}${row("Mint errors", esc(errs.join(", ")))}${row("Problems", probs.length ? esc(probs.join(", ")) + ` <span class="muted small">(Details coin)</span>${wi("details")}` : null)}${c.errorNote ? `<div class="small" style="white-space:pre-wrap;margin-top:4px">${esc(c.errorNote)}</div>` : ""}</div>`;
}
/* ---------- Sale history (display only; every date shown is already saved) ---------- */
// The day Refund was last tapped on this coin ("" if never).
const lastRefundDay = (c) => { const t = Math.max(0, ...(c.refunds || []).map((r) => r.refundedAt || 0)); return t ? localDate(new Date(t)) : ""; };
// The show a sale was made at ("" if none, or the show is gone).
const saleShowName = (sale) => { const s = sale && sale.showId && typeof getShow === "function" ? getShow(sale.showId) : null; return s ? s.name : ""; };
// "where" for a history line: the Where, plus the show's name when the Where doesn't already say it.
const saleWhereLine = (sale) => { const w = whereText(sale), s = saleShowName(sale); return s && !w.includes(s) ? [w, s].filter(Boolean).join(" · ") : w; };
// One list, oldest first: Sold, Refunded, Sold again. Only for a coin with a refunded sale.
function saleHistoryCard(c) {
  // In sale order, so changing a refund's date never reshuffles the sales.
  const refunds = [...(c.refunds || [])].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || (a.refundedAt || 0) - (b.refundedAt || 0));
  if (!refunds.length) return "";
  const line = (word, sale, extra) => `<div class="sale-step"><b>${word}${sale.date ? " " + esc(sale.date) : ""}</b>${[esc(saleWhereLine(sale)), num(sale.amount) == null ? "" : money(num(sale.amount))].filter(Boolean).map((x) => " · " + x).join("")}${extra || ""}</div>`;
  const paid = (r) => (num(r.fees) || num(r.shipping) || num(r.insurance) ? `<div class="muted small">You still paid ${money(r2((num(r.fees) || 0) + (num(r.shipping) || 0) + (num(r.insurance) || 0)))} in fees and shipping.</div>` : "");
  const rows = refunds.map((r, i) => line(i ? "Sold again" : "Sold", r) + `<div class="sale-step"><b>Refunded${r.refundedAt ? " " + esc(localDate(new Date(r.refundedAt))) : ""}</b>${store.mode === "snapshot" ? "" : ` · <button class="link-btn" data-act="refundDate" data-id="${esc(c.id)}" data-i="${c.refunds.indexOf(r)}">${r.refundedAt ? "Change date" : "Add date"}</button>`}${paid(r)}</div>`);
  if (c.status === "sold" && c.sold) rows.push(line("Sold again", c.sold, ` <span class="muted small">← now</span>`));
  return `<div class="card sale-history"><b>Sale history</b>${rows.join("")}</div>`;
}
function viewCoin(r) {
  const c = getCoin(r.id);
  if (!c || c.status === "deleted") return `<div class="card empty">That coin isn't here. <button class="link-btn" data-go="coins">Back to My Coins</button></div>`;
  const q = qtyOf(c);
  const v = bestEach(c);
  const m = meltEach(c);
  const album = c.albumId ? getAlbum(c.albumId) : null;
  const row = (k, val) => (val == null || val === "" ? "" : `<div class="rowline"><span class="muted">${k}</span><span class="num" style="text-align:right">${val}</span></div>`);
  const sold = c.sold || {};
  return `${coinBackLink()}${eyeButton()}
    <h1 style="margin-top:10px">${esc(labelOf(c))}${isInherited(c) ? (c.status === "sold" ? ` <span class="sold-tag">Inherited${c.sold && c.sold.date ? " · sold " + esc(dayText(c.sold.date)) : " · sold"}</span>` : ` <span class="dns">Inherited · do not sell</span>`) : ""}${isKeptFor(c) ? ` <span class="dns">\u{1F512} Keeping for ${esc(keepForOf(c))}</span>` : ""} <button class="star" data-act="favToggle" data-id="${esc(c.id)}" aria-pressed="${!!c.fav}" aria-label="${c.fav ? "Remove from favorites" : "Add to favorites"}">${c.fav ? "★" : "☆"}</button></h1>
    ${album && c.status === "owned" ? `<div class="album-chip"><span aria-hidden="true">📖</span> In <button class="link-btn" data-go="album-${esc(album.id)}">${esc(albumTitle(album))}</button>${wherePartsOf(c).slice(1).map((x) => " \u203A " + esc(x)).join("")}</div>` : ""}
    <div class="small muted" style="margin:-4px 0 8px">ID <b>${c.cid ? esc(c.cid) : "No ID"}</b> <button class="link-btn" data-act="editId" data-id="${esc(c.id)}">${c.cid ? "Change" : "Add"}</button>${(c.oldCids || []).length ? ` · old ID${c.oldCids.length > 1 ? "s" : ""}: ${esc(c.oldCids.join(", "))}` : ""}</div>
    ${mintageLine(c)}${c.status === "owned" && itemOf(c) === "coin" ? coinCardHtml(c) : ""}${typeof coinInhHtml === "function" ? coinInhHtml(c) : ""}
    ${(c.photos || []).length ? `<div class="detail-photos">${c.photos.map((p, i) => `<div class="dp"><img src="${esc(photoSrc(p))}" alt="Coin photo">${c.photos.length > 1 && store.mode !== "snapshot" ? (i === 0 ? `<span class="ph-star on word" title="Main photo" aria-label="Main photo">Main photo</span>` : `<button type="button" class="ph-star word" data-act="starPhoto" data-id="${esc(c.id)}" data-i="${i}" aria-label="Make this the main photo">Make main</button>`) : ""}</div>`).join("")}</div>` : ""}
    <div class="card">
      ${row("Status", esc(STATUS_TEXT[statusKey(c)] || "") + (c.upgrade && c.status === "owned" ? " · Upgrade wanted" : ""))}
      ${itemOf(c) === "coin" ? row("Grade", esc(gradeText(c)) + cacBadge(c) + (photoGuideCode(c) ? ` <a class="btn photo-link" href="${esc(photoGuideUrl(c))}" target="_blank" rel="noopener">Visual grading guide ↗</a>` : "")) : ""}
      ${itemOf(c) === "coin" && c.described ? row("Described as", esc(c.described)) : ""}
      ${c.status === "owned" && (c.noNag || notAskedOf(c).length) ? row("Needs Attention", `Not asking about: ${c.noNag ? "anything" : notAskedOf(c).join(", ")} <button class="btn" data-act="askAgain" data-id="${esc(c.id)}">Ask again</button>`) : ""}
      ${itemOf(c) === "set" ? row("Set", esc(c.typeName)) : ""}
      ${itemOf(c) === "bullion" ? row("Type", esc(shapeName(c.bShape, c.metal))) + (c.bShape === "Note" ? row("Number on the note", esc(c.nDenom)) + row("State", esc(c.nState)) + row("Year printed", esc(c.year)) + row("Serial number", esc(c.bSerial)) + row("Gold", noteUnits(c) ? esc(noteFraction(c)) : null) : c.bShape === "Junk" ? row("Silver kind", junkKindOf(c)[0] + "%") + row("Face value", num(c.jFace) ? "$" + num(c.jFace) : null) + row("Pure silver", num(c.bWeight) ? esc(barWeightText(c)) : null) : row("Metal", esc(c.metal || "Silver")) + (c.bShape === "Coin" ? row("Year", esc(c.year)) + row("Country or maker", esc(c.bMaker)) : row("Maker", esc(c.bMaker))) + row("Serial number", esc(c.bSerial)) + row("Weight", num(c.bWeight) ? esc(barWeightText(c)) : null) + row("Purity", esc(c.bPurity))) : ""}
      ${stackOf(c) ? row("Stack", esc(stackOf(c))) : ""}
      ${itemOf(c) === "roll" ? row("Coins in roll", rollCountOf(c)) + row("Face value", rollFace(c) == null ? null : money(rollFace(c))) + row("Condition", esc([c.rollCond, c.bankWrap ? "Original bank wrap" : ""].filter(Boolean).join(" · "))) : ""}
      ${c.gradeMode === "cert" ? row("Cert number", esc(c.cert)) : ""}
      ${c.gradeMode === "cert" ? row("Catalog number", esc(c.catNo)) : ""}
      ${row("Holder", esc(holderText(c)))}
      ${(() => { const bx = c.boxId && getBox(c.boxId); return bx && c.status !== "sold" ? row(bx.type === "pocket" ? "Pocket album" : bx.type === "display" ? "Display box" : bx.type === "yearset" ? "Year set holder" : "Storage box", esc([boxText(c), ...keptParts(bx)].join(" \u203A "))) : ""; })()}
      ${row("COA", c.coa ? "Included" : null)}
      ${holderOf(c) !== "Other" ? row("Box / packaging", esc(c.packaging)) : ""}
      ${row("Quantity", q > 1 ? q : null)}
      ${itemOf(c) === "set" && v == null ? row("Value per set", `<span class="muted">No value yet</span> · <button class="link-btn" data-act="edit" data-id="${esc(c.id)}">Type one</button>`) : meltWins(c) ? row("Value" + eachWord(c) + " (melt)", money(v)) + `<div class="small muted" style="margin:2px 0 6px">Melt is higher than ${esc(rawValueWord(c))} (${money(rawBestEach(c))}), so melt is used.</div>` : row(itemOf(c) === "bullion" && valueSource(c) === "melt" ? "Value (melt)" : isJunk(c) ? "Value (junk = melt)" : valueSource(c) === "book" ? (bookLookup(c) && bookLookup(c).atLeast ? "Value each (at least, " + bookName() + ")" : "Value each (" + bookName() + ")") : itemOf(c) === "coin" && valueSource(c) === "melt" ? "Value" + eachWord(c) + " (melt only)" : valueSource(c) === "face" ? (meltKey(c) && num(c.oz) && spotPerOz(meltKey(c)) == null ? "Value each (face value, no " + meltKey(c) + " price yet)" : "Value each (face value)") : "Value" + eachWord(c) + (valueFromText(c.valueFrom) ? " (" + valueFromText(c.valueFrom) + ")" : ""), faceKeyNote(c) ? esc(faceKeyText(c)) : money(v))}
      ${itemOf(c) === "coin" && valueSource(c) === "melt" && !meltWins(c) && !isJunk(c) && c.gradeMode === "cert" ? `<div class="small muted" style="margin:2px 0 6px">Graded coins usually sell above melt: ${typeof vcOn === "function" && vcOn() ? "tap Check value, or use " : "use "}Verify cert or Check eBay sold.</div>` : ""}
      ${noBookNote(c) && !(typeof vcShowsPrice === "function" && vcShowsPrice(c)) ? `<div class="small muted" style="margin:2px 0 6px">${esc(noBookNote(c))}</div>` : ""}
      ${valueSource(c) === "entered" && bookPrice(c) != null ? row(bookName(), money(bookPrice(c)) + ` <span class="muted small">${esc(bookLookup(c).grade.replace(/^PR/, "PF"))}</span>`) : ""}
      ${typeof compareLinesHtml === "function" ? compareLinesHtml(c, row) : ""}
      ${row("Melt" + eachWord(c) + wi("melt"), m == null ? (needsWeight(c) ? "Melt unknown (add the weight)" : meltKey(c) ? "Enter spot price" : null) : money(m))}
      ${q > 1 ? row("Total value", money((bestEach(c) || 0) * q)) : ""}
      ${row("Metal", esc([c.metal, num(c.oz) ? num(c.oz) + " oz" + (itemOf(c) === "roll" ? " per coin" : itemOf(c) === "set" ? " in the set" : itemOf(c) === "bullion" ? " pure" : "") : ""].filter(Boolean).join(" · ")))}
    </div>
    ${c.notes ? `<div class="card"><div class="muted small">Notes</div><div style="white-space:pre-wrap">${esc(c.notes)}</div></div>` : ""}
    ${purchaseCard(c, row)}
    ${errorsCard(c, row)}
    ${c.trackNo ? `<div class="card"><b>${stageOf(c) === "coming" ? "On the way" : "Shipping"}</b>${row("Tracking", esc(c.trackNo))}${row("Carrier", esc(carrierOf(c) || "Not sure"))}${row("Received", esc(c.receivedDate || ""))}
      <a class="btn block" style="display:block;text-align:center;text-decoration:none;color:inherit;margin-top:8px" href="${esc(trackUrl(c))}" target="_blank" rel="noopener">Track package ↗</a></div>` : ""}
    ${stageOf(c) === "coming" ? `<button class="btn block primary" style="margin-bottom:8px" data-act="received" data-id="${esc(c.id)}">✓ Mark as received</button>` : ""}
    ${c.status === "gone" ? `<div class="card"><b>Gone</b>${row("Why", esc((c.gone && c.gone.reason) || ""))}${row("Date", esc((c.gone && c.gone.date) || ""))}<div class="small muted">Not counted in your totals.</div>${typeof isBrokenSet === "function" && isBrokenSet(c) ? `<div class="small" style="margin-top:6px">Its coins: ${setCoinsOf(c).map((x) => `<button class="link-btn" data-go="coin-${esc(x.id)}">${esc(labelOf(x))}</button>`).join(", ") || "none left"}</div>` : ""}</div>` : ""}
    ${c.fromSet && getCoin(c.fromSet) ? `<div class="small muted" style="margin:-4px 0 10px">From the set: <button class="link-btn" data-go="coin-${esc(c.fromSet)}">${esc(labelOf(getCoin(c.fromSet)))}</button></div>` : ""}
    ${c.otherInSpot && getAlbum(c.albumId) && albumSlots(getAlbum(c.albumId)).some((x) => x.id === c.slotId) ? `<div class="small" style="margin:-4px 0 10px;color:#b85c0c">Sits in the ${esc(otherSpotName(c))} spot of ${esc(albumTitle(getAlbum(c.albumId)))} as something else.</div>` : ""}
    ${c.status === "sold" ? `<div class="card"><b>Sold</b>${row("ID", esc(c.cid))}${row("Date", esc(sold.date))}${row("Sold for", money(num(sold.amount)))}${row("Shipping charged", num(sold.shipCharged) == null ? null : money(num(sold.shipCharged)))}${row("Platform fees", num(sold.fees) == null ? null : money(num(sold.fees)))}${row("Shipping paid", num(sold.shipping) == null ? null : money(num(sold.shipping)))}${row("Insurance", num(sold.insurance) == null ? null : money(num(sold.insurance)))}${row("Sales tax collected", num(sold.salesTax) == null ? null : money(num(sold.salesTax)))}${row("Paid with", esc(sold.payMethod))}${row("Check #", esc(sold.checkNo))}${row("Where", esc(whereText(sold)))}${row("Show", esc(saleShowName(sold)))}${row("Was kept in", esc(sold.keptIn))}${row("Sold to", esc(sold.to))}${row("Order number", esc(sold.orderNo))}${row("Tracking", sold.trackNo ? `<a href="${esc(trackUrl({ trackNo: sold.trackNo, trackCarrier: sold.carrier }))}" target="_blank" rel="noopener">${esc(sold.trackNo)} ↗</a>` : "")}${isInherited(c) ? "" : row("What you paid", costOf(c) == null ? null : money(costOf(c))) + row("Profit", typeof saleProfit === "function" ? `<b class="${signCls(saleProfit(c))}">${money(saleProfit(c))}</b>${costOf(c) == null ? ' <span class="small muted">(no cost entered)</span>' : ""}` : null)}</div>` : ""}
    ${c.status === "sold" && typeof orderCard === "function" ? orderCard(c) : ""}
    ${saleHistoryCard(c)}
    ${caseCard(c)}
    ${typeof askCard === "function" && !hideSellFor(c) ? askCard(c) : ""}
    ${certUrl(c) ? `<a class="btn block" style="display:block;text-align:center;text-decoration:none;color:inherit;margin-bottom:8px" href="${esc(certUrl(c))}" target="_blank" rel="noopener">Verify cert on ${esc(c.service)} ↗</a>` : ""}
    ${c.status === "sold" && c.sold && c.sold.whereType && !/^eBay/.test(c.sold.whereType) ? "" : `<a class="btn block" style="display:block;text-align:center;text-decoration:none;color:inherit" href="${esc(ebayUrl(c))}" target="_blank" rel="noopener">Check eBay sold ↗</a>`}
    ${c.status === "owned" && itemOf(c) === "set" && typeof openBreakUp === "function" && levelKey() !== "simple" ? `<button class="btn block" style="margin-bottom:8px" data-act="breakUp" data-id="${esc(c.id)}">Break up this set</button>` : ""}
    ${c.status === "owned" && ["coin", "bullion"].includes(itemOf(c)) ? `<button class="btn block" style="margin-bottom:8px" data-act="addAnother" data-id="${esc(c.id)}">+ Add another like this</button>` : ""}
    <div class="btn-row">
      <button class="btn${c.status === "owned" && stageOf(c) === "forsale" && levelKey() !== "simple" ? "" : " primary"}" data-act="edit" data-id="${esc(c.id)}">Edit</button>
      ${c.status === "owned" ? (levelKey() === "simple" ? "" : `${isInherited(c) ? `<button class="btn" data-act="sellLater" data-id="${esc(c.id)}">${c.sellLater ? "Remove my sell-eventually note" : "I'd like to sell this one eventually"}</button>` : stageOf(c) === "forsale" ? `<button class="btn" data-act="notForSale" data-id="${esc(c.id)}">Take off For sale</button>` : hideSelling() ? "" : `<button class="btn" data-act="forSale" data-id="${esc(c.id)}">For sale</button>`}${(!isInherited(c) || c.sellLater) && !hideSellFor(c) ? `<button class="btn${stageOf(c) === "forsale" ? " primary" : ""}" data-act="sell" data-id="${esc(c.id)}">Mark as sold</button>` : ""}${typeof bizButton === "function" ? bizButton(c) : ""}`) : c.status === "gone" ? (typeof isBrokenSet === "function" && isBrokenSet(c) ? "" : `<button class="btn" data-act="ungone" data-id="${esc(c.id)}">Move back to collection</button>`) : `<button class="btn" data-act="editSale" data-id="${esc(c.id)}">Edit sale</button>${typeof bizButton === "function" ? bizButton(c) : ""}<button class="btn" data-act="refund" data-id="${esc(c.id)}">Refund or cancel</button><button class="btn" data-act="unsell" data-id="${esc(c.id)}">Move back to collection</button>`}
      <button class="btn danger del" data-act="delete" data-id="${esc(c.id)}">Delete</button>
    </div>${c.status === "owned" && hideSellFor(c) && (!isInherited(c) || c.sellLater) ? `<details class="card" style="margin-top:8px"><summary><b>More</b></summary><div class="btn-row" style="margin-top:8px"><button class="btn" data-act="sell" data-id="${esc(c.id)}">Mark as sold</button></div></details>` : ""}`;
}

