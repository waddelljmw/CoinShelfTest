/* Step 8.1: Seller Mode. A switch in Options, a Personal/Business tag on every item, a Business total kept apart
   from your collection, and a business profile. Saved in settings.seller = { on, profile: { name, ein, address, permit } }.
   A coin is Business when it has biz: true; a missing biz means Personal, so old coins need no change. */

const sellerOn = () => !!(settings().seller && settings().seller.on);
const sellerProfile = () => ({ name: "", ein: "", address: "", permit: "", ...((settings().seller || {}).profile || {}) });
const isBiz = (c) => !!c.biz;
// Shows (the page, the menu item, "Bought at this show") are on with Seller Mode, or with the one Options switch for people who only visit shows.
const showsOn = () => sellerOn() || !!settings().attendeeShows;
const bizCoins = () => ownedCoins().filter(isBiz);
const saveSeller = (patch, quiet) => saveSettings({ seller: { ...(settings().seller || {}), ...patch } }, quiet);

// Add coin: the Personal / Business choice (only with Seller Mode on; inherited coins stay Personal).
function bizField(d) {
  if (!sellerOn() || isInherited(d)) return "";
  return `<label class="f"><span>Personal or Business</span><select data-f="biz"><option value="" ${d.biz ? "" : "selected"}>Personal (my collection)</option><option value="1" ${d.biz ? "selected" : ""}>Business stock</option></select></label>
    <div class="hint">Business stock is counted apart from your collection. To list it, tap For sale on its page.</div>`;
}
// Called by saveDraft: Business is saved as true, Personal as nothing at all.
function bizNormalize(c) {
  if (c.biz && !isInherited(c)) c.biz = true; else delete c.biz;
}

// Home: a small Business plaque (stock value, cost, count). Shown only with Seller Mode on.
function bizPlaqueHtml() {
  if (!sellerOn()) return "";
  const b = bizCoins();
  const value = sum(b, (c) => (bestEach(c) || 0) * qtyOf(c));
  const costs = b.filter((c) => costOf(c) != null);
  return `<div class="card biz-plaque"><div class="rowline"><b>Business stock</b><span class="muted small">${(() => { const nb = sum(b.filter((c) => itemOf(c) === "bullion"), qtyOf), nc = sum(b, qtyOf) - nb; return nb ? nc + " coin" + (nc === 1 ? "" : "s") + " + " + nb + " in My Stacks" : nc + " item" + (nc === 1 ? "" : "s"); })()}</span></div>
    <div class="stats"><div class="stat"><div class="k">Value</div><div class="v">${money(value, "$0.00")}</div></div>
    <div class="stat"><div class="k">Cost</div><div class="v">${money(sum(costs, costOf), "$0.00")}</div></div></div>
    ${b.length ? `<button class="link-btn" data-act="bizList">See Business stock</button>` : `<div class="small muted">Nothing yet. Choose Business when you add an item, or move one from its page.</div>`}</div>`;
}

// Options → Seller Mode.
function sellerOptionsHtml() {
  const on = sellerOn(), p = sellerProfile(), hidden = bizCoins().length;
  const inp = (k, label, ph) => `<label class="f"><span>${label}</span><input type="text" data-seller="${k}" value="${esc(p[k])}" placeholder="${esc(ph || "")}" maxlength="${k === "address" ? 160 : 60}"></label>`;
  return `<h2>Seller Mode</h2><div class="card">
    <label class="switch" for="sellerModeSw"><span>Seller Mode<div class="small muted">Business stock, dealer cases, shows and reports. Turn it off and they hide; nothing is deleted. ${typeof wi === "function" ? wi("seller") : ""}</div></span><input type="checkbox" id="sellerModeSw" data-act="sellerMode" ${on ? "checked" : ""}></label>
    ${on ? "" : `<label class="switch" style="margin-top:10px"><span>Shows only<div class="small muted">Keep a list of the coin shows you visit: entry fee, gas, hotel, and the coins you bought there. Off by default.</div></span><input type="checkbox" data-act="attendeeShows" ${settings().attendeeShows ? "checked" : ""}></label>`}
    ${hidden ? `<div class="hint">${hidden} item${hidden === 1 ? "" : "s"} tagged Business ${hidden === 1 ? "is" : "are"} kept and stay out of your collection totals.</div>` : ""}
    ${on ? `<details class="more" open><summary>Business profile</summary>
      <div class="hint">Stays on this phone and goes into your backup. Used on reports later.</div>
      ${inp("name", "Business name")}${inp("ein", "EIN or tax ID")}${inp("address", "Address")}${inp("permit", "State sales-tax permit number")}</details>` : ""}</div>`;
}
document.addEventListener("input", (e) => {
  const k = e.target.dataset && e.target.dataset.seller;
  if (!k) return;
  saveSeller({ profile: { ...sellerProfile(), [k]: e.target.value } }, true);
});

