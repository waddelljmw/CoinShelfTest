/* The lock: only James gets answers (VL plan, "Locked").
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

// "ok" | "unlocked-sample" | "refused" | "not-set-up"
export async function lockState(request, env, fetchImpl, now) {
  const lockSet = !!(env.ACCESS_TEAM && env.ACCESS_AUD);
  if (!lockSet) return env.SOURCES === "live" ? "not-set-up" : "unlocked-sample";
  const ok = await verifyAccessJwt(request.headers.get("Cf-Access-Jwt-Assertion"), env, fetchImpl, now);
  return ok ? "ok" : "refused";
}

export const _resetKeys = () => { keyCache = { team: "", at: 0, keys: [] }; };
