# Builds the tester kit PDFs. Put the two links below, then: python3 testerkit/build.py OUTDIR
import pathlib, subprocess, sys, tempfile
TEST_LINK = ""    # private test copy (step 4b)
SURVEY_LINK = ""  # Google Form (made before testers)
HERE = pathlib.Path(__file__).resolve().parent
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
NAME = "Inside My Coin Collection"
img = lambda n: (HERE / "img" / n).as_uri()

def slot(link, label):
    return f'<a class="slot" href="{link}">{link}</a>' if link else f'<span class="slot empty">{label} goes here</span>'

CSS = """
@page{size:letter;margin:0}
*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:12.5pt/1.4 'DejaVu Sans',Arial,sans-serif;color:#2b2118}
.page{width:8.5in;height:11in;padding:.55in;background:#faf6ef;position:relative;overflow:hidden;page-break-after:always}
.hero{margin:-.55in -.55in .3in;padding:.45in .55in .35in;background:#1c1a18;color:#fff;border-bottom:7px solid #b8862b;display:flex;gap:.25in;align-items:center}
.hero img{width:1.15in;height:1.15in;border-radius:18px}
h1{font-size:24pt;line-height:1.15}.hero p{color:#e8c77a;margin-top:6px}
h2{font-size:15pt;color:#6b4a12;margin:14px 0 6px;border-bottom:2px solid #e3d2ac;padding-bottom:3px}
ul,ol{padding-left:20px}li{margin:3px 0}
.box{background:#fff;border:2px solid #d9c18b;border-radius:12px;padding:10px 14px;margin:10px 0}
.warn{border-color:#b5561f;background:#fff4ea}.dark{background:#3d2a1a;color:#fff;border-color:#b8862b}.dark b{color:#f0d08a}
.slot{font-weight:bold;word-break:break-all}.empty{display:inline-block;border:2px dashed #b5561f;color:#b5561f;border-radius:8px;padding:3px 10px}
.cols{display:flex;gap:.22in}.cols>div{flex:1;min-width:0}
.shot{display:block;margin:6px auto;border:2px solid #cbb78a;border-radius:12px;max-width:100%}
.facts{display:flex;gap:.15in;margin:12px 0}.facts div{flex:1;background:#fff;border:2px solid #d9c18b;border-radius:12px;text-align:center;padding:9px 4px;font-size:11pt}.facts b{display:block;font-size:15pt;color:#8a5f14}
.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:.17in}.grid div{background:#fff;border:2px solid #d9c18b;border-radius:14px;padding:14px 8px;text-align:center;font-size:11pt;min-height:1.55in}.grid i{display:block;font-style:normal;font-size:30pt;line-height:1.3}.grid b{display:block}
ul.todo{list-style:none;padding-left:4px}
.num{position:absolute;bottom:.25in;right:.55in;font-size:9pt;color:#8c7a5c}
"""

def doc(pages):
    return "<!doctype html><meta charset=utf-8><style>" + CSS + "</style>" + "".join(
        f'<section class="page">{p}<div class="num">{NAME} · test version · {i} of {len(pages)}</div></section>' for i, p in enumerate(pages, 1))

def hero(title, sub):
    return f'<div class="hero"><img src="{img("icon.png")}"><div><h1>{title}</h1><p>{sub}</p></div></div>'

LETTER = hero("Thank you for testing", NAME) + f"""
<p>Thank you for giving this a try. <b>{NAME}</b> is a phone app that keeps track of <b>what coins you own and where they are kept</b>: albums, boxes, bags, or loose.</p>
<div class="facts"><div><b>About 30 min</b>in total</div><div><b>No deadline</b>when you can</div><div><b>No coins needed</b>use the sample collection</div></div>
<h2>What to know</h2>
<ul><li><b>This is a test version.</b> Things may break. That is what we want to find.</li>
<li><b>Values:</b> the app fills in melt value (what the metal is worth). Any other value is one you type, from whatever price source you trust.</li>
<li><b>Your coins stay on your phone.</b> No account. The app never uploads them and doesn't use your location.</li>
<li><b>Please don't share the link yet.</b> It is a private test copy.</li></ul>
<h2>Three steps</h2>
<ol><li>Open the private link and add the app to your Home Screen.</li><li>Try a few things (the guide has a short list).</li><li>Answer a 5 minute survey.</li></ol>
<div class="box">Your private test link:<br>{slot(TEST_LINK, "Private test link")}</div>
<div class="box dark"><b>Found a problem or have an idea?</b><br>In the app: Menu ☰ › Send feedback, any time. Don't save it for the survey. A screenshot helps.</div>
<p style="margin-top:14px">Thank you. Honest answers help the most.</p>"""

