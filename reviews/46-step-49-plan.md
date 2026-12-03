# Step 49 plan: album spot menu + entry flow (locked 12-02)

Talked through with sketches in chat; his OK 12-02 ~10:44pm. Build order: **49b → SH (Sale history) → 49c**. In an overnight run, 49c goes last (its settings part waits for his OK).

## 49b (Sonnet, ~3–4 weekly, 1.5 h, merges itself, display only)
1. **One spot menu (idea 170).** Empty and filled spots use the same layout: title, status line, coin card, then buttons.
   - Empty: **+ Add coin** (if he owns coins that fit, it lists them with "New coin" at the top; otherwise it goes straight to the new-coin form; this replaces "Put a coin I already have here"), **★ Want list**, **More** (Something else is in this spot, eBay sold).
   - Filled: **View coin**, **Edit**, **Take out of album** stay visible (sim finding F18 asked for a 1-tap Take out; he wants Edit visible). **★ Want an upgrade** when it applies. **More**: Move to another album, Something else is in this spot, eBay sold (the eBay link was easy to hit by mistake, R6-5).
   - More is an in-place fold, not a new sheet. The want-list card and the "something else" card stay as they are.
2. **You own a better one (idea 169).** On a filled spot: a quiet line "You own a better one: MS-63 (loose) · Swap in" when he owns another coin, not in an album, with the same type, year, mint, variety and proof-or-not and a higher number grade. Cull, Not graded, Details (problems) and something-else coins never count as better. Respect the album's "Upgrade original coins too" setting. After saving a new coin that beats a coin in a matching spot: the same quiet line (toast style), not a pop-up. Step 7's swap question (old one goes loose / box / sell) only after tapping Swap in. Undo. Never put a coin in an album automatically.
3. **One Select mode for spots (ideas 172 + 176).** Long-press any spot on an album page starts the page's existing Select mode (reuse the filters.js long-press). The bar offers **Add coins (N)** for ticked empty spots (opens Fill spots with them ticked) and the usual actions for ticked filled spots. Fill spots also offers coins sitting in a dealer case; picking one takes it out of the case and it stops being For sale (his OK 12-02), with Undo and a toast saying so.

## SH Sale history (Sonnet, ~1 weekly, 30 min, merges itself, display only)
From his test note 12-02 (resold coin). The dates are already saved; nothing about saving changes.
- Coin page: one **Sale history** card, oldest first: "Sold <date> · <where/show> · $" → "Refunded <date> (day you tapped Refund)" (from `refundedAt`) → "Sold again <date> · <where> · $ ← now", keeping today's Sold detail rows.
- Sell form: when a show fills the date and it isn't today, hint "Show's date filled in".
- Soft warning (one line, never blocks saving) when the sale date is before the last refund date.
- Later (Opus + 4-box, his call): a refund date he can set, starting as the tap day. Filler near the end of the free-reset usage.

## 49c (Sonnet, ~2–3 weekly, 1 h; two PRs)
**PR 1, display only, merges itself:**
1. **Fix them card (R12-12).** One screen, no pop-up:
   - Top of the yellow card: full name with mint, coin ID, where it's kept (album + spot, box path, or Loose), small photo.
   - Only the missing boxes, each with a quick control: grade = the normal grade dropdown (if grade is the only thing missing, picking saves and moves to the next coin; otherwise it saves and moves to the next empty box); Where from chips (Same as last + 3 recent + More); price; inherit date; weight; year; mint buttons (No mint mark, P, D, S, Can't tell). Anything without a quick box: the field is simply highlighted below.
   - The rest of the coin's fields right below, **each field shown once** (the ones in the card are not repeated). He just scrolls.
   - When scrolled past the card: a thin pinned bar "1921-S Morgan · 37 left · ↑ Missing · Save + next" (same pattern as the pinned Select bar).
   - **Save + next always on screen**: in the card, in the pinned bar, and at the bottom.
   - One save path (`saveDraft`) for card and form. Quick grade from an album stays as it is.
   - Tests: one per kind of "missing"; self-check at phone size with screenshots.
2. **Stop asking (171a).** One button in the card: "Just the grade" (shows Not graded; uses the existing `noGrade` mark; still asks about cost etc.) / "Everything for this coin" (the existing `noNag`). Coin page: "Not asking about: grade" or "anything" · **Ask again**. No new option in the Grade list (he found two ways confusing). The pocket-change "Circulated (not graded)" switch stays.
3. **My Coins top.** Search, Filter and Select in one row; rarely used buttons under ⋯. Check what is really there before moving anything. His note mentioned a "flip button": ask him what it is.

**PR 2, new setting, label "waits for review", do not merge without his OK:**
4. **Needs attention ticks (idea 171).** Options > Needs attention: Grade, Cost, Where from, Check mint (on); Photo, Where kept, Cert number for slabs (off). Year and weight always asked. Off only stops the nag; Home's "totals may be off" stays. New setting → 4-box check.

## Other decisions in this chat
- S2 sims also log which fields each tester filled, skipped or wished for (data for future Needs attention ticks).
- Sim data checked 12-02: photos came up in 10 of 11 reports, where kept 7, cert number 2; Take out in 6, Move in 3, Something else in 5.
