// Saving a coin, photos, where a coin was sold (split from app.js; plain script, shares the page's global names)
// R13-17: is this slab (same service and cert number) already on another coin you own?
const certKey = (c) => (c.gradeMode === "cert" && String(c.cert || "").trim() ? (c.service === "Other" ? c.customService : c.service) + "|" + String(c.cert).replace(/[^0-9a-z]/gi, "").toLowerCase() : "");
function certAsk(d) {
  const key = certKey(d);
  if (!key || d._certOk === key) return false;
  const prev = !d._isNew && getCoin(d.id);
  if (prev && certKey(prev) === key) return false; // already saved this way
  const twin = allCoins().find((o) => o.id !== d.id && o.id !== d._replaces && o.status === "owned" && certKey(o) === key);
  if (!twin) return false;
  openSheetOver(`<div class="sheet-head"><h2>Cert already used</h2><button class="x" data-act="wordBack" aria-label="Close">✕</button></div>
    <p>This cert is already on <b>${esc(labelOf(twin))}</b>, ${esc(gradeText(twin))}.</p>
    <div class="btn-row"><button class="btn" data-act="certOpen" data-id="${esc(twin.id)}">Open that coin</button><button class="btn primary" data-act="certSave">Save anyway</button></div>`);
  return true;
}
// Lab: a hand-typed coin with no metal weight and no value of its own would count $0 everywhere. Ask once, at save.
const zeroCoin = (c) => itemOf(c) === "coin" && !TYPE_BY_ID[c.typeId] && num(c.value) == null && !ozEach(c) && (c.status || "owned") === "owned";
function zeroAsk(d) {
  if (d._zeroOk || !zeroCoin(d)) return false;
  const prev = !d._isNew && getCoin(d.id);
  if (prev && zeroCoin(prev)) return false; // already saved this way: don't ask again on every edit
  openSheetOver(`<div class="sheet-head"><h2>Counts at $0</h2><button class="x" data-act="wordBack" aria-label="Close">✕</button></div>
    <p>No metal details, so this counts at $0.</p>
    <div class="btn-row"><button class="btn" data-act="zeroAdd">Add details</button><button class="btn primary" data-act="zeroSave">Save anyway</button></div>`);
  return true;
}
async function saveDraft() {
  const d = draft;
  if (!d || photoHeld.has(d)) return; // already waiting for photos
  if ((photoJobs.get(d) || {}).n) { await photoWait(d, $("#coinSave")); if (draft !== d) return; }
  bicentSync(d); // R13-9: a proof grade picked last still takes back the filled-in "Silver Clad"
  if (typeof staleRestored === "function") { const why = await staleRestored(d); if (why) { toast(why); return; } if (draft !== d) return; }
  const firstEver = !!d._isNew && !allCoins().some((x) => x.status !== "deleted"); // for the + button pointer
  if (typeof inhLeaveAsk === "function" && inhLeaveAsk(d)) return;
  if (typeof inhSoldAsk === "function" && inhSoldAsk(d)) return; // Edit: a sold coin made Inherited, ask first // Edit: Source moved away from Inherited, ask first
  if (zeroAsk(d)) return;
  if (certAsk(d)) return; // R13-17: the same slab twice would double the totals
  carrySettle(d); // A1: e.g. Keeping for typed last still drops a carried Paid with and Business
  if (typeof holderFits === "function") holderFits(d); // step 30: no carried-over holder that can't hold this item
  const c = { ...d };
  delete c._certOk; delete c._zeroOk; delete c._isNew; delete c._kv; delete c._bicAuto; delete c._forPurchase; delete c._copiedFrom; delete c._newAlbum; delete c._fillBlobs; delete c._fromWant; delete c._stay; delete c._short; delete c._what; delete c._open; delete c._sourceKind; delete c._srcMore; delete c._acqAuto; delete c._payAuto; delete c._paidAuto; delete c._replaces; delete c._proof; delete c._autoMint; delete c._worn; delete c._none; delete c._preProof; delete c._acqCut; // working copies aren't saved
  delete c._many; delete c._payMode; delete c._lotMode; delete c._spots; delete c._spotsFor; delete c._grams; delete c._purity; delete c._newStack; delete c._lastHolder; delete c._carry; delete c._circ; delete c._srcOk; delete c._status; delete c._goneReason; delete c._goneDate;
  c.holder = normHolder(formHolder(d));
  if (typeof lotOn === "function" && lotOn(d) && num(c.paid) != null) c.paid = String(Math.round(num(c.paid) / (num(d.qty) || 1) * 10000) / 10000); // whole-lot price saved as price each
  const many = typeof manyOn === "function" && manyOn(d);
  if (many) { const m = manyPrep(c, d); if (m) { toast(m); return; } } // several coins: every chosen spot must be free
  if (typeof boxCheck === "function") { const m = boxCheck(c); if (m) { toast(m); return; } }
  if (c.gradeMode !== "cert") { c.cac = ""; c.catNo = ""; }
  // Step 24: new optional boxes are only saved when used (old coins stay exactly as they were).
  if (c.gradeMode !== "cert" || !c.grade || c.grade === "Other" || !c.plus) delete c.plus;
  c.described = String(c.described || "").trim(); if (!c.described || c.described === "__own" || itemOf(c) !== "coin") delete c.described;
  c.keepFor = keepForOf(c); if (!c.keepFor) delete c.keepFor;
  // Status: Sold (and deleted) are only changed from the coin's page.
  if (c.status === "owned" || c.status === "gone") {
    const k = d._status || "owned";
    if (k === "forsale" && isInherited(c)) { toast("Inherited coins can't be set to For sale."); return; }
    if (k === "forsale" && isKeptFor(c)) { toast("Coins you're keeping for someone can't be For sale. Clear Keeping for first."); return; }
    if (k === "gone") { c.status = "gone"; c.stage = ""; c.gone = { reason: d._goneReason || "", date: d._goneDate || "" }; }
    else { c.status = "owned"; c.stage = k === "owned" ? "" : k; delete c.gone; }
  }
  c.upgrade = !!c.upgrade;
  tidyValueFields(c); // valuesrc.js: no Value (unless Melt), or a word we don't know: nothing saved; compare values tidied
  if (!c.fav) delete c.fav;
  // Step 47: optional marks; an unset one isn't stored (older coins without them mean the same thing)
  if (!c.cuColor || !hasCopperColor(c)) delete c.cuColor;
  if (!c.cameo || !isProofGrade(c.grade)) delete c.cameo;
  if (!c.ogp || c.gradeMode === "cert" || itemOf(c) !== "coin") delete c.ogp;
  if (!c.toned || itemOf(c) !== "coin") delete c.toned;
  if (!c.noNag) delete c.noNag;
  if (typeof bizNormalize === "function") bizNormalize(c);
  if (c.stage === "forsale") c.ask = num(c.ask) == null ? "" : String(Math.max(0, num(c.ask))); // asking price only matters while for sale
  c.mintErrors = listOf(c.mintErrors); c.problems = listOf(c.problems);
  c.trackNo = String(c.trackNo || "").replace(/\s+/g, "");
  ["seller", "knownVar", "receiptNo", "catNo", "trackCarrier"].forEach((k) => { c[k] = String(c[k] || "").trim(); });
  BUY_EXTRAS.forEach((k) => { c[k] = num(c[k]) == null ? "" : String(Math.max(0, num(c[k]))); });
  const idBad = typeof checkTypedId === "function" ? checkTypedId(c) : ""; // a flip label typed on the form
  if (idBad) { toast(idBad); return; }
  const prev = !d._isNew && getCoin(c.id);
  const free = prev && typeEditable(prev) ? TYPE_FREE : []; // only a hand-typed type can be fixed
  let typeFixed = false;
  if (prev) TYPE_FIELDS.forEach((k) => { if (!free.includes(k)) c[k] = prev[k]; }); // a saved catalog coin's type never changes, whatever the form says
  if (free.length) {
    c.typeName = String(c.typeName || "").trim(); c.denom = String(c.denom || "").trim();
    if (prev.typeName && !c.typeName) { toast("Type a name for this coin."); return; }
    if (c.typeName !== prev.typeName && c.family === prev.typeName) c.family = ""; // a kind that was just the old name follows the new name
    typeFixed = TYPE_FREE.some((k) => String(c[k] || "").trim() !== String(prev[k] || "").trim()) && !(c.family === "" && prev.family === prev.typeName && c.typeName === prev.typeName); // step 58: he really changed the typed type
  }
  const al0 = c.albumId && c.albumId !== "__new" && getAlbum(c.albumId);
  if (al0 && albumTypes(al0).length && !albumHasType(al0, c.typeId) && !(prev && prev.albumId === c.albumId) && !anyTypeSpot(c)) { toast("That album is for a different coin type."); return; }
  c.year = num(c.year) ?? "";
  c.qty = Math.max(1, num(c.qty) || 1);
  delete c._ozEdited; delete c._countEdited;
  const it = itemOf(c);
  if (it === "coin") { delete c.item; delete c.setKind; delete c.rollCount; delete c.rollCond; delete c.bankWrap; }
  if (it !== "coin" || !CASE_HOLDERS.includes(c.holder)) delete c.caseName; else if (c.caseName) c.caseName = c.caseName.trim();
  if (it !== "bullion") { delete c.bShape; delete c.bMaker; delete c.bSerial; delete c.bWeight; delete c.bPurity; delete c.bUnit; }
  if (it !== "bullion" || c.bShape !== "Junk") { delete c.jKind; delete c.jFace; }
  if (it !== "bullion" || c.bShape !== "Note") { delete c.nDenom; delete c.nState; }
  if (c.grade || it !== "coin") delete c.noGrade; // "can't grade" only means something while there is no grade
  if (!c.noCost || costOf(c) != null || isInherited(c)) delete c.noCost; // step 49d: "don't ask the cost" only means something while there is no cost
  delete c._bAmt;
  if (it === "bullion") {
    if (c.bShape === "Note") {
      if (!GOLD_NOTE_DENOMS.includes(String(c.nDenom || ""))) { toast("Pick the number printed on the note."); return; }
      const y = String(c.year || "").trim();
      if (y && !(/^\d{4}$/.test(y) && +y >= 2000 && +y <= new Date().getFullYear() + 1)) { toast("Check the year printed on the note."); return; }
      Object.assign(c, { nDenom: String(c.nDenom), nState: String(c.nState || "").trim(), bWeight: String(noteOz(c)), bPurity: GOLD_NOTE_PURITY, bUnit: "oz", bMaker: "" });
    }
    if (c.bShape === "Junk") { c.jKind = junkKindOf(c)[0]; c.bWeight = junkOz(c) ? String(junkOz(c)) : ""; c.bPurity = "1"; c.bUnit = "oz"; if (!(num(c.jFace) > 0)) { toast("Enter the face value, like 20 for $20."); return; } }
    const w = num(c.bWeight), p = num(c.bPurity);
    if (!w || w <= 0) { toast("Enter the weight."); return; }
    if (!p || p <= 0 || p > 1) { toast("Purity is a number up to 1, like 0.999."); return; }
    if (c.bShape === "Shape") c.bShape = "Other";
    if (!BULLION_SHAPES.includes(c.bShape)) c.bShape = "Bar";
    c.bWeight = String(w); c.bUnit = barUnit(c); c.bPurity = String(p); c.bMaker = String(c.bMaker || "").trim(); c.bSerial = String(c.bSerial || "").trim();
    const noteYear = c.bShape === "Note" || c.bShape === "Coin" ? String(c.year || "").trim() : "";
    if (c.bShape === "Coin" && noteYear && !(/^\d{4}$/.test(noteYear) && +noteYear >= 1800 && +noteYear <= new Date().getFullYear() + 1)) { toast("Check the year on the coin."); return; }
    Object.assign(c, { typeId: "", denom: "", mint: "", year: noteYear, gradeMode: "raw", grade: "", cac: "", albumId: "", metal: bullionMetal(c), family: "Bullion", typeName: "Bullion" });
    c.oz = String(bullionOz(c)); delete c.slotId; delete c.rollCount; delete c.rollCond; delete c.bankWrap; delete c.setKind;
  }
  const stackable = it === "bullion" || (it === "coin" && isJunk(c) && c.metal === "Silver");
  const stk = String(c.stack || "").trim();
  if (!stackable) delete c.stack;
  else if (!stk && it !== "bullion" && !(d._isNew && settings().junkStack !== false)) delete c.stack; // new junk silver goes in My Silver Stack unless switched off in Options
  else c.stack = stk || (it === "bullion" ? defaultStack(c.metal) : "My Silver Stack");
  if (it === "set") {
    const k = SET_BY_ID[c.setKind];
    if (!k && d._isNew) { toast("Pick the kind of set."); return; }
    if (k && d._isNew) { c.typeName = k.name; c.family = "Sets"; }
    Object.assign(c, { typeId: "", denom: "", mint: "", gradeMode: "raw", grade: "", cac: "", albumId: "" }); delete c.slotId;
    c.metal = num(c.oz) ? "Silver" : "";
    delete c.rollCount; delete c.rollCond; delete c.bankWrap;
  } else if (it === "roll") {
    c.rollCount = rollCountOf(c);
    if (!ROLL_CONDS.includes(c.rollCond)) c.rollCond = "";
    c.bankWrap = !!c.bankWrap;
    Object.assign(c, { gradeMode: "raw", grade: "", cac: "", albumId: "" }); delete c.slotId; delete c.setKind;
    if (!c.typeId && !c.typeName) { toast("Pick the coin type for the roll."); return; }
  }
  if (!c.typeName && !c.year && !c.label) { toast("Add at least a year or a coin type."); return; }
  // New coins (not sets or rolls) need a year or a tick: "Unreadable / too worn", or for a token or medal "Never had a date".
  // Saved coins are never forced (a re-added coin counts as saved), nor is a group; a year wins over a tick.
  if (it === "coin") {
    const none = !!d._none && !TYPE_BY_ID[c.typeId]; // "Never had a date" is only for tokens and medals
    const group = (typeof manyOn === "function" && manyOn(d)) || (num(c.qty) || 1) > 1; // a group of mixed years (e.g. a bag of wheat cents) isn't asked
    if (d._isNew && !d._replaces && !group && num(c.year) == null && !d._worn && !none) { toast(TYPE_BY_ID[c.typeId] ? "Add the year, or tick \u201CUnreadable / too worn\u201D." : "Add the year, or tick \u201CNever had a date\u201D or \u201CUnreadable / too worn\u201D."); return; }
    if (num(c.year) != null) delete c.noDate; else if (d._worn) c.noDate = "worn"; else if (none) c.noDate = "none";
  } else delete c.noDate;
  // Coins saved before this check keep their year; only a new or changed year is checked.
  const yp = it === "set" ? setYearProblem(c.setKind, c.year) : yearProblem(c.typeId, c.year, "coin");
  if (yp && !(prev && String(prev.year) === String(c.year))) { toast(yp); return; }
  if (c.mint === "-") c.mint = ""; // never save the form's own word
  if (c.mint || itemOf(c) !== "coin") delete c.mintOk; // mintOk only marks a blank mint picked on purpose
  if (!c.family) c.family = c.typeName || "Other";
  if (!c.labelEdited) c.label = autoLabel(c);
  if (c.slotId) {
    const sl = getAlbum(c.albumId) && (getAlbum(c.albumId).slots || []).find((x) => x.id === c.slotId);
    const al = getAlbum(c.albumId);
    if (sl && sl.pf && d._isNew && !c.otherInSpot && !isProofGrade(c.grade)) { toast("This is a proof spot. Pick a proof grade (PR-60 to PR-70)."); return; }
    if (sl && d._isNew && !c.otherInSpot && proofOnlySpot(al, sl) && !isProofGrade(c.grade)) { toast(sl.y + " " + (c.typeName || "coin") + " was only made as a proof. Pick a proof grade (PR-60 to PR-70)."); return; }
    // Changed the variety of a coin in a variety spot: it moves to the matching spot (or back to the plain one).
    if (sl && prev && !sl.set && String(prev.variety || "") !== String(c.variety || "")) {
      if (c.variety) delete c.spotVariety;
      if (sl.v && (!c.variety || !varietyFits(c.variety, sl.v))) {
        // Back to Regular (no variety) goes to the plain spot of the same date and mint.
        const other = (al.slots || []).find((x) => x.id && !x.set && x.y === sl.y && normMint(x.m) === normMint(sl.m) && !x.pf === !sl.pf && (c.variety ? x.v && varietyFits(c.variety, x.v) : !x.v));
        if (other) c.slotId = other.id; else delete c.slotId;
      }
    }
    // The spot is gone, or the coin no longer fits it (date, mint, type, or proof vs. regular), so it finds its right spot.
    const fitsSpot = sl && (sl.blank || c.otherInSpot || (sl.set ? c.typeId === sl.t : num(c.year) === sl.y && normMint(c.mint) === sl.m && (sl.pf ? isProofGrade(c.grade) : !isProofGrade(c.grade) || !prev || isProofGrade(prev.grade))));
    if (!fitsSpot) delete c.slotId;
  }
  if (c.otherInSpot && !(itemOf(c) === "coin" && c.albumId && c.slotId)) delete c.otherInSpot; // E1q: only a coin sitting in one dated spot
  if (c.albumId === "__new") {
    const na = d._newAlbum;
    const t = TYPE_BY_ID[c.typeId];
    const info = typeof lookupAlbum === "function" ? lookupAlbum(na.brand, na.number) : null;
    const numClean = info ? info.number : na.number.trim();
    const match = albums().find((a) => a.brand === na.brand && (a.number || "") === numClean && albumHasType(a, c.typeId));
    if (match) c.albumId = match.id;
    else if (info && info.types.includes(c.typeId)) {
      const pf = lookupProofs(info);
      const a = { kind: "album", id: uid(), brand: na.brand, number: info.number, name: info.name, typeId: info.types[0], typeIds: info.types, layout: "dates", start: info.start, end: info.end, proofs: pf, removed: [], createdAt: Date.now() };
      a.slots = buildAlbumSlots(info.types, "dates", info.start, info.end, pf, info.spotVarieties);
      if (normMint(c.mint) !== "W") a.slots = withoutWQuarters(a.slots);
      put("a_" + a.id, a);
      c.albumId = a.id;
    } else {
      const a = { kind: "album", id: uid(), brand: na.brand, number: na.number.trim(), name: na.brand === "Other" ? na.number.trim() : "", ...(na.brand === "Other" ? { color: na.color || "red" } : {}), typeId: c.typeId,
        start: t ? t.start : num(c.year) || 1900, end: t ? t.end : num(c.year) || 1900, removed: [], createdAt: Date.now() };
      a.slots = t ? buildSlots(t.id, a.start, a.end) : [{ y: num(c.year), m: normMint(c.mint) }];
      if (t && t.id === "atb-quarter" && normMint(c.mint) !== "W") a.slots = a.slots.filter((s) => s.m !== "W");
      put("a_" + a.id, a);
      c.albumId = a.id;
    }
  }
  if (typeof inhPrepSave === "function") inhPrepSave(c);
  const isNew = d._isNew;
  if (isNew) justAdded.add(c.id);
  if (isNew) { // quick-add remembers these for the next coin (Album and Slab fill in on their own)
    const keep = ["Album", "Slab"].includes(c.holder) || it !== "coin" ? settings().lastHolder || "" : c.holder;
    const s0 = settings();
    if ((s0.lastSource || "") !== (c.source || "") || (s0.lastHolder || "") !== keep) saveSettings({ lastSource: c.source || "", lastHolder: keep });
    if (!many && !d._replaces && !d._copiedFrom) rememberAdd(c, keep); // A1: not for several-at-once, a re-add or Add another like this
  }
  if (d._fromWant) remove("w_" + d._fromWant); // bought a coin off the want list
  if (c.typeId) touchType(c.typeId);
  const forPurchase = !!d._forPurchase && typeof pd !== "undefined" && !!pd, copied = d._copiedFrom; // from a receipt, or from Add another like this
  d._forPurchase = false; // closing now must not reopen the receipt by itself
  closeSheet();
  if (many) { await manySave(c, d, forPurchase); return; }
  if (d._replaces && !c.cid && (getCoin(d._replaces) || {}).cid) c.cid = getCoin(d._replaces).cid; // R12-15: re-adding keeps the old ID
  priorMovedId = "";
  await saveCoin(c);
  const nowInh = prev && !isInherited(prev) && isInherited(getCoin(c.id) || c); // step 52i: it just became inherited
  if (forPurchase) { // back on the receipt with the new coin on its list
    if (!pd.items.some((x) => x.id === c.id)) pd.items.push({ id: c.id, price: c.paid == null ? "" : String(c.paid) });
    renderPurchaseForm(); toast("Coin added to this receipt.");
    return;
  }
  const wantsWere = typeof wants === "function" ? wants().slice() : [];
  if (typeof aimCleanup === "function") aimCleanup(c); // step 43b: reached the album's Aim for grade, so its quiet upgrade want goes
  if (typeof syncUpgradeMark === "function") syncUpgradeMark(c, prev); // the coin's "Upgrade wanted" tick and the spot's upgrade want stay one mark
  if (d._replaces) {
    const old = getCoin(d._replaces);
    if (old) {
      const before = JSON.parse(JSON.stringify(old));
      await saveCoin({ ...old, cid: c.cid === old.cid ? undefined : old.cid, prevStatus: old.status, status: "deleted", deletedAt: Date.now(), refunds: undefined }); // its refunds moved to the new entry
      toast("Re-added as " + labelOf(c) + ". The old entry is in Recently deleted.", { label: "Undo", fn: () => { remove("c_" + c.id); saveCoin(before); go("coin-" + before.id); } });
      go("coin-" + c.id);
      return;
    }
  }
  const wantAsk = isNew && !d._fromWant && typeof askWantRemove === "function"; // a normal Add coin that matches a want asks after the page changes
  const swapAsk = isNew && !c.otherInSpot && typeof swapCandidate === "function" ? swapCandidate(c) : null; // a better coin for a spot that is already filled: a quiet line with Swap in (step 49b)
  if (isNew && d._stay) { if (!(swapAsk && betterToast(c, swapAsk))) toast("Added to " + (getAlbum(c.albumId) ? albumTitle(getAlbum(c.albumId)) : "the album") + "."); if (!swapAsk && wantAsk) askWantRemove(c); return; } // stay on the album
  const inRun = !isNew && typeof fixup !== "undefined" && fixup.on; // fix-up run: on to the next coin
  const runOn = () => { if (fixupStill(c)) fixup.skip.push(c.id); fixupNext(); };
  if (typeFixed && itemOf(c) === "coin") { // step 58: a hand-typed type was fixed; offer Undo (also inside Fix them, R12-18)
    const was = {}; TYPE_FREE.forEach((k) => { was[k] = prev[k]; });
    if (inRun) runOn();
    toast("Coin type changed to " + (c.typeName || "Custom coin") + ".", { label: "Undo", fn: async () => { const cur = getCoin(c.id); if (!cur) return; const back = { ...cur, ...was }; if (!back.labelEdited) back.label = autoLabel(back); await saveCoin(back); if (!inRun) go("coin-" + c.id); toast("Coin type put back."); } });
    if (inRun) return;
  } else if (inRun) {
    if (fixup.picked === c.id && !needsOf(c).length && prev) { // R13-18: the pick saved and moved on, so a wrong pick is one tap to undo
      const was = JSON.parse(JSON.stringify(prev));
      const msg = "Saved " + fixShortName(c) + " as " + (c.variety !== prev.variety && [SILVER_CLAD, CN_CLAD].includes(c.variety) ? (c.variety === SILVER_CLAD ? "40% silver" : "clad") : c.grade) + ".", act = { label: "Undo", fn: () => { saveCoin(was); toast("Undone."); } };
      toast(msg, act); fixup.undoToast = [msg, act]; // S2-C5: kept if this was the last coin
    } else toast("Saved.");
    fixup.picked = "";
    if (fixup.card && fixup.card.id === c.id && fixup.card.need.includes("where from") && c.source) fixup.lastSrc = c.source; // "Same as last" follows the run
    if (fixup.stay === c.id && needsOf(c).length) fixupOpen(c.id); else runOn(); // step 49c: a grade picked in the card keeps you on this coin while it still needs something
    return;
  }
  else if (nowInh) { // R2 + R5: say what moved or came off, with Undo
    const sv = getCoin(c.id) || c, bits = [];
    if (priorMovedId === c.id) bits.push("buy info moved to Earlier owner's purchase");
    if (prev.stage === "forsale" && sv.stage !== "forsale") bits.push("taken off For sale");
    if (prev.biz && !sv.biz) bits.push("moved to Personal");
    const back = JSON.parse(JSON.stringify(prev));
    toast("Saved as Inherited" + (bits.length ? ": " + bits.join(", ") : "") + ".", { label: "Undo", fn: async () => { await saveCoin(back); render(); toast("Undone."); } });
  }
  else if (!isNew && prev) {
    const back = JSON.parse(JSON.stringify(prev));
    toast("Saved.", { label: "Undo", fn: async () => {
      await saveCoin(back);
      if (typeof wants === "function") { // put the want lists back as they were
        wants().filter((w) => !wantsWere.some((x) => x.id === w.id)).forEach((w) => remove("w_" + w.id));
        wantsWere.filter((x) => !wants().some((w) => w.id === x.id)).forEach(saveWant);
      }
      render(); toast("Undone.");
    } });
  }
  else toast(isNew ? (firstEver ? "Coin added. Tap the + button to add the next one." : "Coin added.") : "Saved.");
  if (isNew) go("coin-" + c.id);
  if (isNew) askMetalPrice(c);
  if (isNew && itemOf(c) === "coin" && !c.otherInSpot && typeof betterToast === "function") betterToast(c, swapAsk); // never moves anything by itself
  if (!swapAsk && wantAsk) askWantRemove(c);
  if (isNew && typeof maybeInstallTip === "function") maybeInstallTip(); // 52e: once, after the first coin
  if (copied && isNew && $("#sheet").hidden && typeof askAlbumSpot === "function") askAlbumSpot(c); // Add another like this: offer a spot (only if no other question is open), never place it by itself
}

