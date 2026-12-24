// Step 54: Options › Help how-tos (idea 74); demo opens "like a new user" and the walkthrough ends on the sample collection (idea 69).
const { chromium } = require("./_compat");
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(400);
  await p.evaluate(() => { saveSettings({ optOpen: { help: true } }, true); go("options"); }); await p.waitForTimeout(200);
  ok("Help: 36 topics under 7 headings", (await p.$$("details.help-q")).length === 36 && (await p.$$(".help-head")).length === 7);
  ok("every topic: at most 5 steps, 3 next links that exist", await p.evaluate(() => HELP_TOPICS.every((t) => t[2].length <= 5 && t[4].length <= 3 && t[4].every((n) => helpTopic(n) && n !== t[0]))));
  ok("Help sits under Demo and help", await p.evaluate(() => OPT_GROUPS.find((g) => g[0] === "Demo and help")[1][0] === "help"));
  await p.click('details[data-help=values] > summary'); await p.waitForTimeout(100);
  ok("opening one shows its answer", /own values file/.test(await p.textContent("details.help-q[open]")));
  await p.click('details[data-help=values] [data-act=helpGo][data-v=grade]'); await p.waitForTimeout(100);
  ok("a Next link opens that topic", await p.evaluate(() => document.querySelector('details[data-help=grade]').open && !document.querySelector('details[data-help=values]').open));
  ok("summaries are 44px tall", await p.evaluate(() => [...document.querySelectorAll(".help-q > summary")].every((s) => s.getBoundingClientRect().height >= 44)));
  ok("no brand names in help", await p.evaluate(() => !/Red Book|Greysheet|PCGS|NGC/i.test(HELP_TOPICS.flat(2).join(" "))));
  // walkthrough ending in the demo offers the sample collection (mode faked here; the real demo needs a server)
  const r = await p.evaluate(() => { const m = store.mode; store.mode = "demo"; guide = { step: GUIDE_STEPS.length - 1, base: 1 }; guideBubble(); const html = document.getElementById("guideBubble").innerHTML; const card = welcomeCard(); guide = null; guideBubble(); store.mode = m; return { html, card }; });
  ok("last demo tip offers See the sample collection", /data-act="demoFull"/.test(r.html) && /See the sample collection/.test(r.html));
  ok("demo welcome says Start like a new user", /Start like a new user/.test(r.card));
  const r2 = await p.evaluate(() => { guide = { step: GUIDE_STEPS.length - 1, base: 0 }; guideBubble(); const h = document.getElementById("guideBubble").innerHTML; guide = null; guideBubble(); return h; });
  ok("outside the demo: no sample button", !/demoFull/.test(r2));
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
