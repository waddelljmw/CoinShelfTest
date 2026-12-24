// Step 9.4b: welcome card on an empty app, the optional guided first coin, and plain-words help (the small ⓘ).
// Nothing here is saved: the guide only points at the real screens, and never blocks typing.

/* ---------- plain-words help: one list, add new words here ---------- */
const WORDS = {
  melt: ["Melt value", "What the metal in a coin would be worth by weight if it were melted. It only applies to silver, gold and other metal coins."],
  spot: ["Spot price", "Today's market price for a metal: per ounce for gold, silver and platinum, per pound for copper. The app uses it to work out melt values."],
  redbook: ["Price list", "A list of coin values you load yourself. The app uses it for a coin unless you type in your own value."],
  rawslab: ["Grade, Raw and Slab", "Grade is how worn the coin is, Poor (worn flat) to MS (like new). Not sure? Leave it blank. Raw means a loose coin. A slab is a coin sealed in a grading company\u2019s plastic holder: pick the company and type the grade on the label."],
  keptin: ["Kept in", "Where the coin physically is: an album, a storage box, a display box, or loose in a flip."],
  seller: ["Seller Mode", "Extra tools for people who buy and sell coins: business stock, shows and sales reports. Leave it off if you only collect."],
  snapshot: ["Snapshot", "A view-only copy of your collection saved as one file. Friends can look at it but can't change anything."],
  keydate: ["Key date", "A date with a very low mintage: 10% or less of a typical year for that coin, and under 1.5 million struck. The app works it out from U.S. Mint and published mint records. It's the app's own rule, not anyone's official list."],
  vdbmark: ["VDB", "VDB coins have those three letters at the bottom of the back."],
  semikey: ["Semi-key", "A date collectors look for more than most, though not as scarce as the main key dates. It comes from a short list checked against public coin sources. It's not anyone's official list."],
  valuesrc: ["Value sources", "Your own names for where a value came from, like a price guide you own. The app ships none. Only a coin\u2019s main Value counts in your totals; compare values are for looking. A coin with no value uses the price list that fills blank coins, then melt, then face value. It never borrows a price from another list."],
  details: ["Details coin", "A coin with a problem (cleaned, damaged, repaired). It has no price list value because price lists are for undamaged coins."],
};
let shownWords = new Set();
const wordsReset = () => { shownWords = new Set(); }; // the ⓘ shows only where a word first appears on a page
function wi(k, always) { // always: show on every row (the Key date tag), not only the first one on a page
  if (!WORDS[k] || (!always && shownWords.has(k))) return "";
  shownWords.add(k);
  return `<button type="button" class="info-btn" data-act="word" data-w="${k}" aria-label="What is ${esc(WORDS[k][0])}?">ⓘ</button>`;
}

/* ---------- welcome card (Home, phone app, no coins yet) ---------- */
function welcomeCard() {
  return `<div class="card welcome"><b>${store.mode === "demo" ? "Demo walkthrough" : "Welcome to " + APP_NAME}</b>
    <div class="small muted" style="margin:4px 0 8px">${store.mode === "demo" ? "Start like a new user: add one made-up practice coin with tips on the real screens, then look around a full sample collection. Nothing is saved, and your real coins are not here." : "Keep track of every coin you own, what it's worth and where it's kept."}</div>
    ${store.mode === "demo" ? "" : `<div class="small muted" style="margin:0 0 8px">Values start at melt. For book prices, add your own from your books or other sources: type one on a coin when you add it, or load many in Menu ☰ › Coin Value › Load your own values file.</div>`}
    <b class="start-here">Start here</b>
    <div class="btn-row"><button class="btn primary block" data-act="startCollection">${store.mode === "demo" ? "Start like a new user" : "Start my collection"}</button>
    ${store.mode === "demo" ? `<button class="btn block" data-act="demoFull">See a full sample collection</button>` : `<button class="btn block" data-act="tryDemo">Try with sample coins</button><button class="btn block" data-act="openBackup">I have a backup file</button>`}</div>
    <div class="small muted" style="margin-top:8px">${legalLinks()}</div>
    <div class="small muted" style="margin-top:8px">Something confusing? Menu \u2630 \u203A Send feedback.</div></div>`;
}

