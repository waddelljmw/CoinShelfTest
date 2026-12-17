/* Terms and Privacy: the words live in terms.html and privacy.html (plain pages that also open before sign-in).
   The app shows the same text in a pop-up by reading those pages, so there is one copy to keep up to date. Nothing here touches coin data. */
const LEGAL_PAGES = { terms: ["Terms of use", "terms.html"], privacy: ["Privacy note", "privacy.html"] };
function legalLinks() {
  return `By continuing you agree to the <button class="link-btn" data-act="openLegal" data-k="terms">Terms</button> and <button class="link-btn" data-act="openLegal" data-k="privacy">Privacy note</button>.`;
}
async function openLegal(k) {
  const [title, file] = LEGAL_PAGES[k] || LEGAL_PAGES.terms;
  let body = "";
  try {
    const r = await fetch(file); if (!r.ok) throw new Error("x");
    const m = (await r.text()).match(/<main id="legal">([\s\S]*?)<\/main>/); if (!m) throw new Error("x");
    body = m[1].replace(/<h1>[\s\S]*?<\/h1>/, "");
  } catch (e) { body = `<p>Couldn't load this page. Connect to the internet and try again.</p>`; }
  const other = k === "terms" ? "privacy" : "terms";
  openSheet(`<div class="sheet-head"><h2>${title}</h2><button class="x" data-act="closeSheet" aria-label="Close">\u2715</button></div>
    <div class="legal-text">${body}</div>
    <div class="btn-row"><button class="btn" data-act="openLegal" data-k="${other}">${LEGAL_PAGES[other][0]}</button></div>`);
}
const LEGAL_SHORT = "\u00A9 2026 J Waddell \u00B7 Inside My Coin Collection";
const LEGAL_FOOTER = "\u00A9 2026 J Waddell. All rights reserved. Inside My Coin Collection is a personal project, not a product of any coin company.";
Object.assign(actions, {
  openLegal: (el) => openLegal(el.dataset.k),
});
