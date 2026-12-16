/* Inheritances (Step 9.3b): the list in Options, the picker on Add/Edit coin, "Mark inherited" for many coins,
   the coin page history and banner, and "Original to the album". Helpers like inheritances() and missingOf() live in values.js.
   An inheritance is { id, from, date, earlier: [{ who, when }], valueWhen } kept in settings.inheritances; settings.inhDefault is the default one. */

const inhCount = (id) => allCoins().filter((c) => c.status !== "deleted" && c.inhId === id).length;
const inhValue = (id) => sum(ownedCoins().filter((c) => c.inhId === id), (c) => (bestEach(c) || 0) * qtyOf(c)); // what they are worth now (S2-HE10)
const inhOpts = (sel, extra) => `${inheritances().map((i) => `<option value="${esc(i.id)}" ${sel === i.id ? "selected" : ""}>${esc(inhLabel(i) || "(no name)")}</option>`).join("")}${extra || ""}`;
// "Earlier owners" as one line, oldest first, ending with you.
const inhHistory = (i) => (i ? [...(i.earlier || []).map((e) => [e.who, e.when]), [i.from, i.date]].filter((e) => e[0] || e[1]).map((e) => [e[0], e[1] && "(" + e[1] + ")"].filter(Boolean).join(" ")).concat("you").join(" → ") : "");