// Moving one item between Personal and Business. A personal coin keeps what you paid as its cost.
function bizMoveOne(id, toBiz) {
  const c = getCoin(id);
  if (!c) return;
  if (toBiz && isInherited(c)) { toast("Inherited coins can't be moved to Business."); return; }
  const before = JSON.parse(JSON.stringify(c)), after = JSON.parse(JSON.stringify(c));
  if (toBiz) after.biz = true; else delete after.biz;
  put("c_" + id, after);
  toast(toBiz ? "Moved to Business." : "Moved back to Personal.", { label: "Undo", fn: () => { put("c_" + id, before); toast("Undone."); } });
}
// The Move to Business button on a coin's page.
function bizButton(c) {
  if (!sellerOn() || (c.status !== "owned" && c.status !== "sold")) return ""; // gone coins aren't sales
  if (isInherited(c)) return "";
  return isBiz(c)
    ? `<button class="btn" data-act="bizMove" data-id="${esc(c.id)}" data-v="0">Move back to Personal</button>`
    : `<button class="btn" data-act="bizMove" data-id="${esc(c.id)}" data-v="1">Move to Business</button>`;
}

/* Step 52b: sold coins switch sides too. An order can move together, and earlier refunds move only if ticked. */
const sideName = (toBiz) => (toBiz ? "Business" : "Personal");
// The other coins of the picked coins' orders that aren't picked and still sit on the other side.
function orderMates(coins, toBiz) {
  const have = new Set(coins.map((c) => c.id)), out = [];
  coins.forEach((c) => orderCoins(c.sold && c.sold.orderId).forEach((m) => {
    if (!have.has(m.id) && isBiz(m) !== toBiz && !isInherited(m)) { have.add(m.id); out.push(m); }
  }));
  return out;
}
// Changes one coin copy; returns why it was left alone, or "". An older refund with no side of its own is first
// tagged with the coin's current side, so it doesn't follow the coin unless the tick says so.
function sideApply(c, toBiz, withRefunds) {
  if (c.status !== "sold") return "not sold";
  if (isInherited(c)) return "inherited coins can't be Business";
  const was = isBiz(c), refunds = (c.refunds || []).map((x) => ({ ...x, biz: x.biz != null ? !!x.biz : was }));
  const moveRefunds = withRefunds && refunds.some((x) => x.biz !== toBiz);
  if (was === toBiz && !moveRefunds) return "already " + sideName(toBiz);
  if (refunds.length) c.refunds = moveRefunds ? refunds.map((x) => ({ ...x, biz: toBiz })) : refunds;
  if (toBiz) c.biz = true; else delete c.biz;
  return "";
}
function sideGo(coins, toBiz, withRefunds) {
  const n = coins.filter((c) => !isInherited(c) && isBiz(c) !== toBiz).length;
  bulkApply("Moved to " + sideName(toBiz), (c) => sideApply(c, toBiz, withRefunds), coins,
    n ? "Moved " + (n === 1 ? "" : n + " coins ") + (toBiz ? "to Business." : "back to Personal.") : "");
}
// Asks only when there is something to decide: the rest of an order, or an earlier refund.
let sideAsk = null; // { ids, mates, toBiz }
function sideOpen(coins, toBiz, fromPage) {
  const mates = orderMates(coins, toBiz);
  const hasRefund = [...coins, ...mates].some((c) => !isInherited(c) && (c.refunds || []).length);
  if (!mates.length && !hasRefund) return sideGo(coins, toBiz, false);
  sideAsk = { ids: coins.map((c) => c.id), mates: mates.map((c) => c.id), toBiz };
  const btn = (all, label, primary) => `<button class="btn ${primary ? "primary" : ""} block" data-act="sideGo" data-all="${all ? 1 : ""}" style="margin-top:8px">${label}</button>`;
  const total = coins.length + mates.length;
  openSheet(`<div class="sheet-head"><h2>Move to ${sideName(toBiz)}</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    ${mates.length ? `<p class="small">${fromPage ? "This coin was sold in an order." : "Some of these coins were sold in an order with others you didn't tick."}</p>` : ""}
    ${hasRefund ? `<label class="chk"><input type="checkbox" id="sideRefunds"> Also move earlier refunds</label><div class="hint">Left unticked, a refund stays where it was filed.</div>` : ""}
    ${mates.length ? btn(true, fromPage ? `All ${total} in this order` : `Include the whole order (${total} coins)`, true) + btn(false, fromPage ? "Just this coin" : `Only the ${coins.length} I ticked`) : btn(false, "Move to " + sideName(toBiz), true)}
    <button class="btn block" data-act="closeSheet" style="margin-top:8px">Cancel</button>`);
}

