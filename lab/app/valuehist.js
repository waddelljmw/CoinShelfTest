/* Values lab: value dates, value history and the yearly reminder (VL plan "Changes to saved data", James OK 12-13).
   New optional coin fields, nothing converted: valueAt (ms), valueGrade (grade the value was for),
   valueLog [{grade, from, value, at}] (newest last, at most 50). Old coins simply have none ("Date unknown").
   Every value change goes through saveCoin, so stamping happens in one place. Undo puts the coin back exactly
   (its own older valueLog), so an Undo never adds a line. Lab only: the real app never loads this file. */
(function () {
  const YEAR = 365 * 86400000;
  const START_KEY = "lab.start"; // the reminder clock for values set before the lab (plan: counts from ship day)
  if (!localStorage.getItem(START_KEY)) localStorage.setItem(START_KEY, String(Date.now()));
  const labStart = () => Number(localStorage.getItem(START_KEY)) || Date.now();
  const same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
  const valKey = (c) => (c ? String(num(c.value) ?? "") + "|" + (c.valueFrom || "") : "");
  // The phone's own calendar day (review 12-13: the UTC date showed tomorrow for an evening save in the U.S.).
  const day = (ms) => { const d = new Date(ms); return dayText(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, true); };
  const srcName = (from) => valueFromText(from) || "Mine";

  const origSave = saveCoin;
  saveCoin = function (c) {
    const prev = getCoin(c.id);
    if (c && c.status !== "deleted" && num(c.value) != null && valKey(c) !== valKey(prev) && same(c.valueLog, prev && prev.valueLog)) {
      const at = Date.now();
      c = { ...c, valueAt: at, valueGrade: c.grade || "",
        valueLog: [...(Array.isArray(c.valueLog) ? c.valueLog : []), { grade: c.grade || "", from: c.valueFrom || "", value: String(num(c.value)), at }].slice(-50) };
    }
    return origSave(c);
  };

  const isOwnValue = (c) => valueSource(c) === "entered"; // melt and face follow the metal price: no date, no reminder
  function histHtml(c) {
    if (store.mode === "snapshot" || c.status === "deleted" || itemOf(c) !== "coin") return "";
    let out = "";
    if (isOwnValue(c)) {
      const at = num(c.valueAt);
      out += `<div class="small muted lab-vh">${at ? "Value set " + day(at) : "Date unknown"}</div>`;
      const since = at || labStart();
      if (c.status === "owned" && Date.now() - since > YEAR) {
        out += `<div class="lab-remind"><span>Updated over a year ago. Still good?</span> <button class="btn small" data-act="labStillGood" data-id="${esc(c.id)}">OK</button> <button class="btn small" data-act="labCheck" data-id="${esc(c.id)}" data-fresh="1">Check now</button></div>`;
      }
      if (c.valueGrade && c.grade && c.valueGrade !== c.grade) {
        out += `<div class="lab-remind"><span>Grade changed from ${esc(c.valueGrade)}. Check the value.</span> <button class="btn small" data-act="labKeepValue" data-id="${esc(c.id)}">Keep my value</button> <button class="btn small" data-act="labCheck" data-id="${esc(c.id)}" data-fresh="1">Check now</button></div>`;
      }
    }
    const log = Array.isArray(c.valueLog) ? c.valueLog : [];
    if (log.length) {
      const rows = log.map((x, i) => [x, i]).reverse().map(([x, i]) => `<div class="lab-vh-row"><span>${esc(x.grade || "No grade")} · ${esc(srcName(x.from))}</span><span class="num">${moneyOpen(num(x.value))}</span><span class="small muted">${esc(day(x.at))}</span>
        <span><button class="link-btn" data-act="labLogEdit" data-id="${esc(c.id)}" data-i="${i}">Edit</button> <button class="link-btn" data-act="labLogDel" data-id="${esc(c.id)}" data-i="${i}">Delete</button></span></div>`).join("");
      out += `<details class="lab-vh-fold"><summary>Value history (${log.length})</summary>${rows}</details>`;
    }
    return out;
  }
  const before = compareLinesHtml;
  compareLinesHtml = function (c, row) { return histHtml(c) + before(c, row); };

  const keepLog = (c, log) => { const n = { ...c, valueLog: log }; if (!log.length) delete n.valueLog; return n; };
  Object.assign(actions, {
    labStillGood: (el) => {
      const c = getCoin(el.dataset.id); if (!c) return;
      const old = JSON.parse(JSON.stringify(c));
      origSave({ ...c, valueAt: Date.now(), valueGrade: c.valueGrade || c.grade || "" }); render();
      toast("Thanks. Asking again in a year.", { label: "Undo", fn: () => { origSave(old); render(); toast("Undone."); } });
    },
    // Review 12-13: the grade card had no way out when the value is still right (plan: "Keep my value").
    labKeepValue: (el) => {
      const c = getCoin(el.dataset.id); if (!c) return;
      const old = JSON.parse(JSON.stringify(c));
      origSave({ ...c, valueGrade: c.grade || "" }); render();
      toast("Kept your value for " + (c.grade || "this grade") + ".", { label: "Undo", fn: () => { origSave(old); render(); toast("Undone."); } });
    },
    labLogDel: (el) => {
      const c = getCoin(el.dataset.id); if (!c || !Array.isArray(c.valueLog)) return;
      const old = JSON.parse(JSON.stringify(c)), i = +el.dataset.i;
      origSave(keepLog(c, c.valueLog.filter((_, k) => k !== i))); render();
      toast("History line deleted. The coin's value didn't change.", { label: "Undo", fn: () => { origSave(old); render(); toast("Undone."); } });
    },
    labLogEdit: (el) => {
      const c = getCoin(el.dataset.id), i = +el.dataset.i, x = c && c.valueLog && c.valueLog[i]; if (!x) return;
      openSheet(`<div class="sheet-head"><h2>Fix a history line</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
        <p class="small muted">${esc(x.grade || "No grade")} · ${esc(srcName(x.from))} · ${esc(day(x.at))}. ${i === c.valueLog.length - 1 && x.from === (c.valueFrom || "") && num(x.value) === num(c.value) ? "This is the coin's current value, so it changes too." : "This fixes the record only; the coin's value stays as it is."}</p>
        <label class="f"><span>Value</span><input type="number" inputmode="decimal" step="0.01" min="0" id="labLogVal" value="${esc(x.value)}"></label>
        <div class="btn-row"><button class="btn primary" data-act="labLogSave" data-id="${esc(c.id)}" data-i="${i}">Save</button><button class="btn" data-act="closeSheet">Cancel</button></div>`);
    },
    labLogSave: (el) => {
      const c = getCoin(el.dataset.id), i = +el.dataset.i, v = num(($("#labLogVal") || {}).value);
      if (!c || !c.valueLog || !c.valueLog[i] || v == null || v < 0) return;
      const old = JSON.parse(JSON.stringify(c));
      // Sim review 12-13: the newest line IS the coin's current value, so fixing it fixes the value too (no new line).
      const x = c.valueLog[i], current = i === c.valueLog.length - 1 && x.from === (c.valueFrom || "") && num(x.value) === num(c.value);
      const n = keepLog(c, c.valueLog.map((y, k) => (k === i ? { ...y, value: String(v) } : y)));
      if (current) n.value = String(v);
      origSave(n); closeSheet(); render();
      toast(current ? "Value and history line fixed." : "History line fixed.", { label: "Undo", fn: () => { origSave(old); render(); toast("Undone."); } });
    },
  });

  const css = document.createElement("style");
  css.textContent = `.lab-vh{margin:-4px 0 6px;text-align:right}
.lab-remind{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0;padding:8px;border-radius:10px;background:rgba(75,47,122,.1)}.lab-remind span{flex:1 1 60%}.lab-remind .btn{min-height:40px}
.lab-vh-fold{margin:6px 0}.lab-vh-fold summary{min-height:44px;display:flex;align-items:center;cursor:pointer}
.lab-vh-row{display:grid;grid-template-columns:1fr auto;gap:2px 8px;padding:6px 0;border-top:1px solid rgba(128,128,128,.25)}.lab-vh-row .link-btn{min-height:40px}`;
  document.head.appendChild(css);
})();
