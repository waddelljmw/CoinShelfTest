/* Step 4.3b: the Filter panel, saved filters, and Select / Move many for Your Coins.
   listState.f holds the extra filters: group, stack, holder, src (where from), kept ("none", "a:<albumId>", "b:<boxId>", "s:<stack>"),
   yFrom, yTo, mint, gFrom, gTo, gCustom, vFrom, vTo, probs (a list of "details", "variety", "error", "cac").
   Saved filters live in settings.savedFilters = [{ id, name, s: { family, metal, cert, status, f } }]. Old settings without it work. */

const FLT_PROBS = [["details", "Details coins"], ["variety", "Known varieties"], ["error", "Mint errors"], ["cac", "CAC sticker"]];
const FLT_MINTS = [["P", "P or no mint mark"], ["D", "D"], ["S", "S"], ["W", "W"], ["CC", "CC"], ["O", "O"], ["?", "Can't tell"]];
const fltProb = (c, k) => (k === "details" ? listOf(c.problems).length > 0 : k === "variety" ? !!c.knownVar : k === "error" ? listOf(c.mintErrors).length > 0 : k === "cac" ? !!cacOf(c) : false);
const fltSaved = () => settings().savedFilters || [];
const fltNum = (v) => (v === "" || v == null || isNaN(+v) ? null : +v);

function fltKept(c, k) {
  if (k === "none") return !(c.albumId && getAlbum(c.albumId)) && !(c.boxId && getBox(c.boxId)) && !stackOf(c);
  if (k.startsWith("a:")) return c.albumId === k.slice(2);
  if (k.startsWith("b:")) return c.boxId === k.slice(2);
  return stackOf(c) === k.slice(2);
}
function fltKeptName(k) {
  if (k === "none") return "Nothing special";
  const id = k.slice(2);
  return k.startsWith("a:") ? (getAlbum(id) ? albumTitle(getAlbum(id)) : "Album") : k.startsWith("b:") ? (getBox(id) ? getBox(id).name : "Box") : id;
}

// True when the coin passes every extra filter in the panel (they combine).
function extraFilter(c) {
  const f = listState.f || {};
  if (f.group && groupOf(c) !== f.group) return false;
  if (f.stack && stackOf(c) !== f.stack) return false;
  if (f.inh && c.inhId !== f.inh) return false; // S2-HE10: one inheritance's coins
  if (f.biz === "business" && !c.biz) return false;
  if (f.biz === "personal" && c.biz) return false;
  if (f.item && itemOf(c) !== f.item) return false;
  if (f.setKind && (itemOf(c) !== "set" || setStackOf(c) !== f.setKind)) return false; // the shelf's set stacks
  if (f.holder && holderText(c) !== f.holder) return false;
  if (f.src && (c.source || "").trim().toLowerCase() !== f.src.toLowerCase()) return false; // R4-37: where it came from
  if (f.kept && !fltKept(c, f.kept)) return false;
  if (f.kf && keepForOf(c).toLowerCase() !== f.kf.toLowerCase()) return false; // step 24: Keeping for
  const y = num(c.year), yF = fltNum(f.yFrom), yT = fltNum(f.yTo);
  if ((yF != null || yT != null) && y == null) return false;
  if (yF != null && y < yF) return false;
  if (yT != null && y > yT) return false;
  if (f.mint && normMint(c.mint) !== (f.mint === "P" ? "" : f.mint)) return false;
  if (f.ng && !(itemOf(c) === "coin" && !c.grade && c.noGrade)) return false;
  if (f.gCustom && !(c.grade === "Other" && c.customGrade === f.gCustom)) return false;
  if (f.gFrom || f.gTo) {
    const r = gradeRank(c.grade);
    if (r < 0) return false;
    if (f.gFrom && r < gradeRank(f.gFrom)) return false;
    if (f.gTo && r > gradeRank(f.gTo)) return false;
  }
  const vF = fltNum(f.vFrom), vT = fltNum(f.vTo);
  if (vF != null || vT != null) {
    const v = (bestEach(c) || 0) * qtyOf(c);
    if (vF != null && v < vF) return false;
    if (vT != null && v > vT) return false;
  }
  if ((f.probs || []).length && !f.probs.some((k) => fltProb(c, k))) return false;
  if (f.fav && !c.fav) return false;
  if (f.inc && !isIncomplete(c)) return false;
  if (f.inc === "home" && !isCounted(c)) return false; // the Home line counts only coins in the totals; its list matches
  return true;
}


// R4-45 (idea 102): with one coin type chosen, list the album spots still empty for it, so "what am I missing?" is answered right under the coins you have.
function missingSpotsHtml() {
  if (listState.status !== "owned" || !listState.family || listState.q.trim()) return "";
  const groups = [];
  albums().forEach((a) => {
    const st = albumStats(a);
    const gaps = st.slots.filter((s) => !st.filled.has(slotKey(s)) && (TYPE_BY_ID[slotType(a, s)] || {}).family === listState.family);
    if (gaps.length) groups.push({ a, gaps });
  });
  const total = groups.reduce((n, g) => n + g.gaps.length, 0);
  if (!total) return "";
  const MAX = 40;
  let left = MAX;
  const rows = groups.map((g) => {
    const shown = g.gaps.slice(0, Math.max(left, 0)); left -= shown.length;
    if (!shown.length) return "";
    return `<div style="margin-top:6px"><button class="link-btn" data-go="album-${esc(g.a.id)}">${esc(albumTitle(g.a))}</button> <span class="small muted">(${g.gaps.length} missing)</span><div class="small">${shown.map((s) => esc(slotLabel(s, g.a) + (s.v ? " " + s.v : ""))).join(", ")}${g.gaps.length > shown.length ? ", …" : ""}</div></div>`;
  }).join("");
  return `<div class="card" style="margin-top:10px"><b>Missing from your albums: ${total}</b><div class="small muted">Empty ${esc(famLabel(listState.family))} spots. Tap an album to open it.</div>${rows}</div>`;
}

// The chips above the list: one per filter in use.
function fltChips() {
  const f = listState.f || {}, out = [];
  const add = (k, label) => out.push([k, label]);
  if (listState.metal) add("metal", listState.metal);
  if (listState.cert) add("cert", listState.cert === "raw" ? "Raw" : "Certified");
  if (f.group) add("group", "Group: " + f.group);
  if (f.stack) add("stack", "Stack: " + f.stack);
  if (f.inh) { const i = inheritances().find((x) => x.id === f.inh); add("inh", "Inheritance: " + (i ? inhLabel(i) : "")); }
  if (f.biz) add("biz", f.biz === "business" ? "Business stock" : "Personal");
  if (f.item) add("item", f.item === "roll" ? "Rolls only" : f.setKind ? (SET_STACKS.find((x) => x[0] === f.setKind) || ["", "Other"])[1] + " sets only" : "Sets only");
  if (f.holder) add("holder", "Holder: " + f.holder);
  if (f.src) add("src", "Where from: " + f.src);
  if (f.kept) add("kept", "Kept in: " + fltKeptName(f.kept));
  if (f.kf) add("kf", "Keeping for: " + f.kf);
  if (f.yFrom || f.yTo) add("year", "Year " + (f.yFrom || "…") + "–" + (f.yTo || "…"));
  if (f.mint) add("mint", "Mint: " + (f.mint === "P" ? "P / none" : f.mint === CANT_TELL ? "Can't tell" : f.mint));
  if (f.ng) add("ng", "Not graded");
  if (f.gCustom) add("grade", "Grade: " + f.gCustom);
  else if (f.gFrom || f.gTo) add("grade", "Grade " + (f.gFrom || "any") + " to " + (f.gTo || "any"));
  if (f.vFrom || f.vTo) add("value", "Value " + (f.vFrom ? "$" + f.vFrom : "…") + "–" + (f.vTo ? "$" + f.vTo : "…"));
  if (f.fav) add("fav", "Favorites only");
  if (seeOn()) add("see", seeOn()[0]);
  if (f.inc) add("inc", f.inc === "home" ? "Needs Attention (in Home totals)" : "Needs Attention");
  if ((f.probs || []).length) add("probs", FLT_PROBS.filter(([k]) => f.probs.includes(k)).map(([, l]) => l).join(" or "));
  return out;
}
const fltDropKeys = { year: ["yFrom", "yTo"], grade: ["gFrom", "gTo", "gCustom"], ng: ["ng"], value: ["vFrom", "vTo"], probs: ["probs"], inc: ["inc"], item: ["item", "setKind"] };

