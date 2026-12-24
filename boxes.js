/* Steps 2.8 and 4.3: storage boxes and display boxes.
   A box is a record { kind: "box", id, name, rows, perRow, type, look, color, spots, inside }, saved under "b_<id>".
   type: "storage" | "display". look: "black" | "cardboard" | "plastic" | "wood" (plastic has a color, "clear" included).
   spots: true = numbered rows and slots; false = just a list of what's inside. Old boxes read as storage, black, with spots.
   An item sits in a box with boxId (and boxRow, boxSlot when the box has numbered spots). */
function normBox(b) {
  if (b && b.kind === "box") {
    if (!["display", "dealer", "pocket", "yearset"].includes(b.type)) b.type = "storage";
    if (b.type === "yearset") { b.spots = true; b.rows = 1; b.perRow = YS_SLOTS.length; delete b.trays; delete b.cols; } // step 29: 5 named spots
    if (b.type === "pocket") b.spots = true; // a pocket album (Step 9.7d) always has numbered pockets; its pages are the trays
    if (b.type === "dealer") b.forSale = b.forSale !== false; else delete b.forSale;
    if (!BOX_LOOKS.includes(b.look)) b.look = "black";
    if ((b.look === "plastic" || b.look === "metal") && !BOX_COLORS.some((x) => x[0] === b.color)) b.color = b.look === "metal" ? "black" : "clear";
    if (b.spots !== false) b.spots = true;
    ["rows", "perRow"].forEach((k) => { if (typeof b[k] === "string" && !/^\d*$/.test(b[k])) b[k] = 1; }); // only numbers reach the screen
    // Trays (Step 9.6b): b.trays = [{ rows, perRow }, ...]. rows/perRow always mirror tray 1, so old readers keep working.
    if (Array.isArray(b.trays) && b.trays.length > 1 && b.spots && b.type !== "dealer") {
      b.trays = b.trays.slice(0, b.type === "pocket" ? 40 : 12).map((t) => ({ rows: Math.max(1, Math.round(+t.rows) || 1), perRow: Math.max(1, Math.round(+t.perRow) || 1) }));
      b.rows = b.trays[0].rows; b.perRow = b.trays[0].perRow;
    } else delete b.trays;
  }
  return b;
}
const hasSpots = (b) => !!b && b.spots !== false;
// Step 29 (idea 147/148): more container looks, a Lockable tick, and the year set holder. All optional fields; old boxes read as before.
const BOX_LOOKS = ["black", "cardboard", "plastic", "wood", "metal", "bag", "tube", "envelope", "other"];
// Step 47a: Bag, Tube and Other are picked as a Kind; they are still saved as a storage box with that look.
const BAG_KINDS = ["bag", "tube", "envelope", "other"];
const NO_LOCK = ["bag", "tube", "envelope"]; // R12-14: these start unlocked when picked; you can still tick Lockable (not offered for Envelope)
// R12f-b (his idea 12-02): what kind of bag. Optional; old bags have none. Lockable shows only for a bank deposit bag or other bag.
const BAG_TYPES = [["resealable", "Resealable plastic bag"], ["zipper", "Zipper pouch"], ["drawstring", "Drawstring pouch"], ["canvas", "Canvas coin bag"], ["bank", "Bank deposit bag"], ["shopping", "Shopping or grocery bag"], ["other", "Other bag"]];
const BAG_LOCKS = ["bank", "other"];
const bagTypeName = (b) => (BAG_TYPES.find((x) => x[0] === (b && b.bagType)) || [])[1] || "";
// Lockable row: hidden for envelopes; for a bag only when its type can lock (or it's an old bag already marked Lockable).
const lockShown = (kind, bagType, locked) => kind !== "envelope" && (kind !== "bag" || BAG_LOCKS.includes(bagType) || (!bagType && !!locked));
const formLook = (form) => (BAG_KINDS.includes(form.elements.type.value) ? form.elements.type.value : form.elements.look.value);
const lookHasColor = (look) => look === "plastic" || look === "metal" || look === "bag";
// The color a box shows. Metal is never clear (a saved clear one shows black); a bag with no saved color is clear.
const shownColor = (b) => { const known = BOX_COLORS.some((x) => x[0] === b.color); return b.look === "metal" ? (known && b.color !== "clear" ? b.color : "black") : known ? b.color : "clear"; };
const YS_SLOTS = ["Half", "Quarter", "Dime", "Nickel", "Cent"];
const YS_DENOMS = ["50C", "25C", "10C", "5C", "1C"];
const lockMark = (b) => (b && b.locked ? ` <span title="Lockable" aria-label="Lockable">\u{1F512}</span>` : "");
const ysName = (b, slot) => (b && b.type === "yearset" ? YS_SLOTS[(+slot || 1) - 1] || "" : "");
// The one everyday coin type for this year and coin (e.g. 1925 Quarter -> Standing Liberty); none when two types share the year.
function ysTypeFor(year, slot) {
  const d = YS_DENOMS[(+slot || 1) - 1], y = +year;
  if (!d || !y) return "";
  const last = (t) => (typeof typeLastYear === "function" ? typeLastYear(t) : t.end);
  const list = COIN_TYPES.filter((t) => t.denom === d && !/half dime|commem/i.test(t.family || "") && y >= t.start && y <= last(t));
  return list.length === 1 ? list[0].id : "";
}
// Every coin inside this box, counting boxes kept inside it at every level.
function deepCoins(b, seen) {
  if (!seen) { const all = deepCoins(b, new Set()), ids = new Set(); return all.filter((c) => !ids.has(c.id) && ids.add(c.id)); } // each coin once
  if (!b || seen.has(b.id)) return [];
  seen.add(b.id);
  return [...boxCoins(b), ...allBoxes().filter((x) => x.keptBox === b.id).flatMap((x) => deepCoins(x, seen))];
}
const hasInner = (b) => allBoxes().some((x) => x.keptBox === b.id);
const deepNote = (b) => (hasInner(b) ? sum(deepCoins(b), qtyOf) + " coins inside (all levels)" : "");
// A box without trays reads as one tray with its old layout; a coin without boxTray is in tray 1.
const trayList = (b) => (b && b.trays && b.trays.length > 1 ? b.trays : [{ rows: b ? b.rows : 0, perRow: b ? b.perRow : 0 }]);
const trayCount = (b) => trayList(b).length;
const trayNo = (c) => Math.max(1, Math.round(+c.boxTray) || 1);
const trayOf = (b, t) => trayList(b)[Math.max(1, Math.round(+t) || 1) - 1] || trayList(b)[0];
// Does this tray/row/slot still exist in the box? (a box can shrink while a coin is sold, deleted or in a dealer case)
const spotExists = (b, t, r, s) => { const n = Math.round(+t) || 1, L = trayList(b)[n - 1]; return !!L && n <= trayCount(b) && +r >= 1 && +r <= L.rows && +s >= 1 && +s <= L.perRow; };
const totalSlots = (b) => trayList(b).reduce((n, t) => n + t.rows * t.perRow, 0);
// Spots can run in rows (default) or in columns ("cols": true). Saved items keep boxRow = the row or column number, boxSlot = the spot in it.
const lineWord = (b) => (b && b.cols ? "Column" : "Row");
const getBox = (id) => normBox(store.docs.get("b_" + id));
const allBoxes = () => [...store.docs.values()].filter((d) => d.kind === "box").map(normBox).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const storageBoxes = () => allBoxes().filter((b) => b.type !== "display" && b.type !== "dealer" && b.type !== "pocket");
// Outside-in path of a box: "Red box › Big ziplock › Small bag 1".
const boxPathName = (b) => boxChain(b.id).map((x) => x.name).reverse().join(" \u203A ");
const pocketAlbums = () => allBoxes().filter((b) => b.type === "pocket");
// Pocket albums say Page and Pocket where boxes say Tray and Slot.
const trayWord = (b) => (b && b.type === "pocket" ? "Page" : "Tray");
const slotWord = (b) => (b && b.type === "pocket" ? "Pocket" : "Slot");
const displayBoxes = () => allBoxes().filter((b) => b.type === "display");
const boxCoins = (b) => ownedCoins().filter((c) => c.boxId === b.id);
const boxFind = { q: "" };
const boxTab = {}; // which tray tab is open on each box page (not saved)
const spotCoin = (boxId, row, slot, exceptId, tray) => ownedCoins().find((c) => c.boxId === boxId && +c.boxRow === +row && +c.boxSlot === +slot && trayNo(c) === (Math.round(+tray) || 1) && c.id !== exceptId);
// Next empty spot, starting in tray `from` (default 1) and moving down through the later trays.
function nextFreeSpot(b, exceptId, from) {
  if (!hasSpots(b)) return null;
  for (let t = Math.max(1, Math.round(+from) || 1); t <= trayCount(b); t++) { const L = trayOf(b, t);
    for (let r = 1; r <= L.rows; r++) for (let s = 1; s <= L.perRow; s++) if (!spotCoin(b.id, r, s, exceptId, t)) return { tray: t, row: r, slot: s }; }
  return null;
}
function boxText(c) {
  const b = c.boxId && getBox(c.boxId);
  if (!b) return "";
  if (b.type === "yearset" && c.boxSlot) return b.name + " · " + ysName(b, c.boxSlot);
  return hasSpots(b) && c.boxRow && c.boxSlot ? b.name + (trayCount(b) > 1 ? " · " + trayWord(b) + " " + trayNo(c) : "") + " · " + lineWord(b) + " " + c.boxRow + " · " + slotWord(b) + " " + c.boxSlot : b.name;
}
// Coins that could go in an empty spot of this box: single owned coins, not in an album, not already in this box.
const boxHaveCoins = (b) => ownedCoins().filter((c) => itemOf(c) !== "bullion" && qtyOf(c) === 1 && !(c.albumId && getAlbum(c.albumId)) && c.boxId !== b.id && !(typeof caseOn === "function" && caseOn(b) && isInherited(c))).sort((x, y) => labelOf(x).localeCompare(labelOf(y)));
const slotDate = (c) => (c.year ? String(c.year) + (c.mint === CANT_TELL ? " (mint?)" : c.mint ? "-" + c.mint : "") : (c.label || "Coin").slice(0, 8));

// Step 52: a short name under the date in a pocket album ("Washington", "Morgan"); the coin's full name is one tap away.
const pocketCoinName = (c) => (c.year ? String(c.typeName || c.family || "").replace(/\s*\(.*?\)/g, "").replace(/^American /, "").replace(/\s+(silver dollar|half dollar|dollar|quarter|dime|nickel|cent|half)s?$/i, "").trim() : "");

