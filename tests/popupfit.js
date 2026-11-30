// The menu and pop-ups stay on screen at Large and Extra large text.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 640 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
  for (const t of ["large", "xl"]) {
    await p.evaluate((t) => { closeSheet(); document.documentElement.setAttribute("data-text", t); document.querySelectorAll("#menu [hidden]").forEach((e) => { e.hidden = false; }); }, t);
    await p.click("#menuBtn");
    const m = await p.evaluate(() => { const el = document.getElementById("menu"), box = el.getBoundingClientRect(); el.scrollTop = 9999; const last = [...el.querySelectorAll("button")].pop().getBoundingClientRect(); return box.bottom <= innerHeight && last.bottom <= innerHeight; });
    ok(t + ": whole menu reachable", m);
    for (const cls of ["", "sheet-75"]) {
      const top = await p.evaluate((cls) => { closeMenu(); openSheet('<div style="height:2000px">x</div>'); const s = document.querySelector(".sheet"); if (cls) s.classList.add(cls); return s.getBoundingClientRect().top; }, cls);
      ok(t + ": pop-up top on screen " + cls, top >= 0);
    }
  }
  ok("no page errors", !errors.length);
  await b.close();
})();
