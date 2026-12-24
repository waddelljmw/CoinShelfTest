// Share a snapshot: a single view-only HTML file of the collection to send to friends.
// Private details are left out unless you tick them. Loaded after app.js.
"use strict";

const SNAP_FILES = ["styles.css", "catalog/data.js", "catalog/bookfacts.js", "catalog/mintages.js", "catalog/albums.js", "catalog/varieties.js", "app.js", "spotdate.js", "values.js", "views.js", "albums.js", "options.js", "coinform.js", "coinsave.js", "editforms.js", "actions.js", "sheets.js", "seller.js", "photofill.js", "history.js", "wants.js", "whatineed.js", "albumlayout.js", "boxes.js", "pockets.js", "report.js", "snapshot.js", "albumdb.js", "local.js", "backup.js", "pricefile.js", "ownvalues.js", "valuesrc.js", "coincard.js", "meltpage.js", "whatsnew.js", "inherit.js", "breakup.js", "welcome.js", "legal.js", "help.js", "levels.js"];
const SNAP_PRIVATE = [
  ["paid", "What you paid"],
  ["source", "Where you got each coin"],
  ["notes", "Your notes"],
  ["sale", "Sale details (price, buyer, where sold)"],
  ["cert", "Grading cert numbers"],
  ["maxPay", "Most I'd pay for wanted coins"],
];

// Settings a viewer needs to display coins. Everything else (seller details, inheritances, fees, counters, backups...) stays out.
const SNAP_SETTINGS = ["kind", "spot", "spotUpdated", "hideSpot", "hideValues", "homeClosed", "hiddenGroups", "hiddenStacks", "showSold", "showHistory", "showAdded", "showSoldList", "showMeltSec", "bookEdition", "valueSources", "shelfStyle", "textSize", "shelfLayout", "level", "albumOrder", "autoOrder"];
// Coin fields that never go into a snapshot, whatever the switches say.
const SNAP_COIN_DROP = ["inhId", "inhValue", "origAlbum", "sellLater", "ask", "biz", "caseName", "keepFor"];

function openSnapshotForm() {
  openSheet(`<div class="sheet-head"><h2>Share a snapshot</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
  <form id="snapForm">
    <p class="small">Saves one file you can send to anyone. They can look around but can't change anything. Deleted coins are never included.</p>
    <div class="card"><b>Include private details?</b>
      ${SNAP_PRIVATE.map(([k, l]) => `<label class="switch"><span>${l}</span><input type="checkbox" name="${k}"></label>`).join("")}
      <label class="switch"><span>Coin values (yours and your price file's)<div class="small muted">Off by default. Melt value still shows.</div></span><input type="checkbox" name="values"></label>
      <label class="switch"><span>Coin photos<div class="small muted">Makes the file bigger.</div></span><input type="checkbox" name="photos" checked></label>
    </div>
    <div class="hint" id="snapMsg"></div>
    <div class="btn-row"><button class="btn primary" type="submit">Save snapshot</button><button class="btn" type="button" data-act="closeSheet">Cancel</button></div>
  </form>`);
}

