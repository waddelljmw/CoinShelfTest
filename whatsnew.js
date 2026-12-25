// "What's new": a short list of plain lines per version. Fixes-only versions have no entry and show nothing.
const WHATS_NEW = {
  "0.192.0": [
    "The 2027 Youth Sports quarters are in: Baseball, Golf, Soccer, Softball and Snowboarding.",
  ],
  "0.190.0": [
    "New Terms of use and Privacy note: Options \u203A About this app (at the bottom). The iPhone reminder to add the app to your Home Screen now says Remind me later and comes back after 30 days.",
  ],
  "0.189.0": [
    "The Home search box now says it searches your coins and all US coins. Results show In my collection first, then All US coins (tap one for mintage, key dates and + Add).",
  ],
  "0.188.0": [
    "Tap the big Collection value on Home to see where it comes from: your own values, price list, melt and face value, with the amounts adding up to the total. Tap it again, or anywhere else, to close.",
  ],
  "0.186.0": [
    "The silver Melt Table has a folded Foreign silver section: Maple Leaf, Britannia, Philharmonic, Kookaburra, Libertad, Panda, old Canadian silver coins and bars, plus a weight calculator for any other bar.",
  ],
  "0.185.0": [
    "The gold Melt Table has a gram calculator, and lists Maple Leafs, Krugerrands, Philharmonics, Britannias and gram bars. \"More world coins and bars\" opens Sovereigns, Centenarios, Pandas, Kangaroos and 20 franc coins.",
  ],
  "0.184.0": [
    "A custom coin with no metal weight and no value asks at Save (\"counts at $0\"): Add details or Save anyway. Coins like that also show in Needs attention, with a Value box to fix them.",
    "The \"totals are estimates\" note lists only what is really missing.",
  ],
  "0.183.0": [
    "The Melt Table has a Silver / Gold switch. Gold lists the classic US gold coins and modern gold bullion at today's gold price.",
  ],
  "0.182.0": [
    "A coin's page shows \"Paid $X · Value $Y (+gain)\" in its Purchase card, instead of a gain line under Melt. Options › Coin pages can hide what you paid.",
    "Fill in on a coin's Missing line opens the right section and puts the cursor in the missing box.",
  ],
  "0.181.0": [
    "An empty album spot lists the coins you already own for it, with Put it here. If the design isn't set, it asks to set it as part of the tap.",
    "Swap in also works for a better coin that sits under Also in this album.",
  ],
  "0.180.0": [
    "Add coin: after a coin goes in an album, the next one offers a Same album button. Simple mode now has Kept in on the Add coin form.",
    "+ Add another like this keeps the box, but never the notes. Paid with only carries when Where from is the same.",
  ],
  "0.178.0": [
    "Slabs and graded coins say \"melt only\" when melt is the only value. Home sold results include inherited sales, and a sold inherited coin says \"Inherited · sold Dec 6\".",
    "Home shows Collection and Business stock on separate lines. Business stock lists point to junk lots in My Stacks.",
    "Albums: 1982 copper and zinc holes are labeled, war nickel holes say P and silver (and are offered on a new Jefferson album), key dates have a Key tag.",
    "Restoring onto an empty phone is one button, and Home no longer asks for a backup right after.",
    "Inheritances show their value. The 2026 dime has its own group. The grading guide is now called Visual grading guide.",
  ],
  "0.177.0": [
    "My Stacks adds your Silver and Gold Eagles, Buffaloes and 5 oz quarters (kept in My Coins), so stack ounces match Home.",
    "Stacks, bars and bullion coins show \"Now +$X vs what you paid\".",
    "Each storage box lists albums, loose coins, gold coins and bars with their ounces, then a box total.",
    "Purchases: shipping is shared per coin (a tube of 20 = 20 shares). A coin's own shipping is kept. Older receipts have a Share shipping per item button.",
    "Online dealer is a Where from choice; Options › Spot prices shows the price in use and its date.",
  ],
  "0.176.0": [
    "Sellers: each coin on the For sale list has a Sold button, and a For sale coin's page has Mark as sold and Type a price right by the asking price.",
    "Select many has Put up for sale, and My Coins Select can include your bars and rounds.",
    "Tap the words Seller Mode in Options and it turns on.",
  ],
  "0.175.0": [
    "Search finds more: type Texas or Yellowstone and the coin comes up. Small slips like kenedy or morgen still find the coin, and one letter off asks \"Did you mean Kennedy?\".",
    "The Year box takes 1776-1976 and 1776-2026. Type just 1776 and two buttons let you pick.",
    "Years with several designs ask \"Which design?\" with buttons.",
    "Slab words like 8TF work, the want list box understands 1893-S Morgan, and typing a coin's ID (like #7) puts it first.",
  ],
  "0.174.0": [
    "2009 quarters can now be added: the D.C. and U.S. Territories Quarter, with its six designs as album spots.",
  ],
  "0.173.0": [
    "Fill spots saves in one tap: Save 3 coins. Leaving with spots still ticked asks first.",
    "One tap now adds several separate coins, and from a receipt they all land on it.",
    "Saving an edit offers Undo.",
    "Bars, rounds and junk silver have + Add another like this.",
    "A typed P stays on coins that carry one, like a 1943-P war nickel.",
    "A new box can be saved with no rows or slots. Circulated coins no longer stop you to ask for a metal price.",
  ],
  "0.172.0": [
    "Same as last now remembers Paid with, Kept in and (in Seller Mode) Business, as well as Where from. Tap ✕ to clear one. It forgets after 2 hours.",
    "The date bought is never filled in. Tap Same date as last coin if you want it.",
    "Ticking Circulated now sets Pocket change even when Where from was carried over.",
  ],
  "0.171.1": [
    "1976-S halves and quarters marked Silver Clad now count as 40% silver everywhere: Fill spots, spreadsheet import, several of the same coin, and coins saved before.",
    "Coins put in an album's variety spot (like VDB) with Fill spots now carry that variety.",
  ],
  "0.171.0": [
    "Simple mode keeps My Albums, Storage and What I need in the Menu.",
    "Fix them now opens over Home, so My Coins never stays filtered afterwards.",
    "Picking Simple, Collector or Everything on the first screen no longer mixes up the buttons.",
    "Deleting a box says which albums inside stay in your collection.",
  ],
  "0.170.3": [
    "Photo fill is hidden for now, including the example on Add coin in the demo.",
  ],
  "0.170.2": [
    "Coins dated 1776–1976 or 1776–2026 are now named that way, like the coin itself.",
  ],
  "0.170.1": [
    "Search keeps listing while you type a 1776 date, has a Show all button, and no longer matches the years in album names.",
  ],
  "0.170.0": [
    "On Home, tap See them to list the coins counted at melt.",
  ],
  "0.169.0": [
    "Bicentennial and 250th coins read as they are dated (1776–1976, 1776–2026), and you can search them that way. New Kennedy albums have a 1976-S silver spot.",
  ],
  "0.168.0": [
    "Search gives each variety its own row, and names every design you need or want.",
  ],
  "0.167.0": [
    "Want an upgrade now lets you pick the target grade, and change it later. Tap anywhere on a search result to open it.",
  ],
  "0.166.0": [
    "Search now lists Upgrade wanted, Need and your want list on separate lines, including proof spots and what your type sets still need.",
  ],
  "0.165.0": [
    "In an album, Select coins and tap ★ Want upgrades… to mark them all at once, with Undo.",
  ],
  "0.164.0": [
    "Search shows one line when a coin is on your want list or marked for upgrade, with the most you'd pay.",
  ],
  "0.163.0": [
    "Adding a slab that's already in your list asks first. Search finds cert numbers.",
    "On a Needs card where only the grade is missing, picking it saves and moves on, with Undo.",
    "Coins added from a receipt open ready to fill in, and a half-filled receipt is kept.",
    "Filled yellow now marks the one next step. Before a live price arrives, a dated silver and gold price is used.",
  ],
  "0.162.0": [
    "An asking price you typed stays: suggestions aren't highlighted, and a tapped one has Undo.",
    "Sell together asks for every price. Restore tells you if the phone is out of space.",
    "Coin values off in a view-only file now leaves out values you typed too.",
    "On iPhone, the app asks you to add it to the Home Screen before your first coin.",
  ],
  "0.161.0": [
    "With Seller Mode on, sold coins can move between Personal and Business, one at a time or with Select.",
    "A refund's date can be changed: tap Change date on its line.",
  ],
  "0.160.0": [
    "Help has many more topics, under six headings. Each links to what you might want next.",
  ],
  "0.159.0": [
    "Install app is in the menu, with a picture guide on iPhone.",
  ],
  "0.158.0": [
    "The coin form stays where you are after a pick, instead of jumping to the top.",
    "Send feedback is in the menu: a problem or an idea opens an email.",
  ],
  "0.157.0": [
    "Pocket albums show a short coin name in each pocket.",
  ],
  "0.156.0": [
    "New name, Inside My Coin Collection, and a new app icon. Your coins and old backups work as before. Don't uninstall to get the new icon.",
  ],
  "0.155.0": [
    "The welcome card says Start here and explains where values come from. Help is in the menu, with a new topic: coin, album spot or storage.",
    "Filter: Show results and Clear all stay on screen.",
    "Fill spots: Grade and price fit on narrow phones, and Where from is a dropdown.",
    "The menu shows For sale when something is for sale.",
    "Skipping the walkthrough also closes the empty Add coin box.",
  ],
  "0.154.1": [
    "Switching a coin to Inherited fills the Earlier owner's purchase box right away.",
    "A coin whose purchase info moved there has a button: Not inherited? Make it mine again (with Undo).",
    "Needs Attention: the button says Next until you change something, then Save + next.",
  ],
  "0.154.0": [
    "Inherited coins show the inheritance's date unless you type one (\"Spring 1974\" works too).",
    "Making a coin Inherited moves its price, store and receipt to a new \"Earlier owner's purchase\" box. It's never counted as your cost. Undo puts it back.",
    "Changing an inherited coin back can put that purchase info back as yours.",
    "Stop asking now looks like a button.",
  ],
  "0.153.0": [
    "Needs Attention: for an inherited coin, pick which inheritance (it brings the date). Typing the date still works.",
    "Stop asking > Just the cost, for a coin when you don't know what you paid. Ask again on its page undoes it.",
    "The Needs Attention card is easy to read in dark mode.",
  ],
  "0.152.0": [
    "Options > Needs attention: tick what a coin is asked about (photo, where kept and cert number are new, off to start).",
  ],
  "0.151.0": [
    "Needs Attention: the yellow card says which coin it is and where it's kept, with just the boxes it's missing. Picking a grade saves it.",
    "A bar stays on screen as you scroll, with Save + next.",
    "Stop asking: just the grade, or everything for that coin. Ask again on the coin's page undoes it.",
    "My Coins: Filter and Select sit next to the search box.",
  ],
  "0.150.0": [
    "Mintage numbers now show for Liberty and Indian $2.50, $5 and $10 gold and Liberty and Saint-Gaudens $20 gold, from 1840 on.",
  ],
  "0.149.0": [
    "If the app closes while you are adding or editing a coin, what you typed comes back when you open it.",
    "Delete buttons are smaller and out of the way.",
  ],
  "0.148.0": [
    "A coin that was refunded now shows a Sale history list: sold, refunded and sold again, oldest first.",
    "A sold coin shows which show it was sold at. Mark as sold says when a show filled the date, and warns if the date is before the last refund.",
  ],
  "0.147.0": [
    "Album spot menu is tidier: the same layout for empty and filled spots, with the less used buttons under More. + Add coin offers coins you already have.",
    "A spot says when you own a better coin, with Swap in. Nothing moves until you tap it.",
    "Hold any album spot to tick several, then Add coins fills the empty ones together.",
  ],
  "0.146.0": [
    "Restore with Keep my newer coins no longer brings back coins or albums you deleted for good.",
    "Bags have a Type of bag list. Lockable shows only for a bank deposit bag or other bag.",
  ],
  "0.145.0": [
    "New container kind: Envelope.",
    "The view-only file now leaves out Keeping for names and, unless Sale details is on, refunded sales.",
    "Remove last import keeps any imported coin you changed, however you changed it.",
    "More early silver and gold coins have their melt. A gold or silver coin with no known weight says melt unknown and asks for one, instead of counting at face value.",
    "If a live metal price is far from yours, Home asks which to use.",
    "Set purchase info changes only coins with no price, unless you tick Change all.",
    "Smaller fixes: Fill spots picks Circulated for pocket change, Price paid fills with face value, ID numbers no longer skip, and album names with no number show the coin.",
  ],
  "0.144.1": [
    "Undo after fixing a coin type you typed now puts the coin's title back too, not just the type.",
  ],
  "0.144.0": [
    "Fixing the name of a coin type you typed yourself now offers Undo, which puts the old name, kind and face value back.",
  ],
  "0.143.0": [
    "Half Cent, Large Cent, Flying Eagle, Indian Head (1859-1870), Two-Cent, Three-Cent Nickel and Shield Nickel now show how many were struck, for the years the U.S. Mint book gives cleanly. Coins you already saved are not changed.",
  ],
  "0.142.0": [
    "Gold Dollar (1849-1889) and $3 gold (1854-1889) now show how many were struck, from U.S. Mint records. Coins you already saved are not changed.",
  ],
  "0.141.1": [
    "Select › Purchase info: choosing Pocket change, Coin roll hunting or Bank roll fills a blank Price paid with face value. A price you typed is never changed.",
  ],
  "0.141.0": [
    "A coin never counts below its melt. If melt is higher than the value set, melt is used and the coin page says Melt is higher. Your totals may go up; nothing you saved is changed. Home says how many coins use melt.",
    "Metal prices: a price that jumps more than 40% from the saved one (live or typed) is ignored or asked about first, so a glitch or typo can't change every total.",
  ],
  "0.140.0": [
    "Options › Help: short how-tos for adding coins, albums, boxes, values, backup, selling and Undo.",
    "Demo: start like a new user, then tap See the sample collection at the end.",
  ],
  "0.139.0": [
    "Early coins (before 1892): pick the year and the silver, gold or copper weight fills itself, so melt shows. Coins you already saved are not changed.",
  ],
  "0.138.0": [
    "New coin types: modern commemorative half dollars (silver and clad), $5 and $10 gold commemoratives, and classic commemoratives (1892-1954).",
    "More bullion sizes: Platinum Eagle 1/2, 1/4, 1/10 oz, 2008 Gold Buffalo fractions, First Spouse gold, America the Beautiful 5 oz, 2009 Ultra High Relief.",
  ],
  "0.137.0": [
    "Photos: tap the \u2606 on a photo on the coin page to make it the main photo. Undo puts it back.",
  ],
  "0.136.0": [
    "Compare values: tap Use as main value on a coin page to make one count in your totals. Your old value stays as a compare line; Undo puts it back.",
  ],
  "0.135.0": [
    "Containers: Bag, Tube and Other container are now their own Kind. Pick one and the Look fills itself; Color and Lockable stay.",
  ],
  "0.134.0": [
    "Stacks take gold and platinum too: bars, rounds and bullion coins (1/10 oz = 0.1). Each metal gets its own stack.",
    "Gold notes: pick the number printed on the note (5 = 1/200 oz of gold), its state and year. Melt follows the gold price.",
  ],
  "0.133.0": [
    "Copper coins: pick Red, Red-Brown or Brown (shows as MS-65 RD). Proofs: pick Cameo or Deep Cameo (PR-69 DCAM).",
    "New ticks: In original Mint packaging (OGP) and Toned.",
    "Photos: Use as main picks the photo shown in album spots and lists.",
    "Needs attention: Don't ask again stops a coin from coming back. Ask again on its page undoes it.",
  ],
  "0.132.0": [
    "Restore asks first: keep your newer coins and add the rest (recommended), or use the backup's copy.",
    "A safety copy of your phone is saved before every restore, so you can undo it (Backup > Undo last restore).",
    "iPhone: a one-time tip to add the app to the Home Screen so iPhone keeps your coins.",
  ],
  "0.131.0": [
    "Early U.S. coins added: $3 gold, gold from before 1840, and the earliest dimes, quarters, half dollars and dollars.",
  ],
  "0.130.0": [
    "My Stacks shows your average cost per ounce on each stack (items with a price paid; inherited and Business left out).",
    "What I need search: 1878cc works like 1878 cc, and a mint letter finds only that mint.",
  ],
  "0.129.0": [
    "Add coin starts with What do you have?: type a year and coin (like 1885 CC Morgan), tap the match, and type, year and mint fill in. Grade is outlined next.",
    "Tap a coin from the Home search, then + Add this coin.",
    "A line under Grade shows the value that will be used while Value is empty.",
    "Home's Gain box says what a coin needs to be counted.",
  ],
  "0.128.0": [
    "Add and Edit coin have their own Value section under Purchase details.",
    "Home's Gain counts only coins with both a price paid and a value, and says how many.",
    "The grade Junk now shows as Cull. Nothing saved changes.",
    "Values are called your price list, unless your price file has its own name.",
    "Text size is on the first-run sheet, the visual grading guide link is bigger, and a new inherited coin no longer shows a big Missing banner right away.",
  ],
  "0.127.0": [
    "Value from has your own sources (+ Name a new source…) and Melt, which follows the metal price. Add + Compare another value to see other prices on a coin; only the main Value counts. Load up to 3 price lists on Coin Value and pick which fills blank coins.",
  ],
  "0.126.0": [
    "Want List is now What I need (menu and a button on Home). The Albums tab fills itself from your albums: empty spots show Need, coins you want better show Upgrade. The Lists tab is your want lists, as before.",
    "Edit album has Aim for: pick a grade (like AU-50) and every coin below it, or not graded, shows Upgrade. Inherited coins never do; original coins only with Upgrade original coins too.",
    "Tap the star on a row to move it to Priority at the top. Tap a row for its card: Pay up to, eBay sold, Bought it, Open in album. A price older than 3 months says how old.",
  ],
  "0.125.0": [
    "Tap an album spot, then Something else is in this spot: record a token or other coin that really sits there. It gets an orange ring and the spot still counts as missing.",
    "Take out of album now asks where the coin goes (Loose is picked).",
    "On a proof or mint set: Break up this set makes its coins, splits the cost by value, and offers matching album spots. One Undo.",
    "You can add another blank spot after the same date.",
  ],
  "0.124.1": [
    "Album number Dansco 7181 (Silver Eagles 1986–2021) now fills 36 spots, one per year.",
  ],
  "0.124.0": [
    "Select coins, then Edit one by one: change each, tap Save + next, and the next one opens.",
  ],
  "0.123.0": [
    "On a receipt, Find coins I have can look in one album: tick the coins and add them all at once.",
    "Select coins, then Put on a receipt.",
    "Save + next receipt keeps the date and store.",
  ],
  "0.122.0": [
    "Quick grade: the grades are first. Tap one and the next coin opens.",
    "Fill spots: tap anywhere on a row, and Save stays at the bottom.",
    "The Select bar stays on screen. Albums have Select by grade.",
    "Sell together: price each coin, give one price for the lot, or use asking prices.",
    "After making an album, it offers your loose coins that fit. Nothing moves until you tap.",
    "My Albums has a search box (with 4 or more albums).",
  ],
  "0.121.0": [
    "New known varieties: 1936 quarter Doubled Die, 1955 Franklin Bugs Bunny, 1972 Eisenhower Type 2, 1979-P Anthony Wide Rim, 2000-P Cheerios dollar.",
    "Coin search finds varieties, including the short forms DDO and DDR.",
  ],
  "0.120.0": [
    "7 more album numbers fill in their years: Whitman 9004, 9030, 9000, 9149, 3394, H.E. Harris 2673 and 2674.",
  ],
  "0.119.0": [
    "A Semi-key tag marks 16 well-known dates the Key date rule missed (like the 1893-CC Morgan). Search 1893-CC Morgan to see it.",
  ],
  "0.118.0": [
    "Home shelf: metal boxes show their color, bags look like zip-top bags (you can pick a color), tubes and Other have their own shapes.",
    "Boxes sit 4 to a shelf, level. Sets shows one stack per kind (tap to see them) and your year set holders.",
  ],
  "0.117.0": [
    "Backup is in the menu, with Save to this phone and Send a copy to…. Home shows your last backup.",
    "A new coin never copies Inherited or Gift. What it does copy shows at the top of the form.",
    "Edit from an album spot, + beside Grade, Bag holder, easier Plated and Colorized ticks, Shipping open on receipts.",
  ],
  "0.116.2": [
    "A coin moved to another album no longer says it was original there. Blank spots you move with the arrows stay put. Only coins go in blank spots.",
    "Set for all > Grade fills Not graded coins too, and asks before replacing a grade.",
    "Take out of album now shows on album pages only; Sell together only with Seller Mode on.",
  ],
  "0.116.1": [
    "Create album now says what's missing (like a coin type) instead of doing nothing.",
  ],
  "0.116.0": [
    "Albums can have extra blank spots (New album > More, or + Add a spot > Blank spots). Any coin fits; they don't count in owned.",
    "Edit spots > Move spots: pick several spots and put them after any date, at the start or end, or tap where. Hide several at once. Undo.",
    "Put back in year order undoes your own order. Tap an empty blank spot to add a new coin or one you have.",
  ],
  "0.115.0": [
    "Press and hold a coin (or a filled album spot) to start Select with it ticked. The Select button still works too.",
  ],
  "0.114.0": [
    "Select › Set for all: change grade, Described as, holder, Keeping for, Original to the album, inherited, purchase info or notes on many coins at once, or add them to a want list. One Undo.",
    "Set for all starts on \"Only the blank ones\" and shows what \"Change all\" would replace. Slabbed coins keep their grade and holder.",
    "Original to the album now works for albums you bought, not just inherited ones.",
    "A new bar or round no longer picks up a holder that can't hold it (like a 2x2 flip). Bars can be on an Assay card.",
  ],
  "0.113.0": [
    "Described as: record what the flip or seller says (Circulated, AU, UNC, BU or your own words). It never changes your grade or value.",
    "Slabs can show a plus, like MS-64+. The value still uses MS-64.",
    "Keeping for: mark coins you're holding for someone. They're locked against selling, still count in your totals, and you can filter by them.",
    "Plated and Colorized are now in the coin's problems list (now called Errors, problems and changes).",
  ],
  "0.112.0": [
    "The Home shelf now shows every album: it adds shelves as you need them, and a short last shelf is filled out with plain books.",
    "The Show on Home shelf switch moved to the bottom of the album page, so a stray tap can't hide an album.",
    "New album: the 2019-W and 2020-W quarter spots are now a tick, off unless you want them.",
  ],
  "0.111.1": [
    "Albums are now kept in order by themselves (Auto order): by coin value (cents first, then nickels, dimes, quarters, halves, dollars), then the kind of coin, then the first year. Albums in a series stay together, earliest year first. The Home shelf follows the same order.",
    "To arrange albums your own way, use Reorder albums. Moving one asks to turn Auto order off, and the switch at the top of My Albums turns it back on.",
  ],
  "0.111.0": [
    "Needs Attention: new Back button goes to the coin before, so one wrong Skip doesn't mean starting over.",
    "Quick grade: on an album page, grade the coins that have no grade one at a time. Pick a grade, Save, and the next one opens. There is a visual grading guide link, Back and Skip.",
  ],
  "0.110.0": [
    "Containers: a box can now be Metal (with a color), a Bag, a Tube or Other (you type what it is), and can be marked Lockable (a small lock shows).",
    "Boxes inside boxes: + Container inside on a box page. The box shows how many coins are inside at every level, and a coin's page shows the whole path, like Small bag › Big ziplock › Red box.",
    "Move everything to… on a box page moves all its coins, albums and boxes into another box in one go (fill the empty spots in order, or put them in loose). One Undo.",
    "Deleting a box that sits inside another box moves what was inside up one level instead of out of the box.",
    "A box with numbered spots can also hold loose coins: pick Loose in the box (no spot), or + Add a loose coin.",
    "Junk silver keeps its stack when you put it in a box: Also in a stack under Kept in.",
    "Year set holder: a new kind of box with 5 spots (Half, Quarter, Dime, Nickel, Cent). Tapping a spot fills in the set's year, and the coin type when only one fits. Any coin can go in any spot.",
  ],
  "0.109.0": [
    "Add another like this (on a coin's page) copies the coin's details into a new coin: metal, grade, where from, receipt, notes. Photos and the ID start empty. After you add it, it offers the album spots it could go in, or Not now.",
    "Receipts: + New coin on this receipt opens Add coin filled in with the date, store, where from and paid with, and brings you back to the receipt. A receipt with no store is named Receipt, date. The total line flags coins with no price. The coin's Purchase box now has the Receipt link with a plain date. Spreadsheet import says receipt links aren't kept.",
  ],
  "0.108.0": [
    "Purchases (Menu › Purchases): enter a receipt once with its photo, date, store and the coins on it. Tax splits by price, shipping splits evenly. Each coin shows a Purchase line that opens its receipt.",
    "Before a receipt changes a coin's price, date or store, it shows what will change, and you pick Use receipt info or Keep coin's info for each coin.",
  ],
  "0.107.0": [
    "New albums: when every mint struck the same designs (America the Beautiful, State quarters), each design shows P then D side by side, like the real album page. The 2020 spots now include the W quarters too.",
    "Seller or shop name: type the first letters and names you used before appear in a short list under the box.",
    "Where from: new choices Antique store, Yard sale and Estate sale. Bank roll is no longer offered (use Coin roll hunting); coins already saved as Bank roll keep their label.",
  ],
  "0.106.2": [
    "Adding a coin: Circulated (not graded) now also shows when you pick a design (for example an America the Beautiful quarter). Valuable varieties such as doubled dies still ask for a grade.",
  ],
  "0.106.0": [
    "Needs Attention: a coin kept in an album now shows the album's name on its card; tap it to open the album. \"Needs Attention\" is written with a capital A everywhere.",
  ],
  "0.105.0": [
    "Mint mark: new coins start at Pick a mint when more than one mint made that year (years only Philadelphia made fill in by themselves). Pick No mint mark, P only if the coin shows a P, or the new Can't tell. Any answer clears Needs Attention. Your saved coins aren't changed.",
    "Home: the coins-need-attention line is now a gold Fix them button that starts the Needs Attention run.",
  ],
  "0.104.0": [
    "Adding a coin: Circulated (not graded) and Can't grade this one now sit right above the Grade box. Edit spots shows which spots are filled. Coin type fields in want lists and albums search as you type. The Fix-up list is now called Needs Attention.",
  ],
  "0.103.0": [
    "A coin with no year now shows up in Fix-up, so you can add the year or tick Unreadable. A new switch in Options hides the Share buttons.",
  ],
  "0.102.0": [
    "With Seller Mode on, putting a coin For sale now asks Personal or Business right there, starting on what the coin already is. \"Don't ask again\" still asks for a Personal coin while Seller Mode is on, so nothing slips in as Personal by mistake.",
  ],
  "0.101.3": [
    "Changing a coin's variety back to Regular moves it out of the variety spot to the plain spot. The premium list no longer has eBay links. No empty \"Same as last\" chip. The guide tip closes when you start the next coin. Messages move to the top while a pop-up is open, so they never cover its buttons. Spreadsheet import shows a dash, not face value, for silver and gold coins until metal prices are loaded.",
  ],
  "0.101.2": [
    "The Melt Table is now in the menu, under Coin Value.",
  ],
  "0.101.1": [
    "Spreadsheet import: silver coins valued at melt keep following the silver price, and Undo import also removes the inherited-from names it made.",
  ],
  "0.101.0": [
    "A coin that has a photo now shows it in its album spot.",
  ],
  "0.100.0": [
    "Spreadsheet export and import now keep more: Business or Personal, Inherited from, the album spot variety, and the value of coins worth their melt. Coins whose album is not on the phone are listed in the import message.",
  ],
  "0.99.0": [
    "New Melt table: common silver coins (dimes, quarters, halves, dollars, war nickels) with what each is worth as metal at your silver price. Open it from Home's melt section or from Options > Spot prices.",
  ],
  "0.98.0": [
    "Search any coin now says when you own it: \"You own 2\". Tap it to see where each one is kept and to open your coin.",
  ],
  "0.97.0": [
    "Options now says which kind of file each Load, Import and Restore button takes, and how much room the app and its photos use on your phone.",
    "Tapping an empty album spot while selecting coins now explains why it can't be selected.",
    "Pop-up messages leave faster: about 1.5 seconds, and Undo messages about 5.",
  ],
  "0.96.0": [
    "In My Coins, pick one coin type and a card under the list shows the album spots you are still missing for it.",
    "If you mark the same coin sold in two tabs, the second tab now warns you instead of replacing the first sale.",
  ],
  "0.95.0": [
    "Pocket albums now show what they are worth and which grades are inside, on the album page and on its card in My Albums. Hide values hides the amount.",
  ],
  "0.94.0": [
    "A coin in an album spot now has Move to another album: pick an album that has an empty spot for it. The old spot opens up, and one Undo puts it back.",
  ],
  "0.93.0": [
    "Tapping + on an empty box or pocket spot now also offers a coin you already have, not only a new coin. One Undo.",
  ],
  "0.92.0": [
    "The Filter panel on My Coins can now filter by Where from (for example Inherited or Coin Show). It works together with the other filters and can be saved.",
  ],
  "0.91.0": [
    "Options is tidier: six clear groups, most-used first (Prices and selling, Backup and your data, Reports and sharing, Look and Home, Adding coins, Demo and help). Every section still folds shut, and nothing you saved changes.",
  ],
  "0.90.0": [
    "A brand-new app now starts on Collector (albums, storage, want lists), so the first screens are simpler. You can switch to Everything in Options > How much to show. Existing collections are not changed.",
    "Simple now really hides the selling buttons (For sale, Mark as sold, Business) on a coin's page.",
    "The welcome card has I have a backup file, which opens Backup and restore. New box now says what is missing right inside the form.",
    "Clearer words: album names show properly in Placed in and Delete messages, the Spot price help covers copper per pound, a coin with no price list says No price list loaded yet, and the old photo coming-soon line is gone.",
  ],
  "0.89.0": [
    "Easier to take back: Take off For sale now has Undo, Return unsold coins asks first, and messages stay on screen longer (Undo stays about 15 seconds).",
    "In the demo, See a full sample collection asks before replacing the practice coins you added.",
  ],
  "0.88.1": [
    "Easier to tap: the ⓘ help buttons, folding section bars, back links, menu rows and Close buttons now have comfortable, bigger tap areas.",
    "The star on a coin row has its own space at the right edge, so opening a coin no longer stars it by mistake. The small eBay link under each coin on Coin Value is gone (use Check eBay sold on the coin page).",
  ],
  "0.88.0": [
    "New Text size choice in Options (Normal, Large, Extra large). It works on iPhone too. Long coin names now wrap instead of being cut off at the larger sizes.",
    "Album spots show the grade and spot number bigger, and the small help lines are a little bigger.",
  ],
  "0.86.0": [
    "Want an upgrade now works for every grade (XF-45 goes to AU-50, AU-58 to MS-60, and so on).",
    "Album spots say \u201Cupgrade wanted\u201D or \u201Cwanted\u201D so you can tell them apart. The coin's Upgrade wanted tick and the spot's upgrade want are now the same mark.",
    "When a better coin arrives for a filled spot, the app asks to swap it in and sends the old coin loose, to a box, or for sale.",
    "Changing an album's years and back keeps its variety spots (like the three 1878 Morgan spots).",
  ],
  "0.85.0": [
    "Quick-add pocket change: on Fill spots, everyday coins (clad dimes, quarters and halves, Jefferson nickels from 1946, Lincoln cents from 1959) can be added as Circulated (not graded). No grade needed, valued at face. Silver, proofs, key dates and variety spots still ask for a grade.",
    "New source Coin roll hunting. Pocket change, Coin roll hunting and Bank roll fill Price paid with face value; Gift stays $0. Fill spots remembers your last source and has one-tap source buttons.",
    "Kennedy halves made only for collectors (1970-D, 1987-P, 1987-D, 2002 to 2020) now show an NIFC tag, which means not intended for circulation. Filter has a Not graded choice, and the CSV file now keeps Not graded / Circulated coins.",
  ],
  "0.84.0": [
    "Albums are tidier: tap a filled spot and choose Take out of album (one tap, Undo). Tap an empty spot and Add to want list adds it to that album's own list right away. Deleting an album asks if its want-list coins should go too. A coin put in an album leaves its box slot, and no longer says Holder: Album after it leaves. Album melt says Needs silver price when no price is entered, and the album page shows how many spots are hidden, with a Show button.",
  ],
  "0.83.0": [
    "Album spots are more accurate: a coin added to a variety spot (like 1909 VDB or 1878 7 Tail Feathers) keeps that variety; the 1895 Morgan spot says Proof only and asks for a proof grade; + Add a spot refuses dates and mint marks the series never had; changing a coin's variety moves it to the matching spot; and Hide spot or shortening an album's years asks first when coins sit in those spots.",
  ],
  "0.82.1": [
    "Home now has a Search any coin box. Type a year and coin (like 1916 dime) and you land on the Coins page with the matching coins to look up, Key date first. Tap the small ⓘ next to Key date to see how it's decided. When none of your coins match, it says Not in your coins.",
  ],
  "0.82.0": [
    "Look up any coin: type a date and coin in the Coins search box (like 1916-D dime or 1909 vdb) and tap the row that appears. You get the coin card: mintage, key date flag, melt today, varieties and how many you own, plus Search eBay sold and Add to want list. Nothing is saved until you add it to a want list.",
  ],
  "0.81.0": [
    "Coin card: tap an empty album spot to see a Key date tag for low mintages, the metal and melt today, varieties to look for, and how many of that date you own. Your own coins' pages show the Key date tag, varieties and your count too. Key date here means a very low mintage by the U.S. Mint list, so a few well-known semi-keys may not be tagged.",
  ],
  "0.80.0": [
    "More mintages from U.S. Mint records: Barber, Walking Liberty and Franklin halves (commemoratives taken out), 1964 and 1965 coins by the date on them, and the Seated Liberty series, 3-cent silver and 20-cent pieces. The 1900 Morgan and 1893 quarter numbers no longer count the commemoratives.",
  ],
  "0.79.0": [
    "Mintage now shows even without a price file, for the common US series (cents, nickels, dimes, quarters, Morgan and Peace dollars, trade dollars). It says \"from U.S. Mint records\" and counts coins struck that year. Tap an empty album spot or open a coin to see it. Halves and a few overlap years are not in yet.",
  ],
  "0.78.1": [
    "Fix-up wording: the button now says \"Fix the next coin\", and the Needs info tags read \"Missing: grade, cost. Check the mint mark.\"",
  ],
  "0.78.0": [
    "Fix-up run: on My Coins, open Needs info and tap \"Fix the next coin\". It opens the first coin missing a grade, cost, where from or mint; fill it in, Save, and it jumps to the next one. Skip or Stop any time.",
    "Needs info now also catches coins with no Where from, and US coins with no mint chosen from a year that had D or S mints. Pick P once if it really is Philadelphia. Totals are only marked as estimates for what really changes them.",
    "Gift and Pocket change coins no longer say \"Missing: cost\" (they cost $0), for US and foreign coins alike. The Needs info filter now ends when you leave My Coins.",
    "Search understands you: \"1921 morgan\", \"1950 D\", \"silver\" and \"grandpa\" find coins. Every word must match; a single letter means a mint mark.",
    "Adding coins one after another: Price, Photos and other sections you opened stay open for the next new coin.",
    "Fill spots: if you already own that date loose, it offers to place that coin in the spot instead of adding a second one.",
  ],
  "0.77.3": [
    "Each album now uses only its own want list: filling a spot (any way, including Fill spots) crosses it off that album's list.",
    "Add coin shows what it carried over from your last coin as \"Same as last: Coin Show ✕\", one tap to clear. Fill spots starts with nothing ticked and asks \"Add 12 coins?\" before saving.",
    "Typing is no longer lost: Back no longer wipes your metal prices, and Back on a half-filled coin asks \"Discard this coin?\".",
  ],
  "0.77.2": [
    "Adding missing coins from an album now suggests that album's own want list (or a new one named for it). Two albums of the same coin no longer share one list.",
  ],
  "0.77.1": [
    "Options: \"How much to show\" now folds shut like the other sections and names your current level in its heading. The unfinished Photo fill section is hidden.",
  ],
  "0.77.0": [
    "A box can now be kept in another box or a place you type (Edit box > Kept in), so an album in a cardboard box in the safe shows the whole chain on the coin and box pages.",
    "Rearranged the pull-out drawers? Edit box > Swap two trays: the trays trade places with their coins (same row and slot). One Undo puts it back.",
  ],
  "0.76.0": [
    "Reports now have filters: just coins, just bars, one metal, and switches for Business stock and coins on the way (left out of the insurance report). Two quick buttons: Insurance and Full inventory (everything, with what you paid and where it's kept).",
  ],
  "0.75.0": [
    "New \"Take out of album…\" button when you select coins. The coins go loose (they stay in your collection) or into a box or stack you pick, and one Undo puts them back. Nothing is deleted.",
  ],
  "0.73.0": [
    "On an album, \"Add missing to a want list\" now asks which list (or a new one) and adds every missing coin in one tap. Coins already on the list are skipped. \"Show missing\" still lets you pick one by one.",
  ],
  "0.72.0": [
    "Add coin has small hints: any field can be left blank, Raw and Certified are explained in plain words, and the PCGS photo link sits right under the grade with a line on what it is for.",
    "After your very first coin, the app points you to the + button to add the next one.",
  ],
  "0.71.0": [
    "Value from: say where a value you typed came from (PCGS, NGC, eBay sold, dealer offer, other). It shows on the coin page, the insurance report and in CSV.",
    "Favorites: tap the ☆ on a coin or in the Coins list to star it (Undo is offered). Filter has a Favorites only choice. Favorite is a CSV column too.",
  ],
  "0.70.0": [
    "Search by nickname: wheat penny, steel, VDB, walker, V nickel, war nickel, Buffalo, Mercury, ASE, Bicentennial and more now find the right coin, both when adding a coin and in the Coins list.",
    "A warning (not a block) shows when a year or mint mark was never struck, like a 1922 Lincoln cent with no D.",
    "Choosing Gift or Pocket change as Where from fills Price paid with $0 on a new coin.",
  ],
  "0.69.0": [
    "2026 coins: the five Semiquincentennial quarters (Mayflower Compact, Revolutionary War, Declaration of Independence, U.S. Constitution, Gettysburg Address), the Emerging Liberty dime and the Enduring Liberty half dollar are now coin types. The Roosevelt dime and Kennedy half now end at 2025, so for 2026 pick the new types.",
  ],
  "0.68.0": [
    "Inherited coins: if you change a saved inherited coin's Where from, the app now asks first, because it would lose who and when you inherited it and its value (Keep Inherited undoes the change). Mark as sold only shows on an inherited coin once you tap \u201CI'd like to sell this one eventually\u201D, and it asks once more before the sale form. Nothing you saved is changed."
  ],
  "0.67.0": [
    "Your own values: on the Coin Value page, tap Load your own values and pick a spreadsheet (CSV) of your own numbers. Match the columns, check the preview, then add them. Tap How it works for a blank template. Your coins are not changed, and Undo puts the old prices back."
  ],
  "0.66.0": [
    "Adding a coin: the Year box now comes first, and the coin type list then shows only coins made that year. A new coin needs a year, or tick \u201CUnreadable / too worn\u201D if you can't read it (a token or medal can also tick \u201CNever had a date\u201D). Coins you already saved are not changed.",
  ],
  "0.65.0": [
    "Price list prices are no longer inside the app's public files. They stay on your phone. To move them to another phone, tap Save price file on the Coin Value page, then Load a price file on the other phone. Your coins and values here are unchanged.",
  ],
  "0.63.0": [
    "Fix a typo in a coin type you typed yourself: open the coin, tap Edit, and change its name, kind or face value. The ID number, photos and where it is kept stay. Coin types from the list still can't change.",
  ],
  "0.61.0": [
    "The Back button now closes just the pop-up you are in (like the ⓘ help) and keeps what you typed. Back after + in an album returns to the album.",
  ],
  "0.60.0": [
    "New coin types on Add coin: half cent, large cent, two-cent, three-cent (silver and nickel), half dimes, Capped Bust and Seated Liberty coins, twenty-cent, Trade dollar, Westward Journey nickels (2004–05) and American Innovation dollars. They have no price list values yet. For anything else, pick Medal, token or foreign coin.",
  ],
  "0.59.0": [
    "Price list prices are now kept on this phone with your coins, and go into your backups. the Coin Value page shows a line saying your prices are on this phone. Your values stay the same.",
  ],
  "0.58.0": [
    "Mercury dimes now have price list values.",
  ],
  "0.56.0": [
    "Pocket albums: on My Albums, tap New pocket album for an album with flips or capsules. Pick pages, pockets across and pockets down; any coin can go in any pocket. It has page tabs, a spine color (black too) and Kept in, and shows on the Home shelf.",
  ],
  "0.55.0": [
    "Junk silver: on Add coin, pick Junk silver, choose 90%, 40% or 35%, and type the face value (like $20 of dimes). The silver ounces are worked out for you.",
    "Cardboard boxes: a new cardboard box starts with numbered spots off, so no rows or slots are needed. You can still switch them on.",
    "Counts agree: the Needs info line on Home opens a list with the same coins it counted, and Home's Coins box is now called Items counted, with a note on My Coins when the numbers differ.",
    "Can't grade this one: for common worn coins, so they stop showing under Needs info.",
    "Insurance report: pick the order (type, year, value or where kept). It now shows CAC stickers and who you inherited a coin from.",
    "Home hides Cost and Gain when everything you own is inherited. An inherited coin has an \"I'd like to sell this one eventually\" note. Deleting a coin now asks first (Undo stays).",
  ],
  "0.54.0": [
    "Sell together: pick two or more coins with Select, tap Sell together, and sell them as one order. One buyer, order number, tracking number, shipping charge and fee for the whole order; each coin keeps its own price. A coin's page shows its order, with Refund whole order.",
    "Profit now reads the same everywhere: Sales (coins only), Shipping charged on its own line, Profit before show costs and Profit after show costs. The Sold here list on a show shows the date, and shipping on its own small line.",
    "Show costs follow the kind of show: a stream gets Supplies, Equipment and Subscriptions, a coin show keeps Table fee, Gas, Hotel and Food, and a visit has an Entry fee. Old amounts stay.",
    "Add coin: Where from \u2192 Coin Show lets you pick the show, and the show day fills in Date acquired. A show page lists what you bought there.",
    "Options: usual shipping you charge fills in on each sale, a Fees last checked date, and a Shows only switch for people who visit shows but don't sell.",
    "The coins spreadsheet has Business / Personal, Show and Bought at show columns. The sales spreadsheet has Buyer, Order number and Tracking number.",
  ],
  "0.53.0": [
    "Refund or cancel: on a sold coin, this puts it back in stock but keeps the sale on record as Refunded. The fees and shipping you paid still count as costs in your reports. Move back to collection is still there for real mistakes.",
    "Adding a coin with Quantity above 1: choose whether the price is each or for the whole lot, and see the total as you type.",
    "Set asking price for all now has a Suggested button (never below your cost plus 10%), and you can use it from Select on any Business coins that are for sale.",
    "Paid with starts blank on a new sale (it stays the same only within one show). A Check # box appears when you pick Check.",
    "Black is now a box and spine color. The album quick list has Tick all and Untick all and one visual grading guide link. Every Kept in list ends with + Add storage. The guide bubble is easier to read.",
  ],
  "0.50.0": [
    "New album: choose \u201CAlready has coins in it\u201D and a quick list opens with every spot ticked. Untick the empty holes, pick a grade for each coin, and save them all at once. Undo removes the whole batch.",
    "On any album page, \u201CFill spots\u201D does the same for the spots that are still empty. Price goes on each row, or enter one total for the album and it is split across the coins.",
    "Add coin is in a calmer order: coin, grade, price and where from, where it is kept, then Notes. Everything else is under \u201CMore details\u201D.",
  ],
  "0.49.2": [
    "Renumber my coins never hands out a number that is already on any flip, and running it again changes nothing.",
    "Undo after a renumber keeps any ID you typed since. Restoring a backup made before a renumber brings every ID back.",
  ],
  "0.49.1": [
    "Renumber my coins: the Undo is now a button that stays in Options > Coin ID style (it used to be a pop-up that vanished after a few seconds).",
  ],
  "0.49.0": [
    "Options > Coin ID style: keep the app's codes, use your own letters, use one running number (like JW-1050), or turn automatic IDs off. Changing it only affects coins you add from now on.",
    "Any label can now be typed as a coin's ID (like A17 or Box 3 #17). Spreadsheet import reads an ID column, and an optional \u201CRenumber my coins\u201D keeps each coin's old ID (with Undo). The spreadsheet export now puts the everyday columns first and leaves out empty ones."
  ],
  "0.48.0": [
    "Empty album spot: new \u201CPut a coin I already have here\u201D lists your coins of that type, year and mint that are not in an album yet. Tap one to place it (Undo is offered).",
    "Options: \u201CSuggest an idea\u201D sits next to Report a problem. The U.S. Mint is now a place you can buy from, and Options > How much to show lists all three levels. The update bar now sits at the top so it never covers Save."
  ],
  "0.47.0": [
    "New: how much to show. Options now starts with Simple, Collector or Everything. Simple keeps just coins, My Coins and Coin Value. Your app stays on Everything unless you change it, and switching never changes or loses anything you saved."
  ],
  "0.46.0": [
    "New app, new look at the start: an empty app now opens with a welcome card. Start your collection, or try the sample coins.",
    "Optional one-minute guide to adding your first coin (also in Options, \u201CGuided first coin\u201D). Skip it any time.",
    "Tap the small \u24D8 next to a hard word (Melt value, Spot price, Price list, Raw / Slab, Seller Mode, Snapshot, Details coin) for a one-line meaning."
  ],
  "0.45.0": [
    "Change many coins at once: tap Select (on My Coins, an album page or a box page), pick coins, then \u201CSet purchase info\u201D to fill in date, where from and price for all of them. Split a total evenly if you like. One Undo puts everything back.",
    "The Update button now always installs the newest version, and the Missing list has Select all at the top too."
  ],
  "0.44.0": [
    "Asking price now has three suggestions: price list, melt, and your cost plus a minimum markup. The highest is highlighted, so it never goes below what you need. Set the minimum markup in Options.",
    "Reports: \u201CTax records\u201D saves a year-end list of every sale (cost, fees, gain, held over a year, inherited) for your tax preparer. Not tax advice."
  ],
  "0.43.0": [
    "A coin can be on several want lists at once, each with its own grade. Album spots and the Want List show \u201Cwanted \u00D72\u201D; tap it to see which lists.",
    "Album page: \u201CAdd missing to a want list\u201D suggests a list for that coin type, or makes a new one.",
    "On a filled album spot, \u201CWant an upgrade\u201D adds the next grade up.",
    "Want List has a new section for albums you want to buy."
  ],
  "0.42.0": [
    "Home shows an amber line when some coins need info (grade, cost or date inherited); tap it to see them.",
    "Totals say \u201Cestimate*\u201D until those coins are filled in.",
    "Options has an Inheritances list: who, when, earlier owners. Inherited coins use your default one.",
    "In My Coins, Select \u203A Mark inherited\u2026 fixes many coins at once."
  ],
  "0.41.0": [
    "The Save button now stays at the bottom of the screen while you fill in a coin.",
    "After you delete or sell a coin, you land back where you came from (like your album).",
    "New album: type a few letters to find the coin type, and the name is suggested in gray.",
    "An album can be marked Inherited; coins you add from it start as Inherited."
  ]
};
const verNum = (v) => String(v).split(".").reduce((n, x) => n * 1000 + (+x || 0), 0);
// Entries newer than the last version he saw, up to this one (newest first).
function newSince(seen) {
  return Object.keys(WHATS_NEW).filter((v) => verNum(v) <= verNum(APP_VERSION) && verNum(v) > verNum(seen || "0")).sort((a, b) => verNum(b) - verNum(a));
}
function whatsNewHtml(vs) {
  return vs.map((v) => `<h3 style="margin:10px 0 4px">Version ${esc(v)}</h3><ul style="margin:0 0 6px;padding-left:20px">${WHATS_NEW[v].map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`).join("");
}
function openWhatsNew(all, vsGiven) {
  const vs = vsGiven || (all ? Object.keys(WHATS_NEW).sort((a, b) => verNum(b) - verNum(a)) : newSince(settings().seenVersion));
  if (!vs.length) { if (all) toast("Nothing new to show yet."); return; }
  openSheet(`<div class="sheet-head"><h2>What's new</h2><button class="x" data-act="closeSheet" aria-label="Close">✕</button></div>${whatsNewHtml(vs)}<div class="btn-row"><button class="btn primary" data-act="closeSheet">Got it</button></div>`);
}
// Once after an update. A first-ever start (no coins, nothing seen) just records the version.
function maybeShowWhatsNew() {
  if (store.mode === "snapshot" || store.mode === "loading" || /[?&]demo/.test(location.search)) return;
  const s = settings(), seen = s.seenVersion;
  if (seen === APP_VERSION) return;
  const fresh = !seen && !allCoins().length;
  const vs = newSince(seen);
  saveSettings({ seenVersion: APP_VERSION });
  if (!fresh && vs.length) openWhatsNew(false, vs);
}