// Resize to at most 1600px and save as JPEG (also converts iPhone HEIC photos the browser can show).
async function decodeImage(file) {
  try { return await createImageBitmap(file); } catch (e) { /* fall back to an <img> below */ }
  return await new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
    img.src = url;
  });
}
async function shrinkImage(file) {
  try {
    const bmp = await decodeImage(file);
    const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
    const max = 1600;
    const scale = Math.min(1, max / Math.max(w, h));
    const cv = document.createElement("canvas");
    cv.width = Math.round(w * scale);
    cv.height = Math.round(h * scale);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise((res) => cv.toBlob((b) => res(b || file), "image/jpeg", 0.85));
  } catch (e) { return file; }
}
// Photos take a moment to shrink. Each batch remembers the form (coin or receipt) it was picked on, and Save waits for it.
const photoJobs = new WeakMap(), photoHeld = new WeakSet(); // form -> {owner, n, done}
function photoQueue(owner, work) {
  let j = photoJobs.get(owner);
  if (!j) photoJobs.set(owner, (j = { owner, n: 0, done: Promise.resolve() }));
  j.n++;
  return (j.done = j.done.then(() => work(j)).catch(() => toast("Couldn't save that photo.")).finally(() => j.n--));
}
// "Wrong type? Re-add it" swaps the form for a copy: photos still on their way follow the copy.
function photoMove(from, to) { const j = photoJobs.get(from); if (j) { j.owner = to; photoJobs.set(to, j); } }
// True while photos for this form are still being added. Waits, so the caller can carry on after.
async function photoWait(owner, btn) {
  const j = photoJobs.get(owner);
  if (!j || !j.n) return;
  const was = btn && btn.textContent;
  if (btn) btn.textContent = "Adding photos…";
  photoHeld.add(owner);
  while (j.n) await j.done;
  photoHeld.delete(owner);
  if (btn) btn.textContent = was;
}
// target: "photos" (the coin) or "receiptPhotos".
function addPhotos(files, target = "photos") {
  if (!draft) return Promise.resolve();
  return photoQueue(draft, (job) => addPhotosNow(job, files, target));
}
async function addPhotosNow(job, files, target) {
  const hint = $(target === "photos" ? "#photoHint" : "#costHint");
  const into = (ref) => { const d = job.owner; if (draft !== d) return; if (!Array.isArray(d[target])) d[target] = []; d[target].push(ref); };
  for (const f of files) {
    if (hint) hint.textContent = "Uploading photo…";
    const blob = await shrinkImage(f);
    if (store.mode === "local") {
      try { const lid = await localAddPhoto(blob); into({ lid }); }
      catch (e) { toast(e && e.name === "QuotaExceededError" ? "This device is out of space for photos." : "Couldn't save that photo."); }
    } else if (store.mode === "db") {
      if (!assetsApi) { toast("Photos can't be saved from this view."); break; }
      try {
        const a = await assetsApi.upload(blob);
        into({ id: a.id });
      } catch (e) { toast("Couldn't upload that photo."); }
    } else {
      into({ url: URL.createObjectURL(blob) });
    }
  }
  if (draft && draft === job.owner) renderCoinForm();
}

