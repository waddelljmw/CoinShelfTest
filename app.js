// The coin app. Plain JavaScript, no build step.
"use strict";

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const num = (v) => (v === "" || v == null || isNaN(+v) ? null : +v);
let HIDE_NOW = false; // true only while Home or a coin page is being drawn with "hide values" on
const HIDDEN_TEXT = "•••";
const money = (n, dash = "—") => (n == null || isNaN(n) ? dash : HIDE_NOW ? HIDDEN_TEXT : n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const pct = (n) => (n == null || !isFinite(n) ? "—" : HIDE_NOW ? HIDDEN_TEXT : (n >= 0 ? "+" : "") + (n * 100).toFixed(1) + "%");
// A market price (spot or a coin's melt each) is not your coin value, so "hide values" leaves it showing.
const moneyOpen = (n, dash = "—") => { const h = HIDE_NOW; HIDE_NOW = false; try { return money(n, dash); } finally { HIDE_NOW = h; } };
const signCls = (n) => (n == null ? "" : n >= 0 ? "pos" : "neg");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// Dates use the phone's own time zone (toISOString would use London time and roll over early in the evening).
const localDate = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const today = () => localDate(new Date());
const TYPE_BY_ID = Object.fromEntries(COIN_TYPES.map((t) => [t.id, t]));
// The app's version. Goes up with every merged change (see CLAUDE.md), and shows at the bottom of Options.
// S2a (owner's call 12-05): Share the app and Share a snapshot are switched OFF until after testers. Nothing is deleted;
// tests turn them on with window.SHARE_ON. To bring them back for everyone, change this to false.
const SHARE_OFF = !window.SHARE_ON;
const APP_VERSION = "0.182.0";
// The name people see. Change it here; index.html's <title> and manifest.webmanifest can't read this, so tests/appname.js checks they match.
// Internal names (storage, backup kind, cache) stay "coin-cabinet" so saved coins and old backups keep working.
const APP_NAME = "Inside My Coin Collection";
const FEEDBACK_EMAIL = "coinappfeedback@gmail.com"; // feedback-only address; this file is public
const APP_FILE = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-"); // start of every saved file's name
document.title = APP_NAME;
document.querySelector(".brand-name").textContent = APP_NAME;
const shortName = (t) => t.name.replace(/\s*\(.*\)\s*$/, "");
const normMint = (m) => (m === "P" ? "" : m || "");
// Step 4c: mint "?" = "Can't tell". It finds no album spot, filter or mintage, but values use the plain-date (no mint mark) price.
// A blank mint means "No mint mark" (Philadelphia); mintOk: true marks one the user picked on purpose, so it isn't flagged.
const CANT_TELL = "?";
const valueMint = (m) => (m === CANT_TELL ? "" : normMint(m));
const dateText = (c) => (c.year ? String(c.year) + (c.mint === CANT_TELL ? " (mint?)" : c.mint ? "-" + c.mint : "") : "");

/* ---------- storage ---------- */
// Each person's coins live in their own private area: data/users/<id>/<key>.
// Keys: "settings", "c_<id>" for coins, "a_<id>" for albums.
const store = { mode: "loading", docs: new Map(), coll: null };
const writeChains = new Map();
let assetsApi = null;
let downloadsApi = null;
let sampleApi = null; // Claude, for reading coin photos (null when not available)

const DEFAULT_SETTINGS = {
  kind: "settings",
  spot: { gold: null, silver: null, platinum: null, copper: null },
  spotUpdated: null,
  hideSpot: {},
  hideShare: false, // idea 125: hides the Share the app and Share a snapshot buttons (for testers)
  hideValues: false, // Step 4.4: the eye button hides every dollar amount on Home and coin pages
  homeClosed: {}, // Home sections the user has folded shut
  hiddenGroups: [], // groups left out of the Home totals
  hiddenStacks: [], // stacks left out of the Home totals
  showSold: false,
  showHistory: true,
  showAdded: true,
  showSoldList: true,
  showMeltSec: true,
  soldAutoDone: false,
  bookEdition: "",
  valueSources: [], // step 44b: his own value source names [{id, name}]
  fillFrom: "", // step 44b: which price list fills blank coins ("" = list 1)
  shelfStyle: "bookcase", // Home look: "bookcase" or "safe"
  shelfLayout: { order: [], hidden: {}, hiddenItems: {}, pins: {} }, // Step 4.4: shelf order, hidden shelves/items, pins
};

function showBanner(text) {
  const b = $("#banner");
  if (!text) { b.hidden = true; return; }
  b.textContent = text;
  b.hidden = false;
}

/* ---------- saved-data version (4-box rule, box 2) ----------
   DATA_VERSION says what saved records mean. Raise it only together with a convert-on-read step for older records.
   It is stamped on the settings record and on every backup; a backup from a higher version is refused. */
const DATA_VERSION = 3; // 2 (step 52i): buy info on inherited coins lives in c.prior; older coins convert on read (convertPriorAll). 3 (S2a): coins in variety spots carry the variety; picked 1976-S Silver Clad is silver (convertVarietyAll)
function stampDataVersion(canSave) {
  const saving = (store.mode === "local" || store.mode === "db") && canSave !== false;
  if (typeof convertPriorAll === "function") convertPriorAll(saving); // convert on read, every start (does nothing once converted)
  if (typeof convertVarietyAll === "function") convertVarietyAll(saving); // S2a (DATA_VERSION 3)
  if ((store.mode !== "local" && store.mode !== "db") || canSave === false) return;
  const v = num((store.docs.get("settings") || {}).dataVersion);
  if (v == null || v < DATA_VERSION) saveSettings({ dataVersion: DATA_VERSION }, true);
}

/* ---------- the price list (Step 11.2) ----------
   Prices live in ONE saved record on the phone, key "pricebook":
   { kind: "pricebook", format: 1, source, edition, series, mintage, savedAt }.
   Since Step 11.3 no prices ship with the app: you load a price file in Options (pricefile.js). A starting copy
   (SHIPPED_PRICE_BOOK) can only be supplied by a test page (tests/_compat.js); the real app has none. */
const emptyBook = () => ({ source: "", edition: "", series: {}, mintage: {} });
let PRICE_BOOK = emptyBook();
const shippedBook = () => (typeof SHIPPED_PRICE_BOOK !== "undefined" && SHIPPED_PRICE_BOOK && Object.keys(SHIPPED_PRICE_BOOK.series || {}).length ? SHIPPED_PRICE_BOOK : null);
const usableBook = (r) => !!(r && r.series && typeof r.series === "object");
// The name printed next to a value ("Red Book" today). Another value source later only changes the record.
const bookName = () => PRICE_BOOK.source || "price list"; // his own name for it when he gave one; the app never names a publisher
const bookTitle = () => bookName().replace(/^./, (x) => x.toUpperCase());
// The Coin Value card heading: "Red Book values", but "My values", not "My values values" (lab 12-13, James).
const bookHeading = () => (/\b(values|prices)$/i.test(bookName().trim()) ? bookTitle() : bookTitle() + " values");
// Called at the end of every start path. canSave is false while the Claude copy has only shown its cached records.
function loadPriceBook(canSave) {
  stampDataVersion(canSave);
  const m = store.mode, rec = store.docs.get("pricebook"), ship = shippedBook();
  if (m === "demo") { PRICE_BOOK = emptyBook(); return; } // the demo shows no book values
  if (m === "snapshot") { PRICE_BOOK = { ...emptyBook(), ...((window.COIN_SNAPSHOT && window.COIN_SNAPSHOT.book) || {}) }; return; } // values are stamped on each coin
  if (m === "local" || m === "db") {
    const act = typeof activeBookKey === "function" ? activeBookKey() : "pricebook"; // step 44b: up to 3 lists, one fills blank coins
    if (act !== "pricebook") { PRICE_BOOK = { ...emptyBook(), ...store.docs.get(act) }; return; }
    if (usableBook(rec)) { PRICE_BOOK = { ...emptyBook(), ...rec }; return; }
    // Copy ONLY when there is no record. Never overwrite one, so a price file loaded later always wins.
    // ...and only a whole copy: if one of the two shipped files didn't arrive, save nothing and try again next time.
    if (ship && ship.complete && canSave !== false && !store.bookCopyTried) {
      store.bookCopyTried = true;
      put("pricebook", { kind: "pricebook", format: 1, source: ship.source || "", edition: ship.edition || "", series: ship.series, mintage: ship.mintage || {}, savedAt: new Date().toISOString() }, true);
      return; // put() sets PRICE_BOOK
    }
  }
  PRICE_BOOK = ship ? { ...emptyBook(), ...ship } : emptyBook(); // private window: use the shipped copy, save nothing
}

// Demo mode (Step 9.1, reworked 95): opens as an empty new collection; "See a full sample collection" (or ?demo=full) loads the made-up coins. Kept in memory only. catalog/demo.js is fetched only when the demo opens.
function demoBanner(full) {
  $("#banner").innerHTML = `PRACTICE DEMO: these aren't your real coins, and nothing you add is saved. ${full ? "" : `<button class="link-btn" data-act="demoFull">See a full sample collection</button> `}<button class="link-btn" data-act="exitDemo">Leave demo</button>`;
  $("#banner").hidden = false;
}
function demoLoadFull(big) {
  store.docs = new Map(demoDocs(big));
  store.docs.set("history", demoHistory());
  demoBanner(true);
}
async function startDemo() {
  await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "catalog/demo.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  store.mode = "demo";
  document.body.classList.add("demo");
  if (/[?&]demo=big(&|$)/.test(location.search)) demoLoadFull(true); // about 1,000 more made-up coins, for speed tests
  else if (/[?&]demo=full(&|$)/.test(location.search)) demoLoadFull();
  else { store.docs = new Map([["settings", { ...DEFAULT_SETTINGS, spot: { gold: 2700, silver: 32, platinum: 1000, copper: 4.2 }, spotUpdated: null, soldAutoDone: true }]]); demoBanner(false); }
  loadPriceBook();
  render();
}
async function initStore() {
  if (/[?&]demo(=|&|$)/.test(location.search)) { // the link .../CoinShelfTest/?demo
    try { await startDemo(); } catch (e) { store.mode = "memory"; showBanner("Couldn't open the demo. Check your connection and try again."); loadPriceBook(); render(); }
    return;
  }
  // View-only snapshot: a copy of someone's coins baked into the page (for showing friends).
  if (window.COIN_SNAPSHOT) {
    store.mode = "snapshot";
    window.COIN_SNAPSHOT.docs.forEach((d) => store.docs.set(d.id, d.data));
    document.body.classList.add("readonly");
    showBanner("View-only snapshot of a coin collection, taken " + window.COIN_SNAPSHOT.taken + ". You can try adding a coin with +, but nothing is saved.");
    loadPriceBook();
    render();
    return;
  }
  if (!window.claude || typeof window.claude.use !== "function") {
    // On its own (not inside Claude): save on this device.
    if (typeof initLocalStore === "function" && await initLocalStore()) {
      if (![...store.docs.keys()].some((k) => !/^(settings|history|pricebook)$/.test(k)) && !settings().level) saveSettings({ level: "collector" }, true); // a brand-new app starts on Collector (R4-34); an existing collection with no level stays Everything
      loadPriceBook();
      if (typeof scheduleHistory === "function") scheduleHistory();
      render();
      fetchSpotPrices(true); // refreshes prices each time the app opens (when online)
      return;
    }
    store.mode = "memory";
    showBanner("This browser can't save (it may be a private window). Practice mode: nothing typed here is kept.");
    loadPriceBook();
    render();
    return;
  }
  const loadTimer = setTimeout(() => {
    if (store.mode === "loading") showBanner("Can't reach your saved coins yet. Check your connection; this page keeps trying.");
  }, 10000);
  try {
    const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
    claudeExtras();
    const id = user ? await user.id() : null;
    if (!db || !id) {
      clearTimeout(loadTimer);
      store.mode = "memory";
      showBanner("Sign in to Claude to save your coins. Practice mode: nothing typed here is kept.");
      loadPriceBook();
      render();
      return;
    }
    store.coll = db.collection("data/users/" + id);
    store.coll.onSnapshot(
      (snap) => {
        const next = new Map();
        snap.docs.forEach((d) => { if (d.exists) next.set(d.id, d.data()); });
        // Keep this page's own pending writes visible.
        store.docs = next;
        if (!snap.metadata.fromCache) {
          clearTimeout(loadTimer); showBanner("");
          if (!store.historyChecked && typeof scheduleHistory === "function") { store.historyChecked = true; scheduleHistory(); }
        }
        store.mode = "db";
        loadPriceBook(!snap.metadata.fromCache);
        render();
      },
      (err) => {
        clearTimeout(loadTimer);
        showBanner(err && err.code === "revoked" ? "This page can no longer reach your saved coins." : "Lost the connection to your saved coins. Reopen the page to try again.");
      }
    );
  } catch (e) {
    clearTimeout(loadTimer);
    store.mode = "memory";
    showBanner("Couldn't open your saved coins. Practice mode: nothing typed here is kept.");
    loadPriceBook();
    render();
  }
}

async function claudeExtras() {
  try { assetsApi = await window.claude.use("assets"); } catch (e) { assetsApi = null; }
  try { downloadsApi = await window.claude.use("downloads"); } catch (e) { downloadsApi = null; }
  try {
    const sm = await window.claude.use("sample");
    const lim = sm ? await sm.limits().catch(() => null) : null;
    sampleApi = sm && lim && lim.images ? sm : null;
  } catch (e) { sampleApi = null; }
}

// R4-14: tabs of the app on one device tell each other when a coin is saved, so a stale tab can warn before it sells a coin another tab already sold.
const otherTabCoins = new Map();
let tabChannel = null;
try {
  tabChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("coin-cabinet-coins") : null;
  if (tabChannel) tabChannel.onmessage = (e) => { const m = e.data; if (m && typeof m.k === "string") otherTabCoins.set(m.k, { status: m.status, qty: m.qty }); };
} catch (err) { tabChannel = null; }
// Step 40: every saved record (coins, albums, lists, boxes...) carries changedAt, the time it last really changed,
// so Restore can keep whichever copy is newer. Settings, value history and price lists merge their own way.
// A save that changes nothing keeps the old time. Restore and Undo restore turn stamping off (stampOff) to keep the copy's own time.
let stampOff = false;
const STAMP_SKIP = /^(settings|history|pricebook[23]?|deletions)$/;
const withoutStamp = (d) => { if (!d || typeof d !== "object") return JSON.stringify(d); const { changedAt, ...rest } = d; return JSON.stringify(rest); };
function stampChange(key, body) {
  if (stampOff || STAMP_SKIP.test(key) || !body || typeof body !== "object" || Array.isArray(body)) return body;
  const old = store.docs.get(key);
  if (old && withoutStamp(old) === withoutStamp(body)) { if (old.changedAt != null) body.changedAt = old.changedAt; else delete body.changedAt; }
  else body.changedAt = Date.now();
  return body;
}
function put(key, obj, quiet) {
  const raw = JSON.parse(JSON.stringify(obj));
  if (key.startsWith("c_") && typeof priorGuard === "function") priorGuard(store.docs.get(key), raw); // step 52i: an inherited coin never keeps a price of its own
  const body = stampChange(key, raw);
  if (key !== DELETIONS_KEY && key in deletedKeys()) noteDeletion(key, false); // saved again: no longer deleted
  if (tabChannel && key.startsWith("c_")) { try { tabChannel.postMessage({ k: key, status: body.status, qty: body.qty }); } catch (err) { /* not important */ } }
  if (key.startsWith("c_") && typeof caseOnPut === "function") caseOnPut(store.docs.get(key), body); // dealer case: remember the old place
  if (typeof noteChange === "function") noteChange(key, body);
  store.docs.set(key, body);
  if (key === (typeof activeBookKey === "function" ? activeBookKey() : "pricebook") && usableBook(body)) PRICE_BOOK = { ...emptyBook(), ...body }; // first copy, restore, a loaded price file (only the list that fills blank coins, step 44b)
  if (key !== "history" && typeof scheduleHistory === "function") scheduleHistory(); // value over time
  // Queue the save BEFORE redrawing: the redraw may add a coin ID (ensureIds) and queue its own save of this coin,
  // which must come after this one or the plain copy would overwrite the ID on disk.
  let next = Promise.resolve();
  if (store.mode === "local") next = chainWrite(key, () => localPut(key, body));
  else if (store.mode === "db" && store.coll) {
    const prev = writeChains.get(key) || Promise.resolve();
    next = prev.then(() => store.coll.doc(key).set(body)).catch((e) => {
      toast(e && e.code === "quota_exceeded" ? "Storage is full. Delete some old coins or photos." : "Couldn't save that change. Try again.");
    });
    writeChains.set(key, next);
  }
  if (!quiet) render();
  return next;
}
/* ---------- sharing ---------- */
const APP_URL = "https://waddelljmw.github.io/CoinShelfTest/";
// Opens the phone's Share menu with a file. Returns true if it was shared (or the person closed the menu).
async function shareFile(name, data, type, title) {
  try {
    const file = new File([data], name, { type });
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) return false;
    await navigator.share({ files: [file], title });
    return true;
  } catch (e) { return !!(e && e.name === "AbortError"); }
}
async function shareAppLink() {
  const text = APP_NAME + ": a free app for keeping track of a coin collection. Your coins stay private on your own phone.\n\niPhone (do this before adding coins): open the link in Safari, tap Share (tap ⋯ first if you don't see it), then Add to Home Screen. Keep Open as Web App on if you see it, then tap Add.\n\nAndroid: open the link in Chrome, tap ⋮, then Install and create shortcut (or Add to Home screen), then Install.\n\nFrom then on, open the app from its new icon.";
  try { if (navigator.share) { await navigator.share({ title: APP_NAME, text, url: APP_URL }); return; } }
  catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(APP_URL); toast("Link copied: " + APP_URL); }
  catch (e) { toast("The app's address is " + APP_URL); }
}
// Writes to the same record happen in order.
function chainWrite(key, fn) {
  const next = (writeChains.get(key) || Promise.resolve()).then(fn);
  writeChains.set(key, next);
  return next;
}
// R12f-b (report 45 #2): remember what was removed for good, so Restore "Keep newer" doesn't bring it back.
// One record, "deletions": { kind, keys: { "c_abc": time removed } }. Restore and Undo restore (stampOff) don't add to it;
// saving the same record again takes it off the list. Newest 5000 kept.
const DELETIONS_KEY = "deletions";
const deletedKeys = () => ((store.docs.get(DELETIONS_KEY) || {}).keys) || {};
function noteDeletion(key, gone) {
  if (key === DELETIONS_KEY || STAMP_SKIP.test(key)) return;
  const had = deletedKeys();
  if (gone ? false : !(key in had)) return;
  const keys = { ...had };
  if (gone) keys[key] = Date.now(); else delete keys[key];
  const list = Object.entries(keys).sort((a, b) => b[1] - a[1]).slice(0, 5000);
  put(DELETIONS_KEY, { kind: "deletions", keys: Object.fromEntries(list) }, true);
}
function remove(key, quiet) {
  if (store.mode === "snapshot") return Promise.resolve();
  if (!stampOff && store.docs.has(key)) noteDeletion(key, true);
  if (typeof noteChange === "function") noteChange(key, null);
  store.docs.delete(key);
  if (!quiet) render();
  if (store.mode === "local") return chainWrite(key, () => localRemove(key));
  if (store.mode !== "db" || !store.coll) return Promise.resolve();
  const prev = writeChains.get(key) || Promise.resolve();
  const next = prev.then(() => store.coll.doc(key).delete()).catch(() => toast("Couldn't delete that. Try again."));
  writeChains.set(key, next);
  return next;
}