/* ---------- Options list ---------- */
function inhOptionsHtml() {
  const list = inheritances(), def = inhDefaultId();
  return `<h2>Inheritances</h2>
    <div class="card">
      ${list.length ? list.map((i) => `<div class="rowline"><span><b>${esc(inhLabel(i) || "(no name)")}</b>${i.id === def ? ` <span class="sold-tag">Default</span>` : ""}<div class="small muted">${inhCount(i.id) ? `<button class="link-btn" data-act="inhSee" data-id="${esc(i.id)}">${inhCount(i.id)} coin${inhCount(i.id) === 1 ? "" : "s"} · ${money(inhValue(i.id), "$0.00")}</button>` : "0 coins"}${(i.earlier || []).length ? " · " + esc(inhHistory(i)) : ""}</div></span><span>${i.id === def ? "" : `<button class="link-btn" data-act="inhDefault" data-id="${esc(i.id)}">Make default</button> `}<button class="link-btn" data-act="inhEdit" data-id="${esc(i.id)}">Edit</button></span></div>`).join("") : `<div class="small muted">None yet. Add one, like "Mother-in-law, 2023".</div>`}
      <div class="btn-row"><button class="btn" data-act="inhEdit">+ New inheritance</button></div>
      <div class="hint">Choosing Source = Inherited on a coin fills in the default. Inherited coins stay locked from selling.</div>
    </div>`;
}
let inhEd = null; // the inheritance being edited in the sheet
function inhRead() {
  if (!inhEd) return;
  const v = (k) => { const e = document.querySelector('#sheet [data-inh="' + k + '"]'); return e ? e.value.trim() : null; };
  ["from", "date", "valueWhen"].forEach((k) => { const x = v(k); if (x !== null) inhEd[k] = x; });
  inhEd.earlier = inhEd.earlier.map((e, i) => ({ who: v("who" + i) ?? e.who, when: v("when" + i) ?? e.when }));
}
function inhSheet() {
  const e = inhEd;
  openSheet(`<div class="sheet-head"><h2>${e.isNew ? "New inheritance" : "Edit inheritance"}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <label class="f"><span>From whom</span><input type="text" data-inh="from" value="${esc(e.from)}" placeholder="e.g. Grandpa" maxlength="60"></label>
    <label class="f"><span>When inherited</span><input type="text" data-inh="date" value="${esc(e.date)}" placeholder="e.g. 2019 or 2019-05-14" maxlength="20"></label>
    <label class="f"><span>Value when inherited, each coin <span class="muted small">(optional, for tax records)</span></span><input type="number" inputmode="decimal" step="0.01" min="0" data-inh="valueWhen" value="${esc(e.valueWhen)}"></label>
    <b class="small">Earlier owners <span class="muted">(optional)</span></b>
    ${e.earlier.map((o, i) => `<div class="grid2"><label class="f"><span>Who</span><input type="text" data-inh="who${i}" value="${esc(o.who)}" placeholder="e.g. Her grandmother" maxlength="60"></label><label class="f"><span>Until / when</span><input type="text" data-inh="when${i}" value="${esc(o.when)}" placeholder="e.g. 1974" maxlength="20"></label></div><button class="link-btn" data-act="inhDelEarlier" data-i="${i}">Remove this owner</button>`).join("")}
    <div class="btn-row"><button class="btn" data-act="inhAddEarlier">+ Earlier owner</button></div>
    <div class="hint">Oldest first. This shows on each coin's page as its history.</div>
    <button class="btn primary block" data-act="inhSave" style="margin-top:10px">Save</button>
    ${e.isNew ? "" : `<button class="btn danger del" data-act="inhDelete" style="margin-top:8px">Delete this inheritance</button>`}`);
}
const inhSet = (list, def) => saveSettings({ inheritances: list, inhDefault: def });
Object.assign(actions, {
  inhSee: (el) => { listState.status = "owned"; listState.family = null; listState.f = { inh: el.dataset.id }; listState.q = ""; go("coins"); },
  inhEdit: (el) => {
    const i = el.dataset.id ? inheritances().find((x) => x.id === el.dataset.id) : null;
    inhEd = i ? { ...JSON.parse(JSON.stringify(i)), isNew: false } : { id: uid(), from: "", date: "", valueWhen: "", earlier: [], isNew: true };
    inhEd.earlier = inhEd.earlier || []; inhEd.valueWhen = inhEd.valueWhen ?? "";
    inhSheet();
  },
  inhAddEarlier: () => { inhRead(); inhEd.earlier.push({ who: "", when: "" }); inhSheet(); },
  inhDelEarlier: (el) => { inhRead(); inhEd.earlier.splice(+el.dataset.i, 1); inhSheet(); },
  inhSave: () => {
    inhRead();
    const e = inhEd;
    if (!e.from && !e.date) { toast("Add who it came from or when."); return; }
    const rec = { id: e.id, from: e.from, date: e.date, valueWhen: num(e.valueWhen) == null ? "" : String(Math.max(0, num(e.valueWhen))), earlier: e.earlier.filter((o) => o.who || o.when) };
    const list = inheritances(), has = list.some((x) => x.id === rec.id);
    const next = has ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec];
    inhSet(next, has ? inhDefaultId() : inhDefaultId() || rec.id);
    inhEd = null; closeSheet(); render();
  },
  inhDelete: () => {
    const e = inhEd, list = inheritances(), def = inhDefaultId(), n = inhCount(e.id);
    const go = () => {
    inhSet(list.filter((x) => x.id !== e.id), def === e.id ? "" : def);
    inhEd = null; closeSheet(); render();
    toast("Deleted." + (n ? " " + n + " coin" + (n === 1 ? "" : "s") + " now say “who/when not set”." : ""), { label: "Undo", fn: () => { inhSet(list, def); render(); toast("Back again."); } });
    };
    if (!n) return go();
    confirmSheet("Delete this inheritance?", n + " coin" + (n === 1 ? " uses" : "s use") + " it. They will say “who/when not set” and lose its value when inherited (used for tax records).", "Delete", go);
  },
  inhDefault: (el) => { saveSettings({ inhDefault: el.dataset.id }); },
});

