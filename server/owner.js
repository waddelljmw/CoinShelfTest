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