// --- in the coin form (Holder section): the "Kept in" dropdown, and a row/slot when the box has numbered spots ---
// One place per item: picking one clears the others. Old items that already have two keep both until edited.
function keptValue(d) {
  if (d.albumId === "__new") return "__new";
  if (d.albumId && itemOf(d) === "coin" && getAlbum(d.albumId)) return "a:" + d.albumId;
  if (d.boxId && getBox(d.boxId)) return "b:" + d.boxId;
  if (itemOf(d) !== "bullion" && String(d.stack || "").trim()) return "s:" + String(d.stack).trim();
  if (d._newStack) return "s:__new";
  return "";
}
function applyKept(d, v, keepStack) { // keepStack: a move changes where the coin sits, not its silver stack

  const was = keptValue(d);
  if (v === was) return;
  // R10-1: "Original to the album" belongs to that one album. A dealer case is a visit (Return puts it back), so it keeps the mark.
  const toCase = String(v).startsWith("b:") && (getBox(v.slice(2)) || {}).type === "dealer";
  if (d.origAlbum && v !== "a:" + d.albumId && !toCase) delete d.origAlbum;
  if (itemOf(d) !== "bullion" && !keepStack && !String(v).startsWith("b:")) d.stack = ""; // bullion always belongs to a stack; step 29: junk silver keeps its stack inside a box
  if (d.albumId) { delete d.slotId; delete d.otherInSpot; } // E1q: "something else" belongs to that one spot
  delete d._newStack;
  d.albumId = ""; d.boxId = ""; d.boxRow = ""; d.boxSlot = ""; d.boxTray = ""; delete d._boxFor;
  if (normHolder(d.holder) === "Album" && !v.startsWith("a:") && v !== "__new") d.holder = ""; // "Holder: Album" only while it is in an album
  if (v === "__new") d.albumId = "__new";
  else if (v.startsWith("a:")) d.albumId = v.slice(2);
  else if (v.startsWith("b:")) d.boxId = v.slice(2);
  else if (v === "s:__new") d._newStack = true; // typed in the box below
  else if (v.startsWith("s:")) d.stack = v.slice(2);
}
function keptInFields(d) {
  const it = itemOf(d), cur = keptValue(d);
  const opt = (v, label) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(label)}</option>`;
  const albumOpts = it === "coin" ? albumsForCoin(d).map((a) => opt("a:" + a.id, "Album: " + albumTitle(a))).join("") + opt("__new", "+ New album…") : "";
  const byPath = (list) => list.map((x) => [x, boxPathName(x)]).sort((a, b) => a[1].localeCompare(b[1]));
  const sb = byPath(storageBoxes()).map(([x, n]) => opt("b:" + x.id, (x.type === "yearset" ? "Year set: " : "Storage box: ") + n)).join("");
  const db = byPath(displayBoxes()).map(([x, n]) => opt("b:" + x.id, "Display box: " + n)).join("") + pocketAlbums().map((x) => opt("b:" + x.id, "Pocket album: " + x.name)).join("");
  const dl = (typeof dealerBoxes === "function" ? dealerBoxes() : []).filter((x) => sellerOn() || cur === "b:" + x.id).map((x) => opt("b:" + x.id, "Dealer case: " + x.name)).join("");
  const canStack = it === "coin" && isJunk(d) && d.metal === "Silver";
  const names = [...new Set([...stackNames(), String(d.stack || "").trim()].filter(Boolean))];
  const stacks = canStack ? names.map((x) => opt("s:" + x, "Stack: " + x)).join("") + opt("s:__new", "+ New stack…") : "";
  return `<label class="f"><span>Kept in ${typeof wi === "function" ? wi("keptin") : ""}</span><select data-kept data-rerender><option value="">Nothing special</option>${albumOpts}${sb}${db}${dl}${stacks}<option value="b:__add">+ Add storage…</option></select></label>
    ${canStack && cur.startsWith("b:") ? `<label class="f"><span>Also in a stack <span class="muted small">(why you keep it)</span></span><select data-alsostack><option value="">No stack</option>${names.map((x) => `<option value="${esc(x)}" ${String(d.stack || "").trim() === x && !d._newStack ? "selected" : ""}>${esc(x)}</option>`).join("")}<option value="__new" ${d._newStack ? "selected" : ""}>+ New stack…</option></select></label>` : ""}
    ${canStack && d._newStack ? `<label class="f"><span>New stack name</span><input type="text" data-f="stack" value="${esc(d.stack || "")}" placeholder="e.g. Junk silver stack"></label>` : ""}
    ${!allBoxes().length ? `<div class="hint">Want to say which box this is in? Add one on the <b>Storage</b> page first.</div>` : ""}`;
}
// "Tray" dropdown, only for a box with more than one tray.
function trayPick(d, b) {
  const tn = trayCount(b);
  if (tn < 2) return "";
  return `<label class="f"><span>${trayWord(b)} (1–${tn})</span><select data-f="boxTray" data-rerender>${Array.from({ length: tn }, (_, i) => `<option value="${i + 1}" ${+d.boxTray === i + 1 ? "selected" : ""}>${trayWord(b)} ${i + 1}</option>`).join("")}</select></label>`;
}
function boxFields(d) {
  const b = d.boxId && getBox(d.boxId);
  if (!b || !hasSpots(b)) return "";
  if (typeof manyOn === "function" && manyOn(d)) return manySpots(d, b); // several coins: tap their spots
  if (d._boxFor === undefined && !d._isNew && !d.boxRow && !d.boxSlot && d._spotAsk === undefined) d._spotAsk = "loose"; // a saved coin already loose in this box stays loose
  if (d._boxFor === undefined) d._boxFor = d.boxId; else if (d._boxFor !== d.boxId) { d._boxFor = d.boxId; d.boxRow = ""; d.boxSlot = ""; d.boxTray = ""; delete d._spotAsk; } // a different box starts with a fresh spot
  const tn = trayCount(b);
  if (tn > 1 && !(+d.boxTray >= 1 && +d.boxTray <= tn)) d.boxTray = "1";
  const hasSpot = d.boxRow || d.boxSlot;
  if (!hasSpot && d._spotAsk !== "yes" && d._spotAsk !== "no") { // ask first: his coins sit in a real order, so he may want to pick the spot
    return `<div class="card" style="margin:8px 0"><b>Choose the spot yourself?</b>
      <div class="hint">Yes: you type the real row and slot. No: the next empty spot is filled in for you.</div>
      <div class="btn-row"><button class="btn" type="button" data-act="spotAsk" data-v="yes">Yes, I'll choose</button><button class="btn" type="button" data-act="spotAsk" data-v="no">No, fill it in</button></div>
      <button class="btn block" type="button" data-act="spotAsk" data-v="loose" style="margin-top:6px">Loose in the box (no spot)</button></div>`;
  }
  if (!hasSpot && d._spotAsk === "loose") return `<div class="hint">Loose in this box, with no numbered spot. <button class="link-btn" type="button" data-act="spotAsk" data-v="yes">Pick a spot instead</button></div>`;
  if (!hasSpot && d._spotAsk === "no") { const n = nextFreeSpot(b, d.id, d.boxTray); if (n) { d.boxRow = String(n.row); d.boxSlot = String(n.slot); if (tn > 1) d.boxTray = String(n.tray); } } // suggests the next empty spot
  const L2 = trayOf(b, d.boxTray);
  return `${trayPick(d, b)}<div class="grid2"><label class="f"><span>${lineWord(b)} (1–${L2.rows})</span><input type="number" inputmode="numeric" min="1" max="${L2.rows}" data-f="boxRow" value="${esc(d.boxRow || "")}"></label>
    <label class="f"><span>${slotWord(b)} (1–${L2.perRow})</span><input type="number" inputmode="numeric" min="1" max="${L2.perRow}" data-f="boxSlot" value="${esc(d.boxSlot || "")}"></label></div>
    <div class="hint">${d._spotAsk === "yes" && !hasSpot ? "Type the row and slot where this really sits." : "Change the spot if this goes elsewhere."}</div>`;
}
// Called when an item is saved: tidies the box fields, and returns a message if the spot can't be used.
function boxCheck(c) {
  const loose = c._spotAsk === "loose" && !c.boxRow && !c.boxSlot;
  delete c._boxFor; delete c._spotAsk;
  const b = c.boxId && getBox(c.boxId);
  if (!b) { delete c.boxId; delete c.boxRow; delete c.boxSlot; delete c.boxTray; return ""; }
  if (typeof caseOn === "function" && caseOn(b) && isInherited(c) && c.status === "owned") return "Inherited coins can't go in a for-sale dealer case. Turn off \u201cFor sale case\u201d on the case, or pick another place.";
  if (!hasSpots(b) || loose) { delete c.boxRow; delete c.boxSlot; delete c.boxTray; return ""; }
  const tn = trayCount(b), t = tn > 1 ? Math.round(+c.boxTray) || 1 : 1;
  if (t < 1 || t > tn) return "Pick a " + trayWord(b).toLowerCase() + " from 1 to " + tn + ", or choose Nothing special.";
  const L = trayOf(b, t), r = Math.round(+c.boxRow), s = Math.round(+c.boxSlot);
  if (!(r >= 1 && r <= L.rows) || !(s >= 1 && s <= L.perRow)) return "Pick a " + lineWord(b).toLowerCase() + " from 1 to " + L.rows + " and a " + slotWord(b).toLowerCase() + " from 1 to " + L.perRow + (tn > 1 ? " in " + trayWord(b).toLowerCase() + " " + t : "") + ", or choose Nothing special.";
  const other = spotCoin(b.id, r, s, c.id, t);
  if (other) return (tn > 1 ? trayWord(b) + " " + t + ", " + lineWord(b).toLowerCase() : lineWord(b)) + " " + r + ", " + slotWord(b).toLowerCase() + " " + s + " already holds " + labelOf(other) + ". Pick another spot.";
  c.boxRow = String(r); c.boxSlot = String(s);
  if (tn > 1) c.boxTray = String(t); else delete c.boxTray;
  return "";
}

// A coin coming back (Undo, Restore, Move back) whose box spot was filled meanwhile leaves the box. Returns a note for the toast.
function freeSpotOnReturn(c) {
  if (!c.boxId || !hasSpots(getBox(c.boxId)) || !c.boxRow) return "";
  if (!spotExists(getBox(c.boxId), trayNo(c), c.boxRow, c.boxSlot)) { const where = boxText(c); delete c.boxRow; delete c.boxSlot; delete c.boxTray; return " Its box spot (" + where + ") no longer exists, so it's in the box with no numbered spot."; }
  const other = spotCoin(c.boxId, c.boxRow, c.boxSlot, c.id, trayNo(c));
  if (!other) return "";
  const where = boxText(c);
  delete c.boxId; delete c.boxRow; delete c.boxSlot; delete c.boxTray;
  return " Its box spot (" + where + ") now holds " + labelOf(other) + ", so it's set to Nothing special.";
}

// --- pages ---
const boxStats = (b) => { const n = boxCoins(b).length; return { filled: n, total: hasSpots(b) ? totalSlots(b) : n }; };
// One place for a box's number: coins (or filled/total spots), then albums kept in it as their own number (never added to the coin count).
const boxAlbumCount = (b) => keptAlbums(b).length + keptPockets(b).length;
const boxCountText = (b) => { const st = boxStats(b), na = boxAlbumCount(b); return (hasSpots(b) ? st.filled + "/" + st.total : st.filled + " item" + (st.filled === 1 ? "" : "s")) + (na ? " · " + na + " album" + (na === 1 ? "" : "s") : ""); };
// Storage card: the albums number sits on its own line under the coin count.
const boxCountHtml = (b) => { const na = boxAlbumCount(b), t = boxCountText(b); return na ? esc(t.split(" · ")[0]) + `<span style="display:block;text-align:right;white-space:nowrap">${na} album${na === 1 ? "" : "s"}</span>` : esc(t); };
const boxKindText = (b) => (b.type === "yearset" ? "Year set holder" + (b.setYear ? " · " + b.setYear : "") : b.type === "pocket" ? "Pocket album" : b.type === "dealer" ? "Dealer case" : b.type === "display" ? "Display box" : "Storage box");
const boxLookText = (b) => b.type === "yearset" ? (b.locked ? "Lockable" : "") : (b.type === "pocket" ? "Spine " + (b.color && b.color !== "clear" ? b.color : "black") : b.look === "plastic" ? (b.color === "clear" ? "Clear plastic" : "Plastic · " + b.color) : b.look === "metal" ? "Metal · " + shownColor(b) : b.look === "bag" ? (bagTypeName(b) || "Bag") + (shownColor(b) === "clear" ? "" : " · " + shownColor(b)) : b.look === "tube" ? "Tube" : b.look === "envelope" ? "Envelope" : b.look === "other" ? b.lookName || "Other container" : b.look === "cardboard" ? "Cardboard" : b.look === "wood" ? "Wooden" : "Black") + (b.locked ? " · Lockable" : "");
function boxCard(b) {
  const st = boxStats(b);
  return `<button class="card" style="display:block;width:100%;text-align:left" data-go="box-${esc(b.id)}">
    <div style="display:flex;justify-content:space-between;gap:10px"><b>${esc(b.name)}${lockMark(b)}</b><span class="num" style="text-align:right">${boxCountHtml(b)}</span></div>
    <div class="small muted">${b.type === "yearset" ? "" : hasSpots(b) ? (trayCount(b) > 1 ? trayCount(b) + " trays · " : b.rows + " " + lineWord(b).toLowerCase() + "s of " + b.perRow + " slots · ") : ""}${esc(boxLookText(b))}${b.keptBox && getBox(b.keptBox) ? " · in " + esc(getBox(b.keptBox).name) : ""}${deepNote(b) ? " · " + esc(deepNote(b)) : ""}</div>${hasSpots(b) ? `<div class="bar"><i style="width:${st.total ? (st.filled / st.total) * 100 : 0}%"></i></div>` : ""}</button>`;
}
function viewBoxes() {
  const sellOn = sellerOn(), dl = sellOn && typeof dealerBoxes === "function" ? dealerBoxes() : [];
  const bs = allBoxes().filter((b) => b.type !== "pocket" && (b.type !== "dealer" || sellOn)), sb = storageBoxes(), db = displayBoxes();
  const q = boxFind.q.trim();
  const nq = q.toLowerCase().replace(/[^a-z0-9]/g, "");
  const hits = nq ? ownedCoins().filter((c) => c.boxId && getBox(c.boxId) && labelOf(c).toLowerCase().replace(/[^a-z0-9]/g, "").includes(nq)) : [];
  return `<h1>Storage</h1>
    <div class="small muted" style="margin-bottom:10px">Your storage boxes and display boxes. Boxes with numbered spots give each item a row and slot; the others just list what's inside.</div>
    <button class="btn primary block" data-act="boxNew">+ New box</button>
    ${bs.length ? `<form id="boxFind" style="margin-top:12px"><div class="grid2" style="grid-template-columns:1fr auto"><input type="search" id="boxQ" value="${esc(boxFind.q)}" placeholder="Find a coin, e.g. 1909-S" aria-label="Find a coin in your boxes"><button class="btn" type="submit">Find</button></div></form>` : ""}
    ${q ? `<div class="card" style="margin-top:10px"><b>${hits.length} found for "${esc(q)}"</b>${hits.slice(0, 30).map((c) => `<button class="coin-row" data-go="coin-${esc(c.id)}"><span class="coin-main"><span class="coin-label">${esc(labelOf(c))}</span><span class="coin-sub">${esc(boxText(c))}</span></span></button>`).join("") || `<div class="small muted">Nothing in your boxes matches. Only items placed in a box are searched.</div>`}</div>` : ""}
    <div style="margin-top:12px">${bs.length ? (sb.length ? `<h2 style="margin:6px 0">Storage boxes</h2>${sb.map(boxCard).join("")}` : "") + (db.length ? `<h2 style="margin:10px 0 6px">Display boxes</h2>${db.map(boxCard).join("")}` : "") + (dl.length ? `<h2 style="margin:10px 0 6px">Dealer cases</h2>${dl.map(boxCard).join("")}` : "")
      : `<div class="card empty">No boxes yet. Tap <b>+ New box</b>, name it (like "Black box 1") and choose storage or display.</div>`}</div>`;
}
function viewBox(r) {
  const b = getBox(r.id);
  if (!b) return `<div class="card empty">That box isn't here. <button class="link-btn" data-go="boxes">Back to Storage</button></div>`;
  const st = boxStats(b), inBox = boxCoins(b);
  const tn = trayCount(b), tray = hasSpots(b) ? Math.min(tn, Math.max(1, boxTab[b.id] || 1)) : 1, L = trayOf(b, tray);
  const inTray = inBox.filter((c) => trayNo(c) === tray);
  const here = (row, slot) => spotCoin(b.id, row, slot, undefined, tray);
  const trayTabs = tn > 1 && hasSpots(b) ? `<div class="seg" role="tablist" style="margin:0 0 10px;overflow-x:auto">${Array.from({ length: tn }, (_, i) => `<button type="button" class="${i + 1 === tray ? "on" : ""}" data-act="boxTray" data-id="${esc(b.id)}" data-v="${i + 1}" role="tab" aria-selected="${i + 1 === tray}" style="white-space:nowrap;min-width:64px">${trayWord(b)} ${i + 1}<span class="small"> ${inBox.filter((c) => trayNo(c) === i + 1).length}</span></button>`).join("")}</div>` : "";
  const sel = listState.sel;
  const itemRow = (c) => sel ? selRow(c) : `<button class="coin-row" data-go="coin-${esc(c.id)}"><span class="coin-main"><span class="coin-label">${esc(labelOf(c))}</span><span class="coin-sub">${esc(holderText(c) || "")}</span></span></button>`;
  let body;
  const cell = (row, slot) => { const c = here(row, slot);
    return c ? `<button class="slot full${sel && sel.has(c.id) ? " on" : ""}" ${sel ? `data-act="selToggle" data-id="${esc(c.id)}" aria-pressed="${sel.has(c.id)}"` : `data-go="coin-${esc(c.id)}"`} title="${esc(labelOf(c))}"><span class="sn">${slot}</span>${esc(slotDate(c))}</button>`
      : `<button class="slot" data-act="boxAdd" data-box="${esc(b.id)}" data-row="${row}" data-slot="${slot}" data-tray="${tray}" aria-label="Add a coin to ${lineWord(b).toLowerCase()} ${row}, slot ${slot}"><span class="sn">${slot}</span>+</button>`; };
  if (hasSpots(b) && b.cols) { // columns side by side, like the real box seen from above; scrolls sideways when there are many
    const heads = Array.from({ length: L.rows }, (_, i) => `<div class="col-head">Col ${i + 1}<span class="muted small"> · ${inTray.filter((c) => +c.boxRow === i + 1).length}/${L.perRow}</span></div>`).join("");
    const cells = Array.from({ length: L.perRow }, (_, j) => Array.from({ length: L.rows }, (_, i) => cell(i + 1, j + 1)).join("")).join("");
    const loose = inBox.filter((c) => { if (!spotExists(b, trayNo(c), c.boxRow, c.boxSlot)) return true; const o = spotCoin(b.id, c.boxRow, c.boxSlot, undefined, trayNo(c)); return !o || o.id !== c.id; });
    body = `<div class="slots-scroll"><div class="slots cols" style="grid-template-columns:repeat(${L.rows},minmax(64px,1fr))">${heads}${cells}</div></div>` + (loose.length ? `<h2 style="margin:14px 0 6px">No numbered spot</h2><div class="card">${loose.map(itemRow).join("")}</div>` : "");
  } else if (hasSpots(b)) {
    const rowsHtml = Array.from({ length: L.rows }, (_, i) => {
      const row = i + 1;
      const cells = Array.from({ length: L.perRow }, (_, j) => {
        const slot = j + 1, c = here(row, slot);
        return c ? `<button class="slot full${sel && sel.has(c.id) ? " on" : ""}" ${sel ? `data-act="selToggle" data-id="${esc(c.id)}" aria-pressed="${sel.has(c.id)}"` : `data-go="coin-${esc(c.id)}"`} title="${esc(labelOf(c))}"><span class="sn">${ysName(b, slot) || slot}</span>${esc(slotDate(c))}${b.type === "pocket" && pocketCoinName(c) ? `<span class="pk-name">${esc(pocketCoinName(c))}</span>` : ""}</button>`
          : `<button class="slot" data-act="boxAdd" data-box="${esc(b.id)}" data-row="${row}" data-slot="${slot}" data-tray="${tray}" aria-label="Add a coin to row ${row}, slot ${slot}"><span class="sn">${ysName(b, slot) || slot}</span>+</button>`;
      }).join("");
      return b.type === "yearset" ? `<div class="slots" style="margin-top:10px">${cells}</div>` : `<h2 style="margin:14px 0 6px">Row ${row} <span class="muted small">· ${inTray.filter((c) => +c.boxRow === row).length}/${L.perRow}</span></h2><div class="slots">${cells}</div>`;
    }).join("");
    const loose = inBox.filter((c) => { if (!spotExists(b, trayNo(c), c.boxRow, c.boxSlot)) return true; const o = spotCoin(b.id, c.boxRow, c.boxSlot, undefined, trayNo(c)); return !o || o.id !== c.id; });
    body = rowsHtml + (loose.length ? `<h2 style="margin:14px 0 6px">Loose in this box</h2><div class="card">${loose.map(itemRow).join("")}</div>` : "") + (b.type !== "pocket" && b.type !== "yearset" ? `<button class="btn block" style="margin-top:8px" data-act="boxAddNew" data-box="${esc(b.id)}" data-loose="1">+ Add a loose coin (no spot)</button>` : "");
  } else {
    body = b.type === "dealer" ? `<button class="btn block" style="margin-top:8px" data-act="boxAdd" data-box="${esc(b.id)}">+ Add a coin to this case</button>` : `<div class="card">${inBox.length ? inBox.map(itemRow).join("") : boxAlbumCount(b) ? "" : `<div class="small muted">Nothing here yet. When you add a coin, pick <b>Kept in</b> and choose this box.</div>`}</div>
      <button class="btn block" style="margin-top:8px" data-act="boxAdd" data-box="${esc(b.id)}">+ Add a coin to this box</button>`;
  }
  return `<button class="link-btn" data-go="${b.type === "pocket" ? "albums" : "boxes"}">← ${b.type === "pocket" ? "My Albums" : "Storage"}</button>
    <h1 style="margin-top:10px">${esc(b.name)}${lockMark(b)}</h1>
    ${b.keptBox && getBox(b.keptBox) ? `<div class="small" style="margin:-8px 0 10px">Kept in: <button class="link-btn" data-go="box-${esc(b.keptBox)}">${esc(boxPathName(getBox(b.keptBox)))}</button></div>` : ""}
    <div class="small muted" style="margin:-8px 0 12px">${boxKindText(b)} · ${boxLookText(b) ? esc(boxLookText(b)) + " · " : ""}${hasSpots(b) ? st.filled + " of " + st.total + (b.type === "pocket" ? " pockets" : " slots") + " filled" + (b.type === "yearset" ? "" : " · " + (tn > 1 ? tn + (b.type === "pocket" ? " pages" : " trays") : b.rows + " " + lineWord(b).toLowerCase() + "s of " + b.perRow)) : (boxAlbumCount(b) ? boxAlbumCount(b) + " album" + (boxAlbumCount(b) === 1 ? "" : "s") + " · " + st.filled + " loose coin" + (st.filled === 1 ? "" : "s") : st.filled + " item" + (st.filled === 1 ? "" : "s"))}</div>
    ${b.type === "pocket" && typeof pocketTotalsHtml === "function" ? pocketTotalsHtml(b) : ""}
    ${deepNote(b) ? `<div class="small" style="margin:-6px 0 10px"><b>${esc(deepNote(b))}</b></div>` : ""}
    ${b.type !== "dealer" && b.type !== "pocket" ? boxTotalsHtml(b) : ""}
    ${b.inside ? `<div class="card"><div class="muted small">What's inside</div><div style="white-space:pre-wrap">${esc(b.inside)}</div></div>` : ""}
    ${typeof shelfItemSwitch === "function" ? shelfItemSwitch(b.id) : ""}
    ${typeof pageSelHtml === "function" ? pageSelHtml(inBox) : ""}
    ${b.type === "dealer" && typeof dealerPanel === "function" ? dealerPanel(b) : ""}
    ${pocketKeptHtml(b)}${keptAlbumsHtml(b)}${trayTabs}${tn > 1 && hasSpots(b) ? `<div class="small muted" style="margin:-4px 0 4px">${trayWord(b)} ${tray}: ${L.rows} ${lineWord(b).toLowerCase()}${L.rows === 1 ? "" : "s"} of ${L.perRow} slots</div>` : ""}${body}${typeof selFootHtml === "function" ? selFootHtml() : ""}
    ${b.type !== "dealer" && b.type !== "pocket" && b.type !== "yearset" ? `<div class="btn-row" style="margin-top:10px"><button class="btn" data-act="boxNewInside" data-id="${esc(b.id)}">+ Container inside</button><button class="btn" data-act="boxMoveAll" data-id="${esc(b.id)}">Move everything to…</button></div>` : b.type === "yearset" ? `<div class="btn-row" style="margin-top:10px"><button class="btn" data-act="boxMoveAll" data-id="${esc(b.id)}">Move everything to…</button></div>` : ""}
    <div class="btn-row"><button class="btn" data-act="boxEdit" data-id="${esc(b.id)}">${b.type === "pocket" ? "Edit album" : "Edit box"}</button><button class="btn danger del" data-act="boxDelete" data-id="${esc(b.id)}">${b.type === "pocket" ? "Delete album" : "Delete box"}</button></div>`;
}
// S2-ST8: what a box holds, counted in coins (not lines): albums, loose coins, gold coins, bars, each with ounces, then a box total.
// Business stock is counted apart; Hide values hides the $ (money() does it).
function boxTotalsHtml(b) {
  const al = [...keptAlbums(b), ...keptPockets(b)], pk = keptPockets(b).map((x) => x.id); // pocket albums count as albums
  const inAl = ownedCoins().filter((c) => (c.albumId && al.some((a) => a.id === c.albumId)) || (c.boxId && pk.includes(c.boxId)));
  const all = [...inAl, ...deepCoins(b).filter((c) => !inAl.includes(c))], mine = all.filter((c) => !c.biz), bz = all.filter((c) => c.biz);
  if (!mine.length && !bz.length) return "";
  const n = (list) => sum(list, qtyOf), s = (k, w, list) => n(list) + " " + w + (n(list) === 1 ? "" : k);
  const oz = (list) => ["silver", "gold", "platinum"].map((k) => SPOT_METALS.find((m) => m.key === k)).map((m) => { const v = sum(list.filter((c) => meltKey(c) === m.key), (c) => ozEach(c) * qtyOf(c)); return v ? +v.toFixed(3) + " oz " + m.label.toLowerCase() : ""; }).filter(Boolean).join(" · ");
  const rest = mine.filter((c) => !inAl.includes(c)), bars = rest.filter((c) => itemOf(c) === "bullion"), gold = rest.filter((c) => itemOf(c) !== "bullion" && c.metal === "Gold"), loose = rest.filter((c) => !bars.includes(c) && !gold.includes(c));
  const line = (t, list) => `<div class="small">${t}${oz(list) ? " · " + oz(list) : ""}</div>`;
  const mineAl = inAl.filter((c) => !c.biz);
  const lines = [al.length ? line(al.length + " album" + (al.length === 1 ? "" : "s") + " (" + s("s", "coin", mineAl) + ")", mineAl) : "", loose.length ? line(s("s", "loose coin", loose), loose) : "", gold.length ? line(s("s", "gold coin", gold), gold) : "", bars.length ? line(s("s", "bar or round", bars).replace("bar or rounds", "bars or rounds"), bars) : ""].join("");
  const val = sum(mine, (c) => (bestEach(c) || 0) * qtyOf(c));
  return `<div class="card box-totals" style="margin:0 0 10px">${lines}<div class="small" style="margin-top:4px"><b>Box total ${[oz(mine), money(val, "$0.00")].filter(Boolean).join(" · ")}</b></div>${bz.length ? `<div class="small muted">+ ${n(bz)} Business, counted apart</div>` : ""}</div>`;
}
// "+ Add storage" on a Kept in list sends you here and brings you back: { kind: "coin" | "form" | "move", stash }.
let boxReturn = null;
const stashSheet = () => { const f = $("#sheet form"); return { html: $("#sheet .sheet").innerHTML, vals: f ? [...f.elements].map((e) => (e.type === "checkbox" || e.type === "radio" ? e.checked : e.value)) : [] }; };
function backFromBox(ret, id) {
  if (ret.kind === "coin") { applyKept(draft, "b:" + id); renderCoinForm(); showKeptIn(); return; }
  if (ret.kind === "move") { actions.mvOpen(); const m = $("[data-flt=mv]"); if (m) m.value = "b:" + id; return; }
  openSheet(ret.stash.html); // same page, same fields: put back what was typed, then pick the new box
  const f = $("#sheet form");
  if (f) [...f.elements].forEach((e, i) => { const v = ret.stash.vals[i]; if (v === undefined) return; if (e.type === "checkbox" || e.type === "radio") e.checked = v; else e.value = v; });
  const k = $("#sheet [name=keptBox]"); if (k && id) k.value = id;
}
// Color choices for a look: metal has no Clear.
const boxColorOptions = (look, sel) => BOX_COLORS.filter((x) => look !== "metal" || x[0] !== "clear").map((x) => `<option value="${x[0]}" ${(look === "metal" && sel === "clear" ? "black" : sel) === x[0] ? "selected" : ""}>${x[1]}</option>`).join("");
function boxForm(b, presetKind) {
  const back = boxReturn ? "boxBack" : "closeSheet";
  const cur = b ? b : { type: presetKind || "storage", look: "black", color: "clear", spots: true };
  const kindVal = cur.type === "storage" && BAG_KINDS.includes(cur.look) ? cur.look : cur.type; // a stored bag/tube/other is a storage box with that look; the form shows it as its own Kind
  openSheet(`<div class="sheet-head"><h2>${b ? "Edit box" : "New box"}</h2><button class="x" data-act="${back}" aria-label="Close">✕</button></div>
  <form id="boxForm" data-id="${b ? esc(b.id) : ""}" autocomplete="off">
    <label class="f"><span>Name</span><input type="text" name="name" value="${esc(b ? b.name : "")}" placeholder="e.g. Black box 1" maxlength="40" required></label>
    <div class="grid2"><label class="f"><span>Kind</span><select name="type"><option value="storage" ${kindVal === "storage" ? "selected" : ""}>Storage box</option><option value="display" ${kindVal === "display" ? "selected" : ""}>Display box</option><option value="bag" ${kindVal === "bag" ? "selected" : ""}>Bag</option><option value="tube" ${kindVal === "tube" ? "selected" : ""}>Tube</option><option value="envelope" ${kindVal === "envelope" ? "selected" : ""}>Envelope</option><option value="other" ${kindVal === "other" ? "selected" : ""}>Other container</option><option value="yearset" ${kindVal === "yearset" ? "selected" : ""}>Year set holder</option>${sellerOn() || cur.type === "dealer" ? `<option value="dealer" ${cur.type === "dealer" ? "selected" : ""}>Dealer case (show case)</option>` : ""}</select></label>
    <label class="f" id="lookRow" ${kindVal !== cur.type ? "hidden" : ""}><span>Look</span><select name="look" id="boxLook"><option value="black" ${cur.look === "black" ? "selected" : ""}>Black box</option><option value="cardboard" ${cur.look === "cardboard" ? "selected" : ""}>Cardboard box</option><option value="plastic" ${cur.look === "plastic" ? "selected" : ""}>Plastic container</option><option value="wood" ${cur.look === "wood" ? "selected" : ""}>Wooden box</option><option value="metal" ${cur.look === "metal" ? "selected" : ""}>Metal box</option>${cur.type !== "storage" && BAG_KINDS.includes(cur.look) ? `<option value="${cur.look}" selected>${cur.look === "bag" ? "Bag" : cur.look === "tube" ? "Tube" : cur.look === "envelope" ? "Envelope" : "Other (type a name)"}</option>` : ""}</select></label></div>
    <label class="f" id="lookNameRow" ${cur.look === "other" ? "" : "hidden"}><span>What is it?</span><input type="text" name="lookName" maxlength="30" value="${esc(cur.lookName || "")}" placeholder="e.g. Jewelry box"></label>
    <label class="f" id="setYearRow" ${cur.type === "yearset" ? "" : "hidden"}><span>Year of the set</span><input type="number" inputmode="numeric" name="setYear" min="1793" max="2100" value="${esc(cur.setYear || "")}" placeholder="e.g. 1925"><div class="hint">5 spots: Half, Quarter, Dime, Nickel, Cent. Any coin can go in any spot.</div></label>
    <label class="f" id="bagTypeRow" ${kindVal === "bag" ? "" : "hidden"}><span>Type of bag</span><select name="bagType"><option value="">Pick one (optional)</option>${BAG_TYPES.map(([v, t]) => `<option value="${v}" ${cur.bagType === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="switch" id="lockRow" ${lockShown(kindVal, cur.bagType, cur.locked) ? "" : "hidden"}><span>Lockable<div class="small muted">Has a lock or key. Shows a small lock; nothing else changes.</div></span><input type="checkbox" name="locked" ${cur.locked ? "checked" : ""}></label>
    <label class="switch" id="caseSaleRow" ${cur.type === "dealer" ? "" : "hidden"}><span>For sale case<div class="small muted">On: coins you move in switch to For sale. Turning this off later doesn't change coins already inside.</div></span><input type="checkbox" name="forSale" ${cur.forSale !== false ? "checked" : ""}></label>
    <label class="f"><span>Color <span class="muted small">(plastic, metal or bag)</span></span><select name="color">${boxColorOptions(cur.look, lookHasColor(cur.look) ? shownColor(cur) : "clear")}</select></label>
    <div id="spotSettings" ${cur.type === "yearset" ? "hidden" : ""}><label class="switch"><span>Numbered spots<div class="small muted">Rows and slots, one per coin. Turn off to just list what's inside.</div></span><input type="checkbox" name="spots" id="boxSpots" ${cur.spots !== false ? "checked" : ""}></label>
    <label class="f"><span>Spots run in</span><select name="dir"><option value="rows" ${!cur.cols ? "selected" : ""}>Rows (across)</option><option value="cols" ${cur.cols ? "selected" : ""}>Columns (front to back)</option></select></label>
    <label class="f" id="trayCountRow"><span>How many trays? <span class="muted small">(pullout drawers inside the box)</span></span><input type="number" inputmode="numeric" name="trays" min="1" max="12" value="${trayCount(cur.rows ? cur : { rows: 1, perRow: 1 })}"></label>
    <div class="grid2" id="boxGrid"><label class="f"><span>Rows or columns <span class="muted small">(tray 1)</span></span><input type="number" inputmode="numeric" name="rows" min="1" max="50" value="${b && hasSpots(b) ? b.rows : ""}" placeholder="e.g. 5"></label>
    <label class="f"><span>Slots in each</span><input type="number" inputmode="numeric" name="perRow" min="1" max="100" value="${b && hasSpots(b) ? b.perRow : ""}" placeholder="e.g. 20"></label></div>
    <div id="trayRows">${trayRowsHtml(b ? trayList(b).slice(1) : [], b ? trayList(b)[0] : null)}</div></div>
    ${boxKeptField(b)}
    ${traySwapHtml(b)}
    <label class="f"><span>What's inside <span class="muted small">(optional)</span></span><textarea name="inside" rows="3" maxlength="500" placeholder="e.g. ziplock of Bicentennial quarters, pill bottle of halves">${esc(b ? b.inside || "" : "")}</textarea></label>
    <div class="btn-row"><button type="submit" class="btn primary">${b ? "Save" : "Add box"}</button><button type="button" class="btn" data-act="${back}">Cancel</button></div></form>`, "sheet-75");
}
// Trays 2 and up: each copies the tray above unless you press Change.
function trayRowsHtml(extra, first) {
  let prev = first;
  return extra.map((t, i) => {
    const differs = prev && (t.rows !== prev.rows || t.perRow !== prev.perRow);
    prev = t;
    return `<div class="card tray-row" data-n="${i + 2}" style="margin:6px 0"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>Tray ${i + 2}</b><span class="small muted" data-same ${differs ? "hidden" : ""}>Same as the tray above</span><button type="button" class="btn" data-act="trayChange" ${differs ? "hidden" : ""}>Change</button></div>
      <div class="grid2" data-fields ${differs ? "" : "hidden"}><label class="f"><span>Rows or columns</span><input type="number" inputmode="numeric" data-tr="rows" min="1" max="50" value="${t.rows}"></label><label class="f"><span>Slots in each</span><input type="number" inputmode="numeric" data-tr="perRow" min="1" max="100" value="${t.perRow}"></label></div>
      <input type="hidden" data-tr="changed" value="${differs ? 1 : 0}"></div>`;
  }).join("");
}
// Reads the tray 2+ boxes from the open form. A tray not marked Changed copies the one above it.
function readTrays(form, count, first) {
  const out = [first], rows = [...form.querySelectorAll(".tray-row")];
  for (let i = 0; i < count - 1; i++) {
    const r = rows[i], prev = out[i];
    if (r && r.querySelector("[data-tr=changed]").value === "1") out.push({ rows: Math.round(+r.querySelector("[data-tr=rows]").value), perRow: Math.round(+r.querySelector("[data-tr=perRow]").value) });
    else out.push({ rows: prev.rows, perRow: prev.perRow });
  }
  return out;
}
let boxSaleForm = null;
// New box: say what is wrong right inside the form (a toast fades before it can be read).
function boxWarn(form, msg) {
  toast(msg);
  let e = form.querySelector("#boxWarn");
  if (!e) { e = document.createElement("div"); e.id = "boxWarn"; e.className = "hint"; e.setAttribute("role", "alert"); e.style.cssText = "color:#b3261e;font-weight:600"; const sb = form.querySelector("[type=submit]"); const row = sb && sb.parentNode; if (row && row !== form) row.parentNode.insertBefore(e, row); else form.insertBefore(e, sb && sb.parentNode === form ? sb : null); }
  e.textContent = msg;
  if (e.scrollIntoView) e.scrollIntoView({ block: "nearest" });
}
function saveBoxForm(form) {
  const f = new FormData(form); let id = form.dataset.id;
  const name = String(f.get("name") || "").trim();
  const ys = f.get("type") === "yearset", setYear = Math.round(+f.get("setYear"));
  if (ys && !(setYear >= 1793 && setYear <= new Date().getFullYear() + 1)) { boxWarn(form, "Type the year of the set, like 1925."); return; }
  const noNumbers = !id && !ys && f.get("type") !== "dealer" && f.get("spots") === "on" && ["rows", "perRow"].every((k) => !String(f.get(k) || "").trim());
  const spots = ys || (f.get("spots") === "on" && !noNumbers);
  const rows = ys ? 1 : spots ? Math.round(+f.get("rows")) : 0, perRow = ys ? YS_SLOTS.length : spots ? Math.round(+f.get("perRow")) : 0;
  const isCase = f.get("type") === "dealer";
  let trays = [{ rows, perRow }];
  if (spots && !isCase && !ys) {
    const n = Math.round(+f.get("trays")) || 1;
    if (!(n >= 1 && n <= 12)) { boxWarn(form, "Trays: pick 1 to 12."); return; }
    trays = readTrays(form, n, { rows, perRow });
    if (trays.some((t) => !(t.rows >= 1 && t.rows <= 50) || !(t.perRow >= 1 && t.perRow <= 100))) { boxWarn(form, "Each tray needs 1–50 rows or columns and 1–100 slots in each."); return; }
  }
  if (!name || (spots && (!(rows >= 1 && rows <= 50) || !(perRow >= 1 && perRow <= 100)))) { boxWarn(form, isCase && spots ? "Add a name, and how many rows and spots." : spots ? "Add a name, 1–50 rows or columns and 1–100 slots in each." : "Add a name."); return; }
  const old = id && getBox(id);
  if (old && isCase && f.get("forSale") === "on" && !caseOn(old) && !form._saleOk) { // turning a box into a for-sale case with inherited coins inside: ask first
    const n = boxCoins(old).filter((c) => c.status === "owned" && isInherited(c)).length;
    if (n) {
      boxSaleForm = form;
      openSheetOver(`<div class="sheet-head"><h2>Make this a for-sale case?</h2><button class="x" data-act="boxSaleKeep" aria-label="Close">✕</button></div>
        <p>${n} inherited coin${n === 1 ? "" : "s"} sit${n === 1 ? "s" : ""} in this box. Inherited coins can't go in a for-sale case. Go on only if you really mean to sell ${n === 1 ? "it" : "them"}.</p>
        <div class="btn-row"><button class="btn danger" data-act="boxSaleOk">Yes, for sale</button><button class="btn" data-act="boxSaleKeep">Not for sale</button></div>`);
      return;
    }
  }
  const before = old ? JSON.parse(JSON.stringify(old)) : null;
  let coinsBefore = [];
  if (old && spots) {
    const stuck = boxCoins(old).filter((c) => { const t = trayNo(c), L = trays[t - 1]; return !L || +c.boxRow > L.rows || +c.boxSlot > L.perRow; });
    if (stuck.length) { toast("That box would be too small. " + stuck.length + " item" + (stuck.length > 1 ? "s sit" : " sits") + " outside the new size (" + (trays.length > 1 ? trays.length + " trays" : lineWord(old).toLowerCase() + " " + rows + " / slot " + perRow) + "). Move " + (stuck.length > 1 ? "them" : "it") + " first."); return; }
  }
  if (old && !spots && hasSpots(old)) { // turning numbered spots off: items stay in the box and just lose their row and slot (Undo brings them back)
    coinsBefore = boxCoins(old).map((c) => JSON.parse(JSON.stringify(c)));
    coinsBefore.forEach((c) => { const x = { ...c }; delete x.boxRow; delete x.boxSlot; delete x.boxTray; put("c_" + c.id, x); });
  }
  if (!old) id = uid();
  const look = BAG_KINDS.includes(f.get("type")) ? f.get("type") : BOX_LOOKS.includes(f.get("look")) ? f.get("look") : "black"; // Kind Bag/Tube/Other saves as a storage box with that look (same as before 47a)
  const rec = { ...(old || { kind: "box", id, createdAt: Date.now() }), name, rows, perRow, type: ["display", "dealer", "yearset"].includes(f.get("type")) ? f.get("type") : "storage", look, spots, inside: String(f.get("inside") || "").trim() };
  const col = BOX_COLORS.some((x) => x[0] === f.get("color")) ? f.get("color") : "clear";
  if (look === "plastic") rec.color = col;
  else if (look === "metal") rec.color = col === "clear" ? "black" : col;
  else if (look === "bag" && col !== "clear") rec.color = col; // a clear bag saves no color
  else delete rec.color;
  const ln = String(f.get("lookName") || "").trim(); if (look === "other" && ln) rec.lookName = ln; else delete rec.lookName;
  const bt = look === "bag" && BAG_TYPES.some((x) => x[0] === f.get("bagType")) ? f.get("bagType") : "";
  if (bt) rec.bagType = bt; else delete rec.bagType;
  if (f.get("locked") === "on" && look !== "envelope" && (look !== "bag" || BAG_LOCKS.includes(bt) || (!bt && old && old.locked))) rec.locked = true; else delete rec.locked;
  if (ys) rec.setYear = setYear; else delete rec.setYear;
  if (!rec.inside) delete rec.inside;
  if (trays.length > 1) rec.trays = trays; else delete rec.trays;
  if (rec.type === "dealer") rec.forSale = f.get("forSale") === "on"; else delete rec.forSale;
  if (f.get("dir") === "cols" && !ys) rec.cols = true; else delete rec.cols; // switching only relabels: items keep their numbers
  const kb = String(f.get("keptBox") || "");
  if (kb && boxChain(kb).some((x) => x.id === rec.id)) { toast("A box can't be kept inside itself (or inside a box that sits in it)."); return; }
  applyAlbumKept(rec, f);
  put("b_" + rec.id, rec);
  const ret = !old && boxReturn; boxReturn = null;
  const added = noNumbers ? "Saved without numbered spots. Add them in Edit box." : "Box added.";
  if (ret) { backFromBox(ret, rec.id); toast(added); return; }
  closeSheet();
  toast(old ? "Box saved." : added, old ? { label: "Undo", fn: () => { put("b_" + before.id, before); coinsBefore.forEach((c) => put("c_" + c.id, c)); } } : undefined);
  if (!old) go("box-" + id);
}
function missingWheat() {
  const have = new Set(ownedCoins().filter((c) => c.boxId && getBox(c.boxId) && c.typeId === "lincoln-wheat").map((c) => num(c.year) + "|" + normMint(c.mint)));
  const seen = new Set(), all = [];
  buildSlots("lincoln-wheat", 1909, 1958).forEach((s) => { const k = s.y + "|" + s.m; if (!seen.has(k)) { seen.add(k); all.push(s); } });
  return { total: all.length, missing: all.filter((s) => !have.has(s.y + "|" + s.m)) };
}
Object.assign(actions, {
  boxSaleOk: () => inhLeaveClose(() => { const fm = boxSaleForm; boxSaleForm = null; if (fm) { fm._saleOk = true; saveBoxForm(fm); } }),
  boxSaleKeep: () => inhLeaveClose(() => { const fm = boxSaleForm; boxSaleForm = null; const sw = fm && fm.querySelector("[name=forSale]"); if (sw) sw.checked = false; }),
  boxTray: (el) => { boxTab[el.dataset.id] = +el.dataset.v || 1; render(); },
  trayChange: (el) => { const r = el.closest(".tray-row"); r.querySelector("[data-tr=changed]").value = "1"; r.querySelector("[data-fields]").hidden = false; r.querySelector("[data-same]").hidden = true; el.hidden = true; },
  boxNew: () => { boxReturn = null; boxForm(null); },
  boxBack: () => { const ret = boxReturn; boxReturn = null; if (!ret) return closeSheet(); if (ret.kind === "coin") { renderCoinForm(); showKeptIn(); return; } if (ret.kind === "move") return actions.mvOpen(); backFromBox(ret, ""); },
  boxEdit: (el) => { const b = getBox(el.dataset.id); if (b) (b.type === "pocket" ? pocketForm : boxForm)(b); },
  // R4-39: "+" on an empty slot offers a coin you already have, as well as a new one.
  boxAdd: (el) => {
    const b = getBox(el.dataset.box);
    const have = b ? boxHaveCoins(b) : [];
    if (!have.length) return actions.boxAddNew(el);
    const at = `data-box="${esc(el.dataset.box)}" data-row="${esc(el.dataset.row || "")}" data-slot="${esc(el.dataset.slot || "")}" data-tray="${esc(el.dataset.tray || "")}"`;
    openSheet(`<div class="sheet-head"><h2>${esc(slotWord(b))} ${esc(el.dataset.slot || "")}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <button class="btn primary block" data-act="boxAddNew" ${at}>Add a new coin here</button>
      <label class="f" style="margin-top:14px"><span>Or put a coin I already have here</span><select data-flt="boxHave"><option value="">Pick a coin…</option>${have.map((c) => `<option value="${esc(c.id)}">${esc(labelOf(c))}</option>`).join("")}</select></label>
      <button class="btn block" data-act="boxHave" ${at} style="margin-top:8px">Put it here</button>
      <div class="hint">Only single coins that are not in an album and not already in this box. It leaves where it was kept. One Undo.</div>`);
  },
  boxHave: (el) => {
    const b = getBox(el.dataset.box), sel = document.querySelector('#sheet [data-flt="boxHave"]');
    const c = sel && sel.value ? getCoin(sel.value) : null;
    if (!b) return;
    if (!c) { toast("Pick a coin first."); return; }
    const tray = Math.round(+el.dataset.tray) || 1;
    if (spotCoin(b.id, el.dataset.row, el.dataset.slot, c.id, tray)) { toast("That spot just got taken."); return; }
    const before = { ...c }, next = { ...c };
    applyKept(next, "b:" + b.id, true);
    next.boxRow = String(el.dataset.row); next.boxSlot = String(el.dataset.slot); next.boxTray = trayCount(b) > 1 ? String(tray) : "";
    saveCoin(next); closeSheet(); render();
    toast("Put in " + b.name + (hasSpots(b) ? ", " + lineWord(b).toLowerCase() + " " + el.dataset.row + ", " + slotWord(b).toLowerCase() + " " + el.dataset.slot : "") + ".", { label: "Undo", fn: () => { saveCoin(before); render(); } });
  },
  boxAddNew: (el) => {
    openCoinForm(null);
    Object.assign(draft, { _what: "us", holder: "2x2 cardboard flip", boxId: el.dataset.box, boxRow: el.dataset.row || "", boxSlot: el.dataset.slot || "", boxTray: el.dataset.tray || "" });
    if (el.dataset.loose) draft._spotAsk = "loose";
    const yb = getBox(el.dataset.box);
    if (yb && yb.type === "yearset") { // year set: the set's year filled in, and the coin type when only one fits that year
      draft.holder = "";
      const t = ysTypeFor(yb.setYear, el.dataset.slot);
      if (t) pickType(t);
      if (yb.setYear) draft.year = String(yb.setYear);
    }
    renderCoinForm();
  },
  boxDelete: (el) => {
    const b = getBox(el.dataset.id);
    if (!b) return;
    const n = boxCoins(b).length, pk = b.type === "pocket";
    const up = b.type !== "dealer" && b.type !== "pocket" && b.keptBox && getBox(b.keptBox), upOk = up && ["storage", "display"].includes(up.type) ? up : null; // step 29: what's inside moves up one level
    const kids = allBoxes().filter((x) => x.keptBox === b.id), na = keptAlbums(b).length, npk = kids.filter((x) => x.type === "pocket").length, nb = kids.length - npk, inner = na + kids.length;
    const deepN = inner ? sum(deepCoins(b), qtyOf) - sum(boxCoins(b), qtyOf) : 0; // S2a V2: coins inside the albums and boxes kept here
    const innerWords = inner ? " The " + [na ? na + " album" + (na > 1 ? "s" : "") : "", npk ? npk + " pocket album" + (npk > 1 ? "s" : "") : "", nb ? nb + " box" + (nb > 1 ? "es" : "") : ""].filter(Boolean).join(" and ") + " inside" + (deepN > 0 ? " (" + deepN + " coin" + (deepN > 1 ? "s" : "") + ")" : "") + (inner > 1 ? " stay in your collection; they just lose" : " stays in your collection; it just loses") + " this " + (pk ? "pocket." : "box.") : "";
    if (upOk && (n || inner)) return confirmSheet("Delete " + b.name + "?", "Everything inside moves up into " + upOk.name + " (loose, no numbered spot). No coins are deleted.", "Delete box", () => boxDeleteGo(b, upOk));
    confirmSheet("Delete " + b.name + "?", n ? (b.type === "dealer" ? "Its " + n + " item" + (n > 1 ? "s go" : " goes") + " back where " + (n > 1 ? "they were" : "it was") + " before the case." : "Its " + n + " item" + (n > 1 ? "s stay" : " stays") + " in your collection. They just lose their " + (pk ? "pocket." : "box.")) + innerWords : inner ? innerWords.trim() : pk ? "This album is empty." : "This box is empty.", pk ? "Delete album" : "Delete box", () => {
      boxDeleteGo(b, null);
    });
  },
  boxMissing: () => {
    const m = missingWheat();
    const list = m.missing.map((s) => s.y + "-" + (s.m || "P"));
    openSheet(`<div class="sheet-head"><h2>Lincoln wheat dates missing</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p>${m.total - m.missing.length} of ${m.total} dates are in your boxes. ${list.length ? list.length + " missing:" : "You have them all."}</p>
      ${list.length ? `<p style="line-height:1.7">${list.join(", ")}</p>` : ""}
      <div class="hint">Only coins placed in a box are counted. Varieties like the 1909 VDB don't count as a separate date.</div>`, "sheet-75");
  },
});
document.addEventListener("change", (e) => { // more or fewer trays: keep the ones already filled in, copy the last one into new ones
  if (e.target.name === "trays" && e.target.closest("#boxForm")) {
    const form = e.target.closest("#boxForm"), n = Math.max(1, Math.min(12, Math.round(+e.target.value) || 1));
    e.target.value = n;
    if (form.querySelectorAll(".tray-row").length === n - 1) return; // same count: don't redraw (a redraw on blur would swallow the next tap)
    const first = { rows: Math.round(+form.elements.rows.value) || 1, perRow: Math.round(+form.elements.perRow.value) || 1 };
    const old = [...form.querySelectorAll(".tray-row")].map((r) => ({ changed: r.querySelector("[data-tr=changed]").value === "1", rows: Math.round(+r.querySelector("[data-tr=rows]").value), perRow: Math.round(+r.querySelector("[data-tr=perRow]").value) }));
    const list = []; let prev = first;
    for (let i = 0; i < n - 1; i++) { const o = old[i], t = o && o.changed ? { rows: o.rows, perRow: o.perRow } : { ...prev }; list.push(t); prev = t; }
    $("#trayRows").innerHTML = trayRowsHtml(list, first);
  }
  const lookChange = (e.target.id === "boxLook" || e.target.name === "type") && e.target.closest("#boxForm"); // the Kind can be Bag/Tube/Other, which sets the look too
  if (lookChange) { const lr = $("#lookRow"); if (lr) lr.hidden = BAG_KINDS.includes(e.target.closest("#boxForm").elements.type.value); }
  if (lookChange) { const ln = $("#lookNameRow"); if (ln) ln.hidden = formLook(e.target.closest("#boxForm")) !== "other"; }
  if (lookChange) { // a new cardboard box starts with numbered spots off (a pile needs no rows); an untouched switch follows the look
    const form = e.target.closest("#boxForm"), sp = $("#boxSpots");
    if (sp && !form.dataset.id && !form.dataset.spotsTouched) { sp.checked = !["cardboard", "bag", "tube", "envelope", "other"].includes(formLook(form)); ["trayCountRow", "trayRows"].forEach((id) => { const x = $("#" + id); if (x) x.hidden = !sp.checked; }); }
  }
  if (lookChange && e.target.name === "type") { const form = e.target.closest("#boxForm"); if (NO_LOCK.includes(e.target.value)) form.elements.locked.checked = false; const lk = $("#lockRow"); if (lk) lk.hidden = !lockShown(e.target.value, form.elements.bagType.value, false); const bt = $("#bagTypeRow"); if (bt) bt.hidden = e.target.value !== "bag"; }
  if (e.target.name === "bagType" && e.target.closest("#boxForm")) { const form = e.target.closest("#boxForm"), lk = $("#lockRow"), show = lockShown("bag", e.target.value, false); if (lk) lk.hidden = !show; if (!show) form.elements.locked.checked = false; }
  if (e.target.name === "color" && e.target.closest("#boxForm")) e.target.closest("#boxForm").dataset.colorPicked = "1";
  if (lookChange) { // the color list follows the look: metal has no Clear and starts black; a new bag or plastic starts clear
    const form = e.target.closest("#boxForm"), c = form.elements.color, lk = formLook(form);
    const keep = form.dataset.id || form.dataset.colorPicked ? c.value : lk === "metal" ? "black" : "clear";
    c.innerHTML = boxColorOptions(lk, keep);
  }
  if (e.target.id === "boxSpots" && e.target.closest("#boxForm")) { e.target.closest("#boxForm").dataset.spotsTouched = "1"; const off = !e.target.checked; ["trayCountRow", "trayRows"].forEach((id) => { const x = $("#" + id); if (x) x.hidden = off; }); }
  if (e.target.name === "type" && e.target.closest("#boxForm")) {
    const r = $("#caseSaleRow"); if (r) r.hidden = e.target.value !== "dealer";
    const yr = $("#setYearRow"), ss = $("#spotSettings"); if (yr) yr.hidden = e.target.value !== "yearset"; if (ss) ss.hidden = e.target.value === "yearset";
    const form = e.target.closest("#boxForm"); // a new dealer case starts as 2 rows of 6 (only fills boxes still empty)
    if (e.target.value === "dealer" && !form.dataset.id && !form.elements.rows.value && !form.elements.perRow.value) { form.elements.rows.value = 2; form.elements.perRow.value = 6; }
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "boxForm") saveBoxForm(e.target);
  else if (e.target.id === "boxFind") { boxFind.q = ($("#boxQ") || {}).value || ""; render(); }
});

