/* Values lab, build 3 part (lab site only, loaded after the app by functions/_middleware.js):
   - My Coins rows: the value's source in small text under the value (approved 12-11); melt values already say "melt".
   - Options › Values lab: how many lookups are left today (PCGS) and this month (Numista). */
(function () {
  const srcWord = (c) => {
    if (c.status === "sold") return "";
    const s = valueSource(c);
    if (s === "entered") return valueFromText(c.valueFrom) || "Mine";
    return s === "melt" ? "" : s === "face" ? "Face" : s === "book" ? bookName() : "";
  };
  const origRow = coinRow;
  coinRow = function (c, opts) {
    const html = origRow(c, opts), w = srcWord(c);
    if (!w) return html;
    const tag = `<div class="melt lab-src">${esc(w)}</div>`;
    return html.includes('<div class="melt">melt ') ? html.replace('<div class="melt">melt ', tag + '<div class="melt">melt ') : html.replace(/<\/span>\s*<\/button>\s*$/, tag + "</span>\n  </button>");
  };

  let counts = null, at = 0;
  async function loadCounts() {
    try { const r = await fetch("/api/counts", { credentials: "same-origin" }); const b = await r.json(); if (r.ok) { counts = b.counts; at = Date.now(); render(); } } catch (e) {}
  }
  const origOpts = optionsHtml;
  optionsHtml = function () {
    if (!counts || Date.now() - at > 60000) loadCounts();
    const line = (k, word, per) => { const x = counts && counts[k]; return x ? `<div class="rowline"><span class="muted">${word}</span><span>${Math.max(0, x.limit - x.used)} of ${x.limit} left ${per}</span></div>` : ""; };
    return origOpts() + `<h2 data-key="values-lab">Values lab</h2><div class="card">${counts ? line("pcgs", "PCGS lookups", "today") + line("numista", "Numista lookups", "this month") : `<span class="muted">Loading the lookup counts…</span>`}
      <div class="small muted" style="margin-top:6px">One Check value uses at most one PCGS lookup and usually two or three Numista lookups (one more for each kind when Numista splits a date). Nothing is looked up unless you tap.</div></div>`;
  };
})();
