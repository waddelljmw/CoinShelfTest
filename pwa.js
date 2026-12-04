// Installing the app on the phone and keeping it up to date (only when it runs on its own website).
"use strict";

let swReg = null;
// Wait for any version that is still downloading, then give back the newest one that is ready.
async function newestWaiting(fallback) {
  if (swReg) {
    try { await swReg.update(); } catch (e) { /* offline: use what we have */ }
    const inst = swReg.installing;
    if (inst && inst.state !== "installed") await new Promise((res) => { const f = () => { if (inst.state === "installed" || inst.state === "redundant") { inst.removeEventListener("statechange", f); res(); } }; inst.addEventListener("statechange", f); setTimeout(res, 8000); });
    if (swReg.waiting) return swReg.waiting;
  }
  return fallback;
}
function showUpdateBar(worker) {
  if (document.getElementById("updateBar")) return;
  const last = settings().lastBackup;
  const days = last ? Math.floor((Date.now() - new Date(last + "T12:00:00").getTime()) / 86400000) : Infinity;
  const bar = document.createElement("div");
  bar.id = "updateBar";
  bar.className = "update-bar";
  bar.innerHTML = `<span>A new version of ${APP_NAME} is ready.${allCoins().length && days > 7 ? ` <button class="link-btn" data-act="openBackup">Save a backup first</button>` : ""}</span>
    <button class="btn primary" id="updateNow">Update now</button>`;
  document.body.appendChild(bar);
  bar.querySelector("#updateNow").addEventListener("click", () => {
    // Don't throw away a coin (or anything else) you're in the middle of typing.
    if (draft || !$("#sheet").hidden) { toast("Finish or close what you're working on first, then tap Update now."); return; }
    bar.querySelector("#updateNow").disabled = true;
    newestWaiting(worker).then((w) => w.postMessage("update-now"));
  });
}

/* ---------- 52e: easy install (Android button, iPhone pictures). Nothing here touches coin data. ---------- */
let installPrompt = null; // Android Chrome hands us this when the app can be installed
const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isInstalled = () => navigator.standalone === true || !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
const installable = () => !window.claude && !window.COIN_SNAPSHOT && store.mode === "local" && !isInstalled() && !!(installPrompt || isIphone() || /Android/.test(navigator.userAgent));
const syncInstallMenu = () => { const b = document.getElementById("menuInstall"); if (b) b.hidden = !installable(); };
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; syncInstallMenu(); });
window.addEventListener("appinstalled", () => { installPrompt = null; hideInstallTip(); const b = document.getElementById("menuInstall"); if (b) b.hidden = true; });
document.getElementById("menuBtn").addEventListener("click", syncInstallMenu);
// The buttons as they LOOK (phones move them around).
const SHARE_ICON = '<svg class="inst-ic" viewBox="0 0 32 32" role="img" aria-label="Share button: a square with an arrow pointing up"><path d="M11 12H8v16h16V12h-3M16 20V4M11 9l5-5 5 5"/></svg>';
const ADD_ICON = '<svg class="inst-ic" viewBox="0 0 32 32" role="img" aria-label="A square with a plus"><rect x="5" y="5" width="22" height="22" rx="5"/><path d="M16 10v12M10 16h12"/></svg>';
function installSheetHtml() {
  const how = isIphone()
    ? `<ol class="inst-steps"><li>${SHARE_ICON}<span>Open this page in Safari and tap <b>Share</b>. It is usually at the bottom, sometimes at the top.</span></li>
       <li>${ADD_ICON}<span>Tap <b>Add to Home Screen</b>. You may have to scroll down to see it.</span></li>
       <li><b class="inst-word">Add</b><span>Tap <b>Add</b>.</span></li></ol>`
    : installPrompt
      ? `<button class="btn primary block" data-act="installNow">Install app</button>`
      : `<p>In Chrome, tap the <b>⋮</b> menu, then <b>Install app</b> or <b>Add to Home screen</b>.</p>`;
  return `<div class="sheet-head"><h2>Keep the app on your phone</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    ${how}<p class="small muted">Then open the app from its icon, so your coins stay safe.</p>
    <button class="link-btn" data-act="installTrouble">Trouble installing?</button>`;
}
function hideInstallTip() { const t = document.getElementById("installTip"); if (t) t.remove(); }
// Once, right after the first coin is saved. It waits for the "Coin added" note, any pop-up and the walkthrough to be gone.
let installTipWait = 4500;
function maybeInstallTip() {
  let seen = false; try { seen = !!localStorage.getItem("installTipSeen"); } catch (e) { /* private window */ }
  if (seen || !installable() || allCoins().filter((c) => c.status !== "deleted").length !== 1) return;
  try { localStorage.setItem("installTipSeen", "1"); } catch (e) { /* shows again next time */ }
  const when = () => { if (!$("#sheet").hidden || (typeof guide !== "undefined" && guide)) setTimeout(when, 1000); else showInstallTip(); };
  setTimeout(when, installTipWait);
}
function showInstallTip() {
  if (document.getElementById("installTip") || !installable()) return;
  const bar = document.createElement("div");
  bar.id = "installTip";
  bar.className = "update-bar install-tip";
  bar.innerHTML = `<span>Keep the app on your phone.</span><button class="btn" data-act="installLater">Not now</button><button class="btn primary" data-act="openInstall">Show me</button>`;
  document.body.appendChild(bar);
}
Object.assign(actions, {
  openInstall: () => { closeMenu(); hideInstallTip(); openSheet(installSheetHtml()); },
  installLater: () => hideInstallTip(),
  installNow: () => { const p = installPrompt; if (!p) return; installPrompt = null; closeSheet(); p.prompt(); }, // each prompt works once
  installTrouble: () => openMail(feedbackLink("Problem")),
});

function initPwa() {
  if (!("serviceWorker" in navigator) || window.claude || window.COIN_SNAPSHOT) return;
  if (!/^https:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller;
  // When the new version takes over, reload once so the page uses it.
  // Another window that's in the middle of something waits until it's closed.
  const reloadWhenFree = () => {
    if (reloading) return;
    if (draft || !$("#sheet").hidden) { setTimeout(reloadWhenFree, 2000); return; }
    reloading = true;
    location.reload();
  };
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController) reloadWhenFree(); });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
    swReg = reg;
    const watch = (w) => w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) showUpdateBar(w); });
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBar(reg.waiting);
    watch(reg.installing);
    reg.addEventListener("updatefound", () => watch(reg.installing));
    // Check for a new version when the app is opened again.
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  }).catch(() => { /* works fine without; just no offline copy */ });
}
initPwa();
