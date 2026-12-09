// B2 (S2-OLD1, V9, V10, V11, OLD11, OLD12, FT9): readability fixes.
const { chromium } = require("./_compat");
const ok = (name, v) => { console.log((v ? "ok   " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => {
    put("c_a", { ...blankCoin(), id: "a", typeId: "morgan-dollar", typeName: "Morgan Dollar", year: 1880, grade: "VF-20", value: "40", qty: 1, status: "owned", photos: [{ url: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }, { url: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }] });
    go("coins");
  }); await p.waitForTimeout(300);
  ok("FT9: empty types folded under More types", await p.evaluate(() => !!document.querySelector(".fam-more") && [...document.querySelectorAll("[data-act=fam]")].filter((x) => !x.closest(".fam-more")).every((x) => !x.classList.contains("zero"))));
  ok("OLD1: typed text uses the dark ink", await p.evaluate(() => { const i = document.querySelector("#coinSearch"); return getComputedStyle(i).color === getComputedStyle(document.body).color; }));
  ok("V11: coin label wraps to 2 lines (clamp)", await p.evaluate(() => /2/.test(getComputedStyle(document.querySelector(".coin-label")).webkitLineClamp)));
  await p.evaluate(() => go("coin-a")); await p.waitForTimeout(250);
  const stars = await p.evaluate(() => [...document.querySelectorAll(".ph-star")].map((x) => x.textContent));
  ok("V10: main photo shown in words", stars[0] === "Main photo" && stars[1] === "Make main");
  await p.evaluate(() => toast("Put 3 coins in an album", { label: "Undo", fn() {} })); await p.waitForTimeout(100);
  ok("V9: toast box lets taps through, its text and button still tap", await p.evaluate(() => { const t = document.querySelector("#toast"); return getComputedStyle(t).pointerEvents === "none" && getComputedStyle(t.querySelector("button")).pointerEvents === "auto"; }));
  await p.evaluate(() => { document.documentElement.dataset.text = "xl"; }); await p.waitForTimeout(100);
  ok("OLD11: toast full width at Extra large", await p.evaluate(() => { const r = document.querySelector("#toast").getBoundingClientRect(); return r.width > innerWidth * 0.8; }));
  await b.close();
})();