G1 = f"""<h2 style="margin-top:0">1. Open the link and keep the app on your phone</h2>
<p>{slot(TEST_LINK, "Private test link")}</p>
<div class="cols"><div><h2>iPhone (Safari)</h2><p><b>Do this before adding coins.</b></p><img class="shot" style="max-height:4.7in" src="{img("iphone.jpg")}"></div>
<div><h2>Android (Chrome)</h2><p>Tap <b>Install app</b> if you see it. If not:</p><img class="shot" style="max-height:4.7in" src="{img("android.jpg")}"></div></div>
<p>From now on, open the app from its new icon so your coins stay safe.</p>
<h2>2. Your coins stay on your phone</h2>
<ul><li>No account, nothing about your coins is uploaded, no location.</li>
<li>The app goes online for updates and metal prices. Once opened, it also works without internet.</li></ul>"""

G2 = """<h2 style="margin-top:0">3. Don't lose your coins</h2>
<div class="box warn"><b>Back up:</b> Menu ☰ › Backup › Save to this phone.<ul>
<li>Weekly, and after adding or changing many coins. The app will remind you.</li>
<li>Before deleting the icon or clearing browser data.</li>
<li>iPhone can clear data for pages that are not on the Home Screen.</li></ul></div>
<h2>4. Updates</h2><p>When the <b>Update now</b> bar shows, finish what you are typing, then tap it. Your coins stay.</p>
<h2>5. Stuck?</h2><p><b>Menu ☰ › Help</b></p>
<h2>6. Try these first</h2><ul class="todo">
<li>☐ Set up your storage (albums, boxes, bags, the way you really keep coins)</li>
<li>☐ Add a few coins (a photo is optional)</li>
<li>☐ Fill an album spot</li>
<li>☐ Use <b>Search any coin</b></li>
<li>☐ Back up</li></ul>
<h2>7. If you have time</h2><ul class="todo">
<li>☐ Add pocket-change coins fast</li>
<li>☐ Mark a coin you still need, then open <b>What I need</b></li>
<li>☐ Inherited coins, or keeping some for someone? Mark one</li>
<li>☐ Check your totals on the first screen</li>
<li>☐ Move a coin to another spot or box</li></ul>
<div class="box dark"><b>SELLERS</b> (pawn shop, online or live selling): turn on Seller Mode (Menu ☰ › Help shows how), mark a few coins for sale, sell one, check your sales report.</div>"""

G3 = f"""<div class="cols"><div><h2 style="margin-top:0">Your first coin</h2><p>Tap the round <b>+</b> button.</p><img class="shot" style="max-height:4.6in" src="{img("addcoin.jpg")}"></div>
<div><h2 style="margin-top:0">8. Send feedback</h2><p><b>Menu ☰ › Send feedback</b> (bottom of the menu).</p><img class="shot" style="max-height:4.6in" src="{img("menu.jpg")}"></div></div>
<p>It opens an email with the app version and phone type filled in. Don't wait for the survey. A screenshot helps.</p>
<h2>9. Survey (about 5 minutes)</h2><p>At the end: {slot(SURVEY_LINK, "Survey link")}</p>
<h2>10. Please don't share the link</h2><p>It is a private test copy.</p>
<h2>11. Keeping your coins later</h2><p>Test-copy coins don't move to the public app by themselves. In the test copy: <b>Backup › Save to this phone</b>. In the public app: <b>Backup › Choose backup file</b>.</p>"""

TILES = [("📷","Photos","of your coins"),("🔍","Search","any coin"),("⭐","Key dates","spot the scarce ones"),("⚖️","Melt value","what the metal is worth"),("📒","Albums","fill the spots"),("📦","Boxes and bags","know where it is"),("🧱","Bullion","bars and stacks"),("🧾","Receipts","log purchases"),("📝","Need lists","want and upgrade"),("🎁","Inherited","hard to sell by accident"),("🏷️","Seller Mode","for sale and sales"),("💾","Backups","keep coins safe")]
BACK = hero("What else it can do", "No need to try these") + '<div class="grid">' + "".join(f"<div><i>{i}</i><b>{t}</b>{s}</div>" for i,t,s in TILES) + '</div><p style="margin-top:18px;text-align:center">Each one has a how-to in <b>Menu ☰ › Help</b>.</p>'

for fname, pages in (("Tester-welcome-and-guide.pdf", [LETTER, G1, G2, G3, BACK]),):
    h = pathlib.Path(tempfile.mkdtemp()) / "kit.html"
    h.write_text(doc(pages), encoding="utf-8")
    subprocess.run(["google-chrome", "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={OUT/fname}", h.as_uri()], check=True, capture_output=True)
    print(OUT / fname)
