/* The lock: only James gets answers (VL plan, "Locked"). Two kinds: a passcode (below, recommended) or Cloudflare Access.
   Cloudflare Access sits in front of the lab and adds a signed "Cf-Access-Jwt-Assertion" header to every request
   it lets through. We check that signature ourselves too, so a misconfigured route can't leak lookups.
   Settings (not secret): ACCESS_TEAM = "<team>.cloudflareaccess.com", ACCESS_AUD = the Access application's AUD tag.
   Fails closed: with live sources and no lock settings, nothing is answered.
   Sample mode with no lock settings is allowed (no keys, no real data) so the lab can be tried before setup. */

const b64urlBytes = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

let keyCache = { team: "", at: 0, keys: [] };
async function accessKeys(team, fetchImpl, now) {
  if (keyCache.team === team && now - keyCache.at < 3600000) return keyCache.keys;
  const res = await fetchImpl(`https://${team}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error("certs");
  const { keys } = await res.json();
  keyCache = { team, at: now, keys: keys || [] };
  return keyCache.keys;
}

export async function verifyAccessJwt(token, env, fetchImpl, now) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return false;
  let head, body;
  try { head = b64urlJson(parts[0]); body = b64urlJson(parts[1]); } catch { return false; }
  if (head.alg !== "RS256") return false;
  const aud = Array.isArray(body.aud) ? body.aud : [body.aud];
  if (!aud.includes(env.ACCESS_AUD)) return false;
  if (body.iss !== `https://${env.ACCESS_TEAM}`) return false;
  if (!(body.exp * 1000 > now)) return false;
  let keys;
  try { keys = await accessKeys(env.ACCESS_TEAM, fetchImpl, now); } catch { return false; }
  const jwk = keys.find((k) => k.kid === head.kid);
  if (!jwk) return false;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
}

/* Passcode lock (recommended, James 12-12: no card, works as an iPhone home-screen app).
   LAB_PASSCODE is a secret he makes in Bitwarden and pastes into Cloudflare. Signing in once sets a cookie that
   carries its own expiry, signed with the passcode, so changing the passcode signs every device out. */
export const PASS_MIN = 12;           // shorter passcodes count as "not set up" (fails closed)
export const PASS_COOKIE = "lab_pass";
export const PASS_DAYS = 400;         // browsers keep a cookie at most about 400 days
const enc = (s) => new TextEncoder().encode(s);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc(msg)));
}
const sameText = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
export const passcodeSet = (env) => typeof env.LAB_PASSCODE === "string" && env.LAB_PASSCODE.length >= PASS_MIN;

// Is the typed passcode right? Compared as signatures so timing gives nothing away.
export async function passcodeRight(typed, env) {
  if (!passcodeSet(env) || typeof typed !== "string") return false;
  return sameText(await hmac(env.LAB_PASSCODE, "try:" + typed), await hmac(env.LAB_PASSCODE, "try:" + env.LAB_PASSCODE));
}
export async function makePassCookie(env, now) {
  const until = now + PASS_DAYS * 86400000;
  const val = `v1.${until}.${await hmac(env.LAB_PASSCODE, "pass:" + until)}`;
  return `${PASS_COOKIE}=${val}; Path=/; Max-Age=${PASS_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
export async function passCookieOk(request, env, now) {
  if (!passcodeSet(env)) return false;
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + PASS_COOKIE + "=([^;]+)"));
  if (!m) return false;
  const [v, until, sig] = m[1].split(".");
  if (v !== "v1" || !(Number(until) > now) || !sig) return false;
  return sameText(sig, await hmac(env.LAB_PASSCODE, "pass:" + until));
}

// "ok" | "unlocked-sample" | "refused" | "not-set-up"
// Either lock counts: the passcode (recommended) or Cloudflare Access (ACCESS_TEAM + ACCESS_AUD).
export async function lockState(request, env, fetchImpl, now) {
  const accessSet = !!(env.ACCESS_TEAM && env.ACCESS_AUD);
  const passSet = passcodeSet(env);
  if (!accessSet && !passSet) return env.SOURCES === "live" ? "not-set-up" : "unlocked-sample";
  if (passSet && await passCookieOk(request, env, now)) return "ok";
  if (accessSet && await verifyAccessJwt(request.headers.get("Cf-Access-Jwt-Assertion"), env, fetchImpl, now)) return "ok";
  return "refused";
}

export const _resetKeys = () => { keyCache = { team: "", at: 0, keys: [] }; };