// The Select bar (shared by My Coins, album pages and box pages): count, Select all / Clear, and the bulk buttons.
function selBarHtml(picked, shown, onAlbum, nSpots, soldList) {
  const dis = picked.length ? "" : "disabled";
  const addBar = nSpots ? `<div class="card selacts"><div class="btn-row"><button class="btn primary" data-act="spotAddSel">Add coins (${nSpots})</button></div></div>` : "";
  const head = `<div class="selstick"><div class="card selbar"><div class="selrow"><b>${picked.length + (nSpots || 0)} selected</b>${shown ? `<button class="btn" data-act="selAll">Select all (${shown})</button>` : ""}<button class="btn" data-act="selNone">Clear</button></div></div>
      ${addBar}`;
  if (!shown || (nSpots && !picked.length)) return head + `</div>`; // only empty spots ticked, or no coins on the page: nothing else applies
  // Sold coins (step 52b): moving between Personal and Business is the only bulk change.
  if (soldList) return head + `<div class="card selacts"><div class="btn-row" style="margin-top:0"><button class="btn" data-act="bizBulk" ${dis}>Move to Business</button><button class="btn" data-act="bizBulkBack" ${dis}>Move to Personal</button></div></div></div>`;
  return head + `<div class="card selacts"><div class="btn-row">${onAlbum ? `<button class="btn" data-act="selGradeOpen">Select by grade…</button>` : ""}<button class="btn" data-act="saOpen" ${dis}>Set for all…</button><button class="btn" data-act="mvOpen" ${dis}>Move to…</button><button class="btn" data-act="editEach" ${dis}>Edit one by one</button>${onAlbum ? `<button class="btn" data-act="toOpen" ${dis}>Take out of album…</button>` : ""}${onAlbum && picked.some((c) => c.status === "owned") ? `<button class="btn" data-act="upOpen">★ Want upgrades…</button>` : ""}<button class="btn" data-act="receiptOpen" ${dis}>Put on a receipt…</button><button class="btn" data-act="selForSale" ${dis}>Put up for sale</button>${sellerOn() ? `<button class="btn" data-act="orderOpen" ${dis}>Sell together…</button>` : ""}</div></div></div>
      ${sellerOn() ? `<div class="card selacts"><div class="btn-row" style="margin-top:0"><button class="btn" data-act="bizBulk" ${dis}>Move to Business</button><button class="btn" data-act="bizBulkBack" ${dis}>Move to Personal</button><button class="btn" data-act="selAsk" ${dis}>Suggested asking price</button></div></div>` : ""}`;
}
const selGradeKey = (c) => (c.grade === "Other" ? c.customGrade || "Other" : c.grade || "No grade");
// Bottom copy of Select all · Clear for long lists.
const selFootHtml = () => listState.sel && (listState._shown || []).length ? `<div class="small muted" style="text-align:center;margin:10px 0"><button type="button" class="link-btn" data-act="selAll">Select all</button> · <button type="button" class="link-btn" data-act="selNone">Clear</button></div>` : "";
/* Step 49b: empty album spots can be ticked too. The ticks live on the Select set itself, so ending or clearing Select drops them. */
const spotTicks = () => (listState.sel ? listState.sel.spots || (listState.sel.spots = new Set()) : new Set());
/* Long-press (38, 132): hold a coin or an album spot on a page that has a Select button to start Select with it ticked. A shortcut only. */
const LP_MS = 500, LP_SEL = '[data-go^="coin-"], .slot.have[data-coin], .slot.other-spot[data-coin], .slot[data-spot]';
let lpTimer = null, lpAt = null, lpFired = false;
// The coin under a finger, only where Select is offered and not already on.
function lpTarget(t) {
  const el = t && t.closest && t.closest(LP_SEL);
  if (!el || el.closest("#sheet") || !document.querySelector("[data-act=selStart]")) return null;
  if (el.dataset.spot) return { el, spot: el.dataset.spot };
  const id = el.dataset.coin || el.dataset.go.slice(5);
  return (listState._shown || []).some((c) => c.id === id && c.status === "owned") ? { el, id } : null;
}
const lpCancel = () => { clearTimeout(lpTimer); lpTimer = null; };
function lpStart({ id, spot }, el) {
  lpCancel(); lpFired = true;
  const top = el.getBoundingClientRect().top;
  listState.sel = new Set(id ? [id] : []);
  if (spot) spotTicks().add(spot);
  render();
  // The Select bar appears above the list: scroll so the held coin stays under the finger.
  const now = document.querySelector(spot ? `[data-act=spotTick][data-spot="${CSS.escape(spot)}"]` : `[data-act=selToggle][data-id="${CSS.escape(id)}"]`);
  if (now) window.scrollBy(0, now.getBoundingClientRect().top - top);
  if (navigator.vibrate) navigator.vibrate(15);
}
document.addEventListener("pointerdown", (e) => {
  lpCancel(); lpFired = false;
  if (e.button || !e.isPrimary || e.target.closest("[data-act=favToggle]")) return;
  const hit = lpTarget(e.target);
  if (!hit) return;
  lpAt = { x: e.clientX, y: e.clientY };
  lpTimer = setTimeout(() => lpStart(hit, hit.el), LP_MS);
});
document.addEventListener("pointermove", (e) => { if (lpTimer && Math.hypot(e.clientX - lpAt.x, e.clientY - lpAt.y) > 10) lpCancel(); });
["pointerup", "pointercancel", "hashchange"].forEach((n) => window.addEventListener(n, lpCancel));
window.addEventListener("scroll", lpCancel, { passive: true });
// Letting go must not also count as a tap (it would open the coin, or untick it).
window.addEventListener("click", (e) => { if (lpFired && e.detail) { lpFired = false; e.preventDefault(); e.stopPropagation(); } }, true);
// Stop the phone's own long-press menu on those coins.
document.addEventListener("contextmenu", (e) => { if (lpFired || lpTarget(e.target) || (listState.sel && e.target.closest("[data-act=selToggle], [data-act=spotTick]"))) e.preventDefault(); });

// Select button + bar for album and box pages. "coins" = the owned coins on that page.
function pageSelHtml(coins, onAlbum, openKeys) { // openKeys: the album's empty dated spots
  coins = coins.filter((c) => c.status === "owned");
  listState._shown = coins;
  if (!coins.length && !(openKeys && openKeys.length)) return "";
  const nSpots = listState.sel && openKeys ? openKeys.filter((k) => spotTicks().has(k)).length : 0;
  const picked = listState.sel ? coins.filter((c) => listState.sel.has(c.id)) : [];
  return `<div class="toolbar"><button class="btn ${listState.sel ? "on-btn" : ""}" data-act="${listState.sel ? "selDone" : "selStart"}" style="flex:1">${listState.sel ? "Done selecting" : coins.length ? "Select coins" : "Select spots"}</button></div>${listState.sel ? selBarHtml(picked, coins.length, onAlbum, nSpots) : ""}`;
}

// Step 49c: Filter and Select sit on the search box's row.
function coinsButtons() {
  const n = fltChips().length, sel = listState.sel;
  return `<button class="btn" data-act="fltOpen">Filter${n ? " (" + n + ")" : ""}</button>${listState.status === "owned" || (listState.status === "sold" && sellerOn()) ? `<button class="btn ${sel ? "on-btn" : ""}" data-act="${sel ? "selDone" : "selStart"}">${sel ? "Done" : "Select"}</button>` : ""}`;
}
// Everything between the search row and the sort line: filter chips, the count, and the Select bar.
function coinsControls(base, list) {
  listState._base = base; listState._shown = list;
  const chips = fltChips();
  const total = sum(base, qtyOf), n = sum(list, qtyOf);
  const sel = listState.sel;
  const picked = sel ? list.filter((c) => sel.has(c.id)) : [];
  const meltN = sum(list, (c) => (meltEach(c) || 0) * qtyOf(c));
  const sold = listState.status === "sold";
  const val = sold ? sum(list, (c) => num(c.sold && c.sold.amount)) : sum(list, (c) => (bestEach(c) || 0) * qtyOf(c));
  const showCount = chips.length || listState.q.trim() || listState.family || listState.stage;
  return `${chips.length ? `<div class="chips" style="margin-bottom:6px">${chips.map(([k, l]) => `<button class="chip on" data-act="fltDrop" data-k="${k}" aria-label="Remove filter ${esc(l)}">${esc(l)} ✕</button>`).join("")}<button class="chip" data-act="fltClear">Clear all</button></div>` : ""}
    ${showCount ? `<div class="small muted" style="margin:0 2px 10px">${n} of ${total} coin${total === 1 ? "" : "s"} · ${sold ? "Sold for" : "Value"} ${money(val, "$0.00")} · Melt ${money(meltN, "$0.00")}</div>` : ""}
    ${sel ? selBarHtml(picked, list.length, false, 0, sold) : ""}`;
}
function selRow(c) {
  const on = listState.sel.has(c.id);
  return coinRow(c, { miss: true })
    .replace(/data-go="coin-[^"]*"/, `data-act="selToggle" data-id="${esc(c.id)}" aria-pressed="${on}"`)
    .replace('<button class="coin-row"', `<button class="coin-row sel ${on ? "on" : ""}"`)
    .replace(/^(<button[^>]*>)/, `$1<span class="selbox">${on ? "✓" : ""}</span>`);
}