/* --- Where a coin was sold --- */
const SOLD_WHERE = ["Whatnot", "eBay", "eBay Live", "Coin show", "Coin shop", "Private sale", "Facebook / social", "Auction house", "Pawn shop", "Other"];
// Older sales saved "where" as free text; read it back as one of the choices when it matches.
function whereParts(sold) {
  if (!sold) return { type: "", detail: "" };
  if (sold.whereType) return { type: sold.whereType, detail: sold.whereDetail || "" };
  const w = String(sold.where || "").trim();
  if (!w) return { type: "", detail: "" };
  const hit = SOLD_WHERE.find((o) => o !== "Other" && o.toLowerCase() === w.toLowerCase());
  return hit ? { type: hit, detail: "" } : { type: "Other", detail: w };
}
function whereText(sold) {
  const { type, detail } = whereParts(sold);
  if (type === "Coin show") return detail ? "Coin show: " + detail : "Coin show";
  if (type === "Coin shop") return detail ? "Coin shop: " + detail : "Coin shop";
  if (type === "Other") return detail || "Other";
  return type;
}
function whereDetailField(type, detail) {
  if (type === "Coin show") return `<label class="f"><span>Which coin show?</span><input type="text" name="whereDetail" placeholder="e.g. FUN Show, Baltimore Expo" value="${esc(detail)}"></label>`;
  if (type === "Coin shop") return `<label class="f"><span>Shop or dealer name (optional)</span><input type="text" name="whereDetail" placeholder="e.g. Main Street Coins" value="${esc(detail)}"></label>`;
  if (type === "Other") return `<label class="f"><span>Where was it sold?</span><input type="text" name="whereDetail" placeholder="e.g. flea market, swap meet" value="${esc(detail)}"></label>`;
  return "";
}
function whereFields(sv) {
  const { type, detail } = whereParts(sv);
  return `<label class="f"><span>Where (optional)</span><select name="whereType" id="whereType"><option value="">Choose…</option>${SOLD_WHERE.map((o) => `<option ${type === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>
    <div id="whereDetailBox">${whereDetailField(type, detail)}</div>`;
}
function readWhere(fd) {
  const type = String(fd.get("whereType") || "");
  const detail = type === "Coin show" || type === "Coin shop" || type === "Other" ? String(fd.get("whereDetail") || "").trim() : "";
  const sold = { whereType: type, whereDetail: detail };
  sold.where = whereText(sold); // plain text too, for exports and older screens
  return sold;
}
document.addEventListener("change", (e) => {
  if (e.target.id !== "whereType") return;
  const box = $("#whereDetailBox");
  const keep = box && box.querySelector("input") ? box.querySelector("input").value : "";
  if (box) box.innerHTML = whereDetailField(e.target.value, keep);
  const inp = box && box.querySelector("input");
  if (inp) inp.focus();
});

