// Toast, click actions, event listeners, app start (split from app.js; plain script, shares the page's global names)
/* ---------- toast ---------- */
let toastTimer = null;
const toastMs = (msg, undo) => Math.min(undo ? 9000 : 6000, (undo ? 5000 : 1500) + Math.max(0, String(msg).length - 40) * 50);
function toast(msg, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button data-act="toastAction">${esc(action.label)}</button>` : ""}`;
  t.hidden = false;
  t._action = action ? action.fn : null;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, (action && action.ms) || toastMs(msg, !!action)); // 123: plain messages ~1.5 seconds, Undo ~5; a long message gets a little longer so it can be read
}

// Tap the message, or swipe it sideways or down, to close it (the Undo button still works). It never blocks what's under it for long.
function toastClose() { clearTimeout(toastTimer); const t = $("#toast"); if (t) t.hidden = true; }
let toastTouch = null;
document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#toast") && !e.target.closest("button")) toastClose(); });
document.addEventListener("touchstart", (e) => { toastTouch = e.target.closest && e.target.closest("#toast") && e.touches[0] ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
document.addEventListener("touchend", (e) => { const s = toastTouch, t = e.changedTouches[0]; toastTouch = null; if (s && t && (Math.abs(t.clientX - s.x) > 30 || t.clientY - s.y > 20)) toastClose(); }, { passive: true });

/* ---------- events ---------- */
// Sold coin back to stock. keepRecord = Refund or cancel (sale kept as Refunded); otherwise a plain move back.
function returnToStock(el, keepRecord, collect) { // collect (optional list): used by Refund whole order; gathers what Undo must put back and shows no message
    const c = getCoin(el.dataset.id);
    if (!c) return;
    const gone = keepRecord && c.sold ? [{ ...c.sold, refundedAt: Date.now(), biz: !!c.biz }] : []; // the sale, kept as Refunded
    const refs = (x) => [...(x.refunds || []), ...(x === c ? gone : [])];
    const lot = c.lotId || c.splitFrom;
    const same = (x) => ["typeId", "year", "mint", "grade", "gradeMode", "variety", "cert"].every((k) => String(x[k] || "") === String(c[k] || ""));
    // Another piece of the same lot still in the collection (and not changed since): rejoin it.
    const home = lot ? allCoins().find((x) => x.id !== c.id && x.status === "owned" && (x.lotId || x.id) === lot && same(x)) : null;
    const undo = (docs, msg) => toast(msg || "Back in your collection.", { label: "Undo", fn: () => { docs.forEach((d) => put("c_" + d.id, d)); toast("Undone. The sale is back."); } });
    if (home) {
      const ask = num(home.ask) != null || num(c.ask) != null ? { ask: String(r2((num(home.ask) || 0) + (num(c.ask) || 0))) } : {};
      const all = [...refs(home), ...refs(c)];
      saveCoin({ ...home, ...joinExtras(home, c), ...ask, ...(all.length ? { refunds: all } : {}), qty: qtyOf(home) + qtyOf(c) });
      remove("c_" + c.id);
      if (collect) { collect.push(home, c); return; }
      undo([home, c]);
      go("coin-" + home.id);
      return;
    }
    const n = { ...c, status: "owned" };
    if (!noSell(c) && (num(c.ask) != null || c.biz)) n.stage = "forsale"; // it was for sale: back on the For sale list
    delete n.sold;
    delete n.splitFrom;
    if (refs(c).length) n.refunds = refs(c);
    const note = (typeof freeSpotOnReturn === "function" ? freeSpotOnReturn(n) : "");
    saveCoin(n);
    if (collect) { collect.push(c); return; }
    undo([c], n.stage === "forsale" ? "Back on your For sale list." : "");
    if (note) toast((n.stage === "forsale" ? "Back on your For sale list." : "Back in your collection.") + note, { label: "Undo", fn: () => { put("c_" + c.id, c); toast("Undone. The sale is back."); } });
  
}

let demoFullOk = false; // set while "Replace" is confirmed
const actions = {
  closeSheet,
  status: (el) => { if (el.dataset.v !== listState.status) listState.sel = null; listState.status = el.dataset.v; render(); },
  seeSold: () => { listState.status = "sold"; listState.family = null; listState.q = ""; go("coins"); },
  meltMetal: (el) => { meltMetal = el.dataset.v === "gold" ? "gold" : "silver"; render(); },
  toggleStack: (el) => { const g = el.dataset.v, h = hiddenStacks(); saveSettings({ hiddenStacks: h.includes(g) ? h.filter((x) => x !== g) : [...h, g] }); },
  addBullion: () => { openCoinForm(null); actions.what({ dataset: { v: "bullion" } }); },
  toggleGroup: (el) => { const g = el.dataset.v, h = hiddenGroups(); saveSettings({ hiddenGroups: h.includes(g) ? h.filter((x) => x !== g) : [...h, g] }); },
  fam: (el) => { listState.family = el.dataset.v || null; render(); },
  seeList: (el) => { Object.assign(listState, { family: null, metal: "", cert: "", status: "owned", stage: "", q: "", sel: null, f: { see: el.dataset.v } }); go("coins"); }, // R13z-D (go closes the report pop-up)
  seeClear: () => { delete listState.f.see; render(); }, // view-only files have no Filter panel
  dir: () => { listState.dir = listState.dir === "asc" ? "desc" : "asc"; render(); },
  edit: (el) => { openCoinForm(el.dataset.id); if (el.dataset.focus) focusFormField(el.dataset.focus); },
  sell: (el) => {
    const c = getCoin(el.dataset.id);
    if (c && isInherited(c)) return confirmSheet("Sell this inherited coin?", "It stays out of sold results and profit. Only go on if you really mean to sell it.", "Continue", () => openSell(c.id));
    if (c && isKeptFor(c)) return confirmSheet("Sell a coin you're keeping for " + keepForOf(c) + "?", "It's marked Keeping for " + keepForOf(c) + ". Only go on if you really mean to sell it.", "Continue", () => openSell(c.id));
    if (c && typeof dealerSaleAsk === "function" && dealerSaleAsk(c)) return;
    openSell(el.dataset.id);
  },
  editSale: (el) => openSell(el.dataset.id, true),
  sellCount: (el) => { const f = el.closest("form"); if (f && f.elements.n) { f.elements.n.value = el.dataset.n; sellRecalc(f); } }, // quick 1 / All buttons on Mark as sold
  editId: (el) => openEditId(el.dataset.id),
  feeReset: () => { saveSettings({ feeRates: {} }); toast("Usual fee rates are back."); },
  unsell: (el) => returnToStock(el, false),
  refund: (el) => returnToStock(el, true), // Refund or cancel: back in stock, the sale stays on record as Refunded
  delete: (el) => {
    const c = getCoin(el.dataset.id);
    if (!c) return;
    confirmSheet("Delete this coin?", labelOf(c) + " leaves your lists. You can still Undo right after.", "Delete", () => {
      const prevStatus = c.status;
      saveCoin({ ...c, status: "deleted", prevStatus, deletedAt: Date.now() });
      go(coinBackTarget());
      toast("Coin deleted.", { label: "Undo", fn: () => { const x = getCoin(c.id); if (x) { const n = { ...x, status: prevStatus }; const note = n.status === "owned" ? (typeof freeSpotOnReturn === "function" ? freeSpotOnReturn(n) : "") : ""; saveCoin(n); toast("Restored." + note); } } });
    });
  },
  received: (el) => {
    const c = getCoin(el.dataset.id);
    if (!c) return;
    const before = JSON.parse(JSON.stringify(c));
    saveCoin({ ...c, stage: "", receivedDate: today() });
    toast("Received. It's in your collection.", { label: "Undo", fn: () => { put("c_" + before.id, before); toast("Undone."); } });
  },
  pasteTrack: async () => {
    const inp = $("#trackNo");
    try {
      const t = (await navigator.clipboard.readText()).trim().replace(/\s+/g, "");
      if (!t) { toast("Nothing copied yet. Copy the tracking number first."); return; }
      draft.trackNo = t.slice(0, 40); if (inp) inp.value = draft.trackNo;
    } catch (e) { toast("Couldn't read the clipboard. Long-press the box and tap Paste."); if (inp) inp.focus(); }
  },
  ungone: (el) => {
    const c = getCoin(el.dataset.id);
    if (!c) return;
    const before = JSON.parse(JSON.stringify(c));
    const n = { ...c, status: "owned", stage: "" };
    delete n.gone;
    const note = (typeof freeSpotOnReturn === "function" ? freeSpotOnReturn(n) : "");
    saveCoin(n);
    toast("Back in your collection." + note, { label: "Undo", fn: () => { put("c_" + before.id, before); toast("Undone."); } });
  },
  restore: (el) => { const c = getCoin(el.dataset.id); if (c) { const n = { ...c, status: c.prevStatus || "owned" }; const note = n.status === "owned" ? (typeof freeSpotOnReturn === "function" ? freeSpotOnReturn(n) : "") : ""; saveCoin(n); toast("Restored." + note); } },
  purge: (el) => {
    const c = getCoin(el.dataset.id);
    if (!c) return;
    confirmSheet("Delete forever?", labelOf(c) + " will be gone for good. This can't be undone.", "Delete forever", () => { remove("c_" + c.id); toast("Deleted forever."); });
  },
  confirmOk: () => { const fn = confirmSheet.fn; confirmSheet.fn = null; closeSheet(); if (fn) fn(); },
  favToggle: (el) => {
    const c = getCoin(el.dataset.id); if (!c) return;
    if (store.mode === "snapshot") { toast("This is a view-only copy."); return; }
    const before = { ...c }, next = { ...c };
    if (c.fav) delete next.fav; else next.fav = true;
    put("c_" + c.id, next); render();
    toast(next.fav ? "Added to favorites." : "Removed from favorites.", { label: "Undo", fn: () => { put("c_" + c.id, before); render(); toast("Undone."); } });
  },
  toastAction: () => { const t = $("#toast"); t.hidden = true; if (t._action) t._action(); },
  hideSpot: (el) => { const s = settings(); saveSettings({ hideSpot: { ...s.hideSpot, [el.dataset.v]: !el.checked } }); },
  showSold: (el) => saveSettings({ showSold: el.checked, soldAutoDone: true }),
  idStyle: (el) => saveSettings({ idStyle: ["own", "running", "off"].includes(el.dataset.v) ? el.dataset.v : "app" }),
  idRenumber: () => idRenumberAsk(),
  idUndoRenumber: () => { undoRenumber(); render(); toast("Back to the old IDs."); },
  textSize: (el) => { saveSettings({ textSize: ["large", "xl"].includes(el.dataset.v) ? el.dataset.v : "normal" }); applyTextSize(); $$("#sheet .text-chips").forEach((c) => { c.outerHTML = textSizeChips(); }); },
  shelfStyle: (el) => saveSettings({ shelfStyle: el.dataset.v === "safe" ? "safe" : "bookcase" }),
  hideValues: () => saveSettings({ hideValues: !settings().hideValues }),
  totalBox: () => { totalBoxOpen = !totalBoxOpen; render(); },
  optSec: (el) => { const o = { ...(settings().optOpen || {}) }; if (o[el.dataset.v]) delete o[el.dataset.v]; else o[el.dataset.v] = true; saveSettings({ optOpen: o }); },
  forSale: (el) => {
    const c = getCoin(el.dataset.id); if (!c) return;
    const askBiz = typeof sellerOn === "function" && sellerOn() && !isInherited(c); // Seller Mode: show Personal / Business here
    if (settings().skipForSaleAsk && !(askBiz && !c.biz)) { putForSale(c.id, true); return; } // "don't ask" still asks for a Personal coin when selling
    openSheet(`<div class="sheet-head"><h2>Put it up for sale?</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p>${esc(labelOf(c))} goes on your For sale list. You can take it off again any time.</p>
      ${askBiz ? `<label class="f"><span>Personal or Business</span><select id="fsBiz"><option value="" ${c.biz ? "" : "selected"}>Personal (my collection)</option><option value="1" ${c.biz ? "selected" : ""}>Business stock</option></select></label>` : ""}
      <label class="switch"><span>Don't ask again</span><input type="checkbox" id="fsNoAsk"></label>
      <div class="btn-row"><button class="btn primary" data-act="forSaleOk" data-id="${esc(c.id)}">Yes, for sale</button><button class="btn" data-act="closeSheet">Cancel</button></div>`);
  },
  forSaleOk: (el) => { const no = $("#fsNoAsk"); if (no && no.checked) saveSettings({ skipForSaleAsk: true }, true); const b = $("#fsBiz"); closeSheet(); putForSale(el.dataset.id, true, b ? b.value === "1" : undefined); },
  sellLater: (el) => { const c = getCoin(el.dataset.id); if (!c) return; const on = !c.sellLater; saveCoin({ ...c, sellLater: on }); toast(on ? "Noted. It stays marked Inherited." : "Note removed."); go("coin-" + c.id); },
  notForSale: (el) => putForSale(el.dataset.id, false),
  homeTog: (el) => saveSettings({ [el.dataset.v]: el.checked }),
  needAsk: (el) => saveSettings({ needAsk: { ...(settings().needAsk || {}), [el.dataset.v]: el.checked } }),
  homeSec: (el) => { const c = { ...(settings().homeClosed || {}) }; if (c[el.dataset.v]) delete c[el.dataset.v]; else c[el.dataset.v] = true; saveSettings({ homeClosed: c }); },
  shelfShow: (el) => { const L = shelfLayout(); saveLayout({ hidden: { ...L.hidden, [el.dataset.k]: !el.checked } }); },
  shelfMove: (el) => moveShelf(el.dataset.k, +el.dataset.d),
  shelfPin: (el) => { const L = shelfLayout(), pins = { ...L.pins }; if (el.dataset.v) pins[el.dataset.k] = el.dataset.v; else delete pins[el.dataset.k]; saveLayout({ pins }); },
  shelfItem: (el) => { const L = shelfLayout(), h = { ...L.hiddenItems }; if (el.checked) delete h[el.dataset.id]; else h[el.dataset.id] = true; saveLayout({ hiddenItems: h }); },
  shelfShowAll: () => saveLayout({ hiddenItems: {} }),
  newAlbum: (...a) => { if (typeof iosFirstGate !== "function" || !iosFirstGate(() => openNewAlbum(...a))) openNewAlbum(...a); },
  missing: (el) => openMissing(el.dataset.id),
  editSlots: (el) => { albumEdit.id = albumEdit.id === el.dataset.id ? null : el.dataset.id; if (typeof spotPickReset === "function") spotPickReset(); render(); },
  addSpot: (el) => openAddSpot(el.dataset.id),
  shareApp: () => shareAppLink(),
  sortAlbumsDate: () => { sortAlbumsByDate(); },
  autoOrder: (el) => { if (el.checked) autoOrderSet(true); else autoOrderSet(false); render(); },
  autoOrderOn: () => { autoOrderSet(true); albumsView.reorder = false; render(); },
  reorderAlbums: () => { albumsView.reorder = !albumsView.reorder; render(); },
  moveAlbum: (el) => moveAlbum(el.dataset.id, +el.dataset.d, !!el.dataset.whole),
  albumAddType: () => {
    const box = $("#albumTypes");
    if (!box) return;
    box.insertAdjacentHTML("beforeend", `<div class="type-row">${typeSelect("typeId", "", "data-albumtype")}<button type="button" class="type-del" data-act="albumDelType" aria-label="Remove this type">✕</button></div>`);
  },
  tselFix: (el) => { const q = el.closest(".tsel").querySelector(".tsel-q"); q.value = el.dataset.q; tselShow(q); q.focus(); },
  yearPick: (el) => { draft.year = el.dataset.y; draft._yearDual = true; draft._yearAsk = false; renderCoinForm(); },
  pickDesign: (el) => { draft.variety = el.dataset.v || ""; renderCoinForm(); },
  didYouMean: (el) => {
    if (el.dataset.add) { const box = $("#typeSearch"); if (box) { box.value = el.dataset.q; draft._typeQ = el.dataset.q; showTypeList(el.dataset.q); box.focus(); } return; }
    listState.q = el.dataset.q; focusCoinSearch = true; render();
  },
  tselPickRow: (el) => { // A3b (S2-OLD8): a row the Add coin lookup found fills the want form's type, year, mint and design
    const w = el.closest(".tsel"), form = el.closest("form"), t = TYPE_BY_ID[el.dataset.id];
    if (!t || !form) return;
    const h = w.querySelector("input[type=hidden]");
    h.value = t.id; w.querySelector(".tsel-q").value = t.name; w.querySelector(".ta-list").hidden = true;
    form.elements.year.value = el.dataset.y || "";
    const mint = form.elements.mint; if (mint) { mint.value = el.dataset.m || ""; if (mint.value !== (el.dataset.m || "")) mint.value = ""; }
    if (form.elements.variety && el.dataset.v) form.elements.variety.value = el.dataset.v;
    h.dispatchEvent(new Event("change", { bubbles: true }));
  },
  tselPick: (el) => {
    const w = el.closest(".tsel"), h = w.querySelector("input[type=hidden]"), q = w.querySelector(".tsel-q"), t = TYPE_BY_ID[el.dataset.id];
    if (!t) return;
    h.value = t.id; q.value = t.name; w.querySelector(".ta-list").hidden = true;
    h.dispatchEvent(new Event("change", { bubbles: true }));
  },
  addWarNickel: () => { const box = $("#albumTypes"); if (!box) return; box.insertAdjacentHTML("beforeend", albumTypeRow("jefferson-war-nickel", 1)); albumTypesChanged(); },
  albumDelType: (el) => { const r = el.closest(".type-row"); if (r) r.remove(); albumYearsFromTypes(); },
  editAlbum: (el) => openEditAlbum(el.dataset.id),
  spotEdit: (el) => openSpotEdit(el.dataset.id, +el.dataset.i),
  moveSpot: (el) => {
    const a = withSlotIds(getAlbum(el.dataset.id));
    if (!a) return;
    const i = +el.dataset.i, j = i + (+el.dataset.d);
    const slots = (a.slots || []).slice();
    if (j < 0 || j >= slots.length) return;
    const cross = slots[i].y !== slots[j].y; // years stay in order, unless you put this album in your own order (step 31) or it's a blank spot
    if (cross && !a.freeOrder && !slots[i].blank && !slots[j].blank) return;
    // R10-2: a blank spot moved among dated spots is your own order too, or the next re-sort sends it back to the end.
    const own = cross || !!slots[i].blank !== !!slots[j].blank;
    [slots[i], slots[j]] = [slots[j], slots[i]];
    put("a_" + a.id, { ...a, slots, ...(own ? { freeOrder: true } : {}) });
  },
  pickSpotV: (el) => { const i = $("#spotV"); if (i) i.value = el.dataset.v; },
  deleteSpot: (el) => {
    const a = getAlbum(el.dataset.id);
    if (!a) return;
    const k = el.dataset.k;
    const gone = (a.slots || []).find((x) => slotKey(x) === k);
    const freed = gone && gone.id ? allCoins().filter((c) => c.slotId === gone.id) : [];
    if (freed.length && !el.dataset.ok) {
      const held = freed.find((c) => c.status === "owned") || freed[0];
      const after = albumStats({ ...a, slots: (a.slots || []).filter((x) => slotKey(x) !== k) });
      const where = [...after.filled.values()].some((c) => c.id === held.id) ? "under its date" : "under \u201cAlso in this album\u201d";
      confirmSheet("Remove this spot?", "This spot holds your " + (gone.blank ? blankCoinLabel(held) : slotLabel(gone, a)) + " " + slotGrade(held) + ". The coin stays in the album " + where + ". Remove the spot anyway?", "Remove spot", () => actions.deleteSpot({ dataset: { ...el.dataset, ok: "1" } }));
      return;
    }
    put("a_" + a.id, { ...a, slots: (a.slots || []).filter((x) => slotKey(x) !== k) });
    freed.forEach((c) => { const x = { ...c }; delete x.slotId; saveCoin(x); }); // they fall back to their plain date spot
    if (!$("#sheet").hidden) closeSheet();
    toast("Spot removed.", { label: "Undo", fn: () => { put("a_" + a.id, a); freed.forEach((c) => saveCoin(c)); } });
  },
  toggleSlot: (el) => {
    const a = getAlbum(el.dataset.id);
    const k = el.dataset.k;
    const removed = new Set(a.removed || []);
    if (!removed.has(k) && !el.dataset.ok) {
      const s = (a.slots || []).find((x) => slotKey(x) === k), c = albumStats(a).filled.get(k);
      if (s && c) {
        confirmSheet("Hide this spot?", "This spot holds your " + (s.blank ? blankCoinLabel(c) : slotLabel(s, a)) + " " + slotGrade(c) + ". Hide it anyway? The coin stays in the album.", "Hide spot", () => actions.toggleSlot({ dataset: { ...el.dataset, ok: "1" } }));
        return;
      }
    }
    removed.has(k) ? removed.delete(k) : removed.add(k);
    put("a_" + a.id, { ...a, removed: [...removed] });
    if (!$("#sheet").hidden) closeSheet();
  },
  deleteAlbum: (el) => {
    const a = getAlbum(el.dataset.id);
    if (!a) return;
    const n = allCoins().filter((c) => c.albumId === a.id).length;
    const ws = wantsMadeFor(a).length;
    const msg = (n ? n + " coin" + (n > 1 ? "s stay" : " stays") + " in your collection. They just lose their album spot." : "This album is empty.");
    if (!ws) { confirmSheet("Delete " + albumTitle(a) + "?", msg, "Delete album", () => deleteAlbumNow(a, false)); return; }
    openSheet(`<div class="sheet-head"><h2>Delete ${esc(albumTitle(a))}?</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p>${esc(msg)}</p><p>${ws} coin${ws > 1 ? "s are" : " is"} on want lists for this album. Delete ${ws > 1 ? "them" : "it"} too?</p>
      <button class="btn danger block" data-act="delAlbumGo" data-id="${esc(a.id)}" data-w="1">Delete album and its want list coins</button>
      <button class="btn block" style="margin-top:8px" data-act="delAlbumGo" data-id="${esc(a.id)}" data-w="0">Delete album, keep the wants</button>
      <button class="btn block" style="margin-top:8px" data-act="closeSheet">Cancel</button>`);
  },
  // form
  gmode: (el) => { draft.gradeMode = el.dataset.v; if (draft.gradeMode === "raw" && draft.holder === "Slab") draft.holder = ""; if (draft.gradeMode === "cert" && draft.grade === "Junk") draft.grade = ""; renderCoinForm(); },
  pickType: (el) => { if (document.activeElement) document.activeElement.blur(); pickType(el.dataset.id); },
  whatPick: (el) => whatPick(el),
  lookupAll: () => { lookupAllQ = String(listState.q).trim().toLowerCase(); render(); },
  whatAll: () => { const box = $("#typeSearch"); if (!box) return; addAllQ = box.value.trim().toLowerCase(); showTypeList(box.value); },
  what: (el) => {
    const junk = el.dataset.v === "junk", v = junk ? "bullion" : el.dataset.v;
    draft._what = v === "roll" ? "us" : v;
    if (draft.typeId) Object.assign(draft, { typeName: "", denom: "", metal: "", oz: "" }); // a coin picked a moment ago leaves nothing behind
    if (v === "set" || v === "roll" || v === "bullion") { draft.item = v; draft.family = v === "set" ? "Sets" : v === "bullion" ? "Bullion" : ""; draft.typeId = ""; draft.mint = ""; }
    else delete draft.item;
    if (v === "bullion") Object.assign(draft, { bShape: "Bar", bPurity: "0.999", metal: "Silver", typeName: "Bullion" });
    if (junk) Object.assign(draft, { bShape: "Junk", bPurity: "1", bUnit: "oz", jKind: "90", jFace: "", bWeight: "" });
    if (v === "other") { draft.typeId = ""; draft.mint = ""; }
    renderCoinForm();
  },
  addToCase: (el) => {
    const c = getCoin(el.dataset.id);
    if (!c) return;
    openCoinForm(null, true);
    Object.assign(draft, { _what: "us", holder: c.holder, caseName: c.caseName, source: carrySource(c.source), acquired: c.acquired || "" });
    delete draft._sourceKind;
    renderCoinForm();
  },
  addAnother: (el) => { // Add another like this: a new coin with everything copied except photos, ID, album spot and the entry-wide costs
    const c = getCoin(el.dataset.id);
    openCoinForm(null, !!c); // it already copies, so nothing else carries
    if (!c) return;
    const keep = ["typeId", "typeName", "family", "denom", "year", "mint", "gradeMode", "grade", "customGrade", "service", "customService", "metal", "oz", "value", "valueFrom", "source", "seller", "acquired", "paid", "payMethod", "receiptNo", "purchaseId", "packaging", "variety", "knownVar", "fbl", "sms", "inhId"];
    keep.forEach((k) => { if (c[k] != null && c[k] !== "") draft[k] = JSON.parse(JSON.stringify(c[k])); });
    if (itemOf(c) === "bullion") { // the same bar again: not its serial number or receipt
      ["item", "bShape", "bMaker", "bWeight", "bPurity", "bUnit", "jKind", "jFace", "nDenom", "nState", "stack"].forEach((k) => { if (c[k] != null && c[k] !== "") draft[k] = c[k]; });
      delete draft.purchaseId; draft.receiptNo = ""; draft._what = "bullion";
    }
    // F2: the box carries (not its numbered spot); notes, cert and serial never do; Holder only when it still fits
    const proofSet = itemOf(c) === "set" || !!c.proof || isProofGrade(c.grade);
    if (c.boxId && getBox(c.boxId) && !c.albumId) draft.boxId = c.boxId;
    if (c.holder && c.gradeMode !== "cert" && !proofSet && !c.albumId) draft.holder = c.holder;
    draft.notes = ""; draft.cert = "";
    draft.qty = 1; draft._copiedFrom = labelOf(c);
    draft._sourceKind = !draft.source ? "" : sourceOptions().includes(draft.source) ? draft.source : "Other";
    renderCoinForm();
  },
  retype: () => retypeDraft(),
  certOpen: (el) => { const id = el.dataset.id; closeSheet(); setTimeout(() => go("coin-" + id), 150); },
  zeroSave: () => { if (!draft) return; draft._zeroOk = true; actions.wordBack(); setTimeout(() => saveDraft(), 150); },
  zeroAdd: () => { actions.wordBack(); setTimeout(() => focusFormField("weight"), 150); },
  certSave: () => { if (!draft) return; draft._certOk = certKey(draft); actions.wordBack(); setTimeout(() => saveDraft(), 150); },
  whatAgain: () => { if (!draft) return; delete draft._what; delete draft.item; Object.assign(draft, { typeId: "", typeName: "", family: "", denom: "", metal: "", oz: "" }); renderCoinForm(); },
  toggleProof: (el) => {
    if (!draft) return;
    const was = draft._proof;
    draft._proof = el.checked;
    const t = TYPE_BY_ID[draft.typeId];
    // Remember what was set before switching to proof, so switching back puts it back.
    if (draft._proof && !was) draft._preProof = { grade: draft.grade, mint: draft.mint };
    if (!draft._proof && draft._preProof && (!draft.grade || isProofGrade(draft.grade))) draft.grade = draft._preProof.grade; // switching back: put the old grade back
    else if (isProofGrade(draft.grade) !== draft._proof) draft.grade = "";
    if (!draft._proof && draft._preProof && !draft.mint && mintChoices(t, false).includes(draft._preProof.mint)) draft.mint = draft._preProof.mint; // switching back: put the old mint back
    else if (draft.mint && !mintChoices(t, draft._proof).includes(draft.mint)) toast("No " + (draft.year || "") + " proofs were struck at the " + draft.mint + " mint. The mint stays; turn Proof off if this coin isn't a proof."); // never wipe the mint silently
    if (!draft._proof) delete draft._preProof;
    renderCoinForm();
  },
  askAgain: (el) => { const c = getCoin(el.dataset.id); if (!c) return; const n = { ...c }; if (n.noNag) delete n.noNag; else { const off = notAskedOf(n); if (off.includes("grade")) delete n.noGrade; delete n.noCost; } saveCoin(n); toast(needsOf(n).length ? "It's back in Needs attention." : "Done. Nothing is missing on it right now."); },
  starPhoto: (el) => { // step 47d: one tap on a photo's star on the coin page makes it the main photo; Undo puts the order back
    const c = getCoin(el.dataset.id), i = +el.dataset.i; if (!c || !Array.isArray(c.photos) || !c.photos[i] || i === 0) return;
    const before = c.photos.slice(), ph = c.photos.slice(); ph.unshift(ph.splice(i, 1)[0]);
    saveCoin({ ...c, photos: ph }); render();
    toast("Main photo set.", { label: "Undo", fn: () => { const x = getCoin(c.id); if (x) { saveCoin({ ...x, photos: before }); render(); } } });
  },
  mainPhoto: (el) => { const ph = draft.photos || [], i = +el.dataset.i; if (ph[i]) ph.unshift(ph.splice(i, 1)[0]); renderCoinForm(); toast("Main photo set. Save to keep it."); }, // step 47 (idea 106b): the first photo is the one spots and lists show
  rmPhoto: (el) => { (draft[el.dataset.k || "photos"] || []).splice(+el.dataset.i, 1); renderCoinForm(); },
  whatsNew: () => openWhatsNew(true),
  openFeedback: () => { closeMenu(); openSheet(`<div class="sheet-head"><h2>Send feedback</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <p>Problem or idea? Either one opens an email with your app version and phone type filled in.</p>
    <button class="btn primary block" data-act="reportProblem">Report a problem</button>
    <button class="btn block" style="margin-top:8px" data-act="suggestIdea">Suggest an idea</button>
    <button class="btn block" style="margin-top:8px" data-act="copyDetails">Copy details</button>
    <p class="small muted">Copy details copies only: the app version, your phone type, the page you are on, the last few buttons you tapped and any error. No coins or personal details. Paste it into your message.</p>
    <p class="small muted">No email app opens? Write to ${FEEDBACK_EMAIL}.</p>`); },
  copyDetails: async () => {
    const t = detailsText();
    try { await navigator.clipboard.writeText(t); toast("Details copied."); return; } catch (e) { /* fall back below */ }
    try { const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); toast(ok ? "Details copied." : "Couldn't copy. Please type what you were doing."); }
    catch (e) { toast("Couldn't copy. Please type what you were doing."); }
  },
  reportProblem: () => openMail(feedbackLink("Problem")),
  suggestIdea: () => openMail(feedbackLink("Idea")),
  spotAsk: (el) => { draft._spotAsk = el.dataset.v; renderCoinForm(); },
  srcChip: (el) => {
    const v = el.dataset.v;
    if (v === "__more") draft._srcMore = !draft._srcMore;
    else if (draft._sourceKind === v) { const was = isInherited(draft); draft._sourceKind = ""; draft.source = ""; carrySourceTouched(draft); autoPaid(draft); inhDateCross(draft, was); } // tap again to clear
    else { carrySourceTouched(draft); pickSource(draft, v); }
    renderCoinForm();
  },
  circTick: (el) => { // Circulated (not graded) on the coin form: the existing noGrade flag, plus a face-value source so the label reads right
    const d = draft, k = d._carry || {};
    d.noGrade = el.checked;
    const src = String(d.source || "").trim();
    if (d.noGrade) { // fills a blank or a carried Where from; a carried roll source and one you tapped stay
      if (!src || (k.s && !/^(coin roll hunting|bank roll)$/i.test(src))) {
        d._circ = { source: d.source, kind: d._sourceKind, s: k.s, payMethod: d.payMethod, payAuto: d._payAuto, show: d.boughtShowId, off: { ...(k.off || {}) }, put: { ...(k.put || {}) } };
        k.s = 0;
        pickSource(d, "Pocket change");
      }
    } else if (d._circ) { // unticked: put back what was there
      const w = d._circ;
      if (d.source === "Pocket change") {
        Object.assign(d, { source: w.source, _sourceKind: w.kind, payMethod: w.payMethod, _payAuto: w.payAuto });
        if (w.show) d.boughtShowId = w.show;
        if (d._carry) Object.assign(d._carry, { s: w.s }, d._carry.v ? { off: w.off, put: w.put } : {});
        autoPaid(d);
      }
      delete d._circ;
    }
    renderCoinForm();
  },
  fetchSpot: () => fetchSpotPrices(false),
  typeInPrices: () => { closeSheet(); saveSettings({ optOpen: { ...(settings().optOpen || {}), "spot-prices": true } }); go("options"); },
  ppFetch: async (el) => { await fetchSpotPrices(false); if (spotPerOz(el.dataset.v) != null) { closeSheet(); render(); } },
  spotUseLive: (el) => { const k = el.dataset.v, v = spotOffer[k]; if (v == null) return; const at = new Date().toISOString(); delete spotOffer[k]; saveSettings({ spot: { ...settings().spot, [k]: v }, spotUpdated: at, spotAt: spotAtWith([k], at) }, true); render(); toast("Price updated."); },
  spotKeep: (el) => { delete spotOffer[el.dataset.v]; render(); },
  ppSave: (el) => {
    const v = num(($("#ppInput") || {}).value);
    if (v == null || v <= 0) { toast("Type the price, like 32.10."); return; }
    const k = el.dataset.v, save = () => { const at = new Date().toISOString(); delete spotOffer[k]; saveSettings({ spot: { ...settings().spot, [k]: v }, spotUpdated: at, spotAt: spotAtWith([k], at) }); closeSheet(); toast("Price saved."); render(); };
    const prev = spotOdd(k, v);
    if (prev != null) { confirmSheet("Are you sure?", "The saved price is " + moneyOpen(prev) + " and you typed " + moneyOpen(v) + ". That is a big jump: a slip could change every total. Save it anyway?", "Save " + moneyOpen(v), save); return; }
    save();
  },
  tryDemo: () => { location.href = location.pathname + "?demo"; }, // opens fresh, so the real saved coins are never touched
  exitDemo: () => { location.href = location.pathname; },
  demoFull: () => { if (store.mode !== "demo" || typeof demoDocs !== "function") return;
    if (allCoins().length && !demoFullOk) return confirmSheet("Replace your practice coins?", "The full sample collection replaces the coins you added in this demo. Nothing real is touched.", "Replace", () => { demoFullOk = true; actions.demoFull(); demoFullOk = false; });
    if (guide) { guide = null; guideBubble(); } if (!$("#sheet").hidden) closeSheet(); demoLoadFull(); loadPriceBook(); if (location.hash !== "#home" && location.hash) go("home"); render(); },
  demoFill: () => demoFillRun(),
  resetLabel: () => { draft.labelEdited = false; draft.label = ""; renderCoinForm(); },
};

// Actions that change saved data; inert in a view-only snapshot. (+ Add coin stays as a try-out.)
// Delete an album; its coins stay (loose). With dropWants, the wants made for it go too, and its own "Missing from" list if that ends up empty. One Undo puts it all back.
function deleteAlbumNow(a, dropWants) {
  if (!a) return;
  const inAlbum = allCoins().filter((c) => c.albumId === a.id);
  const ws = dropWants ? wantsMadeFor(a) : [];
  const own = dropWants ? wantLists().find((l) => l.name === missingSuggest(a).name) : null;
  inAlbum.forEach((c) => { const x = { ...c, albumId: "" }; delete x.slotId; if (normHolder(x.holder) === "Album") x.holder = ""; saveCoin(x); });
  ws.forEach((w) => remove("w_" + w.id));
  const dropList = own && own.id !== DEFAULT_LIST_ID && !wantsIn(own.id).length ? own : null;
  if (dropList) remove("wl_" + dropList.id);
  remove("a_" + a.id);
  closeSheet(); go("albums");
  toast("Album deleted. Its coins are still in your collection.", { label: "Undo", fn: () => { put("a_" + a.id, a); inAlbum.forEach((c) => saveCoin(c)); if (dropList) saveWantList(dropList); ws.forEach(saveWant); render(); } });
}
const SNAPSHOT_BLOCK = new Set(("needAsk selForSale askType askTypeSave editEach pocketNew fillSpots fillGo sellLater edit editSale sell unsell refund selAsk delete restore purge confirmOk boxNew boxEdit boxDelete boxAdd boxAddNew boxHave slotMoveList slotMoveGo betterSwap spotTick spotAddSel newAlbum editAlbum deleteAlbum editSlots addSpot spotEdit moveSpot slotWantQuick slotTakeOut swapGo delAlbumGo " +
  "fetchSpot hideSpot showSold homeTog optSec forSale forSaleOk notForSale textSize shelfStyle idStyle idRenumber idUndoRenumber shelfShow shelfMove shelfPin shelfItem shelfShowAll slotWant slotWantAdd upOpen upGo lookupWant lookupAdd whatPick slotUnwant missing missingQuick missQuickAdd missAdd missAll wantEdit wantGot wantNew wantRemove awNew awEdit awGot awRemove wlNew wlDelete " +
  "export openImport undoImport openReport openSnapshot openBackup doBackup savePriceFile reorderAlbums sortAlbumsDate autoOrder autoOrderOn moveAlbum").split(" "));
// Copy details (feedback sheet): button names and page names only, never coins or what you typed.
const actionTrail = []; let lastErrorText = "";
function trailAdd(w) { actionTrail.push(w); if (actionTrail.length > 6) actionTrail.shift(); }
window.addEventListener("error", (e) => { lastErrorText = String(e.message || "error").slice(0, 120) + (e.filename ? " (" + String(e.filename).split("/").pop() + ":" + e.lineno + ")" : ""); });
window.addEventListener("unhandledrejection", (e) => { lastErrorText = ("Promise: " + String((e.reason && e.reason.message) || e.reason || "")).slice(0, 120); });
function detailsText() {
  let screen = "unknown"; try { screen = currentRoute().view; } catch (e) { /* keep unknown */ }
  return ["App version: " + APP_VERSION, "Phone/browser: " + navigator.userAgent, "Screen: " + screen,
    "Last buttons tapped: " + (actionTrail.length ? actionTrail.join(" > ") : "none yet"), "Error: " + (lastErrorText || "none")].join("\n");
}
document.addEventListener("click", (e) => {
  { const t = e.target.closest && e.target.closest("[data-act],[data-go]"); if (t) trailAdd(t.dataset.act || "go:" + t.dataset.go); }
  if (typeof totalBoxOpen !== "undefined" && totalBoxOpen && !e.target.closest("[data-act=totalBox]") && (!e.target.closest(".tbox") || e.target.closest("[data-go]"))) { totalBoxOpen = false; const tb = document.querySelector(".tbox"); if (tb) tb.remove(); } // tap anywhere else closes the Home total box (no redraw, so that tap still works)
  const starEl = e.target.closest("[data-act=favToggle]"); // the star inside a list row must not open the coin
  if (starEl) { e.preventDefault(); e.stopPropagation(); actions.favToggle(starEl); return; }
  const goEl = e.target.closest("[data-go]");
  if (goEl) {
    e.preventDefault();
    // A link may name the folded Options section it lands on (data-open): open it so it is ready to use.
    if (goEl.dataset.open) saveSettings({ optOpen: { ...(settings().optOpen || {}), [goEl.dataset.open]: true } });
    // Step 52s: My Coins opened from the menu or Home starts with no typed words (filters stay; Back keeps them).
    if (goEl.dataset.go === "coins" && (goEl.closest("#menu") || currentRoute().view === "home")) listState.q = "";
    // A tap on a link outside the pop-up (like the top "Inside My Coin Collection") must not throw away what is being typed: ask first.
    if (!$("#sheet").hidden && !goEl.closest("#sheet, #sheetTop") && typeof sheetUnsaved === "function") { const kind = sheetUnsaved(); if (kind) { askDiscard(kind); return; } }
    go(goEl.dataset.go); return;
  }
  const actEl = e.target.closest("[data-act]");
  if (actEl && actions[actEl.dataset.act]) {
    if (store.mode === "snapshot" && SNAPSHOT_BLOCK.has(actEl.dataset.act)) { e.preventDefault(); toast("This is a view-only copy."); return; }
    if (actEl.tagName !== "INPUT") e.preventDefault();
    actions[actEl.dataset.act](actEl, e);
    return;
  }
  if (!e.target.closest("#menu") && !e.target.closest("#menuBtn")) closeMenu();
  if (!e.target.closest(".typeahead")) { const l = $("#typeList"); if (l) l.hidden = true; }
});
$("#menuBtn").addEventListener("click", () => {
  const m = $("#menu");
  m.hidden = !m.hidden;
  $("#menuBtn").setAttribute("aria-expanded", String(!m.hidden));
  watchMenu();
  menuMoreCheck();
});
// B2 (OLD2): a soft fade and "▾ more" show while menu items are below the edge
function menuMoreCheck() { const m = $("#menu"), more = $("#menuMore"); if (m && more) more.hidden = m.hidden || m.scrollHeight - m.scrollTop - m.clientHeight < 8; }
$("#menu").addEventListener("scroll", menuMoreCheck, { passive: true });
$("#fab").addEventListener("click", () => { const add = () => openCoinForm(null); if (typeof iosFirstGate !== "function" || !iosFirstGate(add)) add(); });

let spotTimer = null; // metal prices; other boxes each get their own, so typing in one never drops another
const boxTimers = {};
const laterFor = (key, ms, fn) => { clearTimeout(boxTimers[key]); boxTimers[key] = setTimeout(fn, ms); };
const spotBase = {}; // saved price and its stamp from when a price box got focus (a half-typed "26" on the way to 2680 is not a jump)
const spotOddHold = {}; // typed prices that jumped more than 40%: asked about when the box is left, saved only on OK
const spotPending = {}; // metal prices typed but not saved yet
let searchTimer = null, typeFastAt = 0, typeFastLen = 0;
const typingFast = (el) => { const n = Date.now(), f = Math.abs(el.value.length - typeFastLen) === 1; typeFastAt = n; typeFastLen = el.value.length; return f; }; // true while keys come in quickly (not a paste or a one-shot fill)
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "typeSearch") { if (draft) { draft._typeQ = el.value; delete draft._picked; } showTypeList(el.value); return; } // keep what was typed even if the form redraws (e.g. after the year)
  if (el.id === "spotY") { refreshSpotHints(); return; }
  if (el.id === "homeSearch") { Object.assign(listState, { family: null, metal: "", cert: "", stage: "", f: {}, sel: null }); const hv = el.value, go1 = () => { listState.q = hv; listState.status = "owned"; focusCoinSearch = true; if (location.hash === "#coins") render(); else go("coins"); }; clearTimeout(searchTimer); if (typingFast(el)) searchTimer = setTimeout(go1, 300); else go1(); return; } // wait for a typing pause before switching pages, so fast typing never loses digits
  if (el.dataset.list === "q") { const qv = el.value; clearTimeout(searchTimer); if (typingFast(el)) searchTimer = setTimeout(() => { listState.q = qv; render(); }, 250); else { listState.q = qv; render(); } return; } // redraw the (long) list after a typing pause, not on every key
  if (el.dataset.setting) {
    laterFor("s:" + el.dataset.setting, 700, () => saveSettings({ [el.dataset.setting]: el.value.trim() }, true));
    return;
  }
  if (el.dataset.idown || el.dataset.idrun) { // Coin ID style boxes: save quietly (a redraw would close the box you're typing in)
    laterFor("id:" + (el.dataset.idrun || el.dataset.idown + ":" + el.dataset.part), 600, () => {
      if (el.dataset.idrun) { saveSettings({ idRun: { ...(settings().idRun || {}), [el.dataset.idrun]: el.value.trim() } }, true); return; }
      const own = { ...(settings().idOwn || {}) }, b = el.dataset.idown, cur = { ...(own[b] || {}) };
      cur[el.dataset.part] = el.dataset.part === "code" ? idCode(el.value) : el.value.replace(/\D/g, "");
      if (!cur.code && !cur.start) delete own[b]; else own[b] = cur;
      saveSettings({ idOwn: own }, true);
    });
    return;
  }
  if (el.dataset.spot) {
    spotPending[el.dataset.spot] = num(el.value); // remember what was typed now: a fast Back must not wipe the other prices
    clearTimeout(spotTimer);
    spotTimer = setTimeout(() => {
      const spot = { ...(settings().spot || {}) }, typed = [];
      Object.keys(spotPending).forEach((k) => { if (spotOdd(k, spotPending[k]) != null) spotOddHold[k] = spotPending[k]; else { spot[k] = spotPending[k]; typed.push(k); delete spotOffer[k]; delete spotOddHold[k]; } delete spotPending[k]; }); // big jumps wait for the Are-you-sure step when the box is left
      const stamp = new Date().toISOString();
      saveSettings({ spot, spotUpdated: stamp, spotAt: spotAtWith(typed, stamp) }, true); // quiet: a redraw here would close the box you're typing in
      const u = $("#spotStamp"); if (u) u.textContent = "Last updated " + stampText(stamp) + ".";
      refreshSpotInUse();
    }, 700);
    return;
  }
  if (!draft) return;
  if (el.dataset.na) { draft._newAlbum[el.dataset.na] = el.value; return; }
  const f = el.dataset.f;
  if (!f) return;
  const nameBefore = draft.typeName;
  draft[f] = el.value;
  if (f === "year") yearFromBox(el);
  carryTyped(f);
  if (f === "mint") setMintPick(draft, el.value);
  if (f === "label") { draft.labelEdited = true; return; }
  if (f === "source") { const h = $("#inhHint"); if (h) h.hidden = !isInherited(draft); return; }
  if (f === "year" && TYPE_BY_ID[draft.typeId] && (TYPE_BY_ID[draft.typeId].metalByYear || TYPE_BY_ID[draft.typeId].ozByYear)) {
    const before = draft.metal, ozBefore = draft.oz;
    applyYearMetal(draft);
    if (draft.metal === before && draft.oz !== ozBefore) { const oz = $("[data-f=oz]"); if (oz) oz.value = draft.oz; } // F9: weight follows the year
    if (draft.metal !== before) { const ms = $("[data-f=metal]"), oz = $("[data-f=oz]"); if (ms) ms.value = draft.metal; if (oz) oz.value = draft.oz; toast("Metal set to " + draft.metal + " for " + draft.year + "."); }
  }
  if (f === "_grams" || f === "_purity") gramsToOz(draft);
  if (f === "typeName") { if (!OTHER_KINDS.includes(draft.family) && draft.family === nameBefore) draft.family = ""; if (TYPE_BY_ID[draft.typeId] && shortName(TYPE_BY_ID[draft.typeId]) !== el.value) draft.typeId = ""; }
  if (!draft.labelEdited) { const li = $("#labelInput"); if (li) li.value = datedName(draft, autoLabel(draft)); }
  if (draft.bShape === "Junk" && itemOf(draft) === "bullion" && (f === "jKind" || f === "jFace" || f === "bShape")) { draft.bWeight = junkOz(draft) ? String(junkOz(draft)) : ""; draft.bPurity = "1"; draft.bUnit = "oz"; }
  if (f === "_bAmt") draft.bWeight = num(el.value) ? String(roundTo(num(el.value) / unitFactor(barUnit(draft)), 6)) : "";
  if (itemOf(draft) === "bullion" && (f === "_bAmt" || f === "bWeight" || f === "bPurity" || f === "jKind" || f === "jFace" || f === "bShape")) draft.oz = bullionOz(draft) ? String(bullionOz(draft)) : "";
  if (f === "oz" && itemOf(draft) === "set") draft._ozEdited = el.value !== "";
  if (f === "rollCount") draft._countEdited = true;
  if (itemOf(draft) === "set" && (f === "year" || f === "setKind")) { autoSetOz(draft); const oi = $("[data-f=oz]"); if (oi && !draft._ozEdited) oi.value = draft.oz; }
  refreshFormHints();
});
document.addEventListener("input", (e) => { if (e.target.id === "albumTypeFind") albumTypeSearch(e.target, false); });
document.addEventListener("focusin", (e) => { if (e.target.id === "typeSearch") { if (e.target.value.startsWith("\u2713")) e.target.select(); showTypeList(e.target.value); } if (e.target.classList && e.target.classList.contains("tsel-q")) tselShow(e.target); });
document.addEventListener("input", (e) => { const q = e.target; if (q.classList && q.classList.contains("tsel-q")) { const h = q.parentNode.querySelector("input[type=hidden]"); if (h && h.value) { h.value = ""; h.dispatchEvent(new Event("change", { bubbles: true })); } tselShow(q); } });
document.addEventListener("click", (e) => { document.querySelectorAll(".tsel .ta-list:not([hidden])").forEach((b) => { if (!b.parentNode.contains(e.target)) b.hidden = true; }); });
document.addEventListener("focusin", (e) => { const k = e.target.dataset && e.target.dataset.spot; if (k) { const st = settings(); spotBase[k] = { prev: num((st.spot || {})[k]), stamp: spotStampOf(k, st) }; } });
document.addEventListener("focusout", (e) => { if (e.target.dataset && e.target.dataset.f === "year" && e.target.type === "text" && draft && draft._yearDual) e.target.value = yearShown(draft); }); // A3b: 1776–1976 as the coin page shows it
document.addEventListener("focusout", (e) => { const k = e.target.dataset && e.target.dataset.spot; if (k) setTimeout(() => { delete spotBase[k]; }, 900); }); // after the last 700 ms save has run
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.spot && spotOddHold[el.dataset.spot] != null) {
    const k = el.dataset.spot, v = spotOddHold[k], prev = spotOdd(k, v), old = (settings().spot || {})[k]; delete spotOddHold[k];
    if (prev != null) { confirmSheet("Are you sure?", "The saved price is " + moneyOpen(prev) + " and you typed " + moneyOpen(v) + ". That is a big jump: a slip could change every total. Save it anyway?", "Save " + moneyOpen(v), () => { const at = new Date().toISOString(); delete spotOffer[k]; saveSettings({ spot: { ...settings().spot, [k]: v }, spotUpdated: at, spotAt: spotAtWith([k], at) }, true); closeSheet(); render(); }); el.value = old ?? ""; return; }
  }
  if (el.dataset.list) { listState[el.dataset.list] = el.value; render(); return; }
  if (el.dataset.actChange === "useOther") { const o = savedOthers()[+el.value]; if (o) { Object.assign(draft, { typeName: o.name, denom: o.denom, family: o.family, metal: o.metal, oz: o.oz }); renderCoinForm(); } return; }
  if (el.id === "photoInput") { addPhotos([...el.files]); return; }
  if (el.id === "receiptInput") { addPhotos([...el.files], "receiptPhotos"); return; }
  if (el.id === "spotM") { refreshSpotHints(); return; }
  if (el.id === "albumTypeFind") { albumTypeSearch(el, true); return; } // Add album: type a coin (and years), pick from the list
  if (el.dataset.albumtype != null) { albumYearsFromTypes(); return; }
  if (el.id === "albumLayout") { const h = $("#albumHint"); if (h) h.textContent = el.value === "set" ? "Add each coin type your type set holds. Each gets one spot, and any date fills it. The years are just for your reference." : "Use the years printed on your album. Each coin type gets spots for the dates and mint marks struck in those years."; return; }
  if (!draft) return;
  if (el.dataset.na) { draft._newAlbum[el.dataset.na] = el.value; if (el.dataset.na === "brand") renderCoinForm(); return; }
  if (el.dataset.flist) { // checkbox lists (mint errors, problems)
    const k = el.dataset.flist, set = new Set(listOf(draft[k]));
    if (el.checked) set.add(el.value); else set.delete(el.value);
    draft[k] = [...set];
    const sm = el.closest("details") && el.closest("details").querySelector("summary");
    if (sm && k === "problems") sm.textContent = "Errors and problems" + (set.size ? " · Details" : "");
    refreshFormHints(); return;
  }
  if (el.dataset.fcheck) {
    draft[el.dataset.fcheck] = el.checked;
    if (el.checked && (el.dataset.fcheck === "_worn" || el.dataset.fcheck === "_none")) { // the two "no year" ticks exclude each other
      const o = el.dataset.fcheck === "_worn" ? "_none" : "_worn"; draft[o] = false; const ob = $("[data-fcheck=" + o + "]"); if (ob) ob.checked = false;
    }
    if (el.hasAttribute("data-rerender")) { renderCoinForm(); return; }
    refreshFormHints(); return;
  }
  if (el.hasAttribute("data-kept")) { // the "Kept in" dropdown: one place per item
    if (el.value === "b:__add") { boxReturn = { kind: "coin" }; boxForm(null); return; } // + Add storage: make a box, then come back here
    carryOff(draft, "box", "stack");
    applyKept(draft, el.value);
    if (draft._isNew && !draft.typeId && el.value.startsWith("a:")) { const al = getAlbum(el.value.slice(2)); if (al && albumTypes(al).length === 1) { pickType(albumTypes(al)[0]); return; } }
    renderCoinForm(); return;
  }
  if (el.dataset.f) {
    draft[el.dataset.f] = el.value;
    if (el.dataset.f === "year") yearFromBox(el); // F1: same as the input listener, so blur keeps the real year
    carryTyped(el.dataset.f);
    if (el.dataset.f === "mint") setMintPick(draft, el.value);
    if (el.dataset.f === "metal" && !MELT_OF_METAL[el.value]) draft.oz = "";
    if (el.dataset.f === "_sourceKind") {
      pickSource(draft, el.value);
    }
    if (el.dataset.f === "albumId" && draft._isNew && !draft.source) { const al = getAlbum(el.value); if (al && al.inherited) pickSource(draft, "Inherited"); }
    if (el.dataset.f === "albumId" && draft._isNew && !draft.typeId) { const al = getAlbum(el.value); if (al && albumTypes(al).length === 1) { pickType(albumTypes(al)[0]); return; } }
    if (el.dataset.f === "setKind") autoSetOz(draft);
    if (el.dataset.f === "boughtShowId") { // the show day fills in Date acquired (unless you typed a date yourself)
      const sh = getShow(el.value);
      if (!el.value) delete draft.boughtShowId;
      if (sh && (!draft.acquired || draft.acquired === draft._acqAuto)) { draft.acquired = saleDateForShow(sh); draft._acqAuto = draft.acquired; }
    }
    if (el.hasAttribute("data-rerender")) {
      if (el.dataset.f === "_many") { manyRedrawSoon(); refreshFormHints(); } else renderCoinForm();
    }
  }
});
["input", "change"].forEach((ev) => document.addEventListener(ev, (e) => { if (e.isTrusted !== false && e.target.closest && e.target.closest("#sheet")) formTouched = true; setTimeout(() => { if (draft) stashDraft(); }, 0); })); // keep the stashed coin form current as he types
["pagehide", "visibilitychange"].forEach((n) => window.addEventListener(n, () => { if (draft && document.visibilityState === "hidden") stashDraft(); }));
document.addEventListener("toggle", (e) => { // remember which sections you opened, so redrawing the form keeps them open
  const k = e.target.dataset && e.target.dataset.sec;
  if (k && draft) (draft._open = draft._open || {})[k] = e.target.open;
}, true);
// A box the phone rejects stops Save without a word, and can sit in a folded section: open it, go to it, say what is wrong.
let badBoxSaid = false;
document.addEventListener("invalid", (e) => {
  e.preventDefault();
  if (badBoxSaid) return; // only the first one
  badBoxSaid = true; setTimeout(() => { badBoxSaid = false; }, 0);
  const el = e.target;
  for (let p = el.closest("details"); p; p = p.parentElement.closest("details")) p.open = true;
  el.focus(); el.scrollIntoView({ block: "center" });
  toast(badBoxText(el));
}, true);
function badBoxText(el) {
  const lab = el.closest("label"), span = lab && lab.querySelector("span");
  const name = (el.getAttribute("aria-label") || (span ? [...span.childNodes].filter((n) => n.nodeType === 3 || n.tagName === "SPAN" && n.id).map((n) => n.textContent).join("") : "") || "One box").trim();
  const v = el.validity;
  if (el.type === "date" && v.rangeOverflow) return name + ": that date is in the future.";
  if (v.valueMissing) return "Fill in " + name + ".";
  if (v.badInput) return name + ": type a number, like 12.50.";
  if (v.rangeUnderflow) return name + ": can't be less than " + el.min + ".";
  if (v.rangeOverflow) return name + ": can't be more than " + el.max + ".";
  if (v.stepMismatch) return name + ": use a whole number.";
  return name + ": " + el.validationMessage;
}
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "coinForm") saveDraft();
  else if (e.target.id === "sellForm") doSell(e.target);
  else if (e.target.id === "idForm") {
    const f = e.target, bad = setCoinId(f.dataset.id, new FormData(f).get("cid"));
    if (bad) openEditId(f.dataset.id, bad); else { closeSheet(); toast("ID saved."); }
  }
  else if (e.target.id === "albumForm") doNewAlbum(e.target);
  else if (e.target.id === "spotForm") saveSpot(e.target);
  else if (e.target.id === "editAlbumForm") saveEditAlbum(e.target);
  else if (e.target.id === "spotEditForm") saveSpotEdit(e.target);
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { dismissSheet(); closeMenu(); } });