// --- Albums kept in a box (Step 9.6b): an album record may have keptBox (a box id) and keptPlace (free text). The album still shows on the Home shelf. ---
const keptAlbums = (b) => albums().filter((a) => a.keptBox === b.id);
const keptPockets = (b) => pocketAlbums().filter((x) => x.keptBox === b.id); // pocket albums (Step 9.7d) kept in this box
function keptAlbumsHtml(b) {
  const list = keptAlbums(b), pk = keptPockets(b), bx = keptBoxes(b);
  if (!list.length && !pk.length) return keptBoxesHtml(bx);
  return `<div class="card" style="margin:0 0 10px"><div class="muted small">Albums kept in this box</div>${list.map((a) => `<button class="coin-row" data-go="album-${esc(a.id)}"><span class="coin-main"><span class="coin-label">${esc(albumTitle(a))}</span>${a.keptPlace ? `<span class="coin-sub">${esc(a.keptPlace)}</span>` : ""}</span></button>`).join("")}${pk.map((x) => `<button class="coin-row" data-go="box-${esc(x.id)}"><span class="coin-main"><span class="coin-label">${esc(x.name)}</span><span class="coin-sub">Pocket album${x.keptPlace ? " · " + esc(x.keptPlace) : ""}</span></span></button>`).join("")}</div>${keptBoxesHtml(bx)}`;
}
// Where a coin is, as plain parts: Album, then the box the album sits in, then its shelf spot (parts never filled in are left out). Display only.
function wherePartsOf(c) {
  const a = c.albumId && getAlbum(c.albumId), parts = [];
  if (a) parts.push(albumTitle(a), ...keptParts(a));
  else if (c.boxId && getBox(c.boxId)) parts.push(boxText(c), ...keptParts(getBox(c.boxId)));
  return parts;
}
const whereText2 = (c) => wherePartsOf(c).join(" \u203A ");
// "Kept in" text for an album page, or "".
function albumKeptText(a) {
  return keptParts(a).join(" · ");
}
// The "Kept in" field on New album / Edit album.
function albumKeptField(a) {
  const opts = [...storageBoxes(), ...displayBoxes()].map((b) => `<option value="${esc(b.id)}" ${a && a.keptBox === b.id ? "selected" : ""}>${esc(b.name)}</option>`).join("");
  return `<label class="f"><span>Kept in ${typeof wi === "function" ? wi("keptin") : ""}</span><select name="keptBox"><option value="">Not in a box</option>${opts}<option value="__add">+ Add storage…</option></select></label>
    <label class="f"><span>Or type a place <span class="muted small">(optional)</span></span><input type="text" name="keptPlace" maxlength="60" value="${esc(a ? a.keptPlace || "" : "")}" placeholder="e.g. safe, top shelf"></label>`;
}
// Copies the Kept in fields from a form onto an album record (before it is saved).
function applyAlbumKept(a, fd) {
  const id = String(fd.get("keptBox") || ""), place = String(fd.get("keptPlace") || "").trim();
  if (id && getBox(id)) a.keptBox = id; else delete a.keptBox;
  if (place) a.keptPlace = place; else delete a.keptPlace;
  return a;
}

