# Step 52i plan: Inherited coin rules (Opus, 12-03)

Plan only. **No build before his OK.** Changes how coins are saved (one new field), so the build is Opus with the 4-box check.

## The problem in one line
Today a coin's buy info and its inherit date share the same boxes, so switching a coin to Inherited either wipes things he wants kept or leaves old prices where cost, tax and Fill spots still read them.

## Recommendation (one way, not options)
Keep **two separate things** on an inherited coin:
1. **Your side:** the date you inherited it and the value when inherited (already exist). No price paid, ever.
2. **Earlier owner's purchase** (new, optional, saved as `prior` on the coin): what they paid, when, where, seller, receipt no. and receipt photos. Shown on the coin page; **never** counted in cost, gains, tax, Purchases or totals.

## The rules
| # | When | What happens |
|---|---|---|
| R1 | Coin is inherited, no own date typed | It shows the inheritance's date ("from Grandpa's estate, 1974"). Not copied into the coin, so editing the inheritance date updates every coin. A typed date on the coin wins. Year-only stays year-only (no made-up month/day; sorts as that year). |
| R2 | Coin becomes Inherited (Edit, Mark inherited, import) | Its buy info (price, tax, shipping, fees, seller, paid with, receipt no., receipt photos, Purchases link, show link, old buy date) **moves** into Earlier owner's purchase. Nothing is deleted. One quiet line says so, with Undo. |
| R3 | Already-inherited coin | Edit shows a folded "Earlier owner's purchase (optional)" box: price, date (free text), where, seller, notes. |
| R4 | Coin leaves Inherited | The question it already asks also offers "Put the purchase info back as yours" (ticked only if R2 moved it from this coin). Otherwise it stays as earlier-owner info. |
| R5 | Becoming Inherited takes it off For sale / Business | Said in the same quiet line (today it happens silently). |
| R6 | Fill spots, quick add, Set all, import | Can't save a price on an inherited coin; a typed price goes to Earlier owner's purchase. |
| R7 | Tax export, insurance report, sort by date, CSV | Use one helper for the inherit date (R1). Tax: value when inherited only; if missing, blank + "needs value when inherited" (no fallback to the old price). CSV writes the inheritance date in its own column, so re-import never turns it into a typed date. |
| R8 | View-only file | Earlier owner's purchase is left out entirely. |
| R9 | Mark inherited on a mixed batch | Sheet says "3 already inherited (left as they are) · 5 will move their buy info to Earlier owner". Already-inherited coins keep their inheritance. |
| R10 | Stop asking | Looks like a real button (small UI fix, rides along). |

## Saved data (needs his OK)
- New field `prior` on a coin: `{paid, date, where, seller, payMethod, receiptNo, receiptPhotos, purchaseId, boughtShowId, buyTax, buyShip, buyFees, notes, moved}`. Old coins without it keep working.
- **Convert on read** for coins already Inherited that still have a price or seller: move to `prior`. Raise `DATA_VERSION` 1 → 2. Restore of an older backup converts the same way.
- 4-box: backup/restore, version raised, scratch-copy try, coin count + totals same before/after (inherited are already out of gains, so totals must not move).

## Build
- **Step 52i**, Opus, M, est **3–4 weekly**, ~1–1.5 h. Files: values.js (helper `inhDateOf`, convert), inherit.js, coinform.js, coinsave.js, fillalbum.js, sheets.js, salesreport.js, pricing.js, report.js, views.js, snapshot.js, filters.js. Tests in `tests/` + `tests/rules.js` (inherited never sellable by accident, view-only file private).
- Merge waits for his OK on the 4-box chips.
- Try-it (in ?demo=full, checked to exist): open an inherited Mercury dime → date shows from the inheritance; Edit a bought coin → Where from Inherited → line says buy info moved, Undo works; coin page shows "Earlier owner's purchase"; Home totals unchanged.

## Not doing
- No per-coin earlier-owner chain (the inheritance's `earlier` list already holds who owned it before).
- No new "How acquired" field.
