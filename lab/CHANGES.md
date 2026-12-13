# Values lab change log

Everything built in the Values lab (branch `claude/project-thread-afg8hz`, site coin-collection-lab.pages.dev), so the merge into the real app can be planned piece by piece. Newest entries go at the bottom of each list. Every later lab change adds an entry here in the same commit.

How to read an entry: **What** changed · **Why** · **OK** (who approved, when) · **Real app** (what it means when merged, including saved data).

"Saved data" means anything stored in a coin record, settings or a backup. "Device only" means it is kept in the phone's browser storage (`localStorage`) and is not in backups.

## Open for merge planning

Questions to settle before any of this goes into the real app. Nothing below has been decided.

1. **Red Book price list vs Values (first).** The real app has an older Red Book feature: loading a price file (the hint points to the Coin Value page; code in `pricefile.js`), the "bring your own values" CSV (`ownvalues.js`), and hint lines from `values.js` such as "No price list loaded yet, so this coin has no Red Book value. Load one on the Coin Value page.". The lab shows those hints next to Check value. Open questions:
   - Do both features stay, or does Check value replace the price-list hints?
   - Once a user has their own values (typed, CSV, or a saved PCGS value), should the hint go away, shrink, or stay?
   - What if a coin has a Red Book price and a PCGS or Numista value: which one counts in the total, and how is it labeled?
   - Users who never load a price file: what do they see?
   - Fact (checked 12-13): the feature and hint show to EVERY user of the real app (no owner switch). No prices ship; each user loads their own file, and only James has one. So testers see a hint pointing to a file they can't get.
   - **DECIDED (James, 12-13), not built yet; do at merge:**
     - A coin with any value (typed, PCGS, price list, etc.) shows no hint.
     - A coin with no value shows "No published value yet." (or "Not in your price list." when a price list is loaded but has no price for it), with three options: Check value (the button below it); "Enter a value for this coin >" (opens + Enter my own value with the cursor in Value); "Add your own values file >" (jumps to the Coin Value page's values card, highlighted).
     - The Red Book price list feature itself stays as it is.
     - The lab's hint lines stay unchanged until James asks.
   - Card title doubles the word: the title is the list's own name + " values" (`bookTitle()`), so a list named "Purple values" shows "Purple values values".
   - One name covers the whole price list: importing a spreadsheet with Load your own values renames ALL prices to the name typed there ("My values" by default), James's Red Book prices included. Decide how this fits the plan's "My values" source design (separate names per source?).
2. **Server.** The lab server runs on Cloudflare Pages Functions with James's keys. The real app is on GitHub Pages, which can't run a server. Options: move the real app to Cloudflare (James floated his own domain), or have the real app call the lab server's address. Either way, it has to be private or rate-limited, and the PCGS and Numista terms must allow public use (written requests not yet sent).
3. **Numista terms.** Numista's prices are shown live only and are never saved (license). Numista type IDs may be stored. The real app needs Numista's written OK for public use, and a paid plan past the free 2,000 lookups/month.
4. **Lookup budget.** Numista's 2,000/month and PCGS's 1,000/day are shared by every user of one server key.
5. **Lab-only plumbing that must NOT merge:** passcode lock, lab name/icon/purple color/"LAB COPY" strip, the online-only `sw.js`, the `/lab-signin` page, the audit and fill routes, `labdiag.js` toasts, and the `.wrangler/` local test files.
6. **Saved-data changes** (see the entries marked *saved data*): they need the 4-box check again on the real app, a data version bump if anything converts, and James's OK before merging.
7. **Device-only picks** (PCGS number, Numista kind): these aren't in backups. Decide whether the real app keeps them on the device or moves them into the coin record (that would be a saved-data change).
8. **Commemoratives, state quarters, Presidential dollars:** Numista matching by design name is not built yet (planned after regular coins).
9. **Look changes still waiting:** Home total box, Search any coin check, metal label, Needs attention cards, decluttering old hint lines (see item 1).

## 2026-12-12

- **Values lab server, sample prices.** What: a server (`lab/server/`) that answers "what is this coin worth" from swappable sources (sample, PCGS, Numista), so a source can be replaced if PCGS or Numista says no. Why: keys stay secret on the server; the app only talks to our server. OK: James, plan 12-11. Real app: needed in some form (see Open item 2). No saved data.
- **Lab site on Cloudflare Pages.** What: the lab is a private copy of the app with a passcode lock, its own name "Coin Collection Lab", a purple color, a LAB icon and a "LAB COPY" strip. Why: a separate home-screen icon that can't be confused with the real app. OK: James 12-12 (passcode instead of Cloudflare Access). Real app: does not merge (lab only).
- **Lab is online-only; sign-in at /lab-signin.** Why: the app's offline copy was hiding the sign-in page. Real app: does not merge.

## 2026-12-13

- **Check value on the coin page** (`lab/app/checkvalue.js`). What: a Check value button under Value. It shows PCGS by cert number, a Use button (saves the value with source "PCGS"), Undo, and a big-change check ("Big change from $X. Is $Y right?"). OK: James, sketches 12-11. Real app: the core feature. *Saved data:* Use writes the coin's existing `value`/`valueFrom` fields and adds a "PCGS" entry to settings `valueSources` (an existing list, no new field).
- **Enter my own value** inside the Check value box, plus dark-mode colors. OK: 12-11 sketch. Real app: merge. Uses the existing own-value fields.
- **Fill in on the Missing banner jumps to the field.** Why: bug found in the lab, also in the real app. OK: James 12-12. Real app: **already merged** (0.182.0, PR 209).
- **Paid · Value line in the Purchase card + "Show what I paid on coin pages" switch.** OK: James 12-12. Real app: **already merged** (0.182.0, PR 209).
- **PCGS by PCGS number + grade** (NGC, CAC and raw coins). What: an optional "PCGS number" link in the Check value box. Why: NGC/CAC slabs and raw coins have no PCGS cert. OK: James 12-12. Real app: merge if kept. *Device only:* the number is kept in `lab.pcgsNo`, not on the coin (Open item 7).
- **Numista series fill themselves on first check**, and a fill-all route (`/api/numista-fill`). What: maps each app series to its Numista coin type once and keeps the result on the server (type IDs only). Why: users never type numbers. OK: James 12-11 direction. Real app: server-side; the stored type table can be copied to the real server.
- **Value source under each My Coins value; Options › Values lab lookup counts.** OK: 12-11 sketch (coin list). Real app: merge the source line; the counter wording may change for users.
- **Value dates, value history, yearly reminder, grade-changed note** (`lab/app/valuehist.js`). What: new optional coin fields `valueAt` (date), `valueGrade` (grade the value was for) and `valueLog` (history, up to 50 lines, editable with Undo). Older coins show "Date unknown". The reminder clock starts on the first lab day (`lab.start`, device only). OK: James 12-13; 4-box check all green in the lab (`lab/tests/valuehist-lab.js`). Real app: *saved data, new fields, no conversion.* Needs the 4-box check again on the real app, and his OK before merge.
- **PCGS number box behind an optional link; raw coins say no lookup is needed.** Why: James expected raw coins to skip PCGS. OK: James 12-13. Real app: merge.
- **"No exact match" says why** (several types, no type, or no single issue) and links the Numista page. Real app: merge.
- **Numista matching rules** (many commits). Real app: server-side; all carry over with the server.
  - Plain vs variety issues: "without VDB"-style notes are plain; mint-mark notes (1922 No D, Weak D), overdates and doubled dies are varieties. OK: James 12-13.
  - Searches ask for U.S. coins only, retry by year, skip commemoratives and other designs, and must match the coin's face value. Why: Morgan, Peace and Franklin failed or got mixed up (James's real coins).
  - Proof issues are never used for non-proof coins.
  - 1878 Morgan: plain 1878 (any mint) = 7TF, priced at the lower of Numista's two 7TF reverses; 8TF and 7/8TF read in short or spelled-out form. OK: James's rule 12-13.
  - FB/FBL/SMS/Red coins keep the plain Numista price with the note "usually lower". OK: James 12-13.
  - Unmarked coin on a split date gets the lowest of the kinds, labeled. OK: James chose on a card, 12-13.
  - Audit rounds 1–3 fixes: tokens and patterns are never a type; bronze counts as copper; burnished and satin are skipped like proofs; "Minted at" counts as the mint; rarities and overdates are kept out of lowest-of sets.