// Delete a box. With `up` (the box it sits in), coins, albums and boxes inside move up into that box (coins loose); otherwise they just leave the box.
function boxDeleteGo(b, up) {
  const pk = b.type === "pocket";
  const coins = boxCoins(b).map((c) => JSON.parse(JSON.stringify(c)));
  const box = JSON.parse(JSON.stringify(b));
  coins.forEach((c) => { const x = JSON.parse(JSON.stringify(c)); if (b.type === "dealer" && x.caseFrom && typeof caseRestore === "function") caseRestore(x); /* back to its old place and status */ else { delete x.boxId; delete x.boxRow; delete x.boxSlot; delete x.boxTray; if (up) x.boxId = up.id; } put("c_" + c.id, x); });
  const albs = keptAlbums(b).map((a) => JSON.parse(JSON.stringify(a))); // albums kept in it just lose the box (or move up); they stay on the shelf
  albs.forEach((a) => { const x = { ...a }; if (up) x.keptBox = up.id; else delete x.keptBox; put("a_" + a.id, x); });
  const pks = allBoxes().filter((x) => x.keptBox === b.id).map((x) => JSON.parse(JSON.stringify(x)));
  pks.forEach((x) => { const y = { ...x }; if (up) y.keptBox = up.id; else delete y.keptBox; put("b_" + x.id, y); });
  remove("b_" + b.id);
  go(pk ? "albums" : up ? "box-" + up.id : "boxes"); // pocket albums live on My Albums, not Storage
  toast(pk ? "Album deleted." : "Box deleted.", { label: "Undo", fn: () => { put("b_" + box.id, box); coins.forEach((c) => put("c_" + c.id, c)); albs.forEach((a) => put("a_" + a.id, a)); pks.forEach((x) => put("b_" + x.id, x)); toast("Restored."); } });
}