/* ---------- Add / Edit coin ---------- */
// Shown under "Where from" when the source is Inherited: which inheritance, value when inherited, and the album check.
function inhFields(d) {
  if (!isInherited(d)) return "";
  const al = d.albumId && d.albumId !== "__new" ? getAlbum(d.albumId) : null;
  return `<div class="inh-box">
    <label class="f"><span>Which inheritance</span><select data-f="inhId" data-rerender><option value="">Not set yet</option>${inhOpts(d.inhId, `<option value="__new" ${d.inhId === "__new" ? "selected" : ""}>+ New inheritance…</option>`)}</select></label>
    ${d.inhId === "__new" ? `<div class="grid2"><label class="f"><span>From whom</span><input type="text" data-f="_inhFrom" value="${esc(d._inhFrom || "")}" placeholder="e.g. Uncle Bob" maxlength="60"></label><label class="f"><span>When</span><input type="text" data-f="_inhDate" value="${esc(d._inhDate || "")}" placeholder="e.g. 2024" maxlength="20"></label></div>` : ""}
    <label class="f"><span>Value when inherited <span class="muted small">(each, optional)</span></span><input type="number" inputmode="decimal" step="0.01" min="0" data-f="inhValue" value="${esc(d.inhValue ?? "")}"></label>
  </div>`;
}
// Step 30 (156): "Original to the album" for any coin in an album, bought or inherited.
function origAlbumField(d) {
  const al = d.albumId && d.albumId !== "__new" ? getAlbum(d.albumId) : null;
  if (!al || itemOf(d) !== "coin") return "";
  return `<label class="switch"><span>Original to the album<div class="small muted">It was in the album when you got it</div></span><input type="checkbox" data-fcheck="origAlbum" ${d.origAlbum ? "checked" : ""}></label>`;
}
// Run from saveDraft on the copy being saved: creates a new inheritance if asked, drops fields that don't apply.
function inhPrepSave(c) {
  const from = String(c._inhFrom || "").trim(), date = String(c._inhDate || "").trim();
  delete c._inhFrom; delete c._inhDate;
  priorFromForm(c); // step 52i
  if (!(c.albumId && getAlbum(c.albumId))) delete c.origAlbum; else if (!c.origAlbum) delete c.origAlbum; // 156: any album, bought or inherited
  if (!isInherited(c)) { delete c.inhId; delete c.inhValue; return; }
  if (c.inhId === "__new") {
    if (from || date) { const rec = { id: uid(), from, date, valueWhen: "", earlier: [] }; inhSet([...inheritances(), rec], inhDefaultId() || rec.id); c.inhId = rec.id; }
    else c.inhId = "";
  }
  if (!c.inhId) delete c.inhId;
  c.inhValue = num(c.inhValue) == null ? "" : String(Math.max(0, num(c.inhValue)));
}

/* ---------- Step 52i: the form's purchase part for an inherited coin ---------- */
// Date inherited (blank = the inheritance's date), then a folded "Earlier owner's purchase (optional)" box (R3).
const PRIOR_FORM = [["_pPaid", "paid"], ["_pDate", "date"], ["_pWhere", "where"], ["_pSeller", "seller"], ["_pNotes", "notes"]];
function inhPurchaseFields(d) {
  priorStart(d);
  const i = inheritanceOf(d), iDate = i ? String(i.date || "").trim() : "";
  const moving = hasBuyInfo(d) ? `<div class="hint">Its buy info (${esc([num(d.paid) != null ? money(num(d.paid)) : "", d.seller].filter(Boolean).join(", ") || "store, receipt")}) moves to Earlier owner's purchase when you save. You can Undo.</div>` : "";
  const t = (f, label, ph, type) => `<label class="f"><span>${label}</span><input type="${type || "text"}" ${type === "number" ? 'inputmode="decimal" step="0.01" min="0"' : 'maxlength="60"'} data-f="${f}" value="${esc(d[f] || "")}" placeholder="${ph}"></label>`;
  const open = PRIOR_FORM.some(([f]) => d[f]);
  return sec("purchase", i ? "Different date for this coin (optional)" : "Date inherited", `<label class="f"><span>Date inherited <span class="muted small">(optional)</span></span><input type="text" data-f="acquired" value="${esc(d.acquired || "")}" placeholder="${esc(iDate ? iDate + " (from the inheritance)" : "e.g. 1974 or 2023-05-14")}" maxlength="20"></label>
    <div class="hint">Leave it blank to use the inheritance's date${iDate ? " (" + esc(iDate) + ")" : ""}.</div>
    ${typeof acqCutNote === "function" ? acqCutNote(d) : ""}${moving}
    <details class="prior-box" ${open ? "open" : ""}><summary>Earlier owner's purchase <span class="muted small">(optional)</span></summary>
      <div class="hint">What they paid, if you know. For your records only: never counted as your cost.</div>
      <div class="grid2">${t("_pPaid", "They paid, each", "$", "number")}${t("_pDate", "When", "e.g. 1962")}</div>
      <div class="grid2">${t("_pWhere", "Where", "e.g. Coin shop")}${t("_pSeller", "Seller", "Person or shop")}</div>
      ${t("_pNotes", "Notes", "")}
    </details>`, true);
}
// Step 52j: Where from just became Inherited, so show what will move right away. Only blank boxes are filled.
// A coin not saved yet has no old source or buy date of its own, only the price and seller typed on the form.
function priorStart(d) {
  if (d._pInit) return;
  const p = priorOf(d) || {}; PRIOR_FORM.forEach(([f, k]) => { d[f] = p[k] == null ? "" : String(p[k]); }); d._pInit = true;
}
function priorPrefill(d, before) {
  priorStart(d);
  const old = d._isNew ? {} : { where: before.source, date: before.acquired };
  const from = { paid: d.paid, seller: d.seller, ...old };
  d._pAuto = {};
  PRIOR_FORM.forEach(([f, k]) => {
    const v = String(from[k] == null ? "" : from[k]).trim();
    if (v && !d[f] && !(k === "where" && /^inherited$/i.test(v))) { d[f] = v; d._pAuto[f] = v; }
  });
}
// Switched back out before saving: take out only what was filled for him and not changed since.
function priorUnfill(d) {
  Object.entries(d._pAuto || {}).forEach(([f, v]) => { if (d[f] === v) d[f] = ""; });
  delete d._pAuto;
}
// On save: the typed earlier-owner boxes go into c.prior (other prior parts, like a receipt photo, stay).
function priorFromForm(c) {
  const had = !!c._pInit, vals = PRIOR_FORM.map(([f, k]) => [k, String(c[f] || "").trim()]);
  PRIOR_FORM.forEach(([f]) => delete c[f]); delete c._pInit; delete c._pAuto;
  if (!had || !isInherited(c)) return;
  const p = { ...(priorOf(c) || {}) };
  vals.forEach(([k, v]) => { if (k === "paid") v = num(v) == null ? "" : String(Math.max(0, num(v))); if (v) p[k] = v; else delete p[k]; });
  if (Object.keys(p).some((k) => k !== "moved" && !blankVal(p[k]))) c.prior = p; else delete c.prior;
}

