// Backup and Restore: everything (coins, albums, want lists, settings, value history and photos)
// in one file. Works in Claude and on its own; it's also how coins move from Claude to the phone app.
"use strict";

const BACKUP_KIND = "coin-cabinet-backup";
const BACKUP_REMIND_DAYS = 7;
const BACKUP_REMIND_COINS = 25;
const BACKUP_FIRST_COINS = 10; // R13-15: never backed up: wait for 10 coins or a week

// E1-3: note that something changed since the last backup. Kept in settings only (no coin data):
// backupDirty (anything changed), changedOn (the day), changedCoins (how many coins).
let trackOff = false, changePending = null;
// One coin saved several times counts once, even after the app is reopened: settings.changedIds lists the coins counted so far.
const newChanged = (s) => { const had = new Set(s.changedIds || []); return [...(changePending ? changePending.ids : [])].filter((k) => !had.has(k)); };
function noteChange(key, body) {
  if (trackOff || key === "settings" || key === "history" || key === "deletions" || /^pricebook[23]?$/.test(key)) return;
  if (store.mode !== "local" && store.mode !== "db") return;
  const old = store.docs.get(key);
  if (body ? old && JSON.stringify(old) === JSON.stringify(body) : !old) return; // nothing really changed
  if (!changePending) { changePending = { ids: new Set() }; setTimeout(flushChanges, 0); } // a bulk edit writes settings once
  if (key.startsWith("c_")) changePending.ids.add(key);
}
function flushChanges() {
  if (!changePending) return;
  const s = settings(), fresh = newChanged(s), n = fresh.length, total = (num(s.changedCoins) || 0) + n;
  changePending = null;
  if (s.backupDirty === true && s.changedOn === today() && !n) return;
  saveSettings({ backupDirty: true, changedOn: today(), changedCoins: total, changedIds: [...(s.changedIds || []), ...fresh] }, true);
  const line = $(".sh-backup"); if (line) line.outerHTML = backupLine(); // only the line: no full redraw behind the caller's back
}

const blobToDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
const dataUrlToBlob = async (u) => (await fetch(u)).blob();

// Every photo a record points to, as a data: URL keyed the way the record points to it.
const isPocketDoc = (d) => !!d && d.kind === "box" && d.type === "pocket"; // pocket albums count as albums
let backupSkipped = 0; // photos the last backup couldn't read
async function collectPhotos(onProgress) {
  backupSkipped = 0;
  const refs = new Map();
  store.docs.forEach((d) => photoRefsOf(d).forEach((p) => { if (p) { const k = p.lid ? "lid:" + p.lid : p.id ? "id:" + p.id : null; if (k) refs.set(k, p); } }));
  const out = {};
  let n = 0;
  for (const [k, p] of refs) {
    n++;
    if (onProgress) onProgress(n, refs.size);
    try { const blob = await (await fetch(photoSrc(p))).blob(); out[k] = await blobToDataUrl(blob); } catch (e) { backupSkipped++; /* a missing photo doesn't stop the backup, but we count it and say so */ }
  }
  return out;
}
async function buildBackup(onProgress) {
  const docs = [];
  store.docs.forEach((data, id) => { if (data) docs.push({ id, data }); });
  const photos = await collectPhotos(onProgress);
  return {
    kind: BACKUP_KIND, format: 1, dataVersion: DATA_VERSION, appVersion: APP_VERSION, made: today(),
    counts: { coins: allCoins().filter((c) => c.status !== "deleted").length, albums: albums().length + docs.filter((d) => isPocketDoc(d.data)).length, photos: Object.keys(photos).length },
    docs, photos,
  };
}

