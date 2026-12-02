# R12 agent review (12-02, v0.144.1)

Full visual report: https://claude.ai/artifact/1LafqS3Ntb6PrA5ywnb7km (also `reviews/45-R12-agent-review-2026-12-02.html`).

18 reproduced findings, 11 before testers. Old backups restore exactly; ?demo never touched real coins; Inherited/Keeping-for coins could not be sold by accident.

| # | When | Finding | Fix | Size | Model | Weekly | Saved data |
|---|---|---|---|---|---|---|---|
| 1 | Before testers | View-only file leaks private details | Add Keeping for to the always-drop list; drop refunds unless Sale details is on (snapshot.js:16, ~51). | S | Sonnet | ~0.5 | no |
| 2 | Before testers | Restore "Keep newer" brings back deleted coins | Remember each deletion (id + time) and skip those on Keep newer (backup.js:236). Needs the 4-box check. | M | Opus | ~2–3 | YES |
| 3 | Before testers | Remove last import deletes coins you changed | Drop the import marker on any real change to a coin record, not only form saves (app.js:378). | S | Sonnet | ~0.5 | no |
| 4 | Before testers | Some early gold and silver count at face value | Add those years' weights from public U.S. Mint sources (your F7 rule; not the Red Book). Until then, a gold or silver coin with no weight shows "melt unknown" and goes to Needs attention, never face. | S | Sonnet | ~0.5–1 | no |
| 5 | Before testers | A wrong saved silver price never fixes itself | One time stamp per metal; accept the live price after it disagrees on two separate opens; name the stale metal on Home (options.js:21–49). | S–M | Sonnet | ~1 | no |
| 6 | Before testers | "Use as main value" erases a value you typed | If the old value has no source, ask "Replace your $60?" (valuesrc.js:167). | S | Sonnet | ~0.5 | no |
| 7 | Before testers | "Bought it" puts the coin into the album without asking | Use the same "Put it in an album?" offer as Add another like this (wants.js:364). | S | Sonnet | ~0.5 | no |
| 8 | Before testers | Set for all › Purchase info overwrites typed prices | Default "Only coins with no price", plus "Change all (replaces N typed prices)" (filters.js:385). | S | Sonnet | ~0.5 | no |
| 9 | Before testers | Editing a coin to Pocket change leaves Price paid blank | Fill a blank price with face value on edit too (coinform.js:39). | S | Sonnet | ~0.5 | no |
| 10 | Before testers | Your town's name is in a public review file | Replace it with "local show". Old commits keep it; a second fresh-start repo isn't worth it for one town name (OPINION). | S | Sonnet | ~0.2 | no |
| 11 | Later | Typing in a coin's name can wipe its kind | Only clear the kind when it equals the old name (actions.js:442). | S | Sonnet | ~0.5 | no |
| 12 | Later | Fix them wastes half its taps | Show the missing fields in the yellow run card: grade buttons that save and move on, Where from chips with Same as last, price box. ~450 taps. | M | Sonnet | ~1–2 | no |
| 13 | Later | Fill spots: Circulated picked on every row | With Pocket change / Coin roll hunting on, ticking a row pre-picks Circulated (fillalbum.js:29). ~43 taps. | S | Sonnet | ~0.5 | no |
| 14 | Later | Bag keeps Lockable (your 47a note) | Hide Lockable for Bag and Tube and remove it on save. Keep spots (coins sit in them). | S | Sonnet | ~0.5 | no |
| 15 | Later | Undo leaves gaps in ID numbers | Give the numbers back in both Undos (many.js:139, coinsave.js:192); keep the old ID on Re-add. | S | Sonnet | ~0.5 | no |
| 16 | Later | Melt note counts coins Home doesn't | Count only the coins Home counts (options.js:81); show the note in view-only files too. | S | Sonnet | ~0.5 | no |
| 17 | Later | Blank album name shows just "Whitman" | Show brand + coin type when blank. | S | Sonnet | ~0.3 | no |
| 18 | Later | No Undo after fixing a typed type inside Fix them | Offer the same Undo toast in the run. | S | Sonnet | ~0.3 | no |

**Rules challenge (Change):** repo-denied fallback · one Reviews rule · 4-box box 3 = scratch copy, not ?demo · Try-it uses only what he has · catalog type never changes by itself (typed type may be fixed) · build to 95% while an expiring free reset is unused (GUESS) · current usage log · tests/rules.js for the 5 never-break rules + promote lessons. Everything else kept.

**Next:** R12f-a (Sonnet, findings 1, 3–13, 15–18 + rule edits), then R12f-b (Opus, finding 2, saved data).

## Lead calls (agreed 12-02, these win over the table above)
- **Dropped:** #6 Use as main (his own tap, Undo exists) and #7 Bought it (he picked that album's want).
- **#3 Remove last import:** decide at removal time with each coin's last-changed time (step 40), ignoring ID-number-only changes; don't touch `put()`.
- **#5 Stale silver price:** one time stamp per metal; when live disagrees, Home asks "Silver looks wrong: $X vs live $Y. Use live?" (no auto-accept).
- **#12 Fix them:** designed in step 49 with the entry flow, not R12f-a.
- **#14 Lockable:** cleared when a container switches to Bag, Tube or Envelope; option stays. R12f-b adds a bag-type list (Lockable only for bank deposit bag and other bag).
- **New:** Envelope container Kind (R12f-a), iPhone-engine (WebKit) test run (R12f-a).
- **#2 Restore deletions (R12f-b, Opus):** look for something simpler than a deletion list first.
- **Rule edits:** all from the rules challenge except the 95% one, which is a this-week note only.
- **Blocked actions (his question 12-02):** repo access denied at chat start → retry once, then work read-only and tell him; he can say "try again" (it worked when he asked on 12-02). A tool error or network hiccup → retry once. A permission check that blocks an action (like the merge on 12-02) → never retry or work around it; say what was blocked and leave it for him or the next chat.
- **Done 12-02:** the CLAUDE.md rule edits went in with PR #98; R12f-a builds tests/rules.js and a Skip button on tests.
