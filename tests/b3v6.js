// B3 V6: gold fill = only the "tap this next" button; picked tabs/chips/toggles = dark outline + check, no gold fill.
const { chromium } = require("./_compat");
const ok = (name, v) => { console.log((v ? "ok   " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 740 } });
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const d = document.createElement("div");
    d.innerHTML = '<div class="seg"><button class="on">a</button></div><button class="btn on-btn">b</button><button class="chip eye on">c</button><button class="chip on">d</button><button class="btn block btn-addcoin">e</button>';
    document.body.appendChild(d);
    const q = (s) => getComputedStyle(d.querySelector(s));
    const gold = q(".btn-addcoin").backgroundColor, out = {};
    out.goldKept = gold !== "rgb(255, 255, 255)" && gold !== "rgba(0, 0, 0, 0)";
    for (const s of [".seg button.on", ".on-btn", ".chip.eye.on", ".chip.on"]) out[s] = [q(s).backgroundColor !== gold, getComputedStyle(d.querySelector(s), "::before").content.includes("✓")];
    return out;
  });
  ok("tap-next button keeps its gold fill", r.goldKept);
  for (const s of [".seg button.on", ".on-btn", ".chip.eye.on", ".chip.on"]) ok(s + ": no gold fill; has a check", r[s][0] && (s === ".chip.eye.on" || r[s][1]));
  await b.close();
})();
