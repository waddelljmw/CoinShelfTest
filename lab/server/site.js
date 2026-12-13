// The lab site's look (Cloudflare Pages only): sign-in page, and the lab name/icon/color/banner on the app page,
// so the lab can't be mistaken for the real app. The real app's files are not changed; this rewrites them on the way out.
export const LAB_NAME = "Coin Collection Lab";
export const LAB_COLOR = "#4b2f7a";
export const LAB_PUBLIC = ["/lab/site/"];

const page = (body, status) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="${LAB_COLOR}">
<meta name="robots" content="noindex"><title>${LAB_NAME}: sign in</title>
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/lab/site/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="${LAB_NAME}"><meta name="apple-mobile-web-app-capable" content="yes">
<style>body{font:18px/1.4 -apple-system,system-ui,sans-serif;margin:0;background:#f6f3ee;color:#222}
.top{background:${LAB_COLOR};color:#fff;padding:14px 18px;font-weight:700}
main{max-width:420px;margin:0 auto;padding:24px 18px}img{width:96px;height:96px;border-radius:20px}
input{font-size:18px;width:100%;box-sizing:border-box;padding:12px;margin:8px 0 14px;border:1px solid #999;border-radius:10px}
button{font-size:18px;width:100%;min-height:48px;border:0;border-radius:10px;background:${LAB_COLOR};color:#fff;font-weight:700}
.err{color:#a40000;font-weight:600}</style></head><body><div class="top">${LAB_NAME}</div><main>${body}</main></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export const signinPage = (msg, status) => page(`<img src="/lab/site/icon-192.png" alt="">
<p>This is your private test copy for trying real coin values. It's not your real collection.</p>
${msg ? `<p class="err">${msg}</p>` : ""}
<form method="post" action="/lab-signin"><label for="p">Lab passcode</label>
<input id="p" name="passcode" type="password" autocomplete="current-password" required>
<button type="submit">Open the lab</button></form>
<p style="font-size:15px;color:#555">You only need to do this once on each phone or browser.</p>`, status);

class SetAttr { constructor(a, v) { this.a = a; this.v = v; } element(e) { e.setAttribute(this.a, this.v); } }
const STRIP = `<div id="labStrip" style="background:${LAB_COLOR};color:#fff;font:600 14px/1.3 -apple-system,system-ui,sans-serif;padding:6px 12px;padding-top:max(6px,env(safe-area-inset-top));text-align:center">LAB COPY · not your real collection</div>`;

// After the app's own scripts set its name (app.js), show the lab name instead. Only what's shown changes;
// saved-file names and everything else stay as the real app has them.
const RENAME = `<script>document.title=${JSON.stringify(LAB_NAME)};var labB=document.querySelector(".brand-name");if(labB)labB.textContent=${JSON.stringify(LAB_NAME)};</script>`;

// Lab-only app parts, loaded after the app's own scripts.
const LAB_SCRIPTS = `<script src="/lab/app/checkvalue.js"></script><script src="/lab/app/valuesmore.js"></script><script src="/lab/app/valuehist.js"></script><script src="/lab/app/labdiag.js"></script>`;

// Only the app page itself is rewritten; every other file passes through untouched.
export function labIndex(res, path) {
  if (!(path === "/" || path === "/index.html")) return res;
  if (!(res.headers.get("Content-Type") || "").includes("text/html")) return res;
  return new HTMLRewriter()
    .on("title", { element(e) { e.setInnerContent(LAB_NAME); } })
    .on('meta[name="apple-mobile-web-app-title"]', new SetAttr("content", LAB_NAME))
    .on('meta[name="theme-color"]', new SetAttr("content", LAB_COLOR))
    .on('link[rel="icon"]', new SetAttr("href", "/lab/site/icon-192.png"))
    .on('link[rel="apple-touch-icon"]', new SetAttr("href", "/lab/site/apple-touch-icon.png"))
    .on("body", { element(e) { e.prepend(STRIP, { html: true }); e.append(RENAME + LAB_SCRIPTS, { html: true }); } })
    .transform(res);
}

// Served as the lab's sw.js: clears the offline copy and removes itself (no reload, so no loop when the app registers it again).
export const LAB_SW = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
})()));
`;