/* ---------- the Filter panel ---------- */
const fltOpts = (list, cur) => list.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(l)}</option>`; }).join("");
function openFilterPanel() {
  const base = listState._base || [], f = listState.f || {};
  const fams = [...new Set([...COMMON_FAMILIES, ...base.map(familyOf)])];
  const metals = [...new Set(base.map((c) => c.metal).filter(Boolean))];
  const groups = groupsPresent(), stacks = stacksPresent();
  const customHolders = [...new Set(allCoins().filter((c) => holderOf(c) === "Other" && (c.packaging || "").trim()).map((c) => c.packaging.trim()))];
  const holders = [...new Set([...HOLDERS, ...customHolders])];
  const srcs = [...new Set(allCoins().map((c) => (c.source || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const customGrades = [...new Set(base.filter((c) => c.grade === "Other" && c.customGrade).map((c) => c.customGrade))];
  const saved = fltSaved();
  const field = (label, inner) => `<label class="f"><span>${label}</span>${inner}</label>`;
  const sel = (k, first, list, cur) => `<select data-flt="${k}"><option value="">${first}</option>${fltOpts(list, cur)}</select>`;
  const keptList = [["none", "Nothing special"], ...albums().map((a) => ["a:" + a.id, "Album: " + albumTitle(a)]), ...storageBoxes().map((b) => ["b:" + b.id, "Storage box: " + b.name]), ...displayBoxes().map((b) => ["b:" + b.id, "Display box: " + b.name]), ...pocketAlbums().map((b) => ["b:" + b.id, "Pocket album: " + b.name]), ...(sellerOn() ? dealerBoxes() : []).map((b) => ["b:" + b.id, "Dealer case: " + b.name]), ...stacks.map((s) => ["s:" + s, "Stack: " + s])];
  openSheet(`<div class="sheet-head"><h2>Filter</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    ${saved.length ? `<div class="card"><b>Saved filters</b>${saved.map((s) => listState._ren === s.id
      ? `<div class="rowline"><input type="text" data-flt-ren value="${esc(s.name)}" maxlength="40"><button class="btn" data-act="fltRenSave" data-id="${esc(s.id)}">Save</button></div>`
      : `<div class="rowline"><button class="link-btn" data-act="fltUse" data-id="${esc(s.id)}">${esc(s.name)}</button><span><button class="link-btn" data-act="fltRen" data-id="${esc(s.id)}">Rename</button> · <button class="link-btn" data-act="fltDel" data-id="${esc(s.id)}">Delete</button></span></div>`).join("")}</div>` : ""}
    ${field("Show", `<select data-flt="status"><option value="owned" ${listState.status === "owned" ? "selected" : ""}>In collection</option><option value="sold" ${listState.status === "sold" ? "selected" : ""}>Sold</option>${goneCoins().length ? `<option value="gone" ${listState.status === "gone" ? "selected" : ""}>Gone</option>` : ""}</select>`)}
    ${field("Coin type", sel("family", "All coin types", fams.map((f) => [f, famLabel(f)]), listState.family || ""))}
    <div class="grid2">${field("Metal", sel("metal", "All metals", metals, listState.metal))}
    ${field("Raw or certified", sel("cert", "Raw + certified", [["raw", "Raw"], ["cert", "Certified"]], listState.cert))}</div>
    ${field("Group", sel("group", "Any group", groups, f.group || ""))}
    ${stacks.length ? field("Stack", sel("stack", "Any stack", stacks, f.stack || "")) : ""}
    ${sellerOn() ? field("Personal or Business", sel("biz", "Both", [["personal", "Personal"], ["business", "Business stock"]], f.biz || "")) : ""}
    ${field("Holder", sel("holder", "Any holder", holders, f.holder || ""))}
    ${srcs.length ? field("Where from", sel("src", "Any source", srcs, f.src || "")) : ""}
    ${field("Kept in", sel("kept", "Anywhere", keptList, f.kept || ""))}
    ${pastKeepFor().length ? field("Keeping for", sel("kf", "Anyone or no one", pastKeepFor(), f.kf || "")) : ""}
    <div class="grid2">${field("Year from", `<input type="number" inputmode="numeric" data-flt="yFrom" value="${esc(f.yFrom || "")}">`)}${field("Year to", `<input type="number" inputmode="numeric" data-flt="yTo" value="${esc(f.yTo || "")}">`)}</div>
    ${field("Mint mark", sel("mint", "Any", FLT_MINTS, f.mint || ""))}
    <div class="grid2">${field("Grade from", sel("gFrom", "Any", GRADES.map((g) => [g, gradeWord(g)]), f.gFrom || ""))}${field("Grade to", sel("gTo", "Any", GRADES.map((g) => [g, gradeWord(g)]), f.gTo || ""))}</div>
    ${field("Grading", sel("ng", "All coins", [["1", "Not graded only"]], f.ng || ""))}
    ${customGrades.length ? field("Custom grade", sel("gCustom", "Any", customGrades, f.gCustom || "")) : ""}
    <div class="grid2">${field("Value from ($)", `<input type="number" inputmode="decimal" data-flt="vFrom" value="${esc(f.vFrom || "")}">`)}${field("Value to ($)", `<input type="number" inputmode="decimal" data-flt="vTo" value="${esc(f.vTo || "")}">`)}</div>
    ${field("Favorites", sel("fav", "All coins", [["1", "Favorites only"]], f.fav || ""))}
    ${field("Missing information", sel("inc", "Any", [["1", "Needs Attention (grade, cost, where from or mint)"]], f.inc || ""))}
    <div class="f"><span>Problems and errors <span class="muted small">(any of the ticked)</span></span>${FLT_PROBS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-flt-prob="${k}" ${(f.probs || []).includes(k) ? "checked" : ""}> ${l}</label>`).join("")}</div>
    <div class="btn-row flt-pin" style="margin-top:10px"><button class="btn primary" data-act="fltApply">Show results</button><button class="btn" data-act="fltClear">Clear all</button></div>
    <div class="card" style="margin-top:12px"><b>Save this filter</b><div class="rowline" style="gap:8px"><input type="text" data-flt-name placeholder="e.g. Inherited silver" maxlength="40"><button class="btn" data-act="fltSave">Save</button></div></div>`);
}
// Copies what's in the open panel into listState (no redraw).
function fltRead() {
  const v = (k) => { const e = document.querySelector('#sheet [data-flt="' + k + '"]'); return e ? e.value : undefined; };
  if (v("status") !== undefined) { if (v("status") !== listState.status) listState.sel = null; listState.status = v("status"); }
  if (v("family") !== undefined) listState.family = v("family") || null;
  if (v("metal") !== undefined) listState.metal = v("metal");
  if (v("cert") !== undefined) listState.cert = v("cert");
  const f = {};
  ["group", "stack", "biz", "holder", "src", "kept", "kf", "yFrom", "yTo", "mint", "gFrom", "gTo", "gCustom", "ng", "vFrom", "vTo", "inc", "fav"].forEach((k) => { const x = v(k); if (x) f[k] = x; });
  const probs = [...document.querySelectorAll("#sheet [data-flt-prob]:checked")].map((e) => e.dataset.fltProb);
  if (probs.length) f.probs = probs;
  const was = listState.f || {}; // set by the shelf, with no box in the panel: keep it when the panel is applied
  if (was.item) f.item = was.item;
  if (was.setKind) f.setKind = was.setKind;
  if (was.see) f.see = was.see;
  listState.f = f;
}
const fltSnap = () => JSON.parse(JSON.stringify({ family: listState.family, metal: listState.metal, cert: listState.cert, status: listState.status, f: listState.f || {} }));