// --- Idea 34: a box can be kept in another box (album in a cardboard box in the safe). Any box record may have
// keptBox (another box's id) and keptPlace (free text), the same two fields albums and pocket albums already use.
// New optional fields only: old boxes simply have neither, so nothing is converted. Display follows the chain; a loop can't be saved. ---
// The box with this id, then the box it sits in, and so on (stops on a loop or a missing box).
function boxChain(id) {
  const out = [], seen = new Set();
  let b = id && getBox(id);
  while (b && !seen.has(b.id)) { seen.add(b.id); out.push(b); b = b.keptBox && getBox(b.keptBox); }
  return out;
}
// Where an album or box is kept, as plain parts: its box, its own typed place, then where that box is kept, and so on.
function keptParts(rec, seen) {
  seen = seen || new Set([rec.id]);
  const b = rec.keptBox && !seen.has(rec.keptBox) && getBox(rec.keptBox), place = String(rec.keptPlace || "").trim(), out = [];
  if (b) { seen.add(b.id); out.push(b.name); }
  if (place) out.push(place);
  if (b) out.push(...keptParts(b, seen));
  return out;
}
const keptBoxes = (b) => allBoxes().filter((x) => x.keptBox === b.id && x.type !== "pocket"); // boxes (not pocket albums) kept in this box
const keptBoxesHtml = (list) => (list.length ? `<div class="card" style="margin:0 0 10px"><div class="muted small">Boxes kept in this box</div>${list.map((x) => `<button class="coin-row" data-go="box-${esc(x.id)}"><span class="coin-main"><span class="coin-label">${esc(x.name)}</span><span class="coin-sub">${esc(x.type === "storage" ? boxLookText(x) : boxKindText(x))}${deepNote(x) || boxCoins(x).length ? " · " + sum(deepCoins(x), qtyOf) + " coin" + (sum(deepCoins(x), qtyOf) === 1 ? "" : "s") : ""}${x.keptPlace ? " · " + esc(x.keptPlace) : ""}</span></span></button>`).join("")}</div>` : "");
// The "Kept in" field on New box / Edit box: any storage or display box except itself and boxes that sit inside it.
function boxKeptField(b) {
  const ok = [...storageBoxes(), ...displayBoxes()].filter((x) => x.type !== "yearset").filter((x) => !b || !boxChain(x.id).some((y) => y.id === b.id));
  const opts = ok.map((x) => `<option value="${esc(x.id)}" ${b && b.keptBox === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("");
  return `<label class="f"><span>Kept in ${typeof wi === "function" ? wi("keptin") : ""}</span><select name="keptBox"><option value="">Not in another box</option>${opts}</select></label>
    <label class="f"><span>Or type a place <span class="muted small">(optional)</span></span><input type="text" name="keptPlace" maxlength="60" value="${esc(b ? b.keptPlace || "" : "")}" placeholder="e.g. safe, closet shelf"></label>`;
}

// --- Idea 35: swap two trays (tucked inside Edit box; only on a box with 2+ trays). The two trays' layouts trade places
// and every coin placed in them moves with its tray (same row and slot). Coins away in a dealer case keep the right way back. One Undo. ---
function traySwapHtml(b) {
  if (!b || !hasSpots(b) || b.type === "dealer" || b.type === "pocket" || trayCount(b) < 2) return "";
  const opts = (sel) => Array.from({ length: trayCount(b) }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>Tray ${i + 1}</option>`).join("");
  return `<details class="card" style="margin:6px 0"><summary><b>Swap two trays</b> <span class="small muted">(rearranged the drawers?)</span></summary>
    <div class="small muted" style="margin:6px 0">The two trays trade places: their sizes and the coins in them move together. Coins keep their row and slot.</div>
    <div class="grid2"><label class="f"><span>Swap</span><select id="swapA">${opts(1)}</select></label><label class="f"><span>with</span><select id="swapB">${opts(2)}</select></label></div>
    <button type="button" class="btn" data-act="traySwap" data-id="${esc(b.id)}">Swap trays</button></details>`;
}
function swapTrays(b, x, y) {
  const n = trayCount(b);
  if (!b || !b.trays || !(x >= 1 && x <= n && y >= 1 && y <= n) || x === y) return null;
  const other = (t) => (t === x ? y : t === y ? x : t);
  const fromTray = (f) => Math.max(1, Math.round(+f.boxTray) || 1);
  const coins = allCoins().filter((c) => (c.boxId === b.id && c.boxRow && [x, y].includes(trayNo(c))) || (c.caseFrom && c.caseFrom.boxId === b.id && c.caseFrom.boxRow && [x, y].includes(fromTray(c.caseFrom))));
  const before = { box: JSON.parse(JSON.stringify(b)), coins: coins.map((c) => JSON.parse(JSON.stringify(c))) };
  const t = b.trays.map((z) => ({ ...z }));
  [t[x - 1], t[y - 1]] = [t[y - 1], t[x - 1]];
  put("b_" + b.id, { ...b, trays: t, rows: t[0].rows, perRow: t[0].perRow });
  coins.forEach((c) => {
    const z = JSON.parse(JSON.stringify(c));
    if (z.boxId === b.id && z.boxRow) z.boxTray = String(other(trayNo(z)));
    if (z.caseFrom && z.caseFrom.boxId === b.id && z.caseFrom.boxRow) z.caseFrom.boxTray = String(other(fromTray(z.caseFrom)));
    put("c_" + z.id, z);
  });
  return before;
}
Object.assign(actions, {
  traySwap: (el) => {
    const b = getBox(el.dataset.id), x = +($("#swapA") || {}).value, y = +($("#swapB") || {}).value;
    if (x === y) { toast("Pick two different trays."); return; }
    const before = b && swapTrays(b, x, y);
    if (!before) return;
    boxTab[b.id] = y;
    closeSheet(); render();
    toast("Trays " + x + " and " + y + " swapped.", { label: "Undo", fn: () => { put("b_" + before.box.id, before.box); before.coins.forEach((c) => put("c_" + c.id, c)); render(); toast("Swap undone."); } });
  },
});

