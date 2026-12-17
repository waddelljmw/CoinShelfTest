/* Owner sign-in: Values is on for one person only (the owner). The passcode is a secret in Cloudflare (OWNER_PASSCODE,
   12 or more characters). Typing it right sets a signed cookie that lasts about 400 days; the app never stores the passcode.
   Changing the passcode signs every device out. Fails closed: no passcode set, nobody is the owner. */
export const PASS_MIN = 12;
export const COOKIE = "owner_pass";
export const DAYS = 400;
const enc = (s) => new TextEncoder().encode(s);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc(msg)));
}
const sameText = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
export const passcodeSet = (env) => typeof env.OWNER_PASSCODE === "string" && env.OWNER_PASSCODE.length >= PASS_MIN;

// Is the typed passcode right? Compared as signatures so timing gives nothing away.
export async function passcodeRight(typed, env) {
  if (!passcodeSet(env) || typeof typed !== "string") return false;
  return sameText(await hmac(env.OWNER_PASSCODE, "try:" + typed), await hmac(env.OWNER_PASSCODE, "try:" + env.OWNER_PASSCODE));
}
export async function makeCookie(env, now) {
  const until = now + DAYS * 86400000;
  return `${COOKIE}=v1.${until}.${await hmac(env.OWNER_PASSCODE, "owner:" + until)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
export async function isOwner(request, env, now) {
  if (!passcodeSet(env) || env.VALUES === "off") return false;
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  if (!m) return false;
  const [v, until, sig] = m[1].split(".");
  if (v !== "v1" || !(Number(until) > now) || !sig) return false;
  return sameText(sig, await hmac(env.OWNER_PASSCODE, "owner:" + until));
}

/* Wrong-guess limit (same numbers as the tester gate): 8 wrong tries per network address, then a 15 minute wait.
   Counted in the VL_KV store, only on wrong tries. Without that store each wrong try still waits 1.5 seconds.
   If the store is down, sign-in still works (the real owner is never locked out by a storage hiccup). */
export const MAX_MISSES = 8;
export const MISS_WINDOW = 900; // seconds
const missKey = (request) => "owner:miss:" + (request.headers.get("CF-Connecting-IP") || "unknown");
export async function tooManyMisses(request, kv) {
  if (!kv) return false;
  try { return Number(await kv.get(missKey(request))) >= MAX_MISSES; } catch { return false; }
}
export async function addMiss(request, kv) {
  if (!kv) return;
  try { const k = missKey(request); await kv.put(k, String(Number(await kv.get(k)) + 1), { expirationTtl: Math.max(MISS_WINDOW, 60) }); } catch { /* ignore */ }
}

/* Batch jobs (fill, audit, designs, types, cleanup, candidates) spend many Numista lookups. A link alone must never start one:
   the owner taps "Start" on a page of ours, which sets this short cookie (15 minutes, SameSite=Strict so a link from another
   site never carries it). The batch pages keep refreshing themselves while it lasts. */
export const RUN_COOKIE = "owner_run";
export const RUN_MINUTES = 15;
export async function makeRunCookie(env, now) {
  const until = now + RUN_MINUTES * 60000;
  return `${RUN_COOKIE}=v1.${until}.${await hmac(env.OWNER_PASSCODE, "run:" + until)}; Path=/api; Max-Age=${RUN_MINUTES * 60}; HttpOnly; Secure; SameSite=Strict`;
}
export async function hasRunCookie(request, env, now) {
  if (!passcodeSet(env)) return false;
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + RUN_COOKIE + "=([^;]+)"));
  if (!m) return false;
  const [v, until, sig] = m[1].split(".");
  if (v !== "v1" || !(Number(until) > now) || !sig) return false;
  return sameText(sig, await hmac(env.OWNER_PASSCODE, "run:" + until));
}
