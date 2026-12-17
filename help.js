// Step 53h: Options › Help. Every topic's words live here, once (a later "Show me" reads the same steps).
// A heading is one list: moving a topic is moving its line. Plain words; each step names the real buttons.
// Topic: [id, title, steps (quickest way first, max 5), also (other ways and notes), next (max 3 ids, likeliest first)]
const HELP = [
  ["Getting started", [
    ["install", "Keep the app on your phone", [], [], ["backup", "addcoin"]], // the words are installStepsHtml() in pwa.js
    ["fit", "How coins, albums and storage fit together", ["A coin is the thing you own. Add it once.", "An album spot is a labeled hole in one of your albums. A coin can fill it.", "Storage is a box, bag or tube that holds coins.", "A coin is in one place at a time. Moving it never makes a second copy."], [], ["storage", "album", "addcoin"]],
    ["sample", "Try the sample collection", ["Open Menu ☰ › Options.", "Open Try the demo.", "Tap Try the demo.", "Look around. Nothing you do there is saved, and your own coins are not touched."], [], ["addcoin", "search"]],
    ["update", "Update the app", ["When the Update now bar shows, finish what you are typing.", "Tap Update now. Your coins stay where they are."], ["To see what changed: Menu ☰ › Options › What's new."], ["backup"]],
    ["textsize", "Make text bigger and other settings", ["Open Menu ☰ › Options.", "Open Text size.", "Tap the size you want."], ["Show less or more of the app: Options › How much to show.", "Change the look of Home: Options › Shelf style, Home shelf and Show on Home."], ["addcoin"]],
  ]],
  ["Adding coins", [
    ["addcoin", "Add a coin (and photos)", ["Tap the round + button.", "Tap US coin (or the kind of thing you have).", "Type the year, then pick the coin type.", "Add what you know: grade, price. A photo goes under More details › Photos.", "Tap Add coin."], ["Another one like it: on the coin's page, tap + Add another like this.", "In a slab (a sealed grading holder)? Under Grade tap Certified, pick the grading company, then type the grade and cert number from the label."], ["finish", "movecoin", "album"]],
    ["pocket", "Add pocket-change coins fast", ["Tap + and then US coin.", "Type the year and pick the coin type.", "Turn on Circulated (not graded). The coin counts at face value.", "Tap Add coin."], ["The switch shows for everyday coins that have no grade yet.", "Where from fills in as Pocket change if it was blank."], ["addcoin", "movecoin"]],
    ["bullion", "Bullion, bars and stacks", ["Tap + and then Bar, round, gold note or other bullion.", "Pick what it is and the metal.", "Type the weight. The app works out the pure metal.", "Tap the Save button at the bottom. It goes in a stack."], ["Old silver coins by face value: + › Junk silver.", "See your stacks: Menu ☰ › My Stacks."], ["values", "movecoin"]],
    ["purchase", "Log a purchase and receipt", ["Open Menu ☰ › Purchases › + New purchase.", "Fill in the date, the receipt total and where from.", "Tap 📷 Receipt photo if you have the receipt.", "Tap 🔍 Find coins I have, or + New coin on this receipt.", "Tap Save."], ["Many receipts in a row: tap Save + next receipt.", "For one coin: Edit › Purchase details › 🧾 Add to a purchase."], ["taxship", "finish"]],
    ["taxship", "How tax and shipping are split", ["On a purchase, open Tax, shipping… and type the coins' part only.", "Tax is split by price: a dearer coin carries more of it.", "Shipping is shared per coin, counting quantity: a tube of 20 rounds carries 20 shares. A coin that has its own shipping (like eBay's per-coin shipping) keeps it. An older receipt shared per line; open it and tap Share shipping per item to change it (with Undo).", "Any spare pennies go to the last coin, so it adds up exactly."], ["Leave tax blank if there was none."], ["purchase"]],
    ["inherit", "Inherited, or keeping for someone", ["When you add a coin or album, tap Inherited (or tick This album was inherited). The first time, type who and when.", "Already saved it? Open the coin, tap Edit, and under Where from tap Inherited.", "Keeping for someone: type who it is for in Keeping for, then tap Save changes. Either one is locked against selling by accident."], ["Many at once: My Coins › Select, tick them, then Set for all…", "Your list of inheritances: Options › Inheritances."], ["finish", "backup"]],
    ["finish", "Finish coins with missing info", ["On Home, tap the line that says coins need attention.", "Fill in the yellow boxes you know.", "Tap Next, or Save + next once you change something."], ["Skip one for now, or tell the app to stop asking about it.", "Choose what you are asked about: Options › Needs attention."], ["addcoin", "values"]],
  ]],
  ["Finding and checking coins", [
    ["search", "Search any coin", ["Tap the search box on Home.", "Type a year, a name or both.", "Tap a coin under All US coins to see its facts, or find yours under In my collection."], ["You can also search from Menu ☰ › My Coins › Search your coins. Coins you own show under In my collection.", "Narrow the list with Filter, for example to one album or one metal."], ["keydate", "values"]],
    ["keydate", "Is it a key date?", ["Type the coin in the search box on Home.", "Look for the Key date or Semi-key tag.", "Tap ⓘ next to the tag to see what it means."], ["These are the app's own rules, not anyone's official list."], ["search", "grade"]],
    ["values", "Values, melt and totals", ["Open a coin. Its page shows what it counts as.", "To set your own value: tap Edit, open Value, type it and save.", "Melt needs metal prices: Options › Spot prices.", "Home and Menu ☰ › Coin Value add it all up.", "Silver total: Home › Melt Value by Metal."], ["Menu ☰ › Melt Table shows melt by coin, silver or gold.", "With no value typed, the app uses your own price list if you loaded one, then melt, then face value."], ["grade", "backup"]],
    ["grade", "What grade is my coin?", ["Grade means how worn a coin is.", "Open Menu ☰ and tap the Visual grading guide item.", "Tap Open visual grading guide there. Compare your coin with the website's photos.", "Pick the closest grade on your coin. A best guess is fine."], ["Not sure? Leave it blank, or tick Circulated (not graded) for everyday coins. You can add it later.", "In a slab (a sealed grading holder)? Under Grade tap Certified, pick the grading company, then type the grade and cert number from the label."], ["finish", "values"]],
  ]],
  ["Storage and lists", [
    ["storage", "Set up your storage", ["Open Menu ☰ › Storage › + New box.", "Type a name, like Black box 1.", "Pick the Kind: storage box, display box, bag, tube or other.", "Tap Add box."], ["On a coin, Kept in says where it is.", "A box can sit inside another box: pick Kept in on the box."], ["movecoin", "album"]],
    ["album", "Put coins in an album", ["Open Menu ☰ › My Albums › + New album and pick your album.", "Tap an empty spot.", "Tap ＋ Add coin."], ["Many spots at once: use Fill spots.", "The app never puts a coin in an album on its own."], ["lists", "movecoin"]],
    ["movecoin", "Move a coin", ["Open the coin and tap Edit.", "Open Holder and Kept in.", "Pick the new place under Kept in.", "Tap Save changes."], ["Several at once: My Coins › Select, tick them, then Move to…"], ["storage", "undo"]],
    ["lists", "Want, missing and upgrade lists", ["Open Menu ☰ › What I need.", "Albums tab: Need means an empty spot. Upgrade means you would like a better one. The app works these out.", "Lists tab: coins you add yourself, with + Add a coin you're looking for."], ["Filled spot you want to improve: tap the spot, then ★ Want an upgrade.", "On an album page, Show missing lists the empty spots.", "Set a goal grade for a whole album: Edit album › Aim for.", "Separate lists: tap + New list."], ["album", "search"]],
    ["swap", "Swap in a better coin", ["Open the album and tap the spot that holds the coin.", "If you own a better one, the spot says so. Tap Swap in.", "The old coin stays in your collection. Undo is there if you change your mind."], ["Filled spot you want to improve: tap it, then ★ Want an upgrade."], ["lists", "album"]],
    ["showlist", "Take my want list to a show", ["Open Menu ☰ › What I need.", "Tap the Lists tab, then your list. The Albums tab shows empty spots.", "Keep the phone handy at the show. Tap a line to see its details."], ["A print view comes after testers."], ["lists", "search"]],
  ]],
  ["Selling", [
    ["seller", "Turn on Seller Mode", ["Open Menu ☰ › Options.", "No Seller Mode there? Open How much to show and pick Everything.", "Open Seller Mode.", "Turn the Seller Mode switch on."], ["Turning it off hides the tools. Nothing is deleted."], ["forsale", "dealer", "reports"]],
    ["forsale", "Mark coins for sale and price them", ["Open the coin.", "Tap For sale (then Yes, for sale if asked).", "To price it: tap one of the suggested prices, or Type a price…."], ["See them all: Menu ☰ › For sale.", "Changed your mind: Take off For sale."], ["sell", "dealer"]],
    ["sell", "Sell a coin", ["Open the coin.", "Tap Mark as sold.", "Fill in the price and any fees.", "Tap Mark sold."], ["Several of the same? Mark as sold asks how many.", "Several to one buyer (Seller Mode): My Coins › Select, tick them, then Sell together…", "Simple mode hides these buttons."], ["reports", "refund"]],
    ["dealer", "Your dealer case and coin shows", ["Turn on Seller Mode.", "Make a case: Menu ☰ › Storage › + New box, Kind Dealer case.", "Open the case and tap a + spot to add a coin.", "Add a show: Menu ☰ › Shows › + New show."], ["After a show, Return unsold coins puts them back where they were."], ["sell", "reports"]],
    ["refund", "Refund a sale", ["Open the sold coin.", "Tap Refund or cancel.", "The coin comes back to your collection. The sale stays on record as Refunded."], ["Marked sold by mistake? Tap Move back to collection."], ["sell", "reports"]],
    ["reports", "Sales reports", ["Turn on Seller Mode.", "Open Menu ☰ › Sales Reports.", "Tap Month, Quarter or Year. ◀ and ▶ move back and forward.", "Save it as a spreadsheet (CSV) or a printable page."], [], ["dealer", "backup"]],
  ]],
  ["Backups and keeping coins safe", [
    ["backup", "Back up your coins", ["Open Menu ☰ › Backup.", "Tap Save to this phone, or Send a copy to… for a second place.", "Keep a copy somewhere safe, such as Google Drive or an email to yourself."], ["To get coins back: Menu ☰ › Backup › Choose backup file. It asks before it changes anything."], ["undo", "install"]],
    ["undo", "Undo a mistake", ["Tap Undo right after the change. It stays for a few seconds.", "Deleted a coin? Open Menu ☰ › Options › Recently deleted.", "Tap Restore."], ["Restored the wrong backup: Menu ☰ › Backup › Undo last restore."], ["backup"]],
  ]],
];
const HELP_TOPICS = HELP.flatMap(([, list]) => list);
const helpTopic = (id) => HELP_TOPICS.find((t) => t[0] === id);
function helpBodyHtml([id, , steps, also, next]) {
  const main = id === "install" ? installStepsHtml() : `<ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
  return `${main}${also.map((a) => `<p class="small"><b>Also:</b> ${esc(a)}</p>`).join("")}${next.length ? `<div class="help-next"><div class="small muted">Next, you might want to:</div>${next.map((n) => `<button type="button" class="link-btn" data-act="helpGo" data-v="${n}">${esc(helpTopic(n)[1])} ›</button>`).join("")}</div>` : ""}`;
}
const helpHtml = () => `<h2 data-key="help">Help: how to…</h2><div class="card"><p class="small muted">How to use ${APP_NAME}.</p>${HELP.map(([head, list]) => `<h4 class="help-head">${esc(head)}</h4>${list.filter(([id]) => id !== "install" || typeof installStepsHtml === "function").map((t) => `<details class="help-q" data-help="${t[0]}"><summary>${esc(t[1])}</summary><div class="help-a">${helpBodyHtml(t)}</div></details>`).join("")}`).join("")}
  <button type="button" class="btn block" data-act="openFeedback">Send feedback</button></div>`;
Object.assign(actions, {
  helpGo: (el) => { // a "Next" link: close this topic, open that one and bring it into view. No redraw.
    const from = el.closest("details.help-q"), to = document.querySelector(`details.help-q[data-help="${el.dataset.v}"]`);
    if (!to) return;
    if (from && from !== to) from.open = false;
    to.open = true;
    to.scrollIntoView({ block: "start" });
  },
});
