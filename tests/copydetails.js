// Copy details on the feedback sheet: only version, phone, page, last buttons, error. Never coins.
const { chromium } = require("./_compat");
let bad = 0; const ok = (n, c) => { console.log((c ? "ok   " : "FAIL ") + n); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] }); const p = await ctx.newPage();
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html") + "?demo"); await p.waitForTimeout(800);
  await p.click("#menuBtn"); await p.click("#menu [data-act=openFeedback]"); await p.waitForTimeout(200);
  ok("button says what it copies", await p.evaluate(() => { const t = document.querySelector("#sheet").textContent; return !!document.querySelector("#sheet [data-act=copyDetails]") && /No coins or personal details/.test(t); }));
  await p.evaluate(() => { lastErrorText = "boom (x.js:1)"; });
  await p.click("#sheet [data-act=copyDetails]"); await p.waitForTimeout(300);
  const t = await p.evaluate(() => navigator.clipboard.readText().catch(() => detailsText()));
  ok("has version, screen, buttons, error", /App version: /.test(t) && /Screen: /.test(t) && /openFeedback/.test(t) && /Error: boom/.test(t));
  const names = await p.evaluate(() => allCoins().map((c) => c.type || c.name || "").filter(Boolean).slice(0, 5));
  ok("no coin names in it", names.every((n) => !t.includes(n)));
  await b.close(); process.exit(bad ? 1 : 0);
})();