- **One-tap Numista audit** (`/api/numista-audit`). Why: check every series at once instead of coin by coin (about 520 lookups in total). Real app: does not merge (a lab tool), but can be rerun after catalog changes.
- **Backup restore diagnostics** (`lab/app/labdiag.js`). What: shows the picked file's name and size, and any error as a toast. Why: James's restore issue (not reproduced; his restore later worked). Real app: does not merge.
- **Kind picker.** What: on "lowest of N kinds" rows, "Which kind is yours? Pick one". "Most minted" shows only when Numista lists mintages for every kind and the top one is at least 2x the next. "Not sure" goes back to the lowest. OK: James 12-13 (sketch). Real app: merge. *Device only:* the pick is kept in `lab.nkind`, not on the coin (Open item 7).
- **Short Numista row.** What: the row shows just the band and price (e.g. "AU · Numista $0.22"); "lowest of N kinds" moves to the note under it. Why: on James's phone, the long label pushed the price out of sight (1960 cent). Real app: merge.
- **No 4-kind limit.** What: every kind Numista lists for a date shows in the picker (scrolling list). The value is the lowest of all ordinary kinds, with rarities still left out. Kinds from different Numista types (e.g. 2021 Silver Eagle Type 1/Type 2) show the type name. Why: James wants to see every variety. OK: James 12-13. Real app: merge. Costs one Numista lookup per kind, only on those dates.
- **Simpler grade style in the spreadsheet how-to** (`ownvalues.js`). What: the blank template's example rows use MS63, AU55, MS65 (no dash); the how-to sheet says "Use letters and a number: MS65, XF40 (EF works too), PR69. MS-65 or MS65, either works."; a skipped row now says "grade "BU" not recognized. Use letters and a number: …". The reading of grades is unchanged (both styles always worked). OK: James 12-13 (Excel drop-down template declined). Real app: **approved, merge as is.** No saved data. This is a real-app file edited on the lab branch.
- **Blank template downloads in demo mode** (`ownvalues.js`). What: Get a blank template now saves in ?demo too. Why: James tried it in the demo and got "Saving files isn't available here." (the demo keeps file saving off so sample coins can't be backed up). Only the template is allowed, since it holds no coins; backups and other saves stay off in the demo. OK: James 12-13 (reported it, asked for it to work). Real app: merge as is. No saved data.
- **Numista values for the design programs** (chunk 1 of commemoratives; `lab/server/sources/numista.js`, `handle.js`, `catalog-dates.js`). What: state, D.C./territories, parks, women and 2026 quarters; Presidential and Innovation dollars; Westward Journey nickels; 2009 Lincoln cents. The coin's design (picked from the Mint's list under "Which design?") picks the Numista coin type whose title names it; year, face value and metal must fit; then the plain year + mint issue is priced as usual. None or several types = no value, with the reason. Each series is searched once (up to 3 pages) and kept; a design missing from that list gets one search by its own name on its first check, once. A coin with no design picked says "Pick the coin's design in Edit (Which design?)". New one-time report route `/api/numista-designs?go=1` (about 10–20 lookups) lists designs that don't match exactly one type. OK: James 12-13 ("go", in clean chunks). Real app: server-side only; merges with the server. No saved data.
- **Design-report fixes** (James's report: 159 of 218 designs matched). What: full Numista titles are kept (they were cut at 80 letters, losing "- Silver Proof"); the design is read from the bracket part of the title (every 2007 state title says "Washington Quarter"); 5 oz bullion types only count for the 5 oz series; look-alike types with the same title are decided by their issues (a proof-only type has no plain year + mint coin), and two that both have the coin = no value; a design named only in issue notes (2009 Lincoln cents, one Numista type) is priced from that note; Hawaiian ʻokina ignored; "American Bison" = Numista's "Bison". The design lists are kept under a new name, so the report link searches again once (about 15 lookups). OK: James 12-13 (report), rule from coordinator: never guess, pick by metal, true duplicates = no value. Real app: server-side. No saved data.
