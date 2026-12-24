// Step 9: text size. A setting (settings.textSize) that only changes how big the words look; no coin or other saved data is touched.
const TEXT_SIZES = [["normal", "Normal"], ["large", "Large"], ["xl", "Extra large"]];
const textSizeChips = () => `<div class="chips text-chips">${TEXT_SIZES.map(([k, n]) => { const on = textSizeKey() === k; return `<button class="chip ${on ? "on" : ""}" data-act="textSize" data-v="${k}" aria-pressed="${on}">${n}</button>`; }).join("")}</div>`;
const textSizeKey = () => { const k = settings().textSize; return k === "large" || k === "xl" ? k : "normal"; };
function applyTextSize() { const k = textSizeKey(); if (k === "normal") document.documentElement.removeAttribute("data-text"); else document.documentElement.setAttribute("data-text", k); }
// Photo guide page, Options page, live metal prices, pop-up sheet (split from app.js; plain script, shares the page's global names)
/* --- Photo guide --- */
function viewGuide() {
  return `<h1>Visual grading guide</h1>
    <div class="card">The visual grading guide shows photos of each coin type at every grade, so you can compare your coin side by side.
      <div class="btn-row"><a class="btn primary" style="text-align:center;text-decoration:none" href="https://www.pcgs.com/photograde" target="_blank" rel="noopener">Open visual grading guide ↗</a></div>
      <div class="hint">Opens in your browser.</div></div>
    <h2>Grades at a glance</h2>
    <div class="card">${GRADE_GUIDE.map(([g, d]) => `<div class="rowline" style="display:block"><b>${esc(gradeWord(g))}</b><div class="small muted">${esc(d)}</div></div>`).join("")}</div>`;
}

