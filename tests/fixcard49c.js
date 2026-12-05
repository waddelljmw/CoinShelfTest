// Step 49c PR 1: the Needs Attention card — name, ID and place; only the missing boxes, each field once; picking a grade saves;
// Save + next stays on screen; Stop asking (just the grade / everything) with Ask again.
const { chromium } = require("./_compat");
const path = require("path");
const ok = (name, v) => { console.log((v ? "PASS " : "FAIL ") + name); if (!v) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + path.resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const ev = (f, a) => p.evaluate(f, a), wait = () => p.waitForTimeout(250);
  const make = (o) => ev(async (o) => { await saveCoin({ ...blankCoin(), typeId: "morgan-dollar", typeName: "Morgan Dollar", denom: "$1", family: "Morgan dollar", year: 1921, mint: "S", grade: "VF-20", paid: "30", source: "Coin Shop", ...o }); }, o);
  const open = async (id) => { await ev((id) => { fixup.on = false; closeSheet(); Object.assign(fixup, { on: true, skip: [], hist: [], album: null, list: null }); listState.f = {}; fixupOpen(id); }, id); await wait(); };
  const boxes = () => ev(() => [...document.querySelectorAll("#fixBoxes [data-f], #fixBoxes [data-act=srcChip]")].map((e) => e.dataset.f || "chips").filter((x, i, a) => a.indexOf(x) === i));
  const once = (sel) => ev((s) => document.querySelectorAll("#coinForm " + s).length, sel);

  await make({ id: "g1", grade: "", cid: "MD-001" });
  await open("g1");
  const top = await p.textContent("#fixCard");
  ok("card shows name, ID and where kept", /1921-S/.test(top) && /ID MD-001/.test(top) && /Loose/.test(top));
  ok("grade only: one box, shown once", String(await boxes()) === "grade" && await once("[data-f=grade]") === 1);
  ok("Next in the card and at the bottom until a change", await ev(() => [...document.querySelectorAll("#coinForm button[type=submit]")].filter((x) => x.textContent === "Next \u2192").length >= 3));
  await p.selectOption("#fixBoxes [data-f=grade]", "XF-40"); await wait();
  ok("picking the only missing grade saves and ends the run", await ev(() => getCoin("g1").grade === "XF-40" && !fixup.on && document.querySelector("#sheet").hidden));

  await make({ id: "g2", grade: "", paid: "" });
  await open("g2");
  ok("grade and cost: two boxes", String(await boxes()) === "grade,paid");
  await p.selectOption("#fixBoxes [data-f=grade]", "F-12"); await wait();
  ok("grade saved, same coin stays for the cost", await ev(() => getCoin("g2").grade === "F-12" && draft.id === "g2") && String(await boxes()) === "paid");
  await p.fill("#fixBoxes [data-f=paid]", "12.50");
  await ev(() => { window.__log = []; ["mousedown", "mouseup", "click", "submit", "change", "invalid", "focusout"].forEach((n) => document.addEventListener(n, (e) => window.__log.push(n + ":" + e.target.tagName + "." + (e.target.dataset.f || e.target.className || "") + (n === "click" || n === "submit" ? "" : "")), true)); new MutationObserver(() => window.__log.push("mut")).observe(document.querySelector("#sheet"), { childList: true, subtree: true }); });
  await p.click("#fixCard button[type=submit]"); await wait(); await p.waitForTimeout(2000);
  console.log("FAIL EVT " + JSON.stringify(await ev(() => [window.__log.join(" ").slice(0, 700), getCoin("g2").paid, draft && draft.id, [...document.querySelector("#coinForm").elements].filter((x) => x.willValidate && !x.validity.valid).map((x) => x.name || x.dataset.f)])));
  ok("cost saved from the card", await ev(() => getCoin("g2").paid === "12.50" && !needsOf(getCoin("g2")).length));

  await make({ id: "s1", source: "" });
  await open("s1");
  ok("where from: chips in the card, shown once", String(await boxes()) === "chips" && await once(".src-chips") === 1 && await ev(() => !document.querySelector("#fixBoxes [data-v=Inherited]")));
  await p.click("#fixBoxes [data-act=srcChip][data-v='Coin Shop']"); await wait();
  await p.click("#fixCard button[type=submit]"); await wait();
  ok("where from saved", await ev(() => getCoin("s1").source === "Coin Shop"));

  await make({ id: "i1", source: "Inherited", paid: "" });
  await open("i1");
  ok("inherit date box (49d: inheritance picker first, typed date as backup)", String(await boxes()) === "inhId,inhValue,acquired");
  await p.fill("#fixBoxes [data-f=acquired]", "2020-05-01"); await p.click("#fixCard button[type=submit]"); await wait();
  ok("inherit date saved", await ev(() => getCoin("i1").acquired === "2020-05-01"));

  await make({ id: "y1", year: "", mint: "" });
  await open("y1");
  ok("year box", (await boxes()).includes("year") && await once("[data-f=year]") === 1);

  await make({ id: "m1", year: 1921, mint: "" });
  await open("m1");
  ok("mint buttons", await ev(() => /No mint mark/.test(document.querySelector("#fixBoxes .fix-mints").textContent) && /Can't tell/.test(document.querySelector("#fixBoxes .fix-mints").textContent)));
  await p.click("#fixBoxes .fix-mints [data-v=D]"); await p.click("#fixCard button[type=submit]"); await wait();
  ok("mint saved", await ev(() => getCoin("m1").mint === "D"));

  await ev(async () => { await saveCoin({ ...blankCoin(), id: "w1", kind: "bullion", itemType: "bullion", bShape: "Bar", metal: "Silver", typeName: "Silver bar", paid: "30", source: "Coin Shop", oz: "" }); });
  if (await ev(() => needsOf(getCoin("w1")).includes("weight"))) { await open("w1"); ok("weight box", (await boxes()).includes("oz")); }

  // The pinned bar shows once the card has scrolled away; ↑ Missing goes back.
  await make({ id: "p1", grade: "" });
  await open("p1");
  ok("pinned bar hidden at the top", await ev(() => document.querySelector(".fix-pin").hidden));
  await ev(() => { const s = document.querySelector("#sheet .sheet"); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(400);
  ok("pinned bar after scrolling", await p.isVisible(".fix-pin [data-act=fixTop]") && await p.isVisible(".fix-pin button[type=submit]"));
  await p.click(".fix-pin [data-act=fixTop]"); await p.waitForTimeout(300);
  ok("Missing jumps back up", await ev(() => document.querySelector("#sheet .sheet").scrollTop === 0));

  // Stop asking: just the grade, then Ask again from the coin page.
  await p.click("#fixCard .fix-stop summary"); await p.click("#fixCard [data-act=fixupNoGrade]"); await wait();
  ok("just the grade: marked and not asked", await ev(() => { const c = getCoin("p1"); return c.noGrade === true && !c.grade && !c.noNag && !needsOf(c).length; }));
  await ev(() => { closeSheet(); go("coin-p1"); }); await wait();
  ok("coin page says Not asking about: grade", /Not asking about: grade/.test(await p.textContent("body")));
  await p.click("[data-act=askAgain]"); await wait();
  ok("Ask again brings the grade back", await ev(() => !getCoin("p1").noGrade && needsOf(getCoin("p1")).includes("grade")));
  await open("p1");
  await p.click("#fixCard .fix-stop summary"); await p.click("#fixCard [data-act=fixupNoNag]"); await wait();
  ok("everything: noNag", await ev(() => getCoin("p1").noNag === true));
  await ev(() => { closeSheet(); go("coin-p1"); }); await wait();
  ok("coin page says Not asking about: anything", /Not asking about: anything/.test(await p.textContent("body")));

  // Opus check: Everything keeps what was typed; Same as last follows the run; Proof switch and Other grade box are in the card.
  await make({ id: "o1", source: "", grade: "" });
  await open("o1");
  await p.click("#fixBoxes [data-act=srcChip][data-v='Coin Shop']"); await wait();
  await p.click("#fixCard .fix-stop summary"); await p.click("#fixCard [data-act=fixupNoNag]"); await wait();
  ok("everything keeps the typed source", await ev(() => getCoin("o1").noNag === true && getCoin("o1").source === "Coin Shop"));
  await make({ id: "o2", source: "", grade: "" });
  await open("o2");
  ok("Same as last is the one picked in the run", /Same as last: Coin Shop/.test(await p.textContent("#fixBoxes")));
  ok("Proof switch is in the card, once", await once("[data-act=toggleProof]") === 1 && await ev(() => !!document.querySelector("#fixBoxes [data-act=toggleProof]")));
  await p.selectOption("#fixBoxes [data-f=grade]", "Other"); await wait();
  ok("Other grade box is in the card", await ev(() => !!document.querySelector("#fixBoxes [data-f=customGrade]")));
  // A normal edit has no card.
  await ev(() => { fixup.on = false; openCoinForm("g1"); }); await wait();
  ok("plain Edit has no card", await ev(() => !document.querySelector("#fixCard") && !document.querySelector(".fix-pin")));
  ok("no page errors", errors.length === 0); if (errors.length) console.log(errors);
  await b.close();
})();