// The documents a snapshot carries, with private fields stripped.
const SNAP_KEEP = ["c_", "a_", "aw_", "b_", "w_", "wl_", "settings", "history"];
async function snapshotDocs(inc) {
  const out = [];
  for (const [id, d0] of store.docs) {
    if (!d0 || /^pricebook[23]?$/.test(id)) continue; // the price list never goes into a shared file
    if (!SNAP_KEEP.some((k) => id === k || id.startsWith(k))) continue; // R9-1: only what a view-only file needs (no purchases, shows or anything added later)
    if (id === "history" && !inc.values) continue; // value-over-time holds dollar totals
    const d = JSON.parse(JSON.stringify(d0));
    // Stamp the worked-out value and mintage on the coin (or want) instead.
    const asCoin = id.startsWith("c_") ? d0 : id.startsWith("w_") && typeof wantAsCoin === "function" ? wantAsCoin(d0) : null;
    // prices are stamped only when "Coin values" is on
    if (asCoin) { const book = bookLookup(asCoin), mint = mintageInfo(asCoin); if ((inc.values && book) || mint) d.snapBook = { sig: snapSig(asCoin), book: inc.values ? book : null, mint }; }
    if (id.startsWith("c_")) {
      if (d.status === "deleted") continue;
      if (!inc.paid) { delete d.paid; ["buyTax", "buyShip", "buyFees", "seller", "payMethod", "receiptNo", "trackNo", "trackCarrier"].forEach((k) => delete d[k]); }
      delete d.receiptPhotos; delete d.purchaseId; delete d.prior; // receipts and purchases are never shared
      if (!inc.source) { if (isInherited(d0)) d.source = "Inherited"; else delete d.source; } // inherited coins still just say "Inherited"
      SNAP_COIN_DROP.forEach((k) => delete d[k]);
      if (!inc.values) ["value", "valueFrom", "compare"].forEach((k) => delete d[k]); // R13-7: values he typed are values too
      if (!inc.notes) delete d.notes;
      if (!inc.cert) delete d.cert;
      if (!inc.sale && d.sold) d.sold = { date: d.sold.date };
      if (!inc.sale) delete d.refunds; // R12-1: refunded sales name buyers and amounts too
      delete d.importBatch; delete d.prevStatus;
      if (!inc.photos) d.photos = [];
      else if ((d.photos || []).length) d.photos = (await Promise.all(d.photos.map((p) => thumbDataUrl(p).catch(() => null)))).filter(Boolean);
    } else if (id === "settings") {
      for (const k of Object.keys(d)) if (!SNAP_SETTINGS.includes(k)) delete d[k];
      if (!inc.values) delete d.valueSources;
    } else if (id.startsWith("w_")) {
      if (!inc.notes) delete d.notes;
      if (!inc.maxPay) d.maxPrice = "";
    }
    out.push({ id, data: d });
  }
  return out;
}

async function buildSnapshot(inc) {
  const texts = await Promise.all(SNAP_FILES.map((f) => fetch(f).then((r) => { if (!r.ok) throw new Error(f); return r.text(); })));
  const css = texts[0], scripts = texts.slice(1);
  const safe = (s) => s.replace(/<\/(script|style)/gi, "<\\/$1");
  const body = document.body.cloneNode(true);
  body.querySelectorAll("script").forEach((s) => s.remove());
  body.className = "";
  body.querySelector("#view").innerHTML = "";
  ["#sheet", "#toast", "#banner"].forEach((q) => { const el = body.querySelector(q); if (el) { el.innerHTML = ""; el.hidden = true; } });
  const snap = { taken: today(), book: { source: bookName(), edition: PRICE_BOOK.edition || "" }, docs: await snapshotDocs(inc) };
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${APP_NAME} snapshot</title><style>${safe(css)}</style></head>
<body>${body.innerHTML}
<script>window.COIN_SNAPSHOT = ${JSON.stringify(snap).replace(/</g, "\\u003c")};</script>
${scripts.map((s) => `<script>${safe(s)}</script>`).join("\n")}
</body></html>`;
}

async function saveSnapshot(form) {
  const msg = $("#snapMsg");
  const fd = new FormData(form);
  const inc = {};
  SNAP_PRIVATE.forEach(([k]) => (inc[k] = !!fd.get(k)));
  inc.photos = !!fd.get("photos");
  inc.values = !!fd.get("values");
  if (msg) msg.textContent = "Building the snapshot…";
  let html;
  try { html = await buildSnapshot(inc); } catch (e) { if (msg) msg.textContent = "Couldn't build the snapshot here. Open " + APP_NAME + " from Claude and try again."; return; }
  const name = APP_FILE + "-snapshot-" + today() + ".html";
  // On the phone app: open the phone's Share menu (Messages, email, Drive...) when it can send files.
  if (store.mode === "local" && await shareFile(name, html, "text/html", "My coin collection")) { closeSheet(); return; }
  if (downloadsApi) {
    try { await downloadsApi.save({ filename: name, data: html }); closeSheet(); toast("Snapshot saved. Send the file to anyone you like."); return; }
    catch (e) { if (e && e.code === "declined") { if (msg) msg.textContent = "Not saved."; return; } }
  }
  if (msg) msg.textContent = "Saving files isn't available here. Open " + APP_NAME + " from Claude to save the snapshot.";
}

Object.assign(actions, { openSnapshot: () => openSnapshotForm() });
document.addEventListener("submit", (e) => {
  if (e.target.id !== "snapForm") return;
  e.preventDefault();
  saveSnapshot(e.target);
});
