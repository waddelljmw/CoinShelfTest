// Fill spots list is not lost: tapping the top title asks first, and an exited list comes back.
const { chromium } = require("./_compat");
const ok = (m, v, x) => console.log((v ? "ok   " : "FAIL ") + m + (!v && x !== undefined ? " " + JSON.stringify(x) : ""));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  const typeId = await p.evaluate(() => COIN_TYPES.find((t) => /Morgan/.test(t.name)).id);
  await p.evaluate(() => openNewAlbum());
  await p.evaluate((id) => { const f = document.querySelector("#albumForm"); f.querySelector("[name=brand]").value = "Other"; f.querySelector("[name=number]").value = "Keep test"; f.querySelector("[name=fill]").value = "has"; const el = f.querySelector("#albumTypeFind"); el.value = TYPE_BY_ID[id].name; albumTypeSearch(el, true); f.querySelector("#albumStart").value = 1878; f.querySelector("#albumEnd").value = 1879; }, typeId);
  await p.click("#albumForm button[type=submit]"); await p.waitForTimeout(300);
  ok("quick list opens", await p.isVisible("#fillForm"));
  await p.locator("#fillRows .fill-on").nth(0).check(); await p.locator("#fillRows .fill-grade").nth(0).selectOption("VF-20");
  await p.locator("#fillRows .fill-on").nth(1).check(); await p.locator("#fillRows .fill-paid").nth(1).fill("12.50"); await p.locator("#fillRows .fill-paid").nth(1).blur();
  // 1. tap the title in the header: asks, keeps the list
  await p.evaluate(() => document.querySelector(".brand").click()); await p.waitForTimeout(200);
  ok("title tap asks before leaving", /Save 2 ticked coins\?/.test(await p.evaluate(() => document.body.innerText)));
  ok("list still there", await p.locator("#fillRows .fill-on:checked").count() === 2);
  // 2. close the sheet the hard way (as an accidental exit would), reopen: it comes back
  await p.evaluate(() => { const id = $("#fillForm").dataset.id; closeSheet(); go("home"); window.__id = id; });
  await p.waitForTimeout(150);
  await p.evaluate(() => openFillAlbum(window.__id, false)); await p.waitForTimeout(150);
  const back = await p.evaluate(() => ({ on: $$("#fillRows .fill-on").filter((c) => c.checked).length, g: $$("#fillRows .fill-grade")[0].value, paid: $$("#fillRows .fill-paid")[1].value }));
  ok("typed list comes back", back.on === 2 && back.g === "VF-20" && back.paid === "12.50", back);
  // 3. Cancel + Don't save clears it
  await p.click("[data-act=fillLeave]"); await p.waitForTimeout(150); await p.click("[data-act=fillDiscard]"); await p.waitForTimeout(150);
  await p.evaluate(() => openFillAlbum(window.__id, false)); await p.waitForTimeout(150);
  ok("Don't save clears it", await p.locator("#fillRows .fill-on:checked").count() === 0);
  // 3b. typed but not ticked, then Discard: also gone
  await p.locator("#fillRows .fill-grade").nth(1).selectOption("MS-63"); await p.evaluate(() => { formTouched = true; sheetUnsaved(); askDiscard("list"); }); await p.waitForTimeout(100);
  await p.click("[data-act=discardYes]"); await p.waitForTimeout(150);
  ok("Discard clears the stash", await p.evaluate(() => !sessionStorage.getItem("fillDraft")));
  await p.evaluate(() => openFillAlbum(window.__id, false)); await p.waitForTimeout(150);
  // 4. Save clears it
  const opts = await p.locator("#fillRows .fill-grade").nth(0).evaluate((el) => [...el.options].map((o) => o.value).filter((v) => v.startsWith("__")));
  ok("Morgan spot offers Can't grade, not Circulated", opts.length === 1 && opts[0] === "__cant", opts);
  await p.locator("#fillRows .fill-on").nth(0).check(); await p.locator("#fillRows .fill-grade").nth(0).selectOption("__cant"); await p.click("[data-act=fillGo]"); await p.waitForTimeout(300);
  ok("saved", await p.evaluate(() => ownedCoins().length === 1));
  ok("coin is flagged can't grade, no grade, not in Needs info", await p.evaluate(() => { const c = ownedCoins()[0]; return c.noGrade === true && !c.grade && !(typeof missingOf === "function" && missingOf(c).includes("grade")); }));
  ok("stash gone after save", await p.evaluate(() => !sessionStorage.getItem("fillDraft")));
  ok("everyday coin with no grade reads Circulated (not graded), any source", await p.evaluate(() => noGradeWord({ typeId: "roosevelt-clad", year: 2005, mint: "P", source: "eBay", status: "owned" }) === "Circulated (not graded)" && noGradeWord({ typeId: TYPE_BY_ID["morgan-dollar"] ? "morgan-dollar" : "x", year: 1881, mint: "S", source: "eBay" }) === "Not graded"));
  console.log("errors", JSON.stringify(errors)); await b.close();
})();
