/* Values lab, build 2 (lab site only): "Check value" on the coin page. Loaded only by the lab site
   (functions/_middleware.js adds it after the app's own scripts); the real app never loads this file.
   Uses only fields the app already has: Use sets the coin's Value and "Value from" (a value source named PCGS),
   and the old value is kept as a compare line, the same way "Use as main value" works. One tap = one check. */
(function () {
  const LAB = (window.LAB = window.LAB || {});
  const results = {}; // coin id -> last answer (this visit only)
  const busy = {};
  const showNo = {}; // coins whose "PCGS number" box is open
  const LOOKUP_FIELDS = ["typeId", "year", "mint", "grade", "gradeMode", "service", "cert", "barcode", "variety", "knownVar", "color", "inSet", "fbl", "sms", "cuColor", "metal", "typeName"];
  const PCGS_SRC = { id: "pcgs", name: "PCGS" }, NUMISTA_SRC = { id: "numista", name: "Numista" };
  const SRC = { pcgs: PCGS_SRC, numista: NUMISTA_SRC };
  // 12-14: Use is allowed only where the server says so (Numista: paid plan switch; sample prices: practice demo or
  // sim copy only). A sample answer is never saved onto a real collection.
  const canUse = (res, role) => !!(res && res.useOk && res.useOk[role]) && (!res.sample || store.mode === "demo");
  // PCGS numbers he types for coins that aren't PCGS slabs (NGC, CAC, raw). Kept on this device only (lab), not on the coin.
  const NO_KEY = "lab.pcgsNo";
  const numbers = () => { try { return JSON.parse(localStorage.getItem(NO_KEY) || "{}"); } catch (e) { return {}; } };
  const numberOf = (c) => numbers()[c.id] || (c.gradeMode === "cert" && c.service === "PCGS" && /^\d{1,7}$/.test(String(c.catNo || "").trim()) ? String(c.catNo).trim() : "");
  const setNumber = (id, n) => { const m = numbers(); if (n) m[id] = n; else delete m[id]; localStorage.setItem(NO_KEY, JSON.stringify(m)); };
  const LOOKUP_URL = "https://www.pcgs.com/pcgsnolookup";
  // 12-13 kind picker (James OK'd the sketch): which of Numista's kinds a coin is, when a date is split
  // ("Large date / Small date"). Kept on this device only (like the PCGS number), not on the coin.
  const KIND_KEY = "lab.nkind";
  const kinds = () => { try { return JSON.parse(localStorage.getItem(KIND_KEY) || "{}"); } catch (e) { return {}; } };
  const setKind = (id, k) => { const m = kinds(); if (k) m[id] = k; else delete m[id]; localStorage.setItem(KIND_KEY, JSON.stringify(m)); };
  const showKinds = {}; // coins whose kind list is open
  // 12-13 chunk 2: "Which design?" for commemoratives (Numista's designs for the coin's year). Kept on this device only.
  const DESIGN_KEY = "lab.ndesign";
  const designPicks = () => { try { return JSON.parse(localStorage.getItem(DESIGN_KEY) || "{}"); } catch (e) { return {}; } };
  const setDesign = (id, k) => { const m = designPicks(); if (k) m[id] = k; else delete m[id]; localStorage.setItem(DESIGN_KEY, JSON.stringify(m)); };
  const showDesigns = {};
  function designHtml(c, r) {
    if (!r || !r.designs || !r.designs.length) return "";
    const open = showDesigns[c.id] || !r.pickedDesign;
    if (!open) return `<div class="small muted" style="margin:-2px 0 6px">Your design: ${esc(r.pickedDesign)}. <button class="link-btn" data-act="labDesignShow" data-id="${esc(c.id)}">Change</button></div>`;
    const mine = String(designPicks()[c.id] || "");
    const opt = (val, label) => `<label class="lab-kind"><input type="radio" name="labDesign-${esc(c.id)}" value="${esc(val)}"${String(val) === mine ? " checked" : ""}><span>${esc(label)}</span></label>`;
    return `<div class="lab-kinds"><div><b>Which ${esc(r.designYear || "")} design is yours?</b></div>
      ${r.designs.map((k) => opt(k.id, k.name)).join("")}
      ${opt("", "Not sure (no value)")}
      <button class="btn" data-act="labDesignSave" data-id="${esc(c.id)}">Save</button></div>`;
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
        ? `<div class="small muted" style="margin:-2px 0 6px">Your kind: ${esc(r.pickedKind)}. <button class="link-btn" data-act="labKindShow" data-id="${esc(c.id)}">Change</button></div>`
        : `<div style="margin:-2px 0 6px"><button class="link-btn" data-act="labKindShow" data-id="${esc(c.id)}">Which kind is yours? Pick one ›</button></div>`;
    }
    const top = mostMinted(r.kinds), mine = String(kinds()[c.id] || "");
    const opt = (val, label, extra) => `<label class="lab-kind"><input type="radio" name="labKind-${esc(c.id)}" value="${esc(val)}"${String(val) === mine ? " checked" : ""}><span>${esc(label)}${extra ? `<br><span class="small muted">${extra}</span>` : ""}</span></label>`;
    return `<div class="lab-kinds"><div><b>Which ${esc(r.kindDate || "")} kind is yours?</b></div>
      ${r.kinds.map((k) => opt(k.id, k.note, String(k.id) === String(top) ? "Most minted" : "")).join("")}
      ${opt("", "Not sure (keep the lowest)")}
      <button class="btn" data-act="labKindSave" data-id="${esc(c.id)}">Save</button></div>`;
  }

  const lookupSig = (c) => JSON.stringify([...LOOKUP_FIELDS.map((k) => (c[k] == null ? "" : c[k])), !!c.noGrade]);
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
  const canCheck = (c) => c && c.status !== "deleted" && store.mode !== "snapshot" && itemOf(c) === "coin";

  function rowHtml(c, role, r, res) {
    const name = role === "pcgs" ? "PCGS" : "Numista";
    if (!r) return "";
    if (r.status !== "ok") {
      const msg = r.msg || (name + " has no value for this coin.");
      if (role === "numista" && r.designs) return `<div class="lab-cv-row"><span class="muted">${name}</span><span class="small">${esc(msg)}</span></div>` + designHtml(c, r);
      // James 12-14 wording: a raw coin with no PCGS number gets no PCGS row, only a quiet line at the bottom of the box
      // (pcgsLine). A PCGS slab with no cert number asks for it here.
      if (role === "pcgs" && r.status === "skip" && r.edit === "pcgsNo") {
        if (!pcgsSlab(c)) return "";
        return `<div class="lab-cv-row"><span class="muted">${name}</span><span class="small">Add the cert number from the slab label to check. <button class="link-btn" data-act="edit" data-id="${esc(c.id)}">Edit</button></span></div>`;
      }
      return `<div class="lab-cv-row"><span class="muted">${name}</span><span class="small">${esc(msg)}${r.edit === "cert" ? ` <button class="link-btn" data-act="edit" data-id="${esc(c.id)}">Edit</button>` : ""}${r.link ? ` <a href="${esc(r.link)}" target="_blank" rel="noopener">Open ${name} ↗</a>` : ""}</span></div>`
        + (r.edit !== "pcgsNo" ? "" : r.status === "skip" && !showNo[c.id] ? `<div style="text-align:right;margin:-6px 0 4px"><button class="link-btn" data-act="labNoShow" data-id="${esc(c.id)}">+ Add a PCGS number (optional)</button></div>` : numberFormHtml(c));
    }
    const circ = results[c.id] && results[c.id].circ;
    const label = (role === "pcgs" ? (r.grade || "") + (r.designation ? " " + r.designation : "") : r.band) + (circ ? " (lowest grade, not graded)" : ""); // kept short so the price stays easy to see (12-13)
    const link = `<a href="${esc(r.link)}" target="_blank" rel="noopener" style="white-space:nowrap">${name} ↗</a>`; // 12-13: the ↗ wrapped onto its own line
    const useHere = c.id !== SHOP && canUse(res, role) && !hasProblems(c), saved = num(c.value) === num(r.value) && c.valueFrom === "s:" + SRC[role].id;
    const right = hasProblems(c) ? `<span class="muted small">Reference</span>`
      : saved && useHere ? `<span class="muted small">Saved</span>`
      : useHere ? `<button class="btn small" data-act="labUse" data-role="${role}" data-id="${esc(c.id)}">Use</button>`
      : c.id === SHOP ? "" : role === "numista" ? `<span class="muted small">Reference</span>` : `<span class="muted small">Sample data</span>`;
    const sampleTag = res && res.sample ? `<div class="small muted" style="margin:-4px 0 6px">Sample data: a made-up practice price, not a real ${name} value.</div>` : "";
    return `<div class="lab-cv-row"><span>${esc(label)} · ${link}</span><span class="num">${moneyOpen(r.value)}</span>${right}</div>`
      + sampleTag
      + (role === "numista" && r.note ? `<div class="small muted" style="margin:-4px 0 6px">${esc(r.note)}</div>` : "")
      + (role === "numista" ? designHtml(c, r) + kindHtml(c, r) : "")
      + (role === "pcgs" && r.name ? `<div class="small muted" style="margin:-4px 0 6px">${esc(r.name)}${r.pcgsNo ? " · PCGS #" + esc(r.pcgsNo) : ""}</div>` : "")
      + (role === "pcgs" && r.byNumber ? `<div class="small muted" style="margin:-2px 0 6px">By PCGS number ${esc(r.pcgsNo)} at this coin's grade. Not the right coin? <button class="link-btn" data-act="labNoClear" data-id="${esc(c.id)}">Change number</button></div>` : "")
      + (role === "pcgs" && r.gradeDiffers ? `<div class="small" style="margin:-2px 0 6px">The slab says ${esc(r.grade)}, but this coin says ${esc(c.grade)}. The slab's grade is the one priced.</div>` : "");
  }

  // A coin in a PCGS holder (service PCGS); its PCGS row asks for the cert number when it's missing.
  const pcgsSlab = (c) => c.gradeMode === "cert" && String(c.service || "") === "PCGS"; // raw coins carry service "PCGS" by default
  function pcgsLine(c, res) {
    const p = res.pcgs;
    if (!p || p.status !== "skip" || p.edit !== "pcgsNo" || pcgsSlab(c)) return "";
    return showNo[c.id] ? numberFormHtml(c)
      : `<div class="small muted" style="margin-top:4px">PCGS prices are for slabbed coins. Have a PCGS number? <button class="link-btn" data-act="labNoShow" data-id="${esc(c.id)}">Add it</button></div>`;
  }
  function numberFormHtml(c) {
    return `<div class="lab-cv-no"><label class="f"><span>PCGS number</span><input type="text" inputmode="numeric" maxlength="12" id="labNo-${esc(c.id)}" value="${esc(numberOf(c))}" placeholder="e.g. 84273"></label>
      <button class="btn" data-act="labNoSave" data-id="${esc(c.id)}">Save and check</button>
      <div class="small muted">Find it once on <a href="${LOOKUP_URL}" target="_blank" rel="noopener">PCGS Number Lookup ↗</a>. On a CAC label like 84273.69, it's the part before the dot.</div></div>`;
  }

  // LOGO SPOT: the PCGS logo files ("Exhibit A") come from apis@pcgs.com (James asked 12-14). Never copy one from
  // PCGS's website. When the files arrive, put the image inside .pcgs-logo (kept empty until then).
  const PCGS_CREDIT = "The Data is obtained from and is subject to a license agreement with Collectors Universe, Inc. and its divisions PCGS and PSA.";
  const pcgsCreditHtml = () => `<div class="pcgs-credit" style="font-size:13.5px;line-height:1.35;margin:6px 2px 8px;color:var(--muted, #6f675d)"><span class="pcgs-logo" data-logo-spot="pcgs"></span>${PCGS_CREDIT} <a href="https://www.pcgs.com/" target="_blank" rel="noopener">PCGS.com ↗</a></div>`;
  LAB.pcgsCreditHtml = pcgsCreditHtml; LAB.PCGS_CREDIT = PCGS_CREDIT;
  function boxHtml(c) {
    if (!canCheck(c)) return "";
    // Review 12-13: an answer belongs to the coin as it was checked; after an Edit (grade, year...) it is dropped,
    // so Use can never save a price for the old grade.
    if (results[c.id] && results[c.id].sig && results[c.id].sig !== lookupSig(c)) delete results[c.id];
    const res = results[c.id];
    if (busy[c.id]) return `<div class="lab-cv"><span class="muted">Checking…</span></div>`;
    // James's hint plan (12-13): under "No published value yet." / "Not in your price list." two more ways to a value.
    const ways = noBookNote(c) ? `<div class="lab-ways"><button class="link-btn" data-act="edit" data-id="${esc(c.id)}" data-focus="value">Enter a value for this coin ›</button><button class="link-btn" data-act="labGoValues">Add your own values file ›</button></div>` : "";
    // James 12-14: a coin whose date can't be read is valued like a bulk coin, at melt or face; no lookup.
    if (!res && num(c.year) == null) return `<div class="lab-cv">${ways}<div class="small muted">No date, so there's no published value to look up. It counts at ${floorWords(c)}.</div></div>`;
    if (!res) return `<div class="lab-cv">${ways}<button class="btn" data-act="labCheck" data-id="${esc(c.id)}">Check value</button></div>`;
    if (res.error) return `<div class="lab-cv"><div class="small">${esc(res.error)}</div><button class="btn" data-act="labCheck" data-id="${esc(c.id)}">Check again</button></div>`;
    const reused = res.pcgs && res.pcgs.reused && res.pcgs.fetchedAt ? ` PCGS answer from ${when(res.pcgs.fetchedAt)}.` : "";
    return `<div class="lab-cv">
      ${rowHtml(c, "pcgs", res.pcgs, res)}${rowHtml(c, "numista", res.numista, res)}${floorNote(c, res)}${hasProblems(c) ? `<div class="small muted">This coin has a problem (Details), so these are problem-free values, for reference only. Enter your own value for it.</div>` : ""}
      <div class="lab-cv-mine"><div class="small muted">My values</div><button class="link-btn" data-act="edit" data-id="${esc(c.id)}" data-focus="value">+ Enter my own value</button></div>${pcgsLine(c, res)}
      <div class="small muted" style="margin-top:4px">Checked ${when(res.checkedAt)}.${reused} <button class="link-btn" data-act="labCheck" data-id="${esc(c.id)}" data-fresh="1">Check again</button></div></div>`;
  }

  // Shown under the Value rows of the coin page (after the app's own compare lines).
  const orig = compareLinesHtml;
  compareLinesHtml = function (c, row) { return orig(c, row) + boxHtml(c) + pcgsCreditFor(c); };
  // PCGS API End User Agreement (read by James 12-14): every view showing PCGS data needs a live link back to PCGS,
  // the PCGS logo, and the line below in at least 10-point type. Shown once under the Check value box when a PCGS
  // price is on screen or the coin's value (or a compare line) came from PCGS.
  function pcgsCreditFor(c) {
    const res = results[c.id], onScreen = res && res.pcgs && res.pcgs.status === "ok" && !res.sample;
    const saved = c.valueFrom === "s:pcgs" || (Array.isArray(c.compare) && c.compare.some((x) => x.from === "s:pcgs"));
    // Numista's terms: credit Numista where its data shows. A saved Numista value exists only once saving is on
    // (NUMISTA_SAVE, paid plan), so this line appears with it.
    const nSaved = c.valueFrom === "s:numista" || (Array.isArray(c.compare) && c.compare.some((x) => x.from === "s:numista"));
    if (store.mode === "demo") return ""; // demo prices are made up, not PCGS or Numista data
    return (onScreen || saved ? pcgsCreditHtml() : "") + (nSaved ? `<div class="numista-credit small muted" style="margin:4px 2px 8px">Value from Numista, the coin catalog. <a href="https://en.numista.com/" target="_blank" rel="noopener">Numista.com ↗</a></div>` : "");
  }

  // Check value on a coin you don't own (search pop-up, "shopping"): Numista only, nothing saved, no Use. Same as the real app (0.191.0).
  const SHOP = "shop";
  let shopTok = 0; // bumps each time the pop-up shows another coin, so a slow answer for the old one is ignored
  let shop = null; // { fake, coin } for the coin in the open search pop-up
  const coinFor = (id) => (id === SHOP ? shop && shop.coin : getCoin(id));
  const redraw = (id) => { if (id === SHOP) shopRender(); else render(); };
  async function check(id, fresh) {
    const c = coinFor(id); if (!(id === SHOP ? c : canCheck(c))) return;
    if (!navigator.onLine) { results[id] = { error: "You're offline. Check again when connected." }; redraw(id); return; }
    const coin = {}; LOOKUP_FIELDS.forEach((k) => { if (c[k] != null && c[k] !== "") coin[k] = c[k]; });
    // Only sample prices read these (12-14: rule-based practice prices start from melt or face, up for a key date).
    const m = meltEach(c), f = typeof faceEach === "function" ? faceEach(c) : null;
    if (m != null) coin.melt = Math.round(m * 100) / 100; if (f != null) coin.face = f;
    if (typeof keyDateInfo === "function" && keyDateInfo(c)) coin.key = true;
    const sig = lookupSig(c);
    // James 12-13: a "Circulated (not graded)" everyday coin is priced at the lowest grade (G-4), like the "Not sure"
    // rule, and labeled so. 12-14: "Can't grade this one" coins with a date get the same (never below melt/face).
    const circ = !c.grade && c.noGrade && num(c.year) != null && !hasProblems(c) && !(typeof isProofGrade === "function" && isProofGrade(c.grade));
    if (circ) coin.grade = "G-4";
    const no = numberOf(c); if (no) coin.pcgsNo = no;
    const nk = kinds()[id]; if (nk) coin.nkind = nk;
    const nd = designPicks()[id]; if (nd) coin.ndesign = nd;
    busy[id] = true; redraw(id);
    const tok = shopTok;
    try {
      const res = await fetch("/api/check", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ coin, fresh: !!fresh, demo: store.mode === "demo" }) });
      const body = await res.json().catch(() => null);
      if (res.status === 403) results[id] = { error: "You're signed out of the lab. Open the lab's sign-in page, then check again." };
      else if (!res.ok || !body || body.error) results[id] = { error: (body && body.error) || "The lab server couldn't be reached." };
      else results[id] = { ...body, sig, circ };
    } catch (e) { results[id] = { error: "The lab server couldn't be reached." }; }
    if (id === SHOP && tok !== shopTok) return; // the pop-up moved on to another coin
    busy[id] = false; redraw(id);
  }

  function use(id, role = "pcgs") {
    const c = getCoin(id), r = results[id] && results[id][role], src = SRC[role], word = src.name, grade = role === "pcgs" ? r && r.grade : r && r.band;
    if (!c || !r || r.status !== "ok" || !canUse(results[id], role) || hasProblems(c)) return;
    const go = () => {
      const before = JSON.parse(JSON.stringify(c));
      const beforeSettings = JSON.parse(JSON.stringify(settings().valueSources || []));
      if (!valueSources().some((s) => s.id === src.id)) saveSettings({ valueSources: [...valueSources(), src] }, true);
      const n = { ...c, value: String(r.value), valueFrom: "s:" + src.id };
      const rest = (Array.isArray(c.compare) ? c.compare : []).filter((x) => x.from !== n.valueFrom).map((x) => ({ ...x }));
      if (num(c.value) != null && c.valueFrom !== n.valueFrom && c.valueFrom !== "melt" && valueFromText(c.valueFrom)) rest.unshift({ from: c.valueFrom, value: String(num(c.value)) });
      if (rest.length) n.compare = rest.slice(0, 5); else delete n.compare;
      saveCoin(n); render();
      // Heir sim 12-14 (James OK): the pop-up says what the coin actually counts at, so it matches the coin page.
      const now = bestEach(getCoin(id)), floored = now != null && now > r.value + 0.005;
      toast(floored ? "Saved " + word + " " + moneyOpen(r.value) + " (" + (grade || "") + "). The coin counts at its melt, " + moneyOpen(now) + "." : "Value is now " + moneyOpen(r.value) + " (" + word + ", " + (grade || "") + ").", { label: "Undo", fn: () => { saveCoin(before); saveSettings({ valueSources: beforeSettings }, true); render(); toast("Undone."); } });
    };
    const old = num(c.value), v = r.value;
    const big = old != null && old > 0 && (old < 20 && v < 20 ? Math.abs(v - old) > 10 : v > old * 2 || v < old / 2);
    // Heir sim 12-14 (James OK): warn before saving a PCGS price below the coin's melt.
    const m = meltEach(c);
    if (m != null && v < m) return confirmSheet("Below melt", word + " " + moneyOpen(v) + " is below its melt (" + moneyOpen(m) + "). The coin will count at melt.", "Use anyway", go);
    if (big) confirmSheet("Big change", "Big change from " + moneyOpen(old) + ". Is " + moneyOpen(v) + " right?", "Yes, use it", go);
    else go();
  }

  Object.assign(actions, {
    labCheck: (el) => check(el.dataset.id, el.dataset.fresh === "1"),
    labUse: (el) => use(el.dataset.id, el.dataset.role || "pcgs"),
    labNoSave: (el) => {
      const inp = document.getElementById("labNo-" + el.dataset.id); if (!inp) return;
      const n = String(inp.value || "").trim().split(".")[0].replace(/\s/g, "");
      setNumber(el.dataset.id, n); check(el.dataset.id, false);
    },
    labNoShow: (el) => { showNo[el.dataset.id] = true; render(); },
    labDesignShow: (el) => { showDesigns[el.dataset.id] = true; redraw(el.dataset.id); },
    labDesignSave: (el) => {
      const id = el.dataset.id, pick = document.querySelector(`input[name="labDesign-${CSS.escape(id)}"]:checked`);
      const val = pick ? pick.value : "";
      const was = String(designPicks()[id] || "");
      setDesign(id, val); setKind(id, ""); showDesigns[id] = false; // a kind belongs to one design
      if (val !== was) check(id, false); else redraw(id);
    },
    labKindShow: (el) => { showKinds[el.dataset.id] = true; redraw(el.dataset.id); },
    labKindSave: (el) => {
      const id = el.dataset.id, pick = document.querySelector(`input[name="labKind-${CSS.escape(id)}"]:checked`);
      const val = pick ? pick.value : "";
      const was = String(kinds()[id] || "");
      setKind(id, val); showKinds[id] = false;
      if (val !== was) check(id, false); else redraw(id);
    },
    labNoClear: (el) => { setNumber(el.dataset.id, ""); showNo[el.dataset.id] = true; results[el.dataset.id] = { pcgs: { status: "skip", msg: "Type the right PCGS number.", edit: "pcgsNo" }, numista: null, checkedAt: Date.now() }; render(); },
  });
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
    if (store.mode === "snapshot" || !fake || !TYPE_BY_ID[fake.typeId] || num(fake.year) == null || fake.many || fake.unset) { shop = null; return ""; }
    setKind(SHOP, ""); setDesign(SHOP, ""); showKinds[SHOP] = false; showDesigns[SHOP] = false; delete results[SHOP]; // nothing carries over from the last coin
    shopTok++; busy[SHOP] = false;
    shop = { fake, coin: shopCoin(fake, "") };
    return `<div id="vcShop" class="lab-cv">${shopInner()}</div>`;
  };
  const shopGrades = () => GRADES.filter((g) => (shop.fake.pf ? isProofGrade(g) : !isProofGrade(g)));
  function shopInner() {
    const c = shop.coin, res = results[SHOP], grade = c.grade || "";
    const sel = `<label class="f"><span>Grade</span><select id="vcShopGrade"><option value=""${grade ? "" : " selected"}>Not sure (lowest grade)</option>${shopGrades().map((g) => `<option value="${esc(g)}"${g === grade ? " selected" : ""}>${esc(gradeWord(g))}</option>`).join("")}</select></label>`;
    const btn = (t, fresh) => `<button class="btn" data-act="labCheck" data-id="${SHOP}"${fresh ? ' data-fresh="1"' : ""}>${t}</button>`;
    let body;
    if (busy[SHOP]) body = `<span class="muted">Checking…</span>`;
    else if (res && res.sig && res.sig !== lookupSig(c)) { delete results[SHOP]; body = btn("Check value"); }
    else if (!res) body = btn("Check value");
    else if (res.error) body = `<div class="small">${esc(res.error)}</div>${btn("Check again")}`;
    else body = rowHtml(c, "numista", res.numista, res) + floorNote(c, res) + `<div class="small muted" style="margin-top:4px">Checked ${when(res.checkedAt)}. <button class="link-btn" data-act="labCheck" data-id="${SHOP}" data-fresh="1">Check again</button></div>`;
    return `<b>Check value</b><div class="small muted" style="margin:2px 0 6px">For a coin you don't own yet. Uses one lookup. Nothing is saved.</div>${sel}${body}`;
  }
  document.addEventListener("change", (e) => { if (e.target.id === "vcShopGrade" && shop) { shop.coin = shopCoin(shop.fake, e.target.value); shopRender(); } });
  function shopRender() { const el = document.getElementById("vcShop"); if (el && shop) el.innerHTML = shopInner(); }

  LAB.checkValue = { check, use, results };
  // Hint plan (James 12-13): a coin with any value shows no hint; one with none says so in a short line.
  const origNote = noBookNote;
  noBookNote = function (c) {
    const t = origNote(c);
    if (!t) return "";
    const hasList = !!(PRICE_BOOK && Object.keys(PRICE_BOOK.series || {}).length);
    return hasList && !/^Add a grade/.test(t) ? "Not in your price list." : "No published value yet.";
  };
  actions.labGoValues = () => {
    go("value");
    setTimeout(() => {
      const card = document.getElementById("ownValuesFile"), box = card && card.closest(".card");
      if (!box) return;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      box.classList.add("lab-flash"); setTimeout(() => box.classList.remove("lab-flash"), 2500);
    }, 150);
  };

  const css = document.createElement("style");
  css.textContent = `.lab-cv{margin:8px 0;padding:10px;border:2px solid #4b2f7a;border-radius:12px}
.lab-cv>.btn{width:100%;min-height:44px}
.lab-cv-row{display:flex;align-items:center;gap:8px;min-height:44px}.lab-cv-row>span:first-child{flex:1}
.lab-cv-row>span.muted:first-child{flex:0 0 76px;align-self:flex-start;padding-top:2px}.lab-cv-row>span.small{flex:1}
.lab-cv-row .btn.small{min-height:40px;padding:0 14px}.lab-cv a{color:#4b2f7a;font-weight:600}
.lab-cv-mine{margin-top:6px}.lab-kinds{margin:2px 0 8px;padding:8px;border-radius:10px;background:rgba(75,47,122,.08)}
.lab-kind{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:6px 0;overflow-wrap:anywhere}.lab-kind input{margin-top:3px;flex:0 0 auto;width:20px;height:20px}
.lab-kinds .btn{width:100%;min-height:44px;margin-top:4px}.lab-cv-no{margin:4px 0 8px}.lab-cv-no .btn{width:100%;min-height:44px;margin:4px 0}.lab-cv-mine .link-btn{min-height:44px}
.lab-ways{display:flex;flex-direction:column;align-items:flex-start;margin:0 0 6px}.lab-ways .link-btn{min-height:44px;text-align:left}
.lab-flash{outline:3px solid #9d7fd6;outline-offset:2px;transition:outline-color .3s}
@media (prefers-color-scheme: dark){.lab-cv{border-color:#9d7fd6}.lab-cv a{color:#c9b3f5}}`;
  document.head.appendChild(css);
})();
