/* Tester code gate (Cloudflare Pages only; GitHub Pages ignores functions/, so the same repo stays harmless there).
   Every page, file and /api request on the Cloudflare address needs one shared tester code, typed once per phone.
   The code is the secret TESTER_PASSCODE (James sets it in Cloudflare). Missing or too short = nobody gets in (fails closed).
   Separate from the owner code (server/owner.js): different secret, different cookie. */
export const PASS_MIN = 8;
export const COOKIE = "tester_pass";
export const DAYS = 180;
export const SIGNIN = "/tester-signin";
export const MAX_MISSES = 8;         // wrong tries per phone/network ...
export const MISS_WINDOW = 900;      // ... in this many seconds
// Left open on purpose: the sign-in page's own icon and what "Add to Home Screen" fetches without cookies. No coins, no code.
export const OPEN_PATHS = ["/icons/", "/manifest.webmanifest", "/terms.html", "/privacy.html", "/terms", "/privacy"];

const enc = (s) => new TextEncoder().encode(s);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc(msg)));
}
const sameText = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
export const passcodeSet = (env) => typeof env.TESTER_PASSCODE === "string" && env.TESTER_PASSCODE.length >= PASS_MIN;

export async function passcodeRight(typed, env) {
  if (!passcodeSet(env) || typeof typed !== "string") return false;
  return sameText(await hmac(env.TESTER_PASSCODE, "try:" + typed.trim()), await hmac(env.TESTER_PASSCODE, "try:" + env.TESTER_PASSCODE));
}
// The cookie carries its own end date, signed with the code, so changing the code signs every phone out.
export async function makeCookie(env, now) {
  const until = now + DAYS * 86400000;
  return `${COOKIE}=v1.${until}.${await hmac(env.TESTER_PASSCODE, "tester:" + until)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
export async function cookieOk(request, env, now) {
  if (!passcodeSet(env)) return false;
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  if (!m) return false;
  const [v, until, sig] = m[1].split(".");
  if (v !== "v1" || !(Number(until) > now) || !sig) return false;
  return sameText(sig, await hmac(env.TESTER_PASSCODE, "tester:" + until));
}

/* Wrong-guess limit: counted in the KV store the app server already uses (VL_KV), per network address, only on wrong tries.
   Without that store, each wrong try still waits 1.5 seconds. If the store is down, sign-in still works (never locks testers out by accident). */
async function missKey(request) { return "gate:miss:" + (request.headers.get("CF-Connecting-IP") || "unknown"); }
async function tooManyMisses(request, env) {
  if (!env.VL_KV) return false;
  try { return Number(await env.VL_KV.get(await missKey(request))) >= MAX_MISSES; } catch { return false; }
}
async function addMiss(request, env) {
  if (!env.VL_KV) return;
  try {
    const k = await missKey(request);
    await env.VL_KV.put(k, String(Number(await env.VL_KV.get(k)) + 1), { expirationTtl: Math.max(MISS_WINDOW, 60) });
  } catch { /* ignore */ }
}

const page = (body, status) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#9a6b1f">
<meta name="robots" content="noindex"><title>Inside My Coin Collection: tester sign-in</title>
<style>body{font:20px/1.45 -apple-system,system-ui,sans-serif;margin:0;background:#f6f3ee;color:#222}
.top{background:#9a6b1f;color:#fff;padding:14px 18px;font-weight:700;font-size:20px}
main{max-width:440px;margin:0 auto;padding:24px 18px;text-align:center}img{display:block;margin:0 auto;width:96px;height:96px;border-radius:20px}
label{font-weight:700}.f{position:relative;margin:8px 0 16px}input{font-size:22px;width:100%;box-sizing:border-box;padding:14px 76px 14px 14px;border:2px solid #777;border-radius:10px;margin:0}
.eye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:64px;min-height:56px;background:none;color:#5a3d0b;border:0;font-size:15px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer}
.eye svg{width:28px;height:28px}.eye:focus-visible,input:focus-visible{outline:3px solid #1a5fb4;outline-offset:2px}
button{font-size:20px;width:100%;min-height:56px;border:0;border-radius:10px;background:#7a5212;color:#fff;font-weight:700}
.err{color:#a40000;font-weight:700}.small{font-size:18px;color:#444}</style></head>
<body><div class="top">Inside My Coin Collection</div><main>${body}</main></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export const signinPage = (msg = "", status = 200) => page(`<img src="/icons/icon-192.png" alt="">
<p>This app is in private testing. Please type the tester code you were given.</p>
${msg ? `<p class="err" role="alert">${msg}</p>` : ""}
<form method="post" action="${SIGNIN}"><label for="p">Tester code</label>
<div class="f"><input id="p" name="passcode" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required>
<button type="button" class="eye" id="eye" aria-label="Show tester code" aria-pressed="false" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/><path id="slash" d="M3 3l18 18" style="display:none"/></svg><span id="eyet" aria-hidden="true">Show</span></button></div>
<button type="submit">Open the app</button></form>
<script>(function(){var b=document.getElementById("eye"),i=document.getElementById("p");b.hidden=false;
b.onclick=function(){var show=i.type==="password";i.type=show?"text":"password";b.setAttribute("aria-pressed",show);
b.setAttribute("aria-label",show?"Hide tester code":"Show tester code");document.getElementById("eyet").textContent=show?"Hide":"Show";
document.getElementById("slash").style.display=show?"":"none";i.focus();};})();</script>
<p class="small">By continuing you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy note</a>.</p>
<p class="small">You only need to do this once on each phone. Your coins are saved on your own phone, not here.</p>`, status);

const notSetUp = () => page(`<p class="err">This app isn't switched on yet.</p><p>The owner still needs to finish setup. Please try again later.</p>`, 503);

// Pages and downloads get the friendly page; files the app fetches for itself get a plain refusal, so the offline copy can never save a sign-in page by mistake.
const wantsPage = (request) => request.mode === "navigate" || (request.headers.get("Accept") || "").includes("text/html");

/* Returns a Response to send instead of the app, or null to let the request through. */
export async function gate(request, env, now = Date.now(), opts = {}) {
  const path = new URL(request.url).pathname;
  if (path === SIGNIN) {
    if (!passcodeSet(env)) return notSetUp();
    if (request.method !== "POST") return signinPage();
    if (await tooManyMisses(request, env)) return signinPage("Too many wrong tries. Please wait 15 minutes and try again.", 429);
    const form = await request.formData().catch(() => null);
    if (form && await passcodeRight(String(form.get("passcode") || ""), env)) {
      return new Response(null, { status: 303, headers: { Location: "/", "Set-Cookie": await makeCookie(env, now), "Cache-Control": "no-store" } });
    }
    await addMiss(request, env);
    if (!opts.noDelay) await new Promise((r) => setTimeout(r, 1500)); // slows down guessing
    return signinPage("That code didn't match. Check it and try again.", 401);
  }
  if (!/%2e|%2f|%5c|\.\./i.test(path) && OPEN_PATHS.some((p) => path.startsWith(p) && (p.endsWith("/") || path === p))) return passcodeSet(env) ? null : notSetUp();
  if (!passcodeSet(env)) return wantsPage(request) ? notSetUp() : new Response("Not switched on", { status: 503, headers: { "Cache-Control": "no-store" } });
  if (await cookieOk(request, env, now)) return null;
  return wantsPage(request) ? signinPage() : new Response("Sign in first", { status: 401, headers: { "Cache-Control": "no-store" } });
}
