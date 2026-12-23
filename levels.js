// Step 9.4c: Simple mode. Three levels decide only what is SHOWN. No saved coin or setting is ever changed or removed.
// No saved level means "everything" (today's app), so an existing collection looks exactly as before.
const LEVELS = [
  ["simple", "Simple", "Add coins, bars and rounds with fewer boxes to fill. Every page is still in the Menu."],
  ["collector", "Collector", "Simple, plus the full Add coin form and Value over time."],
  ["everything", "Everything", "The whole app, including selling and Seller Mode."],
];
const levelKey = () => { const k = settings().level; return LEVELS.some((l) => l[0] === k) ? k : "everything"; };
const levelAtLeast = (k) => LEVELS.findIndex((l) => l[0] === levelKey()) >= LEVELS.findIndex((l) => l[0] === k);
// Add coin: for a NEW coin, Simple leaves out these sections (type, year/mint, grade, cost, notes stay). Editing a saved coin shows all.
const SIMPLE_HIDDEN_SECTIONS = ["status", "holder", "errors"];
const levelHidesSection = (key) => levelKey() === "simple" && draft && draft._isNew && SIMPLE_HIDDEN_SECTIONS.includes(key);
function levelChips() {
  return `<div class="chips">${LEVELS.map(([k, n]) => `<button class="chip ${levelKey() === k ? "on" : ""}" data-act="setLevel" data-v="${k}" aria-pressed="${levelKey() === k}">${n}</button>`).join("")}</div>
    <div class="hint">${LEVELS.map(([k, n, line]) => `<div style="${levelKey() === k ? "font-weight:600" : ""}"><b>${esc(n)}:</b> ${esc(line)}</div>`).join("")}<div style="margin-top:4px">Switching only hides or shows screens. Nothing you saved changes or is lost.</div></div>`;
}
function levelOptionsHtml() {
  const now = (LEVELS.find((l) => l[0] === levelKey()) || [0, ""])[1];
  return `<h2 data-key="how-much-to-show">How much to show <span class="muted small">· ${esc(now)}</span></h2><div class="card">${levelChips()}</div>`; // a folded section like the rest (closed by default); viewOptions keeps it at the top
}
function syncLevelMenu() { // runs on every page draw (called from syncShowsMenu)
  const c = levelAtLeast("collector");
  ["albums", "boxes", "wants"].forEach((g) => { const b = document.querySelector(`#menu [data-go=${g}]`); if (b) b.hidden = false; }); // S2a (owner's note): Simple keeps every page in the Menu, so people can find them
  const rep = document.querySelector("#menu [data-act=openReport]"); if (rep) rep.hidden = false; // 12-18 (James): the Insurance Report is in the Menu at every level (Simple included)
  const st = $("#menuStacks"); if (st) st.hidden = !hasStackItem();
  if (!levelAtLeast("everything")) ["#menuShows", "#menuReports", "#menuBiz"].forEach((s) => { const e = $(s); if (e) e.hidden = true; });
}
Object.assign(actions, {
  setLevel: (el) => {
    saveSettings({ level: el.dataset.v });
    const name = (LEVELS.find((l) => l[0] === el.dataset.v) || [0, el.dataset.v])[1];
    if (!$("#sheet").hidden && $("#sheet [data-act=guideStart]")) { $$("#sheet .chips").filter((c) => c.querySelector("[data-act=setLevel]")).forEach((c) => { const h = c.nextElementSibling; if (h && h.classList.contains("hint")) h.remove(); c.outerHTML = levelChips(); }); /* S2a W1: only the level chips (and their hint), never the Text size chips */ syncShowsMenu(); toast("Switched to " + name); return; } // welcome sheet: stay open
    render(); syncShowsMenu(); // menu updates right away
    toast("Switched to " + name);
  },
});
if (typeof SNAPSHOT_BLOCK !== "undefined") SNAPSHOT_BLOCK.add("setLevel");