/* --- Options --- */
// Live metal prices from a free source (gold-api.com, no account). Asked for each metal; any it can't give stay as typed.
const SPOT_SYMBOLS = { gold: "XAU", silver: "XAG", platinum: "XPT", copper: "HG" };
const spotOffer = {}; // R12-5: live prices far from yours, waiting for your answer on Home (not saved)
// One time stamp per metal (older saves have only spotUpdated).
const spotStampOf = (key, s = settings()) => (s.spotAt || {})[key] || s.spotUpdated;
function spotAtWith(keys, stamp) {
  const s = settings(), at = {};
  SPOT_METALS.forEach((m) => { if (num((s.spot || {})[m.key]) != null && spotStampOf(m.key, s)) at[m.key] = spotStampOf(m.key, s); });
  keys.forEach((k) => { at[k] = stamp; });
  return at;
}
// S2-PS7: the prices Home and melt use right now, with their date (a typed or live price, or the built-in one while there is none).
function spotInUseHtml() {
  const day = (v) => { const d = new Date(/^\d{4}-\d\d-\d\d$/.test(v) ? v + "T12:00:00" : v); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
  const parts = SPOT_METALS.filter((m) => spotShown(m.key) != null).map((m) => {
    const b = builtinSpot(m.key) != null, when = b ? day(BUILTIN_SPOT.date) : spotStampOf(m.key) ? day(spotStampOf(m.key)) : "";
    return `${m.label} ${money(spotShown(m.key))}${when ? " (" + (b ? "built-in, " : "") + when + ")" : ""}`;
  });
  return `<div class="small spot-in-use" style="margin:6px 0">${parts.length ? "In use now: " + parts.join(" · ") : ""}</div>`;
}
function refreshSpotInUse() { const el = $(".spot-in-use"); if (el) el.outerHTML = spotInUseHtml(); }
function spotOfferHtml() {
  if (store.mode === "snapshot") return "";
  return SPOT_METALS.filter((m) => spotOffer[m.key] != null).map((m) => `<div class="lowtot spot-offer">${m.label} looks wrong: ${money(num(settings().spot[m.key]), "$0.00")} vs live ${money(spotOffer[m.key], "$0.00")}. Use live?<div class="btn-row"><button class="btn primary" data-act="spotUseLive" data-v="${m.key}">Use live</button><button class="btn" data-act="spotKeep" data-v="${m.key}">Keep mine</button></div></div>`).join("");
}
let spotFailed = false; // the last automatic or button fetch got nothing (shown on Home; not saved)
// Step 47c guard: a new metal price more than 40% away from the saved one is probably a glitch or a typo (the melt floor would
// spread it to every coin). Only checked while the saved price is under 30 days old, so a real long-term move is never blocked.
function spotOdd(key, v) {
  const s = settings(), base = (typeof spotBase !== "undefined" && spotBase[key]) || { prev: num((s.spot || {})[key]), stamp: spotStampOf(key, s) }; // while a box is being typed in, compare with the price from before the typing began
  const prev = base.prev;
  if (prev == null || prev <= 0 || v == null) return null;
  const age = base.stamp ? Date.now() - new Date(base.stamp).getTime() : Infinity;
  if (!(age < 30 * 864e5)) return null;
  return Math.abs(v - prev) / prev > 0.4 ? prev : null;
}
async function fetchSpotPrices(auto) {
  if (store.mode === "snapshot" || store.mode === "memory" || store.mode === "demo") return;
  if (auto && (navigator.onLine === false || !/^https?:/.test(location.protocol))) return; // not when opened as a plain file
  const btn = $("#spotFetch"); if (btn) { btn.disabled = true; btn.textContent = "Getting prices…"; }
  const got = {}, odd = [];
  await Promise.all(SPOT_METALS.map(async (m) => {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch("https://api.gold-api.com/price/" + SPOT_SYMBOLS[m.key], { signal: ctl.signal });
      clearTimeout(t);
      const j = await r.json(); const v = num(j && j.price);
      if (r.ok && v != null && v > 0) { if (spotOdd(m.key, v) != null) { odd.push(m.label); spotOffer[m.key] = Math.round(v * 100) / 100; } else { got[m.key] = Math.round(v * 100) / 100; delete spotOffer[m.key]; } }
    } catch (e) { /* offline or blocked: keep the old price */ }
  }));
  const n = Object.keys(got).length;
  spotFailed = n === 0;
  if (n) {
    const stamp = new Date().toISOString();
    saveSettings({ spot: { ...settings().spot, ...got }, spotUpdated: stamp, spotAt: spotAtWith(Object.keys(got), stamp) }, true);
    $$("[data-spot]").forEach((i) => { if (got[i.dataset.spot] != null) i.value = got[i.dataset.spot]; });
    const u = $("#spotStamp"); if (u) u.textContent = "Last updated " + stampText(stamp) + ".";
    refreshSpotInUse();
    if (!draft && typeof render === "function" && !$(".sheet")) render();
  }
  if (btn) { btn.disabled = false; btn.textContent = "Get live prices"; }
  if ((!n || odd.length) && typeof render === "function" && !draft && !$(".sheet")) render(); // show the "couldn't get prices" line
  if (odd.length) toast("The live " + odd.join(" and ").toLowerCase() + " price is far from yours. Home asks which to use.");
  else if (!auto) toast(n === SPOT_METALS.length ? "Prices updated." : n ? "Some prices updated. The rest stay as you typed them." : "Couldn't get prices. Check your connection, or type them in.");
}
// One line on Home (and in the Insurance Report pop-up) saying how fresh the metal prices are.
// Three states: fresh, old (over a day), and failed or none. The warning below it appears whenever a metal has no price.
// "10:21 PM" for today, "Dec 14, 10:21 PM" for an older stamp (Home price line).
function shortStamp(v) {
  const d = new Date(v);
  if (isNaN(d)) return stampText(v);
  const t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + t;
}
function priceStatusLine(inSheet) {
  if (store.mode === "snapshot") return "";
  const s = settings(), typeIn = inSheet ? `data-act="typeInPrices"` : `data-go="options" data-open="spot-prices"`;
  const anyPrice = SPOT_METALS.some((m) => num(s.spot[m.key]) != null);
  const age = s.spotUpdated ? Date.now() - new Date(s.spotUpdated).getTime() : NaN;
  const days = Math.floor(age / 86400000);
  const btn = (label, extra) => `<button class="sh-getp" ${extra}>${label}</button>`;
  let line;
  if (builtinWords()) {
    line = `<span class="sh-upd warn">${builtinWords()}</span>${btn("Type them in", typeIn)}${btn("Try again", 'id="spotFetch" data-act="fetchSpot"')}`;
  } else if (!anyPrice || spotFailed && !(age < 3600000)) {
    line = `<span class="sh-upd warn">Couldn't get live prices (no internet?)</span>${btn("Type them in", typeIn)}${btn("Try again", 'id="spotFetch" data-act="fetchSpot"')}`;
  } else if (days >= 1) {
    line = `<span class="sh-upd warn">Prices are ${days} day${days > 1 ? "s" : ""} old</span>${btn("Refresh", 'id="spotFetch" data-act="fetchSpot"')}`;
  } else {
    line = `<span class="sh-upd">${s.spotUpdated ? "Prices as of " + esc(shortStamp(s.spotUpdated)) : "Prices"}</span>${btn("↻ Refresh", 'id="spotFetch" data-act="fetchSpot" aria-label="Refresh prices"')}`;
  }
  return `<div class="sh-updrow">${line}</div>`;
}
// "Totals are low" note when an owned coin's metal has no price. Also used in the report pop-up.
function meltFloorNote() { // step 47c: says why a total is higher than the values typed in
  const n = countedCoins().filter(SEE_LISTS.melt[1]).length; // R12-16: the same coins Home counts; view-only files show it too
  return n ? `<div class="lowtot meltnote">Melt is used for ${n} coin${n > 1 ? "s" : ""} worth more as metal than their value. ${seeLink("melt", "display:block;margin:2px auto 0;padding:6px 12px;color:inherit;font-weight:700;text-decoration:underline")}</div>` : "";
}
function lowTotalNote(inSheet) {
  // B1 / S2-HE8: a few copper cents add under $1 even at a generous price (about $0.60 per troy oz), so they don't warrant a warning bar.
  const copperOz = ownedCoins().filter((c) => meltKey(c) === "copper").reduce((t, c) => t + (ozEach(c) || 0) * qtyOf(c), 0);
  const miss = metalsMissingPrice().filter((m) => m.key !== "copper" || copperOz * 0.6 >= 1), fl = (inSheet ? "" : spotOfferHtml()) + meltFloorNote();
  if (!miss.length || store.mode === "snapshot") return fl;
  return fl + `<div class="lowtot">Totals are low: add a ${esc(metalWords(miss))} price. <button class="link-btn" ${inSheet ? 'data-act="typeInPrices"' : 'data-go="options" data-open="spot-prices"'}>Type it in</button></div>`;
}
// When the first coin of a metal is saved and that metal has no price: ask once. Works offline (type it in).
function askMetalPrice(c) {
  const k = meltKey(c), s = settings();
  if (!k || !ozEach(c) || spotPerOz(k) != null || (s.priceAsked || {})[k]) return;
  if (["snapshot", "memory", "demo"].includes(store.mode) || (c.noGrade && quickCoinOk(c))) return;
  const m = SPOT_METALS.find((x) => x.key === k); if (!m) return;
  saveSettings({ priceAsked: { ...(s.priceAsked || {}), [k]: true } }, true);
  openSheet(`<div class="sheet-head"><h2>${esc(m.label)} price needed</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <p>To work out what this coin's ${esc(m.label.toLowerCase())} is worth, the app needs today's ${esc(m.label.toLowerCase())} price. Until then it shows the coin at face value.</p>
    <div class="btn-row"><button class="btn primary" data-act="ppFetch" data-v="${k}">Get live prices</button></div>
    <label class="f"><span>Or type it in ($ per ${esc(m.unit)})</span><input type="number" inputmode="decimal" step="0.01" min="0" id="ppInput" placeholder="0.00"></label>
    <div class="btn-row"><button class="btn" data-act="ppSave" data-v="${k}">Save this price</button><button class="btn" data-act="closeSheet">Later</button></div>
    <div class="hint">No internet? Typing it works fine. You can change prices any time in Options.</div>`);
}
// The value-book section: what's saved on this phone, the table list and the edition box. Lives at the bottom of Coin Value.
// The words "Red Book" come from the saved price record (bookName), so another value source needs no rewording.
function bookStatusLine() {
  const n = Object.keys(PRICE_BOOK.series || {}).length, name = bookName(), rec = store.docs.get("pricebook");
  if (store.mode === "snapshot") return name + " values in this file were worked out when it was made.";
  const what = name === "price list" ? "Prices" : name + " prices";
  if (!n) return "No " + (name === "price list" ? "price list" : name + " prices") + " on this phone.";
  const head = [PRICE_BOOK.edition, n + " series"].filter(Boolean).join(" · ");
  if (!rec || (store.mode !== "local" && store.mode !== "db")) return what + " in this window (not saved): " + head;
  const d = rec.savedAt ? new Date(rec.savedAt) : null;
  return what + " on this phone: " + head + (d && !isNaN(d) ? " · saved " + d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
}
function redBookHtml() {
  const s = settings(), name = esc(bookName());
  return `<h2>${esc(bookTitle())} values</h2>
    <div class="card"><div class="small" id="bookStatus" style="margin-bottom:8px"><b>${esc(bookStatusLine())}</b></div>${Object.keys(PRICE_BOOK.series).map((id) => `<div class="rowline"><span>${esc(TYPE_BY_ID[id] ? TYPE_BY_ID[id].name : id)}</span><span class="muted small">${Object.keys(PRICE_BOOK.series[id]).map((k) => ({ circ: "regular", fbl: "FBL", proof: "proof", sms: "SMS" }[k] || k)).join(" · ")}</span></div>`).join("")}
      <label class="f"><span>${esc(bookTitle())} edition</span><input type="text" data-setting="bookEdition" value="${esc(s.bookEdition || PRICE_BOOK.edition || "")}" placeholder="e.g. 2026"></label>
      <div class="hint">A coin with no value typed in uses its ${name} ${wi("redbook")} value. Coins below the lowest listed grade use melt.</div>
      ${store.mode === "snapshot" ? "" : `<div class="btn-row" style="margin-top:8px"><label class="btn file-btn" style="display:inline-block;text-align:center">Load a price file<input type="file" accept=".json,application/json" id="priceFile"></label><button class="btn" data-act="savePriceFile">Save price file</button></div><div class="hint">Load takes a price file (.json) you saved here with Save price file. Not a backup, not a spreadsheet.</div>
      <div class="btn-row" style="margin-top:8px"><label class="btn file-btn" style="display:inline-block;text-align:center">Load your own values file<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" id="ownValuesFile"></label><button class="btn" data-act="ovHelp">How it works</button></div><div class="hint">Takes a spreadsheet saved as CSV (.csv) with your own values, not a backup. Needs columns: Coin type, Year, Grade and Value.</div>
      <div class="hint" id="priceMsg">${Object.keys(PRICE_BOOK.series || {}).length ? "Keep a saved price file somewhere safe, like Google Drive." : "No prices yet. Tap Load a price file and pick the file you saved from this app. Typed values and melt still work."}</div>`}</div>
    ${typeof priceListsHtml === "function" ? priceListsHtml() : ""}`;
}
// Options: every section folds shut (closed by default, remembered). Splits the page at each heading.
// Options sections sit under six group headings, most-used first (step 15). Each section still folds on its own.
const OPT_GROUPS = [
  ["Prices and selling", ["spot-prices", "value-sources", "selling", "photo-fill", "seller-mode"]],
  ["Backup and your data", ["backup-and-restore", "spreadsheet", "recently-deleted"]],
  ["Reports and sharing", ["insurance-report", "share-a-snapshot", "share-coin-cabinet"]],
  ["Look and Home", ["text-size", "shelf-style", "home-shelf", "show-on-home"]],
  ["Adding coins", ["adding-coins", "needs-attention", "coin-id-style", "inheritances"]],
  ["Demo and help", ["help", "try-the-demo", "guided-first-coin", "whats-new", "report-a-problem"]],
];
function viewOptions() {
  const open = settings().optOpen || {};
  const parts = optionsHtml().split(/(?=<h2[ >])/);
  const head = parts.shift(); // the "Options" title
  const tail = parts[parts.length - 1], cut = tail.indexOf('<h2 class="about-h">');
  let foot = "";
  if (cut >= 0) { foot = tail.slice(cut); parts.pop(); if (cut > 0) parts.push(tail.slice(0, cut)); }
  const secs = parts.map((p) => {
    const m = p.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/);
    if (!m) return { key: "", html: p };
    const title = m[1], dk = p.match(/^<h2[^>]*data-key="([^"]+)"/), key = dk ? dk[1] : title.replace(/<[^>]*>/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-"); // data-key keeps the fold state when the heading words change
    const on = !!open[key];
    return { key, html: `<h2 class="fold"><button class="fold-btn" data-act="optSec" data-v="${key}" aria-expanded="${on}"><span>${title}</span><i aria-hidden="true">${on ? "▾" : "▸"}</i></button></h2>${on ? p.slice(m[0].length) : ""}` };
  });
  const used = new Set();
  const lvl = secs.find((x) => x.key === "how-much-to-show"); if (lvl) used.add(lvl); // the level section stays first
  const grouped = OPT_GROUPS.map(([name, keys]) => {
    const mine = secs.filter((x) => !used.has(x) && keys.some((k) => x.key === k || x.key.startsWith(k + "-")));
    mine.forEach((x) => used.add(x));
    return mine.length ? `<h3 class="optgroup">${name}</h3>` + mine.map((x) => x.html).join("") : "";
  }).join("");
  const out = head + (lvl ? lvl.html : "") + grouped + secs.filter((x) => !used.has(x)).map((x) => x.html).join("") + foot;
  fillSpaceNote();
  return out;
}
// 26: how much room the app and its photos use on this phone. A note only; the browser's own estimate, so "about".
const bytesText = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : n >= 1e6 ? Math.round(n / 1e6) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB");
function fillSpaceNote() {
  setTimeout(async () => {
    const el = document.getElementById("spaceMsg");
    if (!el || !navigator.storage || !navigator.storage.estimate) return;
    try { const e = await navigator.storage.estimate(); if (e && e.usage != null) el.textContent = "Room used on this device by the app and its photos: about " + bytesText(e.usage) + "."; } catch (err) { /* no estimate here */ }
  }, 0);
}
function optionsHtml() {
  const s = settings();
  const del = deletedCoins().sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  return `<h1>Options</h1>
    ${typeof levelOptionsHtml === "function" ? levelOptionsHtml() : ""}
    <h2>Spot prices</h2>
    <div class="card"><div class="small muted">Spot price ${wi("spot")}: what a metal is trading for today.</div>
      ${spotInUseHtml()}
      ${SPOT_METALS.map((m) => `<label class="f"><span>${m.label} ($ per ${m.unit})</span><input type="number" inputmode="decimal" step="0.01" min="0" data-spot="${m.key}" value="${esc(s.spot[m.key] ?? "")}" placeholder="${builtinSpot(m.key) != null ? "built-in " + builtinSpot(m.key).toFixed(2) : "0.00"}"></label>`).join("")}
      <div class="btn-row"><button class="btn" id="spotFetch" data-act="fetchSpot">Get live prices</button><button class="btn" data-go="melt">Melt Table</button></div>
      <div class="hint">Filled in for you when the app opens, or tap the button. You can also type prices. <span id="spotStamp">${s.spotUpdated ? "Last updated " + esc(stampText(s.spotUpdated)) + "." : ""}</span> <a href="https://www.kitco.com/" target="_blank" rel="noopener">Look up current prices ↗</a></div>
    </div>
    ${typeof valueSourcesOptionsHtml === "function" ? valueSourcesOptionsHtml() : ""}
    <h2>Text size</h2>
    <div class="card">${textSizeChips()}
      <div class="hint">Makes all the words in the app bigger. This works the same on iPhone and Android. Only how the app looks changes, nothing saved.</div></div>
    <h2>Shelf style</h2>
    <div class="card"><div class="chips">${(typeof SHELF_STYLES !== "undefined" ? SHELF_STYLES : []).map(([k, n]) => { const on = shelfStyle() === k; return `<button class="chip ${on ? "on" : ""}" data-act="shelfStyle" data-v="${k}" aria-pressed="${on}">${n}</button>`; }).join("")}</div>
      <div class="hint">Bookcase: wood shelves; at night only the page around it goes dark. Safe: steel walls, dark all the time.</div></div>
    <h2>Home shelf</h2>
    <div class="card">${typeof shelfOptionsHtml === "function" ? shelfOptionsHtml() : ""}</div>
    ${typeof sellerOptionsHtml === "function" && levelAtLeast("everything") ? sellerOptionsHtml() : ""}
    ${typeof sellingOptionsHtml === "function" ? sellingOptionsHtml() : ""}
    ${!sampleApi && typeof photoFillOptionsHtml === "function" ? photoFillOptionsHtml() : ""}
    <h2>Show on Home</h2>
    <div class="card">
      ${SPOT_METALS.map((m) => `<label class="switch"><span>${m.label} spot price</span><input type="checkbox" data-act="hideSpot" data-v="${m.key}" ${s.hideSpot[m.key] ? "" : "checked"}></label>`).join("")}
      <label class="switch"><span>Sold results<div class="small muted">Turns on by itself at your first sale.</div></span><input type="checkbox" data-act="showSold" ${s.showSold ? "checked" : ""}></label>
      <label class="switch"><span>Melt value by metal</span><input type="checkbox" data-act="homeTog" data-v="showMeltSec" ${s.showMeltSec !== false ? "checked" : ""}></label>
      <label class="switch"><span>Value over time</span><input type="checkbox" data-act="homeTog" data-v="showHistory" ${s.showHistory !== false ? "checked" : ""}></label>
      <label class="switch"><span>Recently added</span><input type="checkbox" data-act="homeTog" data-v="showAdded" ${s.showAdded !== false ? "checked" : ""}></label>
      <label class="switch"><span>Recently sold</span><input type="checkbox" data-act="homeTog" data-v="showSoldList" ${s.showSoldList !== false ? "checked" : ""}></label>
    </div>
    ${typeof inhOptionsHtml === "function" ? inhOptionsHtml() : ""}
    <h2>Coin pages</h2>
    <div class="card">
      <label class="switch"><span>Show what I paid on coin pages<div class="small muted">Turn off to hide the price you paid and the gain on each coin's page.</div></span><input type="checkbox" data-act="homeTog" data-v="showPaid" ${s.showPaid !== false ? "checked" : ""}></label>
    </div>
    <h2>Adding coins</h2>
    <div class="card">
      <label class="switch"><span>Junk silver goes in My Silver Stack<div class="small muted">For new junk silver coins. Coins you already saved don't change.</div></span><input type="checkbox" data-act="homeTog" data-v="junkStack" ${s.junkStack !== false ? "checked" : ""}></label>
      <label class="switch"><span>Don't ask before putting a coin up for sale</span><input type="checkbox" data-act="homeTog" data-v="skipForSaleAsk" ${s.skipForSaleAsk ? "checked" : ""}></label>
    </div>
    ${store.mode === "snapshot" ? "" : `<h2>Needs Attention</h2>
    <div class="card"><div class="small muted">What a coin is asked about when it's blank. Year, weight and date inherited are always asked.</div>
      ${NEED_KINDS.map(([k, label]) => `<label class="switch"><span>${label}</span><input type="checkbox" data-act="needAsk" data-v="${k}" ${asksFor(k) ? "checked" : ""}></label>`).join("")}
    </div>`}
    ${store.mode === "snapshot" || typeof idStyleOptionsHtml !== "function" ? "" : idStyleOptionsHtml()}
    ${store.mode === "demo" ? "" : `    <h2 data-key="spreadsheet">Spreadsheet (CSV): export and import</h2>
    <div class="card">Save all your coins as a spreadsheet file (CSV), or bring coins in from your own spreadsheet. Save it as a CSV first.
      <div class="btn-row"><button class="btn" data-act="export">Export CSV</button><button class="btn" data-act="openImport">Import CSV</button></div><div class="hint">Import takes a spreadsheet saved as CSV (.csv). A backup file goes under Backup and restore.</div>
      ${s.lastImport && s.lastImport.ids ? `<div class="hint" style="margin-top:8px">Last import: ${s.lastImport.count} row${s.lastImport.count === 1 ? "" : "s"} on ${esc(s.lastImport.at)}. <button class="link-btn" data-act="undoImport">Remove them</button></div>` : ""}</div>
    <h2>Backup and restore</h2>
    <div class="card">${store.mode === "db" ? "Save everything, photos included, in one file. This is also how you move your coins into the " + APP_NAME + " app on your phone." : "Save everything, photos included, in one file, or bring coins in from a backup."}
      ${settings().lastBackup ? `<div class="small muted" style="margin-top:6px">Last backup: ${esc(settings().lastBackup)}</div>` : ""}
      <div class="btn-row"><button class="btn" data-act="openBackup">Backup and restore</button></div>
      <div class="hint">Restore takes a backup file from this app (.json), not a spreadsheet or a price file.</div>
      <div class="hint" id="spaceMsg"></div></div>
`}
    ${store.mode === "demo" ? `<h2>Backup and restore</h2><div class="card">Backup is in your real app. Nothing in this demo is saved.</div>` : ""}
${SHARE_OFF ? "" : `    <h2 data-key="share-coin-cabinet">Share this app</h2>
    <div class="card">${s.hideShare ? "" : `Send someone the link so they can install ${APP_NAME}. They get their own, separate collection: they can't see your coins, and you can't see theirs.
      <div class="btn-row"><button class="btn" data-act="shareApp">Share the app</button></div>`}
      <label class="switch"><span>Hide the Share buttons<div class="small muted">Takes away Share the app and Share a snapshot, so testers don't pass the app around.</div></span><input type="checkbox" data-act="homeTog" data-v="hideShare" ${s.hideShare ? "checked" : ""}></label></div>`}
    ${store.mode === "demo" ? "" : `<h2>Try the demo</h2>
    <div class="card">Look around a made-up sample collection (about 120 coins, rolls, bars, albums and a coin show). It is kept apart from your real coins, and nothing you do there is saved.
      <div class="btn-row"><button class="btn" data-act="tryDemo">Try the demo</button></div></div>`}
    ${typeof helpHtml === "function" ? helpHtml() : ""}
    <h2>Guided first coin</h2>
    <div class="card">A one-minute walk-through of adding a coin, with small tips over the real form. Nothing is saved unless you save the coin.
      <div class="btn-row"><button class="btn" data-act="guideStart">Show me how</button></div></div>
    ${s.hideShare || SHARE_OFF ? "" : `    <h2>Share a snapshot</h2>
    <div class="card">Save a view-only copy of your collection as one file to send to friends. What you paid, sources, notes and buyers are left out unless you choose to include them. ${wi("snapshot")}
      <div class="btn-row"><button class="btn" data-act="openSnapshot">Share a snapshot</button></div></div>`}
    <h2>Insurance Report</h2>
    <div class="card">A dated, itemized list of every coin you own with values and totals, ready to print or save as a PDF for your insurance agent.
      <div class="btn-row"><button class="btn" data-act="openReport">Create insurance report</button></div></div>
    <h2>What's new</h2>
    <div class="card">See what changed in the latest updates.
      <div class="btn-row"><button class="btn" data-act="whatsNew">What's new</button></div></div>
    <h2>Send feedback</h2>
    <div class="card">Something wrong or confusing, or an idea for the app? Either button opens an email with your app version and phone type filled in.
      <div class="btn-row"><button class="btn" data-act="reportProblem">Report a problem</button><button class="btn" data-act="suggestIdea">Suggest an idea</button></div></div>
    <h2>Recently deleted</h2>
    ${del.length ? `<div class="list">${del.map((c) => `<div class="coin-row">${thumbHtml(c)}<span class="coin-main"><span class="coin-label">${esc(labelOf(c))}</span><span class="coin-sub">${esc(gradeText(c))}</span></span>
      <button class="btn" data-act="restore" data-id="${esc(c.id)}">Restore</button><button class="btn danger" data-act="purge" data-id="${esc(c.id)}" aria-label="Delete forever">✕</button></div>`).join("")}</div>` : `<div class="card empty">Nothing deleted.</div>`}
    <h2 class="about-h">About this app</h2>
    <p class="small muted app-version">${APP_NAME} version ${APP_VERSION}</p>
    <div class="about-links"><button class="link-btn" data-act="checkUpdate">Check for updates</button><button class="link-btn" data-act="openLegal" data-k="terms">Terms of use</button><button class="link-btn" data-act="openLegal" data-k="privacy">Privacy note</button></div>
    <p class="small muted">Questions: <a href="mailto:Coinappfeedback@gmail.com">Coinappfeedback@gmail.com</a></p>
    <p class="small muted legal-foot">${esc(LEGAL_FOOTER)}</p>
    <p class="small muted">${store.mode === "db" ? "Your coins are saved to your Claude account and are private to you." : store.mode === "local" ? "Your coins are saved on this device only, and are private to you. Save a backup now and then, in case the device is lost or reset." : "Practice mode: nothing is saved."}</p>`;
}

/* ---------- sheets (pop-ups) ---------- */
// Back button: an open pop-up owns one history entry (more for a pop-up opened over another), so Back closes
// only the top pop-up and never leaves the page. Closing any other way removes those entries again.
let sheetMarks = 0, sheetLayers = [], sheetPopping = false, sheetPushAfter = false;
function sheetMark() { try { history.pushState({ sheet: 1, d: sheetMarks + 1 }, "", location.href); sheetMarks++; sheetOnMark = true; } catch (e) { /* no history: skip */ } }
// A pop-up that closed by itself leaves its history entries behind (going back there now would race with page changes).
// They are marked "left over", and Back skips over them, so no Back press is ever wasted.
let sheetLastHref = location.href, sheetSkipping = false;
let sheetOnMark = !!(history.state && (history.state.sheet || history.state.stale));
function sheetUnmark() {
  if (!sheetMarks) return;
  sheetMarks = 0;
  try { history.replaceState({ stale: 1 }, "", location.href); sheetOnMark = true; } catch (e) { /* skip */ }
}
let sheetPopCb = null;
function openSheet(html, cls) {
  const w = $("#sheet"), fresh = w.hidden;
  w.innerHTML = `<div class="sheet ${cls || ""}" role="dialog" aria-modal="true">${html}</div>`;
  w.hidden = false;
  document.body.style.overflow = "hidden";
  if (fresh) { if (sheetPopping) sheetPushAfter = true; else sheetMark(); }
}
// A small pop-up (like the ⓘ help) over a form: the form stays where it is (dimmed, typing untouched) and the small pop-up sits on top of it.
function topSheet() { let t = $("#sheetTop"); if (!t) { t = document.createElement("div"); t.id = "sheetTop"; t.className = "sheet-wrap"; t.style.zIndex = 41; t.hidden = true; document.body.appendChild(t); } return t; }
function hideTopSheet() { const t = $("#sheetTop"); if (t) { t.hidden = true; t.innerHTML = ""; } }
function openSheetOver(html, cls) {
  const w = $("#sheet"), t = topSheet(), covering = !w.hidden && w.querySelector(".sheet");
  if (!covering) { openSheet(html, cls); return; }
  if (t.hidden) { sheetLayers.push({ over: 1 }); sheetMark(); } // one history entry per pop-up on top
  t.innerHTML = `<div class="sheet ${cls || ""}" role="dialog" aria-modal="true">${html}</div>`;
  t.hidden = false;
}
function sheetLayerBack() { // true if it took the small pop-up off the form
  const l = sheetLayers.pop(); if (!l) return false;
  hideTopSheet();
  return true;
}
// A very quick second tap on ✕ lands on the page behind once the pop-up is gone: swallow a click at the same spot right after a ✕ tap.
let sheetXTap = null;
document.addEventListener("click", (e) => {
  const x = e.target.closest && e.target.closest("#sheet, #sheetTop") ? e.target.closest("button.x, [data-act=closeSheet], [data-act=wordBack]") : null;
  if (x) { sheetXTap = { t: Date.now(), x: e.clientX, y: e.clientY }; return; }
  const k = sheetXTap; sheetXTap = null;
  if (k && e.isTrusted && Date.now() - k.t < 400 && Math.abs(e.clientX - k.x) < 30 && Math.abs(e.clientY - k.y) < 30 && !e.target.closest("#sheet, #sheetTop")) { e.preventDefault(); e.stopPropagation(); }
}, true);
// Typing in an open form (new coin, Fill spots, new album): Back or a tap outside asks before throwing it away.
let formTouched = false;
function sheetUnsaved() {
  if ($("#sheet").hidden) return "";
  if ($("#fillForm") && typeof fillTicked === "function" && fillTicked()) return "list";
  if (!formTouched) return "";
  if (draft && draft._isNew) return "coin";
  if ($("#coinForm")) return "edit";
  if ($("#fillForm")) return "list";
  if ($("#albumForm")) return "album";
  if ($("#purchaseForm")) return "purchase";
  if ($("#buForm")) return "break-up";
  return "";
}
function askDiscard(kind) {
  if (kind === "list" && typeof fillTicked === "function" && fillTicked()) { fillAsk(); return; }
  openSheetOver(`<div class="sheet-head"><h2>${kind === "edit" ? "Discard your changes?" : "Discard this " + kind + "?"}</h2></div><p>${kind === "edit" ? "The changes you made to this coin will be lost." : "What you typed will be lost."}</p>
    <div class="btn-row"><button class="btn danger" data-act="discardYes">Discard</button><button class="btn primary" data-act="wordBack">Keep editing</button></div>`);
}
function closeSheet() {
  const backToReceipt = !!(draft && draft._forPurchase && typeof pd !== "undefined" && pd); // a coin started from a receipt: closing it returns to the receipt
  formTouched = false;
  const w = $("#sheet");
  if (w.querySelector("#purchaseForm") && typeof dropKeptReceipt === "function") dropKeptReceipt(); // R13-22: closed on purpose
  w.hidden = true;
  w.innerHTML = "";
  document.body.style.overflow = "";
  draft = null;
  sheetLayers = []; hideTopSheet();
  if (typeof clearStash === "function") clearStash();
  sheetUnmark();
  if (backToReceipt) renderPurchaseForm();
}
window.addEventListener("popstate", () => {
  const was = sheetOnMark, now = !!(history.state && (history.state.sheet || history.state.stale)), same = location.href === sheetLastHref;
  const justSkipped = sheetSkipping; sheetSkipping = false;
 
  sheetOnMark = now; sheetLastHref = location.href; // (a page change by link also fires popstate: told apart by the changed address)
  if (sheetPopping) { // our own history step finished
    sheetPopping = false; const cb = sheetPopCb; sheetPopCb = null;
    if (sheetPushAfter) { sheetPushAfter = false; if (!$("#sheet").hidden) sheetMark(); }
    if (cb) cb(); return;
  }
  if (sheetMarks && justSkipped) return; // our own step back over a Forward press: done
  if (sheetMarks && history.state && history.state.sheet && history.state.d >= sheetMarks) { sheetSkipping = true; history.back(); return; } // Forward onto a pop-up entry that was already closed by Back: stay put, keep the form and its typing
  if (sheetMarks) { // the person pressed Back with a pop-up open: close only the top pop-up
    sheetMarks--;
    if (!sheetLayerBack()) { const kind = sheetUnsaved(); if (kind) { sheetMark(); askDiscard(kind); return; } formTouched = false; const back = !!(draft && draft._forPurchase && typeof pd !== "undefined" && pd); const w = $("#sheet"); if (w.querySelector("#purchaseForm") && typeof dropKeptReceipt === "function") dropKeptReceipt(); w.hidden = true; w.innerHTML = ""; document.body.style.overflow = ""; draft = null; sheetLayers = []; hideTopSheet(); if (typeof clearStash === "function") clearStash(); sheetMarks = 0; if (back) renderPurchaseForm(); }
    return;
  }
  if (now || (was && same && !justSkipped)) { sheetSkipping = true; history.back(); } // landed on, or just left, a left-over pop-up entry: it is the same page, so step over it
});
window.addEventListener("hashchange", () => { sheetLastHref = location.href; sheetOnMark = !!(history.state && (history.state.sheet || history.state.stale)); });
// Escape or tapping outside: some pop-ups (like New want list) go back instead of closing.
function dismissSheet() { if (sheetLayers.length) { actions.wordBack(); return; } if (typeof sheetDismiss === "function" && sheetDismiss()) return; const kind = sheetUnsaved(); if (kind) { askDiscard(kind); return; } closeSheet(); }
$("#sheet").addEventListener("click", (e) => { if (e.target.id === "sheet") dismissSheet(); });
document.addEventListener("click", (e) => { if (e.target.id === "sheetTop") dismissSheet(); });

