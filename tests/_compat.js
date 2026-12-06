// Shared by the older tests. Since Step 2.3 the Add coin page starts with "What is it?" and keeps most
// fields in closed sections. This makes every test page click "US coin" and open all sections on its own,
// so the older tests can keep filling in fields directly. (tests/step23.js tests the real behaviour.)
const pw = require("playwright");
const chromium = process.env.PW_BROWSER === "webkit" ? pw.webkit : pw.chromium; // R12f-a: the iPhone browser engine run on GitHub
const launch = chromium.launch.bind(chromium);
// Since Step 11.3 no prices ship with the app. Test pages get a small made-up price list (tests/fixtures/prices.json,
// invented numbers) as the starting copy the app saves on first start. Real prices are never in the repo.
const FIXTURE = { ...JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "fixtures", "prices.json"), "utf8")), complete: true };
const script = (fx) => {
  if (window.SHARE_ON === undefined) window.SHARE_ON = true; // S2a: Share is off in the real app until after testers; older tests still check it
  if (window.NO_BUILTIN_SPOT === undefined) window.NO_BUILTIN_SPOT = true; // R13-21: older tests expect no price until one is typed
  if (fx && !window.SHIPPED_PRICE_BOOK) window.SHIPPED_PRICE_BOOK = fx;
  const go = () => {
    if (document.querySelector("#ppInput")) { const l = document.querySelector(".sheet .btn[data-act=closeSheet]"); if (l) l.click(); } // the metal price pop-up (session 24) would block older tests
    if (!window.KEEP_CHOOSER) document.querySelectorAll(".what-btn[data-v=us]").forEach((b) => b.click()); // a test can keep the chooser on screen
    document.querySelectorAll("[data-act=optSec][aria-expanded=false]").forEach((b) => b.click()); // Options sections start folded since session 17
    document.querySelectorAll("#coinForm details[data-sec]:not([open])").forEach((d) => { d.open = true; });
  };
  document.addEventListener("DOMContentLoaded", () => new MutationObserver(go).observe(document.body, { childList: true, subtree: true }));
};
chromium.launch = async (...a) => {
  if (process.env.PW_CHROME) a = [{ ...(a[0] || {}), executablePath: process.env.PW_CHROME }, ...a.slice(1)]; // a chat without Playwright's own browser can use the installed Chrome
  const b = await launch(...a);
  const np = b.newPage.bind(b);
  b.newPage = async (...x) => { const p = await np(...x); await p.addInitScript(script, FIXTURE); return p; };
  const nc = b.newContext.bind(b);
  b.newContext = async (...x) => { const c = await nc(...x); await c.addInitScript(script, FIXTURE); return c; };
  return b;
};
module.exports = { chromium };