/* ---------- Edit: the date when Where from crosses the Inherited line (step 49e) ---------- */
// A buy date is not an inherit date: switching into Inherited clears it (Put back undoes it); switching back out brings it back.
// A saved inherited coin keeps its date while he edits; the leave question below deals with it on Save.
function inhDateCross(d, was, before) {
  const now = isInherited(d), prev = d._isNew ? null : getCoin(d.id);
  if (now === was || (prev && isInherited(prev))) return;
  if (now) priorPrefill(d, before || {}); else priorUnfill(d); // step 52j (reads the date before it is cleared below)
  if (now) { d._acqCut = { was: d.acquired || "" }; d.acquired = ""; }
  else if (d._acqCut) { d.acquired = d._acqCut.was; delete d._acqCut; }
}
// Where from picked by hand on the coin form (applySourceKind alone is also used where the typed date is already the right one).
function pickSource(d, v) {
  const k = d._carry, was = isInherited(d), before = { source: k && k.s ? "" : d.source, acquired: d.acquired }; // a carried Where from is not the earlier owner's
  if (k && k.put && /^(inherited|gift)$/i.test(v)) { // carried Paid with and Business step aside before anything is moved
    if (k.put.pay !== undefined && d.payMethod === k.put.pay) d.payMethod = "";
    if (k.put.biz !== undefined) d.biz = "";
    delete k.put.pay; delete k.put.biz;
  } applySourceKind(d, v); inhDateCross(d, was, before); }
const acqCutNote = (d) => (d._acqCut && d._acqCut.was && !d.acquired && isInherited(d) ? `<div class="small acq-cut">Old date cleared (was ${esc(d._acqCut.was)}) \u00B7 <button type="button" class="link-btn" data-act="inhDateBack">Put back</button></div>` : "");
Object.assign(actions, {
  inhDateBack: () => {
    if (!draft || !draft._acqCut) return;
    draft.acquired = draft._acqCut.was; renderCoinForm();
  },
});

