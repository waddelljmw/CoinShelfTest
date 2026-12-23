/* Values: "Check value" on the coin page, built from the Values lab (same screens, same wording).
   Shown only to the owner (five taps on the version number in Options, then the passcode; the server checks it and the
   app never stores it) and in ?demo, where every price is a made-up sample. Everyone else sees no button and no link.
   The app only talks to /api/check; the server picks the price source (Numista now, others can be plugged in later).
   Use sets the coin's Value and "Value from" with the same fields as "Use as main value"; the old value is kept as a
   compare line. One tap = one check. Nothing is looked up in the background. Numista prices are shown live only:
   Use works only when the server says saving is allowed (paid Numista plan) or in the practice demo. */
(function () {
  const results = {}; // coin id -> last answer (this visit only)
  const busy = {};
  const LOOKUP_FIELDS = ["typeId", "year", "mint", "grade", "gradeMode", "variety", "knownVar", "color", "inSet", "fbl", "sms", "cuColor", "metal", "typeName"];
  const NUMISTA_SRC = { id: "numista", name: "Numista" };

  // ---------- who sees Values ----------
  // The flag only decides whether the button is drawn. The server refuses every lookup without the owner cookie.
  const OWNER_KEY = "vc.owner";
  const gate = { off: false };
  const flag = () => { try { return localStorage.getItem(OWNER_KEY) === "1"; } catch (e) { return false; } };
  const setFlag = (on) => { try { if (on) localStorage.setItem(OWNER_KEY, "1"); else localStorage.removeItem(OWNER_KEY); } catch (e) { /* private window */ } };
  const allowed = () => !gate.off && (store.mode === "demo" || flag());
  async function whoami() {
    if (!navigator.onLine || store.mode === "snapshot" || location.protocol === "file:") return; // no server on a file address (tests, saved copies)
    try {
      const r = await fetch("/api/whoami", { credentials: "same-origin", cache: "no-store" });
      const b = await r.json().catch(() => null);
      if (!r.ok || !b || typeof b.owner !== "boolean") return; // another host (no server): leave things as they are
      const was = allowed();
      gate.off = !!b.off;
      if (store.mode !== "demo") setFlag(b.owner);
      if (was !== allowed()) render();
    } catch (e) { /* offline or no server: leave things as they are */ }
  }
  setTimeout(whoami, 1500);

  // 12-14: Use is allowed only where the server says so (Numista: paid plan switch; sample prices: practice demo only).
  // A sample answer is never saved onto a real collection.
  const canUse = (res) => !!(res && res.useOk && res.useOk.numista) && (!res.sample || store.mode === "demo");

  // Kind and design picks are kept on this device only, not on the coin (2 fields the picker reads on the next check).
  const KIND_KEY = "vc.nkind", DESIGN_KEY = "vc.ndesign";
  const readMap = (k) => { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch (e) { return {}; } };
  const putMap = (k, id, v) => { const m = readMap(k); if (v) m[id] = v; else delete m[id]; try { localStorage.setItem(k, JSON.stringify(m)); } catch (e) { /* private window */ } };
  const kinds = () => readMap(KIND_KEY), designPicks = () => readMap(DESIGN_KEY);
  const setKind = (id, k) => putMap(KIND_KEY, id, k), setDesign = (id, k) => putMap(DESIGN_KEY, id, k);
  const showKinds = {}, showDesigns = {};

  function designHtml(c, r) {
    if (!r || !r.designs || !r.designs.length) return "";
    const open = showDesigns[c.id] || !r.pickedDesign;
    if (!open) return `<div class="small muted" style="margin:-2px 0 6px">Your design: ${esc(r.pickedDesign)}. <button class="link-btn" data-act="vcDesignShow" data-id="${esc(c.id)}">Change</button></div>`;
    const mine = String(designPicks()[c.id] || "");
    const opt = (val, label) => `<label class="vc-kind"><input type="radio" name="vcDesign-${esc(c.id)}" value="${esc(val)}"${String(val) === mine ? " checked" : ""}><span>${esc(label)}</span></label>`;
    return `<div class="vc-kinds"><div><b>Which ${esc(r.designYear || "")} design is yours?</b></div>
      ${r.designs.map((k) => opt(k.id, k.name)).join("")}
      ${opt("", "Not sure (no value)")}
      <button class="btn" data-act="vcDesignSave" data-id="${esc(c.id)}">Save</button></div>`;
  }
  // "Most minted" only when Numista gives a mintage for every kind and the largest is at least twice the next.
  function mostMinted(list) {
    if (!list || list.length < 2 || list.some((k) => !k.mintage)) return null;
    const s = [...list].sort((a, b) => b.mintage - a.mintage);
    return s[0].mintage >= 2 * s[1].mintage ? s[0].id : null;
  }
  function kindHtml(c, r) {
    if (!r || !r.kinds) return "";
    if (!showKinds[c.id]) {
      return r.pickedKind
        ? `<div class="small muted" style="margin:-2px 0 6px">Your kind: ${esc(r.pickedKind)}. <button class="link-btn" data-act="vcKindShow" data-id="${esc(c.id)}">Change</button></div>`
        : `<div style="margin:-2px 0 6px"><button class="link-btn" data-act="vcKindShow" data-id="${esc(c.id)}">Which kind is yours? Pick one ›</button></div>`;
    }
    const top = mostMinted(r.kinds), mine = String(kinds()[c.id] || "");
    const opt = (val, label, extra) => `<label class="vc-kind"><input type="radio" name="vcKind-${esc(c.id)}" value="${esc(val)}"${String(val) === mine ? " checked" : ""}><span>${esc(label)}${extra ? `<br><span class="small muted">${extra}</span>` : ""}</span></label>`;
    return `<div class="vc-kinds"><div><b>Which ${esc(r.kindDate || "")} kind is yours?</b></div>
      ${r.kinds.map((k) => opt(k.id, k.note, String(k.id) === String(top) ? "Most minted" : "")).join("")}
      ${opt("", "Not sure (keep the lowest)")}
      <button class="btn" data-act="vcKindSave" data-id="${esc(c.id)}">Save</button></div>`;
  }

  // "Can't grade this one" or "Described as: Circulated" with no grade: priced at the lowest grade, labeled (James 12-13, 12-18).
  const isCircCoin = (c) => !c.grade && (c.noGrade || /^circulated$/i.test(String(c.described || "").trim())) && num(c.year) != null && !hasProblems(c) && !(typeof isProofGrade === "function" && isProofGrade(c.grade));
  window.vcIsCirc = isCircCoin;
  const lookupSig = (c) => JSON.stringify([...LOOKUP_FIELDS.map((k) => (c[k] == null ? "" : c[k])), !!c.noGrade, String(c.described || "")]);
  const when = (ms) => new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  // James 12-14: a not-graded coin's lowest-grade price never counts below its melt or face. The coin's total already
  // uses melt/face when it has no saved value; this line says so when the live Numista price is lower.
  const floorOf = (c) => { const m = meltEach(c), f = faceFloor(c); return m == null && f == null ? null : Math.max(m || 0, f || 0); };
  const floorKind = (c) => { const m = meltEach(c), f = faceFloor(c); return m != null && !(f != null && m < f) ? (metalWord(c) + " melt") : "face"; };
  const metalWord = (c) => String(c.metal || "").toLowerCase().includes("silver") ? "silver" : String(c.metal || "").toLowerCase().includes("gold") ? "gold" : "";
  const floorWords = (c) => { const v = floorOf(c); return v == null ? "melt or face value" : `its ${floorKind(c).trim()} value (${moneyOpen(v)})`; };
  function floorNote(c, res) {
    const n = res.numista, v = floorOf(c);
    if (!res.circ || !n || n.status !== "ok" || v == null || !(v > num(n.value))) return "";
    return `<div class="small muted">Its ${floorKind(c).trim()} value (${moneyOpen(v)}) is higher, so the coin counts at that.</div>`;
  }
  const canCheck = (c) => c && c.status === "owned" && store.mode !== "snapshot" && itemOf(c) === "coin";

  function rowHtml(c, r, res) {
    const name = "Numista";
    if (!r) return "";
    if (r.status !== "ok") {
      const msg = r.msg || (name + " has no value for this coin.");
      if (r.designs) return `<div class="vc-row"><span class="muted">${name}</span><span class="small">${esc(msg)}</span></div>` + designHtml(c, r);
      return `<div class="vc-row"><span class="muted">${name}</span><span class="small">${esc(msg)}${r.link ? ` <a href="${esc(r.link)}" target="_blank" rel="noopener">Open ${name} ↗</a>` : ""}</span></div>`;
    }
    const circ = results[c.id] && results[c.id].circ;
    const label = r.band + (circ ? " (lowest grade, not graded)" : ""); // kept short so the price stays easy to see (12-13)
    const link = `<a href="${esc(r.link)}" target="_blank" rel="noopener" style="white-space:nowrap">${name} ↗</a>`; // 12-13: the ↗ wrapped onto its own line
    const useHere = c.id !== SHOP && canUse(res) && !hasProblems(c), saved = num(c.value) === num(r.value) && c.valueFrom === "s:" + NUMISTA_SRC.id;
    const right = hasProblems(c) ? `<span class="muted small">Reference</span>`
      : saved && useHere ? `<span class="muted small">Saved</span>`
      : useHere ? `<button class="btn small" data-act="vcUse" data-id="${esc(c.id)}">Use</button>`
      : c.id === SHOP ? "" : `<span class="muted small">Reference</span>`;
    const sampleTag = res && res.sample ? `<div class="small muted" style="margin:-4px 0 6px">Sample data: a made-up practice price, not a real ${name} value.</div>` : "";
    return `<div class="vc-row"><span>${esc(label)} · ${link}</span><span class="num">${moneyOpen(r.value)}</span>${right}</div>`
      + sampleTag
      + (r.note ? `<div class="small muted" style="margin:-4px 0 6px">${esc(r.note)}</div>` : "")
      + designHtml(c, r) + kindHtml(c, r);
  }

  // The value the coin has now, when he typed it (not Numista's and not melt): listed under My values.
  function mineRow(c) {
    if (num(c.value) == null || c.valueFrom === "melt" || c.valueFrom === "s:" + NUMISTA_SRC.id) return "";
    return `<div class="vc-row"><span>${esc([c.grade, valueFromText(c.valueFrom) || "Mine"].filter(Boolean).join(" · "))}</span><span class="num">${money(num(c.value))}</span><span class="muted small">Saved</span></div>`;
  }

  function boxHtml(c) {
    if (!canCheck(c)) return "";
    // An answer belongs to the coin as it was checked; after an Edit (grade, year...) it is dropped,
    // so Use can never save a price for the old grade.
    if (results[c.id] && results[c.id].sig && results[c.id].sig !== lookupSig(c)) delete results[c.id];
    const res = results[c.id];
    // James's hint plan (12-13): under "No published value yet." / "Not in your price list." two more ways to a value.
    const ways = noBookNote(c) ? `<div class="vc-ways"><button class="link-btn" data-act="edit" data-id="${esc(c.id)}" data-focus="value">Enter a value for this coin ›</button><button class="link-btn" data-act="vcGoValues">Add your own values file ›</button></div>` : "";
    if (!allowed()) return ways ? `<div class="vc">${ways}</div>` : ""; // everyone else: no Check value, only the two ways
    if (busy[c.id]) return `<div class="vc"><span class="muted">Checking…</span></div>`;
    // James 12-14: a coin whose date can't be read is valued like a bulk coin, at melt or face; no lookup.
    if (!res && num(c.year) == null) return `<div class="vc">${ways}<div class="small muted">No date, so there's no published value to look up. It counts at ${floorWords(c)}.</div></div>`;
    if (!res) return `<div class="vc">${ways}<button class="btn" data-act="vcCheck" data-id="${esc(c.id)}">Check value</button></div>`;
    if (res.error) return `<div class="vc"><div class="small">${esc(res.error)}</div><button class="btn" data-act="vcCheck" data-id="${esc(c.id)}">Check again</button></div>`;
    return `<div class="vc">
      ${rowHtml(c, res.numista, res)}${floorNote(c, res)}${hasProblems(c) ? `<div class="small muted">This coin has a problem (Details), so these are problem-free values, for reference only. Enter your own value for it.</div>` : ""}
      <div class="vc-mine"><div class="small muted">My values</div>${mineRow(c)}<button class="link-btn" data-act="edit" data-id="${esc(c.id)}" data-focus="value">+ Enter my own value</button></div>
      <div class="small muted" style="margin-top:4px">Checked ${when(res.checkedAt)}. <button class="link-btn" data-act="vcCheck" data-id="${esc(c.id)}" data-fresh="1">Check again</button></div></div>`;
  }

  // Shown under the Value rows of the coin page (after the app's own compare lines).
  const orig = compareLinesHtml;
  // Grade changed after a price was saved with Use: the price is for the old grade, so say so. Older coins have no valueGrade and never show this.
  const gradeChanged = (c) => c.valueFrom === "s:" + NUMISTA_SRC.id && Object.prototype.hasOwnProperty.call(c, "valueGrade") && num(c.value) != null && String(c.valueGrade) !== String(c.grade || "");
  window.vcGradeChanged = gradeChanged;
  const gradeNote = (c) => gradeChanged(c) ? `<div class="vc-gc small" style="margin:6px 0;padding:8px 10px;border-radius:10px;background:var(--accent-soft)"><b>Grade changed from ${esc(c.valueGrade || "ungraded")}.</b> Check the value.</div>` : "";
  compareLinesHtml = function (c, row) { return orig(c, row) + gradeNote(c) + boxHtml(c) + numistaCredit(c); };
  // Numista's terms: credit Numista where its data shows. A saved Numista value exists only once saving is on (paid plan).
  function numistaCredit(c) {
    const nSaved = c.valueFrom === "s:numista" || (Array.isArray(c.compare) && c.compare.some((x) => x.from === "s:numista"));
    if (store.mode === "demo" || !nSaved) return ""; // demo prices are made up, not Numista data
    return `<div class="numista-credit small muted" style="margin:4px 2px 8px">Value from Numista, the coin catalog. <a href="https://en.numista.com/" target="_blank" rel="noopener">Numista.com ↗</a></div>`;
  }

  // Check value on a coin you don't own (search pop-up, "shopping"): same lookup, nothing saved, no Use.
  const SHOP = "shop";
  let shopTok = 0; // bumps each time the pop-up shows another coin, so a slow answer for the old one is ignored
  let shop = null; // { coin } for the coin in the open search pop-up
  const coinFor = (id) => (id === SHOP ? shop && shop.coin : getCoin(id));
  const redraw = (id) => { if (id === SHOP) shopRender(); else render(); };
  async function check(id, fresh) {
    const c = coinFor(id); if (!(id === SHOP ? c : canCheck(c)) || !allowed()) return;
    if (!navigator.onLine) { results[id] = { error: "You're offline. Check again when connected." }; redraw(id); return; }
    const coin = {}; LOOKUP_FIELDS.forEach((k) => { if (c[k] != null && c[k] !== "") coin[k] = c[k]; });
    // Only sample prices read these (12-14: rule-based practice prices start from melt or face, up for a key date).
    const m = meltEach(c), f = typeof faceEach === "function" ? faceEach(c) : null;
    if (m != null) coin.melt = Math.round(m * 100) / 100;
    if (f != null) coin.face = f;
    if (typeof keyDateInfo === "function" && keyDateInfo(c)) coin.key = true;
    const sig = lookupSig(c);
    // James 12-13: a "Circulated (not graded)" everyday coin is priced at the lowest grade (G-4), like the "Not sure"
    // rule, and labeled so. 12-14: "Can't grade this one" coins with a date get the same (never below melt/face).
    const circ = isCircCoin(c);
    if (circ) coin.grade = "G-4";
    const nk = kinds()[id]; if (nk) coin.nkind = nk;
    const nd = designPicks()[id]; if (nd) coin.ndesign = nd;
    busy[id] = true; redraw(id);
    const tok = shopTok;
    try {
      const res = await fetch("/api/check", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ coin, fresh: !!fresh, demo: store.mode === "demo" }) });
      const body = await res.json().catch(() => null);
      if (res.status === 403) { results[id] = { error: body && /off/.test(body.error || "") ? "Values is switched off for now." : "You're signed out of Values. Tap the version number in Options five times to sign in again." }; whoami(); }
      else if (!res.ok || !body || body.error) results[id] = { error: (body && body.error) || "The value server couldn't be reached." };
      else results[id] = { ...body, sig, circ };
    } catch (e) { results[id] = { error: "The value server couldn't be reached." }; }
    if (id === SHOP && tok !== shopTok) return; // the pop-up moved on to another coin
    busy[id] = false; redraw(id);
  }

  function use(id) {
    const c = getCoin(id), r = results[id] && results[id].numista, src = NUMISTA_SRC, word = src.name, grade = r && r.band;
    if (!c || !r || r.status !== "ok" || !canUse(results[id]) || hasProblems(c)) return;
    const go = () => {
      const before = JSON.parse(JSON.stringify(c));
      const beforeSettings = JSON.parse(JSON.stringify(settings().valueSources || []));
      if (!valueSources().some((s) => s.id === src.id)) saveSettings({ valueSources: [...valueSources(), src] }, true);
      const n = { ...c, value: String(r.value), valueFrom: "s:" + src.id, valueGrade: String(c.grade || "") }; // valueGrade (12-18): the grade this price was for, so a later grade change can warn
      const rest = (Array.isArray(c.compare) ? c.compare : []).filter((x) => x.from !== n.valueFrom).map((x) => ({ ...x }));
      if (num(c.value) != null && c.valueFrom !== n.valueFrom && c.valueFrom !== "melt" && valueFromText(c.valueFrom)) rest.unshift({ from: c.valueFrom, value: String(num(c.value)) });
      if (rest.length) n.compare = rest.slice(0, 5); else delete n.compare;
      saveCoin(n); render();
      // The pop-up says what the coin actually counts at, so it matches the coin page.
      const now = bestEach(getCoin(id)), floored = now != null && now > r.value + 0.005;
      toast(floored ? "Saved " + word + " " + moneyOpen(r.value) + " (" + (grade || "") + "). The coin counts at its melt, " + moneyOpen(now) + "." : "Value is now " + moneyOpen(r.value) + " (" + word + ", " + (grade || "") + ").", { label: "Undo", fn: () => { saveCoin(before); saveSettings({ valueSources: beforeSettings }, true); render(); toast("Undone."); } });
    };
    const old = num(c.value), v = r.value;
    const big = old != null && old > 0 && (old < 20 && v < 20 ? Math.abs(v - old) > 10 : v > old * 2 || v < old / 2);
    // Warn before saving a price below the coin's melt.
    const m = meltEach(c);
    if (m != null && v < m) return confirmSheet("Below melt", word + " " + moneyOpen(v) + " is below its melt (" + moneyOpen(m) + "). The coin will count at melt.", "Use anyway", go);
    if (big) confirmSheet("Big change", "Big change from " + moneyOpen(old) + ". Is " + moneyOpen(v) + " right?", "Yes, use it", go);
    else go();
  }

  // ---------- Check value on a coin you don't own (from a search result pop-up) ----------
  function shopCoin(fake, grade) {
    const c = blankCoin(), t = TYPE_BY_ID[fake.typeId];
    if (t) Object.assign(c, { typeId: t.id, typeName: shortName(t), family: t.family, denom: t.denom, metal: t.metal, oz: t.oz || "" });
    c.id = SHOP; c.status = "owned"; c.year = fake.year; c.mint = fake.mint || ""; c.gradeMode = "raw";
    if (fake.variety) c.variety = fake.variety;
    if (grade) c.grade = grade; else c.noGrade = true; // "Not sure" = the lowest grade, labeled, like a Circulated coin
    applyYearMetal(c);
    return c;
  }
  window.vcShopHtml = function (fake) {
    if (!allowed() || store.mode === "snapshot" || !fake || !TYPE_BY_ID[fake.typeId] || num(fake.year) == null || fake.many || fake.unset) { shop = null; return ""; }
    setKind(SHOP, ""); setDesign(SHOP, ""); showKinds[SHOP] = false; showDesigns[SHOP] = false; delete results[SHOP]; // nothing carries over from the last coin
    shopTok++; busy[SHOP] = false;
    shop = { fake, coin: shopCoin(fake, "") };
    return `<div id="vcShop" class="vc">${shopInner()}</div>`;
  };
  const shopGrades = () => GRADES.filter((g) => (shop.fake.pf ? isProofGrade(g) : !isProofGrade(g)));
  function shopInner() {
    const c = shop.coin, res = results[SHOP];
    const grade = c.grade || "";
    const sel = `<label class="f"><span>Grade</span><select id="vcShopGrade"><option value=""${grade ? "" : " selected"}>Not sure (lowest grade)</option>${shopGrades().map((g) => `<option value="${esc(g)}"${g === grade ? " selected" : ""}>${esc(gradeWord(g))}</option>`).join("")}</select></label>`;
    let body;
    if (busy[SHOP]) body = `<span class="muted">Checking…</span>`;
    else if (res && res.sig && res.sig !== lookupSig(c)) { delete results[SHOP]; body = `<button class="btn" data-act="vcCheck" data-id="${SHOP}">Check value</button>`; }
    else if (!res) body = `<button class="btn" data-act="vcCheck" data-id="${SHOP}">Check value</button>`;
    else if (res.error) body = `<div class="small">${esc(res.error)}</div><button class="btn" data-act="vcCheck" data-id="${SHOP}">Check again</button>`;
    else body = rowHtml(c, res.numista, res) + floorNote(c, res) + `<div class="small muted" style="margin-top:4px">Checked ${when(res.checkedAt)}. <button class="link-btn" data-act="vcCheck" data-id="${SHOP}" data-fresh="1">Check again</button></div>`;
    return `<b>Check value</b><div class="small muted" style="margin:2px 0 6px">For a coin you don't own yet. Uses one lookup. Nothing is saved.</div>${sel}${body}`;
  }
  document.addEventListener("change", (e) => { if (e.target.id === "vcShopGrade" && shop) { shop.coin = shopCoin(shop.fake, e.target.value); shopRender(); } });
  function shopRender() { const el = document.getElementById("vcShop"); if (el && shop) el.innerHTML = shopInner(); }

  // ---------- the five-tap unlock and the owner line in Options ----------
  let taps = 0, tapTimer = null, counts = null, countsAt = 0;
  async function loadCounts() {
    try { const r = await fetch("/api/counts", { credentials: "same-origin" }); const b = await r.json(); if (r.ok) { counts = b.counts; countsAt = Date.now(); render(); } } catch (e) { /* shown next time */ }
  }
  const origOpts = optionsHtml;
  optionsHtml = function () {
    let html = origOpts();
    if (gate.off || store.mode === "snapshot" || store.mode === "demo") return html;
    html = html.replace(/(<p class="small muted app-version">)([^<]*)(<\/p>)/, '$1<span data-act="vcTap" style="-webkit-tap-highlight-color:transparent;user-select:none">$2</span>$3');
    if (!flag()) return html;
    if (!counts || Date.now() - countsAt > 60000) loadCounts();
    const n = counts && counts.numista;
    return html + `<p class="small muted">Values is on for this device. ${n ? `Numista lookups left this month: ${Math.max(0, n.limit - n.used)} of ${n.limit}. ` : ""}<button class="link-btn" data-act="vcOut">Sign out</button></p>`;
  };
  function askPasscode(msg) {
    openSheet(`<div class="sheet-head"><h2>Owner sign-in</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <label class="f" for="vcPass"><span>Passcode</span></label>
      <div style="position:relative"><input type="password" id="vcPass" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:100%;box-sizing:border-box;padding-right:84px">
        <button type="button" id="vcEye" data-act="vcEye" aria-pressed="false" aria-label="Show passcode" style="position:absolute;right:2px;top:50%;transform:translateY(-50%);min-width:76px;min-height:48px;background:none;border:0;font-weight:700;font-size:16px;color:inherit;cursor:pointer">Show</button></div>
      <div class="small" id="vcMsg" style="min-height:20px">${esc(msg || "")}</div>
      <div class="btn-row"><button class="btn primary" data-act="vcIn">Sign in</button></div>`);
    setTimeout(() => { const i = document.getElementById("vcPass"); if (i) i.focus(); }, 100);
  }
  // Already the owner and tapping the version number five times again: ask whether to sign out (same as the Sign out line).
  function askSignOut() {
    openSheet(`<div class="sheet-head"><h2>Sign out of owner mode?</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
      <p>Check value goes away on this device and the app looks the way testers see it. Your tester code stays. To turn it back on, tap the version number five times and type your passcode.</p>
      <div class="btn-row" style="flex-direction:column;align-items:stretch"><button class="btn primary" data-act="vcOutYes" style="min-height:48px">Yes, sign out</button><button class="btn" data-act="closeSheet" style="min-height:48px">Cancel</button></div>`);
  }
  async function signIn() {
    const i = document.getElementById("vcPass"), m = document.getElementById("vcMsg");
    if (!i || !i.value) return;
    if (!navigator.onLine) { if (m) m.textContent = "You're offline. Try again when connected."; return; }
    if (m) m.textContent = "Checking…";
    try {
      const r = await fetch("/api/owner-signin", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: i.value }) });
      const b = await r.json().catch(() => null);
      i.value = "";
      if (r.ok && b && b.owner) { setFlag(true); closeSheet(); render(); toast("Values is on for this device."); }
      else if (m) m.textContent = (b && b.error) || "That didn't work. Try again.";
    } catch (e) { if (m) m.textContent = "The value server couldn't be reached."; }
  }

  Object.assign(actions, {
    vcCheck: (el) => check(el.dataset.id, el.dataset.fresh === "1"),
    vcUse: (el) => use(el.dataset.id),
    vcTap: () => { // five quick taps on the version number
      clearTimeout(tapTimer); taps++;
      if (taps >= 5) { taps = 0; if (flag()) askSignOut(); else askPasscode(""); return; }
      tapTimer = setTimeout(() => { taps = 0; }, 2500);
    },
    vcIn: () => signIn(),
    vcEye: () => { // show or hide the owner passcode
      const i = document.getElementById("vcPass"), b = document.getElementById("vcEye"); if (!i || !b) return;
      const show = i.type === "password"; i.type = show ? "text" : "password";
      b.textContent = show ? "Hide" : "Show"; b.setAttribute("aria-pressed", show); b.setAttribute("aria-label", show ? "Hide passcode" : "Show passcode"); i.focus();
    },
    vcOutYes: () => { closeSheet(); actions.vcOut(); },
    vcOut: async () => { try { await fetch("/api/owner-signout", { method: "POST", credentials: "same-origin" }); } catch (e) { /* the flag still goes */ } setFlag(false); render(); toast("Signed out of Values."); },
    vcDesignShow: (el) => { showDesigns[el.dataset.id] = true; redraw(el.dataset.id); },
    vcDesignSave: (el) => {
      const id = el.dataset.id, pick = document.querySelector(`input[name="vcDesign-${CSS.escape(id)}"]:checked`);
      const val = pick ? pick.value : "";
      const was = String(designPicks()[id] || "");
      setDesign(id, val); setKind(id, ""); showDesigns[id] = false; // a kind belongs to one design
      if (val !== was) check(id, false); else redraw(id);
    },
    vcKindShow: (el) => { showKinds[el.dataset.id] = true; redraw(el.dataset.id); },
    vcKindSave: (el) => {
      const id = el.dataset.id, pick = document.querySelector(`input[name="vcKind-${CSS.escape(id)}"]:checked`);
      const val = pick ? pick.value : "";
      const was = String(kinds()[id] || "");
      setKind(id, val); showKinds[id] = false;
      if (val !== was) check(id, false); else redraw(id);
    },
    vcGoValues: () => {
      go("value");
      setTimeout(() => {
        const card = document.getElementById("ownValuesFile"), box = card && card.closest(".card");
        if (!box) return;
        box.scrollIntoView({ behavior: "smooth", block: "center" });
        box.classList.add("vc-flash"); setTimeout(() => box.classList.remove("vc-flash"), 2500);
      }, 150);
    },
  });

  // Hint plan (James 12-13): a coin with any value shows no hint; one with none says so in a short line.
  const origNote = noBookNote;
  noBookNote = function (c) {
    const t = origNote(c);
    if (!t) return "";
    const hasList = !!(PRICE_BOOK && Object.keys(PRICE_BOOK.series || {}).length);
    return hasList && !/^Add a grade/.test(t) ? "Not in your price list." : "No published value yet.";
  };

  // views.js asks these two: is Check value on for this person, and is a found price on screen for this coin (then the "No published value yet." line is dropped).
  window.vcOn = () => allowed();
  window.vcShowsPrice = (c) => { const r = allowed() && results[c.id]; return !!(r && !r.error && r.numista && r.numista.status === "ok"); };

  const css = document.createElement("style");
  css.textContent = `.vc{margin:8px 0;padding:10px;border:2px solid var(--accent);border-radius:12px}
.vc>.btn{width:100%;min-height:44px}
.vc-row{display:flex;align-items:center;gap:8px;min-height:44px}.vc-row>span:first-child{flex:1}
.vc-row>span.muted:first-child{flex:0 0 76px;align-self:flex-start;padding-top:2px}.vc-row>span.small{flex:1}
.vc-row .btn.small{min-height:44px;padding:0 14px}.vc a{color:var(--accent-text);font-weight:600}
.vc-mine{margin-top:6px}.vc-kinds{margin:2px 0 8px;padding:8px;border-radius:10px;background:var(--accent-soft)}
.vc-kind{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:6px 0;overflow-wrap:anywhere}.vc-kind input{margin-top:3px;flex:0 0 auto;width:20px;height:20px}
.vc-kinds .btn{width:100%;min-height:44px;margin-top:4px}.vc-mine .link-btn{min-height:44px;margin:0;padding:0 6px}
.vc-ways{display:flex;flex-direction:column;align-items:flex-start;margin:0 0 6px}.vc-ways .link-btn{min-height:44px;margin:0;padding:0 6px 0 0;text-align:left} /* the app's link buttons use a negative margin for a bigger tap area; stacked they would overlap */
.vc-flash{outline:3px solid var(--accent);outline-offset:2px;transition:outline-color .3s}`;
  document.head.appendChild(css);
})();
