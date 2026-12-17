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
// Why a check for a new version can fail, in plain words. A 401 means this browser has lost the tester code (the Cloudflare site asks for it),
// so it keeps showing its saved older copy and never hears about new versions.
const UPDATE_WORDS = {
  signin: "Couldn't check for a new version: this phone needs the tester code again.",
  server: "Couldn't check for a new version: the app's server didn't answer properly. Try again later.",
  offline: "You're offline. Try again when connected.",
};
async function updateProblem() {
  try {
    const r = await fetch("sw.js", { cache: "no-store", credentials: "same-origin" });
    return r.status === 401 ? "signin" : r.ok ? "" : "server";
  } catch (e) { return "offline"; }
}
let updateProblemShown = false;
// manual: from the Check for updates button (always answers). Automatic (on open): says nothing unless the tester code is missing, and only once.
async function checkForUpdate(manual) {
  if (!swReg || !navigator.serviceWorker.controller) { if (manual) toast("This copy of the app has no updates to check."); return; }
  const prob = await updateProblem();
  if (prob) {
    if (manual || (prob === "signin" && !updateProblemShown)) { updateProblemShown = true; toast(UPDATE_WORDS[prob], prob === "signin" ? { label: "Sign in", fn: () => { location.href = "/tester-signin"; }, ms: 12000 } : undefined); }
    return;
  }
  const w = await newestWaiting(null);
  if (w) showUpdateBar(w); else if (manual) toast("You're up to date.");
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
// R13-8: on an iPhone that hasn't added the app to its Home Screen, say so BEFORE the first coin. Skipping is a deliberate second choice.
let iosSkipped = false;
function iosFirstSkipped() { try { return iosSkipped || localStorage.getItem("iosFirstSkip") === "1"; } catch (e) { return iosSkipped; } }
function iosFirstGate(next) {
  if (store.mode !== "local" || !isIphone() || isInstalled() || iosFirstSkipped() || allCoins().some((c) => c.status !== "deleted")) return false;
  iosFirstGate.next = next;
  openSheet(`<div class="sheet-head"><h2>Before your first coin</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    <p>On iPhone, add this app to your Home Screen <b>first</b>. Coins added in Safari don't move to the Home Screen icon, and iPhone can clear them if the app isn't opened for about a week.</p>
    <div class="btn-row" style="flex-direction:column;align-items:stretch">
      <button class="btn primary" data-act="openInstall">Show me how (recommended)</button>
      <button class="btn" data-act="iosSkipFirst">Skip. I understand my coins could be cleared.</button></div>`);
  return true;
}
// The buttons as they LOOK (phones move them around).
const SHARE_ICON = '<svg class="inst-ic" viewBox="0 0 32 32" role="img" aria-label="Share button: a square with an arrow pointing up"><path d="M11 12H8v16h16V12h-3M16 20V4M11 9l5-5 5 5"/></svg>';
const ADD_ICON = '<svg class="inst-ic" viewBox="0 0 32 32" role="img" aria-label="A square with a plus"><rect x="5" y="5" width="22" height="22" rx="5"/><path d="M16 10v12M10 16h12"/></svg>';
// 52r: one copy of the steps, used by the install screen and by Help. This phone's steps show; the other set is one tap away.
function iphoneStepsHtml() {
  return `<p><b>Do this before adding coins.</b></p>
    <ol class="inst-steps"><li>${SHARE_ICON}<span>In Safari, tap <b>Share</b> (a square with an arrow pointing up). Don't see it? Tap <b>⋯</b> first.</span></li>
    <li>${ADD_ICON}<span>Scroll down and tap <b>Add to Home Screen</b>.</span></li>
    <li><b class="inst-word">On</b><span>If you see <b>Open as Web App</b>, make sure it's switched on.</span></li>
    <li><b class="inst-word">Add</b><span>Tap <b>Add</b>.</span></li></ol>
    <p><b>Already added coins?</b> Before step 1, tap <b>☰ › Backup › Save to this phone</b>. After step 4, open the new icon, tap <b>I have a backup file</b>, then <b>Choose backup file</b>.</p>`;
}
function androidStepsHtml() {
  return `<ol class="inst-list"><li>In Chrome, tap the <b>three dots (⋮)</b> at the top right.</li>
    <li>Tap <b>Install and create shortcut</b> (or <b>Add to Home screen</b>).</li>
    <li>Tap <b>Install</b>.</li></ol>
    <p><b>Says it's already installed?</b> You're all set.</p>`;
}
function installStepsHtml() {
  const mine = isIphone() ? iphoneStepsHtml() : installPrompt ? `<button class="btn primary block" data-act="installNow">Install app</button>` : androidStepsHtml();
  const other = isIphone() ? androidStepsHtml() : iphoneStepsHtml();
  return `${mine}<p>From now on, open the app from its new icon so your coins stay safe.</p>
    <details class="other-phone"><summary>Using a different phone?</summary><p><b>${isIphone() ? "Android" : "iPhone"}</b></p>${other}</details>`;
}
function installSheetHtml() {
  return `<div class="sheet-head"><h2>Keep the app on your phone</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>
    ${installStepsHtml()}
    <button class="link-btn" data-act="installTrouble">Trouble installing?</button>`;
}
function hideInstallTip() { const t = document.getElementById("installTip"); if (t) t.remove(); }
// Once, right after the first coin is saved. It waits for the "Coin added" note, any pop-up and the walkthrough to be gone.
let installTipWait = 4500;
function maybeInstallTip() {
  let seen = false; try { seen = !!localStorage.getItem("installTipSeen"); } catch (e) { /* private window */ }
  if (seen || !installable() || allCoins().filter((c) => c.status !== "deleted").length !== 1) return;
  const when = () => { if (!$("#sheet").hidden || (typeof guide !== "undefined" && guide)) setTimeout(when, 1000); else showInstallTip(); };
  setTimeout(when, installTipWait);
}
function showInstallTip() {
  if (document.getElementById("installTip") || !installable()) return;
  try { localStorage.setItem("installTipSeen", "1"); } catch (e) { /* shows again next time */ } // marked seen only once it shows
  const bar = document.createElement("div");
  bar.id = "installTip";
  bar.className = "update-bar install-tip";
  bar.innerHTML = `<span>Keep the app on your phone.</span><button class="btn" data-act="installLater">Not now</button><button class="btn primary" data-act="openInstall">Show me</button>`;
  document.body.appendChild(bar);
}
Object.assign(actions, {
  checkUpdate: () => { toast("Checking…"); checkForUpdate(true); },
  openInstall: () => { closeMenu(); hideInstallTip(); openSheet(installSheetHtml()); },
  iosSkipFirst: () => { iosSkipped = true; try { localStorage.setItem("iosFirstSkip", "1"); } catch (e) { /* kept until the app closes */ } const next = iosFirstGate.next; closeSheet(); if (next) setTimeout(next, 60); },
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
    // Check for a new version every time the app is opened (and when it comes back to the front); say why if the check can't be done.
    checkForUpdate(false);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkForUpdate(false); });
  }).catch(() => { /* works fine without; just no offline copy */ });
}
initPwa();
