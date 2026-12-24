// Change coin ID, new / edit album forms (split from app.js; plain script, shares the page's global names)
/* --- Change a coin's ID (Step 7.0) --- */
function openEditId(id, msg) {
  const c = getCoin(id);
  if (!c) return;
  openSheet(`<div class="sheet-head"><h2>Coin ID</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
  <p class="small muted">The ID is what you write on the flip. Type anything you like, such as A17. Two coins can't share one.</p>
  <form id="idForm" data-id="${esc(c.id)}"><label class="f"><span>ID</span><input type="text" name="cid" value="${esc(c.cid || "")}" autocapitalize="off" maxlength="40"></label>
  ${msg ? `<div class="hint" style="color:var(--bad)">${esc(msg)}</div>` : ""}
  <div class="btn-row"><button class="btn primary" type="submit">Save ID</button><button class="btn" type="button" data-act="closeSheet">Cancel</button></div></form>`);
}

/* --- New album --- */
function openNewAlbum() {
  openSheet(`<div class="sheet-head"><h2>New album</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
  <form id="albumForm">
    <label class="f"><span>Coin type</span><input type="search" id="albumTypeFind" list="albumTypeList" placeholder="Type a coin, e.g. Kennedy 1964-2002" autocomplete="off"></label>
    <datalist id="albumTypeList">${COIN_TYPES.map((t) => `<option value="${esc(t.name)}">`).join("")}</datalist>
    <div class="hint" id="albumTypeHint">Pick a coin type to start. Add the years to fill in everything at once.</div>
    ${albumTypeRows([], true)}
    <div class="grid2">
      <label class="f"><span>Brand</span><select name="brand">${ALBUM_BRANDS.map((b) => `<option>${b}</option>`).join("")}</select></label>
      <label class="f"><span>Album number</span><input type="text" name="number" placeholder="e.g. 9128"></label>
    </div>
    <div class="hint" id="albumLookupHint"></div>
    <label class="f"><span>Is the album empty?</span><select name="fill"><option value="empty">Empty, nothing in it yet</option><option value="has">Already has coins in it</option></select></label>
    <label class="f"><span>Name (optional)</span><input type="text" name="name" placeholder="Named after the coin type"></label>
    <div class="name-hint">The gray name is used if you leave this empty.</div>
    ${albumColorField("red")}
    <label class="f inline-check"><input type="checkbox" name="inherited"> <span>This album was inherited</span></label>
    ${typeof albumKeptField === "function" ? albumKeptField(null) : ""}
    <label class="f"><span>Kind of album</span><select name="layout" id="albumLayout">
      <option value="dates">Dates and mint marks (most albums)</option><option value="set">Type set (one coin of each type)</option></select></label>
    ${proofSelect("")}
    <div class="grid2">
      <label class="f"><span>From year</span><input type="number" name="start" id="albumStart" placeholder="e.g. 1964"></label>
      <label class="f"><span>To year</span><input type="number" name="end" id="albumEnd" placeholder="e.g. 2002"></label>
    </div>
    <label class="f inline-check" id="albumWRow" hidden><input type="checkbox" name="wq"> <span>Add 2019-W and 2020-W quarter spots</span></label>
    <div class="hint" id="albumHint">Use the years printed on your album. Each coin type gets spots for the dates and mint marks struck in those years. You can add, hide or reorder spots later.</div>
    <details><summary>More</summary>
      <label class="f"><span>Extra blank spots</span><input type="number" inputmode="numeric" name="blanks" min="0" max="200" value="0"></label>
      <div class="hint">For empty spots with no date printed, often at the end of an album. Any coin fits one. They never count in "owned" or Add missing.</div>
    </details>
    <div class="btn-row"><button class="btn primary needs" type="submit" id="albumCreate">Create album</button><button class="btn" type="button" data-act="closeSheet">Cancel</button></div>
  </form>`);
}
// One coin-type picker per type in the album, with "+ Add another coin type".
function albumTypeRow(id, i) {
  return `<div class="type-row">${typeSelect("typeId", id, "data-albumtype")}${i ? `<button type="button" class="type-del" data-act="albumDelType" aria-label="Remove this type">✕</button>` : ""}</div>`;
}
function albumTypeRows(ids, hidden) {
  return `<div class="f" id="albumTypesBlock" ${hidden ? "hidden" : ""}><span>Coin types in this album</span><button type="button" class="link-btn" data-act="albumAddType">+ Add another coin type</button><div id="albumTypes">${ids.map(albumTypeRow).join("")}</div><div class="hint" id="warOffer" hidden>Most folders also have war nickel (silver) holes: <button type="button" class="link-btn" data-act="addWarNickel">+ Add War Nickels</button></div></div>`;
}
// The West Point (W) park quarters of 2019 and 2020 get spots only when asked for: many albums have none.
const isWQuarterSpot = (s) => s.t === "atb-quarter" && s.m === "W" && !s.pf;
const withoutWQuarters = (slots) => slots.filter((s) => !isWQuarterSpot(s));
function albumWTick() {
  const f = $("#albumForm"), row = $("#albumWRow");
  if (!f || !row) return;
  const start = num(f.querySelector("[name=start]").value) ?? 0, end = num(f.querySelector("[name=end]").value) ?? 9999;
  row.hidden = !(readAlbumTypes(f).includes("atb-quarter") && f.querySelector("[name=layout]").value !== "set" && Math.min(start, end) <= 2020 && Math.max(start, end) >= 2019);
}
document.addEventListener("input", (e) => { if (e.target.form && e.target.form.id === "albumForm") albumWTick(); });
document.addEventListener("change", (e) => { if (e.target.form && e.target.form.id === "albumForm") albumWTick(); });
function proofSelect(cur) {
  cur = cur === true ? "all" : cur || "";
  const o = (v, l) => `<option value="${v}" ${cur === v ? "selected" : ""}>${l}</option>`;
  return `<label class="f"><span>Proof spots</span><select name="proofs">${o("", "None")}${o("s", "S proofs only (1968 on)")}${o("all", "All proofs")}</select></label>`;
}
function readAlbumTypes(form) { return [...new Set(new FormData(form).getAll("typeId").filter((id) => TYPE_BY_ID[id]))]; }
// Check the album's types and years. Returns a message, or "" when it's fine.
function albumProblem(types, layout, start, end) {
  if (!types.length) return "Pick at least one coin type.";
  if (layout === "set") return "";
  const off = types.find((id) => { const t = TYPE_BY_ID[id]; return t.start > end || typeLastYear(t) < start; });
  if (off) return TYPE_BY_ID[off].name + " wasn't made in " + start + "–" + end + ".";
  const lo = Math.min(...types.map((id) => TYPE_BY_ID[id].start)), hi = Math.max(...types.map((id) => typeLastYear(TYPE_BY_ID[id])));
  if (start < lo || end > hi) return "These coin types cover " + lo + "–" + hi + ".";
  return "";
}
function typeOptions(sel) {
  const { recent, rest } = typesRecentFirst(COIN_TYPES);
  const opt = (t) => `<option value="${t.id}" ${sel === t.id ? "selected" : ""}>${esc(t.name)} (${t.start}–${t.end})</option>`;
  return recent.length ? `<optgroup label="Recent">${recent.map(opt).join("")}</optgroup><optgroup label="All types">${rest.map(opt).join("")}</optgroup>` : rest.map(opt).join("");
}
const firstAlbumType = () => TYPE_BY_ID[recentTypeIds()[0]] || COIN_TYPES[0];
function doNewAlbum(form) {
  const fd = new FormData(form);
  const types = readAlbumTypes(form);
  if (!types.length) { // say what's missing and take you there, instead of a button that does nothing
    toast("Pick a coin type first: type its name in Coin type at the top, then tap it in the list.");
    const q = $("#albumTypeFind"); if (q) { q.scrollIntoView({ block: "center" }); q.focus(); }
    return;
  }
  const layout = fd.get("layout") === "set" ? "set" : "dates";
  const info0 = typeof lookupAlbum === "function" ? lookupAlbum(fd.get("brand"), fd.get("number")) : null;
  const t = TYPE_BY_ID[types[0]];
  let start = num(fd.get("start")) ?? (t ? t.start : 0), end = num(fd.get("end")) ?? (t ? t.end : 0);
  if (start > end) [start, end] = [end, start];
  const prob = albumProblem(types, layout, start, end);
  if (prob) { toast(prob); return; }
  // A number we don't know must not quietly give the first coin type: the type has to be picked by hand.
  if (!info0 && String(fd.get("number") || "").trim() && fd.get("brand") !== "Other" && !form.dataset.touched) { toast("That album number isn't in our list. Pick the coin type and years yourself, then tap Create."); return; }
  const proofs = (layout !== "set" && fd.get("proofs")) || "";
  if (proofs && !hasProofs(types)) { toast("The app doesn't have proof dates for these coin types yet. Add proof spots with + Add a spot."); return; }
  const a = { kind: "album", id: uid(), brand: fd.get("brand"), number: info0 ? info0.number : (fd.get("number") || "").trim(), name: (fd.get("name") || "").trim(), inherited: !!fd.get("inherited"), typeId: types[0], typeIds: types, layout, start, end, proofs, removed: [], createdAt: Date.now() };
  if (fd.get("brand") === "Other") a.color = String(fd.get("color") || "red");
  if (typeof applyAlbumKept === "function") applyAlbumKept(a, fd);
  a.slots = buildAlbumSlots(types, layout, start, end, proofs, info0 && info0.spotVarieties);
  if (!fd.get("wq")) a.slots = withoutWQuarters(a.slots);
  const nb = Math.min(200, Math.max(0, Math.round(num(fd.get("blanks")) || 0)));
  if (nb) a.slots = [...a.slots, ...Array.from({ length: nb }, newBlankSpot)]; // step 31: extra blank spots at the end
  const twin = uniqueAlbumName(a);
  put("a_" + a.id, a);
  types.forEach(touchType);
  closeSheet();
  go("album-" + a.id);
  if (twin) toast("Same number as another album, so this one is called " + a.name + ". You can rename it.");
  const hasCoins = fd.get("fill") === "has";
  if (typeof openLooseOffer === "function" && openLooseOffer(a.id, hasCoins)) return; // E1-9: loose coins that fit are offered first
  if (hasCoins && typeof openFillAlbum === "function") { fillUi.fresh = true; openFillAlbum(a.id, true); } // already has coins: open the quick list
}
// "Part of a series" in Edit album: link this album with another, or unlink it.
function seriesField(a) {
  const cur = albumSeriesOf(a);
  const others = albums().filter((x) => x.id !== a.id);
  if (!others.length) return "";
  const withMe = cur ? others.filter((x) => albumSeriesOf(x) === cur) : [];
  return `<label class="f"><span>Part of a series</span><select name="series">
      <option value="" ${!cur ? "selected" : ""}>Not linked</option>
      ${others.map((x) => `<option value="${esc(x.id)}" ${withMe[0] === x ? "selected" : ""}>Keep with ${esc(albumTitle(x))}</option>`).join("")}
    </select></label>
    <div class="hint">Albums in a series (like Morgan Vol. 1, 2 and 3) stay together on the Albums page and move together.${cur && !a.seriesId ? " This one was linked automatically because the album numbers follow each other." : ""}</div>`;
}
// The seriesId to save for this album; may also link the album it was joined to.
function seriesFromForm(a, fd) {
  if (!fd.has("series")) return {};
  const pick = fd.get("series");
  const cur = albumSeriesOf(a);
  if (!pick) return cur ? { seriesId: "solo" } : (a.seriesId === "solo" ? { seriesId: "solo" } : {});
  const other = getAlbum(pick);
  if (!other) return {};
  const theirs = albumSeriesOf(other);
  if (theirs && theirs === cur) return {}; // already together
  let sid = other.seriesId && other.seriesId !== "solo" ? other.seriesId : "s" + uid();
  if (!other.seriesId || other.seriesId === "solo" || String(theirs || "").startsWith("auto:")) {
    // Make the other album's series (including automatic links) a saved one.
    const mates = theirs ? albums().filter((x) => albumSeriesOf(x) === theirs) : [other];
    mates.forEach((m) => { if (m.id !== a.id) put("a_" + m.id, { ...m, seriesId: sid }); });
  }
  return { seriesId: sid };
}
// Edit an album's details. Changing the date range keeps your own spots, hidden spots,
// order and spot names inside the range; it only adds or drops the standard dates.
function openEditAlbum(id) {
  const a = getAlbum(id);
  if (!a) return;
  openSheet(`<div class="sheet-head"><h2>Edit album</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
  <form id="editAlbumForm" data-id="${esc(a.id)}">
    <div class="grid2">
      <label class="f"><span>Brand</span><select name="brand">${ALBUM_BRANDS.map((b) => `<option ${a.brand === b ? "selected" : ""}>${b}</option>`).join("")}</select></label>
      <label class="f"><span>Album number</span><input type="text" name="number" value="${esc(a.number || "")}"></label>
    </div>
    <div class="hint" id="albumLookupHint"></div>
    <label class="f"><span>Name (optional)</span><input type="text" name="name" value="${esc(a.name || "")}"></label>
    ${albumColorField(a.color)}
    <label class="f inline-check"><input type="checkbox" name="inherited" ${a.inherited ? "checked" : ""}> <span>This album was inherited</span></label>
    ${typeof albumAimField === "function" ? albumAimField(a) : ""}
    ${typeof albumKeptField === "function" ? albumKeptField(a) : ""}
    ${seriesField(a)}
    <div class="small muted" style="margin-top:10px">${isSetAlbum(a) ? "Type set (one coin of each type)" : "Dates and mint marks"}</div>
    ${albumTypeRows(albumTypes(a).length ? albumTypes(a) : [COIN_TYPES[0].id])}
    ${isSetAlbum(a) ? "" : proofSelect(a.proofs)}
    <div class="grid2">
      <label class="f"><span>From year</span><input type="number" name="start" value="${esc(a.start)}"></label>
      <label class="f"><span>To year</span><input type="number" name="end" value="${esc(a.end)}"></label>
    </div>
    <div class="hint">Adding a coin type adds its spots. Changing the years or removing a type keeps the spots you added or hid; standard spots that no longer fit are dropped and come back if you add them again.</div>
    <div class="btn-row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="closeSheet">Cancel</button></div>
  </form>`);
}
function saveEditAlbum(form) {
  const a = withSlotIds(getAlbum(form.dataset.id));
  if (!a) return;
  const fd = new FormData(form);
  let start = num(fd.get("start")) ?? a.start, end = num(fd.get("end")) ?? a.end;
  if (start > end) [start, end] = [end, start];
  const layout = isSetAlbum(a) ? "set" : "dates";
  const set = layout === "set";
  const oldTypes = albumTypes(a), types = readAlbumTypes(form);
  const oldPf = a.proofs === true ? "all" : a.proofs || "";
  const proofs = (!set && fd.get("proofs")) || "";
  if (proofs && !oldPf && !hasProofs(types)) { toast("The app doesn't have proof dates for these coin types yet. Add proof spots with + Add a spot."); return; }
  const unchanged = types.join() === oldTypes.join() && start === a.start && end === a.end && proofs === oldPf;
  // Years already allowed for an unchanged album, so older albums with odd ranges can still be renamed.
  const prob = unchanged ? "" : albumProblem(types, layout, start, end);
  if (prob) { toast(prob); return; }
  let slots = a.slots || [];
  if (!unchanged) {
    const fits = (x, ts, s0, e0, pf) => ts.includes(x.t) && (set || (x.y >= s0 && x.y <= e0)) && (!x.pf || pf === "all" || (pf === "s" && x.m === "S"));
    // Keep your own spots, and standard spots that still fit (with their ids, names and order).
    const kept = slots.map((x) => (x.t || x.custom ? x : { ...x, t: slotType(a, x) })).filter((x) => (x.custom && (!x.t || types.includes(x.t))) || fits(x, types, start, end, proofs));
    const keptKeys = new Set(kept.map(slotKey)), st0 = albumStats(a);
    const lost = (a.slots || []).filter((x) => !keptKeys.has(slotKey(x)) && st0.filled.has(slotKey(x))).length;
    const sig = [types.join(), start, end, proofs].join("|");
    if (lost && form.dataset.ack !== sig) {
      form.dataset.ack = sig;
      const old = $("#albumLoseNote"); if (old) old.remove();
      form.querySelector(".btn-row").insertAdjacentHTML("beforebegin", `<div class="hint" id="albumLoseNote" style="color:var(--bad)">${lost} coin${lost === 1 ? "" : "s"} will lose ${lost === 1 ? "its" : "their"} spot. ${lost === 1 ? "It stays" : "They stay"} in the album under "Also in this album". Tap Save again to go ahead.</div>`);
      return;
    }
    const have = new Set(kept.map(slotKey));
    // Add standard spots for new types and new years only (spots you removed before stay removed).
    const info = typeof lookupAlbum === "function" ? lookupAlbum(a.brand, a.number) : null; // the album's own variety spots (e.g. 1878 Morgan) come back with the years
    const added = buildAlbumSlots(types, layout, start, end, proofs, info && info.spotVarieties).filter((x) => !have.has(slotKey(x)) && !fits(x, oldTypes, a.start, a.end, oldPf) && (!isWQuarterSpot(x) || (a.slots || []).some((y) => y.m === "W" && slotType(a, y) === "atb-quarter")));
    // An album you put in your own order keeps it (step 31): new spots go next to their year, nothing is re-sorted.
    slots = set ? [...kept, ...added] : a.freeOrder ? added.reduce(insertByYear, kept) : sortSlots([...kept, ...added]);
  }
  const removed = a.removed || [];
  const edited = applyAlbumKept({ ...a, color: String(fd.get("color") || a.color || "red"), brand: fd.get("brand"), number: String(fd.get("number") || "").trim(), name: String(fd.get("name") || "").trim(), start, end, typeId: types[0] || a.typeId, typeIds: types, inherited: !!fd.get("inherited"), proofs, slots, removed, ...seriesFromForm(a, fd) }, fd);
  const aimed = typeof readAlbumAim === "function" ? readAlbumAim(fd, edited) : edited; // step 43b: Aim for grade
  const twin = uniqueAlbumName(aimed);
  put("a_" + a.id, aimed);
  closeSheet();
  toast(twin ? "Same number as another album, so this one is called " + aimed.name + ". You can rename it." : "Album saved.");
}