/* ---------- Edit: leaving Inherited ---------- */
// A saved inherited coin whose Source is changed away from Inherited loses who/when/value, so ask first.
// The question sits on top of the form (openSheetOver) so the typing stays put.
function inhLeaveAsk(d) {
  if (d._isNew || d._srcOk) return false;
  const prev = getCoin(d.id);
  if (!prev || !isInherited(prev) || isInherited(d)) return false;
  openSheetOver(`<div class="sheet-head"><h2>No longer inherited?</h2><button class="x" data-act="inhLeaveKeep" aria-label="Close">✕</button></div>
    <p>Changing Where from loses who it came from, when, and its value when inherited (used for tax records).${prev.acquired && d.acquired === prev.acquired ? ` The date inherited (${esc(prev.acquired)}) is cleared too.` : ""}</p>
    ${hasPrior(prev) ? `<label class="switch"><span>Put the purchase info back as yours<div class="small muted">${esc(priorLine(prev.prior))}</div></span><input type="checkbox" id="inhPriorBack" ${prev.prior.moved ? "checked" : ""}></label>` : ""}
    <div class="btn-row"><button class="btn danger" data-act="inhLeaveOk">Change it</button><button class="btn" data-act="inhLeaveKeep">Keep Inherited</button></div>`);
  return true;
}
// A sold coin whose Source is changed to Inherited: ask first (it would leave sold results and profit).
function inhSoldAsk(d) {
  if (d._isNew || d._srcOk) return false;
  const prev = getCoin(d.id);
  if (!prev || prev.status !== "sold" || isInherited(prev) || !isInherited(d)) return false;
  openSheetOver(`<div class="sheet-head"><h2>Make this sold coin inherited?</h2><button class="x" data-act="inhSoldKeep" aria-label="Close">✕</button></div>
    <p>This coin is already sold. Marking it Inherited takes it out of sold results and profit. Only go on if it really came to you by inheritance.</p>
    <div class="btn-row"><button class="btn danger" data-act="inhSoldOk">Change it</button><button class="btn" data-act="inhSoldKeep">Keep as it was</button></div>`);
  return true;
}
function inhLeaveClose(then) { // take the question off the form, then carry on (same steps as wordBack)
  if (sheetLayers.length && sheetMarks) { sheetMarks--; sheetPopping = true; sheetPopCb = () => { sheetLayerBack(); then(); }; history.back(); }
  else { hideTopSheet(); sheetLayers = []; then(); }
}
Object.assign(actions, {
  inhSoldOk: () => inhLeaveClose(() => { if (draft) { draft._srcOk = true; saveDraft(); } }),
  inhSoldKeep: () => inhLeaveClose(() => {
    const prev = draft && getCoin(draft.id);
    if (!prev) return;
    ["source", "inhId", "inhValue", "origAlbum"].forEach((k) => { if (prev[k] === undefined) delete draft[k]; else draft[k] = prev[k]; });
    if (draft._acqCut) { draft.acquired = draft._acqCut.was; delete draft._acqCut; }
    delete draft._sourceKind; renderCoinForm();
  }),
  inhLeaveOk: () => { const back = !!($("#inhPriorBack") || {}).checked; inhLeaveClose(() => {
    if (!draft) return;
    const prev = getCoin(draft.id);
    if (prev && draft.acquired === prev.acquired) draft.acquired = ""; // the inherit date goes with it; a date he typed just now stays
    if (back) priorBack(draft); // R4: the earlier purchase becomes his own again (otherwise it stays as earlier-owner info)
    draft._srcOk = true; saveDraft();
  }); },
  inhLeaveKeep: () => inhLeaveClose(() => {
    const prev = draft && getCoin(draft.id);
    if (!prev) return;
    ["source", "inhId", "inhValue", "origAlbum"].forEach((k) => { if (prev[k] === undefined) delete draft[k]; else draft[k] = prev[k]; });
    draft._sourceKind = "Inherited"; renderCoinForm();
  }),
});

