// F3 (S2r): Put my coin here on album spots: list on the spot sheet, set the design, swap in from Also in this album.
const { chromium } = require("./_compat");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8000);
  const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + require("path").resolve(__dirname, "../index.html")); await p.waitForTimeout(300);
  let bad = 0; const ok = (m, v) => { console.log((v ? "ok   " : "FAIL ") + m); if (!v) bad = 1; };
  const wait = () => p.waitForTimeout(200);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => {
    const a = { kind: "album", id: "sq", brand: "Whitman", name: "States", typeId: "state-quarter", start: 1999, end: 1999, removed: [], createdAt: 1 };
    a.slots = buildSlots("state-quarter", 1999, 1999); put("a_sq", a);
    const base = { ...blankCoin(), typeId: "state-quarter", typeName: "State Quarter", family: "State quarter", denom: "25c", metal: "Clad", year: 1999, mint: "D", grade: "VF-20", status: "owned" };
    put("c_nodesign", { ...base, id: "nodesign" }, true);                       // design unset
    put("c_texas", { ...base, id: "texas", variety: "Texas" }, true);           // another design
    put("c_pa", { ...base, id: "pa", variety: "Pennsylvania", grade: "VF-20" }, true);
    put("c_pa2", { ...base, id: "pa2", variety: "Pennsylvania", grade: "MS-65" }, true);
    put("c_x", { ...base, id: "x", variety: "Delaware", grade: "AU-50" }, true);
    put("c_x2", { ...base, id: "x2", variety: "Delaware", grade: "MS-64", albumId: "sq" }, true); // in the album, in no spot of its own: set below
    go("album-sq");
  });
  await wait();
  const sd = (sid) => ev((sid) => { const a = withSlotIds(getAlbum("sq")); const s = a.slots.find((x) => x.v === sid.v && x.m === sid.m); return s.id; }, sid);
  // Delaware D spot: the unset-design coin and the Delaware coin are offered; Texas is not
  await ev(() => { const a = withSlotIds(getAlbum("sq")); const s = a.slots.find((x) => x.v === "Delaware" && x.m === "D"); openSlotMenu({ dataset: { album: "sq", sid: s.id, y: "1999", m: "D", v: "Delaware" } }); });
  await wait();
  const rows = await ev(() => [...document.querySelectorAll("#sheet [data-act=slotUse]")].map((x) => x.dataset.cid + (x.dataset.setv ? "*" : "")));
  ok("spot sheet lists coins you have right there: " + rows, rows.includes("nodesign*") && rows.includes("x") && !rows.includes("texas") && !rows.includes("pa"));
  ok("the unset-design coin says it will be set", /Put it here as Delaware/.test(await p.innerText("#sheet")));
  ok("'New coin' is still there", (await p.locator("#sheet [data-act=slotHave]").count()) === 1);
  await p.click("#sheet [data-act=slotUse][data-cid=nodesign]"); await wait();
  ok("tap puts it here and sets the design", await ev(() => { const c = getCoin("nodesign"); return c.albumId === "sq" && !!c.slotId && /Delaware/.test(c.variety || c.spotVariety || ""); }));
  await p.click("#toast button"); await wait();
  ok("Undo puts it back: loose, design unset", await ev(() => { const c = getCoin("nodesign"); return !c.albumId && !c.variety && !c.spotVariety; }));
  // the other design never lands in a spot
  ok("rule 1: nothing was placed by itself", await ev(() => !getCoin("texas").albumId && !getCoin("pa").albumId));
  // c. Swap in from Also in this album: Pennsylvania D has pa (VF-20) in it; pa2 (MS-65) is loose -> move pa2 into the album with no spot, then look for the Swap line
  await ev(() => { const a = withSlotIds(getAlbum("sq")); const s = a.slots.find((x) => x.v === "Pennsylvania" && x.m === "D"); saveCoin(intoSpot(getCoin("pa"), "sq", s.id)); put("c_pa2", { ...getCoin("pa2"), albumId: "sq", slotId: "gone-spot" }, true); });
  await wait();
  const line = await ev(() => { const a = withSlotIds(getAlbum("sq")); const s = a.slots.find((x) => x.v === "Pennsylvania" && x.m === "D"); return betterLine(a, s, getCoin("pa")); });
  ok("a better coin in Also in this album is offered with Swap in", /own a better one/.test(line) && /also in this album/.test(line) && /pa2/.test(line));
  await ev(() => { const a = withSlotIds(getAlbum("sq")); const s = a.slots.find((x) => x.v === "Pennsylvania" && x.m === "D"); openSlotMenu({ dataset: { album: "sq", sid: s.id, coin: "pa", y: "1999", m: "D", v: "Pennsylvania" } }); });
  await wait();
  await p.click("#sheet [data-act=betterSwap]"); await wait();
  await p.click("#sheet [data-act=swapGo][data-to=loose]"); await wait();
  ok("Swap puts the better coin in the spot, the old one loose", await ev(() => getCoin("pa2").slotId && getCoin("pa2").albumId === "sq" && !getCoin("pa").albumId));
  await p.click("#toast button"); await wait();
  ok("Undo swaps back", await ev(() => getCoin("pa").albumId === "sq" && getCoin("pa2").slotId === "gone-spot"));
  ok("no page errors: " + errors.join("|"), errors.length === 0);
  await b.close(); process.exit(bad);
})().catch((e) => { console.log("ERR " + e.message.split("\n")[0]); process.exit(1); });
