// Copy details on the feedback sheet: names only, no coin or personal data. Restore prompt counts like Home.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 640 } });
  await p.goto("file://" + path.resolve(__dirname, "../index.html") + "?demo"); await p.waitForTimeout(500);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(250);
  await p.click("#menuBtn"); await p.click("#menu [data-go=coins]"); await wait();
  await p.click("#menuBtn"); await p.click("#menu [data-act=openFeedback]"); await wait();
  ok("feedback sheet has a Copy details button that says what it copies", await ev(() => !!document.querySelector("#sheet [data-act=copyDetails]") && /No coins, prices or personal info/.test(document.querySelector("#sheet").textContent)));
  const text = await ev(() => feedbackDetails());
  ok("details hold version, phone, screen, taps, error", /App: .* \d+\.\d+\.\d+/.test(text) && /Phone\/browser: /.test(text) && /Screen: coins/.test(text) && /Last taps: .*openFeedback/.test(text) && /Error: none/.test(text));
  ok("details never hold a coin name or price", !/Morgan|Lincoln|\$\d/.test(text));
  await ev(() => { window.dispatchEvent(new ErrorEvent("error", { message: "boom", filename: "x/views.js", lineno: 7 })); });
  ok("an error is included, names only", /Error: boom \(views\.js:7\)/.test(await ev(() => feedbackDetails())));
  // restore wording: 2 pieces in one record + 1 sold record
  const msg = await ev(async () => {
    const mk = (id, status, qty) => ({ id, data: { kind: "coin", id: id.slice(2), status, qty, type: "morgan-dollar", year: 1881 } });
    const file = new File([JSON.stringify({ kind: BACKUP_KIND, format: 1, dataVersion: DATA_VERSION, made: "2026-12-01", docs: [mk("c_a", "owned", 3), mk("c_b", "owned", 1), mk("c_c", "sold", 1)], photos: {} })], "b.json");
    store.docs.clear(); await readRestoreFile(file); return document.querySelector("#sheet").textContent;
  });
  ok("restore prompt says 4 coins (counts pieces like Home) plus sold ones", /Restore 4 coins \(plus sold or gone ones/.test(msg));
  await b.close();
})();