// --- Step 29 (idea 147): "+ Container inside", "Move everything to…", and "Also in a stack" for junk silver kept in a box. ---
// Boxes that may receive a box's contents: storage, display and year set holders, not itself or anything inside it.
const moveTargets = (b) => allBoxes().filter((x) => ["storage", "display", "yearset"].includes(x.type) && x.id !== b.id && !boxChain(x.id).some((y) => y.id === b.id));
// Moves everything in `from` into `to`. fill: coins take the next empty numbered spots in order (the rest go loose). Returns the old records for Undo.
function moveAllInto(from, to, fill) {
  const coins = boxCoins(from).map((c) => JSON.parse(JSON.stringify(c)));
  const albs = keptAlbums(from).map((a) => JSON.parse(JSON.stringify(a))), pks = allBoxes().filter((x) => x.keptBox === from.id).map((x) => JSON.parse(JSON.stringify(x)));
  const order = coins.slice().sort((x, y) => trayNo(x) - trayNo(y) || (+x.boxRow || 99999) - (+y.boxRow || 99999) || (+x.boxSlot || 99999) - (+y.boxSlot || 99999));
  let loose = 0;
  order.forEach((c) => {
    const x = JSON.parse(JSON.stringify(c));
    delete x.boxRow; delete x.boxSlot; delete x.boxTray; x.boxId = to.id;
    const n = fill && hasSpots(to) ? nextFreeSpot(to, x.id) : null;
    if (n) { x.boxRow = String(n.row); x.boxSlot = String(n.slot); if (trayCount(to) > 1) x.boxTray = String(n.tray); } else if (hasSpots(to)) loose++;
    put("c_" + x.id, x);
  });
  albs.forEach((a) => put("a_" + a.id, { ...a, keptBox: to.id }));
  pks.forEach((x) => put("b_" + x.id, { ...x, keptBox: to.id }));
  return { coins, albs, pks, loose };
}
Object.assign(actions, {
  boxNewInside: (el) => {
    boxReturn = null; boxForm(null);
    const k = $("#sheet [name=keptBox]"); if (k) k.value = el.dataset.id;
  },
  boxMoveAll: (el) => {
    const b = getBox(el.dataset.id);
    if (!b) return;
    const ts = moveTargets(b);
    const n = boxCoins(b).length + keptAlbums(b).length + allBoxes().filter((x) => x.keptBox === b.id).length;
    if (!n) { toast("This box is empty."); return; }
    if (!ts.length) { toast("Make the other box first (Storage › + New box)."); return; }
    openSheet(`<div class="sheet-head"><h2>Move everything to…</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p class="small muted">Everything in ${esc(b.name)} (${n} item${n === 1 ? "" : "s"}) moves into the box you pick. ${esc(b.name)} stays, empty. One Undo.</p>
      <label class="f"><span>Move into</span><select id="mvAllTo">${ts.map((x) => `<option value="${esc(x.id)}">${esc(boxPathName(x))}${hasSpots(x) ? " (numbered spots)" : ""}</option>`).join("")}</select></label>
      <label class="f"><span>If it has numbered spots</span><select id="mvAllFill"><option value="fill">Fill the empty spots in order</option><option value="loose">Put coins in loose (no spot)</option></select></label>
      <button class="btn primary block" data-act="boxMoveAllGo" data-id="${esc(b.id)}">Move everything</button>`);
  },
  boxMoveAllGo: (el) => {
    const b = getBox(el.dataset.id), to = getBox(($("#mvAllTo") || {}).value || "");
    if (!b || !to || !moveTargets(b).some((x) => x.id === to.id)) return;
    const before = moveAllInto(b, to, ($("#mvAllFill") || {}).value !== "loose");
    closeSheet(); go("box-" + to.id);
    toast("Moved into " + to.name + "." + (before.loose ? " " + before.loose + " went in loose (no empty spot)." : ""), { label: "Undo", fn: () => { before.coins.forEach((c) => put("c_" + c.id, c)); before.albs.forEach((a) => put("a_" + a.id, a)); before.pks.forEach((x) => put("b_" + x.id, x)); render(); toast("Move undone."); } });
  },
});
document.addEventListener("change", (e) => { // "Also in a stack" (junk silver kept in a box keeps its stack)
  if (!e.target.matches || !e.target.matches("[data-alsostack]") || !draft) return;
  const v = e.target.value;
  carryOff(draft, "stack"); if (v === "__new") { draft._newStack = true; draft.stack = ""; } else { delete draft._newStack; draft.stack = v; }
  renderCoinForm();
});