function openBackupSheet() {
  if (store.mode === "demo") {
    openSheet(`<div class="sheet-head"><h2>Backup and restore</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div><p>Backup is in your real app. Nothing in this demo is saved.</p>`);
    return;
  }
  backupData = null;
  const s = settings();
  const n = allCoins().filter((c) => c.status !== "deleted").length;
  const inClaude = store.mode === "db";
  openSheet(`<div class="sheet-head"><h2>Backup and restore</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <div class="card"><b>Save a backup</b>
      <p class="small">One file with all ${n} coin${n === 1 ? "" : "s"}, albums, want lists, settings and photos. Keep one on this phone and a copy somewhere else.${inClaude ? " This is also how you move your coins into the " + APP_NAME + " app on your phone." : ""}</p>
      ${s.lastBackup ? `<div class="small muted">Last backup: ${esc(s.lastBackup)}</div>` : ""}
      <button class="btn primary block" data-act="doBackup">Save to this phone</button>
      <button class="btn block" data-act="sendBackup">Send a copy to…</button>
      <div class="small muted">Drive, iCloud, email or another app. A sent copy's name ends in .txt; Restore takes it.</div>
      <div class="hint" id="backupMsg"></div></div>
    <div class="card"><b>Restore from a backup</b>
      <p class="small">Adds everything from a backup file to this ${inClaude ? "Claude version" : "device"}. Nothing here is deleted. If a coin is in both, the backup's copy replaces this one.</p>
      <label class="btn block file-btn" style="display:block;text-align:center">Choose backup file<input type="file" accept=".json,application/json,.txt,text/plain" id="restoreFile"></label>
      <div class="hint">Takes a backup file from this app (.json, or .txt if you sent it as a copy). For a spreadsheet use Import CSV in Options.</div>
      <div class="hint" id="restoreMsg"></div></div>${restoreSafety ? `<div class="card"><b>Undo last restore</b><div class="small muted">Puts your coins back to how they were just before the restore on ${new Date(restoreSafety.made).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.</div><button class="btn block" data-act="undoRestore">Undo last restore</button></div>` : ""}`);
}

let backupData = null; // the file made while this screen is open, so "also send / also keep" is one tap
const backupSay = (html) => { const m = $("#backupMsg"); if (m) m.innerHTML = html; };
async function makeBackup() {
  if (backupData) return backupData;
  backupSay("Making the backup…");
  try { backupData = await buildBackup((i, n) => backupSay("Adding photos (" + i + " of " + n + ")…")); }
  catch (e) { backupSay("Couldn't make the backup. Try again."); }
  return backupData;
}
const backupSummary = (d) => d.counts.coins + " coins, " + d.counts.photos + " photos." + (backupSkipped ? " Warning: " + backupSkipped + " photo" + (backupSkipped === 1 ? "" : "s") + " couldn't be added." : "");
// Remember what was made. A second copy of the same, unchanged data adds to the first.
function recordBackup(kind) {
  flushChanges();
  const s = settings(), same = s.lastBackup === today() && s.backupDirty === false;
  saveSettings({ lastBackup: today(), backupPhone: kind === "phone" || (same && !!s.backupPhone), backupCopy: kind === "copy" || (same && !!s.backupCopy), backupDirty: false, changedIds: [], changedCoins: 0, backupSnooze: "" });
}
const offerOther = (act, question) => `<div style="margin-top:8px"><b>${question}</b><div class="btn-row"><button class="btn primary" data-act="${act}">Yes</button><button class="btn" data-act="closeSheet">No</button></div></div>`;
async function doBackup(note) {
  const data = await makeBackup();
  if (!data) return;
  const name = APP_FILE + "-backup-" + today() + ".json";
  if (!downloadsApi) { backupSay("Saving files isn't available here."); return; }
  try {
    await downloadsApi.save({ filename: name, data: JSON.stringify(data), type: "application/json" });
  } catch (e) { backupSay(e && e.code === "declined" ? "Not saved." : "Couldn't save the file. Try again."); return; }
  recordBackup("phone");
  backupSay((note ? esc(note) + " " : "") + "Saved " + esc(name) + " (" + backupSummary(data) + "). Usually in your Downloads (Files app \u203A Downloads). If this phone is lost, this copy is lost too." + (note || settings().backupCopy ? "" : offerOther("sendBackup", "Also send a copy somewhere else?")));
}
// The phone's share menu. Shared as .txt because phones refuse to share a .json file.
async function sendBackup() {
  const data = await makeBackup();
  if (!data) return;
  const file = new File([JSON.stringify(data)], APP_FILE + "-backup-" + today() + ".txt", { type: "text/plain" });
  const cant = "This phone can't share the file from here, so it was saved to the phone instead.";
  if (!navigator.share || !navigator.canShare || !navigator.canShare({ files: [file] })) return doBackup(cant);
  try { await navigator.share({ files: [file], title: file.name }); }
  catch (e) {
    if (e && e.name === "AbortError") { backupSay("Not sent."); return; }
    // Many photos can take so long that the phone wants a fresh tap before it opens the share menu.
    if (e && e.name === "NotAllowedError" && !sendBackup.again) { sendBackup.again = true; backupSay(`The copy is ready. <button class="btn primary block" data-act="sendBackup">Send it now</button>`); return; }
    sendBackup.again = false;
    return doBackup(cant);
  }
  sendBackup.again = false;
  recordBackup("copy");
  backupSay("Copy sent (" + backupSummary(data) + ")" + (settings().backupPhone ? "" : offerOther("doBackup", "Also keep a copy on this phone?")));
}

// Settings and value history are combined with what's on this device, not replaced.
let restoreRenumbered = 0, restoreIncoming = new Set(), restoreDone = new Set();
function mergeRestored(id, body) {
  const here = store.docs.get(id);
  if (id.startsWith("c_")) {
    // Coin IDs: keep the one on this device if the backup has none; drop one another coin already uses (it gets a fresh number).
    if (here && here.cid && !body.cid) body = { ...body, cid: here.cid };
    // Only a clash with a coin that stays: coins in this backup are about to be replaced (unless already restored).
    const me = body.id || id.slice(2), k = body.cid && typeof idNormKey === "function" ? idNormKey(body.cid) : "";
    if (k && allCoins().some((o) => o.id !== me && (!restoreIncoming.has(o.id) || restoreDone.has(o.id)) && [o.cid, ...(o.oldCids || [])].some((x) => x && idNormKey(x) === k))) { const { cid, ...rest } = body; body = rest; restoreRenumbered++; }
    restoreDone.add(me);
    return body;
  }
  if (!here) return body;
  // Price list: a list with prices beats an empty one; otherwise the later-saved one wins, so an old backup can't put older prices over newer ones.
  if (/^pricebook[23]?$/.test(id)) return body && !Object.keys(here.series || {}).length && Object.keys(body.series || {}).length ? body : body && body.savedAt && String(body.savedAt) > String(here.savedAt || "") ? body : here;
  if (id === "deletions") { // both lists joined; the later time wins
    const keys = { ...(body.keys || {}) };
    Object.entries(here.keys || {}).forEach(([k, t]) => { if (!(num(keys[k]) >= num(t))) keys[k] = t; });
    Object.keys(keys).forEach((k) => { if (store.docs.has(k) && !(changedTime(store.docs.get(k)) < num(keys[k]))) delete keys[k]; }); // already back on this phone
    return { kind: "deletions", keys };
  }
  if (id === "history") return { ...body, ...here, days: { ...(body.days || {}), ...(here.days || {}) } };
  if (id === "settings") {
    const out = { ...body };
    // A setting counts as "set on this device" only if it differs from the default (a brand-new app saves all defaults).
    const isDefault = (k, v) => k in DEFAULT_SETTINGS && JSON.stringify(v) === JSON.stringify(DEFAULT_SETTINGS[k]);
    Object.entries(here).forEach(([k, v]) => { if (v != null && v !== "" && !(Array.isArray(v) && !v.length) && k !== "spot" && !(k === "level" && restoreFresh) && !isDefault(k, v)) out[k] = v; });
    out.spot = { ...(body.spot || {}) };
    Object.entries(here.spot || {}).forEach(([m, v]) => { if (v != null && v !== "") out.spot[m] = v; });
    const order = [...(here.albumOrder || []), ...(body.albumOrder || [])];
    if (order.length) out.albumOrder = [...new Set(order)];
    // Inheritances: keep both lists, joined by id (this device's copy wins when both have the same one).
    const inh = new Map();
    [...(body.inheritances || []), ...(here.inheritances || [])].forEach((i) => { if (i && i.id) inh.set(i.id, i); });
    if (inh.size) out.inheritances = [...inh.values()];
    // Value sources (step 44b): keep both lists, joined by id, so restored coins keep their source names.
    const vs = new Map();
    [...(body.valueSources || []), ...(here.valueSources || [])].forEach((v) => { if (v && v.id) vs.set(v.id, v); });
    if (vs.size) out.valueSources = [...vs.values()];
    out.inhDefault = here.inhDefault || body.inhDefault;
    out.dataVersion = Math.max(num(here.dataVersion) || 0, num(body.dataVersion) || 0) || DATA_VERSION; // never goes down
    return out;
  }
  return body;
}
// Restore: read the file, check it, then ask before adding.
let restorePending = null;
let restoreFresh = false; // restoring into a phone with no coins: the starting level (Collector) must not beat the backup's own
const RECORD_ID = /^[\w.:-]+$/; // a plain record name; kinds this version doesn't know are still kept
async function readRestoreFile(file) {
  const msg = $("#restoreMsg");
  const say = (t) => { if (msg) msg.textContent = t; };
  say("Reading the file…");
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { say("That isn't a backup file from this app."); return; }
  if (!data || data.kind !== BACKUP_KIND || !Array.isArray(data.docs)) { say("That isn't a backup file from this app."); return; }
  if (data.format > 1 || num(data.dataVersion) > DATA_VERSION) { say("This backup was made by a newer version of this app. Update the app first, then restore."); return; }
  // Only plainly named records and this app's own photos are taken from a file.
  data.docs = data.docs.filter((d) => d && RECORD_ID.test(String(d.id)));
  Object.keys(data.photos || {}).forEach((k) => { if (!/^data:/i.test(String(data.photos[k]))) delete data.photos[k]; });
  const ownPhoto = (p) => !!p && (!p.url || /^(blob:|data:image\/)/i.test(p.url));
  data.docs.forEach(({ data: d }) => { if (d) [d, d.prior].forEach((o) => ["photos", "receiptPhotos"].forEach((k) => { if (o && Array.isArray(o[k])) o[k] = o[k].filter(ownPhoto); })); });
  data.sizeMB = Math.max(1, Math.ceil((file.size || 0) / 1048576)); // R13-5: for the out-of-space message
  restorePending = data;
  const coins = data.docs.filter((d) => d.data && d.data.kind === "coin" && d.data.status !== "deleted").length;
  const p = restorePlan(data);
  const nAlb = data.docs.filter((d) => d.data && (d.data.kind === "album" || isPocketDoc(d.data))).length, nBox = data.docs.filter((d) => d.data && d.data.kind === "box" && !isPocketDoc(d.data)).length;
  const pl = (n, w) => n + " " + w + (n === 1 ? "" : w === "box" ? "es" : "s");
  const entryNote = `<p class="small muted">Each coin entry is one line in your list. An entry can hold several identical coins, and sold coins are entries too, so this can differ from the "items counted" on Home.</p>`; // wording only: the backup counts entries, Home counts coins you own (times quantity)
  confirmSheet.fn = () => doRestore("keep");
  if (!allCoins().length) { // S2-OLD6: an empty phone has nothing to keep, so there is one button and no choice
    openSheet(`<div class="sheet-head"><h2>Restore this backup?</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p>Backup from ${esc(dayText(String(data.made || "").slice(0, 10), true) || "an unknown date")}.</p>${entryNote}
      <div class="btn-row" style="flex-direction:column;align-items:stretch"><button class="btn primary" data-act="confirmOk">Restore ${esc(coins + " coin " + (coins === 1 ? "entry" : "entries") + ", " + pl(nAlb, "album") + ", " + pl(nBox, "box"))}</button><button class="btn" data-act="closeSheet">Cancel</button></div>`);
    return;
  }
  openSheet(`<div class="sheet-head"><h2>Restore this backup?</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <p>Backup from ${esc(String(data.made || "").slice(0, 10) || "an unknown date")}: ${coins} coin ${coins === 1 ? "entry" : "entries"}, ${pl(nAlb, "album")}, ${Object.keys(data.photos || {}).length} photos.</p>${entryNote}
    <p class="small">${p.add} item${p.add === 1 ? "" : "s"} only in the backup will be added. ${p.gone ? `${p.gone} you deleted for good after this backup stay${p.gone === 1 ? "s" : ""} deleted with Keep. ` : ""}${p.both ? `${p.both} ${p.both === 1 ? "is" : "are"} in both: ${p.newerHere} newer on this phone, ${p.newerBackup} newer in the backup, ${p.same} the same or saved before this update (this phone's copy stays).` : ""}</p>
    ${p.future ? `<div class="banner restore-clock" style="margin:0 0 10px">This backup has times later than this phone's clock, so one of the two clocks is wrong. Check your phone's date and time in its settings before choosing Keep newer.</div>` : ""}
    <div class="btn-row" style="flex-direction:column;align-items:stretch">
      <button class="btn primary" data-act="confirmOk">Keep my newer coins and add the rest</button>
      <div class="small muted">Recommended. Anything changed on this phone since the backup stays as it is; coins, albums and lists only in the backup are added. Coins you deleted stay deleted.</div>
      <button class="btn" data-act="restoreReplace">Use the backup's copy of everything in it</button>
      <div class="small muted">For items in both, the backup's copy replaces this phone's. Nothing only on this phone is removed. Anything you deleted for good comes back if the backup has it.</div>
      <button class="btn" data-act="closeSheet">Cancel</button>
    </div>
    <p class="small muted">Either way, a safety copy of this phone is saved first, so you can undo the restore. Settings and value history are combined.</p>`);
}
// Step 40: what Restore would do with each record: added (only in the backup), or in both and which copy is newer.
const changedTime = (d) => num(d && d.changedAt) || 0;
// R12f-b: removed for good on this phone after the backup's copy was last changed.
const goneHere = (id, d) => { const t = num(deletedKeys()[id]); return t != null && t >= changedTime(d); };
const restoreMerges = (id) => STAMP_SKIP.test(id); // settings, history, price lists: always combined, never "kept or replaced"
function restorePlan(data) {
  const out = { add: 0, gone: 0, both: 0, newerHere: 0, newerBackup: 0, same: 0, future: false };
  const soon = Date.now() + 3600000; // an hour of slack for small clock differences
  data.docs.forEach(({ id, data: d }) => {
    if (!id || !d || restoreMerges(id)) return;
    if (changedTime(d) > soon) out.future = true; // clock check: no location or internet, just this phone's own clock
    const here = store.docs.get(id);
    if (!here && goneHere(id, d)) { out.gone++; return; }
    if (!here) { out.add++; return; }
    out.both++;
    const a = changedTime(here), b = changedTime(d);
    if (b > a) out.newerBackup++; else if (a > b) out.newerHere++; else out.same++;
  });
  return out;
}
// mode "keep" (the top choice): this phone's copy wins unless the backup's is newer. mode "replace": the backup's copy wins.
async function doRestore(mode) {
  trackOff = true; stampOff = true;
  try { await restoreAll(mode === "replace" ? "replace" : "keep"); } finally { trackOff = false; stampOff = false; }
}
// Step 40: the safety copy. Records only (photos stay on the phone, kept from clean-up while the copy exists).
async function saveSafetyCopy() {
  const docs = [];
  store.docs.forEach((data, id) => { if (data) docs.push({ id, data: JSON.parse(JSON.stringify(data)) }); });
  restoreSafety = { made: Date.now(), docs };
  if (store.mode === "local") await idb("docs", "readwrite", (st) => st.put(restoreSafety, SAFETY_KEY));
}
async function restoreAll(mode) {
  const data = restorePending;
  restorePending = null;
  if (!data) return;
  toast("Restoring… keep this page open.");
  const watch = { failed: 0 };
  try { await saveSafetyCopy(); } catch (e) { toast("Couldn't save a safety copy first, so nothing was restored."); return; }
  const keepHere = (id, d) => mode === "keep" && !restoreMerges(id) && (store.docs.has(id) ? changedTime(store.docs.get(id)) >= changedTime(d) : goneHere(id, d));
  const writes = data.docs.filter(({ id, data: d }) => id && d && !keepHere(id, d));
  // 1) Photos: put each one where this version keeps photos, and remember its new address.
  const newRef = new Map();
  let failed = 0;
  for (const [k, url] of Object.entries(data.photos || {})) {
    try {
      const blob = await dataUrlToBlob(url);
      if (store.mode === "local") newRef.set(k, { lid: await localAddPhoto(blob) });
      else if (store.mode === "db" && assetsApi) newRef.set(k, { id: (await assetsApi.upload(blob)).id });
      else newRef.set(k, { url: URL.createObjectURL(blob) });
    } catch (e) { failed++; if (e && e.name === "QuotaExceededError") watch.failed++; }
  }
  const fix = (p) => { const k = p && (p.lid ? "lid:" + p.lid : p.id ? "id:" + p.id : null); return (k && newRef.get(k)) || p; };
  restoreFresh = !allCoins().length;
  restoreRenumbered = 0; restoreDone = new Set();
  restoreIncoming = new Set(writes.filter((x) => x.id.startsWith("c_")).map((x) => (x.data && x.data.id) || x.id.slice(2)));
  // 2) Records, one at a time so large backups don't overwhelm saving.
  if (typeof saveWatch !== "undefined") saveWatch = watch;
  for (const { id, data: d } of writes) {
    const fixAll = (list) => list.map(fix).filter((p) => p && (p.lid || p.id || p.url));
    const body = { ...d };
    if (Array.isArray(d.photos)) body.photos = fixAll(d.photos);
    if (Array.isArray(d.receiptPhotos)) body.receiptPhotos = fixAll(d.receiptPhotos);
    if (d.prior && Array.isArray(d.prior.receiptPhotos)) body.prior = { ...d.prior, receiptPhotos: fixAll(d.prior.receiptPhotos) }; // 52i
    await put(id, mergeRestored(id, body), true); // quiet: one redraw at the end (go("home") below), not one per record
  }
  // The watch stays on for a few seconds after a failure, so later background saves don't cover the message.
  const watchDone = () => { if (typeof saveWatch !== "undefined" && saveWatch === watch) saveWatch = null; };
  if (store.mode === "local") cleanUnusedPhotos();
  if (settings().lastAdd) saveSettings({ lastAdd: null }, true); // A1: nothing carries across a restore
  if (typeof loadPriceBook === "function") loadPriceBook(); // step 44b: the restored settings may pick another list to fill blank coins
  // S2-OLD6: onto an empty phone the result is exactly the backup, so it counts as backed up (settings only; no coin data).
  const madeDay = String(data.made || "").slice(0, 10);
  if (restoreFresh && /^\d{4}-\d\d-\d\d$/.test(madeDay) && madeDay <= today()) saveSettings({ lastBackup: madeDay, backupDirty: false, backupPhone: false, backupCopy: true, changedOn: "", changedCoins: 0, changedIds: [], backupSnooze: "" }, true);
  go("home");
  const stayGone = mode === "keep" ? data.docs.filter(({ id, data: d }) => id && d && !store.docs.has(id) && goneHere(id, d)).length : 0;
  const kept = data.docs.length - writes.length - stayGone;
  if (watch.failed) { setTimeout(watchDone, 15000); toast("Restore didn't finish. This backup needs about " + (data.sizeMB || 1) + " MB. Free up that much space, then restore again.", { label: "Undo", fn: () => askUndoRestore() }); return; }
  watchDone();
  toast((restoreFresh && /^\d{4}-\d\d-\d\d$/.test(madeDay) ? "Restored from your " + dayText(madeDay) + " backup: " : "Restored ") + writes.filter((d) => d.data && d.data.kind === "coin").length + " coins." + (kept ? " Kept " + kept + " newer item" + (kept === 1 ? "" : "s") + " from this phone." : "") + (stayGone ? " " + stayGone + " item" + (stayGone === 1 ? "" : "s") + " you deleted for good stayed deleted." : "") + (failed ? " " + failed + " photo" + (failed === 1 ? "" : "s") + " couldn't be restored." : "") + (restoreRenumbered ? " " + restoreRenumbered + " coin ID" + (restoreRenumbered === 1 ? " was" : "s were") + " already in use, so " + (restoreRenumbered === 1 ? "it got a new number." : "they got new numbers.") : ""), { label: "Undo", fn: () => askUndoRestore() });
}
// Undo restore: put this phone back exactly as the safety copy has it (records added by the restore are removed).
function askUndoRestore() {
  if (!restoreSafety) { toast("There's no restore to undo."); return; }
  const when = new Date(restoreSafety.made).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  confirmSheet("Undo the restore?", `Your coins go back to how they were just before the restore on ${when}. Anything you changed after that restore is undone too.`, "Undo restore", () => undoRestore());
}
async function undoRestore() {
  const copy = restoreSafety;
  if (!copy) return;
  trackOff = true; stampOff = true;
  try {
    const keep = new Set(copy.docs.map((d) => d.id));
    for (const id of [...store.docs.keys()]) if (!keep.has(id)) await remove(id, true);
    for (const { id, data } of copy.docs) await put(id, data, true);
    restoreSafety = null;
    if (store.mode === "local") await idb("docs", "readwrite", (st) => st.delete(SAFETY_KEY));
  } finally { trackOff = false; stampOff = false; }
  if (typeof loadPriceBook === "function") loadPriceBook();
  go("home");
  toast("Undone. Your coins are back to how they were before the restore.");
}
// iPhone: Safari may clear a website's saved data after about a week unused, unless it's on the Home Screen.
function iosKeepHint() {
  if (store.mode !== "local" || (settings().iosHintUntil || "") > today()) return ""; // "Remind me later" hides it for 30 days; installing hides it for good
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent || "");
  const installed = navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  if (!ios || installed || !allCoins().some((c) => c.status !== "deleted")) return "";
  return `<div class="banner ios-hint" style="margin:0 0 12px">iPhone can clear this app's coins if it isn't opened for about a week. Keep them safe: first tap <b>☰ › Backup › Save to this phone</b>. Then <b>Add to Home Screen</b> and restore that file in the new icon, which starts empty. <button class="link-btn" data-act="openInstall">Show me how</button> · <button class="link-btn" data-act="iosHintDone">Remind me later</button></div>`;
}

// Home: the reminder banner and the small "Last backup" line in the totals box.
function backupState() {
  if (store.mode !== "local" && store.mode !== "db") return null;
  if (!allCoins().some((c) => c.status !== "deleted")) return null; // only once there are coins worth protecting
  const s = settings(), last = s.lastBackup;
  const days = last ? Math.max(0, Math.round((new Date(today() + "T12:00:00") - new Date(last + "T12:00:00")) / 86400000)) : Infinity;
  // backupDirty is unset on phones from before this was tracked: treat as "may have changed".
  return { s, last, days, dirty: !!changePending || s.backupDirty !== false, changed: (num(s.changedCoins) || 0) + newChanged(s).length };
}
function backupReminder() {
  const b = backupState();
  if (!b || !b.dirty || b.s.backupSnooze === today()) return "";
  if (!b.last) {
    const mine = allCoins().filter((c) => c.status !== "deleted");
    const weekOld = mine.some((c) => c.createdAt && Date.now() - c.createdAt >= BACKUP_REMIND_DAYS * 86400000);
    if (mine.length < BACKUP_FIRST_COINS && !weekOld) return "";
  } else if (b.days < BACKUP_REMIND_DAYS && b.changed < BACKUP_REMIND_COINS) return "";
  const why = !b.last ? "You haven't saved a backup yet." : b.days >= BACKUP_REMIND_DAYS ? "Your last backup was " + b.days + " days ago." : b.changed + " coins changed since your last backup.";
  return `<div class="banner" style="margin:0 0 12px">${why} <button class="link-btn" data-act="openBackup">Back up now</button> · <button class="link-btn" data-act="backupLater">Not now</button></div>`;
}
function backupLine() {
  const b = backupState();
  if (!b) return "";
  let text = "Not backed up yet", late = true;
  if (b.last) {
    const d = new Date(b.last + "T12:00:00");
    text = "Backed up " + (b.days === 0 ? "today" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
    if (b.dirty && b.s.backupDirty !== undefined) text += " \u00B7 changes waiting";
    late = b.days >= BACKUP_REMIND_DAYS;
  }
  return `<button class="sh-backup${late ? " late" : ""}" data-act="openBackup">${text} \u00B7 <u>Back up now</u></button>`;
}

Object.assign(actions, {
  openBackup: () => { closeMenu(); openBackupSheet(); },
  doBackup: () => doBackup(),
  sendBackup: () => sendBackup(),
  backupLater: () => saveSettings({ backupSnooze: today() }),
  restoreReplace: () => { closeSheet(); doRestore("replace"); },
  undoRestore: () => { closeSheet(); askUndoRestore(); },
  iosHintDone: () => saveSettings({ iosHintUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) }),
});
document.addEventListener("change", (e) => {
  if (e.target.id === "restoreFile" && e.target.files && e.target.files[0]) readRestoreFile(e.target.files[0]);
});