Object.assign(actions, {
  sideGo: (el) => {
    if (!sideAsk) return;
    const ids = el.dataset.all ? [...sideAsk.ids, ...sideAsk.mates] : sideAsk.ids;
    const tick = !!($("#sideRefunds") || {}).checked, toBiz = sideAsk.toBiz;
    sideAsk = null;
    sideGo(ids.map(getCoin).filter(Boolean), toBiz, tick);
  },
  sellerMode: (el) => { saveSeller({ on: !!el.checked }); render(); },
  attendeeShows: (el) => { saveSettings({ attendeeShows: !!el.checked }); render(); },
  bizList: () => { listState.status = "owned"; listState.family = null; listState.f = { biz: "business" }; listState.q = ""; go("coins"); },
  bizMove: (el) => {
    const c = getCoin(el.dataset.id), toBiz = el.dataset.v === "1";
    if (c && c.status === "sold" && !(toBiz && isInherited(c))) return sideOpen([c], toBiz, true);
    bizMoveOne(el.dataset.id, toBiz);
  },
  // Select many: Move to Business
  bizBulk: () => {
    if (listState.status === "sold" && currentRoute().view === "coins") return sideOpen(pickedCoins(), true);
    bulkApply("Moved to Business", (c) => {
      if (c.status !== "owned") return "not in your collection";
      if (isInherited(c)) return "inherited coins can't be Business";
      if (isBiz(c)) return "already Business";
      c.biz = true; return "";
    });
  },
  selAsk: () => { // Business coins that are for sale with no price: the suggested price (never below cost + your minimum markup)
    bulkApply("Set asking price", (c) => {
      if (!isBiz(c)) return "not Business";
      if (c.status !== "owned" || stageOf(c) !== "forsale") return "not for sale";
      if (num(c.ask) != null) return "already has a price";
      const v = askPick(c, "top");
      if (v == null) return "nothing to suggest a price from";
      c.ask = String(v); return "";
    });
  },
  bizBulkBack: () => {
    if (listState.status === "sold" && currentRoute().view === "coins") return sideOpen(pickedCoins(), false);
    bulkApply("Moved to Personal", (c) => {
      if (c.status !== "owned") return "not in your collection";
      if (!isBiz(c)) return "already Personal";
      delete c.biz; return "";
    });
  },
});
if (typeof SNAPSHOT_BLOCK !== "undefined") ["sellerMode", "attendeeShows", "bizMove", "bizBulk", "bizBulkBack", "sideGo"].forEach((a) => SNAPSHOT_BLOCK.add(a));