/* ---------- guided first coin ---------- */
// Each tip sits next to the real field it is about (never on top of it). Tapping a choice moves on by itself;
// typed fields (year, price) wait for Next so the guide never jumps while you type.
let guide = null; // { step } while the guide is on
const SAVE_STEP = 6;
const GUIDE_STEPS = [
  { sel: [".what-btn[data-v=us]"], above: true, text: "First pick what you\u2019re adding. For a coin like a Morgan dollar or a wheat cent, tap US coin.", next: true, done: () => draft && draft._what },
  { sel: ["#typeSearch"], above: true, text: "This is the \u201CWhat do you have?\u201D box. Type the year and coin, like 1885 CC Morgan, and tap the match in the list. Year, coin type and mint fill in for you. Not sure? Tap Next.", next: true, done: () => draft && draft.typeId },
  { sel: ["select[data-f=mint]"], text: "Look under the date for a small letter (D, S, P). None? Pick No mint mark. Then tap Next.", next: true, done: () => draft && !!mintShown(draft) },
  { sel: ["[data-f=grade]"], text: "Tap here and pick the grade (how worn the coin is). Your best guess is fine.", next: true, done: () => draft && draft.grade },
  { sel: [".src-chips"], text: "Where did it come from? Tap Coin Shop or whichever fits. Not sure? Tap Next.", next: true, done: () => draft && draft._sourceKind },
  { sel: ["[data-f=paid]"], text: "Type what you paid. Don't know? Leave it and tap Next.", next: true },
  { sel: ["#coinForm button[type=submit]"], above: true, text: () => "Tap here to save your coin." + (guide && guide.note ? " " + guide.note : "") },
  { sel: [".miss-banner, .card"], text: "This is your coin. It is saved in My Coins (open it from the menu). \u201CMissing\u201D lists details still blank; tap Fill in whenever you have them." },
];
function guidePlace() { // put the bubble just above or below the highlighted field, so the field stays free to tap
  const b = document.getElementById("guideBubble"), t = document.querySelector(".guide-hl");
  if (!b || !guide) return;
  const vh = window.visualViewport ? visualViewport.height : window.innerHeight; // the phone keyboard shrinks this
  if (!t) { b.className = ""; b.style.top = "70px"; return; } // below the top bar, so the menu and ✕ stay free
  let r = t.getBoundingClientRect(); const h = b.offsetHeight;
  const room = r.top - h - 16 - 64; // space above the field for a tip that must sit above it
  if (GUIDE_STEPS[guide.step].above && room < 0 && !t.dataset.gpad) { t.dataset.gpad = "1"; t.style.marginTop = Math.ceil(-room) + "px"; r = t.getBoundingClientRect(); } // make room instead of covering the list below
  const want = !!GUIDE_STEPS[guide.step].above;
  let above = want;
  if (!above && r.bottom + h + 16 > vh - 70) above = true;
  if (above && !want && r.top - h - 16 < 64) above = false; // never over the top bar or the pop-up's ✕
  // a step that asked for "above" stays above: its list or button sits below and must stay uncovered
  b.className = above ? "g-above" : "g-below";
  b.style.top = Math.max(64, Math.min(vh - h - 4, above ? r.top - h - 12 : r.bottom + 12)) + "px";
}
function guidePrev() { // the nearest earlier step whose field is on screen now (-1 = none, so no Back button)
  if (!guide || guide.step > SAVE_STEP) return -1;
  for (let i = guide.step - 1; i >= guide.base; i--) if (document.querySelector(GUIDE_STEPS[i].sel.join(","))) return i;
  return -1;
}
function guideBubble() {
  let b = document.getElementById("guideBubble");
  document.querySelectorAll(".guide-hl").forEach((x) => { x.classList.remove("guide-hl"); if (x.dataset.gpad) { delete x.dataset.gpad; x.style.marginTop = ""; } });
  if (!guide) { if (b) b.remove(); return; }
  const s = GUIDE_STEPS[guide.step], last = guide.step === GUIDE_STEPS.length - 1;
  if (!b) { b = document.createElement("div"); b.id = "guideBubble"; b.setAttribute("role", "status"); document.body.appendChild(b); }
  b.innerHTML = `<div class="small muted">${store.mode === "demo" ? "Demo walkthrough: " : ""}Step ${guide.step + 1 - guide.base} of ${GUIDE_STEPS.length - guide.base}</div><div>${esc(typeof s.text === "function" ? s.text() : s.text)}</div>
    ${last && store.mode === "demo" ? `<div class="small" style="margin-top:6px">Next, look around a full made-up collection: albums, boxes, values and more.</div>` : ""}
    <div class="btn-row"><button class="btn" data-act="guideSkip">${last ? "Done" : guide.sure ? "Tap again to stop" : "Skip guide"}</button>${last && store.mode === "demo" ? `<button class="btn primary" data-act="demoFull">See the sample collection</button>` : ""}${guidePrev() >= 0 ? `<button class="btn" data-act="guideBack">Back</button>` : ""}${s.next ? `<button class="btn primary" data-act="guideNext">Next</button>` : ""}</div>`;
  let t = null;
  for (const q of s.sel) { t = document.querySelector(q); if (t) break; }
  if (t) {
    const d = t.closest("details"); if (d && !d.open) d.open = true; // a closed section opens so the field can be seen
    t.classList.add("guide-hl"); t.scrollIntoView({ block: "center" });
  }
  guidePlace();
}
function guideSync() { // follow the person: finished choices move on, saving moves to the coin page, leaving it ends the guide
  if (!guide) return;
  const onCoin = location.hash.startsWith("#coin-");
  // The guide is for a first coin: it ends if the form is closed before saving, or a bar, roll, set or other item is picked.
  if (!onCoin && ($("#sheet").hidden || (draft && (draft.item || (draft._what && draft._what !== "us"))))) { guide = null; guideBubble(); return; }
  if (onCoin && guide.step > SAVE_STEP && !$("#sheet").hidden) { guide = null; guideBubble(); return; } // the last tip goes away when the next coin's form opens
  if (onCoin && guide.step < SAVE_STEP + 1) guide.step = SAVE_STEP + 1;
  else if (!onCoin && guide.step > SAVE_STEP) guide = null;
  else if (!onCoin) { let s = GUIDE_STEPS[guide.step]; while (s && s.done && s.done() && guide.step < SAVE_STEP) s = GUIDE_STEPS[++guide.step]; }
  guideBubble();
}
let guideTimer = null;
const guideLater = () => { if (guide) { clearTimeout(guideTimer); guideTimer = setTimeout(guideSync, 60); } };
const guideWatch = new MutationObserver(guideLater);
["#view", "#sheet"].forEach((q) => { const e = document.querySelector(q); if (e) guideWatch.observe(e, { childList: true, subtree: true }); }); // not the bubble itself, or it would loop
document.addEventListener("change", guideLater);
window.addEventListener("hashchange", () => setTimeout(guideSync, 0));
window.addEventListener("resize", () => guidePlace());
document.addEventListener("scroll", () => guidePlace(), true); // the form scrolls inside the pop-up

