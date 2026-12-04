// Step 52e: install tip after the first coin, Install app in the menu, iPhone picture guide, Android button.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
(async () => {
  const b = await chromium.launch(); const errors = [];
  const open = async (ua) => { const ctx = await b.newContext({ userAgent: ua, viewport: { width: 360, height: 740 } }); const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message)); await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(400); await p.evaluate(() => { installTipWait = 0; }); return p; };
  const coin = (p, id) => p.evaluate(async (id) => { openCoinForm(null); pickType("morgan-dollar"); draft.year = "1921"; draft.id = id; renderCoinForm(); await saveDraft(); }, id);
  for (const [name, ua] of [["iPhone", IPHONE], ["Android", ANDROID]]) {
    const p = await open(ua);
    await coin(p, "one"); await p.waitForTimeout(300);
    ok(name + ": tip shows after the first coin", await p.locator("#installTip").count() === 1);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "-tip-" + name + ".png" });
    await p.click("#installTip [data-act=openInstall]"); await p.waitForTimeout(200);
    const t = await p.textContent("#sheet");
    ok(name + ": guide", name === "iPhone" ? /Add to Home Screen/.test(t) && await p.locator("#sheet svg.inst-ic:visible").count() === 2 : /Install and create shortcut/.test(t));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "-sheet-" + name + ".png" });
    const other = name === "iPhone" ? "li:has-text('Install and create shortcut')" : "b:has-text('Do this before adding coins')";
    ok(name + ": other phone's steps are hidden at first", !(await p.locator("#sheet .other-phone " + other).isVisible()));
    await p.click("#sheet .other-phone > summary");
    ok(name + ": Using a different phone? shows them", await p.locator("#sheet .other-phone " + other).isVisible());
    const help = await p.evaluate(() => { const d = document.createElement("div"); d.innerHTML = helpHtml(); const a = document.createElement("div"); a.innerHTML = installStepsHtml(); return d.textContent.includes(a.textContent); });
    ok(name + ": Help has the same words", help);
    await p.evaluate(() => { window.__u = ""; window.openMail = (u) => { window.__u = u; }; });
    await p.click("#sheet [data-act=installTrouble]");
    ok(name + ": Trouble installing opens the feedback email", await p.evaluate(() => window.__u.startsWith("mailto:coinappfeedback@gmail.com")));
    await p.evaluate(() => closeSheet()); await p.waitForTimeout(200);
    await p.click("#menuBtn");
    ok(name + ": menu has Install app", await p.isVisible("#menuInstall"));
    await p.click("#menuBtn");
    await coin(p, "two"); await p.waitForTimeout(200);
    ok(name + ": no tip for the second coin", await p.locator("#installTip").count() === 0);
  }
  const a = await open(ANDROID);
  await a.evaluate(() => { const e = new Event("beforeinstallprompt"); e.prompt = () => { window.__prompted = true; }; window.dispatchEvent(e); actions.openInstall(); });
  await a.click("#sheet [data-act=installNow]");
  ok("Android: Install app button opens the phone's install box", await a.evaluate(() => window.__prompted === true));
  const d = await open("Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0");
  await coin(d, "c"); await d.click("#menuBtn");
  ok("computer: no tip, no menu line", await d.locator("#installTip").count() === 0 && !(await d.isVisible("#menuInstall")));
  console.log("errors", errors);
  await b.close();
})();
