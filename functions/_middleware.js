// Cloudflare Pages only (GitHub Pages, the real app, never runs this). Runs before every request on the lab site:
// 1) the passcode lock for the whole lab (pages and /api), 2) the lab's own name, icon, color and banner.
import { lockState, passcodeSet, passcodeRight, makePassCookie } from "../lab/server/lock.js";
import { signinPage, labIndex, LAB_PUBLIC, LAB_SW } from "../lab/server/site.js";

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  const now = Date.now();
  const path = url.pathname;

  if (path === "/lab-signin") {
    // GET shows the sign-in page itself: the app's offline copy can show the app page without signing in.
    if (request.method !== "POST") return signinPage("", 200);
    const form = await request.formData().catch(() => null);
    if (form && await passcodeRight(String(form.get("passcode") || ""), env)) {
      return new Response(null, { status: 303, headers: { Location: "/", "Set-Cookie": await makePassCookie(env, now), "Cache-Control": "no-store" } });
    }
    await new Promise((r) => setTimeout(r, 1500)); // slows down guessing
    return signinPage(passcodeSet(env) ? "That passcode didn't match. Try again." : "The lab passcode isn't set up yet.", 401);
  }
  // The lab runs online only: its sw.js removes the app's offline copy, so an old copy can't hide the sign-in page.
  if (path === "/sw.js") return new Response(LAB_SW, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" } });
  if (path === "/manifest.webmanifest") return env.ASSETS.fetch(new Request(new URL("/lab/site/manifest.webmanifest", url)));
  if (LAB_PUBLIC.some((p) => path.startsWith(p))) return next(); // icons, so Add to Home Screen gets the lab icon

  if (!path.startsWith("/api/")) {
    const lock = await lockState(request, env, fetch, now);
    if (lock === "refused") return signinPage("", 200);
    if (lock === "not-set-up") return signinPage("The lab passcode isn't set up yet.", 503);
  }
  const res = await next(); // /api/* checks the lock again itself (lab/server/handle.js)
  return labIndex(res, path);
}