/* ---------- Step 52j: one tap back to bought ---------- */
// Same result as Edit > Where from > "Put the purchase info back as yours": inherit-only details come off, Undo restores them.
Object.assign(actions, {
  inhMine: (el) => {
    const c = getCoin(el.dataset.id);
    if (!c || !isInherited(c) || !hasPrior(c)) return;
    const before = JSON.parse(JSON.stringify(c)), n = JSON.parse(JSON.stringify(c));
    n.source = ""; n.acquired = ""; delete n.inhId; delete n.inhValue; delete n.sellLater;
    priorBack(n);
    saveCoin(n); render();
    toast("It's yours again: purchase info put back.", { label: "Undo", ms: 14000, fn: () => { put("c_" + before.id, before); render(); toast("Undone."); } });
  },
});

/* ---------- Coin page ---------- */
const justAdded = new Set(); // coins added since the app was opened: no "inherit date" banner while typing a run of them
function coinInhHtml(c) {
  const all = missingOf(c), quiet = justAdded.has(c.id) && all.includes("inherit date");
  const miss = quiet ? all.filter((x) => x !== "inherit date") : all;
  const banner = (miss.length ? `<div class="banner miss-banner"><b>Missing: ${esc(miss.join(", "))}</b> <button class="btn" data-act="edit" data-id="${esc(c.id)}" data-focus="${esc(miss[0])}">Fill in</button></div>` + zeroNoteOf(c) : "")
    + (quiet ? `<div class="small muted" style="margin:0 0 8px">Inherit date not set yet. <button class="link-btn" data-act="edit" data-id="${esc(c.id)}">Add it</button></div>` : "");
  if (!isInherited(c)) return banner + (c.origAlbum && c.albumId ? `<div class="card"><div class="rowline"><span class="muted">Album</span><span>Original to the album</span></div></div>` : "");
  const later = c.sellLater && c.status !== "sold" ? `<div class="small muted" style="margin:0 0 6px">You plan to sell this one eventually.</div>` : "";
  const i = inheritanceOf(c), v = inhValueOf(c);
  const row = (k, val) => `<div class="rowline"><span class="muted">${k}</span><span class="num" style="text-align:right">${val}</span></div>`;
  return banner + `<div class="card"><b>Inherited</b>${later}${i ? row("From", esc(inhLabel(i))) + ((i.earlier || []).length ? row("History", esc(inhHistory(i))) : "") : row("From", `<span class="muted">Inherited (who/when not set)</span>`)}${inhDateOf(c) ? row("Date inherited", esc(inhDateOf(c)) + (c.acquired ? "" : ` <span class="muted small">(from the inheritance)</span>`)) : ""}${v != null ? row("Value when inherited", money(v)) : ""}${c.origAlbum ? row("Album", "Original to the album") : ""}</div>` + priorCardHtml(c);
}
// R3/R8: the earlier owner's purchase, on the coin page only (never in cost, tax or totals; left out of view-only files).
const priorLine = (p) => [num(p.paid) != null ? money(num(p.paid)) : "", p.date, p.where, p.seller].filter((x) => !blankVal(x)).join(" · ");
function priorCardHtml(c) {
  if (!hasPrior(c)) return "";
  const p = c.prior, row = (k, val) => (blankVal(val) ? "" : `<div class="rowline"><span class="muted">${k}</span><span style="text-align:right">${val}</span></div>`);
  const pu = typeof getPurchase === "function" && getPurchase(p.purchaseId);
  const cost = num(p.paid) == null ? "" : money(num(p.paid)) + (qtyOf(c) > 1 ? " each" : "");
  const mine = p.moved && store.mode !== "snapshot" ? `<button type="button" class="btn block" data-act="inhMine" data-id="${esc(c.id)}" style="margin-top:8px">Not inherited? Make it mine again</button>` : ""; // step 52j
  return `<div class="card"><b>Earlier owner's purchase</b><div class="small muted" style="margin:0 0 6px">For your records only. Not counted as your cost.</div>
    ${row("Paid", cost)}${row("Date", esc(p.date))}${row("Where", esc(p.where))}${row("Seller", esc(p.seller))}${row("Paid with", esc(p.payMethod))}${row("Receipt number", esc(p.receiptNo))}
    ${pu ? row("Receipt", `<button class="link-btn" data-go="purchase-${esc(pu.id)}">${esc(purchaseName(pu))} ›</button>`) : ""}${row("Notes", esc(p.notes))}
    ${(p.receiptPhotos || []).length ? `<div class="detail-photos">${p.receiptPhotos.map((ph) => `<img src="${esc(photoSrc(ph))}" alt="Receipt photo">`).join("")}</div>` : ""}${mine}</div>`;
}