/* ---------- Move many / Set holder ---------- */
let fltLast = null; // { before: [coin docs], msg } for the Undo of the last bulk change
const pickedCoins = () => (listState._shown || []).filter((c) => listState.sel && listState.sel.has(c.id));
function movePlace(c, dest, used) {
  const it = itemOf(c);
  if (c.status !== "owned") return "not in your collection";
  if (dest === "none") {
    if (it === "bullion") return "bars always belong to a stack";
    if (!keptValue(c) && !c.albumId && !c.boxId) return "already nowhere special";
    applyKept(c, ""); return "";
  }
  if (dest.startsWith("a:")) {
    const al = getAlbum(dest.slice(2));
    if (it !== "coin") return "only coins go in albums";
    if (!al || !albumHasType(al, c.typeId)) return "that album is for a different coin type";
    if (c.albumId === al.id) return "already in it";
    applyKept(c, dest); return "";
  }
  if (dest.startsWith("b:")) {
    const b = getBox(dest.slice(2));
    if (!b) return "box not found";
    if (caseOn(b) && isInherited(c)) return "inherited coins can't go in a for-sale case";
    if (caseOn(b) && isKeptFor(c)) return "coins you keep for someone can't go in a for-sale case";
    if (c.boxId === b.id && (!hasSpots(b) || c.boxRow)) return "already in it";
    let spot = null;
    if (hasSpots(b)) {
      for (let t = 1; t <= trayCount(b) && !spot; t++) { const L = trayOf(b, t);
        for (let r = 1; r <= L.rows && !spot; r++) for (let s = 1; s <= L.perRow && !spot; s++) if (!spotCoin(b.id, r, s, c.id, t) && !used.has(b.id + ":" + t + ":" + r + ":" + s)) spot = { t, r, s }; }
      if (!spot) return "no free spot left in " + b.name;
    }
    applyKept(c, dest);
    if (spot) { c.boxRow = String(spot.r); c.boxSlot = String(spot.s); if (trayCount(b) > 1) c.boxTray = String(spot.t); used.add(b.id + ":" + spot.t + ":" + spot.r + ":" + spot.s); }
    return "";
  }
  // a stack: only bars and junk silver coins
  const name = dest.slice(2);
  if (!(it === "bullion" || (it === "coin" && isJunk(c) && c.metal === "Silver"))) return "only bars, rounds and junk silver go in stacks";
  if (stackOf(c) === name) return "already in it";
  applyKept(c, dest); return "";
}
// Applies a change to every picked coin; skipped ones are listed. One Undo puts everything back.
function bulkApply(label, fn, list, doneMsg) { // list and doneMsg are optional (default: the ticked coins)
  const before = [], skipped = [], used = new Set();
  let done = 0;
  (list || pickedCoins()).forEach((c0) => {
    const c = JSON.parse(JSON.stringify(c0));
    const why = fn(c, used);
    if (why === true) return; // left alone on purpose (Set for all, "Only the blank ones"): not listed
    if (why) { skipped.push([labelOf(c0), why]); return; }
    before.push(c0); put("c_" + c.id, c, true); done++;
  });
  fltLast = { before };
  closeSheet(); render();
  const undo = { label: "Undo", fn: actions.fltUndo };
  if (skipped.length) {
    openSheet(`<div class="sheet-head"><h2>${done ? label + ": " + done + " done" : "Nothing changed"}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p class="small">Skipped ${skipped.length}:</p><div class="card">${skipped.map(([n, w]) => `<div class="rowline"><span>${esc(n)}</span><span class="muted small">${esc(w)}</span></div>`).join("")}</div>
      ${done ? `<button class="btn block" data-act="fltUndo" style="margin-top:10px">Undo this</button>` : ""}`);
  } else toast(doneMsg || label + ": " + done + " done.", done ? undo : null);
}

/* ---------- Select > Set purchase info (date, where from, price each) ---------- */
const pcCanChange = (c) => c.status === "owned" && !isInherited(c);
function pcSources() { return [...new Set([...SOURCE_DEFAULTS.filter((x) => x !== "Inherited"), ...allCoins().map((c) => (c.source || "").trim()).filter((x) => x && x !== "Inherited" && !SOURCE_DEFAULTS.some((d) => d.toLowerCase() === x.toLowerCase()))])]; }
const pcSplit = () => (document.querySelector('#sheet input[name="pcMode"]:checked') || {}).value === "split";
// R12-8: coins that already have a typed price are left alone unless "Change all" is ticked.
const pcTyped = (c) => num(c.paid) != null;
const pcPriced = (picks) => (($("#pcAll") || {}).checked ? picks : picks.filter((c) => !pcTyped(c)));
// What price each coin would get, from the sheet's current entries (null = leave prices alone).
function pcEach(picks) {
  const amt = num(($("#pcAmt") || {}).value);
  if (amt == null) return null;
  const split = pcSplit();
  const qty = sum(picks, qtyOf);
  return split ? (qty ? Math.floor((amt / qty) * 100 + 1e-6) / 100 : null) : amt;
}
function pcPreview() {
  const picks = pickedCoins().filter(pcCanChange), el = $("#pcPreview");
  if (!el) return;
  const priced = pcPriced(picks), each = pcEach(priced);
  const typed = picks.filter(pcTyped).length, row = $("#pcAllRow");
  if (row) { row.hidden = !typed || num(($("#pcAmt") || {}).value) == null; $("#pcAllText").textContent = "Change all (replaces " + typed + " typed price" + (typed === 1 ? "" : "s") + ")"; }
  const qty = sum(priced, qtyOf), split = pcSplit(), amt = num(($("#pcAmt") || {}).value);
  const left = split && each != null && amt != null ? Math.round((amt - each * qty) * 100) / 100 : 0;
  el.innerHTML = `Changes <b>${picks.length}</b> coin${picks.length === 1 ? "" : "s"}${qty !== picks.length ? ` (${qty} pieces)` : ""}${each != null ? ` · <b>${money(each)}</b> each${priced.length !== picks.length ? ` on the ${priced.length} with no price` : ""}` : num(($("#pcAmt") || {}).value) != null && !priced.length ? " · every one already has a price" : ""}${split && each != null ? ` = ${money(amt)}` : ""}${left ? `<div class="small muted">${money(Math.abs(left))} ${left > 0 ? "added to" : "taken off"} one coin so it adds up exactly.</div>` : ""}`;
}
document.addEventListener("input", (e) => { if (e.target.closest && e.target.closest("[data-pc]")) pcPreview(); });
document.addEventListener("change", (e) => {
  // "+ Add storage": put the list back as it was first, so Cancel keeps the old choice
  if (e.target.name === "keptBox" && e.target.value === "__add") { e.target.value = (e.target.querySelector("option[selected]") || { value: "" }).value; const st = stashSheet(); boxReturn = { kind: "form", stash: st }; boxForm(null); return; }
  if (e.target.dataset && e.target.dataset.flt === "mv" && e.target.value === "__add") { boxReturn = { kind: "move" }; boxForm(null); return; }
  if (!e.target.matches || !e.target.matches("[data-pc]")) return;
  const o = $("#pcOtherRow"); if (o) o.hidden = ($("#pcSrc") || {}).value !== "Other";
  pcPreview();
});
Object.assign(actions, {
  pcOpen: () => {
    const picked = pickedCoins();
    if (!picked.length) return;
    openSheet(`<div class="sheet-head"><h2>Set purchase info for ${picked.length}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <div class="hint">Only what you fill in changes. Blank boxes leave each coin as it is.</div>
      <label class="f"><span>Date acquired</span><input type="date" id="pcDate" max="${today()}" data-pc></label>
      <label class="f"><span>Where from</span><select id="pcSrc" data-pc><option value="">Leave as is</option>${pcSources().map((x) => `<option>${esc(x)}</option>`).join("")}<option value="Other">Other…</option></select></label>
      <label class="f" id="pcOtherRow" hidden><span>Where did you get them?</span><input type="text" id="pcOther" maxlength="60" placeholder="e.g. flea market"></label>
      <label class="f"><span>Shop, show or seller name (optional)</span><input type="text" id="pcSeller" data-pc data-suggest="seller" autocomplete="off" maxlength="60" placeholder="e.g. Main Street Coins"></label>
      <div class="btn-row" style="margin:8px 0"><label><input type="radio" name="pcMode" value="each" data-pc checked> Price paid each</label><label><input type="radio" name="pcMode" value="split" data-pc> Split a total evenly</label></div>
      <label class="f"><span>Amount</span><input type="number" inputmode="decimal" step="0.01" id="pcAmt" data-pc placeholder="$ (leave blank to keep prices)"></label>
      <label class="switch" id="pcAllRow" hidden><span id="pcAllText"></span><input type="checkbox" id="pcAll" data-pc></label>
      <div class="small" id="pcPreview" style="margin:6px 0"></div>
      <div class="hint">Inherited coins are skipped and listed. Pocket change, Coin roll hunting and Bank roll fill a blank price with face value (a price you typed is kept). One Undo puts everything back.</div>
      <button class="btn primary block" data-act="pcGo" style="margin-top:10px">Save to these coins</button>`);
    pcPreview();
  },
  pcGo: () => {
    const date = ($("#pcDate") || {}).value || "", src = ($("#pcSrc") || {}).value || "";
    const other = (($("#pcOther") || {}).value || "").trim(), seller = (($("#pcSeller") || {}).value || "").trim();
    const picks = pickedCoins().filter(pcCanChange);
    const priced = pcPriced(picks), each = pcEach(priced), pricedIds = new Set(priced.map((c) => c.id));
    if (src === "Other" && !other) { toast("Type where you got them, or pick another source."); return; }
    if (date > today()) { toast("That date is in the future."); return; }
    if (!date && !src && !seller && each == null) { toast("Fill in at least one thing to change."); return; }
    if (each != null && each < 0) { toast("The price can't be negative."); return; }
    // Split a total: rounding to cents can leave a few cents over (3 × $3.33 = $9.99 of $10); one single coin takes them.
    const amt = num(($("#pcAmt") || {}).value), qty = sum(priced, qtyOf);
    const left = pcSplit() && each != null && amt != null ? Math.round((amt - each * qty) * 100) / 100 : 0;
    const fixId = left ? (priced.find((c) => qtyOf(c) === 1) || {}).id : null;
    bulkApply("Purchase info set", (c) => {
      if (c.status !== "owned") return "not in your collection";
      if (isInherited(c)) return "inherited coins keep their own info";
      if (date) c.acquired = date;
      if (src) c.source = src === "Other" ? other : src;
      if (src && each == null && num(c.paid) == null && isFaceSource(c) && faceEach(c) != null) c.paid = moneyStr(faceEach(c)); // F10: switching to Pocket change / Coin roll hunting / Bank roll: you paid face. Only a blank price is filled
      if (seller) c.seller = seller;
      if (each != null && pricedIds.has(c.id)) c.paid = String(c.id === fixId ? Math.round((each + left) * 100) / 100 : each);
      return "";
    });
    listState.sel = null; render();
  },
});