// Start once every script (sheets.js, photofill.js) has loaded.
document.addEventListener("DOMContentLoaded", () => { render(); Promise.resolve(initStore()).then(() => { try { if (!restoreDraft() && !(typeof restoreReceipt === "function" && restoreReceipt())) maybeShowWhatsNew(); } catch (e) { /* never block the app */ } }); });

// 52k: one pre-filled feedback email (no server, $0).
function feedbackLink(kind) {
  const body = (kind === "Idea" ? "What would you like the app to do?\n\n\nWhy would it help?" : "What were you doing?\n\n\nWhat went wrong?") + "\n\n\n---\nApp version: " + APP_VERSION + "\nMode: " + store.mode + "\nPhone/browser: " + navigator.userAgent;
  return "mailto:" + FEEDBACK_EMAIL + "?subject=" + encodeURIComponent(kind + ": " + APP_NAME) + "&body=" + encodeURIComponent(body);
}
function openMail(url) { location.href = url; }
// A1: what you type or pick is yours; a carried value never replaces it.
function carryTyped(f) {
  const own = { payMethod: "pay", biz: "biz", stack: "stack" }[f];
  if (own) carryOff(draft, own);
  if (f === "source" || f === "_sourceKind") carrySourceTouched(draft);
  if (own || f === "keepFor") carryRefresh();
  if (f === "acquired" && $("#sameDate")) $("#sameDate").remove();
}
// Keeping for, Paid with and the like change without a redraw, so only the chips and their two lists are refreshed.
function carryRefresh() {
  carrySettle(draft);
  const box = $("#carryBox");
  if (box) box.outerHTML = carryChips(draft);
  const pay = $("#coinForm [data-f=payMethod]"), biz = $("#coinForm [data-f=biz]");
  if (pay) pay.value = draft.payMethod || "";
  if (biz) biz.value = draft.biz ? "1" : "";
}
Object.assign(actions, {
  discardYes: () => { if ($("#fillForm") && typeof fillStashClear === "function") fillStashClear(); closeSheet(); },
  carryClear: (el) => { // clear one thing the form carried over from the last coin
    const k = el.dataset.k;
    if (k === "source") { draft.source = ""; draft._sourceKind = ""; carrySourceTouched(draft); delete draft.boughtShowId; autoPaid(draft); if (draft.payMethod && draft.payMethod === draft._payAuto) { draft.payMethod = ""; draft._payAuto = ""; } }
    else if (k === "holder") draft._lastHolder = "";
    else {
      carryOff(draft, k);
      if (k === "pay") draft.payMethod = "";
      else if (k === "biz") delete draft.biz;
      else if (k === "stack") draft.stack = "";
      else if (k === "box") Object.assign(draft, { boxId: "", boxRow: "", boxSlot: "", boxTray: "" });
    }
    renderCoinForm();
  },
  sameAlbum: () => { // F2: one tap sets Kept in to the last coin's album; the spot is found the normal way on save
    const v = draft && draft._carry && draft._carry.v, al = v && v.albumId && getAlbum(v.albumId);
    if (!al || draft.albumId) return;
    carryOff(draft, "box", "stack"); applyKept(draft, "a:" + al.id);
    if (!draft.typeId && albumTypes(al).length === 1) { pickType(albumTypes(al)[0]); return; }
    renderCoinForm();
  },
  sameDate: () => { const v = draft && draft._carry && draft._carry.v; if (!v || draft.acquired) return; draft.acquired = v.date; renderCoinForm(); },
}); // "Discard this coin?" -> Discard

