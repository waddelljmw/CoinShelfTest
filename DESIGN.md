# Design standard (read when a step builds or changes how a screen looks)

The reference is the **Kennedy half coin page**: one bold title, a quiet grey line under it, facts in a white card (label left, answer right), the thing you act on framed, one brown button row, Delete small and last. New and changed screens follow this. Good screens are never reworked just to match exactly; only weak ones are.

## Colors (all are CSS variables in `styles.css`; day and night versions exist)
- Page `--bg` #f6f3ee · card `--card` #fff · text `--ink` · supporting grey `--muted`.
- Brown `--accent` #9a6b1f: the main button, links (use `--accent-text` for text). Soft brown `--accent-soft`: highlights.
- Green `--good` / `.pos`: gains, done. Red `--bad` / `.neg`: losses, Delete. Warnings use the soft yellow box, not red.
- Never hard-code a color in app screens; use the variables. (Printed or saved report pages carry their own copy of the same colors.)

## Text
- Page title `h1` 24 bold · card or section title 17 bold (`h2`, or `<b class="card-title">`) · normal 16 · supporting grey 13 · nothing under 12.
- Big answers (totals, profit): 26–32 bold (`.hero-num`).
- **Bold rule:** bold is for what the reader came for (title, total, profit). If more than two things on a card are bold, nothing stands out.

## Layout
- Cards: white, radius 14, padding 14, 12 between. One job and one title per card.
- Rows (`.rowline`): label left, answer right, thin line between. The answer-row of a list gets a heavier line above it (`.key-row`). Explanation goes in small grey text under the row.
- Top of a screen: title, then one quiet grey line of context. Screens opened from another screen get "← Back" above the title.
- Long or tax-style detail starts folded (`details.fold-card`); the answer comes first.

## Buttons and tap size
- One brown (primary) button per card or screen. Everything else white outlined. A button for a less common shortcut (like Sold in the For sale list) is white outlined, not brown.
- Delete: red text, small, last. Tap targets at least 44px high.

## Empty and warning states
- One plain sentence and one button.

## Printed or saved report pages
- Same colors and sizes. Put the summary first and the long list after it. The coin name column must stay wide enough to read (no 4-line names); put numbers in narrow right-aligned columns; shorten headings and explain in a footnote. Check both the phone view and print width.

## Before a screen ships
1. Compare with the Kennedy page. 2. Normal and Extra-large text. 3. Phone width. 4. Grey text still readable. 5. Same word for the same thing as elsewhere (see `BRAND.md` if words change).