/* ---------- actions ---------- */
Object.assign(actions, {
  fltOpen: () => openFilterPanel(),
  seeSets: (el) => { Object.assign(listState, { family: null, status: "owned", metal: "", cert: "", stage: "", q: "", f: { item: "set", setKind: el.dataset.v } }); go("coins"); },
  seeItems: (el) => { Object.assign(listState, { family: null, status: "owned", metal: "", cert: "", stage: "", q: "", f: { item: el.dataset.v } }); go("coins"); }, // the shelf's Rolls and Sets open just those
  fltApply: () => { fltRead(); closeSheet(); render(); },
  fltClear: () => { listState.metal = ""; listState.cert = ""; listState.f = {}; closeSheet(); render(); },
  fltDrop: (el) => {
    const k = el.dataset.k;
    if (k === "metal" || k === "cert") listState[k] = "";
    else (fltDropKeys[k] || [k]).forEach((x) => delete listState.f[x]);
    render();
  },
  fltSave: () => {
    fltRead();
    const input = document.querySelector("#sheet [data-flt-name]");
    const name = (input ? input.value : "").trim();
    if (!name) { toast("Type a name for this filter first."); return; }
    const list = fltSaved().filter((s) => s.name.toLowerCase() !== name.toLowerCase());
    list.push({ id: "f" + Date.now().toString(36), name, s: fltSnap() });
    saveSettings({ savedFilters: list });
    openFilterPanel(); toast("Saved filter: " + name + ".");
  },
  fltUse: (el) => {
    const s = fltSaved().find((x) => x.id === el.dataset.id);
    if (!s) return;
    Object.assign(listState, { family: s.s.family || null, metal: s.s.metal || "", cert: s.s.cert || "", status: s.s.status || "owned", f: JSON.parse(JSON.stringify(s.s.f || {})) });
    closeSheet(); render();
  },
  fltRen: (el) => { fltRead(); listState._ren = el.dataset.id; openFilterPanel(); },
  fltRenSave: (el) => {
    const input = document.querySelector("#sheet [data-flt-ren]");
    const name = (input ? input.value : "").trim();
    if (!name) { toast("A saved filter needs a name."); return; }
    saveSettings({ savedFilters: fltSaved().map((s) => (s.id === el.dataset.id ? { ...s, name } : s)) });
    listState._ren = null; openFilterPanel();
  },
  fltDel: (el) => {
    fltRead();
    const before = fltSaved(), gone = before.find((s) => s.id === el.dataset.id);
    if (!gone) return;
    saveSettings({ savedFilters: before.filter((s) => s.id !== gone.id) });
    openFilterPanel();
    toast("Deleted saved filter “" + gone.name + "”.", { label: "Undo", fn: () => { saveSettings({ savedFilters: before }); toast("Back again."); } });
  },
  quickPick: (el) => {
    if (!draft || Date.now() - quickPickAt < 500) return; // a double tap must not grade the next coin too
    quickPickAt = Date.now();
    draft.grade = el.dataset.g; delete draft.noGrade; saveDraft();
  },
  fixupStart: () => { fixup.list = null; fixup.on = true; fixup.skip = []; fixup.hist = []; fixup.album = null; fixupNext(); },
  fixupQuick: (el) => { fixup.list = null; fixup.on = true; fixup.skip = []; fixup.hist = []; fixup.album = el.dataset.id; closeSheet(); fixupNext(); }, // 140: Quick grade from an album page
  editEach: () => { // E1-12: the picked coins, one after another, in the order they are shown
    const picked = new Set(pickedCoins().map((c) => c.id));
    const ids = [...new Set([...$$("[data-act=selToggle]").map((x) => x.dataset.id).filter((id) => picked.has(id)), ...picked])];
    if (!ids.length) return;
    listState.sel = null; render();
    Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: ids });
    fixupNext();
  },
  fixupNoNag: async () => { // step 47: "Don't ask again" — this coin leaves Needs attention for good (Ask again on its page undoes it)
    const c = draft && draft.id && getCoin(draft.id); if (!c) return actions.fixupSkip();
    if (fixCardOn(draft)) { draft.noNag = true; fixup.stay = ""; await saveDraft(); if (!(getCoin(c.id) || {}).noNag) return; } // keeps what was just typed in the card
    else { saveCoin({ ...c, noNag: true }); fixup.skip.push(c.id); closeSheet(); fixupNext(); }
    toast("Won't ask about this coin again.", { label: "Undo", fn: () => { const n = { ...getCoin(c.id) }; delete n.noNag; saveCoin(n); toast("Undone."); } });
  },
  fixupSkip: () => { if (draft && draft.id) fixup.skip.push(draft.id); closeSheet(); fixupNext(); },
  fixupBack: () => { fixupBackGo(); }, // 140: back to the coin before this one
  fixupStop: () => { const a = fixup.album; fixup.list = null; fixup.on = false; fixup.album = null; closeSheet(); if (a && getAlbum(a)) go("album-" + a); },
  fixupAlbum: (el) => { const id = el.dataset.id; closeSheet(); go("album-" + id); }, // 134: from the Needs Attention card straight to the coin's album
  needFix: () => { actions.fixupStart(); }, // 4c: the Home button goes straight into the Needs Attention run. S2a V1: it runs over Home, so no hidden Needs Attention filter is left on My Coins afterwards
  needInfo: () => { Object.assign(listState, { family: null, metal: "", cert: "", status: "owned", stage: "", q: "", f: { inc: "home" } }); go("coins"); },
  selGradeOpen: () => { // E1-10: tick every coin on this page that has one of the picked grades
    const counts = new Map();
    (listState._shown || []).forEach((c) => { const g = selGradeKey(c); counts.set(g, (counts.get(g) || 0) + 1); });
    const rank = (g) => (g === "No grade" ? -1 : GRADES.indexOf(g) < 0 ? 999 : GRADES.indexOf(g));
    openSheet(`<div class="sheet-head"><h2>Select by grade</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p class="small muted">Tick the grades you want. The coins with those grades get selected.</p>
      ${[...counts.keys()].sort((a, b) => rank(a) - rank(b)).map((g) => `<label class="chk" style="min-height:44px"><input type="checkbox" data-selg="${esc(g)}"> <span style="flex:1">${esc(gradeWord(g))}</span> <span class="muted small">${counts.get(g)}</span></label>`).join("")}
      <div class="btn-row" style="margin-top:10px"><button class="btn primary block" data-act="selGradeGo">Select them</button></div>`);
  },
  selGradeGo: () => {
    const want = new Set([...document.querySelectorAll("#sheet [data-selg]:checked")].map((x) => x.dataset.selg));
    if (!want.size) { toast("Tick at least one grade."); return; }
    listState.sel = new Set((listState._shown || []).filter((c) => want.has(selGradeKey(c))).map((c) => c.id));
    closeSheet(); render();
  },
  selForSale: () => bulkApply("Put up for sale", (c) => { // the one-coin For sale step (putForSale), so Inherited / Keeping-for are skipped
    if (c.status !== "owned") return "not in your collection";
    if (noSell(c)) return isInherited(c) ? "inherited" : "keeping for someone";
    if (stageOf(c) === "forsale") return "already for sale";
    c.stage = "forsale"; return "";
  }),
  selStart: () => { listState.sel = new Set(); listState.incBars = false; render(); },
  selBars: () => { listState.incBars = !listState.incBars; render(); },
  slotNoSel: () => toast("A blank spot can't be ticked. Tap Done selecting to add a coin to it."), // 122
  spotTick: (el) => { const t = spotTicks(), k = el.dataset.spot; if (t.has(k)) t.delete(k); else t.add(k); render(); },
  spotAddSel: () => { const r = currentRoute(); if (r.view === "album") openFillAlbum(r.id, false, [...spotTicks()]); },
  selDone: () => { listState.sel = null; listState.incBars = false; render(); },
  selToggle: (el) => { const id = el.dataset.id; if (listState.sel.has(id)) listState.sel.delete(id); else listState.sel.add(id); render(); },
  selAll: () => { (listState._shown || []).forEach((c) => listState.sel.add(c.id)); render(); },
  selNone: () => { listState.sel = new Set(); render(); },
  mvOpen: () => {
    const picked = pickedCoins();
    if (!picked.length) return;
    const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
    openSheet(`<div class="sheet-head"><h2>Move ${picked.length} to…</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <label class="f"><span>Kept in</span><select data-flt="mv"><option value="">Pick where…</option>${opt("none", "Nothing special")}
        ${albums().map((a) => opt("a:" + a.id, "Album: " + albumTitle(a))).join("")}
        ${storageBoxes().map((b) => opt("b:" + b.id, "Storage box: " + b.name)).join("")}${displayBoxes().map((b) => opt("b:" + b.id, "Display box: " + b.name)).join("")}${pocketAlbums().map((b) => opt("b:" + b.id, "Pocket album: " + b.name)).join("")}${(sellerOn() ? dealerBoxes() : []).map((b) => opt("b:" + b.id, "Dealer case: " + b.name)).join("")}
        ${stackNames().map((s) => opt("s:" + s, "Stack: " + s)).join("")}<option value="__add">+ Add storage…</option></select></label>
      <div class="hint">Boxes with numbered spots fill the next free spots. Anything that can't go there is skipped and listed. One Undo puts everything back.</div>
      <button class="btn primary block" data-act="mvGo" style="margin-top:10px">Move</button>`);
  },
  mvGo: () => {
    const e = document.querySelector('#sheet [data-flt="mv"]');
    const dest = e ? e.value : "";
    if (!dest) { toast("Pick where to move them."); return; }
    bulkApply("Moved", (c, used) => movePlace(c, dest, used));
    listState.sel = null; render(); // Select closes once the move is done
  },
  toOpen: () => { // "Take out of album": loose by default, or into a box / stack; coins are never deleted
    const picked = pickedCoins();
    if (!picked.length) return;
    openSheet(`<div class="sheet-head"><h2>Take out of album</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p class="small">${picked.length} selected. They stay in your collection.</p>
      <label class="f"><span>Where do they go?</span><select data-flt="to">${placeOptionsHtml("none")}</select></label>
      <div class="hint">Coins not in an album are skipped and listed. One Undo puts everything back.</div>
      <button class="btn primary block" data-act="toGo" style="margin-top:10px">Take out</button>`);
  },
  toGo: () => {
    const e = document.querySelector('#sheet [data-flt="to"]');
    const dest = e ? e.value : "none";
    bulkApply("Taken out of album", (c, used) => (c.albumId && getAlbum(c.albumId) ? movePlace(c, dest, used) : "not in an album"));
    listState.sel = null; render();
  },
  hdOpen: () => {
    const picked = pickedCoins();
    if (!picked.length) return;
    openSheet(`<div class="sheet-head"><h2>Set holder for ${picked.length}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <label class="f"><span>Holder</span><select data-flt="hd"><option value="">Pick a holder…</option>${HOLDERS.filter((h) => h !== "Album" && h !== "Other").map((h) => `<option>${esc(h)}</option>`).join("")}</select></label>
      <div class="hint">Only coins change; sets and rolls are skipped. One Undo puts everything back.</div>
      <button class="btn primary block" data-act="hdGo" style="margin-top:10px">Set holder</button>`);
  },
  hdGo: () => {
    const e = document.querySelector('#sheet [data-flt="hd"]');
    const h = e ? e.value : "";
    if (!h) { toast("Pick a holder."); return; }
    bulkApply("Holder set", (c) => {
      if (itemOf(c) !== "coin") return "only coins have this holder list";
      if (c.status !== "owned") return "not in your collection";
      if (normHolder(c.holder) === h) return "already " + h;
      c.holder = normHolder(h); return "";
    });
  },
  fltUndo: () => {
    if (!fltLast) return;
    fltLast.before.forEach((d) => put("c_" + d.id, d, true));
    fltLast = null; closeSheet(); render(); toast("Undone.");
  },
});
if (typeof SNAPSHOT_BLOCK !== "undefined") ["mvGo", "hdGo", "pcOpen", "pcGo", "fltSave", "fltRenSave", "fltDel", "fltUndo"].forEach((a) => SNAPSHOT_BLOCK.add(a));