Object.assign(actions, {
  openHelp: () => { // Step 52: Help in the menu opens Options with the Help section unfolded and in view
    closeMenu();
    saveSettings({ optOpen: { ...(settings().optOpen || {}), help: true } });
    go("options");
    setTimeout(() => { const h = document.querySelector('[data-act=optSec][data-v=help]'); if (h) h.scrollIntoView({ block: "start" }); }, 120);
  },
  word: (el) => { const w = WORDS[el.dataset.w]; if (w) openSheetOver(`<div class="sheet-head"><h2>${esc(w[0])}</h2><button class="x" data-act="wordBack" aria-label="Close">✕</button></div><p>${esc(w[1])}</p>`); },
  wordBack: () => { if (sheetLayers.length && sheetMarks) { sheetMarks--; sheetPopping = true; sheetPopCb = () => sheetLayerBack(); history.back(); } else closeSheet(); },
  startCollection: () => { if (store.mode === "demo") return actions.guideStart(); if (typeof iosFirstGate === "function" && iosFirstGate(() => actions.startCollection())) return; return openSheet(`<div class="sheet-head"><h2>Add your first coin</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <p><b>How much do you want to see?</b> You can change this later in Options.</p>${levelChips()}
    <p><b>Text size</b></p>${textSizeChips()}
    <p>Want a one-minute walk-through? Small tips appear over the real form. You can skip at any time.</p>
    <div class="btn-row"><button class="btn primary block" data-act="guideStart">Show me how (1 minute)</button><button class="btn block" data-act="guideNoThanks">Skip</button></div>`); },
  guideNoThanks: () => { closeSheet(); openCoinForm(null); },
  guideStart: () => { if (!$("#sheet").hidden) closeSheet(); openCoinForm(null); const us = document.querySelector(".what-btn[data-v=us]"); if (us) us.click(); /* the walk-through is for a US coin, so skip "What is it?" */ const chooser = !!document.querySelector(".what-btn"); guide = { step: chooser ? 0 : 1, base: chooser ? 0 : 1 }; guideBubble(); }, // the "What is it?" step only when that chooser shows
  guideBack: () => { const i = guidePrev(); if (i >= 0) { guide.step = i; guide.sure = false; guide.note = ""; guideBubble(); } },
  guideNext: () => {
    if (guide && guide.step === 1 && draft && !draft.typeId) { // typed something but didn't tap the list: one match is enough; several = ask them to tap one, never guess
      const q = $("#typeSearch"), val = q ? q.value.trim() : "";
      if (val) {
        showTypeList(val);
        const opts = document.querySelectorAll("#typeList [data-act=whatPick], #typeList [data-act=pickType]"), more = !!document.querySelector("#typeList [data-act=whatAll]");
        if (opts.length === 1 && !more) opts[0].click();
        else if (opts.length > 1 || more) { toast("A few coins match. Tap the one you mean in the list."); return; }
      }
    }
  // Next moves the screen along too (the form may already have moved the guide)
    if (guide && guide.step < GUIDE_STEPS.length - 1) { guide.step++; guide.sure = false; guide.note = ""; guideBubble(); } },
  guideSkip: () => { // leaving takes two taps (except on the last step), so a slip of the thumb doesn't end it
    if (guide && guide.step < GUIDE_STEPS.length - 1 && !guide.sure) { guide.sure = true; guideBubble(); clearTimeout(guide.sureTimer); const g = guide; g.sureTimer = setTimeout(() => { g.sure = false; if (guide === g) guideBubble(); }, 3000); return; }
    if (guide) clearTimeout(guide.sureTimer);
    // Step 52: a new user who skips before typing anything also gets the empty Add coin box closed
    const empty = guide && guide.step <= SAVE_STEP && !ownedCoins().length && draft && !["year", "typeId", "_typeQ", "grade", "paid", "_sourceKind", "source"].some((k) => draft[k]);
    guide = null; guideBubble();
    if (empty && !$("#sheet").hidden) closeSheet();
  },
});

// If saving is refused, say why inside the guide, so the reason can't hide behind the tip.
const toastBase = toast;
toast = function (msg, action) { toastBase(msg, action); if (guide && guide.step === SAVE_STEP && !action) { guide.note = "\u2192 " + msg; guideBubble(); } };