// New album: the years follow the coin types picked (earliest start to latest end).
function albumYearsFromTypes() {
  const f = $("#albumForm");
  if (!f || !$("#albumStart")) return;
  albumTypesChanged();
  const ts = readAlbumTypes(f).map((id) => TYPE_BY_ID[id]);
  if (!ts.length) return;
  $("#albumStart").value = Math.min(...ts.map((t) => t.start));
  $("#albumEnd").value = Math.max(...ts.map(typeLastYear));
}

// Delegates to wants.js, which knows about want lists.
function openMissing(id) { openMissingPicker(id); }

/* CSV import and export live in sheets.js */


// New album: Create stays off until a coin type is picked; the type list shows once it has a row.
function albumTypesChanged() {
  const f = $("#albumForm");
  if (!f) return;
  albumWTick();
  const b = $("#albumCreate"), blk = $("#albumTypesBlock"), box = $("#albumTypes");
  if (b) b.classList.toggle("needs", !readAlbumTypes(f).length); // tappable; on tap it says what is missing
  const wo = $("#warOffer"), ts = readAlbumTypes(f), s0 = +($("#albumStart") || {}).value, e0 = +($("#albumEnd") || {}).value; // S2-HE4: offer, never add on its own
  if (wo) wo.hidden = !(ts.includes("jefferson-nickel") && !ts.includes("jefferson-war-nickel") && s0 && e0 && s0 <= 1942 && e0 >= 1945);
  if (blk && box) blk.hidden = !box.children.length;
}
// New album search box: "Kennedy", "Franklin Half Dollar" or "Kennedy 1964-2002" (all Kennedy types in those years, years filled in).
function albumTypeSearch(el, final) {
  const f = el.form, hint = $("#albumTypeHint");
  const raw = el.value.trim().toLowerCase();
  const say = (m) => { if (hint) hint.textContent = m; };
  if (!f || !raw) { say("Pick a coin type to start. Add the years to fill in everything at once."); return; }
  const yrs = (raw.match(/\b(?:1[6-9]|20)\d\d\b/g) || []).map(Number);
  const words = raw.replace(/\b(?:1[6-9]|20)\d\d\b/g, " ").replace(/[-–—,]|\bto\b|\bthrough\b/g, " ").split(/\s+/).filter(Boolean);
  const range = yrs.length >= 2 ? [Math.min(...yrs), Math.max(...yrs)] : null;
  const exact = !yrs.length && COIN_TYPES.find((t) => t.name.toLowerCase() === raw);
  if (!exact && !range && !final) return; // while typing, only act on a full name or a year range
  let hits = exact ? [exact] : COIN_TYPES.filter((t) => words.length && words.every((w) => (t.name + " " + t.family).toLowerCase().includes(w)));
  if (yrs.length && !exact) { const a = range ? range[0] : yrs[0], b = range ? range[1] : yrs[0]; hits = hits.filter((t) => t.start <= b && typeLastYear(t) >= a); }
  if (!exact && !range && hits.length > 1) { say(hits.length + " coin types match. Keep typing, or add the years (like 1964-2002) to take every type in them."); return; }
  if (!hits.length) { say(words.length && words.join("").length > 1 ? "No coin type matches. Try fewer letters." : ""); return; }
  if (hits.length > 6) { say("Too many match. Type more of the name."); return; }
  const box = $("#albumTypes");
  if (box) box.innerHTML = hits.map((t, i) => albumTypeRow(t.id, i)).join("");
  f.dataset.touched = "1";
  const nm = f.querySelector("[name=name]"); if (nm) nm.placeholder = hits[0].name;
  albumYearsFromTypes();
  if (range) { $("#albumStart").value = range[0]; $("#albumEnd").value = range[1]; }
  say(hits.length > 1 ? "Picked " + hits.length + " coin types, years " + $("#albumStart").value + "–" + $("#albumEnd").value + ". Check the list below." : "Picked: " + hits[0].name + ".");
}