/* --- Fix-up run (idea 117): one button walks through the coins that need info; Save goes to the next --- */
const fixup = { on: false, skip: [], hist: [], album: null, list: null }; // list = the picked coins of Edit one by one (E1-12)
// Step 28 (idea 140): Quick grade = the same run, limited to one album's coins that still have no grade.
const albumNoGrade = (aid) => ownedCoins().filter((c) => c.albumId === aid && missingOf(c).includes("grade")).sort((a, b) => (num(a.year) || 0) - (num(b.year) || 0) || String(a.mint || "").localeCompare(String(b.mint || "")));
const fixupStill = (c) => (fixup.list ? true : fixup.album ? missingOf(c).includes("grade") : needsOf(c).length > 0); // does this coin still need what the run is fixing?
const fixupQueue = () => fixup.list ? fixup.list.filter((id) => !fixup.skip.includes(id)).map((id) => getCoin(id)).filter((c) => c && c.status === "owned") : fixup.album ? albumNoGrade(fixup.album).filter((c) => !fixup.skip.includes(c.id)) : (listState._shown && listState.f && listState.f.inc ? listState._shown : needInfoCoins()).map((c) => getCoin(c.id)).filter((c) => c && needsOf(c).length && !fixup.skip.includes(c.id));
function fixupOpen(id) { fixup.stay = ""; fixup.card = { id, need: needsOf(getCoin(id) || {}) }; fixup.opening = true; try { openCoinForm(id); } finally { fixup.opening = false; } fixup.hist = (fixup.hist || []).filter((x) => x !== id); fixup.hist.push(id); }
function fixupNext() {
  const q = fixupQueue();
  const keep = fixup.undoToast; fixup.undoToast = null; // S2-C5: the last coin's "Saved ... Undo" stays instead of being replaced
  if (!q.length && fixup.list) { const n = fixup.list.length; fixup.on = false; fixup.list = null; toast("Done. That was all " + n + " coin" + (n === 1 ? "" : "s") + "."); render(); return; }
  if (!q.length) { const a = fixup.album; fixup.on = false; fixup.album = null; if (keep) toast("All caught up. " + keep[0], keep[1]); else toast(a ? "All caught up. Every coin in this album has a grade." : "All caught up. Nothing left that needs attention."); if (a && getAlbum(a)) go("album-" + a); else render(); return; }
  fixupOpen(q[0].id);
}
// Back: reopen the coin before this one (undoes a Skip). The coin you leave is not marked skipped.
function fixupBackGo() {
  const cur = draft && draft.id, h = (fixup.hist || []).filter((x) => x !== cur);
  while (h.length && !getCoin(h[h.length - 1])) h.pop();
  if (!h.length) return;
  const prev = h[h.length - 1]; fixup.hist = h.slice(0, -1); fixup.skip = fixup.skip.filter((x) => x !== prev && x !== cur);
  closeSheet(); fixupOpen(prev);
}
// Small bar at the top of the edit form while a run is going.
// E1-5: in Quick grade the grades come first; tapping one saves and opens the next coin.
let quickPickAt = 0;
function quickGradeButtons(d) {
  const al = d.albumId && getAlbum(d.albumId), sl = al && (al.slots || []).find((x) => x.id === d.slotId);
  const proof = !!(d._proof || (sl && sl.pf));
  const grades = (d.gradeMode === "cert" ? CERT_GRADES : GRADES).filter((g) => isProofGrade(g) === proof);
  return `<div class="quick-grades">${grades.map((g) => `<button type="button" class="btn ${d.grade === g ? "primary" : ""}" data-act="quickPick" data-g="${esc(g)}">${esc(gradeWord(g))}</button>`).join("")}</div>`;
}
// Step 49c (R12-12): the Needs Attention card. Which coin it is, then only the boxes it is missing, then the rest of the form below.
// The boxes are the form's own fields moved up into the card, so each shows once and saving is the one usual path (saveDraft).
const fixCardOn = (d) => !!(fixup.on && !fixup.album && !fixup.list && d && !d._isNew && fixup.card && fixup.card.id === d.id && getCoin(d.id));
const fixLeft = (d) => fixupQueue().length + (fixupQueue().some((c) => c.id === d.id) ? 0 : 1);
function fixWhere(c) {
  const al = c.albumId && getAlbum(c.albumId), spot = al && (al.slots || []).find((s) => s.id === c.slotId);
  return [al ? albumTitle(al) + (spot ? ", " + slotLabel(spot, al) + " spot" : "") : "", c.boxId && getBox(c.boxId) ? boxText(c) : "", stackOf(c)].filter(Boolean).join(" \u00B7 ") || "Loose";
}
function fixCardHtml(d) {
  const c = getCoin(d.id), left = fixLeft(d), need = fixup.card.need, ph = (c.photos || [])[0], src = ph ? photoSrc(ph) : "";
  const alb = c.albumId && getAlbum(c.albumId), canBack = (fixup.hist || []).some((x) => x !== d.id && getCoin(x));
  const where = alb ? `\u{1F4D6} In <button type="button" class="link-btn" data-act="fixupAlbum" data-id="${esc(alb.id)}">${esc(albumTitle(alb))}</button>${esc(fixWhere(c).slice(albumTitle(alb).length))}` : esc(fixWhere(c));
  return `<div class="card fix-card" id="fixCard"><b>Needs Attention: ${left} ${left === 1 ? "coin" : "coins"} left</b>
    <div class="fix-who">${src ? `<img src="${esc(src)}" alt="">` : ""}<div><b>${esc(labelOf(c))}</b><div class="small">ID ${esc(c.cid || "No ID")}</div><div class="small fix-where">${where}</div></div></div>
    <div class="small">${esc(needsText(c) || "Nothing missing")}.${need.includes("value") ? " " + ZERO_NOTE : ""}${need.includes("check mint") ? " Pick the mint: No mint mark, P only if the coin shows a P, or Can't tell." : ""}</div>
    ${need.includes("grade") ? `<div class="small" style="margin-top:4px"><a class="link-btn" href="${esc(photoGuideUrl(d))}" target="_blank" rel="noopener">${esc(photoGuideText(d))} \u2197</a></div>` : ""}
    <div id="fixBoxes"></div>
    <button type="submit" class="btn primary block fix-go">Next \u2192</button>
    <div class="fix-row">${canBack ? `<button type="button" class="btn" data-act="fixupBack">\u2039 Back</button>` : ""}<button type="button" class="btn" data-act="fixupSkip" id="fixSkip" hidden>Skip this one</button><button type="button" class="btn" data-act="fixupStop">Done for now</button></div>
    <details class="fix-stop"><summary>More\u2026</summary><div class="small">Stop asking:</div><div class="fix-row">${need.includes("grade") ? `<button type="button" class="btn" data-act="fixupNoGrade">Just the grade</button>` : ""}${need.includes("cost") ? `<button type="button" class="btn" data-act="fixupNoCost">Just the cost</button>` : ""}<button type="button" class="btn" data-act="fixupNoNag">Everything for this coin</button></div></details>
    <div class="small">Next = ask later. Stop asking = never; Ask again on the coin's page undoes it.</div></div>`;
}
const FIX_BOX = { grade: "[data-f=grade]", "where from": ".src-chips", cost: "[data-f=paid]", value: "[data-f=value]", "inherit date": "[data-f=acquired]", weight: "[data-f=oz]", year: "[data-f=year]", "check mint": "[data-f=mint]", photo: "#photoInput", "where kept": "[data-kept]", "cert number": "[data-f=cert]", "silver?": "[data-f=variety]" };
const fixMintWord = (v) => (v === "-" ? "No mint mark" : v === CANT_TELL ? "Can't tell" : v);
const fixShortName = (c) => (TYPE_BY_ID[c.typeId] ? dualName(c.typeId, c.year, `${c.year || ""}${c.mint && c.mint !== CANT_TELL && c.mint !== "-" ? "-" + c.mint : ""} ${shortName(TYPE_BY_ID[c.typeId])}`.trim()) : labelOf(c));
function fixCardLayout() {
  const form = $("#coinForm"), card = $("#fixCard");
  if (!form || !card || !draft || !fixCardOn(draft)) return;
  form.prepend(card); // inside the form, so its Save + next and the moved fields work as usual
  const boxes = card.querySelector("#fixBoxes");
  [...fixup.card.need].sort((a, b) => (b === "value") - (a === "value")).forEach((n) => { // a coin counting $0: Value goes first, so it isn't buried below the grade boxes
    const el = FIX_BOX[n] && [...form.querySelectorAll(FIX_BOX[n])].find((x) => !boxes.contains(x));
    if (!el) return;
    const wrap = n === "grade" ? el.closest(".grade-row") : n === "where from" ? el.closest(".f") : el.closest("label");
    if (!wrap) return;
    if (n === "inherit date") { // step 49d: pick which inheritance first (it carries the date); the typed date is the backup
      const inh = form.querySelector(".inh-box");
      if (inh) { boxes.appendChild(inh); const or = document.createElement("div"); or.className = "small"; or.textContent = "Or type the date you got it:"; boxes.appendChild(or); }
    }
    boxes.appendChild(wrap);
    if (n === "value") { // custom coin counting $0: the metal and weight boxes sit beside the Value box
      ["metal", "oz"].forEach((f) => { const e2 = form.querySelector(`[data-f=${f}]`), w2 = e2 && e2.closest("label"); if (w2 && !boxes.contains(w2)) boxes.appendChild(w2); });
    }
    if (n === "grade") { // the Proof switch goes with it (a proof coin needs the PR list), and the box for an "Other" grade
      el.dataset.fix = "grade";
      const pf = form.querySelector("[data-act=toggleProof]"), cg = form.querySelector("[data-f=customGrade]");
      if (pf) wrap.before(pf.closest("label"));
      if (cg) wrap.after(cg.closest("label"));
    }
    if (n === "check mint") {
      el.hidden = true;
      const row = document.createElement("div"); row.className = "fix-row fix-mints";
      row.innerHTML = [...el.options].filter((o) => o.value).map((o) => `<button type="button" class="chip ${o.selected ? "on" : ""}" data-act="fixMint" data-v="${esc(o.value)}">${esc(fixMintWord(o.value))}</button>`).join("");
      boxes.appendChild(row);
    }
    if (n === "silver?") { // R13-9: one tap, 40% silver or clad (the variety box does the saving)
      el.hidden = true;
      const row = document.createElement("div"); row.className = "fix-row fix-mints";
      row.innerHTML = [SILVER_CLAD, CN_CLAD].map((v) => `<button type="button" class="chip ${el.value === v ? "on" : ""}" data-act="fixSilver" data-v="${esc(v)}">${v === SILVER_CLAD ? "40% silver" : "Clad (no silver)"}</button>`).join(""); // S2-C4: both buttons, even when the price list has only one
      boxes.appendChild(row);
    }
  });
  // R13-18: a box the card says is missing isn't "(optional)".
  const walk = document.createTreeWalker(boxes, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) if (n.nodeValue.includes("(optional)")) n.nodeValue = n.nodeValue.replace(/\s*\(optional\)/, "");
  // A thin bar that stays on screen once the card has scrolled away.
  const sheet = form.closest(".sheet"), head = sheet && sheet.querySelector(".sheet-head");
  const pin = document.createElement("div"); pin.className = "fix-pin"; pin.hidden = true;
  const left = fixLeft(draft);
  const short = fixShortName(draft);
  pin.innerHTML = `<div><span><b>${esc(short)}</b><br>${left} left</span><button type="button" class="btn" data-act="fixTop">\u2191 Missing</button><button type="submit" class="btn primary fix-go">Next \u2192</button></div>`;
  form.prepend(pin);
  if (head) pin.style.top = head.offsetHeight - 16 + "px";
  // S2-V15: the rest of the form folds under one button while the run is on; the yellow card stays as it is.
  const rest = [...form.children].filter((x) => x !== card && x !== pin && !x.classList.contains("btn-row"));
  if (rest.length && !form.querySelector(".fix-more")) {
    const more = document.createElement("details"); more.className = "fix-more";
    more.innerHTML = "<summary>Edit everything else</summary>";
    rest.forEach((x) => more.appendChild(x));
    const row = form.querySelector(".btn-row"); if (row) row.before(more); else form.appendChild(more);
  }
  if (fixup.card.base == null) fixup.card.base = fixSnap(draft); // step 52j: what the coin looked like when it opened
  fixButtons();
  if (typeof IntersectionObserver !== "undefined") new IntersectionObserver((es) => { const e = es[es.length - 1]; pin.hidden = e.isIntersecting || !e.rootBounds || e.boundingClientRect.top > e.rootBounds.top; }, { root: sheet, rootMargin: "-60px 0px 0px 0px" }).observe(card);
}
// Picking a grade in the card saves it. Still missing something: same coin again. Nothing left: the next coin.
document.addEventListener("change", (e) => {
  const el = e.target;
  if (!el.dataset || el.dataset.fix !== "grade" || !el.value || el.value === "Other" || !draft || !fixCardOn(draft)) return;
  fixup.stay = draft.id; fixup.picked = draft.id; saveDraft();
});
// Step 52j: the buttons say "Next \u2192" until something is changed, then "Save + next". Next saves nothing.
// Compared by what the form holds (blank and missing are the same), so changing a box and changing it back is no change.
function fixSnap(d) {
  return JSON.stringify(Object.keys(d).filter((k) => !k.startsWith("_") || /^_(p(Paid|Date|Where|Seller|Notes)|inhFrom|inhDate)$/.test(k)).sort()
    .map((k) => [k, d[k]]).filter(([, v]) => !(v == null || v === "" || v === false || (Array.isArray(v) && !v.length))));
}
const fixChanged = (d) => fixup.card.base != null && fixSnap(d) !== fixup.card.base;
function fixButtons() {
  const form = $("#coinForm");
  if (!form || !draft || !fixCardOn(draft)) return;
  const word = fixChanged(draft) ? "Save + next" : "Next \u2192";
  // Only touch a button whose word changes: rewriting it between press and release loses the tap on iPhone (R13x).
  const sk = form.querySelector("#fixSkip"); if (sk) sk.hidden = !fixChanged(draft); // Next already skips; Skip only matters once something is typed
  form.querySelectorAll("button[type=submit]").forEach((b) => { if (b.textContent !== word) b.textContent = word; });
}
["input", "change", "click"].forEach((t) => document.addEventListener(t, () => fixButtons())); // after the form's own handlers (loaded earlier)
document.addEventListener("submit", (e) => {
  fixup.stay = ""; // Save + next always moves on
  if (e.target.id !== "coinForm" || !draft || !fixCardOn(draft) || fixChanged(draft)) return;
  e.preventDefault(); e.stopPropagation(); actions.fixupSkip();
}, true);
Object.assign(actions, {
  fixTop: (el) => { const s = el.closest(".sheet"); if (s) s.scrollTop = 0; },
  fixSilver: (el) => { // one tap saves, like a grade picked in the card (Undo on the toast)
    if (!draft || !getCoin(draft.id)) return;
    draft.variety = el.dataset.v; bicentSync(draft);
    fixup.stay = draft.id; fixup.picked = draft.id; saveDraft();
  },
  fixMint: (el) => {
    const sel = $("#fixCard [data-f=mint]"); if (!sel) return;
    sel.value = el.dataset.v; sel.dispatchEvent(new Event("change", { bubbles: true }));
    el.parentNode.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === el));
  },
  fixupNoCost: async () => { // step 49d: "Just the cost" (you don't know what you paid): stops asking; totals still say they're estimates
    const id = draft && draft.id; if (!id || !getCoin(id)) return;
    draft.noCost = true; fixup.stay = id;
    await saveDraft();
    const after = getCoin(id);
    if (after && after.noCost) toast(`${fixShortName(after)}: won't ask the cost`, { label: "Undo", ms: 14000, fn: () => { const n = { ...getCoin(id) }; delete n.noCost; saveCoin(n); toast("Undone."); } });
  },
  fixupNoGrade: async () => { // "Just the grade": the existing can't-grade mark; cost and the rest are still asked
    const id = draft && draft.id; if (!id || !getCoin(id)) return;
    draft.grade = ""; draft.noGrade = true; fixup.stay = id;
    await saveDraft();
    const after = getCoin(id);
    if (after && after.noGrade) toast("Won't ask for this coin's grade.", { label: "Undo", fn: () => { const n = { ...getCoin(id) }; delete n.noGrade; saveCoin(n); toast("Undone."); } });
  },
});
function fixupBar(d) {
  if (!fixup.on || d._isNew) return "";
  if (fixCardOn(d)) return fixCardHtml(d);
  const left = fixupQueue().length + (fixupQueue().some((c) => c.id === d.id) ? 0 : 1), alb = d.albumId && getAlbum(d.albumId); // idea 134: say which album the coin is in; tap opens it
  const albLine = alb ? `<div class="small" style="color:#4a4130;margin-top:2px">\u{1F4D6} In <button type="button" class="link-btn" style="color:#6b4a00;text-decoration:underline" data-act="fixupAlbum" data-id="${esc(alb.id)}">${esc(albumTitle(alb))}</button></div>` : "";
  const quick = !!fixup.album, canBack = (fixup.hist || []).some((x) => x !== d.id && getCoin(x));
  const guide = `<a class="link-btn" style="color:#6b4a00;text-decoration:underline" href="${esc(photoGuideUrl(d))}" target="_blank" rel="noopener">${esc(photoGuideText(d))} \u2197</a>`;
  return `<div class="card" style="background:#fff7e0;margin-bottom:10px"><b style="color:#2a2418">${fixup.list ? "Edit one by one" : quick ? "Quick grade" : "Needs Attention"}: ${left} ${left === 1 ? "coin" : "coins"} left</b>${albLine}<div class="small" style="color:#4a4130">${fixup.list ? `<b>${esc(labelOf(d))}</b><br>Change what you need, then Save + next.` : quick ? "Tap a grade: it saves and the next coin opens." : `${esc(needsText(d) || "Nothing missing")}.${needsOf(d).includes("check mint") ? " Pick the mint: No mint mark, P only if the coin shows a P, or Can't tell." : ""} Save moves to the next coin.`}</div>${!fixup.list && (quick || needsOf(d).includes("grade")) ? `<div class="small" style="margin-top:4px">${guide}</div>` : ""}<div class="row" style="gap:8px;margin-top:6px">${canBack ? `<button type="button" class="btn" data-act="fixupBack">\u2039 Back</button>` : ""}<button type="button" class="btn" data-act="fixupSkip">Skip this one</button>${!fixup.list && !quick && d.id && getCoin(d.id) ? `<button type="button" class="btn" data-act="fixupNoNag">Don't ask again</button>` : ""}<button type="button" class="btn" data-act="fixupStop">Stop</button></div>${!fixup.list && !quick && d.id && getCoin(d.id) ? `<div class="small" style="color:#4a4130;margin-top:6px">Skip = ask later. Don't ask again = never; Ask again on the coin's page undoes it.</div>` : ""}${quick ? quickGradeButtons(d) : ""}</div>`;
}
// E1-7: the pinned Select bar sits right under the top bar, whatever its height is on this phone.
if (typeof ResizeObserver !== "undefined" && document.querySelector(".topbar")) new ResizeObserver(() => document.documentElement.style.setProperty("--topbar-h", document.querySelector(".topbar").offsetHeight + "px")).observe(document.querySelector(".topbar"));