/* ---------- Select > Mark inherited ---------- */
function inhMarkSheet(pick) {
  const picked = pickedCoins(), sel = pick === undefined ? inhDefaultId() || "__new" : pick;
  openSheet(`<div class="sheet-head"><h2>Mark ${picked.length} as inherited</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <label class="f"><span>Which inheritance</span><select data-inh-pick>${inhOpts(sel, `<option value="__new" ${sel === "__new" ? "selected" : ""}>+ New inheritance…</option>`)}</select></label>
    ${sel === "__new" ? `<div class="grid2"><label class="f"><span>From whom</span><input type="text" data-inh="mfrom" maxlength="60" placeholder="e.g. Grandpa"></label><label class="f"><span>When</span><input type="text" data-inh="mdate" maxlength="20" placeholder="e.g. 2023"></label></div>` : ""}
    ${inhMarkCounts(picked, sel)}
    <div class="hint">Inherited coins can't be For sale or Business. Those are skipped and listed. One Undo puts everything back, buy info included.</div>
    <button class="btn primary block" data-act="inhMarkGo" style="margin-top:10px">Mark inherited</button>`);
}
// R9: what the batch will do, before he taps.
function inhMarkCounts(picked, sel) {
  const own = picked.filter((c) => c.status === "owned");
  const buy = own.filter((c) => !isInherited(c) && (hasBuyInfo(c) || String(c.acquired || "").trim())).length;
  const other = own.filter((c) => isInherited(c) && c.inhId !== sel).length, same = own.filter((c) => isInherited(c) && c.inhId === sel).length;
  const bits = [buy ? buy + " will move their buy info to Earlier owner's purchase" : "", other ? other + " move from another inheritance" : "", same ? same + " already in this one" : ""].filter(Boolean);
  return bits.length ? `<div class="card small" style="margin-top:8px">${esc(bits.join(" · "))}</div>` : "";
}
document.addEventListener("change", (e) => { if (e.target.matches && e.target.matches("[data-inh-pick]")) inhMarkSheet(e.target.value); });
Object.assign(actions, {
  inhMark: () => { if (!pickedCoins().length) return; inhMarkSheet(); },
  inhMarkGo: () => {
    const pk = document.querySelector("#sheet [data-inh-pick]");
    let id = pk ? pk.value : "";
    if (id === "__new") {
      const g = (k) => { const x = document.querySelector('#sheet [data-inh="' + k + '"]'); return x ? x.value.trim() : ""; };
      const from = g("mfrom"), date = g("mdate");
      if (!from && !date) { toast("Add who it came from or when."); return; }
      const rec = { id: uid(), from, date, valueWhen: "", earlier: [] };
      inhSet([...inheritances(), rec], inhDefaultId() || rec.id); id = rec.id;
    }
    if (!id) { toast("Pick an inheritance."); return; }
    bulkApply("Marked inherited", (c) => {
      if (c.status !== "owned") return "not in your collection";
      if (c.biz) return "it's in Business; move it to Personal first";
      if (stageOf(c) === "forsale") return "it's For sale; take it off first";
      const b = c.boxId && typeof getBox === "function" ? getBox(c.boxId) : null;
      if (b && typeof caseOn === "function" && caseOn(b)) return "it's in a for-sale case";
      if (isInherited(c) && c.inhId === id) return "already in it";
      if (!isInherited(c)) c.acquired = ""; // step 49e: the old buy date is not the inherit date (the one Undo brings it back)
      c.source = "Inherited"; c.inhId = id; return "";
    });
    listState.sel = null; render();
  },
});
if (typeof SNAPSHOT_BLOCK !== "undefined") ["inhLeaveOk", "inhLeaveKeep", "inhEdit", "inhAddEarlier", "inhDelEarlier", "inhSave", "inhDelete", "inhDefault", "inhMark", "inhMarkGo", "inhDateBack", "inhMine"].forEach((a) => SNAPSHOT_BLOCK.add(a));