// R6-13: the round + button steps aside while you scroll down with your finger, so it never sits on a button you are reaching for. It comes back when you stop, scroll up or reach the bottom. Only a real swipe or wheel does this (not the page scrolling itself), so tests and screen readers never find it hidden.
(function () {
  let last = window.scrollY, t = null, gesture = 0;
  const mark = () => { gesture = Date.now(); };
  window.addEventListener("touchmove", mark, { passive: true });
  window.addEventListener("wheel", mark, { passive: true });
  window.addEventListener("scroll", () => {
    const fab = document.getElementById("fab"); if (!fab) return;
    const y = window.scrollY, nearEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 140, byHand = Date.now() - gesture < 400;
    if (byHand && y > last + 6 && y > 80 && !nearEnd) fab.classList.add("away"); else if (y < last - 6 || nearEnd || y <= 80) fab.classList.remove("away");
    last = y; clearTimeout(t); t = setTimeout(() => fab.classList.remove("away"), 700);
  }, { passive: true });
})();

// Step 25 (158): names you used before are offered as you type, in a short list under the box (no side-scrolling).
function suggestShow(inp) {
  const lab = inp.closest("label") || inp.parentNode;
  lab.style.position = "relative";
  let box = lab.querySelector(".ta-list.sugg");
  const q = inp.value.trim().toLowerCase();
  const all = inp.dataset.suggest === "keepFor" ? pastKeepFor() : pastSellers();
  const hits = !q ? [] : [...all.filter((x) => x.toLowerCase().startsWith(q)), ...all.filter((x) => !x.toLowerCase().startsWith(q) && x.toLowerCase().includes(q))].filter((x) => x.toLowerCase() !== q).slice(0, 6);
  if (!hits.length) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement("div"); box.className = "ta-list sugg"; lab.appendChild(box); }
  box.innerHTML = hits.map((x) => `<button type="button" data-sugg="${esc(x)}">${esc(x)}</button>`).join("");
}
document.addEventListener("input", (e) => { if (e.target.dataset && (e.target.dataset.suggest === "seller" || e.target.dataset.suggest === "keepFor")) suggestShow(e.target); });
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-sugg]");
  if (b) {
    const lab = b.closest("label"), inp = lab && lab.querySelector("input[data-suggest]");
    if (inp) { inp.value = b.dataset.sugg; inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); }
    b.parentNode.remove(); return;
  }
  document.querySelectorAll(".ta-list.sugg").forEach((x) => x.remove());
});
