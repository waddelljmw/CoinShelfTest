// Add / edit coin form (split from app.js; plain script, shares the page's global names)
/* --- Add / edit coin --- */
let draft = null;
function blankCoin() {
  return { kind: "coin", id: uid(), status: "owned", typeId: "", typeName: "", family: "", denom: "", year: "", mint: "", gradeMode: "raw", grade: "", customGrade: "",
    service: "PCGS", customService: "", cert: "", metal: "", oz: "", qty: 1, paid: "", value: "", source: "", acquired: "", albumId: "", notes: "", holder: "", cac: "", coa: false, packaging: "", photos: [], fbl: false, sms: false, variety: "", label: "", labelEdited: false,
    stage: "", upgrade: false, seller: "", buyTax: "", buyShip: "", buyFees: "", payMethod: "", receiptNo: "", receiptPhotos: [],
    knownVar: "", mintErrors: [], problems: [], errorNote: "", catNo: "", createdAt: Date.now() };
}
// A half-filled NEW coin is kept in sessionStorage so it survives Android closing the app (e.g. while the camera is open).
// Idea 62 (step 55): once you have typed on an Add or Edit coin form it is also kept on this phone, so it survives the app
// being closed. It is never part of a coin record or a backup, and only the real phone app keeps it (never ?demo).
const DRAFT_KEY = "coinDraft", KEPT_KEY = "coinDraftKept", KEPT_DAYS = 7;
const canKeep = () => store.mode === "local";
let draftBase = null; // { id, json }: the saved coin as it was when its Edit form opened
let restoredId = ""; // the coin on a form that came back after a close
// Before a brought-back form saves: another window may have saved or changed this coin since. Read the saved copy itself.
async function staleRestored(d) {
  if (!restoredId || restoredId !== d.id || !canKeep()) return "";
  const saved = await idb("docs", "readonly", (st) => st.get("c_" + d.id)).catch(() => null);
  if (d._isNew) return saved ? "This coin was already saved in another window. Nothing here was saved; close this form." : "";
  return !saved || !draftBase || JSON.stringify(saved) !== draftBase.json ? "This coin was changed in another window. Nothing here was saved; close this form and tap Edit again." : "";
}
function readKept() { try { const k = canKeep() && JSON.parse(localStorage.getItem(KEPT_KEY) || "null"); return k && k.d && k.d.id && Date.now() - k.at < KEPT_DAYS * 864e5 ? k : null; } catch (e) { return null; } }
function dropKept() { try { if (canKeep()) localStorage.removeItem(KEPT_KEY); } catch (e) { /* ignore */ } }
function stashDraft() {
  try { if (draft && draft._isNew) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* storage blocked: skip */ }
  try {
    if (!draft || !canKeep() || draft._forPurchase || !formTouched) return; // a coin on a receipt belongs to the receipt form
    const base = draft._isNew ? "" : draftBase && draftBase.id === draft.id ? draftBase.json : null; // so old typing never overwrites a newer coin
    if (base === null) return;
    localStorage.setItem(KEPT_KEY, JSON.stringify({ at: Date.now(), d: draft, base }));
  } catch (e) { /* storage blocked or full: skip */ }
}
function clearStash() { try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ } dropKept(); }
// Photos added on a kept form aren't on any coin yet; the start-up tidy must leave them alone.
const keptPhotoIds = () => { const k = readKept(); return k ? photoRefsOf(k.d).filter((p) => p && p.lid).map((p) => p.lid) : []; };
function restoreDraft() {
  try {
    if (draft) return false;
    const raw = sessionStorage.getItem(DRAFT_KEY), kept = readKept();
    let d = raw ? JSON.parse(raw) : null;
    if (d && (!d._isNew || !d.id)) d = null;
    if (kept && (!d || d.id === kept.d.id)) d = kept.d;
    if (!d) { dropKept(); return false; }
    const saved = getCoin(d.id);
    // Already saved, or the coin changed since you were typing (restore, another tab): the old typing is dropped.
    if (d._isNew ? !!saved : !saved || !kept || JSON.stringify(saved) !== kept.base) { clearStash(); return false; }
    draftBase = d._isNew ? null : { id: d.id, json: kept.base };
    restoredId = d.id;
    draft = d; renderCoinForm(); formTouched = true; // closing it asks first, as before
    stashDraft();
    toast(d._isNew ? "Picking up the coin you were adding." : "Picking up your unsaved changes."); return true;
  } catch (e) { clearStash(); return false; }
}
// E1-1: Inherited and Gift are never filled in from the last coin.
const carrySource = (v) => (/^(inherited|gift)$/i.test(String(v || "").trim()) ? "" : v || "");
let carryOpen = {}; // sections left open on the last new coin; the next new coin opens them too
// A1 "Same as last": one sitting = an Add coin save under 2 hours ago (settings.lastAdd, written only by those saves).
const SITTING_MS = 2 * 60 * 60 * 1000;
function lastCarry() {
  let a = settings().lastAdd;
  if (!a) return null;
  const c = getCoin(a.coinId);
  if (!c || c.status === "deleted") a = a.prev; // the last add was taken back: the carry is what it was before
  return a && Date.now() - a.at < SITTING_MS ? a : null;
}
function rememberAdd(c, holder) {
  const was = settings().lastAdd;
  saveSettings({ lastAdd: {
    at: Date.now(), coinId: c.id, source: c.source || "", albumId: c.albumId || "", item: itemOf(c), holder, pay: c.payMethod || "", biz: !!c.biz, boxId: c.boxId || "",
    stack: c.stack && c.stack !== defaultStack(c.metal) ? c.stack : "", metal: c.metal || "", date: isInherited(c) ? "" : c.acquired || "",
    prev: was ? { ...was, prev: null } : null,
  } }, true);
}
// Paid with and Business never carry onto an inherited, gift or kept-for-someone coin.
const carryPrivate = (d) => isInherited(d) || /^gift$/i.test(String(d.source || "").trim()) || isKeptFor(d);
// Fills in what may carry and takes back what no longer may. Only touches its own fill-ins, never a value you chose.
function carrySettle(d) {
  const k = d && d._carry, v = k && k.v;
  if (!v || !d._isNew) return;
  const slot = (key, field, val, ok, onFill, onDrop) => {
    if (k.off[key]) return;
    if (ok) { if (!d[field]) { d[field] = val; k.put[key] = val; if (onFill) onFill(); } }
    else if (k.put[key] !== undefined) { if (d[field] === k.put[key]) { d[field] = ""; if (onDrop) onDrop(); } delete k.put[key]; }
  };
  const priv = carryPrivate(d), it = itemOf(d);
  slot("pay", "payMethod", v.pay, !!v.pay && !priv && String(d.source || "").trim() === String(v.source || "").trim() && !isFaceSource(d)); // F2d: only the same Where from, never a face source
  slot("biz", "biz", true, !!v.biz && sellerOn() && !priv);
  const b = v.boxId && typeof getBox === "function" ? getBox(v.boxId) : null; // a deleted box is gone from here
  const boxOk = !!b && (!v.item || v.item === it) && !d.albumId && b.type !== "pocket" && b.type !== "yearset" && (b.type !== "dealer" || (sellerOn() && !priv));
  slot("box", "boxId", v.boxId, boxOk,
    () => { d.boxRow = ""; d.boxSlot = ""; d.boxTray = ""; d._boxFor = d.boxId; d._spotAsk = "loose"; }, // in the box, no numbered spot
    () => { d.boxRow = ""; d.boxSlot = ""; d.boxTray = ""; delete d._boxFor; delete d._spotAsk; });
  const bar = it === "bullion" && ["Bar", "Round", "Junk"].includes(d.bShape), junk = it === "coin" && isJunk(d) && d.metal === "Silver";
  const metal = bar ? bullionMetal(d) : "Silver";
  slot("stack", "stack", v.stack, !!v.stack && (bar || junk) && !d.albumId && v.metal === metal && stackNames().includes(v.stack));
}
// You chose something yourself: that field is yours from now on.
function carryOff(d, ...keys) { const k = d && d._carry; if (k && k.off) keys.forEach((x) => { k.off[x] = 1; delete k.put[x]; }); }
function carrySourceTouched(d) { if (d._carry) delete d._carry.s; delete d._circ; }
// F2: the album of the last coin is offered as a button, never filled in (never-break rule 1).
function sameAlbumButton(d) {
  const v = d._isNew && d._carry && d._carry.v;
  if (!v || !v.albumId || d.albumId || d._replaces || d._copiedFrom || itemOf(d) !== "coin") return "";
  const a = getAlbum(v.albumId);
  if (!a || a.inherited || (d.typeId && !albumHasType(a, d.typeId))) return "";
  return `<div class="f"><button type="button" class="chip" id="sameAlbum" data-act="sameAlbum">Same album: ${esc(albumTitle(a))}</button></div>`;
}
// F2e: Simple mode's Add coin form has no Holder and Kept in section, so Kept in sits under Where from.
const simpleKeptRow = (d) => (levelKey() === "simple" && d._isNew ? `<div id="simpleKept">${keptInFields(d)}</div>` : "");
// Date bought is never filled in. It copies only when you tap this.
function sameDateButton(d) {
  const v = d._isNew && d._carry && d._carry.v;
  if (!v || !v.date || d.acquired || isInherited(d)) return "";
  const nice = new Date(v.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `<button type="button" class="chip" id="sameDate" data-act="sameDate">Same date as last coin (${esc(nice)})</button>`;
}
function openCoinForm(id, noCarry) {
  if (typeof fixup !== "undefined" && fixup.on && !fixup.opening) fixup.on = false; // the Needs Attention run only continues for coins the run itself opened (Fix them button)
  const existing = id ? getCoin(id) : null;
  draft = existing ? JSON.parse(JSON.stringify(existing)) : blankCoin();
  draft._isNew = !existing;
  draftBase = existing ? { id: existing.id, json: JSON.stringify(existing) } : null;
  restoredId = "";
  if (!existing) { // quick-add: Same as last
    const v = noCarry ? null : lastCarry();
    draft.source = v ? carrySource(v.source) : "";
    draft._lastHolder = v ? v.holder || "" : "";
    draft._carry = v ? { s: draft.source ? 1 : 0, v, off: {}, put: {} } : {};
  }
  if (!existing) draft._open = { ...carryOpen };
  draft._newAlbum = { brand: "Whitman", number: "" };
  draft._status = statusKey(draft);
  draft._goneReason = (draft.gone && draft.gone.reason) || "";
  draft._goneDate = (draft.gone && draft.gone.date) || "";
  if (!Array.isArray(draft.receiptPhotos)) draft.receiptPhotos = [];
  renderCoinForm();
}
// "Fill in" on a coin's Missing banner: open the folded section holding the first missing field, scroll to it and put the cursor there.
const FILL_FIELD = { cost: "paid", grade: "grade", weight: "oz", year: "year", value: "value" };
function focusFormField(what) {
  const f = FILL_FIELD[what]; if (!f) return;
  const el = document.querySelector(`[data-f="${f}"]`); if (!el) return;
  for (let p = el.parentElement; p; p = p.parentElement) if (p.tagName === "DETAILS") { p.open = true; if (p.dataset.sec && draft) draft._open = { ...(draft._open || {}), [p.dataset.sec]: true }; }
  el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true });
}
// Price paid for a new coin from a free or face-value source: Gift is $0, Pocket change / Coin roll hunting / Bank roll are face (you paid face at the bank). Only fills a blank or an earlier auto-fill.
function autoPaid(d) {
  if (!(d.paid === "" || d.paid == null || d.paid === d._paidAuto)) return; // a price you typed is never touched
  if (!d._isNew && !isFaceSource(d) && !d._paidAuto) return; // editing: only a blank price is filled, and only with face value (R12-9)
  const v = String(d.source || "").trim().toLowerCase();
  const p = v === "gift" ? "0" : isFaceSource(d) && faceEach(d) != null ? moneyStr(faceEach(d)) : "";
  if (p !== "") { d.paid = p; d._paidAuto = p; }
  else if (d._paidAuto && d.paid === d._paidAuto) { d.paid = ""; delete d._paidAuto; }
}
function sourceOptions() {
  const known = new Set(SOURCE_DEFAULTS.map((x) => x.toLowerCase()));
  return [...new Set([...SOURCE_DEFAULTS, ...allCoins().map((c) => (c.source || "").trim()).filter((x) => x && !known.has(x.toLowerCase()))])];
}
// Picking where a coin came from (the Source list or a chip): sets the source and a matching "Paid with" on a new coin.
function applySourceKind(d, v) {
  d._sourceKind = v;
  d.source = v === "Other" ? "" : v;
  if (v !== "Coin Show") delete d.boughtShowId; // a show only belongs with Where from = Coin Show
  if (isInherited(d) && !d.inhId && typeof inhDefaultId === "function") d.inhId = inhDefaultId(); // Inherited fills in the default inheritance
  // Paid with fills itself on a new coin (still editable): online platforms → Card, Coin Show → Cash.
  const auto = ["eBay", "Whatnot", "U.S. Mint", "Online dealer"].includes(v) ? "Card" : v === "Coin Show" ? "Cash" : "";
  autoPaid(d); // Gift fills $0; Pocket change, Coin roll hunting and Bank roll fill face value (still editable)
  const carried = d._carry && d._carry.put && d._carry.put.pay; // a carried Paid with steps aside for the one that goes with this source
  if (d._isNew && auto && (!d.payMethod || d.payMethod === d._payAuto || d.payMethod === carried)) { d.payMethod = auto; d._payAuto = auto; carryOff(d, "pay"); }
}
// "Where from" chips right after Grade: the three most used, then Inherited, then More… (opens the full list under Purchase details).
// "Bought at this show": under Where from → Coin Show, once a show exists. Picking one fills the date acquired.
function boughtShowField(d) {
  if (d._sourceKind !== "Coin Show" || typeof showsOn !== "function" || !showsOn() || typeof allShows !== "function" || !allShows().length) return "";
  return `<label class="f"><span>Which show?</span><select data-f="boughtShowId" data-rerender><option value="">No show picked</option>${allShows().map((s) => `<option value="${esc(s.id)}" ${d.boughtShowId === s.id ? "selected" : ""}>${esc(s.name)} · ${esc(showDates(s))}</option>`).join("")}</select></label>`;
}
// Nothing is carried over silently: what was filled in from the last coin shows at the top of the form, one tap to clear.
function carryChips(d) {
  const cs = [], k = d._isNew && d._carry;
  if (k) {
    const put = k.put || {}, has = (key, field) => put[key] !== undefined && d[field] === put[key];
    if (k.s && d.source && k.v && d.source === k.v.source) cs.push(["source", "Where from: " + d.source]);
    else if (d._circ && d._circ.s && d.source === "Pocket change") cs.push(["source", "Where from: Pocket change", true]); // Circulated replaced a carried one
    if (has("pay", "payMethod")) cs.push(["pay", "Paid with: " + d.payMethod]);
    if (has("box", "boxId")) cs.push(["box", "Kept in: " + boxPathName(getBox(d.boxId))]);
    if (has("stack", "stack")) cs.push(["stack", "Kept in: " + d.stack]);
    if (has("biz", "biz")) cs.push(["biz", "Business"]);
    if (!d.holder && !d.albumId && d.gradeMode !== "cert" && !isProofGrade(d.grade) && normHolder(d._lastHolder)) cs.push(["holder", "Holder: " + normHolder(d._lastHolder)]);
  }
  const head = cs.some((x) => !x[2]) ? `<span class="muted small">Same as your last coin (tap to clear)</span>` : "";
  return `<div id="carryBox">${cs.length ? `<div class="f">${head}<div class="chips wrap" style="flex-wrap:wrap">${cs.map(([key, t, own]) => `<button type="button" class="chip on" data-act="carryClear" data-k="${key}" aria-label="Clear ${esc(t)}">${own ? "" : "Same as last: "}${esc(t)} ✕</button>`).join("")}</div></div>` : ""}</div>`;
}
function sourceChips(d) {
  const counts = {};
  allCoins().forEach((c) => { const s = (c.source || "").trim(); if (s && s !== "Inherited") counts[s] = (counts[s] || 0) + 1; });
  const common = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 3);
  ["Coin Shop", "Coin Show", "eBay"].forEach((x) => { if (common.length < 3 && !common.includes(x)) common.push(x); });
  const inCard = typeof fixCardOn === "function" && fixCardOn(d) && fixup.card.need.includes("where from"); // step 49c: Same as last + 3 recent
  const last = inCard ? (fixup.lastSrc || settings().lastSource || "").trim() : "";
  if (inCard) {
    const recent = [...new Set(allCoins().filter((c) => c.source && c.source !== "Inherited" && c.source !== last).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map((c) => c.source.trim()))].slice(0, 3);
    common.splice(0, common.length, ...(last && last !== "Inherited" ? [last] : []), ...recent);
    ["Coin Shop", "Coin Show", "eBay"].forEach((x) => { if (common.length < 3 && !common.includes(x)) common.push(x); });
  }
  const names = inCard ? [...common] : [...common, "Inherited"]; // Inherited last, so a buyer does not tap it by mistake (it blocks selling)
  if (d._srcMore) sourceOptions().forEach((x) => { if (!names.includes(x)) names.push(x); }); // More…: every source in the list shows as a chip
  const cur = d._sourceKind;
  if (cur && cur !== "Other" && !names.includes(cur)) names.push(cur); // a chosen source stays visible
  return `<div class="f"><span>Where from <span class="muted small">(optional)</span></span><div class="chips wrap src-chips" style="flex-wrap:wrap">${names.map((n) => `<button type="button" class="chip ${cur === n ? "on" : ""}" data-act="srcChip" data-v="${esc(n)}" aria-pressed="${cur === n}">${inCard && n === last ? "Same as last: " : ""}${esc(n)}</button>`).join("")}<button type="button" class="chip" data-act="srcChip" data-v="__more">${d._srcMore ? "Fewer" : "More…"}</button></div>${boughtShowField(d)}${typeof acqCutNote === "function" ? acqCutNote(d) : ""}${typeof inhFields === "function" ? inhFields(d) : ""}${typeof origAlbumField === "function" ? origAlbumField(d) : ""}</div>`;
}
// First render of a coin: figure out whether its saved source is a known choice or custom text.
function initSourceKind(d) {
  if (d._sourceKind !== undefined) return;
  const canon = SOURCE_DEFAULTS.find((x) => x.toLowerCase() === (d.source || "").trim().toLowerCase()); // "Coin shop" saved before → "Coin Shop"
  if (canon) d.source = canon;
  if (d._isNew && isInherited(d) && !d.inhId && typeof inhDefaultId === "function") d.inhId = inhDefaultId();
  d._sourceKind = !d.source ? "" : sourceOptions().includes(d.source) ? d.source : "Other";
}
// Mint marks offered for a type. Proofs have their own list: e.g. West Point (W) proofs of Silver Eagles.
function proofMintsOf(t) {
  if (t.proofMints) return t.proofMints;
  return t.end < 1968 ? ["P"] : t.start >= 1968 ? ["S"] : ["P", "S"]; // US proofs moved from Philadelphia to San Francisco in 1968
}
// Step 4c: the mint dropdown. Blank = "Pick a mint…" only where more than one mint struck that year; otherwise it reads No mint mark.
// "-" is the form's word for No mint mark picked on purpose (saved as a blank mint plus mintOk). "?" is Can't tell.
const mintShown = (d) => (d.mint ? d.mint : d.mintOk || !mintOpen(d) ? "-" : "");
function mintOptions(mints, d) {
  const cur = mintShown(d), opts = [["", "Pick a mint\u2026"], ["-", "No mint mark (Philadelphia)"], ...mints.filter((m) => m && m !== CANT_TELL).map((m) => [m, m === "P" ? "P (only if the coin shows a P)" : m]), [CANT_TELL, "Can't tell"]];
  return opts.map(([v, txt]) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(txt)}</option>`).join("");
}
// Turns the dropdown's answer into what is saved.
function setMintPick(d, v) {
  if (v === "-") { d.mint = ""; d.mintOk = true; } else { d.mint = v || ""; delete d.mintOk; }
}
function mintChoices(t, proof) {
  if (!t) return MINTS;
  const ms = proof ? proofMintsOf(t) : t.mints;
  return ["", ...ms.filter((m) => m !== "P"), ...(!proof && ms.includes("P") ? ["P"] : [])];
}
// Closed-by-default section. It stays open (or closed) as you left it, even when the form redraws.
function sec(key, title, body, hasData) {
  if (typeof levelHidesSection === "function" && levelHidesSection(key)) return ""; // Simple level, new coin
  const o = draft._open && draft._open[key];
  const open = o !== undefined ? o : !!hasData && !draft._isNew; // new coins start with every section closed
  return `<details data-sec="${key}" ${open ? "open" : ""}><summary>${title}</summary>${body}</details>`;
}
function whatPicker() {
  return openSheet(`<div class="sheet-head"><h2>Add coin</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
  ${store.mode === "snapshot" ? `<div class="banner" style="margin:0 0 6px">Try it out. This copy doesn't save, so coins added here disappear when the page is closed.</div>` : ""}
  <div class="f"><span>What is it?</span></div>
  <button type="button" class="btn block what-btn" data-act="what" data-v="us"><b>US coin</b><small>Cent to dollar, plus U.S. Eagles and Buffalos</small></button>
  <button type="button" class="btn block what-btn" data-act="what" data-v="set"><b>Proof or mint set</b><small>One entry for the whole set</small></button>
  <button type="button" class="btn block what-btn" data-act="what" data-v="roll"><b>Roll of coins</b><small>Bank roll, tube or mint-sealed roll</small></button>
  <button type="button" class="btn block what-btn" data-act="what" data-v="junk"><b>Junk silver (90%, 40%, 35%)</b><small>Type the face value, like $20 of dimes</small></button>
  <button type="button" class="btn block what-btn" data-act="what" data-v="bullion"><b>Bar, round, gold note or other bullion</b><small>Silver, gold or platinum that goes in a stack</small></button>
  <button type="button" class="btn block what-btn" data-act="what" data-v="other"><b>Medal, token or foreign coin</b><small>Anything that isn't a regular US coin</small></button>`, "sheet-75");
}
// 52k: a redraw of the same coin's form stays put (the box you just used keeps its spot on screen). Opening the form or leaving "What is it?" starts at the top.
let lastUsed = null;
["pointerdown", "focusin", "change"].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest("#coinForm")) lastUsed = e.target.closest("input,select,textarea,button,label,summary") || e.target; }, true));
const usedKey = (el) => el.tagName + [...el.attributes].filter((a) => a.name.startsWith("data-") || a.name === "id" || a.name === "type" && el.tagName === "INPUT").map((a) => "[" + a.name + '="' + CSS.escape(a.value) + '"]').join("");
function formPlace() {
  const sh = $("#sheet .sheet"), f = $("#coinForm");
  if ($("#sheet").hidden || !sh || !f || !draft || f.dataset.coin !== String(draft.id)) return null;
  const at = { y: sh.scrollTop }, el = lastUsed;
  if (el && f.contains(el)) {
    const top = el.getBoundingClientRect().top - sh.getBoundingClientRect().top;
    if (top >= 0 && top < sh.clientHeight) { at.key = usedKey(el); at.n = [...f.querySelectorAll(at.key)].indexOf(el); at.top = top; }
  }
  return at;
}
// 12-18: the Lincoln wheat note talks about 1943 and 1922 only; on any other year (1955...) it just confuses, so show each sentence only for its own year. Other types keep their whole note.
function typeNoteFor(t, year) {
  const y = String(year || "").trim();
  if (t.id !== "lincoln-wheat" || !/^\d{4}$/.test(y)) return t.note;
  return t.note.split(/(?<=\.)\s+/).filter((x) => { const ys = x.match(/\b(19\d\d)\b/g); return !ys || ys.includes(y); }).join(" ");
}
function renderCoinForm() {
  if (draft) bicentSync(draft); // R13-9: 1976-S silver follows the variety (and the Proof switch)
  const at = formPlace();
  drawCoinForm();
  const sh = at && $("#sheet .sheet");
  if (!sh) return;
  sh.scrollTop = at.y;
  const el = at.key && $("#coinForm") && $("#coinForm").querySelectorAll(at.key)[at.n];
  if (el && el.offsetParent) { sh.scrollTop += el.getBoundingClientRect().top - sh.getBoundingClientRect().top - at.top; lastUsed = el; }
}
// Back from "+ Add storage…": land on Kept in, where you left.
function showKeptIn() { const el = $("#coinForm [data-kept]"); if (el) el.scrollIntoView({ block: "center" }); }
function drawCoinForm() {
  if (typeof wordsReset === "function") wordsReset(); // the form redraws often; keep its ⓘ help
  stashDraft();
  const d = draft;
  const it = itemOf(d);
  const noun = it === "set" ? "set" : it === "roll" ? "roll" : it === "bullion" ? bullionNoun(d) : "coin";
  const saveWord = !d._isNew ? (typeof fixup !== "undefined" && fixup.on && (fixup.list || !fixup.album) ? "Save + next" : "Save changes") : noun === "coin" ? "Add coin" : "Save " + noun; // 30b: name what's being added
  if (d._isNew && !d.typeId && !d.typeName && !d._what) return whatPicker();
  carrySettle(d); // item type, album spot, Inherited and the rest are re-checked on every redraw
  document.querySelectorAll(`#coinForm[data-coin="${CSS.escape(String(d.id))}"] details[data-sec]`).forEach((x) => { (d._open = d._open || {})[x.dataset.sec] = x.open; }); // keep sections as you left them
  if (d._isNew) carryOpen = { ...d._open }; // the next new coin starts with the same sections open (R5-14)
  const t = TYPE_BY_ID[d.typeId];
  const other = it !== "bullion" && (d._isNew && !d.typeId && d._what === "other" || !d._isNew && !t);
  if (d.grade && d.grade !== "Other") d._proof = isProofGrade(d.grade); // a grade that's set decides the switch
  else if (d._proof === undefined) d._proof = false;
  const mints = mintChoices(t, d._proof).concat(d.mint && !mintChoices(t, d._proof).includes(d.mint) ? [d.mint] : []); // keep an older saved mint visible
  const grades = (d.gradeMode === "cert" ? CERT_GRADES : GRADES).filter((g) => isProofGrade(g) === !!d._proof);
  const melt = meltEach(d);
  initSourceKind(d);
  const h = formHolder(d);
  const yearFirst = d._isNew && it === "coin"; // new coins: type the year first (idea 77); it narrows the type list
  const typeBlock = !d._isNew && !typeEditable(d)
    ? `<div class="f"><span>Coin type</span><div class="locked-type"><b>${esc(t ? t.name : d.typeName || "Custom coin")}</b>${d.denom ? ` <span class="muted small">${esc(d.denom)}</span>` : ""}</div>
      <div class="hint">The coin type can't change once a coin is saved. <button type="button" class="link-btn" data-act="retype">Wrong type? Re-add it</button>. Everything else is copied, and you can undo.${d.albumId ? " You'll need to put it back in its album spot." : ""}</div></div>`
    : other
      ? `${otherPicker(d)}${d._isNew ? "" : `<div class="hint">You typed this coin type yourself, so you can fix it here. The ID number, photos and where it is kept stay the same.</div>`}<label class="f"><span>Kind</span><select data-f="family" data-rerender><option value="">Choose…</option>${OTHER_KINDS.map((k) => `<option ${d.family === k ? "selected" : ""}>${k}</option>`).join("")}</select></label>${d.family === "Foreign coin" ? `<div class="hint">${esc(BULLION_RULE)}</div>` : ""}
      <div class="grid2">
      <label class="f"><span>What is it called?</span><input type="text" data-f="typeName" value="${esc(d.typeName)}" placeholder="e.g. Casino token"></label>
      <label class="f"><span>Face value</span><input type="text" data-f="denom" value="${esc(d.denom)}" placeholder="$1"></label></div>`
      : `<div class="f typeahead"><span>${yearFirst ? "What do you have?" : "Coin type"}</span>
      <input type="search" id="typeSearch" placeholder="${yearFirst ? "e.g. 1885 CC Morgan" : "Search by name, e.g. Morgan"}" value="${esc(pickedText(d) || (t ? t.name : d._typeQ || ""))}">
      <div class="ta-list" id="typeList" hidden></div>
      <div class="hint"><button type="button" class="link-btn" data-act="what" data-v="other">Can't find it? Type it yourself</button></div>
    </div>`;
  openSheet(`<div class="sheet-head"><h2>${d._isNew ? (d._stay ? "Add coin to album" : "Add " + noun) : "Edit " + noun}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
  ${store.mode === "snapshot" ? `<div class="banner" style="margin:0 0 6px">Try it out. This copy doesn't save, so coins added here disappear when the page is closed.</div>` : ""}
  ${typeof fixupBar === "function" ? fixupBar(d) : ""}
  <form id="coinForm" data-coin="${esc(d.id)}" autocomplete="off">
    ${d.otherInSpot && d.albumId && getAlbum(d.albumId) ? `<div class="hint" id="otherSpotNote">Something else in the ${esc(otherSpotName(d))} spot of ${esc(albumTitle(getAlbum(d.albumId)))}. It keeps its own type; the spot still counts as missing.</div>` : ""}
    ${typeof blankSpotOf === "function" && blankSpotOf(d) ? `<div class="hint" id="blankSpotNote">Going in a blank spot of ${esc(albumTitle(getAlbum(d.albumId)))}. Any coin fits${d.typeId && !albumHasType(getAlbum(d.albumId), d.typeId) ? `. <b style="color:var(--bad)">Heads up:</b> this album isn't for this coin type; it goes in the blank spot anyway` : ""}.</div>` : ""}
    ${d._isNew && d._forPurchase ? `<div class="hint" style="margin-top:0">Not a ${d._what === "us" ? "US coin" : "match"}? <button type="button" class="link-btn" data-act="whatAgain">Choose what it is</button></div>` : ""}
    ${carryChips(d)}${sameAlbumButton(d)}
    ${d._isNew && d._copiedFrom ? `<div class="hint" id="copiedNote">Copied from <b>${esc(d._copiedFrom)}</b>. Change what is different, then add it. Photos, notes, the ID number and the album spot start empty; tax, shipping and fees are not copied.</div>` : ""}
    ${d._isNew && !d._replaces && !d._copiedFrom ? `<div class="hint" id="blankHint">Any field can be left blank. Fill in what you know; you can add the rest later.</div>` : ""}
    ${d._replaces ? `<div class="hint" id="readdNote">Copied from your old entry: year, grade, price, photos and notes. Album spot and variety are cleared. The old entry goes to Recently deleted.</div>` : ""}
    ${d._isNew && !other && it === "coin" && SHOW_PHOTO_FILL ? (store.mode === "demo" && typeof demoFillCard === "function" ? demoFillCard(d) : sampleApi ? photoFillButton(d) : "") : ""}
    ${it === "bullion" ? bullionTopHtml(d) : it === "set" ? setTopHtml(d) : `${yearFirst ? typeBlock + yearFirstHtml(d, t) : typeBlock}
    ${t && t.note ? (typeNoteFor(t, d.year) ? `<div class="hint">${esc(typeNoteFor(t, d.year))}</div>` : "") : ""}
    <div class="grid2">
      ${yearFirst ? "" : `<label class="f"><span>Year</span><input type="text" inputmode="numeric" autocomplete="off" data-f="year" value="${esc(yearShown(d))}" placeholder="${t ? t.start + "–" + typeLastYear(t) : "1921"}"></label>`}
      ${other ? "" : `<label class="f"><span>Mint mark</span><select data-f="mint">${mintOptions(mints, d)}</select></label>`}
    </div>
    ${yearFirst ? "" : `<div class="hint" id="yearHint" style="color:var(--bad)">${esc(yearProblem(d.typeId, d.year, "coin"))}</div><div id="yearPick" class="chips" style="flex-wrap:wrap">${yearPickHtml(d)}</div>`}`}
    ${it === "roll" ? rollFields(d) : ""}

    ${it !== "coin" ? "" : `<fieldset><legend>Grade ${wi("rawslab")}</legend>
      <div class="seg"><button type="button" data-act="gmode" data-v="raw" class="${d.gradeMode === "raw" ? "on" : ""}">Raw</button><button type="button" data-act="gmode" data-v="cert" class="${d.gradeMode === "cert" ? "on" : ""}">Certified</button></div>
      <div class="hint" id="rawHint">${d.gradeMode === "cert" ? "Certified: sealed in a hard plastic holder by a grading service like PCGS or NGC." : "Raw: loose, not in a sealed grading holder. Pick this if you graded it yourself."}</div>
      ${d.gradeMode === "cert" ? `<div class="grid2">
        <label class="f"><span>Grading service</span><select data-f="service" data-rerender>${SERVICES.map((s) => `<option ${d.service === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        <label class="f"><span>Cert number</span><input type="text" inputmode="numeric" data-f="cert" value="${esc(d.cert)}"></label></div>
        ${d.service === "Other" ? `<label class="f"><span>Service name</span><input type="text" data-f="customService" value="${esc(d.customService)}"></label>` : ""}
        <div class="grid2"><label class="f"><span>CAC sticker</span><select data-f="cac"><option value="">None</option><option ${d.cac === "Green" ? "selected" : ""}>Green</option><option ${d.cac === "Gold" ? "selected" : ""}>Gold</option></select></label>
        <label class="f"><span>Catalog number (optional)</span><input type="text" data-f="catNo" value="${esc(d.catNo || "")}" placeholder="From the label, e.g. 7172" maxlength="20"></label></div>
        <div class="hint">The ${d.service === "NGC" ? "NGC" : "PCGS"} coin number printed on the slab's label. Later it opens this exact coin in the visual grading guide.</div>` : ""}
      <label class="switch"><span>Proof<div class="small muted">Mirror-finish coin made for collectors. Shows proof grades (PR) and the mints that struck proofs.</div></span><input type="checkbox" data-act="toggleProof" ${d._proof ? "checked" : ""}></label>
      ${!d.grade ? (quickCoinOk(d) ? `<label class="switch"><span>Circulated (not graded)<div class="small muted">An everyday coin from pocket change or a roll. No grade needed; valued at face. Sets Where from to Pocket change, unless you picked one yourself or it carried a roll.</div></span><input type="checkbox" data-act="circTick" ${d.noGrade ? "checked" : ""}></label>` : `<label class="switch"><span>Can't grade this one<div class="small muted">For common worn coins. They stop showing under Needs info.</div></span><input type="checkbox" data-fcheck="noGrade" ${d.noGrade ? "checked" : ""}></label>`) : ""}
      <div class="grade-row${pickedText(d) && !d.grade ? " next-up" : ""}">
      <label class="f"><span>${d.gradeMode === "cert" ? "Grade on the holder" : "My estimated grade"}</span>
        <select data-f="grade" data-rerender><option value="">Choose…</option>${grades.map((g) => `<option value="${g}" ${d.grade === g ? "selected" : ""}>${gradeWord(g)}</option>`).join("")}<option value="Other" ${d.grade === "Other" ? "selected" : ""}>Other…</option></select></label>
      ${d.gradeMode === "cert" ? `<label class="plus-box"><input type="checkbox" aria-label="Plus (+) on the label" data-fcheck="plus" ${d.plus ? "checked" : ""}><b>+</b></label>` : ""}</div>
      ${gradeTagFields(d)}
      <div class="hint" id="useValue" ${useValueText(d) ? "" : "hidden"}>${esc(useValueText(d))}</div>
      ${d.gradeMode === "cert" ? `<div class="hint">Tick + if the label shows a plus. The value still uses the grade without it.</div>` : ""}
      <div class="hint">Not sure of the grade? Compare your coin with photos: <a id="pcgsLink" href="${esc(photoGuideUrl(d))}" target="_blank" rel="noopener">${esc(photoGuideText(d))} ↗</a></div>
      ${describedField(d)}
      ${d.grade === "Other" ? `<label class="f"><span>Custom grade</span><input type="text" data-f="customGrade" value="${esc(d.customGrade)}" placeholder="e.g. VF details, cleaned"></label>` : ""}
      ${isJunk(d) ? `<div class="hint">Junk coins are valued at melt.</div>` : ""}
      ${it === "coin" && (d.typeName || d.year) ? `<div class="hint"><a id="ebayLink" href="${esc(ebayUrl(d))}" target="_blank" rel="noopener">Check eBay sold ↗</a></div>` : ""}
      ${bookFactRows(d.typeId, "fbl") && !isProofGrade(d.grade) ? `<label class="switch"><span>${d.typeId === "mercury-dime" ? "Full Bands (FB)" : "Full Bell Lines (FBL)"}<div class="small muted">${d.typeId === "mercury-dime" ? "The horizontal bands across the fasces on the back are fully split and complete." : "All the lines on the Liberty Bell are complete."}</div></span><input type="checkbox" data-fcheck="fbl" ${d.fbl ? "checked" : ""}></label>` : ""}
      ${d.gradeMode !== "cert" ? `<label class="switch"><span>In original Mint packaging (OGP)<div class="small muted">Still in the box or holder the U.S. Mint sold it in.</div></span><input type="checkbox" data-fcheck="ogp" ${d.ogp ? "checked" : ""}></label>` : ""}
      <label class="switch"><span>Toned<div class="small muted">Natural color on the surface (golden, rainbow). A note for you; the value doesn't change.</div></span><input type="checkbox" data-fcheck="toned" ${d.toned ? "checked" : ""}></label>
      <div id="smsBox">${smsField(d)}</div>
      <div id="varietyBox">${varietyField(d)}</div>
    </fieldset>`}

    ${sourceChips(d)}${simpleKeptRow(d)}
    <label class="f"><span>Keeping for (optional)</span><input type="text" data-f="keepFor" data-suggest="keepFor" autocomplete="off" value="${esc(d.keepFor || "")}" placeholder="e.g. a family member" maxlength="40"></label>
    <div class="hint">\u{1F512} Locked: it can't go For sale, and Mark as sold asks first. It still counts in your totals.</div>
    ${purchaseFields(d)}

    ${sec("worth", "Value", `<div class="grid2">
      <label class="f"><span>Value${eachWord(d)}</span><input type="number" inputmode="decimal" step="any" data-f="value" value="${esc(isJunk(d) ? "" : d.value)}" placeholder="${isJunk(d) ? "melt" : "$"}" ${isJunk(d) ? "disabled" : ""}></label>
      ${valueFromField(d)}
    </div>
    ${compareFields(d)}
    <div class="hint" id="bookHint">${esc(bookHintText(d))}</div>`, d.value || d.valueFrom === "melt" || (d.compare || []).length)}

    ${sec("holder", (it === "set" ? "Packaging and Kept in" : "Holder and Kept in") + (h ? ` <span class="muted small">· ${esc(h)}</span>` : ""), `${keptInFields(d)}
    ${d.albumId === "__new" ? `<div class="grid2">
      <label class="f"><span>Brand</span><select data-na="brand">${ALBUM_BRANDS.map((b) => `<option ${d._newAlbum.brand === b ? "selected" : ""}>${b}</option>`).join("")}</select></label>
      <label class="f"><span>${d._newAlbum.brand === "Other" ? "Album name" : "Album number"}</span><input type="text" data-na="number" value="${esc(d._newAlbum.number)}" placeholder="${d._newAlbum.brand === "Dansco" ? "7070" : d._newAlbum.brand === "Whitman" ? "e.g. 9128" : "My Morgans"}"></label></div>
      ${d._newAlbum.brand === "Other" ? `<label class="f"><span>Spine color</span><select data-na="color">${BOX_COLORS.filter((x) => x[0] !== "clear").map((x) => `<option value="${x[0]}" ${(d._newAlbum.color || "red") === x[0] ? "selected" : ""}>${x[1]}</option>`).join("")}</select></label>` : ""}
      <div class="hint">Makes a virtual album for this coin type with every date and mint mark. Change its name or date range later with Edit album on the album's page.</div>` : ""}
    ${holderFields(d)}`, d.albumId || d.holder || d.coa || d.packaging || d.stack || d.boxId)}

    ${sec("notes", "Notes", `<label class="f"><span>Notes</span><textarea data-f="notes">${esc(d.notes)}</textarea></label>`, d.notes)}

    ${typeof manyField === "function" ? manyField(d) : ""}
    ${it === "coin" ? errorFields(d) : ""}

    <details data-sec="more" ${(draft._open && draft._open.more) ? "open" : ""}><summary>More details</summary>
    ${sec("value", "Quantity and metal", `<div class="grid2">
      <label class="f"><span>Quantity</span><input type="number" inputmode="numeric" min="1" data-f="qty" value="${esc(d.qty)}"></label>
    </div>
    ${it === "bullion" ? "" : `<div class="grid2">
      ${it === "set" ? "" : `<label class="f"><span>Metal</span><select data-f="metal" data-rerender><option value="">Choose…</option>${METALS.map((m) => `<option ${d.metal === m ? "selected" : ""}>${m}</option>`).join("")}</select></label>`}
      <label class="f"><span>${it === "set" ? "Silver in the set (oz)" : it === "roll" ? "Metal content per coin (oz)" : "Metal content (oz)"}</span><input type="number" inputmode="decimal" step="any" data-f="oz" value="${esc(d.oz)}" placeholder="Pure ounces"></label>
    </div>`}
    ${other ? gramsHelper(d) : ""}
    <div class="hint" id="meltHint">${esc(meltHintText(d))}</div>`, num(d.qty) > 1 || (other && d.metal) || (typeof manyOn === "function" && manyOn(d)))}

    ${sec("status", "Status" + (d._status && d._status !== "owned" ? ` <span class="muted small">· ${esc(STATUS_TEXT[d._status] || "")}</span>` : ""), statusFields(d), (d._status && d._status !== "owned") || d.upgrade || d.status === "sold")}

    ${sec("photos", `Photos (${(d.photos || []).length})`, `<div class="photos">${(d.photos || []).map((p, i) => `<div class="ph"><img src="${esc(photoSrc(p))}" alt=""><button type="button" class="rm" data-act="rmPhoto" data-i="${i}" aria-label="Remove photo">✕</button>${(d.photos || []).length > 1 ? (i ? `<button type="button" class="main-btn" data-act="mainPhoto" data-i="${i}">Use as main</button>` : `<span class="main-tag">Main</span>`) : ""}</div>`).join("")}</div>
      <label class="btn file-btn" style="display:inline-block;margin-top:10px">Add photos<input type="file" accept="image/*" multiple id="photoInput"></label>
      <div class="hint" id="photoHint">${store.mode === "db" && !assetsApi ? "Photos can't be saved from this view." : ""}</div>`, (d.photos || []).length)}

    ${sec("label", "Label and ID", `<label class="f"><span>Label</span><input type="text" id="labelInput" data-f="label" value="${esc(d.labelEdited ? d.label : datedName(d, autoLabel(d)))}"></label>
      <div class="hint">Fills in as date-mint mark, coin type, denomination. Type over it to use your own.${d.labelEdited ? ` <button type="button" class="link-btn" data-act="resetLabel">Use automatic label</button>` : ""}</div>
      ${typeof idStyle === "function" && idStyle() === "off" ? `<label class="f"><span>ID or flip label (optional)</span><input type="text" data-f="cid" maxlength="40" autocapitalize="off" value="${esc(d.cid || "")}"></label>` : d._isNew && typeof nextIdPreview === "function" ? `<div class="hint">ID: next is <b>${esc(nextIdPreview(d))}</b>. You can change it on the coin's page after saving.</div>` : ""}`, d.notes || d.labelEdited || (typeof idStyle === "function" && idStyle() === "off"))}

    </details>

    <div class="btn-row">
      <button type="submit" class="btn primary" id="coinSave" data-word="${esc(saveWord)}">${typeof manyOn === "function" && manyOn(d) ? "Add " + manyCount(d) + " coins" : saveWord}</button>
      <button type="button" class="btn" data-act="closeSheet">Cancel</button>
    </div>
  </form>`, d._short ? "sheet-75" : "");
  refreshFormHints();
  if (typeof fixCardLayout === "function") fixCardLayout();
}

// Status picker. Sold is set with Mark as sold on the coin's page.
function statusFields(d) {
  if (d.status === "sold") return `<div class="hint">Status: <b>Sold</b>. To change it, use Edit sale or Move back to collection on the coin's page.</div>`;
  const inh = isInherited(d);
  if (inh && d._status === "forsale") d._status = "owned";
  const opts = ["owned", "coming", "forsale", "gone"].filter((k) => !(k === "forsale" && inh));
  return `<div class="grid2">
      <label class="f"><span>Status</span><select data-f="_status" data-rerender>${opts.map((k) => `<option value="${k}" ${d._status === k ? "selected" : ""}>${STATUS_TEXT[k]}</option>`).join("")}</select></label>
      <label class="switch" style="align-self:end"><span>Upgrade wanted<div class="small muted">You'd like a nicer one</div></span><input type="checkbox" data-fcheck="upgrade" ${d.upgrade ? "checked" : ""}></label>
    </div>
    <label class="f"><span>Group <span class="muted small">(optional)</span></span><input type="text" data-f="group" list="groupList" value="${esc(d.group || "")}" placeholder="${esc(isInherited(d) ? "Inherited" : "My collection")}"><datalist id="groupList">${[...new Set(["My collection", "Inherited", ...allCoins().map((c) => String(c.group || "").trim()).filter(Boolean)])].map((g) => `<option value="${esc(g)}">`).join("")}</datalist></label>
    ${typeof bizField === "function" ? bizField(d) : ""}
    <div class="hint">${d._status === "coming" ? "Bought or won, not here yet. Counted in your totals." : d._status === "gone" ? "Traded, gifted or lost. Left out of your totals." : inh ? "Inherited coins can't be set to For sale." : ""}</div>
    ${d._status === "forsale" && typeof askField === "function" ? askField(d) : ""}
    ${d._status === "coming" || d.trackNo ? `<div class="grid2">
      <label class="f"><span>Tracking number</span><input type="text" data-f="trackNo" id="trackNo" value="${esc(d.trackNo || "")}" placeholder="Paste it here" maxlength="40" autocapitalize="characters"></label>
      <label class="f"><span>Carrier</span><select data-f="trackCarrier"><option value="">Work it out</option>${CARRIERS.map((x) => `<option ${d.trackCarrier === x ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>
      <button type="button" class="link-btn" data-act="pasteTrack">📋 Paste tracking number</button>` : ""}
    ${d._status === "gone" ? `<div class="grid2">
      <label class="f"><span>What happened?</span><select data-f="_goneReason"><option value="">Choose…</option>${GONE_REASONS.map((x) => `<option ${d._goneReason === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      <label class="f"><span>When</span><input type="date" data-f="_goneDate" value="${esc(d._goneDate || "")}" max="${today()}"></label></div>` : ""}`;
}
function purchaseFields(d) {
  if (isInherited(d) && typeof inhPurchaseFields === "function") return inhPurchaseFields(d); // step 52i: no price of your own, an optional earlier-owner box instead
  const has = d.seller || d.paid || d.acquired || BUY_EXTRAS.some((k) => num(d[k]) != null) || d.payMethod || d.receiptNo || (d.receiptPhotos || []).length || (d.source && !d._isNew);
  const money$ = (k, label) => `<label class="f"><span>${label}</span><input type="number" inputmode="decimal" step="any" min="0" data-f="${k}" value="${esc(d[k] || "")}" placeholder="$"></label>`;
  return sec("purchase", "Purchase details" + (d.source ? ` <span class="muted small">· ${esc(d.source)}</span>` : ""), `${typeof manyPayFields === "function" ? manyPayFields(d) : ""}${typeof lotPayFields === "function" ? lotPayFields(d) : ""}<div class="grid2">
      <label class="f"><span id="paidLbl">${typeof paidLabel === "function" ? paidLabel(d) : "Paid each"}</span><input type="number" inputmode="decimal" step="any" data-f="paid" value="${esc(d.paid)}" placeholder="$"></label>
      <label class="f"><span>${isInherited(d) ? "Date inherited" : "Date acquired"}</span><input type="date" data-f="acquired" value="${esc(d.acquired)}" max="${today()}"></label>
    </div>
    ${typeof acqCutNote === "function" ? acqCutNote(d) : ""}${sameDateButton(d)}
    <label class="f"><span>Source</span><select data-f="_sourceKind" data-rerender><option value="">Choose…</option>${sourceOptions().map((s) => `<option value="${esc(s)}" ${d._sourceKind === s ? "selected" : ""}>${esc(s)}</option>`).join("")}<option value="Other" ${d._sourceKind === "Other" ? "selected" : ""}>Other…</option></select></label>
    ${d._sourceKind === "Coin Shop" ? `<label class="f"><span>Shop or dealer name (optional)</span><input type="text" data-f="seller" data-suggest="seller" autocomplete="off" value="${esc(d.seller || "")}" placeholder="e.g. Main Street Coins" maxlength="60"></label>` : ""}
    ${d._sourceKind === "Other" ? `<label class="f"><span>Where did you get it?</span><input type="text" data-f="source" value="${esc(d.source)}" placeholder="e.g. Grandpa's collection, flea market"></label>` : ""}
    <div class="hint" id="inhHint" ${isInherited(d) ? "" : "hidden"}><span class="dns">Do not sell</span> Inherited coins are marked do-not-sell and aren't counted in gains.</div>
      <div class="grid2">
        ${d._sourceKind === "Coin Shop" ? "" : `<label class="f"><span>Seller</span><input type="text" data-f="seller" data-suggest="seller" autocomplete="off" value="${esc(d.seller || "")}" placeholder="Person or shop" maxlength="60"></label>`}
        <label class="f"><span>Paid with</span><select data-f="payMethod"><option value="">Choose…</option>${PAY_METHODS.concat(d.payMethod && !PAY_METHODS.includes(d.payMethod) ? [d.payMethod] : []).map((x) => `<option ${d.payMethod === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
      </div>
      <div class="grid3">${money$("buyTax", "Tax")}${money$("buyShip", "Shipping")}${money$("buyFees", "Fees")}</div>
      <div class="hint" id="costHint">${costHintText(d)}</div>
      ${typeof coinPurchaseField === "function" ? coinPurchaseField(d) : ""}
      <label class="f"><span>Receipt number</span><input type="text" data-f="receiptNo" value="${esc(d.receiptNo || "")}" placeholder="Order or invoice number" maxlength="60"></label>
      <div class="photos">${(d.receiptPhotos || []).map((p, i) => `<div class="ph"><img src="${esc(photoSrc(p))}" alt=""><button type="button" class="rm" data-act="rmPhoto" data-k="receiptPhotos" data-i="${i}" aria-label="Remove receipt photo">✕</button></div>`).join("")}</div>
      <label class="btn file-btn" style="display:inline-block;margin-top:6px">${(d.receiptPhotos || []).length ? "Add another receipt photo" : "Add receipt photo"}<input type="file" accept="image/*" id="receiptInput"></label>`, has);
}
function costHintText(d) {
  if (typeof lotOn === "function" && lotOn(d)) { // price typed for the whole lot: show the total, not a per-coin guess
    const p = num(d.paid), q = num(d.qty) || 1;
    return p == null ? "Enter the price for the whole lot." : "Total: " + money(r2(p + sum(BUY_EXTRAS, (k) => num(d[k])))) + " for " + q + ". Used for your gains.";
  }
  if (typeof manyOn === "function" && manyOn(d) && num(d.paid) != null) { // several separate coins: the whole group
    const n = manyCount(d), all = r2(num(d.paid) * (d._payMode === "total" ? 1 : n) + sum(BUY_EXTRAS, (k) => num(d[k])));
    return "Total cost: " + money(all) + " for " + n + " coins (" + money(r2(all / n)) + " each). Used for your gains.";
  }
  const c = costOf(d);
  if (c == null) return BUY_EXTRAS.some((k) => num(d[k]) != null) ? "Enter Paid each to see the total cost." : "Tax, shipping and fees are for this whole entry.";
  return "Total cost: " + money(c) + (qtyOf(d) > 1 ? " for " + qtyOf(d) + " coins" : "") + ". Used for your gains.";
}
function knownVarHint(d) {
  const kv = knownVarieties(d);
  return kv.length ? "Known for this date: " + kv.join(", ") + "." : d.typeId && d.year ? "No known varieties listed for this date. You can type one." : "Pick the type and year to see known varieties.";
}
// Step 24 (97): "Described as" (what the flip or seller says). Display only.
// Step 47 (ideas 40, 131): copper color on copper coins, cameo on proofs. Shown after the grade; the value doesn't change.
function gradeTagFields(d) {
  const col = hasCopperColor(d) ? `<label class="f"><span>Copper color</span><select data-f="cuColor" data-rerender><option value="">Not set</option>${COPPER_COLORS.map(([k, w]) => `<option value="${k}" ${d.cuColor === k ? "selected" : ""}>${w} (${k})</option>`).join("")}</select></label>` : "";
  const deep = d.gradeMode === "cert" && d.service === "NGC" ? "Ultra (UCAM)" : "Deep (DCAM)";
  const cam = isProofGrade(d.grade) ? `<label class="f"><span>Cameo</span><select data-f="cameo" data-rerender><option value="">None</option><option value="cam" ${d.cameo === "cam" ? "selected" : ""}>Cameo (CAM)</option><option value="deep" ${d.cameo === "deep" ? "selected" : ""}>${deep}</option></select></label>` : "";
  if (!col && !cam) return "";
  return `<div class="${col && cam ? "grid2" : ""}">${col}${cam}</div><div class="hint">${col ? "Red: nearly all its original red. Red-Brown: a mix. Brown: little or no red left. " : ""}${cam ? "Cameo: frosty design on mirror fields. Deep and Ultra Cameo are the same top level; the grading companies name it differently. " : ""}Shown after the grade; the value doesn't change.</div>`;
}
function describedField(d) {
  const own = d.described && !DESCRIBED_WORDS.includes(d.described);
  return `<label class="f"><span>Described as (optional)</span><select data-f="described" data-rerender><option value="">None</option>${DESCRIBED_WORDS.map((w) => `<option ${d.described === w ? "selected" : ""}>${w}</option>`).join("")}<option value="__own" ${own ? "selected" : ""}>Your own words…</option></select></label>
      ${own ? `<label class="f"><span>Described as</span><input type="text" data-f="described" value="${esc(d.described === "__own" ? "" : d.described)}" placeholder="e.g. Gem BU, Choice AU" maxlength="30"></label>` : ""}
      <div class="hint">What the flip, holder or seller says. It never changes your grade or value.</div>`;
}
function errorFields(d) {
  const errs = listOf(d.mintErrors), probs = listOf(d.problems);
  const checks = (key, all, on) => `<div class="chk-list">${all.map((x) => `<label><input type="checkbox" data-flist="${key}" value="${esc(x)}" ${on.includes(x) ? "checked" : ""}>${esc(x)}</label>`).join("")}</div>`;
  return sec("errors", "Errors, problems and changes" + (probs.length ? " · Details" : ""), `
      <label class="f"><span>Known variety</span><input type="text" data-f="knownVar" list="kvList" value="${esc(d.knownVar || "")}" placeholder="e.g. Doubled Die Obverse" maxlength="60"></label>
      <datalist id="kvList">${knownVarieties(d).map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
      <div class="hint" id="kvHint">${esc(knownVarHint(d))}</div>
      <div class="small" style="margin-top:8px"><b>Mint errors</b> <span class="muted">(mistakes made when it was struck)</span></div>
      ${checks("mintErrors", MINT_ERRORS, errs)}
      <div class="small"><b>Problems</b> <span class="muted">(damage or changes after it left the Mint: cleaned, plated, colorized…)</span></div>
      ${checks("problems", COIN_PROBLEMS, probs)}
      <div class="hint">Any problem makes it a "Details" coin. Price list values are for coins without problems, so they aren't used for it.</div>
      <label class="f"><span>Describe (optional)</span><textarea data-f="errorNote" placeholder="e.g. 10% off-center at 3 o'clock">${esc(d.errorNote || "")}</textarea></label>`, d.knownVar || errs.length || probs.length || d.errorNote);
}
// The holder the form shows: what was picked, else Album / Slab when that fits, else (new coins) the last holder used.
function formHolder(d) {
  if (itemOf(d) !== "coin") return d.holder || "";
  return (d.albumId || normHolder(d.holder) !== "Album" ? normHolder(d.holder) : "") || (d.albumId ? "Album" : d.gradeMode === "cert" ? "Slab" : d._isNew && !isProofGrade(d.grade) ? normHolder(d._lastHolder) : "");
}
// Step 30: a holder carried over from the last entry (or Add another) that can't hold this item is dropped on a new entry.
const baseHolders = (d) => (itemOf(d) === "set" ? SET_HOLDERS : itemOf(d) === "roll" ? ROLL_HOLDERS : itemOf(d) === "bullion" ? bullionHolders(d) : HOLDERS);
function holderFits(d) {
  if (!d._isNew) return; // a saved item keeps what it has (it still shows)
  const l = baseHolders(d);
  if (d.holder && !l.includes(normHolder(d.holder))) d.holder = "";
  if (d._lastHolder && !l.includes(normHolder(d._lastHolder))) d._lastHolder = "";
}
function holderFields(d) {
  holderFits(d);
  const h = formHolder(d);
  const showPack = d.coa || h === "Mint box" || h === "Other";
  return `<div class="grid2">
      <label class="f"><span>${itemOf(d) === "set" ? "Packaging" : "Holder"}</span><select data-f="holder" data-rerender><option value="">Choose…</option>${holderList(d, h).map((x) => `<option ${h === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
      <label class="switch" style="align-self:end"><span>COA included<div class="small muted">Certificate of authenticity</div></span><input type="checkbox" data-fcheck="coa" data-rerender ${d.coa ? "checked" : ""}></label>
    </div>
    ${showPack ? `<label class="f"><span>${h === "Other" ? "Describe the holder / packaging" : "Box and packaging"}</span><input type="text" data-f="packaging" value="${esc(d.packaging || "")}" placeholder="${h === "Other" ? "e.g. velvet case" : "e.g. original blue box, outer sleeve"}"></label>` : ""}
    ${typeof boxFields === "function" ? boxFields(d) : ""}
    ${itemOf(d) === "coin" && CASE_HOLDERS.includes(h) ? `<label class="f"><span>Case name <span class="muted small">(several coins in one case)</span></span><input type="text" data-f="caseName" list="caseNames" value="${esc(d.caseName || "")}" placeholder="e.g. Steel cents case"><datalist id="caseNames">${[...new Set(ownedCoins().map((c) => (c.caseName || "").trim()).filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>` : ""}`;
}
function holderList(d, h) {
  const l = baseHolders(d);
  return l.concat(h && !l.includes(h) ? [h] : []);
}
// Sets: kind and year. Rolls: count, condition and bank wrap.
function rollHint(d) {
  const f = rollFace(d);
  return (f != null ? "Face value " + money(f) + ". " : "") + "Leave the year empty for mixed dates.";
}
function rollFields(d) {
  return `<div class="grid2">
      <label class="f"><span>Coins in the roll</span><input type="number" inputmode="numeric" min="1" data-f="rollCount" value="${esc(d.rollCount)}"></label>
      <label class="f"><span>Roll condition</span><select data-f="rollCond"><option value="">Choose…</option>${ROLL_CONDS.map((x) => `<option ${d.rollCond === x ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>
    <label class="switch"><span>Original bank wrap<div class="small muted">Never opened</div></span><input type="checkbox" data-fcheck="bankWrap" ${d.bankWrap ? "checked" : ""}></label>
    <div class="hint" id="rollHint">${esc(rollHint(d))}</div>`;
}
function bullionHint(d) { if (d.bShape === "Note") return noteUnits(d) ? "Gold: " + noteFraction(d) + " (" + roundTo(noteOz(d), 5) + " oz), filled in from the number on the note. Melt follows the gold price; type your own value if you paid more." : "Pick the number printed on the note. Each 1 is 1/1000 oz of gold.";
  if (d.bShape === "Junk") return junkOz(d) ? "Worked out: " + junkOz(d) + " oz of pure silver ($" + num(d.jFace) + " face × " + junkKindOf(d)[2] + " oz per $1). Face value is the total, like $20 of dimes." : "Type the total face value (e.g. $20 of dimes) and the silver ounces are worked out."; const m = bullionMetal(d).toLowerCase(); return (bullionOz(d) ? "Pure " + m + ": " + bullionOz(d) + " oz (weight × purity)." : "Pure " + m + " ounces = weight × purity. Pick ounces (troy), grams or kilos; a kilo bar is 32.15 oz.") + (m === "silver" ? "" : " 1/10 oz = 0.1, 1/4 oz = 0.25. Most gold is 0.9999; 22-karat coins are 0.9167."); }
const BULLION_RULE = "Bought mainly for the gold or silver? Use Bar, round… > Bullion coin, so it goes in a stack. Collected for the coin itself? Use Medal, token or foreign coin.";
const bullionNoun = (d) => ({ Round: "round", Coin: "bullion coin", Note: "gold note", Junk: "junk silver", Other: "item", Shape: "item" })[d.bShape] || "bar";
function bullionTopHtml(d) {
  const makers = [...new Set(allCoins().filter((c) => itemOf(c) === "bullion").map((c) => (c.bMaker || "").trim()).filter(Boolean))];
  return `<div class="grid2">
      <label class="f"><span>What is it?</span><select data-f="bShape" data-rerender>${BULLION_SHAPES.map((x) => `<option value="${x}" ${(d.bShape === "Shape" ? "Other" : d.bShape || "Bar") === x ? "selected" : ""}>${esc(shapeName(x, "Silver").replace("Other silver item", "Other item"))}</option>`).join("")}</select></label>
      ${d.bShape === "Junk" || d.bShape === "Note" ? `<div class="f"><span>Metal</span><div class="locked-type"><b>${bullionMetal(d)}</b></div></div>` : `<label class="f"><span>Metal</span><select data-f="metal" data-rerender>${BULLION_METALS.map((x) => `<option ${bullionMetal(d) === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>`}</div>
    ${d.bShape === "Note" ? `<div class="grid2">
      <label class="f"><span>Number on the note</span><select data-f="nDenom" data-rerender><option value="">Choose…</option>${GOLD_NOTE_DENOMS.map((x) => `<option ${String(d.nDenom) === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      <label class="f"><span>State</span><input type="text" data-f="nState" list="noteStates" value="${esc(d.nState || "")}" placeholder="Utah" maxlength="30"><datalist id="noteStates">${[...new Set([...GOLD_NOTE_STATES, ...allCoins().map((c) => (c.nState || "").trim()).filter(Boolean)])].map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label></div>
    <label class="f"><span>Year printed</span><input type="number" inputmode="numeric" data-f="year" value="${esc(d.year || "")}" placeholder="2024"></label>` : d.bShape === "Coin" ? `<div class="hint">U.S. Eagles (silver, gold, platinum) and Gold Buffalos are in the US coin list. Add them with <b>US coin</b> so the year, mint and grade are kept.</div><div class="hint">${esc(BULLION_RULE)}</div>
    <div class="grid2"><label class="f"><span>Year <span class="muted small">(optional)</span></span><input type="number" inputmode="numeric" data-f="year" value="${esc(d.year || "")}" placeholder="1984"></label>
      <label class="f"><span>Country or maker <span class="muted small">(optional)</span></span><input type="text" data-f="bMaker" list="makerList" value="${esc(d.bMaker || "")}" placeholder="Canada" maxlength="40"><datalist id="makerList">${makers.map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label></div>` : `<label class="f"><span>Maker <span class="muted small">(optional)</span></span><input type="text" data-f="bMaker" list="makerList" value="${esc(d.bMaker || "")}" placeholder="Name stamped on it" maxlength="40"><datalist id="makerList">${makers.map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>`}
    ${d.bShape === "Note" ? "" : d.bShape === "Junk" ? `<div class="grid2">
      <label class="f"><span>Silver kind</span><select data-f="jKind" data-rerender>${JUNK_KINDS.map((k) => `<option value="${k[0]}" ${junkKindOf(d)[0] === k[0] ? "selected" : ""}>${esc(k[1])}</option>`).join("")}</select></label>
      <label class="f"><span>Face value ($)</span><input type="number" inputmode="decimal" step="any" min="0" data-f="jFace" value="${esc(d.jFace || "")}" placeholder="20" aria-label="Face value in dollars"></label></div>` : `    <div class="grid2">
      <label class="f"><span>Weight</span><span class="inline-pair"><input type="number" inputmode="decimal" step="any" min="0" data-f="_bAmt" value="${esc(barAmount(d))}" placeholder="10" aria-label="Weight"><select data-f="bUnit" data-rerender aria-label="Weight unit">${BAR_UNITS.map((u) => `<option value="${u[0]}" ${barUnit(d) === u[0] ? "selected" : ""}>${u[1]}</option>`).join("")}</select></span></label>
      <label class="f"><span>Purity</span><input type="number" inputmode="decimal" step="any" min="0" max="1" data-f="bPurity" value="${esc(d.bPurity || "")}" placeholder="0.999"></label></div>
`}
    <div class="hint" id="bullionHint">${esc(bullionHint(d))}</div>
    <label class="f"><span>Serial number <span class="muted small">(optional)</span></span><input type="text" data-f="bSerial" value="${esc(d.bSerial || "")}" maxlength="40"></label>
    <label class="f"><span>Stack</span><input type="text" data-f="stack" list="stackList" value="${esc(d.stack || "")}" placeholder="${esc(defaultStack(bullionMetal(d)))}"><datalist id="stackList">${[...new Set([defaultStack(bullionMetal(d)), ...stackNames()])].map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>
    <div class="hint">It counts in your total and stays in the stack you name.</div>`;
}
function setTopHtml(d) {
  const k = SET_BY_ID[d.setKind];
  return (d._isNew ? `<label class="f"><span>Kind of set</span><select data-f="setKind" data-rerender><option value="">Choose…</option>${SET_KINDS.map((x) => `<option value="${x.id}" ${d.setKind === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`
    : `<div class="f"><span>Kind of set</span><div class="locked-type"><b>${esc(k ? k.name : d.typeName || "Set")}</b></div></div>`)
    + `<label class="f"><span>Year</span><input type="number" inputmode="numeric" data-f="year" value="${esc(d.year)}" placeholder="1964"></label>
    <div class="hint" id="yearHint" style="color:var(--bad)">${esc(setYearProblem(d.setKind, d.year))}</div>`;
}
function setOzText(d) {
  if (!d.setKind || !d.year) return "";
  const v = setSilverOz(d.setKind, num(d.year));
  return v == null ? "Type the silver content from the box or a price guide, if it has silver." : v === 0 ? "This set has no silver coins." : "Filled in: " + v + " oz of silver in this set.";
}
// Coins outside the catalog: kinds, remembered items, and a grams-to-ounces helper.
const OTHER_KINDS = ["Commemorative", "Medal", "Token", "Foreign coin", "Other"];
const GRAMS_PER_TROY_OZ = 31.1035;
// Bar weight can be typed in ounces, grams or kilos. It is always stored in troy ounces (bWeight), so old bars don't change; bUnit is just how it is shown.
const BAR_UNITS = [["oz", "Ounces (oz)", 1], ["g", "Grams (g)", GRAMS_PER_TROY_OZ], ["kg", "Kilos (kg)", GRAMS_PER_TROY_OZ / 1000]];
const barUnit = (c) => (BAR_UNITS.some((u) => u[0] === c.bUnit) ? c.bUnit : "oz");
const unitFactor = (u) => (BAR_UNITS.find((x) => x[0] === u) || BAR_UNITS[0])[2];
const roundTo = (n, p) => Math.round(n * 10 ** p) / 10 ** p;
function barAmount(c) { const w = num(c.bWeight); return w ? roundTo(w * unitFactor(barUnit(c)), 4) : ""; }
const barWeightText = (c) => { const w = num(c.bWeight); return w ? roundTo(w * unitFactor(barUnit(c)), 3) + " " + barUnit(c) : ""; };
// Things typed before (name, face value, kind, metal, weight), newest first, so metal and weight are typed once.
function savedOthers() {
  const seen = new Map();
  allCoins().filter((c) => !c.typeId && c.typeName && itemOf(c) === "coin" && (c.status === "owned" || c.status === "sold")).forEach((c) => {
    const k = [c.typeName, c.denom, c.metal, c.oz].join("|");
    if (!seen.has(k)) seen.set(k, { name: c.typeName, denom: c.denom || "", family: OTHER_KINDS.includes(c.family) ? c.family : "", metal: c.metal || "", oz: c.oz || "" });
  });
  return [...seen.values()];
}
function otherPicker(d) {
  if (!d._isNew) return "";
  const list = savedOthers();
  if (!list.length) return "";
  return `<label class="f"><span>Used before</span><select data-act-change="useOther"><option value="">Pick one you've added before…</option>${list.map((o, i) => `<option value="${i}">${esc(o.name)}${o.denom ? " · " + esc(o.denom) : ""}${o.metal ? " · " + esc(o.metal) : ""}${num(o.oz) ? " · " + esc(o.oz) + " oz" : ""}</option>`).join("")}</select></label>`;
}
function gramsHelper(d) {
  if (!MELT_OF_METAL[d.metal]) return "";
  return `<div class="grid2">
    <label class="f"><span>Weight in grams</span><input type="number" inputmode="decimal" step="any" data-f="_grams" value="${esc(d._grams || "")}" placeholder="e.g. 20"></label>
    <label class="f"><span>Purity</span><input type="number" inputmode="decimal" step="any" data-f="_purity" value="${esc(d._purity || "")}" placeholder="0.900"></label></div>
  <div class="hint">Only know grams? Enter the weight and purity (0.900 = 90%) and the ounces fill in above.</div>`;
}
function gramsToOz(d) {
  const g = num(d._grams), p = num(d._purity);
  if (!g || !p || p <= 0 || p > 1) return;
  d.oz = String(Math.round((g * p / GRAMS_PER_TROY_OZ) * 100000) / 100000);
  const oi = $("[data-f=oz]"); if (oi) oi.value = d.oz;
}
function meltHintText(d) {
  const m = meltEach(d);
  const t = m != null ? "Melt today: " + money(m) + eachWord(d) + "." : meltKey(d) ? "Enter the spot price in Options to see melt." : "";
  return itemOf(d) === "set" ? (setOzText(d) + " " + t).trim() : t;
}
// Sets: fill in the silver for the kind and year, unless it was typed by hand.
function autoSetOz(d) {
  if (itemOf(d) !== "set" || d._ozEdited) return;
  const v = setSilverOz(d.setKind, num(d.year));
  d.oz = v ? String(v) : "";
  d.metal = num(d.oz) ? "Silver" : "";
}
function smsField(d) {
  if (!hasSms(d) || isProofGrade(d.grade)) return "";
  return `<label class="switch"><span>Special Mint Set (SMS)<div class="small muted">From a 1964–1967 Special Mint Set, not a regular strike.</div></span><input type="checkbox" data-fcheck="sms" ${d.sms ? "checked" : ""}></label>`;
}
function varietyField(d) {
  const vs = bookVarieties(d);
  if (!vs.some((v) => v)) return "";
  // Always offer a neutral first choice, so nothing gets tagged with a variety by accident.
  const choices = vs.includes("") ? vs : ["", ...vs];
  const blank = vs.includes("") ? "Regular (no variety)" : "Not sure / not listed";
  const tt = TYPE_BY_ID[d.typeId];
  const needsDesign = tt && tt.varieties && tt.varieties[d.year + "|" + normMint(d.mint)] && !d.variety;
  const isDesign = !!(tt && tt.varieties && tt.varieties[d.year + "|" + normMint(d.mint)]) || designNames(d.typeId, d.year).length > 0;
  const names = designNames(d.typeId, d.year); // A3b (S2-V13, S2-AF9): several designs in a year ask "Which design?" with buttons
  if (names.length > 1 && names.every((n) => vs.includes(n))) {
    return `<div class="f"><span>Which design?</span><div class="chips" style="flex-wrap:wrap" role="group" aria-label="Which design?">${["", ...names].map((v) => `<button type="button" class="chip ${(d.variety || "") === v ? "on" : ""}" data-act="pickDesign" data-v="${esc(v)}" aria-pressed="${(d.variety || "") === v}">${esc(v || "Not sure")}</button>`).join("")}</div></div>${needsDesign ? `<div class="hint">Pick the design so this coin fills its own spot in an album.</div>` : ""}`;
  }
  return `<label class="f"><span>${isDesign ? "Design" : "Variety"}</span><select data-f="variety" data-rerender>${choices.map((v) => `<option value="${esc(v)}" ${(d.variety || "") === v ? "selected" : ""}>${esc(v || blank)}</option>`).join("")}</select></label>${needsDesign ? `<div class="hint">Pick the design so this coin fills its own spot in an album.</div>` : ""}`;
}
function bookHintText(d) {
  if (itemOf(d) === "bullion") return "Leave value empty to use melt. For a collectible bar, type your own value.";
  if (itemOf(d) === "set") return "Value is your own price. Leave it empty to use the silver (melt) value.";
  if (itemOf(d) === "roll") return "Leave value empty: clad rolls count at face value, silver rolls at melt. For a nicer roll (UNC, BU, bank wrap, key dates), type your own value. Check eBay sold on the roll's page helps.";
  if (isJunk(d)) return "";
  const b = bookLookup(d);
  if (!b) return "";
  const t = bookText(b);
  if (b.price != null && hasProblems(d)) return t + ". That price is for a coin without problems, so it isn't used for this one. Enter your own value (Check eBay sold helps)" + (meltEach(d) != null ? ", or melt is used." : ".");
  return b.price != null ? t + (num(d.value) == null ? ". Used as the value while Value each is empty." : "") : t;
}
// Under Grade: what the app will use while the Value box is empty, and where it comes from.
function useValueText(d) {
  if (itemOf(d) !== "coin" || (!isJunk(d) && num(d.value) != null)) return "";
  const v = bestEach(d);
  if (v == null) return "";
  const s = valueSource(d);
  return "Value: " + hvMoney(v) + " (" + (meltWins(d) ? "melt is higher" : s === "book" ? bookName() : s === "face" ? "face value" : "melt") + ")";
}
// Link to the coin type's own page in the visual grading guide; types without a saved code open the general page.
const photoGuideCode = (c) => (c.typeId ? pcgsCodeFor(c.typeId, c.year, c.variety) : "");
const photoGuideText = (c) => (c.typeName && c.typeId ? "Visual grading guide: " + c.typeName : "Compare grades in the visual grading guide");
const photoGuideUrl = (c) => { const k = photoGuideCode(c); return k ? "https://www.pcgs.com/photograde#/" + k + "/Grades" : "https://www.pcgs.com/photograde"; };
// 12-17: a new coin whose type and year had only one mint (1993 silver half = W) starts with that mint filled in.
// The user can change it; picking "No mint mark" on purpose is kept (mintOk). A fill this function made is undone
// again when the year, type or Proof tick no longer fits it.
function autoMint(d) {
  if (!d || !d._isNew || itemOf(d) !== "coin") return;
  const m = d._proof ? "" : onlyMintFor(d.typeId, d.year);
  if (d._autoMint && d.mint === d._autoMint && d._autoMint !== m) d.mint = "";
  delete d._autoMint;
  if (m && !d.mint && !d.mintOk) { d.mint = m; d._autoMint = m; }
}
function refreshFormHints() {
  autoMint(draft);
  const pl = $("#pcgsLink"); if (pl) { pl.href = photoGuideUrl(draft); pl.textContent = photoGuideText(draft) + " ↗"; }
  const el = $("#ebayLink"); if (el) el.href = ebayUrl(draft);
  const yh = $("#yearHint"); if (yh) yh.textContent = itemOf(draft) === "set" ? setYearProblem(draft.setKind, draft.year) : yearProblem(draft.typeId, draft.year, "coin") || (draft._proof || itemOf(draft) !== "coin" ? "" : mintWarning(draft.typeId, draft.year, draft.mint));
  if (yh) yh.style.color = yearProblem(draft.typeId, draft.year, "coin") ? "var(--bad)" : "#b26a00";
  const wr = $("#wornRow"); if (wr) wr.hidden = !!String(draft.year || "").trim();
  const ms = $("select[data-f=mint]"); if (ms && document.activeElement !== ms) ms.value = mintShown(draft); // the year decides whether Pick a mint shows
  const bh = $("#bullionHint"); if (bh) bh.textContent = bullionHint(draft);
  const rh = $("#rollHint"); if (rh) rh.textContent = rollHint(draft);
  const mh = $("#meltHint"); if (mh) mh.textContent = meltHintText(draft);
  const uv = $("#useValue"); if (uv) { uv.textContent = useValueText(draft); uv.hidden = !uv.textContent; }
  const ts = $("#typeSearch"); if (ts && draft._picked && document.activeElement !== ts && !pickedText(draft)) { delete draft._picked; ts.value = (TYPE_BY_ID[draft.typeId] || {}).name || ""; const gr = $(".grade-row"); if (gr) gr.classList.remove("next-up"); } // year or mint changed by hand: the tick no longer fits
  const vf = $("#vfRow"); if (vf) vf.hidden = isJunk(draft) || (num(draft.value) == null && draft.valueFrom !== "melt" && !meltPossible(draft));
  const ch = $("#costHint"); if (ch) ch.textContent = costHintText(draft);
  const lr = $("#lotRow"); if (lr) lr.hidden = (num(draft.qty) || 1) < 2; // the lot-price switch shows once Quantity is above 1
  const mn = $("#manyHint"); if (mn) mn.textContent = manyHintText(draft);
  const sv = $("#coinSave"), sw = sv && (typeof manyOn === "function" && manyOn(draft) ? "Add " + manyCount(draft) + " coins" : sv.dataset.word);
  if (sv && sv.textContent !== sw) sv.textContent = sw; // rewriting the same words mid-tap cancels the tap on iPhone
  const pl2 = $("#paidLbl"); if (pl2 && typeof paidLabel === "function") pl2.textContent = paidLabel(draft);
  if (draft._kv && draft.knownVar === draft._kv && !knownVarieties(draft).includes(draft._kv)) { // the date was changed by hand: that variety no longer fits
    draft.knownVar = ""; const ki = $("[data-f=knownVar]"); if (ki) ki.value = "";
  }
  const kh = $("#kvHint"); if (kh) kh.textContent = knownVarHint(draft);
  const kl = $("#kvList"); if (kl) { const h = knownVarieties(draft).map((x) => `<option value="${esc(x)}">`).join(""); if (kl.innerHTML !== h) kl.innerHTML = h; }
  const sb = $("#smsBox");
  if (sb) {
    if (!hasSms(draft) || isProofGrade(draft.grade)) draft.sms = false;
    const html = smsField(draft);
    if (sb.innerHTML.trim() !== html.trim() && !(html && sb.querySelector("input"))) sb.innerHTML = html;
    if (!html) sb.innerHTML = "";
  }
  const vb = $("#varietyBox");
  if (vb) {
    const vs = bookVarieties(draft);
    if (!vs.includes(draft.variety || "")) draft.variety = ""; // never auto-pick a variety
    const html = varietyField(draft);
    if (vb.innerHTML !== html) vb.innerHTML = html;
  }
  const h = $("#bookHint");
  if (h) h.textContent = bookHintText(draft);
  const vi = $("[data-f=value]");
  if (vi && !isJunk(draft)) { const bp = hasProblems(draft) ? null : bookPrice(draft); vi.placeholder = bp != null ? bp.toFixed(2) : "$"; }
}

// Albums a coin can go in: only albums for its coin type (plus the one it's already in).
function albumsForCoin(d) {
  return albums().filter((a) => a.id === d.albumId || (d.typeId ? albumHasType(a, d.typeId) : d._isNew || !albumTypes(a).length));
}
function pickType(id) {
  if (draft && !draft._isNew) return; // a saved coin's type never changes
  const t = TYPE_BY_ID[id];
  draft.fbl = false;
  if (!t) return;
  draft.typeId = t.id;
  draft.typeName = shortName(t);
  draft.family = t.family;
  draft.denom = t.denom;
  draft.metal = t.metal;
  draft.oz = t.oz || "";
  if (draft.mint && !t.mints.includes(draft.mint) && draft.mint !== CANT_TELL) { draft.mint = ""; delete draft.mintOk; }
  autoMint(draft);
  const al = draft.albumId && getAlbum(draft.albumId);
  if (al && !albumHasType(al, t.id) && !anyTypeSpot(draft)) { draft.albumId = ""; delete draft.slotId; delete draft.origAlbum; } // that album is for other types
  applyYearMetal(draft);
  autoPaid(draft); // a face-value source fills Price paid once the coin type is known
  if (itemOf(draft) === "roll" && !draft._countEdited) draft.rollCount = ROLL_COUNTS[t.denom] || "";
  renderCoinForm();
}

// The fields that make up a coin's type. Locked once the coin is saved.
const TYPE_FIELDS = ["typeId", "typeName", "family", "denom", "item", "setKind"];
// Except a coin whose type was typed by hand (no catalog type): its name, kind and face value can be fixed (F1).
const TYPE_FREE = ["typeName", "family", "denom"];
const typeEditable = (c) => itemOf(c) === "coin" && !c.typeId;
// "Wrong type? Re-add it": a new coin with everything copied except the type, replacing the old one on save.
function retypeDraft() {
  if (!draft || draft._isNew) return;
  const old = getCoin(draft.id);
  if (!old) return;
  const retypeFrom = draft, keep = JSON.parse(JSON.stringify(draft));
  draft = { ...keep, id: uid(), _isNew: true, _what: "us", _replaces: old.id, typeId: "", typeName: "", family: "", denom: "", metal: "", oz: "",
    variety: "", fbl: false, sms: false, label: "", labelEdited: false, albumId: "", createdAt: Date.now(), _newAlbum: { brand: "Whitman", number: "" } };
  delete draft.slotId; delete draft.lotId; delete draft.splitFrom; delete draft.cid;
  if (typeof photoMove === "function") photoMove(retypeFrom, draft);
  renderCoinForm();
  toast("Pick the right coin type, then tap Add coin. Everything else was copied.");
}

/* --- recently used coin types (kept in settings, newest first, max 5) --- */
const recentTypeIds = () => (settings().recentTypes || []).filter((id) => TYPE_BY_ID[id]).slice(0, 5);
function touchType(id) {
  if (!TYPE_BY_ID[id]) return;
  const cur = recentTypeIds();
  const next = [id, ...cur.filter((x) => x !== id)].slice(0, 5);
  if (next.join() !== cur.join()) saveSettings({ recentTypes: next });
}
// Recent types first, then everything else, in the same order as before.
function typesRecentFirst(list) {
  const rec = recentTypeIds();
  const recSet = new Set(rec);
  return { recent: rec.map((id) => TYPE_BY_ID[id]).filter((t) => list.includes(t)), rest: list.filter((t) => !recSet.has(t.id)) };
}
// Step A3b (S2-FT1, S2-HE1): the Year box reads a coin dated two ways ("1776-1976", "1776 ~ 2026"). The saved year stays one number.
// Returns { year, dual } for a clear date, { ask: true } for a bare 1776 (two buttons), or null for anything else.
function readYearText(raw) {
  const t = String(raw == null ? "" : raw).trim();
  const m = t.match(/^1776\s*[-\u2013\u2014~\/]?\s*(1976|2026)$/);
  if (m) return { year: m[1], dual: true };
  if (/^1776$/.test(t)) return { ask: true };
  return null;
}
// The Year box was typed in: keep the real year in the draft, show the two buttons for a bare 1776.
function yearFromBox(el) {
  const raw = String(el.value || "").trim(), y = readYearText(raw);
  draft._yearDual = false; draft._yearAsk = false;
  if (y && y.year) { draft.year = y.year; draft._yearDual = true; }
  else if (y && y.ask && draft._what !== "other") { draft.year = ""; draft._yearAsk = true; }
  else if (!/^\d*$/.test(raw)) draft.year = ""; // half-typed ("1776-19") or not a year: nothing saved yet
  else draft.year = raw;
  const yp = $("#yearPick"), h = yearPickHtml(draft); if (yp && yp.innerHTML !== h) yp.innerHTML = h; // only when it changes, so leaving the box doesn't swallow a tap on a button
}
const yearShown = (d) => (d.year && (d._yearDual || isDualDate(d.typeId, d.year)) && /^(1976|2026)$/.test(String(d.year)) ? "1776\u2013" + d.year : d.year || "");
const yearPickHtml = (d) => (d._yearAsk ? ["1976", "2026"].map((y) => `<button type="button" class="chip" data-act="yearPick" data-y="${y}">1776\u2013${y}</button>`).join("") : "");
// New coins: the Year box sits first, with a "too worn" tick that only shows while the year is empty.
function yearFirstHtml(d, t) {
  const token = !t && d._what === "other"; // a token or medal may never have had a date
  return `<div class="grid2"><label class="f"><span>Year</span><input type="text" inputmode="numeric" autocomplete="off" data-f="year" value="${esc(yearShown(d))}" placeholder="${t ? t.start + "\u2013" + typeLastYear(t) : "1921"}"></label></div>
    <div class="hint" id="yearHint" style="color:var(--bad)">${esc(yearProblem(d.typeId, d.year, "coin"))}</div><div id="yearPick" class="chips" style="flex-wrap:wrap">${yearPickHtml(d)}</div>
    <div id="wornRow" ${d.year ? "hidden" : ""}>
    ${token ? `<label class="switch"><span>Never had a date<div class="small muted">A token or medal that was made without a year.</div></span><input type="checkbox" data-fcheck="_none" ${d._none ? "checked" : ""}></label>` : ""}
    <label class="switch"><span>Unreadable / too worn<div class="small muted">No year? Tick this instead of typing one. A year here also narrows the list above to coins made that year.</div></span><input type="checkbox" data-fcheck="_worn" ${d._worn ? "checked" : ""}></label>
    </div>`;
}
// Types made in a year (so typing 1943 first leaves the types that existed then).
const typeMadeIn = (t, y) => y >= t.start && y <= typeLastYear(t) && !(t.skipYears && t.skipYears.includes(y));
// The year typed first on a new coin (it narrows the type list), or null.
const typeYear = () => draft && draft._isNew && !draft._replaces && !yearProblem("", draft.year, "coin") ? num(draft.year) : null;
// Everyday names that are not nicknames on the type, so "gold" and "washington" searches of your coins stay clean.
const GOLDEN_DOLLARS = ["sacagawea-dollar", "presidential-dollar", "innovation-dollar"];
function typeMatches(q) {
  q = q.trim().toLowerCase();
  const golden = /\bgolden\b/.test(q), washington = /\bgeorge washington dollar\b/.test(q);
  if (golden || washington) {
    const ids = golden ? GOLDEN_DOLLARS : ["presidential-dollar", "commem-half-silver"];
    return { recent: [], rest: ids.map((id) => TYPE_BY_ID[id]).filter((t) => t && (typeYear() == null || typeMadeIn(t, typeYear()))) };
  }
  const words = q ? q.split(/\s+/) : [];
  const y = typeYear();
  const all = COIN_TYPES.filter((t) => (y == null || typeMadeIn(t, y)) && words.every((w) => (t.name + " " + t.family + " " + t.denom + " " + nickWords(t.id)).toLowerCase().includes(w)));
  const { recent, rest } = typesRecentFirst(all);
  return { recent, rest: rest.slice(0, q ? 20 : 12) };
}
// Type-as-you-go coin type picker for plain forms (want list, album types): a hidden input carries the id, so FormData still reads name=typeId.
function typeSelect(name, sel, extra) {
  const t = TYPE_BY_ID[sel];
  return `<div class="typeahead tsel"><input type="hidden" name="${name}" value="${esc(sel || "")}" ${extra || ""}><input type="search" class="tsel-q" placeholder="Search by name, e.g. Morgan" value="${esc(t ? t.name : "")}" autocomplete="off" aria-label="Coin type"><div class="ta-list" hidden></div></div>`;
}
function tselShow(q) {
  const box = q.parentNode.querySelector(".ta-list");
  // A3b (S2-OLD8): the want form's box reads "1893-S Morgan" like Add coin does and fills year and mint too.
  if (q.form && q.form.id === "wantForm" && q.value.trim() && (hasYearWord(readDualDate(q.value).word ? q.value : fullYear(readDualDate(q.value).q)) || designMatches(q.value, null, false, false).length)) {
    const rs = keepP(q.value, lookupMatches(q.value));
    if (rs.length) {
      box.innerHTML = rs.map((r) => `<button type="button" data-act="tselPickRow" data-id="${r.typeId}" data-y="${r.year}" data-m="${esc(r.mint)}"${r.v ? ` data-v="${esc(r.v)}"` : ""}>${esc(lookupLabel(r))}<small>${esc(TYPE_BY_ID[r.typeId].name)}</small></button>`).join("");
      box.hidden = false;
      return;
    }
  }
  const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const all = COIN_TYPES.filter((t) => words.every((w) => (t.name + " " + t.family + " " + t.denom + " " + nickWords(t.id)).toLowerCase().includes(w)));
  const { recent, rest } = typesRecentFirst(all);
  const btn = (t) => `<button type="button" data-act="tselPick" data-id="${t.id}">${esc(t.name)}<small>${esc(t.denom)} · ${t.start}–${t.end} · ${esc(t.metal)}</small></button>`;
  const head = (x) => `<div class="ta-head">${x}</div>`;
  const shown = rest.slice(0, words.length ? 20 : 12);
  box.innerHTML = recent.length || shown.length ? (recent.length ? head("Recent") + recent.map(btn).join("") + (shown.length ? head("All types") : "") : "") + shown.map(btn).join("") : `<div class="hint" style="padding:10px">No coin type matches. Try fewer letters.</div>${didYouMeanHtml(q.value, false).replace('data-act="didYouMean"', 'data-act="tselFix"')}`;
  box.hidden = false;
}
// 166: "1885 cc mo" in the box lists the exact coins; tapping one fills type, year and mint.
const pickedSig = (d) => [d.typeId, d.year, d.mint, d.variety === "VDB" ? d.variety : ""].join("|");
const pickedText = (d) => (d._isNew && d._picked && d._picked.sig === pickedSig(d) ? "\u2713 " + d._picked.label : "");
const hasYearWord = (q) => /(^|\s)(1[789]|20)\d\d(-?(p|d|s|o|cc|w))?(\s|$)/i.test(q);
function whatRows(rs) {
  return rs.map((r) => {
    const f = { typeId: r.typeId, year: r.year, mint: r.mint, variety: r.v || "", gradeMode: "raw", grade: "VF-20" }, mine = ownedForLookup(r);
    return `<button type="button" data-act="whatPick" data-id="${r.typeId}" data-y="${r.year}" data-m="${esc(r.mint)}"${r.v == null ? "" : ` data-v="${esc(r.v)}"`}>${keyDateInfo(f) ? KEY_CHIP + " " : isSemiKey(f) ? SEMI_CHIP + " " : ""}${esc(lookupLabel(r))}<small>${esc(TYPE_BY_ID[r.typeId].name)}${mine.length ? " · " + esc(ownedLine(mine)) : ""}</small></button>`;
  }).join("");
}
// Sets type, year and mint from a match. A mint the date list knows counts as picked ("No mint mark" included).
function fillFromMatch(d, id, year, mint, variety) {
  const listed = (EXACT_SLOTS[id] || []).some((x) => x[0] === year);
  d.year = String(year);
  d._worn = false;
  d._none = false;
  if (mint) setMintPick(d, mint); else if (listed) setMintPick(d, "-"); else { d.mint = ""; delete d.mintOk; }
  pickType(id);
  if (d._kv && d.knownVar === d._kv) d.knownVar = ""; // it came from the row tapped before this one
  // A known variety (1955 Doubled Die Obverse) has its own box; the others are picked in Variety.
  const kv = variety && !bookVarieties(d).includes(variety) && knownVarieties(d).includes(variety) ? variety : "";
  d._kv = kv;
  if (kv) d.knownVar = kv;
  else if (variety != null) d.variety = variety; // F8: the plain or VDB row you tapped
  d._picked = { sig: pickedSig(d), label: lookupLabel({ typeId: id, year, mint: d.mint, v: variety }) };
  renderCoinForm();
}
const typedP = (q) => lookupParse(readDualDate(q).q).mint === "P";
const keepP = (q, rows) => (typedP(q) ? rows.map((r) => (!r.mint && showsP(r.typeId, r.year) ? { ...r, mint: "P" } : r)) : rows);
function whatPick(el) {
  if (!draft || !draft._isNew || !TYPE_BY_ID[el.dataset.id]) return;
  if (document.activeElement) document.activeElement.blur(); // close the keyboard
  const noP = !el.dataset.m && typedP(($("#typeSearch") || {}).value || "");
  fillFromMatch(draft, el.dataset.id, +el.dataset.y, el.dataset.m || "", el.dataset.v);
  if (noP) toast("No P on this coin, so it's set to No mint mark.");
}
// Things that aren't a single US coin get a button to the right choice instead of a dead end.
const INSTEAD = [
  [/\bjunk\b/i, "junk", "That goes in as junk silver.", "Add junk silver instead"],
  [/\b(bar|bars|round|rounds|bullion|ingot)\b/i, "bullion", "That isn't a coin.", "Add a bar instead"],
  [/\b(proof|mint) sets?\b/i, "set", "That is a set, not one coin.", "Add a set instead"],
  [/\b(roll|rolls)\b/i, "roll", "That is a roll, not one coin.", "Add a roll instead"],
  [/\b(canada|canadian|mexico|mexican|british|foreign|medal(?! of honor)|token|maple leafs?|krugerrands?|sovereigns?|britannias?|pandas?|libertads?|philharmonics?|kookaburras?|kangaroos?|centenarios?)\b/i, "other", "That isn't a US coin.", "Add a foreign coin, medal or token instead"],
];
function insteadHtml(q) {
  const hit = draft && draft._isNew && !draft._replaces && INSTEAD.find((x) => x[0].test(q));
  return hit ? `<div class="hint" style="padding:6px 10px">${hit[2]}</div><button type="button" class="btn primary block" data-act="what" data-v="${hit[1]}">${hit[3]}</button>` : "";
}
let addAllQ = ""; // R13z-E: "Show all" on the Add coin matches
function showTypeList(q) {
  const box = $("#typeList");
  if (!box) return;
  if (q.startsWith("\u2713")) q = "";
  const fresh = draft && draft._isNew && !draft._replaces;
  if (fresh && hasYearWord(readDualDate(q).word ? q : fullYear(readDualDate(q).q))) {
    const all = lookupMatches(q, false, true), rs = addAllQ === q.trim().toLowerCase() ? all : lookupMatches(q);
    let note = rs.length && is1943Copper(q) ? COPPER_1943_NOTE : "", rows = rs;
    if (!rs.length) { // 12-18 (Heir sim): the type word is known but the year is outside its years ("1964 franklin"): say the year is the problem
      const ws0 = q.trim().split(/\s+/), yi = ws0.findIndex((w) => /^(1[5-9]|20)\d\d$/.test(w));
      if (yi >= 0 && ws0.length > 1) {
        const yr = +ws0[yi], words = ws0.filter((_, k) => k !== yi).map((w) => w.toLowerCase());
        const tm = COIN_TYPES.filter((t) => t.start && t.end && (yr < t.start || yr > typeLastYear(t)) && words.every((w) => (t.name + " " + t.family + " " + t.denom + " " + nickWords(t.id)).toLowerCase().includes(w))).sort((a, b) => b.end - a.end)[0]; // the newest series of that name
        const near = tm ? lookupMatches(tm.end + " " + words.join(" ")) : [];
        if (tm && near.length) { rows = near; note = `${tm.name} was only made ${tm.start}\u2013${tm.end}, so ${yr} doesn't fit. Pick the right one below.`; }
      }
    }
    if (!rs.length && !rows.length) { // A3b (S2-OLD3): one word nobody knows ("8TF") must not end the search: show the rest and say so
      const ws = q.trim().split(/\s+/);
      for (let i = 0; i < ws.length && !rows.length && !insteadHtml(q); i++) { // "1986 silver bar" gets the Add a bar button
        if (hasYearWord(ws[i]) || ws.length < 2) continue;
        const r2 = lookupMatches(ws.filter((_, j) => j !== i).join(" "));
        if (r2.length) { rows = r2; note = `We didn't recognize "${ws[i]}". Pick the right one below.`; }
      }
    }
    box.innerHTML = !rows.length && insteadHtml(q) ? insteadHtml(q) : rows.length ? (note ? `<div class="hint" style="padding:6px 10px">${esc(note)}</div>` : "") + whatRows(keepP(q, rows)) + (!note && all.length > rs.length ? `<button type="button" data-act="whatAll"><b>Show all ${all.length}</b></button>` : "") : `<div class="hint" style="padding:10px">No US coin matches that year and name. Check the year, mint mark or spelling.</div>${didYouMeanHtml(q, true)}`;
    box.hidden = false;
    return;
  }
  const { recent, rest } = typeMatches(q);
  if (fresh && !recent.length && !rest.length && q.trim()) { // A3b (S2-FT2): "texas", "yellowstone"
    const dr = designMatches(q, typeYear(), false, false);
    if (dr.length) { box.innerHTML = whatRows(dr); box.hidden = false; return; }
  }
  const btn = (t) => `<button type="button" data-act="pickType" data-id="${t.id}">${esc(t.name)}<small>${esc(t.denom)} · ${t.start}–${t.end} · ${esc(t.metal)}</small></button>`;
  const head = (txt) => `<div class="ta-head">${txt}</div>`;
  box.innerHTML = recent.length || rest.length
    ? (recent.length ? head("Recent") + recent.map(btn).join("") + (rest.length ? head("All types") : "") : "") + rest.map(btn).join("")
    : insteadHtml(q) || `<div class="hint" style="padding:10px">${typeYear() != null ? "No US coin type was made in " + typeYear() + " (they run " + Math.min(...COIN_TYPES.map((t) => t.start)) + " to now). Check the year. If it is a foreign coin, medal or token, type it below; it is then saved as that kind of item and can't become a US coin later." : "No match. Type the coin type below instead."}</div>${didYouMeanHtml(q, true)}`;
  box.hidden = false;
}