const settings = () => ({ ...DEFAULT_SETTINGS, ...(store.docs.get("settings") || {}), spot: { ...DEFAULT_SETTINGS.spot, ...((store.docs.get("settings") || {}).spot || {}) } });
const saveSettings = (patch, quiet) => put("settings", { ...settings(), ...patch }, quiet);
// "Mon, Nov. 2, 2026 @ 11:11am EST". Older saved values (a plain date, or odd text) still show.
// "Dec 6" or "Dec 6, 2026" from a saved yyyy-mm-dd day; anything else shows as typed.
function dayText(v, year) { const d = new Date(/^\d{4}-\d\d-\d\d$/.test(v) ? v + "T12:00:00" : v); return isNaN(d) ? String(v || "") : d.toLocaleDateString("en-US", year ? { month: "short", day: "numeric", year: "numeric" } : { month: "short", day: "numeric" }); }
const MONTHS_AP = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
function stampText(v) {
  if (!v) return "";
  const dateOnly = /^\d{4}-\d\d-\d\d$/.test(v);
  const d = new Date(dateOnly ? v + "T12:00:00" : v);
  if (isNaN(d)) return String(v);
  const day = d.toLocaleDateString("en-US", { weekday: "short" }) + ", " + MONTHS_AP[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
  if (dateOnly) return day;
  const h = d.getHours() % 12 || 12, m = String(d.getMinutes()).padStart(2, "0");
  const tz = (new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(d).find((p) => p.type === "timeZoneName") || {}).value || "";
  return day + " @ " + h + ":" + m + (d.getHours() < 12 ? "am" : "pm") + (tz ? " " + tz : "");
}
const allCoins = () => [...store.docs.values()].filter((d) => d.kind === "coin");
const ownedCoins = () => allCoins().filter((c) => c.status === "owned");
const soldCoins = () => allCoins().filter((c) => c.status === "sold");
const deletedCoins = () => allCoins().filter((c) => c.status === "deleted");
// Albums in the order you set on the Albums page (Reorder). Any not placed yet follow, A to Z.
const albums = () => {
  const order = settings().albumOrder || [];
  const pos = (a) => { const i = order.indexOf(a.id); return i < 0 ? Infinity : i; };
  const auto = settings().autoOrder !== false; // step 28b: Auto order (default on) = face value, then coin type, then first year
  const sorted = [...store.docs.values()].filter((d) => d.kind === "album").sort((a, b) => (auto ? albumAutoKey(a) - albumAutoKey(b) || albumAutoName(a).localeCompare(albumAutoName(b)) || albumFirstYear(a) - albumFirstYear(b) : 0) || pos(a) - pos(b) || albumTitle(a).localeCompare(albumTitle(b)));
  // Albums in the same series always sit together, where the first one of them is.
  const key = albumSeriesKeys(sorted);
  const out = [], done = new Set();
  sorted.forEach((a) => {
    if (done.has(a.id)) return;
    const k = key.get(a.id);
    (k ? sorted.filter((x) => key.get(x.id) === k) : [a]).forEach((x) => { done.add(x.id); out.push(x); });
  });
  return out;
};
/* --- Album series: albums that belong together (Vol. 1, Vol. 2, ...) --- */
// Linked by you in Edit album (seriesId), or found automatically: same brand, back-to-back numbers
// (9128, 9129 or LCA8, LCA9) and the same coin. "solo" means you unlinked it.
const albumFamilies = (a) => new Set(albumTypes(a).map((id) => TYPE_BY_ID[id].family));
const numParts = (n) => { const m = String(n || "").toUpperCase().match(/^([A-Z]*)(\d+)$/); return m ? { pre: m[1], n: +m[2] } : null; };
function albumSeriesKeys(list) {
  const key = new Map();
  list.forEach((a) => { if (a.seriesId && a.seriesId !== "solo") key.set(a.id, a.seriesId); });
  const free = list.filter((a) => !a.seriesId && numParts(a.number));
  free.forEach((a) => {
    const pa = numParts(a.number);
    free.forEach((b) => {
      if (a === b || a.brand !== b.brand) return;
      const pb = numParts(b.number);
      if (pb.pre !== pa.pre || Math.abs(pb.n - pa.n) !== 1) return;
      if (!!a.inherited !== !!b.inherited) return; // an inherited album is never joined to one of yours automatically
      const fa = albumFamilies(a);
      if (![...albumFamilies(b)].some((f) => fa.has(f))) return;
      const k = key.get(a.id) || key.get(b.id) || "auto:" + a.id;
      [...key].forEach(([id, v]) => { if (v === key.get(b.id) && key.get(b.id)) key.set(id, k); }); // join two chains
      key.set(a.id, k); key.set(b.id, k);
    });
  });
  // A series of one is just an album.
  const count = new Map(); key.forEach((v) => count.set(v, (count.get(v) || 0) + 1));
  [...key].forEach(([id, v]) => { if (count.get(v) < 2) key.delete(id); });
  return key;
}
const albumSeriesOf = (a) => albumSeriesKeys(albums()).get(a.id) || null;
function seriesTitle(members) {
  const fam = [...members.reduce((s, a) => { albumFamilies(a).forEach((f) => s.add(f)); return s; }, new Set())];
  return (fam.length === 1 ? fam[0].replace(/^./, (c) => c.toUpperCase()) + " series" : "Series") + " · " + members.length + " albums";
}
const getCoin = (id) => store.docs.get("c_" + id);
const getAlbum = (id) => store.docs.get("a_" + id);
// Saving changes to an imported coin takes it out of its import batch,
// so "remove last import" can never delete a coin you've since edited.
// For sale on/off from a coin's page (the Status choice in Edit does the same).
function putForSale(id, on, biz) { // biz: true / false sets Business / Personal in the same save; undefined leaves it
  const c = getCoin(id); if (!c || c.status !== "owned" || noSell(c)) return;
  const n = { ...c }; if (on) n.stage = "forsale"; else delete n.stage;
  if (on && biz === true) n.biz = true; else if (on && biz === false) delete n.biz;
  saveCoin(n); toast(on ? "Put up for sale." : "Taken off For sale.", { label: "Undo", fn: () => { saveCoin(c); toast("Undone."); } });
}
function saveCoin(c) {
  if (c.importBatch && getCoin(c.id)) { c = { ...c }; delete c.importBatch; }
  return put("c_" + c.id, c);
}
// In-app confirm step (the page can't use the browser's confirm()).
function confirmSheet(title, message, okLabel, onOk) {
  confirmSheet.fn = onOk;
  openSheet(`<div class="sheet-head"><h2>${esc(title)}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <p>${esc(message)}</p>
    <div class="btn-row"><button class="btn danger" data-act="confirmOk">${esc(okLabel)}</button><button class="btn" data-act="closeSheet">Cancel</button></div>`);
}

