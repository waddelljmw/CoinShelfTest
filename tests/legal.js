// Terms of use + Privacy note: pages, menu pop-up, welcome and Options lines, gate links.
const { chromium } = require("./_compat");
const http = require("http"), fs = require("fs"), path = require("path");
const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) process.exitCode = 1; };
const root = path.resolve(__dirname, "..");
(async () => {
  const g = await import("../gate/gate.js");
  const env = { TESTER_PASSCODE: "coin-friends-2026" };
  const req = (p) => new Request("https://app.test" + p, { headers: { Accept: "text/html" } });
  ok("terms and privacy pages open without signing in", (await g.gate(req("/terms.html"), env)) === null && (await g.gate(req("/privacy.html"), env)) === null && (await g.gate(req("/terms"), env)) === null && (await g.gate(req("/privacy"), env)) === null);
  ok("the app page still needs the code", (await g.gate(req("/"), env)).status === 200 && (await (await g.gate(req("/"), env)).text()).includes("Tester code"));
  const t = await (await g.gate(req("/"), env)).text();
  ok("sign-in page links both and says by continuing you agree", /By continuing you agree to the <a href="\/terms">Terms<\/a> and <a href="\/privacy">Privacy note<\/a>/.test(t));
  const terms = fs.readFileSync(path.join(root, "terms.html"), "utf8"), priv = fs.readFileSync(path.join(root, "privacy.html"), "utf8");
  ok("pages carry the date and key words, no lab/vendor names", /Last updated December 17, 2026/.test(terms + priv) && /iPhones/.test(terms) && /gold-api\.com/.test(priv) && !/\[DATE\]|Numista|PCGS|owner sign|lab/i.test(terms + priv));
  const srv = http.createServer((q, r) => { const u = q.url.split("?")[0]; fs.readFile(path.join(root, u === "/" ? "index.html" : u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); }); }).listen(20031);
  const b = await chromium.launch(); const errors = [];
  for (const [label, scale] of [["normal", ""], ["extra large", "xl"]]) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 } }); const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://localhost:20031/"); await p.waitForFunction(() => store.mode === "local", null, { timeout: 15000 }); await p.waitForTimeout(300);
    if (scale) await p.evaluate(() => { document.documentElement.style.fontSize = "150%"; });
    ok(label + ": Welcome card has the agree line with both links", /By continuing you agree to the Terms and Privacy note/.test(await p.textContent("#view")) && !!(await p.$("#view [data-act=openLegal][data-k=terms]")));
    ok(label + ": Home ends with one quiet copyright line", (await p.textContent("#view .home-copy")) === "© 2026 J Waddell · Inside My Coin Collection");
    await p.screenshot({ path: `/tmp/legal-home-${scale || "normal"}.png`, fullPage: true });
    await p.evaluate(() => go("options")); await p.waitForTimeout(250);
    const about = await p.textContent("#view");
    ok(label + ": Options ends with About this app: version, updates, Terms, Privacy, email, copyright", /About this app/.test(about) && /version \d+\.\d+\.\d+/.test(about) && /Check for updates/.test(about) && /Coinappfeedback@gmail\.com/.test(about) && /All rights reserved/.test(about) && !!(await p.$("#view .about-links [data-k=terms]")));
    await p.click("#view .about-links [data-k=terms]"); await p.waitForTimeout(400);
    ok(label + ": Terms text shows in the pop-up", /Your coins stay yours/.test(await p.textContent("#sheet")) && /about a week/.test(await p.textContent("#sheet")));
    await p.screenshot({ path: `/tmp/legal-terms-${scale || "normal"}.png` });
    await p.click("#sheet [data-k=privacy]"); await p.waitForTimeout(400);
    ok(label + ": Privacy text shows, with the switch to Terms", /No accounts, no tracking/.test(await p.textContent("#sheet")) && !!(await p.$("#sheet [data-k=terms]")));
    await p.click("#sheet [data-act=closeSheet]"); await p.waitForTimeout(150);
    await p.evaluate(() => go("options")); await p.waitForTimeout(250); await p.evaluate(() => { document.querySelector(".about-h").scrollIntoView(); }); await p.screenshot({ path: `/tmp/legal-about-${scale || "normal"}.png` });
    await ctx.close();
  }
  ok("no page errors", errors.length === 0);
  await b.close(); srv.close();
})();
