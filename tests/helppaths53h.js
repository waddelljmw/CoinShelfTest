// Step 53h: tap every Help topic's steps for real, at phone size, using the button names the topic gives.
// Not through _compat: its auto-clicks would hide a missing tap. PW_BROWSER=webkit runs the iPhone engine.
const pw = require("playwright");
const engine = process.env.PW_BROWSER === "webkit" ? pw.webkit : pw.chromium;
const ok = (n, c) => console.log((c ? "PASS " : "FAIL ") + n);
const URL0 = "file://" + require("path").resolve(__dirname, "../index.html");
(async () => {
  const b = await engine.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  let p, taps, errors = [];
  const wait = (ms = 150) => p.waitForTimeout(ms);
  const open = async (q = "?demo=full") => {
    if (p) await p.context().close();
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    p = await c.newPage(); p.on("pageerror", (e) => errors.push(e.message)); p.on("dialog", (d) => d.accept());
    await p.goto(URL0 + q); await p.waitForFunction(() => document.querySelector("#view") && !/Opening your coins/.test(document.querySelector("#view").textContent)); await wait(500);
    const later = p.locator(".sheet .btn[data-act=closeSheet]"); if (await p.locator("#ppInput").count()) await later.first().click();
    taps = 0;
  };
  // Tap the first visible control whose words match. The open pop-up wins, then the open menu.
  const T = async (re, sel = "button,summary,a,label,[data-act],[data-go]") => {
    const found = await p.evaluate(([src, flags, sel]) => {
      document.querySelectorAll("[data-t]").forEach((e) => e.removeAttribute("data-t"));
      const rx = new RegExp(src, flags), root = document.querySelector("#sheet:not([hidden])") || document.querySelector("#menu:not([hidden])") || document.body;
      const seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
      const hits = [...root.querySelectorAll(sel)].filter((e) => seen(e) && rx.test((e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim()));
      const hit = hits.find((e) => !hits.some((o) => o !== e && e.contains(o)));
      if (hit) { hit.setAttribute("data-t", "1"); return null; }
      return [...root.querySelectorAll(sel)].filter(seen).map((e) => (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30)).filter(Boolean).slice(0, 40).join(" | ");
    }, [re.source, re.flags, sel]);
    if (found !== null) throw new Error(`no control ${re} among: ${found}`);
    await p.click("[data-t]"); taps++; await wait();
  };
  const menu = async (re) => { await T(/^Menu$/, "#menuBtn"); await T(re); };
  const has = async (re) => { const t = await p.evaluate(() => (document.querySelector("#sheet:not([hidden])") || document.body).innerText.replace(/\s+/g, " ")); if (!re.test(t)) throw new Error(`no words ${re} in: ${t.slice(0, 600)}`); };
  const fill = async (sel, v) => { const l = p.locator(sel).filter({ visible: true }).first(); await l.fill(v, { timeout: 3000 }); taps++; await wait(); };
  const results = [];
  const topic = async (id, fn, q) => {
    try { await open(q); await fn(); results.push([id, taps]); ok(id + " (" + taps + " taps)", true); }
    catch (e) { ok(id + ": " + e.message.split("\n")[0], false); }
  };
  const X = () => T(/^✕$/);
  const PLUS = () => T(/^(\+|Add coin)$/, "#fab");
  const ROW = (re) => T(re, ".coin-row,[data-go^=coin-]");
  const coinPage = async () => { await menu(/^My Coins$/); await ROW(/1878 Morgan Dollar/); };
  const editMore = async () => { await T(/^Edit$/); await T(/^More details/, "summary"); };
  const select = async () => { await menu(/^My Coins$/); await T(/^Select$/); await ROW(/Morgan Dollar/); };
  const newBox = async () => { await menu(/^Storage$/); await T(/^\+ New box$/); };
  const level = () => p.evaluate(() => saveSettings({ level: "collector" }, true));
  // Getting started
  await topic("install", async () => { await menu(/^Help$/); await T(/^Keep the app on your phone$/); await has(/Home Screen|home screen|[Ii]nstall/); }, "");
  await topic("sample", async () => { await menu(/^Options$/); await T(/^Try the demo/); await T(/^Try the demo$/); await wait(1500); await has(/PRACTICE DEMO/); }, "");
  await topic("update", async () => { await menu(/^Options$/); await T(/^What's new/); });
  await topic("textsize", async () => { await menu(/^Options$/); await T(/^Text size/); await T(/^Large$/); for (const w of [/How much to show/, /Shelf style/, /Home shelf/, /Show on Home/]) await has(w); });
  // Adding coins
  await topic("addcoin", async () => { await PLUS(); await T(/^US coin/); await fill("#coinForm input[type=text],#coinForm input[type=search],#coinForm input:not([type])", "1964"); await T(/^1964 Roosevelt Dime/); await T(/^More details/, "summary"); await T(/^Photos/, "summary"); await has(/Add photos/); await T(/^Add coin$/, "button[type=submit]"); await coinPage(); await has(/\+ Add another like this/); });
  await topic("pocket", async () => { await PLUS(); await T(/^US coin/); await fill("#coinForm input[type=text],#coinForm input[type=search],#coinForm input:not([type])", "1975"); await T(/^1975 Roosevelt Dime/); await T(/^Circulated \(not graded\)/, "label"); await has(/Pocket change/); await T(/^Add coin$/, "button[type=submit]"); });
  await topic("bullion", async () => { await PLUS(); await T(/^Bar, round, gold note or other bullion/); await has(/Metal/); await has(/[Ww]eight/); await X(); await PLUS(); await T(/^Junk silver/); await X(); await menu(/^My Stacks$/); });
  await topic("purchase", async () => { await menu(/^Purchases$/); await T(/^\+ New purchase$/); for (const w of [/Date/i, /total/i, /Where/i, /📷 Receipt photo/, /🔍 Find coins I have/, /\+ New coin on this receipt/, /Save \+ next receipt/, /Tax/i, /Shipping/i]) await has(w); await X(); await coinPage(); await T(/^Edit$/); await has(/Purchase details/); await has(/🧾 Add to a purchase/); });
  await topic("finish", async () => { await T(/need attention/, "#view button,#view [data-act]"); await has(/Next|Save \+ next/); await X(); await menu(/^Options$/); await has(/Needs attention/); });
  // Finding
  await topic("search", async () => { await T(/Search my coins/, "#view button,#view [data-act],#view input,#view label"); });
  await topic("values", async () => { await coinPage(); await T(/^Edit$/); await T(/^Value/, "summary"); await T(/^Save changes$/); await menu(/^Melt Table$/); await menu(/^Coin Value$/); await menu(/^Options$/); await has(/Spot prices/); });
  await topic("melt", async () => { await menu(/^Melt Table$/); await T(/^Gold$/, "button.chip"); for (const w of [/Gram calculator/, /More world coins and bars/]) await has(w); await T(/^Silver$/, "button.chip"); await has(/Foreign silver/); await T(/^Foreign silver/, "summary"); await has(/Any other bar or round/); });
  await topic("checkvalue", async () => { await coinPage(); await has(/Check value/); /* not tapped: file:// has no value server, and a failed fetch is not what this test is about */ });
  await topic("grade", async () => { await menu(/Visual grading guide/); await has(/Open visual grading guide/); });
  // Storage and lists
  await topic("storage", async () => { await newBox(); for (const w of [/Name/, /Kind/, /Storage box/, /Display box/, /Bag/, /Tube/, /Other container/, /Kept in/]) await has(w); await fill("#sheet input[type=text]", "Black box 9"); await T(/^Add box$/); });
  await topic("album", async () => { await menu(/^My Albums$/); await T(/^\+ New album$/); await X(); await T(/Lincoln Cents/, "#view button,#view [data-act],#view [data-go]"); await has(/Fill spots/); await T(/^1909\b/, "#view button.slot"); await has(/＋ Add coin/); });
  await topic("movecoin", async () => { await coinPage(); await T(/^Edit$/); await T(/^Holder and Kept in/, "summary"); await has(/Kept in/); await has(/Save changes/); await X(); await select(); await has(/Move to…/); });
  await topic("lists", async () => { await menu(/^What I need$/); await has(/Albums/); await has(/Need/); await has(/Upgrade/); await T(/^Lists$/); await has(/\+ Add a coin you're looking for/); await has(/\+ New list/); await coinPage(); await editMore(); await T(/^Status/, "summary"); await has(/Upgrade wanted/); await X(); await menu(/^My Albums$/); await T(/Lincoln Cents/, "#view button,#view [data-act],#view [data-go]"); await T(/^Edit album/); await has(/Aim for/); });
  await topic("payupto", async () => { await menu(/^What I need$/); await T(/Need|Upgrade/, "#view .win-main,#view [data-act=winCard]"); await T(/^Most I'd pay… \(not set\)$/); if (!(await p.locator('#winPriceForm').count())) throw new Error('no Most I\'d pay form'); });
  // Selling
  await topic("seller", async () => { await level(); await menu(/^Options$/); await T(/^How much to show/); await T(/Everything$/, "button.chip"); await T(/^Seller Mode/); await has(/Seller Mode/); });
  await topic("forsale", async () => { await coinPage(); await T(/^For sale$/, "#view button"); if (await p.locator("#sheet").isVisible()) await T(/^Yes, for sale$/); await has(/Take off For sale/); await editMore(); await has(/Asking price/); await has(/Status/); await has(/Save changes/); await X(); await menu(/^For sale$/); });
  await topic("sell", async () => { await coinPage(); await T(/^Mark as sold$/); await has(/fees/); await has(/Mark sold/); await X(); await select(); await has(/Sell together…/); });
  await topic("dealer", async () => { await newBox(); await has(/Dealer case/); await p.locator("#sheet select").first().selectOption({ label: "Dealer case (show case)" }); await wait(); await fill("#sheet input[type=text]", "Case 1"); await T(/^Add box$/); await wait(400); if (!/\+ Add a coin to this case/.test(await p.textContent("#view"))) { await menu(/^Storage$/); await T(/Case 1/, "#view button,#view [data-act],#view [data-go]"); } await has(/Return unsold coins/); await T(/^1 ?\+$/, "#view button,#view [data-act]"); if (await p.locator("#sheet").isVisible()) await X(); await menu(/^Shows$/); await T(/^\+ New show$/); });
  await topic("refund", async () => { await menu(/^My Coins$/); await T(/^Sold \(/); await ROW(/Morgan|Franklin|Roosevelt|Peace|Buffalo/); await has(/Move back to collection/); await T(/^Refund or cancel$/); await has(/Refund/); });
  await topic("reports", async () => { await menu(/^Sales Reports$/); await T(/^Month$/); await T(/^Quarter$/); await T(/^Year$/); for (const w of [/◀/, /▶/, /CSV/, /[Pp]rint/]) await has(w); });
  // Backups (hidden in the demo, so these run in the empty real app)
  await topic("backup", async () => { await menu(/^Backup$/); await has(/Save to this phone/); await has(/Send a copy to…/); await has(/Choose backup file/); }, "");
  await topic("insurance", async () => { await menu(/^Insurance Report$/); for (const w of [/Insurance/, /Full inventory/, /Include what I paid/, /Include where it's kept/, /Include photos/, /Create report/]) await has(w); });
  await topic("feedback", async () => { await menu(/^Send feedback$/); await has(/Report a problem/); await has(/Suggest an idea/); await has(/Copy details/); });
  await topic("undo", async () => { await coinPage(); await T(/^Delete$/, "#view button"); await T(/^Delete$/); await has(/Undo/); await menu(/^Options$/); await T(/^Recently deleted/); await T(/^Restore$/); });
  await topic("inherit", async () => { await coinPage(); await T(/^Edit$/); await has(/Inherited/); await has(/Keeping for/); await has(/Save changes/); await X(); await select(); await has(/Set for all…/); await menu(/^Options$/); await has(/Inheritances/); });
  // Every topic opens, fits one phone screen (not counting the Next links), and its Next links work
  for (const [engineW, h] of [[390, 844], [360, 740]]) {
    await open("");
    await p.setViewportSize({ width: engineW, height: h });
    await menu(/^Help$/);
    const r = await p.evaluate((h) => HELP_TOPICS.map(([id]) => { document.querySelectorAll(".help-q").forEach((d) => { d.open = false; }); const d = document.querySelector(`details[data-help="${id}"]`); if (!d) return [id, "missing"]; d.open = true; const tall = Math.round(d.getBoundingClientRect().height); const wide = document.documentElement.scrollWidth > innerWidth + 1; return tall > h - 60 || wide ? [id, tall + (wide ? " wide" : "")] : null; }).filter(Boolean), h);
    ok(`every topic fits one ${engineW}x${h} screen ${r.length ? JSON.stringify(r) : ""}`, !r.length);
  }
  await open(""); await menu(/^Help$/); await T(/^Sell a coin$/, "summary"); await T(/^Sales reports ›$/, ".help-next button"); await wait(300);
  ok("a Next link shows the topic's title below the top bar", await p.evaluate(() => document.querySelector("details[data-help=reports] > summary").getBoundingClientRect().top >= document.querySelector(".topbar").getBoundingClientRect().bottom));
  ok("no page errors", !errors.length || (console.log(errors), false));
  await b.close();
})();
